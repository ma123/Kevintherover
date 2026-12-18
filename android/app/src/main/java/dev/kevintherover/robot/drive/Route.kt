package dev.kevintherover.robot.drive

import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.hypot
import kotlin.math.sin

data class GeoPoint(val lat: Double, val lon: Double)

/** A GPS position, how good it is (metres), and when it was taken (elapsedRealtime). */
data class Place(val lat: Double, val lon: Double, val acc: Double, val atMs: Long)

private const val METERS_PER_DEGREE = 111_320.0

/** East and north in metres from [from] to [to]. Flat, which is fine for a few hundred metres. */
fun offsetMeters(from: GeoPoint, to: GeoPoint): Pair<Double, Double> {
    val east = (to.lon - from.lon) * METERS_PER_DEGREE * cos(Math.toRadians(from.lat))
    return east to (to.lat - from.lat) * METERS_PER_DEGREE
}

fun metersTo(from: GeoPoint, to: GeoPoint): Double = offsetMeters(from, to).let { (e, n) -> hypot(e, n) }

/** 0 is north, 90 east. */
fun bearingTo(from: GeoPoint, to: GeoPoint): Double =
    offsetMeters(from, to).let { (e, n) -> (Math.toDegrees(atan2(e, n)) + 360) % 360 }

/** From the start through every point, in metres. */
fun routeMeters(start: GeoPoint, points: List<GeoPoint>): Double =
    (listOf(start) + points).zipWithNext { a, b -> metersTo(a, b) }.sum()

/**
 * The way through the points. Every new GPS position goes in; out comes the direction to
 * drive. He follows the line between two points, not only the next point, so he does not
 * wander off sideways.
 */
class Route(private val points: List<GeoPoint>) {
    sealed interface Step {
        /** Drive this way, 0..360 from north. */
        data class Go(val bearing: Double) : Step
        data object Arrived : Step
        /** Too far from the line: wrong GPS, wrong direction, or pushed away. */
        data object Outside : Step
    }

    /** The point he drives to, from 0. */
    var next = 0
        private set
    val size: Int get() = points.size
    val target: GeoPoint get() = points[next]
    var metersLeft = 0.0
        private set
    private var from: GeoPoint = points.first()

    /** He starts, or goes on, from here: a straight line to the next point. */
    fun begin(here: GeoPoint) {
        from = here
        measure(here)
    }

    fun update(here: GeoPoint): Step {
        while (true) {
            val to = points[next]
            val (legE, legN) = offsetMeters(from, to)
            val length = hypot(legE, legN)
            val (e, n) = offsetMeters(from, here)
            // How far along the line he is, and how far beside it.
            val along = if (length < 0.1) 0.0 else (e * legE + n * legN) / length
            val toGo = metersTo(here, to)
            if (toGo <= ARRIVE_M || (along >= length && toGo <= PASSED_M)) {
                if (next == points.lastIndex) {
                    metersLeft = 0.0
                    return Step.Arrived
                }
                from = to
                next += 1
                continue
            }
            measure(here)
            val on = along.coerceIn(0.0, length)
            val beside = if (length < 0.1) toGo else hypot(e - legE / length * on, n - legN / length * on)
            if (beside > CORRIDOR_M) return Step.Outside
            val aim = (on + LOOK_AHEAD_M).coerceAtMost(length) / length
            val (aimE, aimN) = legE * aim - e to legN * aim - n
            return Step.Go((Math.toDegrees(atan2(aimE, aimN)) + 360) % 360)
        }
    }

    private fun measure(here: GeoPoint) {
        metersLeft = routeMeters(here, points.subList(next, points.size))
    }

    companion object {
        /** GPS is no better than this, so closer would only make him circle. */
        const val ARRIVE_M = 3.0
        const val PASSED_M = 6.0
        /** Wide enough for GPS errors and for the first metres while he finds north. */
        const val CORRIDOR_M = 15.0
        const val LOOK_AHEAD_M = 5.0
        const val MAX_POINTS = 20
        const val MAX_LEG_M = 100.0
        const val MAX_TOTAL_M = 300.0
    }
}

/**
 * Finds north. The gyroscope knows every turn but not where north is, and the motors bend
 * the compass. So: while he drives forward on a fairly straight line, GPS shows which way
 * he really moved, and the difference to the gyroscope is north. Every further metre
 * corrects the gyroscope's drift.
 */
class NorthFinder {
    private class Spot(val place: Place, val yaw: Double)

    private val spots = ArrayDeque<Spot>()
    private var found: Double? = null
    private var foundAt = 0L

    /** Add this to the gyroscope's heading to get degrees from north. Null: not known, or too old. */
    fun offset(nowMs: Long): Double? = found?.takeIf { nowMs - foundAt <= KEEPS_MS }

    fun forget() {
        spots.clear()
        found = null
    }

    /** forward: both sides turn forward right now. Backwards would put north in the south. */
    fun observe(place: Place?, yaw: Double?, forward: Boolean) {
        if (!forward || yaw == null) {
            spots.clear()
            return
        }
        if (place == null || place.acc > Pilot.GOOD_FIX_M || place.atMs <= (spots.lastOrNull()?.place?.atMs ?: -1)) return
        // A turn: what came before says nothing about this direction.
        while (spots.isNotEmpty() && kotlin.math.abs(turnTo(spots.first().yaw, yaw)) > STRAIGHT_DEGREES) spots.removeFirst()
        spots.addLast(Spot(place, yaw))
        val here = GeoPoint(place.lat, place.lon)
        fun away(spot: Spot) = metersTo(GeoPoint(spot.place.lat, spot.place.lon), here)
        while (spots.size > 2 && away(spots[1]) >= LONG_M) spots.removeFirst()
        val start = spots.first()
        val meters = away(start)
        val ms = place.atMs - start.place.atMs
        // Faster than he can drive: GPS jumped.
        if (meters < SHORT_M || ms < 2_000) return
        if (meters / (ms / 1000.0) > TOP_SPEED) {
            spots.clear()
            return
        }
        val sin = spots.sumOf { sin(Math.toRadians(it.yaw)) }
        val cos = spots.sumOf { cos(Math.toRadians(it.yaw)) }
        val seen = turnTo(Math.toDegrees(atan2(sin, cos)), bearingTo(GeoPoint(start.place.lat, start.place.lon), here))
        val before = offset(place.atMs)
        found = if (before == null) seen else before + turnTo(before, seen) * if (meters >= LONG_M) 0.4 else 0.2
        foundAt = place.atMs
    }

    private companion object {
        const val SHORT_M = 4.0
        const val LONG_M = 8.0
        const val STRAIGHT_DEGREES = 20.0
        const val TOP_SPEED = 3.0
        /** Standing, the gyroscope drifts slowly; after this long he looks for north again. */
        const val KEEPS_MS = 5 * 60_000L
    }
}
