package dev.kevintherover.robot.drive

import dev.kevintherover.robot.protocol.AutoCommand
import dev.kevintherover.robot.protocol.DriveCommand
import dev.kevintherover.robot.protocol.OperatorCommand
import dev.kevintherover.robot.protocol.StopCommand

/**
 * The control channel is unordered and never retransmits, so a drive sent before a
 * stop can arrive after it and start the wheels again for up to the 500 ms watchdog.
 * Mission control numbers each drive and stop with a rising n. This lets through only
 * a drive newer than every drive and stop already seen. A stop always passes.
 *
 * One gate per control channel: a new call, or another window taking over, counts
 * from its own start. Commands without n (an older web app) pass, as before.
 */
class DriveGate {
    private var newest = Long.MIN_VALUE

    fun admit(command: OperatorCommand): Boolean {
        when (command) {
            is StopCommand -> {
                val n = command.n ?: return true
                if (n > newest) newest = n
                return true
            }
            is DriveCommand -> {
                val n = command.n ?: return true
                if (n <= newest) return false
                newest = n
                return true
            }
            is AutoCommand -> {
                // Like a drive: a late start must not undo a stop. A pause only ever helps.
                val late = command.n <= newest
                if (!late) newest = command.n
                return !late || command.action == "pause"
            }
            else -> return true
        }
    }
}
