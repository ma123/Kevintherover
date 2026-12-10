package dev.kevintherover.robot.watch

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TamperTest {
    private val cells = GRID_COLS * GRID_ROWS
    /** A normal room: bright, with structure. */
    private val room = IntArray(cells) { 60 + (it * 37) % 120 }
    /** A hand over the lens: dark and even. */
    private val covered = IntArray(cells) { 12 + it % 3 }
    /** Dark but with structure: a lamp in a dim room. */
    private val dimRoom = IntArray(cells) { if (it % 7 == 0) 200 else 10 }

    private fun feedFor(detector: CoverDetector, grid: IntArray, fromMs: Long, toMs: Long): Int {
        var reports = 0
        var t = fromMs
        while (t <= toMs) {
            if (detector.feed(grid, t)) reports++
            t += 500
        }
        return reports
    }

    @Test
    fun aCoveredLensIsReportedOnceAfterAWhile() {
        val detector = CoverDetector()
        assertEquals(0, feedFor(detector, room, 0, 10_000))
        assertEquals(0, feedFor(detector, covered, 10_500, 18_000))
        assertTrue(detector.feed(covered, 18_500))
        // Still covered: no second report.
        assertEquals(0, feedFor(detector, covered, 19_000, 60_000))
    }

    @Test
    fun aDimRoomWithALampIsNotCovered() {
        assertEquals(0, feedFor(CoverDetector(), dimRoom, 0, 60_000))
    }

    @Test
    fun aShortCoverIsNotReported() {
        val detector = CoverDetector()
        assertEquals(0, feedFor(detector, covered, 0, 5_000))
        assertEquals(0, feedFor(detector, room, 5_500, 6_000))
        assertEquals(0, feedFor(detector, covered, 6_500, 12_000))
    }

    @Test
    fun itRearmsOnlyAfterThePictureIsBackForAWhile() {
        val detector = CoverDetector()
        assertEquals(1, feedFor(detector, covered, 0, 10_000))
        // Uncovered briefly, covered again: the same event.
        assertEquals(0, feedFor(detector, room, 10_500, 15_000))
        assertEquals(0, feedFor(detector, covered, 15_500, 30_000))
        // Back to normal for longer than 10 s, then covered again: a new event.
        assertEquals(0, feedFor(detector, room, 30_500, 45_000))
        assertEquals(1, feedFor(detector, covered, 45_500, 60_000))
    }

    @Test
    fun spreadOfAFlatGridIsZero() {
        val (mean, spread) = meanAndSpread(IntArray(10) { 40 })
        assertEquals(40.0, mean, 1e-9)
        assertEquals(0.0, spread, 1e-9)
    }

    @Test
    fun anglesWrapAround() {
        assertEquals(-20.0, angleDiff(170.0, -170.0), 1e-9)
        assertEquals(20.0, angleDiff(-170.0, 170.0), 1e-9)
        assertEquals(5.0, angleDiff(10.0, 5.0), 1e-9)
    }

    @Test
    fun placingThePhoneIsNotAMove() {
        val watch = TiltWatch()
        // Someone sets the phone up during the first minute: it learns, never reports.
        var t = 0L
        while (t < 60_000) {
            assertFalse(watch.feed(if (t < 30_000) 80.0 else 5.0, 0.0, t))
            t += 1_000
        }
        // Then it stays put.
        while (t < 120_000) {
            assertFalse(watch.feed(5.0, 1.0, t))
            t += 1_000
        }
    }

    @Test
    fun aTurnedPhoneIsReportedOnceAndTheNewPlaceIsKept() {
        val watch = TiltWatch()
        var t = 0L
        while (t <= 60_000) {
            watch.feed(5.0, 0.0, t)
            t += 1_000
        }
        // A bump for a second is not a move.
        assertFalse(watch.feed(40.0, 0.0, 61_000))
        assertFalse(watch.feed(5.0, 0.0, 62_000))
        // Turned and left: reported after 3 s.
        assertFalse(watch.feed(40.0, 0.0, 63_000))
        assertFalse(watch.feed(40.0, 0.0, 65_000))
        assertTrue(watch.feed(40.0, 0.0, 66_000))
        // It stays there: no more reports.
        t = 67_000
        while (t < 200_000) {
            assertFalse(watch.feed(40.0, 0.0, t))
            t += 1_000
        }
    }

    @Test
    fun rollAcrossTheSeamIsASmallChange() {
        val watch = TiltWatch()
        var t = 0L
        while (t <= 60_000) {
            watch.feed(0.0, 178.0, t)
            t += 1_000
        }
        t = 61_000
        while (t < 80_000) {
            assertFalse(watch.feed(0.0, -178.0, t))
            t += 1_000
        }
    }
}
