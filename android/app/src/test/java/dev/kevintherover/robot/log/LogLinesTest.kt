package dev.kevintherover.robot.log

import dev.kevintherover.robot.log.DriveLogPacer.Step
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LogLinesTest {
    private val jwt = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJl"

    @Test
    fun takesOutTokensAndKeys() {
        val text = "URL: https://x.supabase.co Headers: [Authorization=[Bearer $jwt], apikey=[sb_publishable_abc123], Accept=[*/*]]"
        val clean = redact(text)
        assertFalse(clean, "eyJ" in clean)
        assertFalse(clean, "abc123" in clean)
        assertTrue(clean, "https://x.supabase.co" in clean && "Accept=[*/*]" in clean)
        assertEquals("{\"pair_code\":\"<hidden>\",\"x\":1}", redact("{\"pair_code\":\"K7M2XP\",\"x\":1}"))
        assertFalse("4f2a" in redact("p_device_key=4f2a"))
        assertFalse("hunter" in redact("a=ice-pwd:hunter2"))
        assertFalse("opaque" in redact("Authorization: Bearer opaque-1.2"))
    }

    @Test
    fun leavesOrdinaryLinesAlone() {
        for (line in listOf("ble ok AA:BB:CC:DD:EE:FF", "stop from the operator", "status: battery 81%, 31.5 C")) {
            assertEquals(line, redact(line))
        }
    }

    @Test
    fun aTokenAtTheCutIsStillTakenOut() {
        val line = eventLine(0, "e", "Kevin", "x".repeat(1_980) + " " + jwt, null)
        assertFalse("eyJ" in line.text)
    }

    @Test
    fun stackTracesAreRedactedToo() {
        val line = eventLine(0, "e", "Kevin", "failed", IllegalStateException("Bearer $jwt"))
        assertTrue("IllegalStateException" in line.error!!)
        assertFalse("eyJ" in line.error!!)
    }

    private fun event(ts: Long, text: String) = EventLine(ts, "e", "Kevin", text)

    @Test
    fun aRepeatingErrorIsCountedNotWritten() {
        val filter = RepeatFilter(windowMs = 1_000)
        assertEquals(1, filter.pass(event(0, "camera")).size)
        assertTrue(filter.pass(event(100, "camera")).isEmpty())
        assertTrue(filter.pass(event(200, "camera")).isEmpty())
        val next = filter.pass(event(300, "bump"))
        assertEquals(listOf("camera (repeated 2 more times)", "bump"), next.map { it.text })
        // Still failing after the window: one more line, so the log shows it goes on.
        assertEquals(1, filter.pass(event(1_300, "bump")).size)
    }

    @Test
    fun aClockSetBackDoesNotSilenceTheLog() {
        val filter = RepeatFilter(windowMs = 1_000)
        filter.pass(event(50_000, "camera"))
        assertEquals(1, filter.pass(event(10_000, "camera")).size)
    }

    @Test
    fun tenLinesASecondWhileDrivingOneWhileWatching() {
        val pacer = DriveLogPacer()
        fun writes(from: Long, to: Long, moving: Boolean) =
            (from until to step 50).count { pacer.next(it, linkLive = true, moving = moving) == Step.Write }
        assertEquals(3, writes(0, 3_000, moving = false))
        assertEquals(50, writes(3_000, 8_000, moving = true))
        // The seconds after a stop matter as much as the drive.
        assertTrue(writes(8_000, 12_000, moving = false) >= 39)
        assertTrue(writes(13_000, 23_000, moving = false) in 9..11)
    }

    @Test
    fun aDriveEndsOnceWhenTheOperatorStaysAway() {
        val pacer = DriveLogPacer()
        assertEquals(Step.Skip, pacer.next(0, linkLive = false, moving = false))
        assertEquals(Step.Write, pacer.next(100, linkLive = true, moving = false))
        assertEquals(Step.Skip, pacer.next(30_000, linkLive = false, moving = false))
        assertEquals(Step.End, pacer.next(60_200, linkLive = false, moving = false))
        assertEquals(Step.Skip, pacer.next(60_250, linkLive = false, moving = false))
        assertEquals(Step.Write, pacer.next(60_300, linkLive = true, moving = false))
    }

    @Test
    fun missingReadingsAreLeftOut() {
        val line = DriveLine(ts = 1, by = "operator", link = true, l = 60, r = 55, heading = rounded(91.2345, 1))
        val json = LogJson.encodeToString(DriveLine.serializer(), line)
        assertEquals("{\"ts\":1,\"by\":\"operator\",\"link\":true,\"l\":60,\"r\":55,\"heading\":91.2}", json)
        assertNull(rounded(Double.NaN, 1))
    }
}
