package dev.kevintherover.robot.watch

/**
 * Which camera frames go into a motion clip.
 *
 * While idle it keeps the last [prerollMs] of frames, because motion is noticed a moment
 * after it starts. [trigger] hands those over and starts a clip that ends [clipMs] after
 * its first kept frame; [offer] then hands every new frame over until the clip is long
 * enough. Frames it lets go of go back through [recycle], so their memory is reused.
 *
 * Not thread safe: one thread feeds it.
 */
class ClipWindow<T>(
    private val prerollMs: Long,
    private val clipMs: Long,
    private val recycle: (T) -> Unit,
) {
    private class Timed<T>(val frame: T, val atMs: Long)

    private val ring = ArrayDeque<Timed<T>>()
    private var endsAt = 0L

    var recording = false
        private set

    /** Frames held for the next clip; the caller's pool must have more than this many. */
    val held: Int get() = ring.size

    /**
     * Starts a clip at [atMs] unless one is running. The held frames go to [into], oldest
     * first; [into] owns them from then on (records, then recycles). False when a clip was
     * already running.
     */
    fun trigger(atMs: Long, into: (T, Long) -> Unit): Boolean {
        if (recording) return false
        dropOld(atMs)
        val first = ring.firstOrNull()?.atMs ?: atMs
        endsAt = first + clipMs
        recording = true
        while (ring.isNotEmpty()) {
            val next = ring.removeFirst()
            into(next.frame, next.atMs)
        }
        return true
    }

    /**
     * A new frame. While recording it is passed to [into], and the return value says the
     * clip is complete with it. While idle the frame is kept for the pre-roll; false.
     */
    fun offer(frame: T, atMs: Long, into: (T, Long) -> Unit): Boolean {
        if (!recording) {
            ring.addLast(Timed(frame, atMs))
            dropOld(atMs)
            return false
        }
        into(frame, atMs)
        if (atMs >= endsAt) {
            recording = false
            return true
        }
        return false
    }

    /** Ends a clip early (the camera closed); the held pre-roll is let go as well. */
    fun stop() {
        recording = false
        clear()
    }

    fun clear() {
        while (ring.isNotEmpty()) recycle(ring.removeFirst().frame)
    }

    private fun dropOld(nowMs: Long) {
        while (ring.isNotEmpty() && nowMs - ring.first().atMs > prerollMs) recycle(ring.removeFirst().frame)
    }
}
