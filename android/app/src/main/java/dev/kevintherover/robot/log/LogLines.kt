package dev.kevintherover.robot.log

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlin.math.round

/** One line of an events file. */
@Serializable
data class EventLine(
    /** Wall clock, epoch milliseconds. */
    val ts: Long,
    /** "i", "w", or "e". */
    val level: String,
    val tag: String,
    val text: String,
    /** Stack trace, shortened. */
    val error: String? = null,
)

/** One line of a drive file: who drove, what the wheels were told, and how Kevin stood. */
@Serializable
data class DriveLine(
    val ts: Long,
    /** Who turns the wheels right now: "operator", "auto", or "nobody". */
    val by: String,
    val link: Boolean,
    /** The wheels asked for, -100..100. */
    val l: Int,
    val r: Int,
    /** The last line Bluetooth took for the board, and how long ago. */
    val sent: String? = null,
    val sentAgoMs: Long? = null,
    val ble: String? = null,
    val motorMv: Int? = null,
    val heading: Double? = null,
    /** The heading Auto steers by and the one it holds. Not from north: see PhoneSensors.steering. */
    val yaw: Double? = null,
    val yawWant: Double? = null,
    /** Add to yaw for degrees from north, once GPS has shown it. */
    val north: Double? = null,
    /** The route point he drives to, from 1, and the metres left. */
    val point: Int? = null,
    val left: Int? = null,
    val phase: String? = null,
    val pitch: Double? = null,
    val roll: Double? = null,
    val bump: Boolean? = null,
    /** Free metres the camera sees left, ahead, and right, and how old that is. */
    val freeL: Double? = null,
    val free: Double? = null,
    val freeR: Double? = null,
    val freeAgeMs: Long? = null,
    val lat: Double? = null,
    val lon: Double? = null,
    val acc: Double? = null,
    val speed: Double? = null,
    val bearing: Double? = null,
    /** False: the position is old or only from the network. */
    val fix: Boolean? = null,
    val rttMs: Int? = null,
)

val LogJson = Json {
    explicitNulls = false
    ignoreUnknownKeys = true
}

/** Fewer digits, smaller files: 1 for degrees, 7 for a position (about 1 cm). */
fun rounded(value: Double, digits: Int): Double? {
    if (!value.isFinite()) return null
    var scale = 1.0
    repeat(digits) { scale *= 10 }
    return round(value * scale) / scale
}

private const val MAX_TEXT = 2_000
private const val MAX_ERROR = 6_000

private val REDACTIONS = listOf(
    // Sign-in tokens (JWT), wherever they stand.
    Regex("eyJ[A-Za-z0-9_-]{6,}(\\.[A-Za-z0-9_-]+){1,2}") to "<token>",
    Regex("(?i)bearer\\s+[^\\s,\\]\"']+") to "Bearer <token>",
    Regex("sb_(publishable|secret)_[A-Za-z0-9_-]+") to "<key>",
    // name=value and "name":"value". Supabase errors can list the request headers.
    Regex(
        "(?i)(apikey|api_key|access_token|refresh_token|authorization|password|credential|secret|" +
            "ice-pwd|ice-ufrag|pair_?code|device_?(?:key|secret))" +
            "(\"?\\s*[:=]\\s*\\[?\"?)(?!Bearer <)[^\\s\",\\]&}]+",
    ) to "$1$2<hidden>",
)

/** Takes out sign-in tokens, keys, and codes. Logs get shared, so none may be in them. */
fun redact(text: String): String =
    REDACTIONS.fold(text) { current, (pattern, replacement) -> pattern.replace(current, replacement) }

fun eventLine(ts: Long, level: String, tag: String, text: String, error: Throwable?): EventLine = EventLine(
    ts = ts,
    level = level,
    tag = tag,
    // Redact before cutting, so a token cut in half is not missed.
    text = redact(text).take(MAX_TEXT),
    error = error?.let { redact(it.stackTraceToString()).take(MAX_ERROR) },
)

/**
 * An error that repeats (a broken camera fails on every frame) is written once per
 * [windowMs] with a count, or it would push everything else out of the files.
 */
class RepeatFilter(private val windowMs: Long = 10_000) {
    private var last: EventLine? = null
    private var skipped = 0

    /** The lines to write now: none for a repeat. */
    fun pass(line: EventLine): List<EventLine> {
        val before = last
        val same = before != null && before.level == line.level && before.tag == line.tag && before.text == line.text
        if (same && line.ts - before!!.ts in 0 until windowMs) {
            skipped += 1
            return emptyList()
        }
        val count = skipped
        skipped = 0
        last = line
        if (count == 0 || before == null) return listOf(line)
        return listOf(before.copy(ts = line.ts, text = "${before.text} (repeated $count more times)", error = null), line)
    }
}

/**
 * How often the drive file gets a line: 10 a second while the wheels turn and for a few
 * seconds after, once a second while an operator only watches, nothing otherwise. Pure,
 * so it is tested without a phone.
 */
class DriveLogPacer {
    enum class Step { Skip, Write, End }

    private var open = false
    private var lastWrite = 0L
    private var lastMoved: Long? = null
    private var lastLive = 0L

    fun next(nowMs: Long, linkLive: Boolean, moving: Boolean): Step {
        if (moving) lastMoved = nowMs
        val recent = lastMoved?.let { nowMs - it < AFTER_DRIVE_MS } == true
        if (linkLive || recent) {
            lastLive = nowMs
        } else {
            if (!open || nowMs - lastLive < END_AFTER_MS) return Step.Skip
            open = false
            return Step.End
        }
        val every = if (recent) DRIVING_MS else WATCHING_MS
        if (open && nowMs - lastWrite < every) return Step.Skip
        open = true
        lastWrite = nowMs
        return Step.Write
    }

    private companion object {
        const val DRIVING_MS = 100L
        const val WATCHING_MS = 1_000L
        const val AFTER_DRIVE_MS = 5_000L
        /** A shorter gap in the link stays in the same file. */
        const val END_AFTER_MS = 60_000L
    }
}
