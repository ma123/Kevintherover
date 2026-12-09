package dev.kevintherover.robot.trip

import org.junit.Assert.assertEquals
import org.junit.Test

class TripFateTest {
    @Test
    fun aTripGoesOnlyToTheRobotThatRecordedIt() {
        assertEquals(TripFate.Upload, tripFate("robot-a", "robot-a"))
        // Removed from the old account and paired again: a new robot, maybe a new owner.
        assertEquals(TripFate.Drop, tripFate("robot-a", "robot-b"))
        // Not paired yet, or not registered since start-up: keep it for later.
        assertEquals(TripFate.Wait, tripFate("robot-a", null))
    }
}
