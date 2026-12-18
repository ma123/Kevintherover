package dev.kevintherover.robot.call

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.SystemClock
import dev.kevintherover.robot.log.LOGS_CHANNEL_LABEL
import dev.kevintherover.robot.log.Log
import dev.kevintherover.robot.log.LogPipe
import dev.kevintherover.robot.log.parseLogRequest
import dev.kevintherover.robot.log.sendLogs
import dev.kevintherover.robot.net.IceException
import dev.kevintherover.robot.net.fetchIceServers
import dev.kevintherover.robot.net.stunFallback
import dev.kevintherover.robot.protocol.AnswerSignal
import dev.kevintherover.robot.vision.EyeWorker
import dev.kevintherover.robot.vision.Plane
import dev.kevintherover.robot.vision.toPicture
import dev.kevintherover.robot.protocol.AutoSample
import dev.kevintherover.robot.protocol.ByeSignal
import dev.kevintherover.robot.protocol.CandidateSignal
import dev.kevintherover.robot.protocol.DATA_CHANNEL_LABEL
import dev.kevintherover.robot.protocol.MediaSample
import dev.kevintherover.robot.protocol.OfferSignal
import dev.kevintherover.robot.protocol.OperatorCommand
import dev.kevintherover.robot.protocol.SignalMessage
import dev.kevintherover.robot.protocol.autoJson
import dev.kevintherover.robot.protocol.eventJson
import dev.kevintherover.robot.protocol.parseOperatorCommand
import dev.kevintherover.robot.protocol.pongJson
import dev.kevintherover.robot.protocol.telemetryJson
import dev.kevintherover.robot.protocol.TelemetryMessage
import dev.kevintherover.robot.drive.DriveGate
import dev.kevintherover.robot.rtc.CandidateBuffer
import dev.kevintherover.robot.rtc.CaptureProfile
import dev.kevintherover.robot.rtc.FULL_FALLBACK
import dev.kevintherover.robot.rtc.PIP_PROFILE
import dev.kevintherover.robot.rtc.StatRecord
import dev.kevintherover.robot.rtc.captureProfile
import dev.kevintherover.robot.rtc.inboundAudioLevel
import dev.kevintherover.robot.rtc.readOutboundVideo
import dev.kevintherover.robot.watch.CoverDetector
import dev.kevintherover.robot.watch.MotionDetector
import dev.kevintherover.robot.watch.WatchFrames
import dev.kevintherover.robot.watch.lumaGrid
import dev.kevintherover.robot.watch.watchSize
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.Json
import org.webrtc.AudioSource
import org.webrtc.AudioTrack
import org.webrtc.Camera2Capturer
import org.webrtc.Camera2Enumerator
import org.webrtc.CameraVideoCapturer
import org.webrtc.DataChannel
import org.webrtc.DefaultVideoDecoderFactory
import org.webrtc.DefaultVideoEncoderFactory
import org.webrtc.EglBase
import org.webrtc.IceCandidate
import org.webrtc.MediaConstraints
import org.webrtc.MediaStreamTrack
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RtpSender
import org.webrtc.RtpTransceiver
import org.webrtc.SessionDescription
import org.webrtc.SurfaceTextureHelper
import org.webrtc.VideoFrame
import org.webrtc.VideoSink
import org.webrtc.VideoSource
import org.webrtc.VideoTrack
import org.webrtc.audio.JavaAudioDeviceModule
import java.io.File
import java.nio.ByteBuffer
import java.util.concurrent.atomic.AtomicInteger
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/**
 * Answers the operator. A newer offer replaces the current peer connection.
 * The camera starts only while that call is up.
 */
class RobotCall(
    context: Context,
    private val dispatcher: CoroutineDispatcher,
    private val webBaseUrl: String,
    private val accessToken: suspend () -> String,
    /**
     * Sends a signal to the operator. Not named onSignal: the member function
     * onSignal(message) below would win the call and swallow every outgoing signal.
     */
    private val sendSignal: (SignalMessage) -> Unit,
    private val onCommand: (OperatorCommand) -> Unit,
    private val onLink: (Boolean) -> Unit,
    private val onError: (String) -> Unit,
    /** Short, human step of the call for the status line under the face. */
    private val onStage: (String) -> Unit = {},
    /** The operator hung up on purpose (a bye for this call), unlike a dropped link. */
    private val onBye: () -> Unit = {},
    /** Camera mode saw motion with nobody watching; the share of the picture that moved. */
    private val onMotion: (Double) -> Unit = {},
    /** The watch camera's frames, kept for motion clips. */
    private val watchFrames: WatchFrames? = null,
    /** Camera mode: the picture has gone dark and flat, as if the lens were covered. */
    private val onCovered: () -> Unit = {},
    /** Packs the phone's logs of the last hours (null: all); null when there are none. */
    private val exportLogs: suspend (Int?) -> File? = { null },
    /** The wheels turn: a log download waits. */
    private val driving: () -> Boolean = { false },
    /** Looks at the back camera during a call. Null without a model: no picture is touched. */
    private val eyes: EyeWorker? = null,
    private val seeing: () -> Boolean = { false },
) {
    private val appContext = context.applicationContext
    private val audioManager = appContext.getSystemService(AudioManager::class.java)
    private val scope = CoroutineScope(SupervisorJob() + dispatcher)
    private val mutex = Mutex()
    private val generation = AtomicInteger(0)

    private var factory: PeerConnectionFactory? = null
    private var egl: EglBase? = null
    private var audioModule: JavaAudioDeviceModule? = null
    private var pc: PeerConnection? = null
    private var channel: DataChannel? = null
    /** Log downloads, one at a time. Touched under the mutex only. */
    private var logDownload: LogDownload? = null
    @Volatile private var session: String? = null
    /** True while an operator's control channel is open: a second window gets "busy". */
    @Volatile private var live = false
    /** The camera in the big picture; its facing is [facing]. */
    private var mainCamera: Camera? = null
    /** The other camera, sent as a small second picture when the phone can run both at once. */
    private var pipCamera: Camera? = null
    private var pipSender: RtpSender? = null
    /** The second camera captures and sends only for the selected robot (quality "full"). */
    private var pipOn = false
    private var audioSource: AudioSource? = null
    private var audioTrack: AudioTrack? = null
    private var videoSender: RtpSender? = null
    /** The call that the latest offer replaces; its late bye must not end the new call. */
    private var replacedSession: String? = null

    /** The window that took over last, and when (elapsedRealtime). See TAKEOVER_HOLD_MS. */
    private var takenOverBy: String? = null
    private var takenOverAt = 0L

    /** The last ICE servers from mission control, and when they came (elapsedRealtime). */
    private var iceCache: Pair<Long, List<PeerConnection.IceServer>>? = null

    // Camera mode with nobody watching: a small picture, only for motion. A call takes the
    // camera over; the watch comes back once the call is gone (see setWatching).
    @Volatile private var watchWanted = false
    @Volatile private var watchCamera: Camera? = null
    private var watchSink: VideoSink? = null
    // Touched only on the watch camera's capture thread, after the sink is attached.
    private val detector = MotionDetector()
    private val cover = CoverDetector()
    // Camera mode during a call: the call's main camera feeds the same detector. Touched
    // under the mutex only.
    private var callWatchTrack: VideoTrack? = null
    private var callWatchSink: VideoSink? = null
    private var lastSampleAt = 0L
    // The same for the eyes. Under the mutex only.
    private var eyeTrack: VideoTrack? = null
    private var eyeSink: VideoSink? = null
    private val candidates = CandidateBuffer<IceCandidate>()
    private val early = mutableMapOf<String, MutableList<IceCandidate>>()

    @Volatile
    var facing: String = "back"
        private set
    @Volatile
    var quality: String = "thumb"
        private set
    @Volatile
    var micOn: Boolean = true
        private set
    /** The back camera's flash, as the operator last asked. Off at the end of every call. */
    @Volatile
    var torchOn: Boolean = false
        private set
    /** Null until looked up; false on a phone whose back camera has no flash. */
    private var backFlash: Pair<String, Boolean>? = null
    private var previousBytes = 0.0
    private var previousMs = 0L
    private var latestMedia = MediaSample(
        cam = "back",
        quality = "thumb",
        mic = true,
        rttMs = 0,
        bitrateKbps = 0,
        fps = 0,
        width = 0,
        height = 0,
        lossPct = 0.0,
    )

    fun media(): MediaSample = latestMedia

    fun onSignal(message: SignalMessage) {
        when (message) {
            is OfferSignal -> {
                val current = session
                // Right after a takeover the new call is not live yet, and the window that
                // was replaced may call back before its "replaced" bye arrives. Treat the
                // new call as live for a while, so that window gets "busy" instead of
                // taking Kevin straight back.
                val holding = current != null && current == takenOverBy &&
                    SystemClock.elapsedRealtime() - takenOverAt < TAKEOVER_HOLD_MS
                if ((live || holding) && current != null && current != message.session) {
                    if (!message.takeover) {
                        // Another window already drives. Say so instead of dropping its call,
                        // or two windows would keep kicking each other off.
                        Log.i(TAG, "busy, refusing offer ${message.session}")
                        sendSignal(ByeSignal(message.session, "busy"))
                        return
                    }
                    Log.i(TAG, "takeover by ${message.session}")
                    sendSignal(ByeSignal(current, "replaced"))
                    takenOverBy = message.session
                    takenOverAt = SystemClock.elapsedRealtime()
                }
                // The call being replaced may still send its bye before the new one is set up.
                if (current != null && current != message.session) replacedSession = current
                Log.i(TAG, "offer received ${message.session}")
                onStage("Call: offer received")
                accept(message.session, message.sdp)
            }
            is CandidateSignal -> {
                if (message.from != "operator") return
                val init = IceCandidate(message.sdpMid ?: "", message.sdpMLineIndex ?: 0, message.candidate)
                takeCandidate(message.session, init)
            }
            is ByeSignal -> {
                // A bye from the call a new offer is replacing: the replaced window saw its
                // call close and said goodbye. Hanging up now would cancel the answer to the
                // new window (accept() checks generation), and it waited 15 s for nothing.
                if (message.session == session && message.session != replacedSession) {
                    onBye()
                    hangup(sendBye = false)
                    onCommand(dev.kevintherover.robot.protocol.StopCommand(soft = true))
                    setLink(false)
                }
            }
            is AnswerSignal -> Unit
        }
    }

    fun accept(sessionId: String, sdp: String) {
        val ticket = generation.incrementAndGet()
        scope.launch {
            mutex.withLock {
                if (ticket != generation.get()) return@withLock
                try {
                    acceptLocked(ticket, sessionId, sdp)
                } catch (error: Exception) {
                    Log.e(TAG, "answer failed", error)
                    onStage("Call: answer failed")
                    onError("I couldn't answer the call.")
                    if (ticket == generation.get()) {
                        releasePeer()
                        setLink(false)
                        onCommand(dev.kevintherover.robot.protocol.StopCommand(soft = true))
                    }
                }
            }
        }
    }

    fun sendTelemetry(message: TelemetryMessage) = sendJson(telemetryJson(message).toString())

    fun sendAuto(sample: AutoSample) = sendJson(autoJson(sample).toString())

    fun sendEvent(kind: String) = sendJson(eventJson(kind).toString())

    fun hangup(sendBye: Boolean = true) {
        val current = session
        generation.incrementAndGet()
        if (sendBye && current != null) sendSignal(ByeSignal(current))
        scope.launch { mutex.withLock { releasePeer() } }
    }

    /** Looking for motion: through the watch camera, or the call's own camera during a call. */
    val watching: Boolean get() = watchCamera != null || callWatchTrack != null

    /**
     * Camera mode: watch for motion all the time. With no call, a low-resolution camera of
     * its own; during a call, the call's camera, so a camera being watched still records
     * events and clips. Called every second by the runtime, so the watch follows calls
     * coming and going and the call switching cameras.
     */
    fun setWatching(on: Boolean) {
        watchWanted = on
        scope.launch { mutex.withLock { syncWatch() } }
    }

    /** The back camera only: it is the one that looks where he drives. */
    private fun syncEyes() {
        val worker = eyes ?: return
        val want = if (pc != null && facing == "back" && seeing()) mainCamera?.track else null
        if (want === eyeTrack) return
        detachEyes()
        if (want == null) return
        val sink = VideoSink { frame -> show(worker, frame) }
        want.addSink(sink)
        eyeTrack = want
        eyeSink = sink
        Log.i(TAG, "eyes open: ${worker.name}")
    }

    private fun detachEyes() {
        val track = eyeTrack ?: return
        val sink = eyeSink
        eyeTrack = null
        eyeSink = null
        if (sink != null) runCatching { track.removeSink(sink) }
        eyes?.blind()
    }

    /** On the capture thread: a small copy for the model, then the frame goes back. */
    private fun show(worker: EyeWorker, frame: VideoFrame) {
        val now = SystemClock.elapsedRealtime()
        if (!worker.wants(now)) return
        val source = frame.buffer
        val sideways = frame.rotation % 180 != 0
        val portrait = if (sideways) source.width > source.height else source.height > source.width
        worker.look(now, portrait) {
            // Scaled first: turning a whole 720p frame into bytes five times a second is waste.
            val (width, height) = watchSize(source.width, source.height)
            val small = source.cropAndScale(0, 0, source.width, source.height, width, height)
            val converted = try {
                small.toI420()
            } finally {
                small.release()
            }
            val i420 = converted ?: throw IllegalStateException("no picture")
            try {
                toPicture(
                    Plane(i420.dataY, i420.strideY),
                    Plane(i420.dataU, i420.strideU),
                    Plane(i420.dataV, i420.strideV),
                    i420.width,
                    i420.height,
                    frame.rotation,
                    worker.width,
                    worker.height,
                )
            } finally {
                i420.release()
            }
        }
    }

    private fun syncWatch() {
        syncEyes()
        val want = watchWanted && pc == null
        if (want && watchCamera == null) startWatch() else if (!want) stopWatch()
        val callTrack = if (watchWanted && pc != null) mainCamera?.track else null
        if (callTrack !== callWatchTrack) {
            detachCallWatch()
            if (callTrack != null) attachCallWatch(callTrack)
        }
    }

    private fun attachCallWatch(track: VideoTrack) {
        detector.reset()
        cover.reset()
        lastSampleAt = 0L
        val sink = VideoSink { frame -> sample(frame) }
        track.addSink(sink)
        callWatchTrack = track
        callWatchSink = sink
        Log.i(TAG, "watching for motion during the call")
    }

    private fun detachCallWatch() {
        val track = callWatchTrack ?: return
        val sink = callWatchSink
        callWatchTrack = null
        callWatchSink = null
        // The track may be disposed already (camera swapped or dropped); nothing to remove then.
        if (sink != null) runCatching { track.removeSink(sink) }
        watchFrames?.closed()
    }

    private fun startWatch() {
        try {
            ensureFactory()
        } catch (error: Exception) {
            Log.e(TAG, "watch: no factory", error)
            return
        }
        val peerFactory = factory ?: return
        val enumerator = Camera2Enumerator(appContext)
        val name = cameraName(enumerator, facing) ?: enumerator.deviceNames.firstOrNull() ?: return
        val camera = openCamera(peerFactory, name, WATCH_PROFILE, "kevin-watch") ?: return
        detector.reset()
        cover.reset()
        lastSampleAt = 0L
        val sink = VideoSink { frame -> sample(frame) }
        camera.track.addSink(sink)
        watchCamera = camera
        watchSink = sink
        Log.i(TAG, "watching for motion")
    }

    private fun stopWatch() {
        val camera = watchCamera ?: return
        watchSink?.let { camera.track.removeSink(it) }
        watchSink = null
        watchCamera = null
        camera.release()
        watchFrames?.closed()
        Log.i(TAG, "watch closed")
    }

    /**
     * On the capture thread. Two looks a second are plenty for a person walking in; clips
     * keep more frames. The frame is converted once for both.
     */
    private fun sample(frame: VideoFrame) {
        val now = SystemClock.elapsedRealtime()
        val look = now - lastSampleAt >= WATCH_SAMPLE_MS
        val keep = watchFrames?.wants(now) == true
        if (!look && !keep) return
        // A call's 720p is scaled down first: detection and clips need no more than 640.
        val source = frame.buffer
        val (width, height) = watchSize(source.width, source.height)
        val small = if (width != source.width || height != source.height) {
            source.cropAndScale(0, 0, source.width, source.height, width, height)
        } else {
            null
        }
        val converted = try {
            (small ?: source).toI420()
        } finally {
            small?.release()
        }
        val i420 = converted ?: return
        try {
            // Kept before the look, so the frame that showed the motion is in the clip.
            if (keep) watchFrames?.keep(i420, frame.rotation, now)
            if (look) {
                lastSampleAt = now
                val plane = i420.dataY
                val grid = lumaGrid(i420.width, i420.height, i420.strideY, { index -> plane.get(index).toInt() })
                detector.feed(grid, now)?.let { score -> onMotion(score) }
                if (cover.feed(grid, now)) onCovered()
            }
        } catch (error: Exception) {
            Log.e(TAG, "watch frame", error)
        } finally {
            i420.release()
        }
    }

    suspend fun close() {
        generation.incrementAndGet()
        withContext(dispatcher) {
            mutex.withLock {
                stopWatch()
                releasePeer()
                audioModule?.release()
                audioModule = null
                factory?.dispose()
                factory = null
                egl?.release()
                egl = null
                restoreAudioRoute()
            }
        }
        scope.cancel()
    }

    suspend fun audioLevel(): Double = withContext(dispatcher) {
        inboundAudioLevel(readStats())
    }

    suspend fun refreshMedia() {
        withContext(dispatcher) {
            val rows = readStats()
            val now = System.currentTimeMillis()
            val read = readOutboundVideo(rows, previousBytes, previousMs, now)
            previousBytes = read.bytes
            previousMs = now
            latestMedia = MediaSample(
                cam = facing,
                quality = quality,
                mic = micOn,
                torch = if (hasFlash()) torchOn else null,
                rttMs = read.stats.rttMs,
                bitrateKbps = read.stats.bitrateKbps,
                fps = read.stats.fps,
                width = read.stats.width,
                height = read.stats.height,
                lossPct = read.stats.lossPct,
            )
        }
    }

    private suspend fun acceptLocked(ticket: Int, sessionId: String, sdp: String) {
        releasePeer()
        // The call needs the camera; the motion watch gives it up until the call is over.
        stopWatch()
        if (ticket != generation.get()) return
        session = sessionId
        candidates.reset()
        ensureFactory()
        onStage("Call: fetching a path")
        val ice = loadIce()
        if (ticket != generation.get()) return
        val relay = ice.any { server -> server.urls.any { it.startsWith("turn") } }
        Log.i(TAG, "ice servers ${ice.size}, relay=$relay")
        onStage(if (relay) "Call: answering (relay ready)" else "Call: answering (no relay)")

        val connection = factory?.createPeerConnection(
            PeerConnection.RTCConfiguration(ice).apply {
                sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
            },
            observer(sessionId),
        ) ?: error("peer connection")
        pc = connection
        routeToSpeaker()

        connection.setRemote(SessionDescription(SessionDescription.Type.OFFER, sdp))
        if (ticket != generation.get()) return
        startCapture()
        val localStreamIds = listOf("kevin")
        attachVideo(connection, localStreamIds)
        audioTrack?.let { connection.addTrack(it, localStreamIds) }
        applyQuality(quality)

        val queued = (early.remove(sessionId) ?: emptyList()) + candidates.flush()
        // Candidates for older sessions will never be used.
        early.clear()
        for (candidate in queued) connection.addIceCandidate(candidate)

        val answer = connection.createLocalAnswer()
        connection.setLocal(answer)
        if (ticket != generation.get()) return
        sendSignal(AnswerSignal(sessionId, answer.description))
        Log.i(TAG, "answer sent $sessionId")
        onStage("Call: answer sent")
    }

    private fun observer(sessionId: String) = object : PeerConnection.Observer {
        override fun onSignalingChange(state: PeerConnection.SignalingState?) = Unit
        override fun onIceConnectionChange(state: PeerConnection.IceConnectionState?) {
            if (session != sessionId) return
            Log.i(TAG, "ice $state")
            when (state) {
                PeerConnection.IceConnectionState.CHECKING -> onStage("Call: finding a route")
                PeerConnection.IceConnectionState.FAILED -> onStage("Call: no route to the operator")
                PeerConnection.IceConnectionState.DISCONNECTED -> onStage("Call: route lost")
                else -> Unit
            }
            if (state == PeerConnection.IceConnectionState.FAILED) {
                onCommand(dev.kevintherover.robot.protocol.StopCommand(soft = true))
                setLink(false)
            }
        }
        override fun onIceConnectionReceivingChange(receiving: Boolean) = Unit
        override fun onIceGatheringChange(state: PeerConnection.IceGatheringState?) = Unit
        override fun onIceCandidate(candidate: IceCandidate?) {
            if (candidate == null || session != sessionId) return
            sendSignal(
                CandidateSignal(
                    session = sessionId,
                    from = "robot",
                    candidate = candidate.sdp,
                    sdpMid = candidate.sdpMid,
                    sdpMLineIndex = candidate.sdpMLineIndex,
                ),
            )
        }
        override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>?) = Unit
        override fun onAddStream(stream: org.webrtc.MediaStream?) = Unit
        override fun onRemoveStream(stream: org.webrtc.MediaStream?) = Unit
        override fun onDataChannel(incoming: DataChannel?) {
            if (incoming == null || session != sessionId) return
            if (incoming.label() == LOGS_CHANNEL_LABEL) {
                // Off WebRTC's own thread: replacing a running download waits for its last send.
                scope.launch {
                    mutex.withLock {
                        if (session != sessionId) return@withLock
                        logDownload?.close()
                        logDownload = LogDownload(incoming).also { incoming.registerObserver(it) }
                    }
                }
                return
            }
            if (incoming.label() != DATA_CHANNEL_LABEL) return
            channel = incoming
            incoming.registerObserver(dataObserver(incoming))
        }
        override fun onRenegotiationNeeded() = Unit
    }

    private fun dataObserver(incoming: DataChannel) = object : DataChannel.Observer {
        /** Drops a drive that arrives after a newer stop on this channel. */
        private val gate = DriveGate()

        override fun onBufferedAmountChange(previousAmount: Long) = Unit
        override fun onStateChange() {
            // A late close from a replaced channel must not stop the wheels of the new call.
            if (channel !== incoming) return
            when (incoming.state()) {
                DataChannel.State.OPEN -> setLink(true)
                DataChannel.State.CLOSED, DataChannel.State.CLOSING -> {
                    onCommand(dev.kevintherover.robot.protocol.StopCommand(soft = true))
                    setLink(false)
                }
                else -> Unit
            }
        }
        override fun onMessage(buffer: DataChannel.Buffer?) {
            if (buffer == null) return
            val bytes = ByteArray(buffer.data.remaining())
            buffer.data.get(bytes)
            val command = runCatching {
                parseOperatorCommand(Json.parseToJsonElement(bytes.toString(Charsets.UTF_8)))
            }.getOrNull() ?: return
            if (!gate.admit(command)) return
            when (command) {
                // Camera, mic, and quality touch objects that releasePeer() disposes,
                // so they run on the call thread under the same lock.
                is dev.kevintherover.robot.protocol.QualityCommand -> scope.launch {
                    mutex.withLock {
                        quality = command.level
                        applyQuality(command.level)
                    }
                }
                is dev.kevintherover.robot.protocol.MicCommand -> scope.launch { mutex.withLock { setMic(command.on) } }
                is dev.kevintherover.robot.protocol.TorchCommand -> scope.launch { mutex.withLock { setTorch(command.on) } }
                is dev.kevintherover.robot.protocol.CamCommand -> scope.launch { mutex.withLock { switchFacing(command.facing) } }
                is dev.kevintherover.robot.protocol.PingCommand -> sendJson(pongJson(command.ts).toString())
                else -> Unit
            }
            onCommand(command)
        }
    }

    /**
     * Mission control opened a "logs" channel: it asks once, the phone sends one zip. A
     * channel of its own, because control drops lost messages and a file may not.
     */
    private inner class LogDownload(private val channel: DataChannel) : DataChannel.Observer, LogPipe {
        /**
         * Held while calling into the channel, so [close] never pulls it away mid-call. The
         * observer callbacks below run on WebRTC's thread, which those calls wait for:
         * they must not take it.
         */
        private val lock = Any()
        private var closed = false
        @Volatile private var job: Job? = null

        override fun onBufferedAmountChange(previousAmount: Long) = Unit
        override fun onStateChange() {
            // The operator cancelled, or has the whole file.
            job?.let { if (channel.state() != DataChannel.State.OPEN) it.cancel() }
        }
        override fun onMessage(buffer: DataChannel.Buffer?) {
            if (buffer == null || job != null) return
            val bytes = ByteArray(buffer.data.remaining())
            buffer.data.get(bytes)
            val request = parseLogRequest(bytes.toString(Charsets.UTF_8)) ?: return
            Log.i(TAG, "log download: ${request.hours?.let { "last $it h" } ?: "everything"}")
            job = scope.launch(Dispatchers.IO) {
                try {
                    sendLogs(this@LogDownload, request, driving, exportLogs)
                } catch (error: CancellationException) {
                    throw error
                } catch (error: Exception) {
                    Log.e(TAG, "log download failed", error)
                    text("{\"t\":\"logs_error\",\"reason\":\"failed\"}")
                }
            }
        }

        override fun text(message: String): Boolean = send(message.toByteArray(Charsets.UTF_8), binary = false)
        override fun bytes(chunk: ByteArray): Boolean = send(chunk, binary = true)
        override fun buffered(): Long = synchronized(lock) { if (closed) 0L else channel.bufferedAmount() }

        private fun send(bytes: ByteArray, binary: Boolean): Boolean = synchronized(lock) {
            !closed && channel.state() == DataChannel.State.OPEN &&
                channel.send(DataChannel.Buffer(ByteBuffer.wrap(bytes), binary))
        }

        fun close() {
            job?.cancel()
            synchronized(lock) {
                if (closed) return
                closed = true
                channel.unregisterObserver()
                channel.close()
            }
        }
    }

    private fun takeCandidate(sessionId: String, candidate: IceCandidate) {
        scope.launch {
            mutex.withLock {
                val connection = pc
                if (sessionId != session || connection == null) {
                    early.getOrPut(sessionId) { mutableListOf() }.add(candidate)
                    return@withLock
                }
                val ready = candidates.push(candidate)
                if (ready != null) connection.addIceCandidate(ready)
            }
        }
    }

    /**
     * Gets the call ready before anyone calls: the WebRTC factory and the TURN login. The
     * first answer after a wake then skips a round trip to mission control and the
     * factory start-up. Quiet: if it fails, the answer simply fetches again.
     */
    fun prepare() {
        // A close (standby right after a wake) or an answer moves the generation on; then
        // there is nothing left to warm, and a factory made after close() would leak.
        val ticket = generation.get()
        scope.launch {
            try {
                mutex.withLock { if (ticket == generation.get()) ensureFactory() }
            } catch (error: Exception) {
                Log.e(TAG, "factory warm-up failed", error)
            }
            if (ticket == generation.get()) loadIce(quiet = true)
        }
    }

    /**
     * One fetch at a time, so an answer that arrives mid-[prepare] can reuse that fetch.
     * An answer waits for it at most [ICE_WAIT_MS]: a warm-up stuck on a slow network
     * (the HTTP timeout is 15 s) must not hold the call up past the web's answer timeout.
     */
    private val iceLock = Mutex()

    private suspend fun loadIce(quiet: Boolean = false): List<PeerConnection.IceServer> {
        cachedIce()?.let { return it }
        val locked = if (quiet) {
            iceLock.lock()
            true
        } else {
            withTimeoutOrNull(ICE_WAIT_MS) { iceLock.lock() } != null
        }
        try {
            cachedIce()?.let { return it }
            // Off the call thread: commands and telemetry keep flowing while it waits.
            val token = accessToken()
            val now = SystemClock.elapsedRealtime()
            return withContext(Dispatchers.IO) { fetchIceServers(webBaseUrl, token) }.also { servers ->
                // Plain STUN (no relay configured, or the server's limit) is not worth keeping.
                if (servers.any { server -> server.urls.any { it.startsWith("turn") } }) iceCache = now to servers
            }
        } catch (error: IceException) {
            Log.e(TAG, "ice failed", error)
            if (!quiet) onError(error.message ?: "I couldn't fetch a path for the call.")
            return stunFallback()
        } catch (error: Exception) {
            if (error is kotlinx.coroutines.CancellationException) throw error
            Log.e(TAG, "ice failed", error)
            if (!quiet) onError("I couldn't fetch a path for the call. I'll try a direct path.")
            return stunFallback()
        } finally {
            if (locked) iceLock.unlock()
        }
    }

    /** A page reload hangs up and calls again within seconds; the TURN login lasts a day. */
    private fun cachedIce(): List<PeerConnection.IceServer>? {
        val cached = iceCache ?: return null
        return if (SystemClock.elapsedRealtime() - cached.first < ICE_CACHE_MS) cached.second else null
    }

    private fun ensureFactory() {
        if (factory != null) return
        val base = EglBase.create()
        egl = base
        val module = JavaAudioDeviceModule.builder(appContext)
            .setUseHardwareAcousticEchoCanceler(true)
            .setUseHardwareNoiseSuppressor(true)
            .createAudioDeviceModule()
        audioModule = module
        PeerConnectionFactory.initialize(
            PeerConnectionFactory.InitializationOptions.builder(appContext)
                .setEnableInternalTracer(false)
                .createInitializationOptions(),
        )
        factory = PeerConnectionFactory.builder()
            .setAudioDeviceModule(module)
            .setVideoEncoderFactory(DefaultVideoEncoderFactory(base.eglBaseContext, true, true))
            .setVideoDecoderFactory(DefaultVideoDecoderFactory(base.eglBaseContext))
            .createPeerConnectionFactory()
    }

    private fun startCapture() {
        val peerFactory = factory ?: return
        val enumerator = Camera2Enumerator(appContext)
        val mainName = cameraName(enumerator, facing) ?: enumerator.deviceNames.firstOrNull()
        if (mainName == null) {
            onError("I couldn't open the camera. I'll still take commands.")
        } else {
            facing = if (enumerator.isFrontFacing(mainName)) "front" else "back"
            mainCamera = openCamera(peerFactory, mainName, captureProfile(quality), "kevin-video")
            if (mainCamera == null) onError("I couldn't open the camera. I'll still take commands.")
            val otherName = cameraName(enumerator, if (facing == "front") "back" else "front")
            if (mainCamera != null && otherName != null && canRunBoth(mainName, otherName)) {
                // Not every phone can stream both cameras. Without it, the operator keeps one
                // picture and the camera switch, exactly as before.
                pipCamera = openCamera(peerFactory, otherName, PIP_PROFILE, "kevin-video-2")
                Log.i(TAG, if (pipCamera != null) "both cameras on" else "second camera refused")
            }
        }
        try {
            val constraints = MediaConstraints().apply {
                optional.add(MediaConstraints.KeyValuePair("googEchoCancellation", "true"))
                optional.add(MediaConstraints.KeyValuePair("googNoiseSuppression", "true"))
                optional.add(MediaConstraints.KeyValuePair("googAutoGainControl", "true"))
            }
            val source = peerFactory.createAudioSource(constraints)
            val track = peerFactory.createAudioTrack("kevin-audio", source)
            track.setEnabled(micOn)
            audioSource = source
            audioTrack = track
        } catch (error: Exception) {
            Log.e(TAG, "microphone failed", error)
            onError("I couldn't open the microphone. I'll still take commands.")
        }
    }

    private fun openCamera(
        peerFactory: PeerConnectionFactory,
        name: String,
        profile: CaptureProfile,
        trackId: String,
    ): Camera? {
        var helper: SurfaceTextureHelper? = null
        var source: VideoSource? = null
        var capturer: Camera2Capturer? = null
        return try {
            val holder = arrayOfNulls<Camera>(1)
            val newHelper: SurfaceTextureHelper =
                SurfaceTextureHelper.create("kevin-capture-$trackId", egl?.eglBaseContext)
                    ?: error("no capture surface")
            helper = newHelper
            val newSource: VideoSource = peerFactory.createVideoSource(false)
            source = newSource
            val newCapturer = Camera2Capturer(appContext, name, cameraEvents(holder))
            capturer = newCapturer
            newCapturer.initialize(newHelper, appContext, newSource.capturerObserver)
            newCapturer.startCapture(profile.width, profile.height, profile.frameRate)
            val track: VideoTrack = peerFactory.createVideoTrack(trackId, newSource)
            Camera(newHelper, newSource, newCapturer, track).also { holder[0] = it }
        } catch (error: Exception) {
            Log.e(TAG, "camera $name failed", error)
            runCatching { capturer?.stopCapture() }
            capturer?.dispose()
            source?.dispose()
            helper?.dispose()
            null
        }
    }

    /** Android 11+ lists the camera pairs that may stream together. Older phones: one at a time. */
    private fun canRunBoth(first: String, second: String): Boolean {
        if (Build.VERSION.SDK_INT < 30) return false
        val manager = appContext.getSystemService(CameraManager::class.java) ?: return false
        return runCatching {
            manager.concurrentCameraIds.any { set -> first in set && second in set }
        }.getOrDefault(false)
    }

    /**
     * Puts the cameras on the operator's video slots: the first slot is the big picture,
     * the second the small one. An operator page with one slot gets the main camera only.
     */
    private fun attachVideo(connection: PeerConnection, streamIds: List<String>) {
        val slots = connection.transceivers.filter {
            it.mediaType == MediaStreamTrack.MediaType.MEDIA_TYPE_VIDEO
        }
        val main = mainCamera
        if (slots.isEmpty()) {
            main?.let { videoSender = connection.addTrack(it.track, streamIds) }
            dropPip()
            return
        }
        if (main != null) {
            slots[0].sender.setTrack(main.track, false)
            slots[0].setDirection(RtpTransceiver.RtpTransceiverDirection.SEND_ONLY)
            videoSender = slots[0].sender
        }
        val pip = pipCamera
        val second = slots.getOrNull(1)
        if (pip != null && second != null) {
            second.sender.setTrack(pip.track, false)
            second.setDirection(RtpTransceiver.RtpTransceiverDirection.SEND_ONLY)
            pipSender = second.sender
            pipOn = true
        } else {
            second?.setDirection(RtpTransceiver.RtpTransceiverDirection.INACTIVE)
            dropPip()
        }
    }

    /** Stops the second camera, for example when it fails mid-call. The main picture stays. */
    private fun dropPip() {
        pipSender?.setTrack(null, false)
        pipSender = null
        pipCamera?.release()
        pipCamera = null
        pipOn = false
    }

    private fun switchFacing(next: String) {
        if (next != "front" && next != "back" || next == facing) return
        val main = mainCamera
        val pip = pipCamera
        val pipOut = pipSender
        val mainOut = videoSender
        if (main != null && pip != null && pipOut != null && mainOut != null) {
            // Both cameras are open: swap which one fills the big picture. No renegotiation.
            val wasOn = pipOn
            if (!wasOn) {
                // The camera moving to the big picture was paused; wake it first.
                val profile = captureProfile(quality)
                try {
                    pip.capturer.startCapture(profile.width, profile.height, profile.frameRate)
                } catch (error: Exception) {
                    Log.e(TAG, "camera swap failed", error)
                    onError("I couldn't turn the camera around.")
                    return
                }
            }
            mainOut.setTrack(pip.track, false)
            pipOut.setTrack(if (wasOn) main.track else null, false)
            if (!wasOn) runCatching { main.capturer.stopCapture() }
            mainCamera = pip
            pipCamera = main
            facing = next
            applyQuality(quality)
            return
        }
        val camera = main?.capturer
        if (camera == null) {
            // No call yet: the next call opens this camera.
            facing = next
            return
        }
        val enumerator = Camera2Enumerator(appContext)
        val name = cameraName(enumerator, next)
        if (name == null) {
            onError(if (next == "front") "This phone has no front camera." else "This phone has no back camera.")
            return
        }
        camera.switchCamera(
            object : CameraVideoCapturer.CameraSwitchHandler {
                // Telemetry reports the camera that is really on, not the one asked for.
                override fun onCameraSwitchDone(isFrontCamera: Boolean) {
                    facing = if (isFrontCamera) "front" else "back"
                }
                override fun onCameraSwitchError(errorDescription: String?) {
                    Log.e(TAG, "camera switch $errorDescription")
                    onError("I couldn't turn the camera around.")
                }
            },
            name,
        )
    }

    private fun setMic(on: Boolean) {
        micOn = on
        audioTrack?.setEnabled(on)
    }

    private fun setTorch(on: Boolean) {
        if (!hasFlash()) {
            torchOn = false
            if (on) onError("This phone has no light.")
            return
        }
        torchOn = on
        applyTorch()
    }

    /**
     * Puts the lamp in the state asked for. A streaming back camera takes it in its capture
     * request; a closed one (front camera on stage, small picture paused) through CameraManager.
     * Opening a camera turns the lamp off, so this runs again on every session's first frame.
     */
    private fun applyTorch() {
        val flash = backFlash ?: return
        if (!flash.second) return
        val back = when {
            facing == "back" -> mainCamera
            pipOn -> pipCamera
            else -> null
        }
        if (back != null) {
            if (!CaptureTorch.apply(back.capturer, torchOn) && torchOn) {
                torchOn = false
                onError("I couldn't turn the light on.")
            }
            return
        }
        val manager = appContext.getSystemService(CameraManager::class.java) ?: return
        try {
            manager.setTorchMode(flash.first, torchOn)
        } catch (error: Exception) {
            Log.e(TAG, "torch failed", error)
            if (torchOn) {
                torchOn = false
                onError("I couldn't turn the light on.")
            }
        }
    }

    private fun hasFlash(): Boolean {
        val known = backFlash
        if (known != null) return known.second
        val manager = appContext.getSystemService(CameraManager::class.java) ?: return false
        val found = runCatching {
            manager.cameraIdList.firstNotNullOfOrNull { id ->
                val info = manager.getCameraCharacteristics(id)
                val back = info.get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK
                if (back) id to (info.get(CameraCharacteristics.FLASH_INFO_AVAILABLE) == true) else null
            }
        }.getOrNull() ?: ("" to false)
        backFlash = found
        return found.second
    }

    private fun applyQuality(level: String) {
        val camera = mainCamera?.capturer
        val profile = captureProfile(level)
        applyPip(level == "full")
        if (camera != null) {
            try {
                camera.changeCaptureFormat(profile.width, profile.height, profile.frameRate)
            } catch (error: Exception) {
                Log.e(TAG, "capture format failed", error)
                if (level == "full") {
                    runCatching {
                        camera.changeCaptureFormat(FULL_FALLBACK.width, FULL_FALLBACK.height, FULL_FALLBACK.frameRate)
                    }.onFailure { onError("I couldn't change the picture size.") }
                } else {
                    onError("I couldn't change the picture size.")
                }
            }
        }
        videoSender?.let { setEncoding(it, profile) }
    }

    /** Second camera on for the selected robot only, so thumbnails don't burn data and battery. */
    private fun applyPip(wanted: Boolean) {
        val pip = pipCamera ?: return
        val out = pipSender ?: return
        try {
            when {
                wanted && !pipOn -> {
                    pip.capturer.startCapture(PIP_PROFILE.width, PIP_PROFILE.height, PIP_PROFILE.frameRate)
                    out.setTrack(pip.track, false)
                    pipOn = true
                }
                !wanted && pipOn -> {
                    out.setTrack(null, false)
                    pip.capturer.stopCapture()
                    pipOn = false
                }
                // After a swap this camera may still run at the big picture's size.
                wanted -> pip.capturer.changeCaptureFormat(PIP_PROFILE.width, PIP_PROFILE.height, PIP_PROFILE.frameRate)
            }
            setEncoding(out, PIP_PROFILE)
        } catch (error: Exception) {
            Log.e(TAG, "second camera failed", error)
            dropPip()
        }
    }

    private fun setEncoding(sender: RtpSender, profile: CaptureProfile) {
        val params = sender.parameters
        val encodings = params.encodings
        if (encodings.isEmpty()) return
        encodings[0].maxBitrateBps = profile.maxBitrate
        encodings[0].maxFramerate = profile.frameRate
        sender.parameters = params
    }

    private fun sendJson(text: String) {
        val open = channel
        if (open == null || open.state() != DataChannel.State.OPEN) return
        val buffer = DataChannel.Buffer(ByteBuffer.wrap(text.toByteArray(Charsets.UTF_8)), false)
        open.send(buffer)
    }

    private suspend fun readStats(): List<StatRecord> {
        val connection = pc ?: return emptyList()
        // A peer closed mid-request may never answer; without a limit, telemetry would stall forever.
        return withTimeoutOrNull(STATS_TIMEOUT_MS) { statsOf(connection) } ?: emptyList()
    }

    private suspend fun statsOf(connection: PeerConnection): List<StatRecord> {
        return suspendCancellableCoroutine { cont ->
            connection.getStats { report ->
                val rows = report.statsMap.values.map { stat ->
                    StatRecord(
                        type = stat.type,
                        kind = stat.members["kind"] as? String,
                        bytesSent = stat.members["bytesSent"].asDouble(),
                        framesPerSecond = stat.members["framesPerSecond"].asDouble(),
                        frameWidth = stat.members["frameWidth"].asDouble(),
                        frameHeight = stat.members["frameHeight"].asDouble(),
                        roundTripTime = stat.members["roundTripTime"].asDouble(),
                        fractionLost = stat.members["fractionLost"].asDouble(),
                        audioLevel = stat.members["audioLevel"].asDouble(),
                    )
                }
                if (cont.isActive) cont.resume(rows)
            }
        }
    }

    private fun releasePeer() {
        detachCallWatch()
        detachEyes()
        val lampWasOn = torchOn
        torchOn = false
        logDownload?.close()
        logDownload = null
        channel?.unregisterObserver()
        channel?.close()
        channel = null
        mainCamera?.release()
        mainCamera = null
        pipCamera?.release()
        pipCamera = null
        pipSender = null
        pipOn = false
        audioTrack?.dispose()
        audioTrack = null
        audioSource?.dispose()
        audioSource = null
        videoSender = null
        pc?.close()
        pc?.dispose()
        pc = null
        session = null
        candidates.reset()
        previousBytes = 0.0
        previousMs = 0L
        // Closing the camera put out a lamp it carried; one lit through CameraManager stays on.
        if (lampWasOn) applyTorch()
        restoreAudioRoute()
        setLink(false)
    }

    private fun setLink(on: Boolean) {
        live = on
        onLink(on)
    }

        private fun routeToSpeaker() {
        audioManager.mode = AudioManager.MODE_IN_COMMUNICATION
        if (Build.VERSION.SDK_INT >= 31) {
            val speaker = audioManager.availableCommunicationDevices.firstOrNull {
                it.type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER
            }
            if (speaker != null) audioManager.setCommunicationDevice(speaker)
        } else {
            @Suppress("DEPRECATION")
            audioManager.isSpeakerphoneOn = true
        }
    }

    private fun restoreAudioRoute() {
        audioManager.mode = AudioManager.MODE_NORMAL
        if (Build.VERSION.SDK_INT >= 31) audioManager.clearCommunicationDevice()
    }

    private fun cameraName(enumerator: Camera2Enumerator, want: String): String? {
        return enumerator.deviceNames.firstOrNull { name ->
            if (want == "front") enumerator.isFrontFacing(name) else enumerator.isBackFacing(name)
        }
    }

    private fun cameraEvents(holder: Array<Camera?>) = object : CameraVideoCapturer.CameraEventsHandler {
        override fun onCameraError(errorDescription: String?) {
            Log.e(TAG, "camera $errorDescription")
            scope.launch {
                mutex.withLock {
                    val camera = holder[0]
                    if (camera != null && camera === pipCamera) {
                        // Losing the small picture is not worth an alarm; keep the main one.
                        dropPip()
                    } else {
                        onError("I couldn't open the camera. I'll still take commands.")
                    }
                }
            }
        }
        override fun onCameraDisconnected() = Unit
        override fun onCameraFreezed(errorDescription: String?) {
            Log.e(TAG, "camera frozen $errorDescription")
        }
        override fun onCameraOpening(cameraName: String?) = Unit
        override fun onFirstFrameAvailable() {
            // A new capture session starts dark; light it again if the operator wants the lamp.
            scope.launch { mutex.withLock { if (torchOn) applyTorch() } }
        }
        override fun onCameraClosed() = Unit
    }

    private class Camera(
        val helper: SurfaceTextureHelper,
        val source: VideoSource,
        val capturer: Camera2Capturer,
        val track: VideoTrack,
    ) {
        fun release() {
            runCatching { capturer.stopCapture() }
            capturer.dispose()
            track.dispose()
            source.dispose()
            helper.dispose()
        }
    }

    private companion object {
        const val TAG = "Kevin"
        const val STATS_TIMEOUT_MS = 1_500L
        /** How long a call that took over counts as live before it is: the web's answer wait. */
        const val TAKEOVER_HOLD_MS = 15_000L

        /** Same as the web's cache; the TURN credentials themselves last 24 hours. */
        const val ICE_CACHE_MS = 10 * 60_000L

        /** How long an answer waits for a warm-up fetch already under way. See loadIce(). */
        const val ICE_WAIT_MS = 2_000L

        /** The motion watch: a 32 x 24 grid for motion and 10 s clips, so modest and slow. */
        val WATCH_PROFILE = CaptureProfile(640, 480, 10, 0)
        const val WATCH_SAMPLE_MS = 500L
    }
}

private fun Any?.asDouble(): Double? = (this as? Number)?.toDouble()

private suspend fun PeerConnection.setRemote(description: SessionDescription) {
    suspendCancellableCoroutine { cont ->
        setRemoteDescription(
            object : org.webrtc.SdpObserver {
                override fun onSetSuccess() { if (cont.isActive) cont.resume(Unit) }
                override fun onSetFailure(error: String?) {
                    if (cont.isActive) cont.resumeWithException(IllegalStateException(error ?: "remote description"))
                }
                override fun onCreateSuccess(description: SessionDescription?) = Unit
                override fun onCreateFailure(error: String?) = Unit
            },
            description,
        )
    }
}

private suspend fun PeerConnection.setLocal(description: SessionDescription) {
    suspendCancellableCoroutine { cont ->
        setLocalDescription(
            object : org.webrtc.SdpObserver {
                override fun onSetSuccess() { if (cont.isActive) cont.resume(Unit) }
                override fun onSetFailure(error: String?) {
                    if (cont.isActive) cont.resumeWithException(IllegalStateException(error ?: "local description"))
                }
                override fun onCreateSuccess(description: SessionDescription?) = Unit
                override fun onCreateFailure(error: String?) = Unit
            },
            description,
        )
    }
}

private suspend fun PeerConnection.createLocalAnswer(): SessionDescription {
    return suspendCancellableCoroutine { cont ->
        createAnswer(
            object : org.webrtc.SdpObserver {
                override fun onCreateSuccess(description: SessionDescription?) {
                    if (description != null && cont.isActive) cont.resume(description)
                    else if (cont.isActive) cont.resumeWithException(IllegalStateException("empty answer"))
                }
                override fun onCreateFailure(error: String?) {
                    if (cont.isActive) cont.resumeWithException(IllegalStateException(error ?: "create answer"))
                }
                override fun onSetSuccess() = Unit
                override fun onSetFailure(error: String?) = Unit
            },
            MediaConstraints(),
        )
    }
}
