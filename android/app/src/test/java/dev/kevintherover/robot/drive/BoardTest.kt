package dev.kevintherover.robot.drive

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class BoardTest {
    @Test
    fun driveLineFitsTheGattPacket() {
        val line = driveLine(60, -60)
        assertEquals("D 60 -60\n", line)
        assertTrue(line.toByteArray(Charsets.US_ASCII).size <= 20)
        assertEquals("D -100 100\n", driveLine(-140, 130))
    }

    @Test
    fun watchdogSendsStopWhenTheOperatorGoesQuiet() {
        assertEquals("D 40 40\n", boardLine(true, lastDriveAtMs = 1_000, nowMs = 1_400, left = 40, right = 40))
        assertEquals("S\n", boardLine(true, lastDriveAtMs = 1_000, nowMs = 1_501, left = 40, right = 40))
        assertEquals("S\n", boardLine(false, lastDriveAtMs = 1_000, nowMs = 1_010, left = 40, right = 40))
    }

    @Test
    fun parsesMotorBattery() {
        assertEquals(7600, parseMotorMillivolts("B 7600"))
        assertEquals(7600, parseMotorMillivolts("B 7600\n"))
        assertNull(parseMotorMillivolts("D 1 1"))
        assertNull(parseMotorMillivolts("B nope"))
    }

    @Test
    fun backoffCapsAtFifteenSeconds() {
        assertEquals(1_000, nextBackoffMs(0))
        assertEquals(2_000, nextBackoffMs(1))
        assertEquals(15_000, nextBackoffMs(8))
    }

    @Test
    fun pacerSendsChangesAtOnceAndRepeatsInsideTheWatchdog() {
        val pacer = BoardPacer()
        val drive = driveLine(50, 50)
        assertEquals(drive, pacer.next(drive, 0))
        assertNull(pacer.next(drive, 50))
        assertNull(pacer.next(drive, 100))
        assertEquals(drive, pacer.next(drive, 150))
        // A stop goes at once, then repeats quickly for a second in case one is lost.
        assertEquals(STOP_LINE, pacer.next(STOP_LINE, 200))
        assertNull(pacer.next(STOP_LINE, 300))
        assertEquals(STOP_LINE, pacer.next(STOP_LINE, 350))
        assertEquals(STOP_LINE, pacer.next(STOP_LINE, 1_100))
        // Settled: once a second.
        assertNull(pacer.next(STOP_LINE, 1_250))
        assertNull(pacer.next(STOP_LINE, 2_050))
        assertEquals(STOP_LINE, pacer.next(STOP_LINE, 2_100))
        // Driving again is not held back by the slow stop repeat.
        assertEquals(drive, pacer.next(drive, 2_150))
    }

    @Test
    fun pacerResendsAfterReset() {
        val pacer = BoardPacer()
        assertEquals(STOP_LINE, pacer.next(STOP_LINE, 0))
        pacer.reset()
        assertEquals(STOP_LINE, pacer.next(STOP_LINE, 50))
    }
}
