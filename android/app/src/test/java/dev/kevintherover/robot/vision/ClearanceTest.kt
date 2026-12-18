package dev.kevintherover.robot.vision

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.tan

class ClearanceTest {
    private val rig = CameraRig(height = 0.2, longFov = 65.0)
    private val cols = 48
    private val rows = 64

    /** What the camera would see with [ground] at each spot: metres ahead, metres to the right. */
    private fun scene(pitch: Double, ground: (Double, Double) -> Ground): GroundMap {
        val long = tan(Math.toRadians(32.5))
        val short = long * 9 / 16
        return GroundMap(cols, rows, Array(cols * rows) { index ->
            val below = kotlin.math.atan(((index / cols + 0.5) / rows * 2 - 1) * long)
            val angle = Math.toRadians(pitch) + below
            if (angle <= 0) {
                // Above the horizon: sky, trees, houses. No distance, so it must not count.
                Ground.Obstacle
            } else {
                val ahead = rig.height / tan(angle)
                ground(ahead, ahead * ((index % cols + 0.5) / cols * 2 - 1) * short)
            }
        })
    }

    private fun measure(pitch: Double, ground: (Double, Double) -> Ground) =
        Clearance.measure(scene(pitch, ground), portrait = true, pitch = pitch, rig = rig, atMs = 5)

    @Test
    fun anOpenPathIsFree() {
        for (pitch in listOf(-5.0, 0.0, 10.0)) {
            assertEquals(View(8.0, 8.0, 8.0, 5), measure(pitch) { _, _ -> Ground.Free })
        }
        assertEquals(8.0, measure(0.0) { _, _ -> Ground.Rough }.center, 0.0)
    }

    @Test
    fun measuresAWallAtAnyTilt() {
        for (pitch in listOf(-4.0, 0.0, 8.0, 15.0)) for (wall in listOf(0.7, 1.0, 2.0, 3.0)) {
            val seen = measure(pitch) { ahead, _ -> if (ahead >= wall) Ground.Obstacle else Ground.Free }.center
            assertTrue("pitch $pitch wall $wall seen $seen", seen >= wall && seen < wall * 1.35)
        }
    }

    @Test
    fun knowsTheSide() {
        val left = measure(0.0) { ahead, side -> if (ahead > 2 && side < -0.3) Ground.Living else Ground.Free }
        assertTrue("$left", left.left < 3 && left.center == 8.0 && left.right == 8.0)
        val right = measure(0.0) { ahead, side -> if (ahead > 2 && side > 0.3) Ground.Water else Ground.Free }
        assertTrue("$right", right.right < 3 && right.center == 8.0 && right.left == 8.0)
    }

    @Test
    fun oneWrongCellDoesNotStopHim() {
        val map = scene(0.0) { _, _ -> Ground.Free }
        map.cells[50 * cols + cols / 2] = Ground.Obstacle
        assertEquals(8.0, Clearance.measure(map, true, 0.0, rig, 0).center, 0.0)
    }

    @Test
    fun notSureMeansBlocked() {
        assertTrue(measure(0.0) { ahead, _ -> if (ahead > 1) Ground.Unknown else Ground.Free }.center < 1.5)
    }

    @Test
    fun theLensAngleComesFromItsData() {
        assertEquals(65.5, lensFov(5.6, 4.35)!!, 0.5)
        assertEquals(null, lensFov(0.0, 4.0))
        assertEquals(null, lensFov(5.0, 0.0))
    }

    @Test
    fun turnsThePictureUprightAndIntoColours() {
        // 4 x 2 as the sensor took it: bright on the left half, dark on the right.
        val y = java.nio.ByteBuffer.wrap(ByteArray(8) { if (it % 4 < 2) 235.toByte() else 16 })
        val grey = java.nio.ByteBuffer.wrap(ByteArray(2) { 128.toByte() })
        fun at(rotation: Int, w: Int, h: Int) =
            toPicture(Plane(y, 4), Plane(grey, 2), Plane(grey, 2), 4, 2, rotation, w, h).rgb.map { it.toInt() and 0xff }
        val bright = listOf(255, 255, 255)
        val dark = listOf(0, 0, 0)
        assertEquals(bright + dark, at(0, 2, 1))
        assertEquals(dark + bright, at(180, 2, 1))
        // Turned clockwise, the left side comes to the top.
        assertEquals(bright + dark, at(90, 1, 2))
        assertEquals(dark + bright, at(270, 1, 2))
        val red = toPicture(
            Plane(java.nio.ByteBuffer.wrap(byteArrayOf(82, 82, 82, 82)), 2),
            Plane(java.nio.ByteBuffer.wrap(byteArrayOf(90)), 1),
            Plane(java.nio.ByteBuffer.wrap(byteArrayOf(240.toByte())), 1),
            2, 2, 0, 1, 1,
        ).rgb.map { it.toInt() and 0xff }
        assertTrue("$red", red[0] > 250 && red[1] < 5 && red[2] < 5)
    }
}
