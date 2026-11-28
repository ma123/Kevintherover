package dev.kevintherover.robot.runtime

import android.app.Application
import android.content.Intent
import android.os.SystemClock
import android.util.Log
import androidx.core.content.ContextCompat
import dev.kevintherover.robot.BuildConfig
import dev.kevintherover.robot.ble.MotorBoard
import dev.kevintherover.robot.call.RobotCall
import dev.kevintherover.robot.call.SignalLink
import dev.kevintherover.robot.drive.STOP_LINE
import dev.kevintherover.robot.drive.boardLine
import dev.kevintherover.robot.net.registerDevice
import dev.kevintherover.robot.protocol.DriveCommand
import dev.kevintherover.robot.protocol.OperatorCommand
import dev.kevintherover.robot.protocol.StopCommand
import dev.kevintherover.robot.protocol.TelemetryMessage
import dev.kevintherover.robot.service.RobotService
import dev.kevintherover.robot.session.AppSecrets
import dev.kevintherover.robot.session.createRobotClient
import dev.kevintherover.robot.session.ensureRobotSession
import dev.kevintherover.robot.telemetry.PhoneSensors
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.auth
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.asCoroutineDispatcher
import kotlinx.coroutines.delay
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.concurrent.Executors

enum class Screen { Setup, Working, Pairing, Face, Asleep }
enum class Expression { Sleeping, Happy, Talking, Scared }

data class UiState(
    val screen: Screen = Screen.Working,
    val expression: Expression = Expression.Sleeping,
    val statusShown: Boolean = true,
    val ble: String = "Looking for the board",
    val net: String = "No network",
    val operator: String = "Waiting for an operator",
    val message: String? = null,
    val code: String? = null,
)

class RobotRuntime(private val app: Application) {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private val secrets = AppSecrets.fromBuild()
    private val prefs = app.getSharedPreferences(PREFS, Application.MODE_PRIVATE)
    private val signalDispatcher = Executors.newSingleThreadExecutor { Thread(it, "kevin-signal") }.asCoroutineDispatcher()
    private val callDispatcher = Executors.newSingleThreadExecutor { Thread(it, "kevin-rtc") }.asCoroutineDispatcher()

    private val _ui = MutableStateFlow(UiState())
    val ui: StateFlow<UiState> = _ui

    private var client: SupabaseClient? = null
    private var registerJob: Job? = null
    private var safetyJob: Job? = null
    private var telemetryJob: Job? = null
    private var talkJob: Job? = null
    private var signal: SignalLink? = null
    private var call: RobotCall? = null
    private var board: MotorBoard? = null
    private var sensors: PhoneSensors? = null
    private var missionId: String? = null
    private var userStopped = prefs.getBoolean(STOPPED, false)
    private var linkLive = false
    private var talking = false
    private var scaredUntil = 0L
    private var boardLost = false
    private var lowBatterySent = false
    private var left = 0
    private var right = 0
    private var lastDriveAt = 0L
    private val driveLock = Any()
    private val mission = Mutex()

    fun wake() {
        if (userStopped) {
            _ui.update { it.copy(screen = Screen.Asleep, message = null) }
            return
        }
        if (!secrets.ready) {
            _ui.update { it.copy(screen = Screen.Setup, message = null) }
            return
        }
        if (registerJob?.isActive == true) return
        registerJob = scope.launch { registerLoop() }
    }

    fun wakeFromTap() {
        userStopped = false
        prefs.edit().putBoolean(STOPPED, false).apply()
        wake()
    }

    fun sleep() {
        userStopped = true
        prefs.edit().putBoolean(STOPPED, true).apply()
        scope.launch {
            mission.withLock { stopMission(stopService = true) }
            _ui.update { it.copy(screen = Screen.Asleep, expression = Expression.Sleeping, message = null) }
        }
    }

    fun toggleStatus() {
        _ui.update { it.copy(statusShown = !it.statusShown) }
    }

    private suspend fun registerLoop() {
        _ui.update { it.copy(screen = Screen.Working, message = "Signing in.") }
        while (!userStopped) {
            try {
                val supabase = client ?: createRobotClient(app, secrets).also { client = it }
                ensureRobotSession(supabase)
                val row = registerDevice(supabase)
                _ui.update { it.copy(message = null) }
                mission.withLock {
                    if (userStopped) return@withLock
                    if (row.paired) {
                        _ui.update { state ->
                            state.copy(screen = Screen.Face, code = null, expression = expression())
                        }
                        if (missionId != row.robotId) {
                            stopMission(stopService = false)
                            startMission(supabase, row.robotId)
                        }
                    } else {
                        if (missionId != null) stopMission(stopService = true)
                        _ui.update {
                            it.copy(
                                screen = Screen.Pairing,
                                code = row.pairCode,
                                expression = Expression.Sleeping,
                                operator = "Waiting for an operator",
                            )
                        }
                    }
                }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                Log.e(TAG, "register failed", error)
                _ui.update { it.copy(message = "I couldn't reach home. I'll try again.") }
            }
            delay(5_000)
        }
    }

    private suspend fun startMission(supabase: SupabaseClient, robotId: String) {
        missionId = robotId
        ContextCompat.startForegroundService(app, Intent(app, RobotService::class.java))
        val startedBoard = MotorBoard(app)
        val startedSensors = PhoneSensors(app)
        withContext(Dispatchers.Main) {
            startedBoard.onEvent = { kind -> onRobotEvent(kind) }
            startedSensors.onEvent = { kind -> onRobotEvent(kind) }
            startedBoard.start()
            startedSensors.start()
        }
        board = startedBoard
        sensors = startedSensors
        val startedCall = RobotCall(
            context = app,
            dispatcher = callDispatcher,
            webBaseUrl = secrets.webBaseUrl,
            accessToken = { supabase.auth.currentAccessTokenOrNull().orEmpty() },
            onSignal = { message -> signal?.send(message) },
            onCommand = { command -> onCommand(command) },
            onLink = { live ->
                linkLive = live
                if (!live) {
                    synchronized(driveLock) { lastDriveAt = 0L }
                    board?.send(STOP_LINE)
                }
                refreshFace()
            },
            onError = { text ->
                Log.e(TAG, text)
                _ui.update { it.copy(message = text) }
            },
        )
        call = startedCall
        val link = SignalLink(
            supabase = supabase,
            robotId = robotId,
            appVersion = BuildConfig.VERSION_NAME,
            dispatcher = signalDispatcher,
            onSignal = { message -> startedCall.onSignal(message) },
            onStatus = { status ->
                if (status == "error") {
                    _ui.update { it.copy(message = "The signal channel dropped. I'll keep trying.") }
                }
            },
        )
        signal = link
        link.start()
        safetyJob = scope.launch { safetyLoop() }
        telemetryJob = scope.launch { telemetryLoop() }
        talkJob = scope.launch { talkLoop() }
        refreshFace()
    }

    private suspend fun stopMission(stopService: Boolean) {
        safetyJob?.cancel()
        telemetryJob?.cancel()
        talkJob?.cancel()
        safetyJob = null
        telemetryJob = null
        talkJob = null
        val link = signal
        val activeCall = call
        signal = null
        call = null
        link?.close()
        activeCall?.close()
        linkLive = false
        talking = false
        synchronized(driveLock) { lastDriveAt = 0L }
        withContext(Dispatchers.Main) {
            board?.send(STOP_LINE)
            board?.stop()
            sensors?.stop()
        }
        board = null
        sensors = null
        missionId = null
        if (stopService) {
            app.stopService(Intent(app, RobotService::class.java))
        }
    }

    private suspend fun safetyLoop() {
        while (scope.isActive) {
            val now = SystemClock.elapsedRealtime()
            val line = synchronized(driveLock) {
                boardLine(linkLive, lastDriveAt, now, left, right)
            }
            board?.send(line)
            delay(50)
        }
    }

    private suspend fun telemetryLoop() {
        val started = SystemClock.elapsedRealtime()
        while (scope.isActive) {
            val active = call
            active?.refreshMedia()
            board?.requestRssi()
            val sample = sensors?.snapshot()
            val boardSample = board?.snapshot
            val phone = sample?.phone
            if (phone != null && phone.battery in 1..14 && !phone.charging && !lowBatterySent) {
                lowBatterySent = true
                onRobotEvent("low_battery")
            } else if (phone != null && (phone.battery > 20 || phone.charging)) {
                lowBatterySent = false
            }
            val message = TelemetryMessage(
                ts = System.currentTimeMillis(),
                gps = sample?.gps,
                motion = sample?.motion,
                phone = phone,
                net = sample?.net,
                env = sample?.env,
                board = boardSample?.let {
                    dev.kevintherover.robot.protocol.BoardSample(
                        ble = it.ble,
                        rssi = it.rssi,
                        profile = it.profile,
                        motorMv = it.motorMv,
                    )
                },
                media = active?.media(),
                uptimeS = (SystemClock.elapsedRealtime() - started) / 1000,
            )
            active?.sendTelemetry(message)
            _ui.update {
                it.copy(
                    ble = bleLabel(boardSample?.ble ?: "off"),
                    net = netLabel(sample?.net?.type ?: "NONE"),
                    operator = if (linkLive) "Operator here" else "Waiting for an operator",
                    expression = expression(),
                )
            }
            delay(1_000)
        }
    }

    private suspend fun talkLoop() {
        while (scope.isActive) {
            val level = if (linkLive) call?.audioLevel() ?: 0.0 else 0.0
            val nowTalking = level > 0.02
            if (nowTalking != talking) {
                talking = nowTalking
                refreshFace()
            }
            delay(200)
        }
    }

    private fun onCommand(command: OperatorCommand) {
        when (command) {
            is DriveCommand -> synchronized(driveLock) {
                left = command.l
                right = command.r
                lastDriveAt = SystemClock.elapsedRealtime()
            }
            is StopCommand -> {
                synchronized(driveLock) { lastDriveAt = 0L }
                board?.send(STOP_LINE)
            }
            else -> Unit
        }
    }

    private fun onRobotEvent(kind: String) {
        if (kind == "bump") scaredUntil = SystemClock.elapsedRealtime() + 2_000
        if (kind == "ble_lost") boardLost = true
        if (kind == "ble_ok") boardLost = false
        call?.sendEvent(kind)
        refreshFace()
    }

    private fun refreshFace() {
        _ui.update { it.copy(expression = expression()) }
    }

    private fun expression(): Expression {
        val scared = boardLost || SystemClock.elapsedRealtime() < scaredUntil
        if (scared && missionId != null) return Expression.Scared
        if (talking && linkLive) return Expression.Talking
        if (linkLive) return Expression.Happy
        return Expression.Sleeping
    }

    private fun bleLabel(ble: String): String = when (ble) {
        "connected" -> "Board connected"
        "scanning" -> "Looking for the board"
        else -> "Bluetooth is off"
    }

    private fun netLabel(type: String): String = when (type) {
        "LTE" -> "LTE"
        "5G" -> "5G"
        "WIFI" -> "Wi-Fi"
        else -> "No network"
    }

    private companion object {
        const val TAG = "Kevin"
        const val PREFS = "kevin-robot"
        const val STOPPED = "stopped"
    }
}
