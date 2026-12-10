package dev.kevintherover.robot.watch

import kotlin.math.abs

/** Grid size for motion: coarse enough to ignore sensor noise, fine enough for a person. */
const val GRID_COLS = 32
const val GRID_ROWS = 24

/**
 * Averages the luma (Y) plane into a [cols] x [rows] grid of 0..255 values. [luma] reads
 * one byte of the plane at an index; [stride] is the plane's row stride.
 */
fun lumaGrid(
    width: Int,
    height: Int,
    stride: Int,
    luma: (Int) -> Int,
    cols: Int = GRID_COLS,
    rows: Int = GRID_ROWS,
): IntArray {
    val grid = IntArray(cols * rows)
    for (row in 0 until rows) {
        val y0 = row * height / rows
        val y1 = maxOf(y0 + 1, (row + 1) * height / rows)
        for (col in 0 until cols) {
            val x0 = col * width / cols
            val x1 = maxOf(x0 + 1, (col + 1) * width / cols)
            // Up to 4 x 4 samples per cell: plenty for an average, cheap on an old phone.
            val stepY = maxOf(1, (y1 - y0) / 4)
            val stepX = maxOf(1, (x1 - x0) / 4)
            var sum = 0
            var count = 0
            var y = y0
            while (y < y1) {
                var x = x0
                while (x < x1) {
                    sum += luma(y * stride + x) and 0xFF
                    count++
                    x += stepX
                }
                y += stepY
            }
            grid[row * cols + col] = if (count == 0) 0 else sum / count
        }
    }
    return grid
}

/**
 * Tells movement from a still scene in a grid of brightness values.
 *
 * Keeps a slowly learning picture of the empty scene. A frame where enough cells differ
 * from it, two frames in a row, is motion. Almost every cell changing at once is a light
 * switched on or off, or the camera adjusting its exposure: the picture is learned again
 * instead. After an event it stays quiet for [cooldownMs], so one person walking by is
 * one event, not twenty.
 */
class MotionDetector(
    private val cellThreshold: Int = 24,
    private val minFraction: Double = 0.04,
    private val lightFraction: Double = 0.6,
    private val confirmFrames: Int = 2,
    private val cooldownMs: Long = 30_000L,
    private val warmupMs: Long = 3_000L,
    private val learnRate: Double = 0.05,
) {
    private var background: DoubleArray? = null
    private var startedAt = 0L
    private var lastEventAt = Long.MIN_VALUE / 2
    private var streak = 0

    /** Forget the scene: the camera moved, switched, or was closed for a while. */
    fun reset() {
        background = null
        streak = 0
    }

    /** The share of cells (0..1) that moved when this frame is an event, otherwise null. */
    fun feed(grid: IntArray, nowMs: Long): Double? {
        val scene = background
        if (scene == null || scene.size != grid.size) {
            background = DoubleArray(grid.size) { grid[it].toDouble() }
            startedAt = nowMs
            streak = 0
            return null
        }
        var changed = 0
        for (i in grid.indices) {
            if (abs(grid[i] - scene[i]) > cellThreshold) changed++
        }
        val fraction = changed.toDouble() / grid.size

        // The camera settles its exposure for a few seconds after opening.
        if (nowMs - startedAt < warmupMs) {
            learn(scene, grid, 0.5)
            return null
        }
        if (fraction >= lightFraction) {
            for (i in grid.indices) scene[i] = grid[i].toDouble()
            streak = 0
            return null
        }
        streak = if (fraction >= minFraction) streak + 1 else 0
        learn(scene, grid, learnRate)
        if (streak >= confirmFrames && nowMs - lastEventAt >= cooldownMs) {
            lastEventAt = nowMs
            streak = 0
            return fraction
        }
        return null
    }

    private fun learn(scene: DoubleArray, grid: IntArray, rate: Double) {
        for (i in grid.indices) scene[i] += rate * (grid[i] - scene[i])
    }
}
