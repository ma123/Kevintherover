package dev.kevintherover.robot.telemetry

import kotlin.math.abs

/** A fix older than this is history, not where Kevin is. */
const val FIX_MAX_AGE_MS = 10_000L

/** A bump stays in telemetry this long, so a once-a-second sample does not miss it. */
const val BUMP_HOLD_MS = 1_500L

/**
 * Tilt away from upright, after the phone's axes are remapped for a phone standing
 * in portrait with the back camera facing forward. Past this, Kevin has fallen over.
 */
const val FALLEN_DEGREES = 60.0

/** Only a recent GPS fix counts as a fix. Network positions and stale fixes do not. */
fun isFreshFix(isGps: Boolean, ageMs: Long): Boolean = isGps && ageMs in 0..FIX_MAX_AGE_MS

/**
 * Whether a new position replaces the one held. A network position (Wi-Fi or cell, tens
 * to hundreds of metres) never replaces a fresh GPS fix: it comes every 5 s, and it used
 * to overwrite GPS until the next GPS second, so the panel flickered "No fix" and about
 * one trip sample in five lost its position.
 */
fun takesNewFix(nextIsGps: Boolean, currentIsGps: Boolean, currentAgeMs: Long): Boolean =
    nextIsGps || !isFreshFix(currentIsGps, currentAgeMs)

/** Upright is pitch 0 and roll 0. Lying on the back or face is about ±90°, upside down about ±180°. */
fun fallenOver(pitchDegrees: Double, rollDegrees: Double): Boolean =
    abs(pitchDegrees) > FALLEN_DEGREES || abs(rollDegrees) > FALLEN_DEGREES

fun recentBump(nowMs: Long, lastBumpAtMs: Long): Boolean =
    lastBumpAtMs > 0 && nowMs - lastBumpAtMs in 0 until BUMP_HOLD_MS

/** 0–360°, from the -180..180 azimuth that getOrientation returns. */
fun compassDegrees(azimuthDegrees: Double): Double {
    val normal = azimuthDegrees % 360.0
    return if (normal < 0) normal + 360.0 else normal
}
