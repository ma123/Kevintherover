package dev.kevintherover.robot.trip

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlin.math.asin
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.sqrt

/** Points less accurate than this are left out of the distance. */
const val MAX_ACCURACY_M = 25.0

/** Faster than this between two points is a GPS jump, not Kevin. */
const val MAX_JUMP_MPS = 10.0

/**
 * Smallest step that counts. Standing still, GPS wanders a few metres; without this
 * an hour parked would add up to hundreds of metres.
 */
const val MIN_STEP_M = 3.0

/** A segment at least this fast counts as moving time. */
const val MOVING_MPS = 0.3

/**
 * Top speed is measured over at least this long. A 3 m step between two fixes half a
 * second apart reads as 27 km/h, which Kevin never drives.
 */
const val TOP_SPEED_WINDOW_S = 5.0

@Serializable
data class TripSummary(
    @SerialName("distance_m") val distanceM: Double,
    @SerialName("duration_s") val durationS: Int,
    @SerialName("moving_s") val movingS: Int,
    @SerialName("max_speed_mps") val maxSpeedMps: Double,
    @SerialName("avg_speed_mps") val avgSpeedMps: Double,
    @SerialName("min_motor_mv") val minMotorMv: Int? = null,
    @SerialName("link_drops") val linkDrops: Int,
)

fun metersBetween(lat1: Double, lon1: Double, lat2: Double, lon2: Double): Double {
    val dLat = Math.toRadians(lat2 - lat1)
    val dLon = Math.toRadians(lon2 - lon1)
    val a = sin(dLat / 2).pow(2) + cos(Math.toRadians(lat1)) * cos(Math.toRadians(lat2)) * sin(dLon / 2).pow(2)
    return 2 * 6_371_000.0 * asin(sqrt(a.coerceIn(0.0, 1.0)))
}

/** A stretch between two accepted GPS points. */
data class Segment(val meters: Double, val seconds: Double) {
    val speed: Double get() = if (seconds > 0) meters / seconds else 0.0
}

/**
 * The GPS segments that count toward distance, in order. A point counts when it has a
 * position, is at most 25 m accurate, and is at least 3 m from the last counted point.
 * A step faster than 10 m/s is a jump: it is skipped and the anchor stays put, so one
 * bad fix cannot add two long legs.
 *
 * Only steps in which the wheels turned count. While he stands, GPS wanders several
 * metres, more than the 3 m step on a poor fix: a parked Kevin once "drove" 17.6 m. The
 * anchor then follows the wandering point, so the drift is never added to the next drive.
 */
fun tripSegments(samples: List<TripSample>): List<Segment> {
    val segments = ArrayList<Segment>()
    var anchor: TripSample? = null
    // Since the anchor, also over samples without a usable fix.
    var drove = false
    for (sample in samples) {
        if (sample.drove != false) drove = true
        val lat = sample.lat ?: continue
        val lon = sample.lon ?: continue
        val accuracy = sample.gpsAccuracyM
        if (accuracy != null && accuracy > MAX_ACCURACY_M) continue
        val from = anchor
        if (from == null) {
            anchor = sample
            drove = false
            continue
        }
        val meters = metersBetween(from.lat!!, from.lon!!, lat, lon)
        val seconds = (sample.ts - from.ts) / 1000.0
        if (seconds <= 0) continue
        if (meters / seconds > MAX_JUMP_MPS) continue
        if (!drove) {
            anchor = sample
            continue
        }
        if (meters < MIN_STEP_M) continue
        segments += Segment(meters, seconds)
        anchor = sample
        drove = false
    }
    return segments
}

fun tripDistanceM(samples: List<TripSample>): Double = tripSegments(samples).sumOf { it.meters }

/**
 * Times the operator's call went from live to not live. When the trip ended with a bye,
 * the last change is the operator hanging up, not a drop.
 */
fun linkDrops(samples: List<TripSample>, endedByBye: Boolean): Int {
    var drops = 0
    var previous: Boolean? = null
    var trailingDrop = false
    for (sample in samples) {
        if (previous == true && !sample.link) {
            drops += 1
            trailingDrop = true
        } else if (sample.link) {
            trailingDrop = false
        }
        previous = sample.link
    }
    if (endedByBye && trailingDrop) drops -= 1
    return max(drops, 0)
}

/**
 * Moving time is the time in segments of at least 0.3 m/s. Average speed is distance
 * over moving time, so a long stop does not drag it down. Max speed is the fastest
 * stretch of at least [TOP_SPEED_WINDOW_S], not a single segment or GPS speed reading.
 */
fun summarize(samples: List<TripSample>, startedAt: Long, endedAt: Long, endedByBye: Boolean): TripSummary {
    val segments = tripSegments(samples)
    val distance = segments.sumOf { it.meters }
    val moving = segments.filter { it.speed >= MOVING_MPS }
    val movingSeconds = moving.sumOf { it.seconds }
    val duration = max(0L, endedAt - startedAt) / 1000.0
    return TripSummary(
        distanceM = round1(distance),
        durationS = duration.roundToInt(),
        movingS = movingSeconds.roundToInt().coerceAtMost(duration.roundToInt()),
        maxSpeedMps = round2(topSpeed(segments)),
        avgSpeedMps = round2(if (movingSeconds > 0) moving.sumOf { it.meters } / movingSeconds else 0.0),
        minMotorMv = samples.mapNotNull { it.motorMv }.filter { it > 0 }.minOrNull(),
        linkDrops = linkDrops(samples, endedByBye),
    )
}

/**
 * Fastest run of consecutive segments lasting at least [TOP_SPEED_WINDOW_S]. A run that
 * ends shorter (the end of the trip) is still divided by the full window.
 */
fun topSpeed(segments: List<Segment>): Double {
    var best = 0.0
    for (i in segments.indices) {
        var meters = 0.0
        var seconds = 0.0
        for (j in i until segments.size) {
            meters += segments[j].meters
            seconds += segments[j].seconds
            if (seconds >= TOP_SPEED_WINDOW_S) break
        }
        best = max(best, meters / max(seconds, TOP_SPEED_WINDOW_S))
    }
    return best
}

private fun round1(value: Double): Double = (value * 10).roundToInt() / 10.0

private fun round2(value: Double): Double = (value * 100).roundToInt() / 100.0
