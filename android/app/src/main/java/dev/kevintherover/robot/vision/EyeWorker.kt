package dev.kevintherover.robot.vision

import dev.kevintherover.robot.log.Log
import java.util.concurrent.Executor
import java.util.concurrent.atomic.AtomicBoolean
import kotlin.math.max

/**
 * Runs the model beside the call. One picture at a time, always the newest: while the model
 * is busy, pictures are let go, never queued, or he would brake for what was there a second
 * ago. It rests at least as long as it works, so a slow phone keeps power for the call, and
 * longer when the phone is warm.
 */
class EyeWorker(
    private val eye: Eye,
    private val executor: Executor,
    private val clock: () -> Long,
    private val pitch: () -> Double?,
) {
    val name: String get() = eye.name
    val width: Int get() = eye.width
    val height: Int get() = eye.height

    @Volatile var rig = CameraRig()
    @Volatile var thermal: String = "none"

    /** The last thing seen. Look at its time before believing it. */
    @Volatile var view: View? = null
        private set

    /** How long one look takes, smoothed. 0 before the first. */
    @Volatile var costMs = 0.0
        private set

    private val busy = AtomicBoolean(false)
    @Volatile private var lastAt = Long.MIN_VALUE / 2
    @Volatile private var failures = 0
    @Volatile private var closed = false

    /** Between two looks. */
    val intervalMs: Long
        get() {
            val rest = max(FASTEST_MS.toDouble(), costMs * 2)
            return (if (thermal == "none" || thermal == "light") rest else rest * 2).toLong()
        }

    /** Whether a picture taken now is wanted; checked before converting it. */
    fun wants(nowMs: Long): Boolean =
        !closed && failures < MAX_FAILURES && !busy.get() && nowMs - lastAt >= intervalMs

    /** On the camera's thread. [picture] is called at once, before the camera takes its frame back. */
    fun look(takenAt: Long, portrait: Boolean, picture: () -> EyePicture) {
        if (!busy.compareAndSet(false, true)) return
        lastAt = takenAt
        val ready = try {
            picture()
        } catch (error: Exception) {
            busy.set(false)
            fail(error)
            return
        }
        // As he stood when the picture was taken, not when the model is done with it.
        val tilt = pitch()
        executor.execute {
            try {
                if (closed) return@execute
                val from = clock()
                val map = eye.look(ready)
                val took = (clock() - from).toDouble()
                costMs = if (costMs == 0.0) took else costMs + (took - costMs) * 0.2
                failures = 0
                if (map != null && tilt != null) view = Clearance.measure(map, portrait, tilt, rig, takenAt)
            } catch (error: Exception) {
                fail(error)
            } finally {
                busy.set(false)
            }
        }
    }

    /** The other camera, or no camera: what was seen no longer counts. */
    fun blind() {
        view = null
    }

    fun close() {
        closed = true
        view = null
        executor.execute { eye.close() }
    }

    private fun fail(error: Exception) {
        failures += 1
        view = null
        Log.e("Kevin", if (failures >= MAX_FAILURES) "eye ${eye.name} gave up" else "eye ${eye.name}", error)
    }

    private companion object {
        /** Five looks a second are enough for walking speed. */
        const val FASTEST_MS = 200L
        const val MAX_FAILURES = 5
    }
}
