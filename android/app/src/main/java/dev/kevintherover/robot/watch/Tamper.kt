package dev.kevintherover.robot.watch

import kotlin.math.abs
import kotlin.math.sqrt

/**
 * A camera covered: the picture goes dark and flat (a hand, a cloth, tape over the lens)
 * and stays so for [holdMs]. Reported once; armed again only after the picture has been
 * normal for [clearMs], so a lens left covered is one event.
 *
 * A room going fully dark at night can look the same to a phone camera; such an event
 * reads "covered or very dark".
 *
 * Fed the same 32 x 24 luma grid as motion, on one thread.
 */
class CoverDetector(
    private val darkMean: Double = 35.0,
    private val flatSpread: Double = 6.0,
    private val holdMs: Long = 8_000L,
    private val clearMs: Long = 10_000L,
) {
    private var coveredSince: Long? = null
    private var normalSince: Long? = null
    private var reported = false

    fun reset() {
        coveredSince = null
        normalSince = null
        reported = false
    }

    /** True once, when the picture has looked covered for long enough. */
    fun feed(grid: IntArray, nowMs: Long): Boolean {
        if (grid.isEmpty()) return false
        val (mean, spread) = meanAndSpread(grid)
        if (mean < darkMean && spread < flatSpread) {
            normalSince = null
            val since = coveredSince ?: nowMs.also { coveredSince = it }
            if (!reported && nowMs - since >= holdMs) {
                reported = true
                return true
            }
            return false
        }
        coveredSince = null
        if (reported) {
            val since = normalSince ?: nowMs.also { normalSince = it }
            if (nowMs - since >= clearMs) {
                reported = false
                normalSince = null
            }
        }
        return false
    }
}

/** Mean and standard deviation of the grid's cells. */
fun meanAndSpread(grid: IntArray): Pair<Double, Double> {
    var sum = 0.0
    for (value in grid) sum += value
    val mean = sum / grid.size
    var squares = 0.0
    for (value in grid) {
        val d = value - mean
        squares += d * d
    }
    return mean to sqrt(squares / grid.size)
}

/**
 * A camera moved: the phone tilted or turned by more than [thresholdDegrees] from where
 * it was set up, for [holdMs]. For [settleMs] after a reset (camera mode switched on,
 * someone placing the phone) it only learns where "set up" is. After a report the new
 * position becomes the reference, and [cooldownMs] passes before the next report.
 *
 * Fed pitch and roll in degrees, about once a second.
 */
class TiltWatch(
    private val thresholdDegrees: Double = 12.0,
    private val holdMs: Long = 3_000L,
    private val settleMs: Long = 60_000L,
    private val cooldownMs: Long = 60_000L,
) {
    private var refPitch = 0.0
    private var refRoll = 0.0
    private var startedAt: Long? = null
    private var awaySince: Long? = null
    private var lastReportAt = Long.MIN_VALUE / 2

    fun reset() {
        startedAt = null
        awaySince = null
    }

    /** True once when the phone has been off its set-up position for long enough. */
    fun feed(pitch: Double, roll: Double, nowMs: Long): Boolean {
        val started = startedAt
        if (started == null || nowMs - started < settleMs) {
            if (started == null) startedAt = nowMs
            refPitch = pitch
            refRoll = roll
            awaySince = null
            return false
        }
        val off = maxOf(abs(angleDiff(pitch, refPitch)), abs(angleDiff(roll, refRoll)))
        if (off <= thresholdDegrees) {
            awaySince = null
            return false
        }
        val since = awaySince ?: nowMs.also { awaySince = it }
        if (nowMs - since < holdMs) return false
        // Wherever it is now is the new set-up position.
        refPitch = pitch
        refRoll = roll
        awaySince = null
        if (nowMs - lastReportAt < cooldownMs) return false
        lastReportAt = nowMs
        return true
    }
}

/** Smallest difference between two angles in degrees, -180..180. */
fun angleDiff(a: Double, b: Double): Double {
    var d = (a - b) % 360.0
    if (d > 180.0) d -= 360.0
    if (d < -180.0) d += 360.0
    return d
}
