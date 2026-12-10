package dev.kevintherover.robot.watch

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class MotionDetectorTest {
    private val cells = GRID_COLS * GRID_ROWS

    private fun scene(value: Int = 100) = IntArray(cells) { value }

    /** The scene with a bright block of [blockCells] cells, like a person walking in. */
    private fun withBlock(blockCells: Int, base: Int = 100) = IntArray(cells) { if (it < blockCells) 220 else base }

    private fun settled(detector: MotionDetector): Long {
        var t = 0L
        while (t <= 4_000L) {
            assertNull(detector.feed(scene(), t))
            t += 500
        }
        return t
    }

    @Test
    fun aStillSceneIsQuiet() {
        val detector = MotionDetector()
        var t = settled(detector)
        repeat(100) {
            // Sensor noise: a few levels up and down.
            assertNull(detector.feed(IntArray(cells) { 100 + (it % 5) - 2 }, t))
            t += 500
        }
    }

    @Test
    fun somethingMovingInIsOneEventNotMany() {
        val detector = MotionDetector()
        var t = settled(detector)
        val person = withBlock(cells / 10)
        assertNull(detector.feed(person, t)) // one frame could be a glitch
        t += 500
        val score = detector.feed(person, t)
        assertNotNull(score)
        assertEquals(0.1, score!!, 0.01)
        // Still moving, inside the cooldown: no second event.
        repeat(20) {
            t += 500
            assertNull(detector.feed(if (it % 2 == 0) withBlock(cells / 8) else person, t))
        }
    }

    @Test
    fun aLightSwitchIsNotMotion() {
        val detector = MotionDetector()
        var t = settled(detector)
        repeat(10) {
            assertNull(detector.feed(scene(200), t))
            t += 500
        }
    }

    @Test
    fun theCameraSettlingIsIgnored() {
        val detector = MotionDetector()
        assertNull(detector.feed(scene(40), 0))
        assertNull(detector.feed(withBlock(cells / 5, 70), 500))
        assertNull(detector.feed(withBlock(cells / 5, 100), 1_000))
    }

    @Test
    fun theGridAveragesTheLumaPlane() {
        // A 64 x 48 plane with a stride of 70: left half dark, right half bright.
        val width = 64
        val height = 48
        val stride = 70
        val plane = ByteArray(stride * height) { index ->
            val x = index % stride
            (if (x < width / 2) 10 else 250).toByte()
        }
        val grid = lumaGrid(width, height, stride, { plane[it].toInt() })
        assertEquals(10, grid[0])
        assertEquals(250, grid[GRID_COLS - 1])
        assertEquals(250, grid[GRID_COLS * GRID_ROWS - 1])
    }
}
