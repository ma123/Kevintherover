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
import android.telephony.TelephonyManager
import android.util.Log
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.net.wifi.WifiManager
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
    private var heading = 0.0
    private var pitch = 0.0
    private var roll = 0.0
    private var haveMotion = false
    private var bump = false
    private var flipped = false
    private var wasFlipped = false
    private var lastBumpAt = 0L
    private var lux: Double? = null
    private var pressure: Double? = null
    private var satellites = 0
    private var location: Location? = null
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
        sensors.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR)?.let {
            sensors.registerListener(this, it, SensorManager.SENSOR_DELAY_GAME, handler)
        }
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
            if (locations.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                locations.requestLocationUpdates(LocationManager.GPS_PROVIDER, 1_000, 0f, this, Looper.getMainLooper())
            }
            if (locations.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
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
        sensors.unregisterListener(this)
        runCatching { locations.removeUpdates(this) }
        runCatching { locations.unregisterGnssStatusCallback(gnss) }
    }

    fun snapshot(): SensorSnapshot {
        val luxNow = lux
        val pressureNow = pressure
        return SensorSnapshot(
            gps = location?.let { fix ->
                GpsFix(
                    lat = fix.latitude,
                    lon = fix.longitude,
                    alt = if (fix.hasAltitude()) fix.altitude else 0.0,
                    acc = if (fix.hasAccuracy()) fix.accuracy.toDouble() else 0.0,
                    speed = if (fix.hasSpeed()) fix.speed.toDouble() else 0.0,
                    bearing = if (fix.hasBearing()) fix.bearing.toDouble() else 0.0,
                    sats = satellites,
                    fix = fix.provider == LocationManager.GPS_PROVIDER,
                )
            },
            motion = if (haveMotion) {
                MotionSample(heading, pitch, roll, bump, flipped)
            } else {
                null
            },
            phone = phoneSample(),
            net = netSample(),
            env = if (luxNow != null && pressureNow != null) EnvSample(luxNow, pressureNow) else null,
        )
    }

    override fun onSensorChanged(event: SensorEvent) {
        when (event.sensor.type) {
            Sensor.TYPE_ROTATION_VECTOR -> {
                val matrix = FloatArray(9)
                val orientation = FloatArray(3)
                SensorManager.getRotationMatrixFromVector(matrix, event.values)
                SensorManager.getOrientation(matrix, orientation)
                var degrees = Math.toDegrees(orientation[0].toDouble())
                if (degrees < 0) degrees += 360.0
                heading = degrees
                pitch = Math.toDegrees(orientation[1].toDouble())
                roll = Math.toDegrees(orientation[2].toDouble())
                haveMotion = true
                val nowFlipped = abs(pitch) > 110 || abs(roll) > 110
                if (nowFlipped && !wasFlipped) onEvent?.invoke("flipped")
                wasFlipped = nowFlipped
                flipped = nowFlipped
            }
            Sensor.TYPE_ACCELEROMETER -> {
                val magnitude = sqrt(
                    event.values[0] * event.values[0] +
                        event.values[1] * event.values[1] +
                        event.values[2] * event.values[2],
                )
                val now = android.os.SystemClock.elapsedRealtime()
                val hit = abs(magnitude - 9.81f) > 18f
                bump = hit
                if (hit && now - lastBumpAt > 1_500) {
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
            return "LTE"
        }
        return if (kind == TelephonyManager.NETWORK_TYPE_NR) "5G" else "LTE"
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
    }
}
