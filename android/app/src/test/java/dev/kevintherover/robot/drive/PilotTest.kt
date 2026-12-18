package dev.kevintherover.robot.drive

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.abs

class PilotTest {
    private val pilot = Pilot()
    private var now = 10_000L
    private var sense = PilotSense(nowMs = now, linkLive = true, boardReady = true, yaw = 90.0)

    /** Ticks for [ms]; mission control keeps talking unless [quiet]. */
    private fun run(ms: Long, quiet: Boolean = false, change: (PilotSense) -> PilotSense = { it }): Wheels {
        var wheels = Wheels(0, 0, "nobody")
        val end = now + ms
        while (now < end) {
            now += 50
            if (!quiet) pilot.heard(now)
            wheels = pilot.tick(change(sense.copy(nowMs = now)))
        }
        return wheels
    }

    private fun started(seconds: Int = 10): Pilot {
        pilot.start("a", 40, seconds, sense.copy(nowMs = now))
        run(3_000)
        assertEquals(PilotMode.Auto, pilot.status.mode)
        return pilot
    }

    @Test
    fun warnsBeforeItMovesThenDrivesStraightAndEnds() {
        pilot.start("a", 40, 5, sense)
        assertFalse("moved during the countdown", run(1_900).moving)
        assertEquals(Wheels(40, 40, "auto"), run(500))
        run(4_000)
        assertEquals(PilotMode.Auto, pilot.status.mode)
        assertFalse(run(1_000).moving)
        assertEquals(PilotStatus(PilotMode.Manual, PilotReason.Done, "a", false, 0), pilot.status)
    }

    @Test
    fun anyTouchOfTheControlsTakesOverAndItStaysManual() {
        started()
        pilot.drive(-20, -20, now)
        assertEquals(Wheels(-20, -20, "operator"), pilot.tick(sense.copy(nowMs = now)))
        pilot.release()
        assertFalse(run(5_000).moving)
        assertEquals(PilotMode.Manual, pilot.status.mode)
        assertEquals(PilotReason.TakenOver, pilot.status.reason)
        assertTrue(pilot.status.canResume)
    }

    @Test
    fun aZeroDriveOrAReleaseDoesNotEndAuto() {
        started()
        pilot.drive(0, 0, now)
        pilot.release()
        assertTrue(run(500).moving)
    }

    @Test
    fun stopEndsTheTaskForGood() {
        started()
        pilot.stop()
        assertFalse(run(100).moving)
        assertFalse(pilot.status.canResume)
        pilot.resume("b", sense.copy(nowMs = now))
        assertEquals(PilotMode.Manual, pilot.status.mode)
        assertFalse(run(5_000).moving)
    }

    @Test
    fun stopAlsoEndsAPausedTask() {
        started()
        pilot.pause("p")
        pilot.stop()
        assertEquals(PilotMode.Manual, pilot.status.mode)
        assertFalse(pilot.status.canResume)
    }

    @Test
    fun continueDrivesOnlyTheTimeThatWasLeft() {
        started(seconds = 5)
        pilot.pause("p")
        assertEquals(PilotReason.Asked, pilot.status.reason)
        assertFalse(run(10_000).moving)
        assertEquals(4, pilot.status.secondsLeft)
        // Turned by hand meanwhile: straight ahead is now somewhere else.
        sense = sense.copy(yaw = 200.0)
        pilot.resume("r", sense.copy(nowMs = now))
        assertFalse("no second countdown", run(1_900).moving)
        assertEquals(Wheels(40, 40, "auto"), run(3_000))
        run(2_000)
        assertEquals(PilotReason.Done, pilot.status.reason)
    }

    private fun pausesFor(reason: PilotReason, within: Long, change: (PilotSense) -> PilotSense) {
        started(seconds = 30)
        val wheels = run(within, change = change)
        assertFalse("$reason", wheels.moving)
        assertEquals(PilotMode.Paused, pilot.status.mode)
        assertEquals(reason, pilot.status.reason)
        assertFalse("came back by itself", run(5_000).moving)
    }

    @Test fun pausesWithoutTheCall() = pausesFor(PilotReason.Link, 50) { it.copy(linkLive = false) }
    @Test fun pausesWithoutTheBoard() = pausesFor(PilotReason.Board, 50) { it.copy(boardReady = false) }
    @Test fun pausesWithoutAHeading() = pausesFor(PilotReason.Sensor, 50) { it.copy(yaw = null) }
    @Test fun pausesWhenFallen() = pausesFor(PilotReason.Tilt, 50) { it.copy(fallen = true) }
    @Test fun pausesOnALeanThatStays() = pausesFor(PilotReason.Tilt, 400) { it.copy(pitch = -30.0) }
    @Test fun pausesOnABump() = pausesFor(PilotReason.Bump, 50) { it.copy(bumpAtMs = it.nowMs) }
    @Test fun pausesWhenItCannotHoldTheHeading() = pausesFor(PilotReason.OffCourse, 1_700) { it.copy(yaw = 150.0) }
    @Test fun pausesOnALowBattery() = pausesFor(PilotReason.Battery, 50) { it.copy(batteryLow = true) }

    @Test
    fun pausesWhenMissionControlGoesQuiet() {
        started()
        assertTrue(run(1_900, quiet = true).moving)
        assertFalse(run(200, quiet = true).moving)
        assertEquals(PilotReason.Link, pilot.status.reason)
    }

    @Test
    fun aStoneIsNotALean() {
        started()
        run(200) { it.copy(roll = 40.0) }
        assertTrue(run(200).moving)
    }

    @Test
    fun anOldBumpDoesNotCount() {
        sense = sense.copy(bumpAtMs = now - 100)
        started()
        assertTrue(run(500).moving)
    }

    @Test
    fun refusesWithAReason() {
        pilot.start("a", 40, 5, sense.copy(boardReady = false))
        assertEquals(PilotStatus(PilotMode.Manual, PilotReason.Board, "a", false, 0), pilot.status)
        pilot.drive(30, 30, now)
        pilot.start("b", 40, 5, sense.copy(nowMs = now + 100))
        assertEquals(PilotReason.Driving, pilot.status.reason)
    }

    @Test
    fun aRepeatedRequestIsAnsweredOnce() {
        started(seconds = 5)
        run(1_000)
        val before = pilot.status
        pilot.start("a", 40, 5, sense.copy(nowMs = now))
        assertEquals(before, pilot.status)
        pilot.stop()
        // The repeat that comes after the stop must not start him again.
        pilot.start("a", 40, 5, sense.copy(nowMs = now))
        assertFalse(run(4_000).moving)
    }

    @Test
    fun speedAndTimeHaveLimits() {
        pilot.start("a", 500, 9_999, sense)
        assertEquals(Pilot.MAX_SPEED, run(2_500).left)
        run(Pilot.MAX_SECONDS * 1000L)
        assertEquals(PilotReason.Done, pilot.status.reason)
    }

    @Test
    fun theOperatorsWatchdogStillWorks() {
        pilot.drive(50, 50, now)
        assertTrue(run(450).moving)
        assertFalse(run(150).moving)
    }

    @Test
    fun turnsTheShortWay() {
        assertEquals(20.0, turnTo(350.0, 10.0), 1e-9)
        assertEquals(-20.0, turnTo(10.0, 350.0), 1e-9)
        assertEquals(2.0, turnTo(-179.0, 183.0), 1e-9)
    }

    /**
     * A rough Kevin: the wheels answer 0.2 s late, one side pulls, and on the ground he
     * turns between a third and all of what the wheels alone would give.
     */
    private fun worstErrorAtTheEnd(slip: Double, pull: Int, speed: Int): Double {
        val hold = HeadingHold(350.0)
        var yaw = 350.0
        val late = ArrayDeque(List(4) { speed to speed })
        var worst = 0.0
        var wheels = speed to speed
        for (step in 0 until 400) {
            if (step % 2 == 0) wheels = hold.wheels((yaw + 360) % 360, speed, 100)
            late.addLast(wheels)
            val (l, r) = late.removeFirst()
            val degreesPerSecond = (l + pull - r) / 100.0 * 1.4 / 0.22 * 57.3 * slip
            yaw += degreesPerSecond * 0.05
            if (step == 100) yaw += 15 // A stone pushes him aside.
            if (step > 260) worst = maxOf(worst, abs(turnTo((yaw + 360) % 360, 350.0)))
        }
        return worst
    }

    @Test
    fun holdsTheHeadingOnAnyGround() {
        for (slip in listOf(0.3, 0.5, 0.75, 1.0)) for (pull in listOf(-12, 0, 12)) for (speed in listOf(25, 40, 60)) {
            val error = worstErrorAtTheEnd(slip, pull, speed)
            assertTrue("slip $slip pull $pull speed $speed: $error", error < 4.0)
        }
    }
}
