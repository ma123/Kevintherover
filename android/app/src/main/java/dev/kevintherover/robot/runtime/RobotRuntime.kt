package dev.kevintherover.robot.runtime

import android.app.Application
import android.content.Context
import android.content.Intent
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.SystemClock
import androidx.core.content.ContextCompat
import dev.kevintherover.robot.BuildConfig
import dev.kevintherover.robot.ble.MotorBoard
import dev.kevintherover.robot.call.RobotCall
import dev.kevintherover.robot.call.SignalLink
import dev.kevintherover.robot.drive.BoardPacer
import dev.kevintherover.robot.drive.GeoPoint
import dev.kevintherover.robot.drive.Pilot
import dev.kevintherover.robot.drive.PilotMode
import dev.kevintherover.robot.drive.PilotReason
import dev.kevintherover.robot.drive.PilotSense
import dev.kevintherover.robot.drive.PilotStatus
import dev.kevintherover.robot.drive.STOP_LINE
import dev.kevintherover.robot.drive.Wheels
import dev.kevintherover.robot.drive.driveLine
import dev.kevintherover.robot.log.DriveLine
import dev.kevintherover.robot.log.DriveLogPacer
import dev.kevintherover.robot.log.KevinLog
import dev.kevintherover.robot.log.Log
import dev.kevintherover.robot.log.rounded
import dev.kevintherover.robot.net.fetchRobotMode
import dev.kevintherover.robot.net.batteryNow
import dev.kevintherover.robot.net.registerDevice
import dev.kevintherover.robot.net.sendHeartbeat
import dev.kevintherover.robot.protocol.AutoCommand
import dev.kevintherover.robot.protocol.AutoSample
import dev.kevintherover.robot.protocol.BoardCommand
import dev.kevintherover.robot.protocol.BoardReleaseCommand
import dev.kevintherover.robot.protocol.BoardSearchCommand
import dev.kevintherover.robot.protocol.DRIVE_WATCHDOG_MS
import dev.kevintherover.robot.protocol.DriveCommand
import dev.kevintherover.robot.protocol.MODE_CAMERA
import dev.kevintherover.robot.protocol.MODE_ROBOT
import dev.kevintherover.robot.protocol.MicCommand
import dev.kevintherover.robot.protocol.EyeCommand
import dev.kevintherover.robot.protocol.OperatorCommand
import dev.kevintherover.robot.protocol.PhoneSample
import dev.kevintherover.robot.protocol.ViewSample
import dev.kevintherover.robot.vision.CameraRig
import dev.kevintherover.robot.vision.EyeUse
import dev.kevintherover.robot.vision.EyeWorker
import dev.kevintherover.robot.vision.backLensFov
import dev.kevintherover.robot.vision.createEye
import dev.kevintherover.robot.protocol.POWER_AWAKE
import dev.kevintherover.robot.protocol.POWER_STANDBY
import dev.kevintherover.robot.protocol.StopCommand
import dev.kevintherover.robot.protocol.TelemetryMessage
import dev.kevintherover.robot.service.RobotService
import dev.kevintherover.robot.session.AppSecrets
import dev.kevintherover.robot.session.DeviceKey
import dev.kevintherover.robot.session.createRobotClient
import dev.kevintherover.robot.session.ensureRobotSession
import dev.kevintherover.robot.telemetry.PhoneSensors
import dev.kevintherover.robot.trip.TripRecorder
import dev.kevintherover.robot.trip.TripSample
import dev.kevintherover.robot.trip.TripStore
import dev.kevintherover.robot.trip.TripUploader
import dev.kevintherover.robot.net.requestMotionAlert
import dev.kevintherover.robot.watch.CameraEvents
import dev.kevintherover.robot.watch.MotionClips
import dev.kevintherover.robot.watch.TiltWatch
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
import kotlin.math.roundToInt

/**
 * Asleep: off. The channel is closed, so only a tap on the phone wakes it.
 * Standby: the mission ended. Camera, microphone, sensors, and the board are off,
 * the screen is dark, and the channel stays open so mission control can wake it.
 */
enum class Screen { Setup, Working, Pairing, Face, Standby, Asleep }

/** The status line while Auto drives. */
const val DRIVING_MYSELF = "Driving by myself"

data class UiState(
    val screen: Screen = Screen.Working,
    val expression: Expression = Expression.Sleeping,
    /** Where the eyes look while turning: -1 left, 0 ahead, 1 right. */
    val look: Float = 0f,
    val statusShown: Boolean = true,
    val ble: String = "Looking for the board",
    val net: String = "No network",
    val operator: String = "Waiting for an operator",
    val message: String? = null,
    val code: String? = null,
    /** Camera mode: the screen shows a security camera's status instead of the face. */
    val cameraMode: Boolean = false,
    val camera: CameraInputs = CameraInputs(),
    val battery: Int? = null,
    val charging: Boolean = false,
    /** Wall-clock time of the last motion event, for "last motion 14:32". */
    val lastMotionAt: Long? = null,
    val motionToday: Int = 0,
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
    private var heartbeatJob: Job? = null
    private var talkJob: Job? = null
    private var messageJob: Job? = null
    private var signal: SignalLink? = null
    private var call: RobotCall? = null
    private var board: MotorBoard? = null
    private var sensors: PhoneSensors? = null
    @Volatile private var missionId: String? = null
    // Touched from the call, BLE, sensor, and coroutine threads.
    @Volatile private var userStopped = prefs.getBoolean(STOPPED, false)
    // Survives a restart, so a phone left on standby does not come back with the camera on.
    @Volatile private var inStandby = prefs.getBoolean(STANDBY, false)
    // Camera mode: a security camera. No driving, no motor board, no trips, and no
    // automatic standby. Kept across restarts; the robot row is the source of truth.
    @Volatile private var cameraMode = prefs.getString(MODE, MODE_ROBOT) == MODE_CAMERA

    init {
        // The screen matches the saved mode from the first frame, not after a second.
        _ui.update { it.copy(cameraMode = cameraMode) }
    }
    // Last time an operator's call was live, for the automatic standby.
    @Volatile private var lastOperatorAt = 0L
    @Volatile private var linkLive = false
    @Volatile private var talking = false
    @Volatile private var scaredUntil = 0L
    /** He looks worried for a moment when the board drops, then cheers up while it reconnects. */
    @Volatile private var worriedUntil = 0L
    // Face inputs beyond the safety ones: a greeting, "Hear" on, a tired phone, a call
    // being set up.
    @Volatile private var helloUntil = 0L
    @Volatile private var listening = false
    @Volatile private var tired = false
    @Volatile private var callingUntil = 0L
    @Volatile private var fallen = false
    // Where the call is when no operator is connected yet; shown on the status line.
    @Volatile private var callStage: String? = null
    private var lowBatterySent = false
    /** Decides who turns the wheels. Every touch under [driveLock]. */
    private val pilot = Pilot()
    private val driveLock = Any()

    /** The wheels turned since the last trip sample: a drive shorter than a second counts too. */
    @Volatile private var droveSinceSample = false
    /** What the last safety tick sent to the wheels. */
    @Volatile private var wheelsNow = Wheels(0, 0, "nobody")
    /** The pilot's state as mission control last heard it. Changed under [driveLock]. */
    @Volatile private var autoSample = AutoSample(mode = "manual", rev = 0)
    private var pilotShown = PilotStatus()
    @Volatile private var lastPhone: PhoneSample? = null
    private val eyePrefs = app.getSharedPreferences("kevin-eyes", Context.MODE_PRIVATE)
    /** Null until there is a model, see createEye. */
    private val eyes: EyeWorker? = createEye(app)?.let { eye ->
        val fov = backLensFov(app) ?: CameraRig.DEFAULT_FOV
        val height = eyePrefs.getInt(EYE_HEIGHT, (CameraRig.DEFAULT_HEIGHT_M * 100).toInt())
        EyeWorker(
            eye = eye,
            executor = Executors.newSingleThreadExecutor { Thread(it, "kevin-eyes") },
            clock = SystemClock::elapsedRealtime,
            pitch = { sensors?.position()?.motion?.pitch },
        ).also { it.rig = CameraRig(height / 100.0, fov) }
    }
    /** A new model only watches until somebody trusts it with the brake. */
    @Volatile private var eyeUse = EyeUse.of(eyePrefs.getString(EYE_USE, null)) ?: EyeUse.Watch
    private val mission = Mutex()
    // Trips: written on their own IO coroutine, uploaded when there is internet.
    private val tripStore = TripStore(app.filesDir)
    private val tripUploader = TripUploader(app, tripStore, client = { client }, callLive = { linkLive }, currentRobot = { missionId })
    private val trips = TripRecorder(tripStore, onFinished = { tripUploader.kick() })
    // Camera mode: motion events for mission control.
    private val cameraEvents = CameraEvents(scope, client = { client }, onFreshEvent = { requestAlert() })
    private val motionClips = MotionClips(app.filesDir, scope, client = { client })
    // Wall-clock times of motion events, for the camera screen. Guarded by itself.
    private val motionTimes = ArrayDeque<Long>()
    // Touched by the telemetry loop only.
    private val tiltWatch = TiltWatch()

    init {
        tripUploader.start()
    }

    fun wake() {
        if (userStopped) {
            _ui.update { it.copy(screen = Screen.Asleep, message = null) }
            return
        }
        if (!secrets.ready) {
            _ui.update { it.copy(screen = Screen.Setup, message = null) }
            return
        }
        if (heartbeatJob?.isActive != true) heartbeatJob = scope.launch { heartbeatLoop() }
        if (registerJob?.isActive == true) return
        registerJob = scope.launch { registerLoop() }
    }

    /**
     * Camera mode: tell the server once a minute that this camera is alive, with its
     * battery and charger. Runs apart from the mission, so standby still counts as alive;
     * only a phone that is off, asleep without network, or crashed goes quiet. Ends when
     * the phone is turned off from mission control.
     */
    private suspend fun heartbeatLoop() {
        while (scope.isActive && !userStopped) {
            val supabase = client
            if (cameraMode && supabase != null && supabase.auth.currentSessionOrNull() != null) {
                val battery = batteryNow(app)
                try {
                    sendHeartbeat(supabase, battery?.first, battery?.second)
                } catch (error: CancellationException) {
                    throw error
                } catch (error: Exception) {
                    Log.w(TAG, "heartbeat failed", error)
                }
            }
            delay(HEARTBEAT_MS)
        }
    }

    fun wakeFromTap() {
        userStopped = false
        setStandby(false)
        prefs.edit().putBoolean(STOPPED, false).apply()
        wake()
    }

    /** Off. Closes the channel too, so mission control cannot wake it; a tap on the phone can. */
    fun sleep() {
        userStopped = true
        setStandby(false)
        prefs.edit().putBoolean(STOPPED, true).apply()
        scope.launch {
            mission.withLock { stopMission(stopService = true) }
            _ui.update { it.copy(screen = Screen.Asleep, expression = Expression.Sleeping, message = null) }
        }
    }

    /** End the mission but stay reachable: from mission control, the notification, or idle time. */
    fun standby() {
        scope.launch {
            mission.withLock {
                if (missionId == null || inStandby || userStopped) return@withLock
                setStandby(true)
                // Tell mission control first, so it hangs up instead of calling again.
                signal?.setPower(POWER_STANDBY)
                stopActive(tripEndedBy = "standby")
                _ui.update {
                    it.copy(screen = Screen.Standby, expression = Expression.Sleeping, operator = "On standby", message = null)
                }
                RobotService.refresh(app, standby = true)
                Log.i(TAG, "standby")
            }
        }
    }

    /** Standby to awake: from mission control, the notification, or a tap. */
    fun resume() {
        scope.launch {
            mission.withLock {
                if (!inStandby || userStopped) return@withLock
                setStandby(false)
                val supabase = client
                if (missionId != null && supabase != null) {
                    // The call must exist before presence says awake, or the first offer is lost.
                    startActive(supabase)
                    signal?.setPower(POWER_AWAKE)
                }
                _ui.update { it.copy(screen = Screen.Face, expression = expression(), message = null) }
                RobotService.refresh(app, standby = false)
                Log.i(TAG, "awake")
            }
        }
    }

    private fun setStandby(value: Boolean) {
        inStandby = value
        prefs.edit().putBoolean(STANDBY, value).apply()
    }

    /**
     * Robot or camera, from mission control's broadcast or the robot row. Camera: wheels
     * stop, the board is let go (not forgotten), the trip ends, and a phone on standby
     * wakes, because a security camera watches with nobody there. Robot: the board comes
     * back and the 10-minute standby counts from now.
     */
    fun applyMode(mode: String) {
        scope.launch {
            mission.withLock {
                val camera = mode == MODE_CAMERA
                if (camera == cameraMode) return@withLock
                cameraMode = camera
                _ui.update { it.copy(cameraMode = camera) }
                prefs.edit().putString(MODE, mode).apply()
                Log.i(TAG, "mode $mode")
                if (missionId == null || userStopped) return@withLock
                if (camera) {
                    synchronized(driveLock) { pilot.stop() }
                    tellAuto()
                    trips.stop(System.currentTimeMillis(), "mode")
                    val oldBoard = board
                    board = null
                    withContext(Dispatchers.Main) {
                        oldBoard?.send(STOP_LINE)
                        oldBoard?.stop()
                    }
                } else if (call != null && board == null) {
                    board = startBoard()
                }
                lastOperatorAt = SystemClock.elapsedRealtime()
            }
            if (mode == MODE_CAMERA) resume()
            refreshFace()
        }
    }

    private suspend fun startBoard(): MotorBoard {
        val started = MotorBoard(app)
        withContext(Dispatchers.Main) {
            started.onEvent = { kind -> onRobotEvent(kind) }
            started.start()
        }
        started.setFast(linkLive)
        return started
    }

    /** The row's mode: before a mission just remember it; during one, switch. */
    private fun syncMode(mode: String) {
        val camera = mode == MODE_CAMERA
        if (camera == cameraMode) return
        if (missionId == null) {
            cameraMode = camera
            _ui.update { it.copy(cameraMode = camera) }
            prefs.edit().putString(MODE, mode).apply()
        } else {
            applyMode(mode)
        }
    }

    private fun onPower(type: String) {
        when (type) {
            "wake" -> resume()
            "standby" -> standby()
            "off" -> sleep()
        }
    }

    /** Called when the face comes to the foreground: retries a service the system refused earlier. */
    fun ensureForeground() {
        if (missionId != null && !userStopped) startService()
    }

    private fun startService() {
        try {
            ContextCompat.startForegroundService(app, Intent(app, RobotService::class.java))
        } catch (error: Exception) {
            // Android 12+ refuses a foreground service started from the background.
            // The call still works while the face is on screen; ensureForeground() retries.
            Log.e(TAG, "foreground service refused", error)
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
                // Trips recorded offline go up once the session works again.
                tripUploader.kick()
                cameraEvents.flush()
                motionClips.flush()
                val row = registerDevice(supabase, DeviceKey.get(app))
                _ui.update { it.copy(message = null) }
                // The owner may have switched modes while the phone was away. Before the
                // mission starts, so a camera never connects to the motor board.
                if (row.paired) {
                    try {
                        fetchRobotMode(supabase, row.robotId)?.let { mode -> syncMode(mode) }
                    } catch (error: CancellationException) {
                        throw error
                    } catch (error: Exception) {
                        Log.w(TAG, "mode check failed", error)
                    }
                }
                mission.withLock {
                    if (userStopped) return@withLock
                    if (row.paired) {
                        _ui.update { state ->
                            state.copy(
                                screen = if (inStandby) Screen.Standby else Screen.Face,
                                code = null,
                                expression = expression(),
                            )
                        }
                        if (missionId != row.robotId) {
                            stopMission(stopService = false)
                            try {
                                startMission(supabase, row.robotId)
                                // Trips wait for the robot they belong to; it is known now.
                                tripUploader.kick()
                            } catch (error: CancellationException) {
                                throw error
                            } catch (error: Exception) {
                                // Leave missionId empty so the next poll tries again.
                                stopMission(stopService = false)
                                throw error
                            }
                        }
                    } else {
                        if (missionId != null) stopMission(stopService = true)
                        // Removed from the account: a new owner starts awake.
                        setStandby(false)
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
                showMessage("I couldn't reach home. I'll try again.")
            }
            // While pairing, check often so the face appears soon after the claim.
            // Once paired, the poll only notices a rename or a removal.
            delay(if (missionId != null) PAIRED_POLL_MS else PAIRING_POLL_MS)
        }
    }

    private suspend fun startMission(supabase: SupabaseClient, robotId: String) {
        missionId = robotId
        startService()
        val link = SignalLink(
            supabase = supabase,
            robotId = robotId,
            appVersion = BuildConfig.VERSION_NAME,
            dispatcher = signalDispatcher,
            // On standby there is no call; mission control does not offer then anyway.
            onSignal = { message -> call?.onSignal(message) },
            onStatus = { status ->
                when (status) {
                    "error" -> {
                        callStage = "Signal: reconnecting"
                        showMessage("The signal channel dropped. I'll keep trying.")
                    }
                    "joined" -> callStage = if (inStandby) "On standby" else "Signal: joined, waiting for an operator"
                    "unreadable" -> showMessage("I got a call signal I couldn't read.")
                }
            },
            power = if (inStandby) POWER_STANDBY else POWER_AWAKE,
            onPower = { type -> onPower(type) },
            onMode = { mode -> applyMode(mode) },
        )
        signal = link
        if (!inStandby) startActive(supabase)
        link.start()
        RobotService.refresh(app, inStandby)
        refreshFace()
    }

    /** Board, sensors, camera call, and their loops: everything standby turns off. */
    private suspend fun startActive(supabase: SupabaseClient) {
        // A camera has no wheels to drive: no Bluetooth board.
        board = if (cameraMode) null else startBoard()
        val startedSensors = PhoneSensors(app)
        withContext(Dispatchers.Main) {
            startedSensors.onEvent = { kind -> onRobotEvent(kind) }
            startedSensors.start()
        }
        sensors = startedSensors
        call = RobotCall(
            context = app,
            dispatcher = callDispatcher,
            webBaseUrl = secrets.webBaseUrl,
            accessToken = { supabase.auth.currentAccessTokenOrNull().orEmpty() },
            sendSignal = { message -> signal?.send(message) },
            onCommand = { command -> onCommand(command) },
            onLink = { live ->
                val arrived = live && !linkLive
                if (live != linkLive) Log.i(TAG, if (live) "link live" else "link lost")
                linkLive = live
                if (arrived) helloUntil = SystemClock.elapsedRealtime() + HELLO_MS
                if (!live) listening = false
                if (live) lastOperatorAt = SystemClock.elapsedRealtime()
                board?.setFast(live)
                if (!live) {
                    synchronized(driveLock) { pilot.linkLost() }
                    board?.send(STOP_LINE)
                }
                tellAuto()
                refreshFace()
            },
            onError = { text ->
                Log.e(TAG, text)
                showMessage(text)
            },
            onBye = { trips.bye(System.currentTimeMillis()) },
            onMotion = { score -> onMotion(score) },
            // With clips off, frames are not copied for them at all.
            watchFrames = if (CLIPS_ENABLED) motionClips else null,
            onCovered = { onTamper("covered") },
            exportLogs = { hours -> KevinLog.export(hours) },
            driving = { currentDrive() != null },
            eyes = eyes,
            seeing = { eyeUse != EyeUse.Off && !cameraMode },
            onStage = { stage ->
                callStage = stage
                val failed = listOf("no route", "failed", "lost").any { it in stage }
                callingUntil = if (failed) 0L else SystemClock.elapsedRealtime() + CALLING_MS
                if (!linkLive) _ui.update { it.copy(operator = stage) }
            },
        )
        call?.prepare()
        lastOperatorAt = SystemClock.elapsedRealtime()
        safetyJob = scope.launch { safetyLoop() }
        telemetryJob = scope.launch { telemetryLoop() }
        talkJob = scope.launch { talkLoop() }
    }

    private suspend fun stopMission(stopService: Boolean) {
        stopActive()
        val link = signal
        signal = null
        link?.close()
        callStage = null
        missionId = null
        if (stopService) {
            app.stopService(Intent(app, RobotService::class.java))
        }
    }

    private suspend fun stopActive(tripEndedBy: String = "off") {
        trips.stop(System.currentTimeMillis(), tripEndedBy)
        safetyJob?.cancel()
        telemetryJob?.cancel()
        talkJob?.cancel()
        safetyJob = null
        telemetryJob = null
        talkJob = null
        val activeCall = call
        call = null
        activeCall?.close()
        linkLive = false
        talking = false
        listening = false
        helloUntil = 0L
        callingUntil = 0L
        worriedUntil = 0L
        synchronized(driveLock) {
            pilot.stop()
            pilot.forgetNorth()
        }
        wheelsNow = Wheels(0, 0, "nobody")
        tellAuto()
        withContext(Dispatchers.Main) {
            board?.send(STOP_LINE)
            board?.stop()
            sensors?.stop()
        }
        board = null
        sensors = null
    }

    private suspend fun safetyLoop() {
        // One pacer per loop: a new loop (a new board after standby) sends its first line at once.
        val pacer = BoardPacer()
        val logPacer = DriveLogPacer()
        var wasDriving = false
        while (scope.isActive) {
            val now = SystemClock.elapsedRealtime()
            val sense = pilotSense(now)
            val (wheels, quiet) = synchronized(driveLock) { pilot.tick(sense) to pilot.operatorQuiet }
            wheelsNow = wheels
            if (wheels.moving) droveSinceSample = true
            val line = if (wheels.moving) driveLine(wheels.left, wheels.right) else STOP_LINE
            pacer.next(line, now)?.let { board?.send(it) }
            tellAuto()
            val driving = wheels.by == "operator"
            // Not a stop from the operator: the commands just ended.
            if (wasDriving && wheels.by == "nobody" && linkLive && quiet) {
                Log.w(TAG, "watchdog: no drive for $DRIVE_WATCHDOG_MS ms, wheels stopped")
            }
            wasDriving = driving
            logDrive(logPacer, now)
            delay(50)
        }
    }

    private fun pilotSense(now: Long): PilotSense {
        val here = sensors
        val motion = here?.position()?.motion
        val phone = lastPhone
        return PilotSense(
            nowMs = now,
            linkLive = linkLive,
            boardReady = !cameraMode && board?.snapshot?.ble == "connected",
            yaw = here?.steering(),
            pitch = motion?.pitch ?: 0.0,
            roll = motion?.roll ?: 0.0,
            fallen = motion?.flipped == true,
            bumpAtMs = here?.bumpAt ?: 0L,
            batteryLow = phone != null && phone.battery < AUTO_MIN_BATTERY && !phone.charging,
            hot = phone?.thermal == "severe",
            place = here?.place(),
            view = eyes?.view?.takeIf { call?.facing == "back" },
            eyes = if (eyes == null) EyeUse.Off else eyeUse,
            lookMs = eyes?.intervalMs ?: 0,
        )
    }

    private fun viewSample(): ViewSample? {
        val worker = eyes ?: return null
        val view = worker.view?.takeIf { SystemClock.elapsedRealtime() - it.atMs <= Pilot.VIEW_AGE_MS }
        return ViewSample(
            eye = worker.name,
            use = eyeUse.wire,
            heightCm = (worker.rig.height * 100).roundToInt(),
            costMs = worker.costMs.roundToInt(),
            everyMs = worker.intervalMs.toInt(),
            left = view?.let { rounded(it.left, 1) },
            center = view?.let { rounded(it.center, 1) },
            right = view?.let { rounded(it.right, 1) },
        )
    }

    private fun onEye(command: EyeCommand) {
        val worker = eyes ?: return
        val edit = eyePrefs.edit()
        EyeUse.of(command.use)?.let {
            eyeUse = it
            edit.putString(EYE_USE, it.wire)
        }
        command.heightCm?.let {
            worker.rig = worker.rig.copy(height = it / 100.0)
            edit.putInt(EYE_HEIGHT, it)
        }
        edit.apply()
        Log.i(TAG, "eyes: ${eyeUse.wire}, camera ${worker.rig.height} m high")
    }

    /** After anything that can change who drives: the log, mission control, and the beeps. */
    private fun tellAuto() {
        val status: PilotStatus
        val sample: AutoSample
        val before: PilotStatus
        synchronized(driveLock) {
            status = pilot.status
            before = pilotShown
            if (status == before) return
            pilotShown = status
            sample = AutoSample(
                mode = when (status.mode) {
                    PilotMode.Manual -> "manual"
                    PilotMode.Auto -> "auto"
                    PilotMode.Paused -> "paused"
                },
                rev = autoSample.rev + 1,
                reason = status.reason?.wire,
                id = status.id,
                canResume = status.canResume,
                secondsLeft = status.secondsLeft,
                points = status.points,
                point = status.point,
                metersLeft = status.metersLeft,
                phase = status.phase,
                north = status.north,
            )
            autoSample = sample
        }
        call?.sendAuto(sample)
        // The seconds count down too; that is not worth a line.
        val same = status.mode == before.mode && status.reason == before.reason && status.id == before.id &&
            status.point == before.point && status.phase == before.phase && status.north == before.north
        if (same) return
        val left = if (sample.points > 0) {
            "point ${sample.point} of ${sample.points}, ${sample.metersLeft} m left"
        } else {
            "${sample.secondsLeft} s left"
        }
        Log.i(TAG, "pilot: ${listOfNotNull(sample.mode, sample.reason, sample.phase).joinToString(" ")}, $left")
        if (status.mode == PilotMode.Auto && before.mode != PilotMode.Auto) scope.launch { beep() }
        refreshFace()
    }

    /** Before he drives himself, the people around him hear it. */
    private suspend fun beep() {
        val tone = try {
            ToneGenerator(AudioManager.STREAM_ALARM, BEEP_VOLUME)
        } catch (error: RuntimeException) {
            Log.w(TAG, "no beep", error)
            return
        }
        try {
            repeat(3) {
                if (autoSample.mode != "auto") return
                tone.startTone(ToneGenerator.TONE_PROP_BEEP, 200)
                delay(600)
            }
        } finally {
            tone.release()
        }
    }

    /** One line of the drive log when it is due. The wheels come first: this only hands it over. */
    private fun logDrive(pacer: DriveLogPacer, now: Long) {
        val wheels = wheelsNow
        when (pacer.next(now, linkLive && !cameraMode, wheels.moving)) {
            DriveLogPacer.Step.Skip -> return
            DriveLogPacer.Step.End -> {
                KevinLog.endDrive()
                return
            }
            DriveLogPacer.Step.Write -> Unit
        }
        val position = sensors?.position()
        val gps = position?.gps
        val motion = position?.motion
        val motors = board
        val state = motors?.snapshot
        val view = eyes?.view
        val sent = motors?.lastWrite
        // The board writes on its own thread, after [now] was read: take the time again.
        val at = SystemClock.elapsedRealtime()
        KevinLog.drive(
            DriveLine(
                ts = System.currentTimeMillis(),
                by = wheels.by,
                link = linkLive,
                l = wheels.left,
                r = wheels.right,
                sent = sent?.first,
                sentAgoMs = sent?.let { (at - it.second).coerceAtLeast(0) },
                ble = state?.ble,
                motorMv = state?.motorMv?.takeIf { it > 0 },
                heading = motion?.let { rounded(it.heading, 1) },
                yaw = sensors?.steering()?.let { rounded(it, 1) },
                yawWant = synchronized(driveLock) { pilot.target }?.let { rounded(it, 1) },
                north = synchronized(driveLock) { pilot.northOffset(now) }?.let { rounded(it, 1) },
                point = autoSample.point.takeIf { it > 0 },
                left = autoSample.metersLeft.takeIf { autoSample.points > 0 },
                phase = autoSample.phase,
                pitch = motion?.let { rounded(it.pitch, 1) },
                roll = motion?.let { rounded(it.roll, 1) },
                bump = motion?.bump,
                freeL = view?.let { rounded(it.left, 1) },
                free = view?.let { rounded(it.center, 1) },
                freeR = view?.let { rounded(it.right, 1) },
                freeAgeMs = view?.let { (at - it.atMs).coerceAtLeast(0) },
                lat = gps?.let { rounded(it.lat, 7) },
                lon = gps?.let { rounded(it.lon, 7) },
                acc = gps?.let { rounded(it.acc, 1) },
                speed = gps?.let { rounded(it.speed, 2) },
                bearing = gps?.let { rounded(it.bearing, 1) },
                fix = gps?.fix,
                rttMs = call?.media()?.rttMs?.takeIf { linkLive && it > 0 },
            ),
        )
    }

    /** Auto said no. What was asked and what the phone saw, so the log explains it afterwards. */
    private fun logRefusal(command: AutoCommand, route: List<GeoPoint>?, why: PilotReason, sense: PilotSense) {
        val asked = when {
            command.action != "start" -> command.action
            route == null -> "start straight ${command.speed}% ${command.seconds} s"
            else -> "start route ${route.size} points ${command.speed}%"
        }
        val gps = sense.place?.let { "gps ${rounded(it.acc, 1)} m" } ?: "gps none"
        val tilt = "pitch ${rounded(sense.pitch, 1)} roll ${rounded(sense.roll, 1)}"
        Log.w(TAG, "auto refused: ${why.wire}; asked $asked; $tilt, board ${if (sense.boardReady) "ready" else "not ready"}, $gps")
    }

    /** Once a minute while awake: the slow things that explain a bad drive afterwards. */
    private fun logStatus(message: TelemetryMessage) {
        val phone = message.phone
        val net = message.net
        val free = Runtime.getRuntime().let { it.maxMemory() - it.totalMemory() + it.freeMemory() } / 1_048_576
        Log.i(
            TAG,
            "status: battery ${phone?.battery}%${if (phone?.charging == true) " charging" else ""}, " +
                "${phone?.batteryTempC} C, thermal ${phone?.thermal}, " +
                "${net?.type} ${net?.signalDbm} dBm, board ${message.board?.ble ?: "none"}, " +
                "gps ${if (message.gps?.fix == true) "${message.gps.acc} m" else "no fix"}, free memory $free MB",
        )
    }

    private suspend fun telemetryLoop() {
        val started = SystemClock.elapsedRealtime()
        var statusAt = 0L
        while (scope.isActive) {
            val active = call
            active?.refreshMedia()
            board?.requestRssi()
            val sample = sensors?.snapshot()
            val boardSample = board?.snapshot
            val phone = sample?.phone
            fallen = sample?.motion?.flipped == true
            lastPhone = phone
            if (phone != null) eyes?.thermal = phone.thermal
            // Camera mode: a phone tilted or turned away from where it was set up.
            val tilt = sample?.motion
            if (cameraMode && tilt != null) {
                if (tiltWatch.feed(tilt.pitch, tilt.roll, SystemClock.elapsedRealtime())) onTamper("moved")
            } else {
                tiltWatch.reset()
            }
            tired = phone != null && (
                (phone.battery in 1..14 && !phone.charging) || phone.thermal == "severe" || phone.thermal == "critical"
            )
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
                        name = it.name,
                        id = it.id,
                        manual = it.manual,
                        nearby = it.nearby.map { device ->
                            dev.kevintherover.robot.protocol.NearbyBoard(
                                id = device.id,
                                name = device.name,
                                rssi = device.rssi,
                                known = device.known,
                            )
                        },
                    )
                },
                media = active?.media(),
                auto = if (cameraMode) null else autoSample,
                view = if (cameraMode) null else viewSample(),
                uptimeS = (SystemClock.elapsedRealtime() - started) / 1000,
            )
            active?.sendTelemetry(message)
            val tick = SystemClock.elapsedRealtime()
            if (statusAt == 0L || tick - statusAt >= STATUS_LOG_MS) {
                statusAt = tick
                logStatus(message)
            }
            // Camera mode: the phone watches for motion, through the call's camera during a call.
            active?.setWatching(cameraMode)
            // A camera stands still: no trips.
            if (!cameraMode) missionId?.let { robotId -> trips.tick(robotId, tripSample(message)) }
            val now = SystemClock.elapsedRealtime()
            if (linkLive || cameraMode) {
                // A security camera keeps watching with nobody there.
                lastOperatorAt = now
            } else if (now - lastOperatorAt > AUTO_STANDBY_MS) {
                // Nobody has watched for a while: end the mission, stay reachable.
                lastOperatorAt = now
                standby()
            }
            val motionToday = synchronized(motionTimes) { motionInLastDay(motionTimes, System.currentTimeMillis()) }
            _ui.update {
                it.copy(
                    ble = bleLabel(boardSample?.ble ?: "off"),
                    net = netLabel(sample?.net?.type ?: "NONE"),
                    operator = if (autoSample.mode == "auto") {
                        DRIVING_MYSELF
                    } else if (linkLive) {
                        "Operator here"
                    } else callStage ?: "Waiting for an operator",
                    expression = expression(),
                    cameraMode = cameraMode,
                    camera = CameraInputs(
                        live = linkLive,
                        watching = active?.watching == true,
                        online = (sample?.net?.type ?: "NONE") != "NONE",
                        calling = !linkLive && now < callingUntil,
                    ),
                    battery = phone?.battery ?: it.battery,
                    charging = phone?.charging ?: it.charging,
                    motionToday = motionToday,
                )
            }
            delay(1_000)
        }
    }

    /** This second of the trip, from the telemetry just sent. Cheap: no new sensor reads. */
    private fun tripSample(message: TelemetryMessage): TripSample {
        val gps = message.gps?.takeIf { it.fix }
        val board = message.board
        val media = message.media
        val drive = currentDrive()
        val drove = droveSinceSample || drive != null
        droveSinceSample = false
        return TripSample(
            ts = message.ts,
            lat = gps?.lat,
            lon = gps?.lon,
            gpsAccuracyM = gps?.acc?.takeIf { it > 0 },
            gpsSpeedMps = gps?.speed,
            heading = message.motion?.heading,
            cmdL = drive?.first ?: 0,
            cmdR = drive?.second ?: 0,
            drove = drove,
            motorMv = board?.takeIf { it.ble == "connected" && it.motorMv > 0 }?.motorMv,
            phoneBatteryPct = message.phone?.battery,
            phoneTempC = message.phone?.batteryTempC,
            rttMs = media?.rttMs?.takeIf { linkLive && it > 0 },
            lossPct = media?.lossPct?.takeIf { linkLive },
            bleState = board?.ble ?: "off",
            link = linkLive,
        )
    }

    private suspend fun talkLoop() {
        while (scope.isActive) {
            val level = if (linkLive) call?.audioLevel() ?: 0.0 else 0.0
            val nowTalking = level > 0.02
            talking = nowTalking
            // Five times a second: fast enough for the eyes to follow the steering.
            refreshFace()
            delay(200)
        }
    }

    private fun onCommand(command: OperatorCommand) {
        val now = SystemClock.elapsedRealtime()
        synchronized(driveLock) { pilot.heard(now) }
        when (command) {
            is DriveCommand -> {
                // Camera mode: an old mission control tab may still send drives.
                if (cameraMode) return
                if (currentDrive() == null) Log.i(TAG, "drive starts: ${command.l} ${command.r}")
                synchronized(driveLock) { pilot.drive(command.l, command.r, now) }
                tellAuto()
            }
            is StopCommand -> {
                // Every stop comes three times; only the one that stops the wheels is news.
                val drove = currentDrive() != null
                val stands = synchronized(driveLock) {
                    if (command.soft) pilot.release() else pilot.stop()
                    pilot.status.mode != PilotMode.Auto
                }
                if (drove && stands) Log.i(TAG, if (command.soft) "operator let go" else "stop from the operator")
                // Letting go of the controls does not stop a Kevin that drives himself.
                if (stands) {
                    wheelsNow = Wheels(0, 0, "nobody")
                    board?.send(STOP_LINE)
                }
                tellAuto()
            }
            is EyeCommand -> onEye(command)
            is AutoCommand -> {
                if (cameraMode) return
                val sense = pilotSense(now)
                val route = command.route?.map { (lat, lon) -> GeoPoint(lat, lon) }
                val refused = synchronized(driveLock) {
                    when (command.action) {
                        "start" -> if (route == null) {
                            pilot.start(command.id, command.speed, command.seconds, sense)
                        } else {
                            pilot.startRoute(command.id, command.speed, route, sense)
                        }
                        "pause" -> {
                            pilot.pause(command.id)
                            null
                        }
                        "resume" -> pilot.resume(command.id, sense)
                        else -> null
                    }
                }
                if (refused != null) logRefusal(command, route, refused, sense)
                if (autoSample.id == command.id) call?.sendAuto(autoSample) else tellAuto()
            }
            is MicCommand -> listening = command.on
            is BoardCommand -> board?.connectTo(command.id)
            is BoardSearchCommand -> board?.search()
            is BoardReleaseCommand -> {
                synchronized(driveLock) { pilot.stop() }
                board?.send(STOP_LINE)
                tellAuto()
                board?.release()
            }
            else -> Unit
        }
    }

    /**
     * The camera was covered or moved. An event of its own kind, with a clip: the seconds
     * before show who did it. Not counted as motion on the camera screen.
     */
    private fun onTamper(kind: String) {
        if (!cameraMode) return
        val robotId = missionId ?: return
        Log.i(TAG, "camera $kind")
        val clipId = if (CLIPS_ENABLED) motionClips.capture(robotId, SystemClock.elapsedRealtime()) else null
        cameraEvents.record(robotId, System.currentTimeMillis(), 1.0, clipId, kind)
    }

    private fun onMotion(score: Double) {
        if (!cameraMode) return
        val robotId = missionId ?: return
        Log.i(TAG, "motion ${"%.2f".format(score)}")
        val at = System.currentTimeMillis()
        val today = synchronized(motionTimes) {
            motionTimes.addLast(at)
            motionInLastDay(motionTimes, at)
        }
        _ui.update { it.copy(lastMotionAt = at, motionToday = today) }
        val clipId = if (CLIPS_ENABLED) motionClips.capture(robotId, SystemClock.elapsedRealtime()) else null
        cameraEvents.record(robotId, at, score, clipId)
    }

    /** The owner may want an e-mail about the event just written; the web decides. */
    private suspend fun requestAlert() {
        // Someone is watching live: they see it already. The event and clip are still kept.
        if (!cameraMode || linkLive) return
        val token = client?.auth?.currentAccessTokenOrNull() ?: return
        val answered = withContext(Dispatchers.IO) { requestMotionAlert(secrets.webBaseUrl, token) }
        if (!answered) Log.w(TAG, "motion alert: the web did not take it")
    }

    private fun onRobotEvent(kind: String) {
        // In the log too: the call only carries it when somebody is there.
        Log.w(TAG, "event $kind")
        if (kind == "bump" || kind == "flipped") scaredUntil = SystemClock.elapsedRealtime() + 2_000
        if (kind == "ble_lost") worriedUntil = SystemClock.elapsedRealtime() + WORRIED_MS
        if (kind == "ble_ok") worriedUntil = 0L
        call?.sendEvent(kind)
        refreshFace()
    }

    /** A note under the face that clears itself, so an old error does not stay forever. */
    private fun showMessage(text: String) {
        messageJob?.cancel()
        _ui.update { it.copy(message = text) }
        messageJob = scope.launch {
            delay(MESSAGE_MS)
            _ui.update { state -> if (state.message == text) state.copy(message = null) else state }
        }
    }

    private fun refreshFace() {
        val look = currentDrive()?.let { (l, r) -> turnLook(l, r) } ?: 0f
        _ui.update { it.copy(expression = expression(), look = look) }
    }

    /** The wheels right now, whoever turns them, or null when he stands. */
    private fun currentDrive(): Pair<Int, Int>? = wheelsNow.takeIf { it.moving }?.let { it.left to it.right }

    private fun expression(): Expression {
        val now = SystemClock.elapsedRealtime()
        val paired = missionId != null
        val drive = currentDrive()
        return chooseExpression(
            FaceInputs(
                linkLive = linkLive,
                talking = talking,
                fallen = paired && fallen,
                bumped = paired && now < scaredUntil,
                boardLost = paired && now < worriedUntil,
                greeting = now < helloUntil,
                speed = drive?.let { (l, r) -> driveSpeed(l, r) } ?: 0,
                auto = autoSample.mode == "auto",
                listening = listening,
                tired = tired,
                calling = now < callingUntil,
                idleMs = now - lastOperatorAt,
            ),
        )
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

    internal companion object {
        const val TAG = "Kevin"
        /** A camera says it is alive this often; the server calls it offline after 5 minutes. */
        const val HEARTBEAT_MS = 60_000L
        const val STATUS_LOG_MS = 60_000L
        /** Below this percent Auto does not start, and pauses. */
        const val AUTO_MIN_BATTERY = 10
        const val BEEP_VOLUME = 80
        const val EYE_USE = "use"
        const val EYE_HEIGHT = "height-cm"
        /**
         * Record and upload a ~10 s clip for each camera event. Off for now: events are still
         * written (and e-mailed) without a clip. Clips already waiting on the phone still go up.
         */
        const val CLIPS_ENABLED = false
        const val PREFS = "kevin-robot"
        const val STOPPED = "stopped"
        const val STANDBY = "standby"
        const val MODE = "mode"
        const val AUTO_STANDBY_MS = 10 * 60_000L
        const val HELLO_MS = 1_600L
        const val WORRIED_MS = 5_000L
        const val CALLING_MS = 20_000L
        const val PAIRING_POLL_MS = 5_000L
        const val PAIRED_POLL_MS = 30_000L
        const val MESSAGE_MS = 10_000L
    }
}
