package dev.kevintherover.robot.watch

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Test
import java.nio.ByteBuffer

class ClipFramesTest {
    @Test
    fun i420SizeRoundsChromaUp() {
        assertEquals(640 * 480 * 3 / 2, i420Size(640, 480))
        // 3 x 3 luma, 2 x 2 for each chroma plane.
        assertEquals(9 + 4 + 4, i420Size(3, 3))
    }

    @Test
    fun packDropsRowPadding() {
        // 3 x 2 plane with a stride of 5: two bytes of padding per row.
        val src = ByteBuffer.wrap(byteArrayOf(1, 2, 3, 0, 0, 4, 5, 6, 0, 0))
        val dst = ByteArray(8)
        packPlane(src, 5, 3, 2, dst, 2)
        assertArrayEquals(byteArrayOf(0, 0, 1, 2, 3, 4, 5, 6), dst)
        // The source buffer's position is left alone.
        assertEquals(0, src.position())
    }

    @Test
    fun writeIntoAPaddedPlane() {
        val dst = ByteBuffer.allocate(8)
        writePlane(byteArrayOf(1, 2, 3, 4, 5, 6), 0, 3, 2, dst, 4, 1)
        assertArrayEquals(byteArrayOf(1, 2, 3, 0, 4, 5, 6, 0), dst.array())
        assertEquals(0, dst.position())
    }

    @Test
    fun interleavedChromaKeepsTheOtherPlane() {
        // NV12: U and V share memory, U on even bytes, V on odd. V is already there (9s).
        val memory = ByteArray(8) { 9 }
        val u = ByteBuffer.wrap(memory)
        writePlane(byteArrayOf(1, 2, 3, 4), 0, 2, 2, u, 4, 2)
        assertArrayEquals(byteArrayOf(1, 9, 2, 9, 3, 9, 4, 9), memory)
    }

    @Test
    fun aFrameGrowsButKeepsItsMemoryWhenSmaller() {
        val frame = ClipFrame(0)
        frame.resize(4, 2)
        val first = frame.data
        assertEquals(i420Size(4, 2), first.size)
        assertEquals(8, frame.uOffset)
        assertEquals(10, frame.vOffset)
        frame.resize(2, 2)
        assertEquals(first, frame.data)
        assertEquals(5, frame.vOffset)
    }

    @Test
    fun aCallPictureIsScaledToAtMost640() {
        assertEquals(640 to 360, watchSize(1280, 720))
        // Portrait, as a phone may hand it over.
        assertEquals(360 to 640, watchSize(720, 1280))
        assertEquals(640 to 480, watchSize(1920, 1440))
    }

    @Test
    fun aSmallPictureKeepsItsSizeButEvenSides() {
        assertEquals(640 to 480, watchSize(640, 480))
        assertEquals(320 to 240, watchSize(320, 240))
        assertEquals(320 to 240, watchSize(321, 241))
    }

    @Test
    fun oddScaledSidesRoundDownToEven() {
        // 1000 x 562 -> 640 x 359.68 -> 640 x 358 (even).
        assertEquals(640 to 358, watchSize(1000, 562))
    }
}
