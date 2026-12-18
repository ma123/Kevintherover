package dev.kevintherover.robot.ble

import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothGatt
import android.bluetooth.BluetoothGattCallback
import android.bluetooth.BluetoothGattCharacteristic
import android.bluetooth.BluetoothGattDescriptor
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothProfile
import android.bluetooth.BluetoothStatusCodes
import android.bluetooth.le.ScanCallback
import android.bluetooth.le.ScanFilter
import android.bluetooth.le.ScanResult
import android.bluetooth.le.ScanSettings
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.os.ParcelUuid
import android.os.SystemClock
import dev.kevintherover.robot.drive.STOP_LINE
import dev.kevintherover.robot.drive.nextBackoffMs
import dev.kevintherover.robot.drive.parseMotorMillivolts
import dev.kevintherover.robot.log.Log
import java.util.UUID

private data class Profile(
    val name: String,
    val write: BluetoothGattCharacteristic,
    val notify: BluetoothGattCharacteristic,
)

data class BoardSnapshot(
    val ble: String = "off",
    val rssi: Int = 0,
    val profile: String = "hm10",
    val motorMv: Int = 0,
    val name: String? = null,
    /** The connected board's Bluetooth address. */
    val id: String? = null,
    /** The operator released the board: the phone waits for a pick instead of joining one on its own. */
    val manual: Boolean = false,
    /** Devices heard while no board is connected, or while the operator looks for another one. */
    val nearby: List<NearbyDevice> = emptyList(),
)

/**
 * known: a board the phone connects to on its own. With a remembered board that is only the
 * remembered one, so two robots side by side never take each other's board. Without one, any
 * HM-10, Nordic UART, or known name. After the operator released the board, nothing.
 */
data class NearbyDevice(val id: String, val name: String?, val rssi: Int, val known: Boolean)

private data class Heard(val device: NearbyDevice, val at: Long)

/**
 * One write at a time, and only the newest line is kept. Drive commands arrive
 * faster than a 20-byte GATT write, so intermediate lines are dropped.
 */
class MotorBoard(context: Context) {
    private val app = context.applicationContext
    private val prefs = app.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private val thread = HandlerThread("kevin-ble")
    private lateinit var handler: Handler
    private var gatt: BluetoothGatt? = null

    /** Set by [setFast]; applied again on every new connection. Read on the handler thread. */
    private var fast = false
    private var writeChar: BluetoothGattCharacteristic? = null
    private var writeType = BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE
    private var inFlight = false
    private var writeToken = 0
    private var latest: ByteArray? = null

    /** The last line Bluetooth took for the board and when (elapsedRealtime), for the drive log. */
    @Volatile
    var lastWrite: Pair<String, Long>? = null
        private set
    private var attempt = 0
    private var started = false
    private var scanGeneration = 0
    private var everConnected = false
    private var lost = false
    private var connectGeneration = 0
    private val incoming = StringBuilder()
    private val heard = LinkedHashMap<String, Heard>()
    private var activeScan: ScanCallback? = null
    /** The operator's last pick, so a device without a serial port can be reported. */
    private var picked: String? = null
    /** While connected, keep listening until this time so the operator can pick another board. */
    private var searchUntil = 0L

    @Volatile
    var snapshot = BoardSnapshot()
        private set
    var onEvent: ((String) -> Unit)? = null

    fun start() {
        if (started) return
        started = true
        thread.start()
        handler = Handler(thread.looper)
        val filter = IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED)
        if (Build.VERSION.SDK_INT >= 33) {
            app.registerReceiver(radio, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            app.registerReceiver(radio, filter)
        }
        handler.post { begin() }
    }

    fun stop() {
        if (!started) return
        started = false
        scanGeneration += 1
        // Drops queued lines and timers, including a stop the caller just sent, so the
        // last stop is written here instead.
        handler.removeCallbacksAndMessages(null)
        handler.post {
            stopScan()
            // The timer that would have finished a write in flight is gone with the rest.
            inFlight = false
            stopThen {
                latest = null
                closeGatt()
                thread.quitSafely()
            }
        }
        runCatching { app.unregisterReceiver(radio) }
    }

    fun send(line: String) {
        if (!started) return
        val bytes = line.toByteArray(Charsets.US_ASCII)
        handler.post {
            latest = bytes
            pump()
        }
    }

    /**
     * The operator picked a device from the nearby list. Stop searching and try it, even
     * if it is not a board the phone knows. If it works, it becomes the remembered board.
     */
    fun connectTo(address: String) {
        if (!started) return
        handler.post {
            if (!BluetoothAdapter.checkBluetoothAddress(address)) return@post
            val device = runCatching { adapter()?.getRemoteDevice(address) }.getOrNull() ?: return@post
            Log.i(TAG, "operator picked $address")
            picked = address
            searchUntil = 0L
            stopScan()
            attempt = 0
            connect(device)
            val generation = connectGeneration
            handler.postDelayed({
                if (started && generation == connectGeneration && snapshot.ble != "connected") {
                    Log.i(TAG, "picked $address did not answer")
                    closeGatt()
                    scan(byName = true)
                }
            }, PICK_TIMEOUT_MS)
        }
    }

    /**
     * The operator wants to see what else is near while a board is connected. The open scan
     * runs for a while without joining anything; the current board keeps driving.
     */
    fun search() {
        if (!started) return
        handler.post {
            searchUntil = android.os.SystemClock.elapsedRealtime() + SEARCH_MS
            if (snapshot.ble == "connected" && activeScan == null) scan(byName = true)
        }
    }

    /**
     * Let go of the board and forget it, so another robot can take it. The phone keeps
     * listening and waits for the operator to pick a board.
     */
    fun release() {
        if (!started) return
        handler.post { stopThen { releaseNow() } }
    }

    private fun releaseNow() {
        Log.i(TAG, "operator released the board")
        latest = null
        picked = null
        searchUntil = 0L
        everConnected = false
        lost = false
        prefs.edit().remove(MAC).putBoolean(MANUAL, true).apply()
        stopScan()
        connectGeneration += 1
        closeGatt()
        heard.clear()
        snapshot = snapshot.copy(name = null, motorMv = 0, rssi = 0, manual = true, nearby = emptyList())
        // closeGatt() does not publish. Without this the snapshot stayed "connected" with
        // the old address: mission control showed a board that was gone, the scan ran as if
        // connected (no list, then it stopped), and skipped that board as the current one,
        // so the operator could not pick it again.
        publish("scanning")
        if (adapter()?.isEnabled == true) scan(byName = true) else publish("off")
    }

    /**
     * High BLE connection priority while an operator is live: a 7.5–15 ms connection
     * interval instead of Android's default of about 30–50 ms, so a key press reaches the
     * wheels sooner. Balanced again without a call, to spare both batteries.
     */
    fun setFast(on: Boolean) {
        if (!started) return
        handler.post {
            if (fast == on) return@post
            fast = on
            applyPriority()
        }
    }

    @SuppressLint("MissingPermission")
    private fun applyPriority() {
        val current = gatt ?: return
        val priority = if (fast) BluetoothGatt.CONNECTION_PRIORITY_HIGH else BluetoothGatt.CONNECTION_PRIORITY_BALANCED
        try {
            current.requestConnectionPriority(priority)
        } catch (error: SecurityException) {
            Log.e(TAG, "connection priority", error)
        }
    }

    fun requestRssi() {
        if (!started) return
        handler.post { gatt?.readRemoteRssi() }
    }

    private fun begin() {
        if (!started) return
        val adapter = adapter()
        if (adapter == null || !adapter.isEnabled) {
            publish("off")
            return
        }
        publish("scanning")
        snapshot = snapshot.copy(manual = prefs.getBoolean(MANUAL, false))
        val mac = prefs.getString(MAC, null)
        if (snapshot.manual) {
            scan(byName = true)
        } else if (mac != null) {
            val device = runCatching { adapter.getRemoteDevice(mac) }.getOrNull()
            if (device == null) {
                prefs.edit().remove(MAC).apply()
                scan(byName = false)
                return
            }
            connect(device)
            val generation = connectGeneration
            handler.postDelayed({
                // Only give up on this attempt; a newer connect or scan owns the radio now.
                if (started && generation == connectGeneration && snapshot.ble != "connected") {
                    closeGatt()
                    scan(byName = false)
                }
            }, 8_000)
        } else {
            scan(byName = false)
        }
    }

    /**
     * Two kinds of window take turns: one filtered to the board services (it also works
     * with the screen off), one open to every device (it fills the operator's nearby list).
     * Known boards are joined at once; anything else waits for the operator to pick it.
     */
    @SuppressLint("MissingPermission")
    private fun scan(byName: Boolean) {
        val scanner = adapter()?.bluetoothLeScanner ?: return publish("off")
        stopScan()
        val searching = snapshot.ble == "connected"
        if (!searching) publish("scanning")
        val settings = ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build()
        val filters = if (byName) {
            emptyList()
        } else {
            listOf(
                ScanFilter.Builder().setServiceUuid(ParcelUuid(HM10_SERVICE)).build(),
                ScanFilter.Builder().setServiceUuid(ParcelUuid(NUS_SERVICE)).build(),
            )
        }
        val generation = ++scanGeneration
        val callback = object : ScanCallback() {
            override fun onScanResult(callbackType: Int, result: ScanResult) {
                // Scan results arrive on a binder thread; the GATT state lives on the BLE thread.
                handler.post {
                    if (!started || generation != scanGeneration) return@post
                    val name = runCatching { result.device.name }.getOrNull()
                        ?: result.scanRecord?.deviceName
                    val services = result.scanRecord?.serviceUuids.orEmpty().map { it.uuid }
                    val address = result.device.address
                    val remembered = prefs.getString(MAC, null)
                    val known = when {
                        address == remembered -> true
                        prefs.getBoolean(MANUAL, false) || remembered != null -> false
                        else -> !byName || HM10_SERVICE in services || NUS_SERVICE in services || knownName(name)
                    }
                    if (address == snapshot.id) return@post
                    remember(NearbyDevice(address, name?.take(40), result.rssi, known))
                    // While connected the scan only fills the operator's list; it never switches boards.
                    if (!known || snapshot.ble == "connected") return@post
                    stopScan()
                    connect(result.device)
                }
            }

            override fun onScanFailed(errorCode: Int) {
                Log.e(TAG, "scan failed $errorCode")
                handler.post { if (generation == scanGeneration) scheduleReconnect() }
            }
        }
        try {
            scanner.startScan(filters, settings, callback)
            activeScan = callback
        } catch (error: SecurityException) {
            Log.e(TAG, "scan permission", error)
            publish("off")
            return
        }
        handler.postDelayed({
            if (!started || generation != scanGeneration) return@postDelayed
            stopScan()
            if (snapshot.ble == "connected") {
                if (android.os.SystemClock.elapsedRealtime() < searchUntil) {
                    val paused = scanGeneration
                    handler.postDelayed({
                        if (started && paused == scanGeneration && snapshot.ble == "connected") scan(byName = true)
                    }, SCAN_PAUSE_MS)
                } else {
                    heard.clear()
                    snapshot = snapshot.copy(nearby = emptyList())
                }
                return@postDelayed
            }
            // Keep listening: the operator's list stays fresh and a board switched on
            // later is still found. A short pause keeps Android's scan limit happy.
            // A pick or a connect in the pause bumps the generation and cancels this.
            val paused = scanGeneration
            handler.postDelayed({
                if (started && paused == scanGeneration && snapshot.ble != "connected") scan(byName = !byName)
            }, SCAN_PAUSE_MS)
        }, SCAN_WINDOW_MS)
    }

    @SuppressLint("MissingPermission")
    private fun stopScan() {
        val callback = activeScan ?: return
        activeScan = null
        scanGeneration += 1
        runCatching { adapter()?.bluetoothLeScanner?.stopScan(callback) }
    }

    private fun remember(device: NearbyDevice) {
        val now = android.os.SystemClock.elapsedRealtime()
        heard[device.id] = Heard(device, now)
        heard.entries.removeAll { now - it.value.at > NEARBY_TTL_MS }
        snapshot = snapshot.copy(
            nearby = heard.values.map { it.device }.sortedByDescending { it.rssi }.take(NEARBY_MAX),
        )
    }

    @SuppressLint("MissingPermission")
    private fun connect(device: BluetoothDevice) {
        closeGatt()
        connectGeneration += 1
        publish("scanning")
        try {
            gatt = device.connectGatt(app, false, gattCallback, BluetoothDevice.TRANSPORT_LE)
        } catch (error: SecurityException) {
            Log.e(TAG, "connect permission", error)
            publish("off")
        }
    }

    private val gattCallback = object : BluetoothGattCallback() {
        @SuppressLint("MissingPermission")
        override fun onConnectionStateChange(gatt: BluetoothGatt, status: Int, newState: Int) {
            handler.post {
                if (newState == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) {
                    gatt.discoverServices()
                } else {
                    val was = snapshot.ble == "connected" || everConnected
                    closeGatt()
                    if (was && !lost) {
                        lost = true
                        onEvent?.invoke("ble_lost")
                    }
                    scheduleReconnect()
                }
            }
        }

        @SuppressLint("MissingPermission")
        override fun onServicesDiscovered(gatt: BluetoothGatt, status: Int) {
            handler.post {
                if (status != BluetoothGatt.GATT_SUCCESS) {
                    scheduleReconnect()
                    return@post
                }
                val address = gatt.device.address
                val picked = pick(gatt) ?: run {
                    if (address == this@MotorBoard.picked) {
                        // The operator's device answered but has nothing to talk to.
                        this@MotorBoard.picked = null
                        onEvent?.invoke("ble_unusable")
                    }
                    closeGatt()
                    scheduleReconnect()
                    return@post
                }
                this@MotorBoard.picked = null
                searchUntil = 0L
                stopScan()
                writeChar = picked.write
                writeType = writeTypeFor(picked.write)
                heard.clear()
                snapshot = snapshot.copy(
                    profile = picked.name,
                    name = runCatching { gatt.device.name }.getOrNull()?.take(40),
                    id = address,
                    manual = false,
                    nearby = emptyList(),
                )
                enableNotify(gatt, picked.notify)
                prefs.edit().putString(MAC, address).remove(MANUAL).apply()
                attempt = 0
                everConnected = true
                publish("connected")
                if (fast) applyPriority()
                if (lost) {
                    lost = false
                    onEvent?.invoke("ble_ok")
                }
                pump()
            }
        }

        override fun onCharacteristicWrite(gatt: BluetoothGatt, characteristic: BluetoothGattCharacteristic, status: Int) {
            handler.post { finishWrite(writeToken) }
        }

        @Deprecated("Used before API 33")
        override fun onCharacteristicChanged(gatt: BluetoothGatt, characteristic: BluetoothGattCharacteristic) {
            if (Build.VERSION.SDK_INT >= 33) return
            @Suppress("DEPRECATION")
            val copy = characteristic.value?.copyOf() ?: return
            handler.post { absorb(copy) }
        }

        override fun onCharacteristicChanged(gatt: BluetoothGatt, characteristic: BluetoothGattCharacteristic, value: ByteArray) {
            val copy = value.copyOf()
            handler.post { absorb(copy) }
        }

        override fun onReadRemoteRssi(gatt: BluetoothGatt, rssi: Int, status: Int) {
            if (status == BluetoothGatt.GATT_SUCCESS) handler.post { snapshot = snapshot.copy(rssi = rssi) }
        }
    }

    @SuppressLint("MissingPermission")
    private fun enableNotify(gatt: BluetoothGatt, characteristic: BluetoothGattCharacteristic) {
        gatt.setCharacteristicNotification(characteristic, true)
        val cccd = characteristic.getDescriptor(CCCD) ?: return
        val value = BluetoothGattDescriptor.ENABLE_NOTIFICATION_VALUE
        if (Build.VERSION.SDK_INT >= 33) {
            gatt.writeDescriptor(cccd, value)
        } else {
            @Suppress("DEPRECATION")
            cccd.value = value
            @Suppress("DEPRECATION")
            gatt.writeDescriptor(cccd)
        }
    }

    private fun pick(gatt: BluetoothGatt): Profile? {
        val hm = gatt.getService(HM10_SERVICE)?.getCharacteristic(HM10_CHAR)
        if (hm != null) return Profile("hm10", write = hm, notify = hm)
        val nus = gatt.getService(NUS_SERVICE)
        val nusWrite = nus?.getCharacteristic(NUS_WRITE)
        if (nusWrite != null) {
            return Profile("nus", write = nusWrite, notify = nus.getCharacteristic(NUS_NOTIFY) ?: nusWrite)
        }
        return pickUart(gatt)
    }

    /**
     * Clones like VEXLE2 keep a serial port under their own ids (often FFE0 with FFE1/FFE2
     * split). Take the first non-standard service that has one characteristic to write and
     * one to notify. The board talks the same D/S/B lines either way.
     */
    private fun pickUart(gatt: BluetoothGatt): Profile? {
        val writable = BluetoothGattCharacteristic.PROPERTY_WRITE or BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE
        val notifying = BluetoothGattCharacteristic.PROPERTY_NOTIFY or BluetoothGattCharacteristic.PROPERTY_INDICATE
        val services = gatt.services.sortedByDescending { it.uuid == HM10_SERVICE }
        for (service in services) {
            if (service.uuid in STANDARD_SERVICES) continue
            val write = service.characteristics.firstOrNull { it.properties and writable != 0 } ?: continue
            val notify = service.characteristics.firstOrNull { it.properties and notifying != 0 } ?: continue
            Log.i(TAG, "serial port on ${service.uuid}")
            return Profile("uart", write = write, notify = notify)
        }
        return null
    }

    private fun writeTypeFor(characteristic: BluetoothGattCharacteristic): Int {
        val props = characteristic.properties
        return if (props and BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE != 0) {
            BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE
        } else {
            BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT
        }
    }

    /**
     * Writes S, then gives it time to leave before [then] closes the link. Closing right
     * after a write can drop it, and the wheels would run until the board's 400 ms watchdog.
     */
    private fun stopThen(then: () -> Unit) {
        latest = STOP_BYTES
        pump()
        handler.postDelayed({ then() }, LAST_STOP_MS)
    }

    @SuppressLint("MissingPermission")
    private fun pump() {
        if (inFlight) return
        val next = latest ?: return
        val current = gatt ?: return
        val characteristic = writeChar ?: return
        latest = null
        val token = ++writeToken
        inFlight = true
        val ok = try {
            if (Build.VERSION.SDK_INT >= 33) {
                current.writeCharacteristic(characteristic, next, writeType) == BluetoothStatusCodes.SUCCESS
            } else {
                @Suppress("DEPRECATION")
                characteristic.writeType = writeType
                @Suppress("DEPRECATION")
                characteristic.value = next
                @Suppress("DEPRECATION")
                current.writeCharacteristic(characteristic)
            }
        } catch (error: SecurityException) {
            Log.e(TAG, "write permission", error)
            false
        }
        if (!ok) {
            inFlight = false
            latest = next
            handler.postDelayed({ pump() }, 40)
            return
        }
        lastWrite = next.toString(Charsets.US_ASCII).trim() to SystemClock.elapsedRealtime()
        handler.postDelayed({ finishWrite(token) }, 80)
    }

    private fun finishWrite(token: Int) {
        if (token != writeToken || !inFlight) return
        inFlight = false
        pump()
    }

    private fun absorb(bytes: ByteArray) {
        incoming.append(bytes.toString(Charsets.UTF_8))
        while (true) {
            val newline = incoming.indexOf('\n')
            if (newline < 0) break
            val line = incoming.substring(0, newline)
            incoming.delete(0, newline + 1)
            val millivolts = parseMotorMillivolts(line) ?: continue
            snapshot = snapshot.copy(motorMv = millivolts)
        }
        if (incoming.length > 200) incoming.clear()
    }

    private fun scheduleReconnect() {
        if (!started) return
        val wait = nextBackoffMs(attempt)
        attempt += 1
        publish(if (adapter()?.isEnabled == true) "scanning" else "off")
        handler.postDelayed({ if (started) begin() }, wait)
    }

    @SuppressLint("MissingPermission")
    private fun closeGatt() {
        val current = gatt
        gatt = null
        writeChar = null
        inFlight = false
        try {
            current?.disconnect()
            current?.close()
        } catch (error: SecurityException) {
            Log.e(TAG, "gatt close", error)
        }
    }

    private fun publish(ble: String) {
        snapshot = if (ble == "connected") snapshot.copy(ble = ble) else snapshot.copy(ble = ble, id = null)
    }

    private fun adapter(): BluetoothAdapter? =
        app.getSystemService(BluetoothManager::class.java)?.adapter

    private val radio = object : BroadcastReceiver() {
        override fun onReceive(context: Context, intent: Intent) {
            handler.post {
                if (!started) return@post
                val state = intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, BluetoothAdapter.ERROR)
                if (state == BluetoothAdapter.STATE_OFF) {
                    if (snapshot.ble == "connected" && !lost) {
                        lost = true
                        onEvent?.invoke("ble_lost")
                    }
                    closeGatt()
                    publish("off")
                } else if (state == BluetoothAdapter.STATE_ON) {
                    begin()
                }
            }
        }
    }

    private companion object {
        const val TAG = "Kevin"
        const val PREFS = "kevin-board"
        const val MAC = "mac"
        const val MANUAL = "manual"
        /** How long the operator's "find another board" keeps the open scan going. */
        const val SEARCH_MS = 40_000L
        const val SCAN_WINDOW_MS = 8_000L
        const val SCAN_PAUSE_MS = 1_500L
        /** Time for the last S to leave before the link closes: a write takes up to 80 ms here. */
        const val LAST_STOP_MS = 150L
        val STOP_BYTES: ByteArray = STOP_LINE.toByteArray(Charsets.US_ASCII)
        const val PICK_TIMEOUT_MS = 12_000L
        /** A device not heard for this long drops off the operator's list. */
        const val NEARBY_TTL_MS = 25_000L
        const val NEARBY_MAX = 12
        val HM10_SERVICE: UUID = UUID.fromString("0000ffe0-0000-1000-8000-00805f9b34fb")
        val HM10_CHAR: UUID = UUID.fromString("0000ffe1-0000-1000-8000-00805f9b34fb")
        val NUS_SERVICE: UUID = UUID.fromString("6e400001-b5a3-f393-e0a9-e50e24dcca9e")
        val NUS_WRITE: UUID = UUID.fromString("6e400002-b5a3-f393-e0a9-e50e24dcca9e")
        val NUS_NOTIFY: UUID = UUID.fromString("6e400003-b5a3-f393-e0a9-e50e24dcca9e")
        val CCCD: UUID = UUID.fromString("00002902-0000-1000-8000-00805f9b34fb")
        /** Generic access, generic attribute, device info, battery: never the serial port. */
        val STANDARD_SERVICES: Set<UUID> = listOf("1800", "1801", "180a", "180f").map {
            UUID.fromString("0000$it-0000-1000-8000-00805f9b34fb")
        }.toSet()

        fun knownName(name: String?): Boolean {
            if (name.isNullOrBlank()) return false
            return listOf("HMSoft", "BT05", "MLT-BT05", "JDY", "VEXLE2", "Kevin").any { token ->
                name.contains(token, ignoreCase = true)
            }
        }
    }
}
