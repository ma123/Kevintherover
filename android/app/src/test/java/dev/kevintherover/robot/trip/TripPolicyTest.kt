package dev.kevintherover.robot.trip

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class TripPolicyTest {
    @Test
    fun startsAtTheFirstLiveCall() {
        val policy = TripPolicy()
        assertEquals(TripStep.Wait, policy.tick(0, linkLive = false))
        assertEquals(TripStep.Start, policy.tick(1_000, linkLive = true))
        assertEquals(TripStep.Record, policy.tick(2_000, linkLive = true))
    }

    @Test
    fun aDroppedLinkIsTheSameTrip() {
        val policy = TripPolicy()
        policy.tick(0, linkLive = true)
        assertEquals(TripStep.Record, policy.tick(1_000, linkLive = false))
        assertEquals(TripStep.Record, policy.tick(TRIP_IDLE_MS - 1, linkLive = false))
        assertEquals(TripStep.Record, policy.tick(TRIP_IDLE_MS, linkLive = true))
    }

    @Test
    fun endsAfterTenMinutesWithoutALink() {
        val policy = TripPolicy()
        policy.tick(0, linkLive = true)
        policy.tick(5_000, linkLive = true)
        assertEquals(TripStep.End(5_000, "idle"), policy.tick(5_000 + TRIP_IDLE_MS, linkLive = false))
        assertFalse(policy.recording)
    }

    @Test
    fun byeEndsAfterTheGraceUnlessTheOperatorReturns() {
        val policy = TripPolicy()
        policy.tick(0, linkLive = true)
        policy.bye(10_000)
        assertEquals(TripStep.Record, policy.tick(11_000, linkLive = false))
        assertEquals(TripStep.End(10_000, "bye"), policy.tick(10_000 + BYE_GRACE_MS, linkLive = false))

        // A page reload: bye, then a new call within the minute.
        val reload = TripPolicy()
        reload.tick(0, linkLive = true)
        reload.bye(10_000)
        reload.tick(12_000, linkLive = true)
        assertEquals(TripStep.Record, reload.tick(10_000 + BYE_GRACE_MS, linkLive = false))
    }

    @Test
    fun standbyEndsNowOrAtAnEarlierBye() {
        val policy = TripPolicy()
        policy.tick(0, linkLive = true)
        assertEquals(TripStep.End(3_000, "standby"), policy.stop(3_000, "standby"))
        assertEquals(TripStep.Wait, policy.stop(4_000, "standby"))

        val after = TripPolicy()
        after.tick(0, linkLive = true)
        after.bye(2_000)
        assertEquals(TripStep.End(2_000, "bye"), after.stop(9_000, "standby"))
    }
}
