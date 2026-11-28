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
}
