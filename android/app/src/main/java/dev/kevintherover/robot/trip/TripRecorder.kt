package dev.kevintherover.robot.trip

import dev.kevintherover.robot.log.Log
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.channels.BufferOverflow
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.launch
import java.util.UUID

/** After a bye, the trip waits this long for the operator to come back (a page reload). */
const val BYE_GRACE_MS = 60_000L

/** With no live call this long, the trip ends. The same 10 minutes as the automatic standby. */
const val TRIP_IDLE_MS = 10 * 60_000L

/** The disk sees the buffered lines about this often. */
const val FLUSH_EVERY_MS = 5_000L

sealed interface TripStep {
    data object Wait : TripStep
    data object Start : TripStep
    data object Record : TripStep
    data class End(val at: Long, val by: String) : TripStep
}

/**
 * When a trip starts and ends. Pure, so it is tested without a phone.
 * A trip starts at the first live operator call. It ends 60 s after a bye unless the
 * operator comes back, or after 10 minutes with no live call. A link that drops and
 * comes back is the same trip; the drop shows up in the samples.
 */
class TripPolicy {
    var recording = false
        private set
    private var lastLiveAt = 0L
    private var byeAt: Long? = null

    fun bye(now: Long) {
        if (recording) byeAt = now
    }

    /** Standby, off, or the mission closing: the trip ends now, whatever the link says. */
    fun stop(now: Long, by: String): TripStep {
        if (!recording) return TripStep.Wait
        recording = false
        // An operator who said bye and then the phone went to standby: the trip ended at the bye.
        val bye = byeAt
        byeAt = null
        return if (bye != null) TripStep.End(bye, "bye") else TripStep.End(now, by)
    }

    /** Called once a second while the robot is awake. */
    fun tick(now: Long, linkLive: Boolean): TripStep {
        if (!recording) {
            if (!linkLive) return TripStep.Wait
            recording = true
            lastLiveAt = now
            byeAt = null
            return TripStep.Start
        }
        if (linkLive) {
            lastLiveAt = now
            byeAt = null
            return TripStep.Record
        }
        val bye = byeAt
        if (bye != null && now - bye >= BYE_GRACE_MS) {
            recording = false
            byeAt = null
            return TripStep.End(bye, "bye")
        }
        if (now - lastLiveAt >= TRIP_IDLE_MS) {
            recording = false
            return TripStep.End(lastLiveAt, "idle")
        }
        return TripStep.Record
    }
}

/**
 * Writes trips to disk on its own IO coroutine. Callers only drop events into a channel
 * that never blocks: when the disk is slow the oldest events go, driving never waits.
 */
class TripRecorder(
    private val store: TripStore,
    private val onFinished: () -> Unit,
) {
    private sealed interface Event {
        data class Start(val meta: TripMeta) : Event
        data class Sample(val sample: TripSample) : Event
        data class End(val at: Long, val by: String) : Event
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val events = Channel<Event>(capacity = 256, onBufferOverflow = BufferOverflow.DROP_OLDEST)
    private val policy = TripPolicy()
    private val policyLock = Any()

    init {
        scope.launch {
            recoverUnfinished()
            writeLoop()
        }
    }

    /** Call once a second from the telemetry loop with this second's sample. */
    fun tick(robotId: String, sample: TripSample) {
        val step = synchronized(policyLock) { policy.tick(sample.ts, sample.link) }
        when (step) {
            TripStep.Start -> {
                events.trySend(Event.Start(TripMeta(UUID.randomUUID().toString(), robotId, sample.ts)))
                events.trySend(Event.Sample(sample))
            }
            TripStep.Record -> events.trySend(Event.Sample(sample))
            is TripStep.End -> events.trySend(Event.End(step.at, step.by))
            TripStep.Wait -> Unit
        }
    }

    fun bye(now: Long) = synchronized(policyLock) { policy.bye(now) }

    fun stop(now: Long, by: String) {
        val step = synchronized(policyLock) { policy.stop(now, by) }
        if (step is TripStep.End) events.trySend(Event.End(step.at, step.by))
    }

    private suspend fun writeLoop() {
        var meta: TripMeta? = null
        var writer: TripWriter? = null
        var lastFlush = 0L
        for (event in events) {
            try {
                when (event) {
                    is Event.Start -> {
                        writer?.close()
                        meta?.let { finish(it.copy(endedAt = it.startedAt, endedBy = "restart")) }
                        meta = event.meta
                        store.writeMeta(event.meta, finished = false)
                        writer = TripWriter(store.samplesFile(event.meta.id))
                        lastFlush = event.meta.startedAt
                        Log.i(TAG, "trip ${event.meta.id} started")
                    }
                    is Event.Sample -> {
                        val out = writer ?: continue
                        out.append(event.sample)
                        if (event.sample.ts - lastFlush >= FLUSH_EVERY_MS) {
                            out.flush()
                            lastFlush = event.sample.ts
                        }
                    }
                    is Event.End -> {
                        writer?.close()
                        writer = null
                        meta?.let { finish(it.copy(endedAt = event.at, endedBy = event.by)) }
                        meta = null
                    }
                }
            } catch (error: Exception) {
                // A full disk or a removed file must not take the robot down. The trip
                // may be short; driving goes on.
                Log.e(TAG, "trip log write failed", error)
            }
        }
    }

    private fun finish(meta: TripMeta) {
        store.finish(meta)
        Log.i(TAG, "trip ${meta.id} ended by ${meta.endedBy}")
        onFinished()
    }

    /** A trip still in active/ means the app died while recording. End it at its last sample. */
    private fun recoverUnfinished() {
        for (meta in store.unfinished()) {
            try {
                val last = readTripSamples(store.samplesFile(meta.id)).lastOrNull()?.ts ?: meta.startedAt
                finish(meta.copy(endedAt = last, endedBy = "restart"))
            } catch (error: Exception) {
                Log.e(TAG, "trip recovery failed", error)
            }
        }
    }

    private companion object {
        const val TAG = "Kevin"
    }
}
