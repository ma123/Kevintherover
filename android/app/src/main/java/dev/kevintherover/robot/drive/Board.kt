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

fun parseMotorMillivolts(line: String): Int? {
    val parts = line.trim().split(Regex("\\s+"))
    if (parts.size != 2 || parts[0] != "B") return null
    return parts[1].toIntOrNull()?.takeIf { it >= 0 }
}

fun nextBackoffMs(attempt: Int): Long {
    val steps = longArrayOf(1_000, 2_000, 4_000, 8_000, 15_000)
    return steps[attempt.coerceIn(0, steps.lastIndex)]
}
