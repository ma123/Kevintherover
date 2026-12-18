package dev.kevintherover.robot.drive

import kotlin.math.abs

/** The short way round from [from] to [to], -180..180. Positive is to the right. */
fun turnTo(from: Double, to: Double): Double {
    val turn = (to - from) % 360.0
    return when {
        turn > 180 -> turn - 360
        turn < -180 -> turn + 360
        else -> turn
    }
}

/**
 * Keeps a heading by making one side faster than the other. Gentle on purpose: the wheels
 * answer about 0.2 s late (Bluetooth, the board's ramp), and a stronger pull would swing.
 * The slow part learns a steady pull to one side, such as a weak motor or a slope.
 */
class HeadingHold(private val target: Double) {
    private var last: Double? = null
    private var rate = 0.0
    private var learned = 0.0

    /** Left and right wheels for a forward [speed] (0..100), [dtMs] after the last call. */
    fun wheels(heading: Double, speed: Int, dtMs: Long): Pair<Int, Int> {
        val dt = dtMs.coerceIn(1, 500) / 1000.0
        val before = last
        last = heading
        if (before != null) rate += (turnTo(before, heading) / dt - rate) * 0.4
        val error = turnTo(heading, target)
        // Far off the line is a turn, not a steady pull: learn nothing from it.
        if (abs(error) < LEARN_WITHIN) learned = (learned + error * KI * dt).coerceIn(-MAX_LEARNED, MAX_LEARNED)
        // The inner wheels never turn backwards: that digs into soft ground.
        val limit = minOf(MAX_STEER, speed.toDouble())
        val steer = (error * KP - rate * KD + learned).coerceIn(-limit, limit)
        return clampWheel(speed + steer) to clampWheel(speed - steer)
    }

    private fun clampWheel(value: Double): Int = Math.round(value).toInt().coerceIn(0, 100)

    private companion object {
        /** Percent of wheel speed per degree off, per degree a second, and per degree-second. */
        const val KP = 0.4
        const val KD = 0.04
        const val KI = 0.25
        const val MAX_STEER = 30.0
        const val MAX_LEARNED = 15.0
        const val LEARN_WITHIN = 20.0
    }
}
