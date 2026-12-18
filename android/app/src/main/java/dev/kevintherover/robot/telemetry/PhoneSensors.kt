package dev.kevintherover.robot.telemetry

import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.location.GnssStatus
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.BatteryManager
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import android.os.SystemClock
import android.telephony.TelephonyCallback
import android.telephony.TelephonyDisplayInfo
import android.telephony.TelephonyManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.net.wifi.WifiManager
import dev.kevintherover.robot.drive.Place
import dev.kevintherover.robot.log.Log
import dev.kevintherover.robot.protocol.EnvSample
import dev.kevintherover.robot.protocol.GpsFix
import dev.kevintherover.robot.protocol.MotionSample
import dev.kevintherover.robot.protocol.NetSample
import dev.kevintherover.robot.protocol.PhoneSample
import kotlin.math.abs
import kotlin.math.sqrt

data class SensorSnapshot(
    val gps: GpsFix? = null,
    val motion: MotionSample? = null,
    val phone: PhoneSample? = null,
    val net: NetSample? = null,
    val env: EnvSample? = null,
)

class PhoneSensors(context: Context) : SensorEventListener, LocationListener {
    private val app = context.applicationContext
    private val sensors = app.getSystemService(SensorManager::class.java)
    private val locations = app.getSystemService(LocationManager::class.java)
    private val handler = Handler(Looper.getMainLooper())
    // Written on the main thread by sensor callbacks, read once a second by telemetry.
    @Volatile private var heading = 0.0
    @Volatile private var pitch = 0.0
    @Volatile private var roll = 0.0
    @Volatile private var haveMotion = false
    /** Heading for steering and when it was read (elapsedRealtime). See [steering]. */
    @Volatile private var yaw: Pair<Double, Long>? = null
    private var gyroYaw = false
    private val yawRotation = FloatArray(9)
    private val yawUpright = FloatArray(9)
    private val yawOrientation = FloatArray(3)
    @Volatile private var flipped = false
    private var wasFlipped = false
    @Volatile private var lastBumpAt = 0L
    @Volatile private var lux: Double? = null
    @Volatile private var pressure: Double? = null
    @Volatile private var satellites = 0
    @Volatile private var location: Location? = null
    @Volatile private var nrShown = false
    private var displayCallback: Any? = null
    private val rotation = FloatArray(9)
    private val upright = FloatArray(9)
    private val orientation = FloatArray(3)
    var onEvent: ((String) -> Unit)? = null

    private val gnss = object : GnssStatus.Callback() {
        override fun onSatelliteStatusChanged(status: GnssStatus) {
            var used = 0
            for (index in 0 until status.satelliteCount) {
                if (status.usedInFix(index)) used += 1
            }
            satellites = used
        }
    }

    @SuppressLint("MissingPermission")
    fun start() {
        watchDisplayInfo()
        sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)?.let {
            sensors.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME, handler)
        }
        val gyro = sensors.getDefaultSensor(Sensor.TYPE_GAME_ROTATION_VECTOR)
        gyroYaw = gyro != null && sensors.registerListener(this, gyro, SensorManager.SENSOR_DELAY_GAME, handler)
        if (!gyroYaw) Log.w(TAG, "no gyroscope heading, Auto steers by the compass")
        sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)?.let {
            sensors.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME, handler)
        }
        sensors.getDefaultSensor(Sensor.TYPE_LIGHT)?.let {
            sensors.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL, handler)
        }
        sensors.getDefaultSensor(Sensor.TYPE_PRESSURE)?.let {
            sensors.registerListener(this, it, SensorManager.SENSOR_DELAY_NORMAL, handler)
        }
        try {
            // Register even when the provider is off right now: updates start when it is switched on.
            val providers = locations.allProviders
            if (LocationManager.GPS_PROVIDER in providers) {
                locations.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1_000, 0f, this, Looper.getMainLooper())
            }
            if (LocationManager.NETWORK_PROVIDER in providers) {
                locations.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 5_000, 0f, this, Looper.getMainLooper())
            }
            @Suppress("DEPRECATION")
            locations.registerGnssStatusCallback(gnss)
            location = locations.getLastKnownLocation(LocationManager.GPS_PROVIDER)
                ?: locations.getLastKnownLocation(LocationManager.NETWORK_PROVIDER)
        } catch (error: SecurityException) {
            Log.e(TAG, "location permission", error)
        } catch (error: IllegalArgumentException) {
            Log.e(TAG, "location provider", error)
        }
    }

    fun stop() {
        unwatchDisplayInfo()
        sensors.unregisterListener(this)
        runCatching { locations.removeUpdates(this) }
        runCatching { locations.unregisterGnssStatusCallback(gnss) }
    }

    /** Only what the phone already holds in memory: cheap enough for the drive log, 10 times a second. */
    fun position(): SensorSnapshot = SensorSnapshot(gps = gpsSample(), motion = motionSample())

    /**
     * Which way he points, for holding a line: from the gyroscope, because the motors next
     * to the phone bend the compass. Its zero is not north and drifts slowly, so it is only
     * good for "keep going straight". Null when the last reading is old.
     */
    fun steering(): Double? {
        val (degrees, at) = yaw ?: return null
        return degrees.takeIf { SystemClock.elapsedRealtime() - at <= YAW_MAX_AGE_MS }
    }

    /** The last position from GPS itself: a network position is far too rough to drive by. */
    fun place(): Place? = location?.takeIf { it.provider == LocationManager.GPS_PROVIDER }?.let {
        Place(
            lat = it.latitude,
            lon = it.longitude,
            acc = if (it.hasAccuracy()) it.accuracy.toDouble() else Double.MAX_VALUE,
            atMs = it.elapsedRealtimeNanos / 1_000_000,
        )
    }

    /** When the last bump was (elapsedRealtime), 0 for never. */
    val bumpAt: Long get() = lastBumpAt

    private fun gpsSample(): GpsFix? = location?.let { fix ->
        val ageMs = (SystemClock.elapsedRealtimeNanos() - fix.elapsedRealtimeNanos) / 1_000_000
        GpsFix(
            lat = fix.latitude,
            lon = fix.longitude,
            alt = if (fix.hasAltitude()) fix.altitude else 0.0,
            acc = if (fix.hasAccuracy()) fix.accuracy.toDouble() else 0.0,
            speed = if (fix.hasSpeed()) fix.speed.toDouble() else 0.0,
            bearing = if (fix.hasBearing()) fix.bearing.toDouble() else 0.0,
            sats = satellites,
            fix = isFreshFix(fix.provider == LocationManager.GPS_PROVIDER, ageMs),
        )
    }

    private fun motionSample(): MotionSample? = if (haveMotion) {
        MotionSample(heading, pitch, roll, recentBump(SystemClock.elapsedRealtime(), lastBumpAt), flipped)
    } else {
        null
    }

    fun snapshot(): SensorSnapshot {
        val luxNow = lux
        val pressureNow = pressure
        return SensorSnapshot(
            gps = gpsSample(),
            motion = motionSample(),
            phone = phoneSample(),
            net = netSample(),
            env = if (luxNow != null && pressureNow != null) EnvSample(luxNow, pressureNow) else null,
        )
    }

    override fun onSensorChanged(event: SensorEvent) {
        when (event.sensor.type) {
            Sensor.TYPE_ROTATION_VECTOR -> {
                SensorManager.getRotationMatrixFromVector(rotation, event.values)
                // Kevin's phone stands in portrait with the back camera facing forward.
                // Remapping makes heading the camera's direction and upright pitch/roll zero,
                // instead of the gimbal-locked angles of a phone lying flat.
                SensorManager.remapCoordinateSystem(rotation, SensorManager.AXIS_X, SensorManager.AXIS_Z, upright)
                SensorManager.getOrientation(upright, orientation)
                heading = compassDegrees(Math.toDegrees(orientation[0].toDouble()))
                pitch = Math.toDegrees(orientation[1].toDouble())
                roll = Math.toDegrees(orientation[2].toDouble())
                haveMotion = true
                if (!gyroYaw) yaw = heading to SystemClock.elapsedRealtime()
                val nowFlipped = fallenOver(pitch, roll)
                if (nowFlipped && !wasFlipped) onEvent?.invoke("flipped")
                wasFlipped = nowFlipped
                flipped = nowFlipped
            }
            Sensor.TYPE_GAME_ROTATION_VECTOR -> {
                SensorManager.getRotationMatrixFromVector(yawRotation, event.values)
                SensorManager.remapCoordinateSystem(yawRotation, SensorManager.AXIS_X, SensorManager.AXIS_Z, yawUpright)
                SensorManager.getOrientation(yawUpright, yawOrientation)
                yaw = compassDegrees(Math.toDegrees(yawOrientation[0].toDouble())) to SystemClock.elapsedRealtime()
            }
            Sensor.TYPE_ACCELEROMETER -> {
                val magnitude = sqrt(
                    event.values[0] * event.values[0] +
                        event.values[1] * event.values[1] +
                        event.values[2] * event.values[2],
                )
                val now = SystemClock.elapsedRealtime()
                val hit = abs(magnitude - 9.81f) > 18f
                if (hit && now - lastBumpAt > BUMP_HOLD_MS) {
                    lastBumpAt = now
                    onEvent?.invoke("bump")
                }
            }
            Sensor.TYPE_LIGHT -> lux = event.values[0].toDouble()
            Sensor.TYPE_PRESSURE -> pressure = event.values[0].toDouble()
        }
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    override fun onLocationChanged(location: Location) {
        val current = this.location
        if (current != null) {
            val ageMs = (SystemClock.elapsedRealtimeNanos() - current.elapsedRealtimeNanos) / 1_000_000
            val keep = !takesNewFix(
                nextIsGps = location.provider == LocationManager.GPS_PROVIDER,
                currentIsGps = current.provider == LocationManager.GPS_PROVIDER,
                currentAgeMs = ageMs,
            )
            if (keep) return
        }
        this.location = location
    }

    @Deprecated("Legacy location callback")
    override fun onStatusChanged(provider: String?, status: Int, extras: Bundle?) = Unit

    private fun phoneSample(): PhoneSample? {
        val sticky = app.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED)) ?: return null
        val level = sticky.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
        val scale = sticky.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
        if (level < 0 || scale <= 0) return null
        val status = sticky.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
        val charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL
        val temp = sticky.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0) / 10.0
        return PhoneSample(
            battery = (level * 100) / scale,
            charging = charging,
            batteryTempC = temp,
            thermal = thermal(),
        )
    }

    private fun thermal(): String {
        if (Build.VERSION.SDK_INT < 29) return "none"
        val power = app.getSystemService(PowerManager::class.java)
        return when (power.currentThermalStatus) {
            PowerManager.THERMAL_STATUS_NONE -> "none"
            PowerManager.THERMAL_STATUS_LIGHT -> "light"
            PowerManager.THERMAL_STATUS_MODERATE -> "moderate"
            else -> "severe"
        }
    }

    private fun netSample(): NetSample {
        val connectivity = app.getSystemService(ConnectivityManager::class.java)
        val capabilities = connectivity.getNetworkCapabilities(connectivity.activeNetwork)
        val type = when {
            capabilities == null -> "NONE"
            capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) -> "WIFI"
            capabilities.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) -> cellularType()
            else -> "NONE"
        }
        val (dbm, level) = signal(type)
        val operator = runCatching {
            app.getSystemService(TelephonyManager::class.java).networkOperatorName
        }.getOrDefault("")
        return NetSample(type = type, signalDbm = dbm, level = level, operator = operator ?: "")
    }

    private fun cellularType(): String {
        val telephony = app.getSystemService(TelephonyManager::class.java)
        val kind = try {
            telephony.dataNetworkType
        } catch (error: SecurityException) {
            // No phone-state grant: the display info can still tell 5G apart.
            return if (nrShown) "5G" else "LTE"
        }
        return if (kind == TelephonyManager.NETWORK_TYPE_NR || nrShown) "5G" else "LTE"
    }

    /**
     * 5G non-standalone reports LTE as the data type. The display info is what the
     * status bar uses to show "5G", so that is the signal for it (Android 12+).
     */
    private fun watchDisplayInfo() {
        if (Build.VERSION.SDK_INT < 31) return
        val telephony = app.getSystemService(TelephonyManager::class.java) ?: return
        val callback = object : TelephonyCallback(), TelephonyCallback.DisplayInfoListener {
            override fun onDisplayInfoChanged(info: TelephonyDisplayInfo) {
                nrShown = info.overrideNetworkType == TelephonyDisplayInfo.OVERRIDE_NETWORK_TYPE_NR_NSA ||
                    info.overrideNetworkType == TelephonyDisplayInfo.OVERRIDE_NETWORK_TYPE_NR_ADVANCED ||
                    info.networkType == TelephonyManager.NETWORK_TYPE_NR
            }
        }
        try {
            telephony.registerTelephonyCallback(app.mainExecutor, callback)
            displayCallback = callback
        } catch (error: SecurityException) {
            Log.e(TAG, "display info permission", error)
        }
    }

    private fun unwatchDisplayInfo() {
        if (Build.VERSION.SDK_INT < 31) return
        val callback = displayCallback as? TelephonyCallback ?: return
        runCatching { app.getSystemService(TelephonyManager::class.java)?.unregisterTelephonyCallback(callback) }
        displayCallback = null
        nrShown = false
    }

    @SuppressLint("MissingPermission")
    private fun signal(type: String): Pair<Int, Int> {
        if (type == "WIFI") {
            val wifi = app.getSystemService(WifiManager::class.java)
            val rssi = wifi.connectionInfo?.rssi ?: 0
            val level = WifiManager.calculateSignalLevel(rssi, 5)
            return rssi to level
        }
        if ((type == "LTE" || type == "5G") && Build.VERSION.SDK_INT >= 29) {
            val telephony = app.getSystemService(TelephonyManager::class.java)
            val strength = try {
                telephony.signalStrength
            } catch (error: SecurityException) {
                null
            }
            val dbm = strength?.cellSignalStrengths?.maxOfOrNull { it.dbm } ?: 0
            val level = strength?.level ?: 0
            return dbm to level
        }
        return 0 to 0
    }

    private companion object {
        const val TAG = "Kevin"
        const val YAW_MAX_AGE_MS = 300L
    }
}
