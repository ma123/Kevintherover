package dev.kevintherover.robot.drive

import dev.kevintherover.robot.protocol.DRIVE_WATCHDOG_MS
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.max

enum class PilotMode { Manual, Auto, Paused }

/** Why the pilot is in its mode. The wire names are in docs/protocol.md. */
enum class PilotReason(val wire: String) {
    /** The operator took the controls. */
    TakenOver("taken_over"),
    Stopped("stopped"),
    Done("done"),
    /** The operator pressed Pause. */
    Asked("asked"),
    /** The call dropped, or nothing came from mission control for [Pilot.SILENT_MS]. */
    Link("link"),
    Board("board"),
    Tilt("tilt"),
    Bump("bump"),
    Sensor("sensor"),
    /** Wheels turn, heading does not follow: spinning or stuck against something. */
    OffCourse("off_course"),
    Battery("battery"),
    Hot("hot"),
    /** The operator is driving right now. */
    Driving("driving"),
}

/** What the phone knows this tick. [yaw] is null with no fresh reading. */
data class PilotSense(
    val nowMs: Long,
    val linkLive: Boolean,
    val boardReady: Boolean,
    val yaw: Double?,
    val pitch: Double = 0.0,
    val roll: Double = 0.0,
    val fallen: Boolean = false,
    /** When the last bump was, in the time of [nowMs]. */
    val bumpAtMs: Long = 0,
    val batteryLow: Boolean = false,
    val hot: Boolean = false,
)

data class PilotStatus(
    val mode: PilotMode = PilotMode.Manual,
    val reason: PilotReason? = null,
    /** The last request answered, so mission control knows it arrived. */
    val id: String? = null,
    val canResume: Boolean = false,
    val secondsLeft: Int = 0,
)

/** by: "operator", "auto", or "nobody". */
data class Wheels(val left: Int, val right: Int, val by: String) {
    val moving: Boolean get() = left != 0 || right != 0
}

/**
 * The one place that decides who turns the wheels: stop, then safety, then the operator,
 * then Kevin himself. Going into Auto takes a request that passes every check; leaving it
 * takes any touch of the controls, and it never comes back by itself.
 *
 * Auto so far drives straight ahead for a set time. Pure, so it is tested without a phone.
 * Not thread-safe: the caller holds one lock for every call.
 */
class Pilot {
    private class Task(val speed: Int, var leftMs: Long)

    private var mode = PilotMode.Manual
    private var reason: PilotReason? = null
    private var answered: String? = null
    private var task: Task? = null

    private var left = 0
    private var right = 0
    private var lastDriveAt: Long? = null
    private var heardAt = 0L

    // The stretch being driven: set when the countdown ends, gone at every pause.
    private var movesAt = 0L
    private var hold: HeadingHold? = null
    private var startPitch = 0.0
    private var startRoll = 0.0
    private var steeredAt = 0L
    private var wheels = STILL
    private var leaningSince: Long? = null
    private var offSince: Long? = null

    /** True when the operator's drives just ended without a stop: the 500 ms watchdog. */
    val operatorQuiet: Boolean get() = mode == PilotMode.Manual && lastDriveAt != null && (left != 0 || right != 0)

    /** The heading being held, for the drive log. */
    var target: Double? = null
        private set

    val status: PilotStatus
        get() = PilotStatus(
            mode = mode,
            reason = reason,
            id = answered,
            canResume = mode != PilotMode.Auto && task != null,
            secondsLeft = ceil((task?.leftMs ?: 0) / 1000.0).toInt(),
        )

    /** Any command from mission control: somebody is there. */
    fun heard(nowMs: Long) {
        heardAt = nowMs
    }

    /** The operator drives. From Auto this takes over at once; the task waits for Continue. */
    fun drive(l: Int, r: Int, nowMs: Long) {
        left = l
        right = r
        lastDriveAt = nowMs
        if (l == 0 && r == 0) return
        if (mode != PilotMode.Manual) leave(PilotMode.Manual, PilotReason.TakenOver)
    }

    /** The operator let go of the controls, or looks at another tab. Auto goes on. */
    fun release() {
        lastDriveAt = null
    }

    /** STOP. Wheels stop, and the task is gone: Auto needs a new start. */
    fun stop() {
        lastDriveAt = null
        val had = task != null
        task = null
        if (mode != PilotMode.Manual || had) leave(PilotMode.Manual, PilotReason.Stopped)
    }

    fun linkLost() {
        lastDriveAt = null
        if (mode == PilotMode.Auto) leave(PilotMode.Paused, PilotReason.Link)
    }

    fun start(id: String, speed: Int, seconds: Int, sense: PilotSense) {
        if (id == answered) return
        answered = id
        // A second start while driving (two taps) must not restart the clock.
        if (mode == PilotMode.Auto) return
        val no = refusal(sense)
        if (no != null) {
            reason = no
            return
        }
        task = Task(speed.coerceIn(MIN_SPEED, MAX_SPEED), seconds.coerceIn(1, MAX_SECONDS) * 1000L)
        go(sense.nowMs)
    }

    fun pause(id: String) {
        answered = id
        if (mode == PilotMode.Auto) leave(PilotMode.Paused, PilotReason.Asked)
    }

    /** Goes on straight ahead from where he stands now, for the time that was left. */
    fun resume(id: String, sense: PilotSense) {
        if (id == answered) return
        answered = id
        if (mode == PilotMode.Auto || task == null) return
        val no = refusal(sense)
        if (no != null) {
            reason = no
            return
        }
        go(sense.nowMs)
    }

    /** The wheels right now. Call it every [TICK_MS] or so; it also runs the safety checks. */
    fun tick(sense: PilotSense): Wheels {
        val now = sense.nowMs
        if (mode != PilotMode.Auto) {
            val drove = lastDriveAt ?: return STILL
            if (!sense.linkLive || now - drove > DRIVE_WATCHDOG_MS) return STILL
            return Wheels(left, right, "operator")
        }
        val trouble = trouble(sense)
        if (trouble != null) {
            leave(PilotMode.Paused, trouble)
            return STILL
        }
        // People around him hear the beeps and see the face before he moves.
        if (now < movesAt) return Wheels(0, 0, "auto")
        val yaw = sense.yaw ?: return STILL
        val holding = hold ?: HeadingHold(yaw).also {
            hold = it
            target = yaw
            startPitch = sense.pitch
            startRoll = sense.roll
            steeredAt = now
            movesAt = now
        }
        val task = task ?: return STILL
        val dt = now - steeredAt
        if (wheels.moving && dt < STEER_MS) return wheels
        // A phone that froze for a moment must not count it as driving, nor skip the end.
        if (wheels.moving) task.leftMs -= dt
        steeredAt = now
        if (task.leftMs <= 0) {
            this.task = null
            leave(PilotMode.Manual, PilotReason.Done)
            return STILL
        }
        val (l, r) = holding.wheels(yaw, task.speed, dt)
        wheels = Wheels(l, r, "auto")
        return wheels
    }

    /** Why Auto may not start, or null. */
    private fun refusal(sense: PilotSense): PilotReason? {
        val drove = lastDriveAt
        return when {
            !sense.linkLive -> PilotReason.Link
            drove != null && sense.nowMs - drove <= DRIVE_WATCHDOG_MS && (left != 0 || right != 0) -> PilotReason.Driving
            !sense.boardReady -> PilotReason.Board
            sense.fallen -> PilotReason.Tilt
            sense.yaw == null -> PilotReason.Sensor
            sense.batteryLow -> PilotReason.Battery
            sense.hot -> PilotReason.Hot
            else -> null
        }
    }

    /** Why Auto must stop now, or null. */
    private fun trouble(sense: PilotSense): PilotReason? {
        val now = sense.nowMs
        val yaw = sense.yaw
        if (!sense.linkLive || now - heardAt > SILENT_MS) return PilotReason.Link
        if (!sense.boardReady) return PilotReason.Board
        if (sense.fallen) return PilotReason.Tilt
        if (yaw == null) return PilotReason.Sensor
        if (sense.batteryLow) return PilotReason.Battery
        if (sense.hot) return PilotReason.Hot
        val aim = target ?: return null
        if (sense.bumpAtMs > movesAt) return PilotReason.Bump
        // From how he stood at the start: every phone sits in its holder a little differently.
        val lean = max(abs(turnTo(startPitch, sense.pitch)), abs(turnTo(startRoll, sense.roll)))
        val leaning = if (lean > LEAN_DEGREES) leaningSince ?: now else null
        leaningSince = leaning
        if (leaning != null && now - leaning >= LEAN_MS) return PilotReason.Tilt
        val off = if (abs(turnTo(yaw, aim)) > OFF_DEGREES) offSince ?: now else null
        offSince = off
        if (off != null && now - off >= OFF_MS) return PilotReason.OffCourse
        return null
    }

    private fun go(nowMs: Long) {
        clearStretch()
        mode = PilotMode.Auto
        reason = null
        heardAt = nowMs
        movesAt = nowMs + COUNTDOWN_MS
    }

    private fun leave(to: PilotMode, why: PilotReason) {
        mode = to
        reason = why
        clearStretch()
    }

    private fun clearStretch() {
        hold = null
        target = null
        wheels = STILL
        leaningSince = null
        offSince = null
    }

    companion object {
        /** Nothing from mission control for this long: pause. */
        const val SILENT_MS = 2_000L
        const val COUNTDOWN_MS = 2_000L
        const val MIN_SPEED = 10
        const val MAX_SPEED = 60
        const val MAX_SECONDS = 30
        /** New wheel speeds this often; the safety checks run on every tick. */
        const val STEER_MS = 100L
        const val LEAN_DEGREES = 25.0
        /** A stone rocks him for a moment; only a lean that stays counts. */
        const val LEAN_MS = 300L
        const val OFF_DEGREES = 45.0
        const val OFF_MS = 1_500L
        private val STILL = Wheels(0, 0, "nobody")
    }
}
