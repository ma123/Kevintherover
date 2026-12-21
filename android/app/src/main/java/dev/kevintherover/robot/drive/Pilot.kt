package dev.kevintherover.robot.drive

import dev.kevintherover.robot.protocol.DRIVE_WATCHDOG_MS
import dev.kevintherover.robot.vision.EyeUse
import dev.kevintherover.robot.vision.View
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
    /** At the last point of the route. */
    Arrived("arrived"),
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
    /** No GPS position good enough to follow a route. */
    Gps("gps"),
    /** He drove straight ahead and GPS still could not tell which way that is. */
    North("north"),
    /** Too far from the route's line. */
    Corridor("corridor"),
    /** The wheels turn, GPS stays in place. */
    Stuck("stuck"),
    /** The next point is too far from where he stands. */
    Far("far"),
    /** Something stood in front of him and did not go away. */
    Blocked("blocked"),
    /** He should look where he drives, and the camera or the model gives nothing fresh. */
    Blind("blind"),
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
    /** The last position from GPS itself, never from the network. */
    val place: Place? = null,
    /** What the camera sees, and whether it may stop him. Without a model: nothing, and Off. */
    val view: View? = null,
    val eyes: EyeUse = EyeUse.Off,
    /** Between two looks; the slower he sees, the slower he drives. */
    val lookMs: Long = 0,
)

data class PilotStatus(
    val mode: PilotMode = PilotMode.Manual,
    val reason: PilotReason? = null,
    /** The last request answered, so mission control knows it arrived. */
    val id: String? = null,
    val canResume: Boolean = false,
    val secondsLeft: Int = 0,
    /** Points in the route; 0 when there is none. */
    val points: Int = 0,
    /** The point he drives to, from 1. */
    val point: Int = 0,
    val metersLeft: Int = 0,
    /** What he does on a route besides driving: "north", "turn", "gps" (waiting), or what his eyes stop him for: "blocked", "blind". */
    val phase: String? = null,
    /** He knows where north is, so a route starts towards its first point at once. */
    val north: Boolean = false,
)

/** The fastest he may drive when he looks every [lookMs]. 0: he sees too rarely to rely on it. */
fun seeingSpeed(lookMs: Long): Int = when {
    lookMs <= 250 -> Pilot.MAX_SPEED
    lookMs <= 500 -> 35
    else -> 0
}

/** by: "operator", "auto", or "nobody". */
data class Wheels(val left: Int, val right: Int, val by: String) {
    val moving: Boolean get() = left != 0 || right != 0
}

/**
 * The one place that decides who turns the wheels: stop, then safety, then the operator,
 * then Kevin himself. Going into Auto takes a request that passes every check; leaving it
 * takes any touch of the controls, and it never comes back by itself.
 *
 * Auto drives straight ahead for a set time, or through points on the map. He sees no
 * obstacles. Pure, so it is tested without a phone.
 * Not thread-safe: the caller holds one lock for every call.
 */
class Pilot {
    /** route null: straight ahead until the time is up. */
    private class Task(val speed: Int, var leftMs: Long, val route: Route? = null)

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

    // Eyes only.
    private var blockedSince: Long? = null
    private var blindSince: Long? = null

    // Routes only.
    private val north = NorthFinder()
    private var northKnown = false
    private var forward = false
    private var phase: String? = null
    private var scoutedFrom: Place? = null
    private var usedFixAt = 0L
    private var noFixSince: Long? = null
    private var turningSince: Long? = null
    /** Where he last was seen to move, for noticing that he is stuck. */
    private var movedFrom: GeoPoint? = null
    private var movedAt = 0L

    /** True when the operator's drives just ended without a stop: the 500 ms watchdog. */
    val operatorQuiet: Boolean get() = mode == PilotMode.Manual && lastDriveAt != null && (left != 0 || right != 0)

    /** The heading being held, for the drive log. */
    var target: Double? = null
        private set

    /** Gyroscope to north, for the drive log. */
    fun northOffset(nowMs: Long): Double? = north.offset(nowMs)

    val status: PilotStatus
        get() = PilotStatus(
            mode = mode,
            reason = reason,
            id = answered,
            canResume = mode != PilotMode.Auto && task != null,
            // A route's time is only a safety limit; the metres say how far it is.
            secondsLeft = if (task?.route != null) 0 else ceil((task?.leftMs ?: 0) / 1000.0).toInt(),
            points = task?.route?.size ?: 0,
            point = task?.route?.let { it.next + 1 } ?: 0,
            metersLeft = task?.route?.metersLeft?.let { ceil(it).toInt() } ?: 0,
            phase = phase,
            north = northKnown,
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

    /** The sensors start again and the gyroscope's zero with them. */
    fun forgetNorth() {
        north.forget()
        northKnown = false
    }

    fun linkLost() {
        lastDriveAt = null
        if (mode == PilotMode.Auto) leave(PilotMode.Paused, PilotReason.Link)
    }

    /** Returns why it was refused, once per request; null when it starts or was already answered. */
    fun start(id: String, speed: Int, seconds: Int, sense: PilotSense): PilotReason? {
        if (id == answered) return null
        answered = id
        // A second start while driving (two taps) must not restart the clock.
        if (mode == PilotMode.Auto) return null
        val no = refusal(sense)
        if (no != null) {
            reason = no
            return no
        }
        task = Task(speed.coerceIn(MIN_SPEED, MAX_SPEED), seconds.coerceIn(1, MAX_SECONDS) * 1000L)
        go(sense.nowMs)
        return null
    }

    /** Like [start]: why it was refused, or null. */
    fun startRoute(id: String, speed: Int, points: List<GeoPoint>, sense: PilotSense): PilotReason? {
        if (id == answered) return null
        answered = id
        if (mode == PilotMode.Auto || points.isEmpty()) return null
        val here = goodPlace(sense)
        val no = refusal(sense) ?: when {
            here == null -> PilotReason.Gps
            !withinLimits(here, points) -> PilotReason.Far
            else -> null
        }
        if (no != null) {
            reason = no
            return no
        }
        val route = Route(points).also { it.begin(here!!) }
        val limit = (route.metersLeft / SLOWEST * 1000).toLong() + SPARE_MS
        task = Task(speed.coerceIn(MIN_ROUTE_SPEED, MAX_SPEED), limit, route)
        go(sense.nowMs)
        return null
    }

    private fun withinLimits(here: GeoPoint, points: List<GeoPoint>): Boolean {
        val legs = (listOf(here) + points).zipWithNext { a, b -> metersTo(a, b) }
        // A little more than mission control allows: GPS moved since it looked.
        return points.size <= Route.MAX_POINTS && legs.all { it <= Route.MAX_LEG_M * 1.1 } &&
            legs.sum() <= Route.MAX_TOTAL_M * 1.1
    }

    /** Where he is, if GPS is fresh and sharp enough to drive by. */
    private fun goodPlace(sense: PilotSense): GeoPoint? = sense.place
        ?.takeIf { sense.nowMs - it.atMs <= FIX_AGE_MS && it.acc <= GOOD_FIX_M }
        ?.let { GeoPoint(it.lat, it.lon) }

    fun pause(id: String) {
        answered = id
        if (mode == PilotMode.Auto) leave(PilotMode.Paused, PilotReason.Asked)
    }

    /** Goes on from where he stands now: straight ahead for the time that was left, or to the next point. */
    fun resume(id: String, sense: PilotSense): PilotReason? {
        if (id == answered) return null
        answered = id
        val task = task
        if (mode == PilotMode.Auto || task == null) return null
        val here = goodPlace(sense)
        val no = refusal(sense) ?: task.route?.let { route ->
            when {
                here == null -> PilotReason.Gps
                metersTo(here, route.target) > Route.MAX_LEG_M * 1.1 -> PilotReason.Far
                else -> null
            }
        }
        if (no != null) {
            reason = no
            return no
        }
        go(sense.nowMs)
        return null
    }

    /** The wheels right now. Call it every [TICK_MS] or so; it also runs the safety checks. */
    fun tick(sense: PilotSense): Wheels {
        // Also while the operator drives: then he knows north before a route starts.
        north.observe(sense.place, sense.yaw, forward)
        northKnown = north.offset(sense.nowMs) != null
        return decide(sense).also { forward = it.left > 0 && it.right > 0 }
    }

    private fun decide(sense: PilotSense): Wheels {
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
            task?.route?.let { route ->
                goodPlace(sense)?.let(route::begin)
                scoutedFrom = sense.place
                movedAt = now
            }
        }
        val task = task ?: return STILL
        val dt = now - steeredAt
        if (wheels.moving && dt < STEER_MS) return wheels
        // A phone that froze for a moment must not count it as driving, nor skip the end.
        if (wheels.moving) task.leftMs -= dt
        steeredAt = now
        if (task.leftMs <= 0) {
            this.task = null
            return end(PilotMode.Manual, if (task.route != null) PilotReason.Stuck else PilotReason.Done)
        }
        val sight = if (sense.eyes == EyeUse.Brake) look(sense) else MAX_SPEED
        if (mode != PilotMode.Auto) return STILL
        if (sight == 0) {
            // Standing on purpose is neither stuck nor a turn that takes too long.
            movedFrom = null
            turningSince = null
            wheels = Wheels(0, 0, "auto")
            return wheels
        }
        val speed = minOf(task.speed, sight)
        val route = task.route
        if (route != null) return follow(route, speed, holding, yaw, dt, sense)
        phase = null
        val (l, r) = holding.wheels(yaw, speed, dt)
        wheels = Wheels(l, r, "auto")
        return wheels
    }

    /** The speed his eyes allow, 0 to stand and wait. Ends in a pause when waiting does not help. */
    private fun look(sense: PilotSense): Int {
        val now = sense.nowMs
        val view = sense.view?.takeIf { now - it.atMs <= VIEW_AGE_MS }
        val fastest = seeingSpeed(sense.lookMs)
        if (view == null || fastest == 0) {
            phase = "blind"
            val since = blindSince ?: now.also { blindSince = it }
            if (now - since >= WAIT_BLIND_MS) leave(PilotMode.Paused, PilotReason.Blind)
            return 0
        }
        blindSince = null
        // Turning he stays in place; what is in front of him now is not where he will go.
        if (turningSince != null) return fastest
        // Once stopped he wants a little more room, or he would twitch on the edge.
        val room = if (blockedSince != null) GO_ROOM_M else STOP_ROOM_M
        if (view.center < room) {
            phase = "blocked"
            val since = blockedSince ?: now.also { blockedSince = it }
            if (now - since >= WAIT_BLOCKED_MS) leave(PilotMode.Paused, PilotReason.Blocked)
            return 0
        }
        blockedSince = null
        return if (view.center < SLOW_ROOM_M) minOf(fastest, NEAR_SPEED) else fastest
    }

    /** One steering step on a route: wait for GPS, find north, turn, or drive the line. */
    private fun follow(route: Route, limit: Int, hold: HeadingHold, yaw: Double, dt: Long, sense: PilotSense): Wheels {
        val now = sense.nowMs
        val here = goodPlace(sense)
        val place = sense.place
        if (here == null || place == null) {
            val since = noFixSince ?: now.also { noFixSince = it }
            if (now - since >= WAIT_FIX_MS) return end(PilotMode.Paused, PilotReason.Gps)
            phase = "gps"
            movedFrom = null
            turningSince = null
            wheels = Wheels(0, 0, "auto")
            return wheels
        }
        noFixSince = null
        val offset = north.offset(now)
        if (offset == null) {
            // Straight ahead, slowly, until GPS has seen enough metres to tell the direction.
            phase = "north"
            val from = scoutedFrom ?: place.also { scoutedFrom = it }
            if (metersTo(GeoPoint(from.lat, from.lon), here) > SCOUT_M || now - movesAt > SCOUT_MS) {
                return end(PilotMode.Paused, PilotReason.North)
            }
            val (l, r) = hold.wheels(yaw, minOf(limit, SCOUT_SPEED), dt)
            wheels = Wheels(l, r, "auto")
            return wheels
        }
        if (place.atMs != usedFixAt) {
            usedFixAt = place.atMs
            when (val step = route.update(here)) {
                Route.Step.Arrived -> {
                    this.task = null
                    return end(PilotMode.Manual, PilotReason.Arrived)
                }
                Route.Step.Outside -> return end(PilotMode.Paused, PilotReason.Corridor)
                is Route.Step.Go -> {
                    hold.target = (step.bearing - offset + 720) % 360
                    target = hold.target
                }
            }
        }
        val error = turnTo(yaw, hold.target)
        val turning = abs(error) > if (turningSince != null) TURN_ENDS else TURN_STARTS
        if (turning) {
            val since = turningSince ?: now.also { turningSince = it }
            if (now - since > TURN_MS) return end(PilotMode.Paused, PilotReason.OffCourse)
            phase = "turn"
            movedFrom = null
            // One side stands: turning on the spot would dig all four wheels in.
            wheels = if (error > 0) Wheels(TURN_SPEED, 0, "auto") else Wheels(0, TURN_SPEED, "auto")
            return wheels
        }
        turningSince = null
        phase = null
        val moved = movedFrom
        if (moved == null || metersTo(moved, here) >= MOVED_M) {
            movedFrom = here
            movedAt = now
        } else if (now - movedAt > STUCK_MS) {
            return end(PilotMode.Paused, PilotReason.Stuck)
        }
        val speed = if (route.metersLeft < SLOW_M) minOf(limit, SCOUT_SPEED) else limit
        val (l, r) = hold.wheels(yaw, speed, dt)
        wheels = Wheels(l, r, "auto")
        return wheels
    }

    private fun end(to: PilotMode, why: PilotReason): Wheels {
        leave(to, why)
        return STILL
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
            sense.eyes == EyeUse.Brake && (
                sense.view == null || sense.nowMs - sense.view.atMs > VIEW_AGE_MS || seeingSpeed(sense.lookMs) == 0
            ) -> PilotReason.Blind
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
        // A turn on a route has its own limit, see follow().
        val off = if (turningSince == null && abs(turnTo(yaw, aim)) > OFF_DEGREES) offSince ?: now else null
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
        phase = null
        scoutedFrom = null
        usedFixAt = 0L
        noFixSince = null
        turningSince = null
        movedFrom = null
        blockedSince = null
        blindSince = null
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
        /** Older than this, a view says nothing about now. */
        const val VIEW_AGE_MS = 1_000L
        const val WAIT_BLIND_MS = 10_000L
        /** A person walks on, a wall does not. */
        const val WAIT_BLOCKED_MS = 20_000L
        const val STOP_ROOM_M = 0.8
        const val GO_ROOM_M = 1.1
        const val SLOW_ROOM_M = 2.5
        const val NEAR_SPEED = 30
        const val MIN_ROUTE_SPEED = 25
        /** GPS that claims to be worse than this cannot steer him. */
        const val GOOD_FIX_M = 8.0
        const val FIX_AGE_MS = 3_000L
        /** Standing and waiting for GPS to come back. */
        const val WAIT_FIX_MS = 20_000L
        const val SCOUT_SPEED = 35
        /** Straight ahead this far at most to find north. */
        const val SCOUT_M = 10.0
        const val SCOUT_MS = 40_000L
        const val TURN_STARTS = 50.0
        const val TURN_ENDS = 25.0
        const val TURN_SPEED = 35
        const val TURN_MS = 10_000L
        const val MOVED_M = 1.5
        const val STUCK_MS = 15_000L
        const val SLOW_M = 5.0
        /** Metres a second, for the time a route may take at most. */
        const val SLOWEST = 0.2
        const val SPARE_MS = 90_000L
        private val STILL = Wheels(0, 0, "nobody")
    }
}
