package dev.kevintherover.robot.drive

import dev.kevintherover.robot.protocol.AutoCommand
import dev.kevintherover.robot.protocol.DriveCommand
import dev.kevintherover.robot.protocol.MicCommand
import dev.kevintherover.robot.protocol.StopCommand
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class DriveGateTest {
    @Test
    fun dropsADriveThatArrivesAfterANewerStop() {
        val gate = DriveGate()
        assertTrue(gate.admit(DriveCommand(60, 60, n = 1)))
        assertTrue(gate.admit(StopCommand(n = 3)))
        // Sent before the stop, delivered after it.
        assertFalse(gate.admit(DriveCommand(60, 60, n = 2)))
        assertTrue(gate.admit(DriveCommand(40, 40, n = 4)))
    }

    @Test
    fun dropsADriveOlderThanTheNewestDrive() {
        val gate = DriveGate()
        assertTrue(gate.admit(DriveCommand(0, 80, n = 5)))
        assertFalse(gate.admit(DriveCommand(80, 0, n = 4)))
        assertFalse(gate.admit(DriveCommand(80, 0, n = 5)))
    }

    @Test
    fun aStopAlwaysPasses() {
        val gate = DriveGate()
        assertTrue(gate.admit(DriveCommand(50, 50, n = 10)))
        assertTrue(gate.admit(StopCommand(n = 2)))
        assertTrue(gate.admit(StopCommand()))
        // A late stop does not lower the bar.
        assertFalse(gate.admit(DriveCommand(50, 50, n = 9)))
    }

    @Test
    fun commandsWithoutANumberPass() {
        val gate = DriveGate()
        assertTrue(gate.admit(StopCommand(n = 7)))
        assertTrue(gate.admit(DriveCommand(30, 30)))
        assertTrue(gate.admit(MicCommand(true)))
    }

    @Test
    fun eachGateCountsOnItsOwn() {
        val old = DriveGate()
        old.admit(DriveCommand(20, 20, n = 500))
        // Another window takes over and counts from 1 on its own channel.
        assertTrue(DriveGate().admit(DriveCommand(20, 20, n = 1)))
    }

    @Test
    fun aLateStartDoesNotUndoAStop() {
        val gate = DriveGate()
        assertTrue(gate.admit(StopCommand(n = 5)))
        assertFalse(gate.admit(AutoCommand("start", "a", 4)))
        assertFalse(gate.admit(AutoCommand("resume", "a", 5)))
        assertTrue(gate.admit(AutoCommand("pause", "a", 3)))
        assertTrue(gate.admit(AutoCommand("start", "a", 6)))
        assertFalse(gate.admit(DriveCommand(10, 10, n = 5)))
    }
}
