package dev.kevintherover.robot.drive

import dev.kevintherover.robot.protocol.DRIVE_WATCHDOG_MS

/** ASCII lines for the motor board. Each line is at most 20 bytes and ends in a newline. */

const val STOP_LINE = "S\n"

fun driveLine(left: Int, right: Int): String {
    val line = "D ${left.coerceIn(-100, 100)} ${right.coerceIn(-100, 100)}\n"
    return if (line.toByteArray(Charsets.US_ASCII).size <= 20) line else STOP_LINE
}

fun boardLine(linkLive: Boolean, lastDriveAtMs: Long, nowMs: Long, left: Int, right: Int): String {
    if (!linkLive || nowMs - lastDriveAtMs > DRIVE_WATCHDOG_MS) return STOP_LINE
    return driveLine(left, right)
}

/** A drive line is repeated this often, well inside the board's 400 ms watchdog. */
const val BOARD_REPEAT_MS = 150L

/** For this long after a change, the line repeats at [BOARD_REPEAT_MS] even when it is a stop. */
const val BOARD_SETTLE_MS = 1_000L

/** Standing still, a stop is repeated only this often. The board is already stopped. */
const val BOARD_IDLE_REPEAT_MS = 1_000L

/**
 * Decides which board lines actually go over Bluetooth. The safety loop asks every 50 ms;
 * a new line goes at once, the same line again only every 150 ms (a stop that has held
 * for a second: once a second). Without it the phone wrote 20 lines a second to the board,
 * even parked with nobody driving.
 */
class BoardPacer {
    private var last: String? = null
    private var sentAt = 0L
    private var changedAt = 0L

    /** The line to write now, or null to skip this tick. */
    fun next(line: String, nowMs: Long): String? {
        val changed = line != last
        if (changed) {
            changedAt = nowMs
        } else {
            val settled = line == STOP_LINE && nowMs - changedAt >= BOARD_SETTLE_MS
            val every = if (settled) BOARD_IDLE_REPEAT_MS else BOARD_REPEAT_MS
            if (nowMs - sentAt < every) return null
        }
        last = line
        sentAt = nowMs
        return line
    }

    /** After a reconnect the board knows nothing: the next line goes at once. */
    fun reset() {
        last = null
    }
}

fun parseMotorMillivolts(line: String): Int? {
    val parts = line.trim().split(Regex("\\s+"))
    if (parts.size != 2 || parts[0] != "B") return null
    return parts[1].toIntOrNull()?.takeIf { it >= 0 }
}

fun nextBackoffMs(attempt: Int): Long {
    val steps = longArrayOf(1_000, 2_000, 4_000, 8_000, 15_000)
    return steps[attempt.coerceIn(0, steps.lastIndex)]
}
