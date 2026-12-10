package dev.kevintherover.robot.runtime

/** What the phone shows about itself in camera mode. Plain data, so it is testable. */
data class CameraInputs(
    /** Someone is watching the live picture right now. */
    val live: Boolean = false,
    /** The low-resolution watch camera is open and looking for motion. */
    val watching: Boolean = false,
    val online: Boolean = false,
    /** A call is being set up (the operator is connecting). */
    val calling: Boolean = false,
)

enum class Tone { Good, Live, Warn }

data class CameraHeadline(val title: String, val detail: String, val tone: Tone)

fun cameraHeadline(inputs: CameraInputs): CameraHeadline = when {
    inputs.live -> CameraHeadline("Live", "Someone is watching through this camera.", Tone.Live)
    !inputs.online -> CameraHeadline("Offline", "No internet. Motion is kept and sent when it is back.", Tone.Warn)
    inputs.calling -> CameraHeadline("Connecting", "Mission control is opening the live picture.", Tone.Good)
    inputs.watching -> CameraHeadline("Camera is on", "Watching for motion.", Tone.Good)
    else -> CameraHeadline("Starting the camera", "Motion detection begins in a moment.", Tone.Warn)
}

/** Motion events in the last 24 h before [nowMs]; older ones are dropped from [times]. */
fun motionInLastDay(times: ArrayDeque<Long>, nowMs: Long): Int {
    while (times.isNotEmpty() && nowMs - times.first() >= DAY_MS) times.removeFirst()
    return times.count { it <= nowMs }
}

/** "Charging · 100%", or a warning when a camera meant to run all day is on battery. */
fun powerLabel(battery: Int?, charging: Boolean): Pair<String, Boolean> = when {
    battery == null -> "Battery unknown" to false
    charging -> "Charging · $battery%" to true
    else -> "On battery · $battery%, plug me in" to false
}

private const val DAY_MS = 24L * 60 * 60 * 1_000
