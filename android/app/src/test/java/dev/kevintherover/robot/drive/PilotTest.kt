package dev.kevintherover.robot.drive

import dev.kevintherover.robot.vision.EyeUse
import dev.kevintherover.robot.vision.View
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
    fun aRefusalIsReportedOncePerRequest() {
        // Fallen over, as on 19 December: the phone lay flat in its holder.
        val flat = sense.copy(fallen = true)
        assertEquals(PilotReason.Tilt, pilot.start("a", 40, 5, flat))
        // Mission control repeats the same request every 250 ms: one log line, not twelve.
        assertEquals(null, pilot.start("a", 40, 5, flat))
        assertEquals(PilotReason.Gps, pilot.startRoute("b", 40, listOf(GeoPoint(48.0, 17.0)), sense))
        assertEquals(null, pilot.start("c", 40, 5, sense))
        assertEquals(PilotMode.Auto, pilot.status.mode)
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

    private fun seeing(center: Double, use: EyeUse = EyeUse.Brake, lookMs: Long = 200) = { it: PilotSense ->
        it.copy(view = View(8.0, center, 8.0, it.nowMs - 100), eyes = use, lookMs = lookMs)
    }

    private fun startedSeeing(): Pilot {
        sense = seeing(8.0)(sense)
        pilot.start("a", 60, 30, sense)
        run(3_000, change = seeing(8.0))
        assertEquals(PilotMode.Auto, pilot.status.mode)
        return pilot
    }

    @Test
    fun watchingChangesNothing() {
        started()
        assertEquals(Wheels(40, 40, "auto"), run(500, change = seeing(0.1, EyeUse.Watch)))
        assertEquals(null, pilot.status.phase)
    }

    @Test
    fun slowsDownThenStopsThenGoesOn() {
        startedSeeing()
        assertEquals(60, run(200, change = seeing(5.0)).left)
        assertEquals(Pilot.NEAR_SPEED, run(200, change = seeing(2.0)).left)
        assertFalse(run(200, change = seeing(0.7)).moving)
        assertEquals("blocked", pilot.status.phase)
        assertFalse("twitches on the edge", run(1_000, change = seeing(0.95)).moving)
        val left = pilot.status.secondsLeft
        run(5_000, change = seeing(0.5))
        assertEquals("standing costs no time", left, pilot.status.secondsLeft)
        assertTrue(run(300, change = seeing(3.0)).moving)
        assertEquals(null, pilot.status.phase)
    }

    @Test
    fun aWallDoesNotGoAway() {
        startedSeeing()
        run(21_000, change = seeing(0.5))
        assertEquals(PilotMode.Paused to PilotReason.Blocked, pilot.status.let { it.mode to it.reason })
        assertTrue(pilot.status.canResume)
    }

    @Test
    fun anOldViewStopsHim() {
        startedSeeing()
        val old = View(8.0, 8.0, 8.0, now)
        val stale = { it: PilotSense -> it.copy(view = old, eyes = EyeUse.Brake, lookMs = 200) }
        assertTrue(run(900, change = stale).moving)
        assertFalse(run(300, change = stale).moving)
        assertEquals("blind", pilot.status.phase)
        run(11_000, change = stale)
        assertEquals(PilotReason.Blind, pilot.status.reason)
    }

    @Test
    fun theSlowerHeSeesTheSlowerHeDrives() {
        startedSeeing()
        assertEquals(35, run(200, change = seeing(8.0, lookMs = 400)).left)
        assertFalse(run(200, change = seeing(8.0, lookMs = 900)).moving)
    }

    @Test
    fun doesNotStartToBrakeByEyesThatSeeNothing() {
        pilot.start("a", 40, 5, sense.copy(eyes = EyeUse.Brake, lookMs = 200))
        assertEquals(PilotReason.Blind, pilot.status.reason)
    }

    /** Views a quarter of a second apart and late, wheels late, and a wall straight ahead. */
    @Test
    fun standsBeforeAWall() {
        for (speed in listOf(25, 40, 60)) for (wall in listOf(2.0, 4.0, 6.0)) {
            val pilot = Pilot()
            var at = 0L
            var driven = 0.0
            var view = View(8.0, minOf(8.0, wall), 8.0, 0)
            val late = ArrayDeque(List(5) { 0 })
            fun sense() = PilotSense(at, true, true, 0.0, view = view, eyes = EyeUse.Brake, lookMs = 250)
            pilot.start("a", speed, 30, sense())
            while (at < 28_000) {
                at += 50
                pilot.heard(at)
                // What the camera saw 200 ms ago arrives now.
                if (at % 250 == 0L) view = View(8.0, minOf(8.0, wall - driven), 8.0, at - 200)
                late.addLast(pilot.tick(sense()).left)
                driven += late.removeFirst() / 100.0 * 1.4 * 0.05
            }
            assertTrue("speed $speed wall $wall: ${wall - driven} m left", wall - driven in 0.3..1.2)
        }
    }
}
