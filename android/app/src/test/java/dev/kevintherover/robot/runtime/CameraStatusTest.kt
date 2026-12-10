package dev.kevintherover.robot.runtime

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CameraStatusTest {
    private val watching = CameraInputs(watching = true, online = true)

    @Test
    fun liveComesFirst() {
        assertEquals(Tone.Live, cameraHeadline(watching.copy(live = true, online = false)).tone)
        assertEquals("Live", cameraHeadline(watching.copy(live = true)).title)
    }

    @Test
    fun offlineIsAWarning() {
        val headline = cameraHeadline(watching.copy(online = false))
        assertEquals("Offline", headline.title)
        assertEquals(Tone.Warn, headline.tone)
    }

    @Test
    fun watchingIsTheQuietState() {
        assertEquals("Camera is on", cameraHeadline(watching).title)
        assertEquals("Connecting", cameraHeadline(watching.copy(calling = true)).title)
        assertEquals(Tone.Warn, cameraHeadline(CameraInputs(online = true)).tone)
    }

    @Test
    fun motionCountsOnlyTheLastDay() {
        val hour = 60L * 60 * 1_000
        val now = 100 * hour
        val times = ArrayDeque(listOf(now - 30 * hour, now - 24 * hour, now - 23 * hour, now - hour))
        assertEquals(2, motionInLastDay(times, now))
        // Old ones are forgotten, so the list stays small on a camera running for weeks.
        assertEquals(2, times.size)
    }

    @Test
    fun aCameraOnBatteryAsksToBePluggedIn() {
        assertEquals("Charging · 80%" to true, powerLabel(80, charging = true))
        val (label, ok) = powerLabel(40, charging = false)
        assertTrue("plug" in label)
        assertFalse(ok)
        assertFalse(powerLabel(null, charging = false).second)
    }
}
