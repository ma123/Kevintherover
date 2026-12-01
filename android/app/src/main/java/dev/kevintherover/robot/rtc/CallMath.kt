package dev.kevintherover.robot.rtc

data class CaptureProfile(
    val width: Int,
    val height: Int,
    val frameRate: Int,
    val maxBitrate: Int,
)

val THUMB_PROFILE = CaptureProfile(320, 240, 10, 150_000)
val FULL_PROFILE = CaptureProfile(1280, 720, 30, 1_500_000)
val FULL_FALLBACK = CaptureProfile(640, 480, 24, 1_500_000)

/** The second, small picture while both cameras run: enough for a glance, cheap on LTE. */
val PIP_PROFILE = CaptureProfile(320, 240, 15, 250_000)

fun captureProfile(level: String): CaptureProfile = if (level == "full") FULL_PROFILE else THUMB_PROFILE

data class StatRecord(
    val type: String? = null,
    val kind: String? = null,
    val bytesSent: Double? = null,
    val framesPerSecond: Double? = null,
    val frameWidth: Double? = null,
    val frameHeight: Double? = null,
    val roundTripTime: Double? = null,
    val fractionLost: Double? = null,
    val audioLevel: Double? = null,
)

data class OutboundVideo(
    val bitrateKbps: Int,
    val fps: Int,
    val width: Int,
    val height: Int,
    val lossPct: Double,
    val rttMs: Int,
)

data class VideoRead(val stats: OutboundVideo, val bytes: Double)

fun readOutboundVideo(
    report: Iterable<StatRecord>,
    previousBytes: Double,
    previousMs: Long,
    nowMs: Long,
): VideoRead {
    // With both cameras on there are two video streams: the bitrate is their sum (what
    // the link carries), the size and frame rate are the main, larger picture's.
    var outbound: StatRecord? = null
    var remote: StatRecord? = null
    var sent = 0.0
    var sawOutbound = false
    for (stat in report) {
        if (stat.kind != "video") continue
        if (stat.type == "outbound-rtp") {
            sawOutbound = true
            sent += stat.bytesSent ?: 0.0
            if (outbound == null || (stat.frameWidth ?: 0.0) > (outbound.frameWidth ?: 0.0)) outbound = stat
        }
        if (stat.type == "remote-inbound-rtp") {
            if (remote == null || (stat.roundTripTime ?: 0.0) > (remote.roundTripTime ?: 0.0)) remote = stat
        }
    }
    val bytes = if (sawOutbound) sent else previousBytes
    val dt = (nowMs - previousMs).coerceAtLeast(0) / 1000.0
    val bitrate = if (dt > 0) ((bytes - previousBytes) * 8.0 / 1000.0 / dt).coerceAtLeast(0.0) else 0.0
    return VideoRead(
        stats = OutboundVideo(
            bitrateKbps = kotlin.math.round(bitrate).toInt(),
            fps = kotlin.math.round(outbound?.framesPerSecond ?: 0.0).toInt(),
            width = (outbound?.frameWidth ?: 0.0).toInt(),
            height = (outbound?.frameHeight ?: 0.0).toInt(),
            lossPct = kotlin.math.round((remote?.fractionLost ?: 0.0) * 1000.0) / 10.0,
            rttMs = kotlin.math.round((remote?.roundTripTime ?: 0.0) * 1000.0).toInt(),
        ),
        bytes = bytes,
    )
}

fun inboundAudioLevel(report: Iterable<StatRecord>): Double {
    var level = 0.0
    for (stat in report) {
        if (stat.type == "inbound-rtp" && stat.kind == "audio") {
            level = stat.audioLevel ?: 0.0
        }
    }
    return level
}

class CandidateBuffer<T> {
    private var ready = false
    private val pending = mutableListOf<T>()

    fun push(item: T): T? {
        if (!ready) {
            pending += item
            return null
        }
        return item
    }

    fun flush(): List<T> {
        ready = true
        val queued = pending.toList()
        pending.clear()
        return queued
    }

    fun reset() {
        ready = false
        pending.clear()
    }
}
