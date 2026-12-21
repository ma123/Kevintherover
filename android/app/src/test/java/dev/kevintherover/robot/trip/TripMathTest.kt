package dev.kevintherover.robot.trip

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class TripMathTest {
    /**
     * A little over one metre of latitude in degrees (1.0017 m), so a 3-unit step is
     * safely above the 3 m minimum and not lost to rounding.
     */
    private val metre = 1.0 / 111_000.0

    private fun at(
        second: Int,
        northM: Double,
        accuracy: Double? = 5.0,
        link: Boolean = true,
        motorMv: Int? = null,
        drove: Boolean? = null,
    ) =
        TripSample(
            ts = 1_000_000L + second * 1_000L,
            lat = 48.0 + northM * metre,
            lon = 17.0,
            gpsAccuracyM = accuracy,
            link = link,
            motorMv = motorMv,
            drove = drove,
        )

    @Test
    fun haversineMatchesAKnownDistance() {
        // One degree of latitude is about 111.2 km.
        assertEquals(111_195.0, metersBetween(48.0, 17.0, 49.0, 17.0), 50.0)
        assertEquals(0.0, metersBetween(48.0, 17.0, 48.0, 17.0), 1e-9)
    }

    @Test
    fun straightDriveAddsUp() {
        // 1 m a second, counted in 3 m steps: 0, 3, ... 99.
        val samples = (0..99).map { at(it, it * 1.0) }
        assertEquals(99.0, tripDistanceM(samples), 0.5)
    }

    @Test
    fun inaccuratePointsAreSkipped() {
        val samples = listOf(at(0, 0.0), at(10, 10.0), at(20, 500.0, accuracy = 40.0), at(30, 30.0))
        assertEquals(30.0, tripDistanceM(samples), 0.5)
    }

    @Test
    fun jumpsFasterThanTenMetresASecondAreSkipped() {
        // 200 m in 1 s is a bad fix; the next good point is measured from before the jump.
        val samples = listOf(at(0, 0.0), at(10, 10.0), at(11, 210.0), at(20, 20.0))
        assertEquals(20.0, tripDistanceM(samples), 0.5)
    }

    @Test
    fun standingStillDoesNotCreepUp() {
        // GPS wandering 1-2 m around one spot for ten minutes.
        val samples = (0..600).map { at(it, if (it % 2 == 0) 0.0 else 1.5) }
        assertEquals(0.0, tripDistanceM(samples), 0.01)
    }

    @Test
    fun parkedDriftOfSeveralMetresDoesNotCount() {
        // The trip of 19 December: GPS about 14 m off, wandering 5 m back and forth while he stood.
        val samples = (0..300).map { at(it, if ((it / 20) % 2 == 0) 0.0 else 6.0, accuracy = 14.0, drove = false) }
        assertEquals(0.0, tripDistanceM(samples), 0.01)
    }

    @Test
    fun theSameDriftCountsInAnOlderTrip() {
        // Without the field the old rule holds, so trips already on the phone keep their distance.
        val samples = (0..300).map { at(it, if ((it / 20) % 2 == 0) 0.0 else 6.0, accuracy = 14.0) }
        assertEquals(15 * 6.0, tripDistanceM(samples), 1.0)
    }

    @Test
    fun aDriveCountsAndTheDriftBeforeItDoesNot() {
        // 60 s parked with 5 m of drift, then 15 m north with the wheels turning.
        val parked = (0..60).map { at(it, if (it % 10 < 5) 5.0 else 0.0, drove = false) }
        val driving = (61..75).map { at(it, 5.0 + (it - 60).toDouble(), drove = true) }
        assertEquals(15.0, tripDistanceM(parked + driving), 0.1)
    }

    @Test
    fun aShortPushCountsOnceGpsCatchesUp() {
        // The wheels turn for one second; GPS shows the 4 m only two seconds later.
        val samples = listOf(
            at(0, 0.0, drove = false),
            at(1, 0.0, drove = true),
            at(2, 1.0, drove = false),
            at(3, 4.0, drove = false),
            at(4, 4.0, drove = false),
        )
        assertEquals(4.0, tripDistanceM(samples), 0.1)
    }

    @Test
    fun samplesWithoutAFixAreSkipped() {
        val samples = listOf(at(0, 0.0), TripSample(ts = 1_005_000L), at(10, 10.0))
        assertEquals(10.0, tripDistanceM(samples), 0.5)
    }

    @Test
    fun summaryCountsMovingTimeAndSpeeds() {
        // 60 s driving 1 m/s, then 60 s parked, then 30 s at 2 m/s.
        val driving = (0..60).map { at(it, it * 1.0, motorMv = 7400 - it) }
        val parked = (61..120).map { at(it, 60.0, motorMv = 7300) }
        val fast = (121..150).map { at(it, 60.0 + (it - 120) * 2.0, motorMv = 7100) }
        val samples = driving + parked + fast
        val summary = summarize(samples, startedAt = samples.first().ts, endedAt = samples.last().ts, endedByBye = false)
        assertEquals(120.0, summary.distanceM, 1.0)
        assertEquals(150, summary.durationS)
        // Parked points are under 3 m from the anchor and skipped, so the first fast
        // segment spans the stop (4 m in 62 s) and is not moving: 60 s + 28 s.
        assertEquals(88, summary.movingS)
        assertEquals(2.0, summary.maxSpeedMps, 0.05)
        assertEquals(116.0 / 88.0, summary.avgSpeedMps, 0.02)
        assertEquals(7100, summary.minMotorMv)
        assertEquals(0, summary.linkDrops)
    }

    @Test
    fun oneQuickStepIsNotTheTopSpeed() {
        // Parked, then one fix 3.75 m away only half a second later (7.5 m/s, under the
        // jump limit), then 1 m/s driving.
        val parked = TripSample(ts = 1_000_000L, lat = 48.0, lon = 17.0, gpsAccuracyM = 5.0)
        val hop = TripSample(ts = 1_000_500L, lat = 48.0 + 3.75 * metre, lon = 17.0, gpsAccuracyM = 5.0)
        val driving = (1..20).map { at(it, 3.75 + it * 1.0) }
        val summary = summarize(listOf(parked, hop) + driving, startedAt = 1_000_000L, endedAt = 1_020_000L, endedByBye = true)
        // Over 5 s the hop is diluted to about 1.6 m/s; the single segment would read 7.5.
        assertEquals(1.63, summary.maxSpeedMps, 0.01)
    }

    @Test
    fun aShortTripIsDividedByTheWholeWindow() {
        assertEquals(1.0, topSpeed(listOf(Segment(meters = 5.0, seconds = 1.0))), 0.0)
    }

    @Test
    fun emptyTripHasZeros() {
        val summary = summarize(emptyList(), startedAt = 0, endedAt = 5_000, endedByBye = true)
        assertEquals(0.0, summary.distanceM, 0.0)
        assertEquals(5, summary.durationS)
        assertEquals(0, summary.movingS)
        assertEquals(0.0, summary.avgSpeedMps, 0.0)
        assertNull(summary.minMotorMv)
    }

    @Test
    fun linkDropsCountLiveToLostChanges() {
        val pattern = listOf(true, true, false, false, true, false, true, true, false)
        val samples = pattern.mapIndexed { i, live -> at(i, 0.0, link = live) }
        // Three drops; with a bye at the end, the last one is the hangup.
        assertEquals(3, linkDrops(samples, endedByBye = false))
        assertEquals(2, linkDrops(samples, endedByBye = true))
        // A drop that recovered stays a drop even after a bye.
        val recovered = listOf(true, false, true).mapIndexed { i, live -> at(i, 0.0, link = live) }
        assertEquals(1, linkDrops(recovered, endedByBye = true))
    }
}
