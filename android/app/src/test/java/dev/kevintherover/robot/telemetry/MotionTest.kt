package dev.kevintherover.robot.telemetry

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MotionTest {
    @Test
    fun onlyRecentGpsCountsAsAFix() {
        assertTrue(isFreshFix(isGps = true, ageMs = 900))
        assertTrue(isFreshFix(isGps = true, ageMs = FIX_MAX_AGE_MS))
        assertFalse(isFreshFix(isGps = true, ageMs = FIX_MAX_AGE_MS + 1))
        assertFalse(isFreshFix(isGps = true, ageMs = 3 * 60 * 60 * 1000L))
        assertFalse(isFreshFix(isGps = false, ageMs = 500))
        assertFalse(isFreshFix(isGps = true, ageMs = -5))
    }

    @Test
    fun aNetworkPositionDoesNotReplaceAFreshGpsFix() {
        assertFalse(takesNewFix(nextIsGps = false, currentIsGps = true, currentAgeMs = 800))
        // GPS lost for longer than a fix lasts: the network position is better than nothing.
        assertTrue(takesNewFix(nextIsGps = false, currentIsGps = true, currentAgeMs = FIX_MAX_AGE_MS + 1))
        assertTrue(takesNewFix(nextIsGps = false, currentIsGps = false, currentAgeMs = 800))
        assertTrue(takesNewFix(nextIsGps = true, currentIsGps = true, currentAgeMs = 800))
        assertTrue(takesNewFix(nextIsGps = true, currentIsGps = false, currentAgeMs = 800))
    }

    @Test
    fun uprightPhoneIsNotFallen() {
        assertFalse(fallenOver(pitchDegrees = 5.0, rollDegrees = -8.0))
        assertFalse(fallenOver(pitchDegrees = -40.0, rollDegrees = 30.0))
    }

    @Test
    fun lyingDownOrUpsideDownIsFallen() {
        assertTrue(fallenOver(pitchDegrees = 88.0, rollDegrees = 0.0))
        assertTrue(fallenOver(pitchDegrees = -85.0, rollDegrees = 3.0))
        assertTrue(fallenOver(pitchDegrees = 0.0, rollDegrees = 175.0))
        assertTrue(fallenOver(pitchDegrees = 10.0, rollDegrees = -70.0))
    }

    @Test
    fun aBumpIsHeldLongEnoughForTelemetry() {
        assertFalse(recentBump(nowMs = 10_000, lastBumpAtMs = 0))
        assertTrue(recentBump(nowMs = 10_000, lastBumpAtMs = 9_200))
        assertFalse(recentBump(nowMs = 10_000, lastBumpAtMs = 10_000 - BUMP_HOLD_MS))
    }

    @Test
    fun headingIsZeroTo360() {
        assertEquals(0.0, compassDegrees(0.0), 1e-9)
        assertEquals(270.0, compassDegrees(-90.0), 1e-9)
        assertEquals(179.5, compassDegrees(179.5), 1e-9)
        assertEquals(10.0, compassDegrees(370.0), 1e-9)
    }
}
