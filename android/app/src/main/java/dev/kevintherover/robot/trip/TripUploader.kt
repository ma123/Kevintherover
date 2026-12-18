package dev.kevintherover.robot.trip

import android.content.Context
import android.net.ConnectivityManager
import android.net.Network
import dev.kevintherover.robot.log.Log
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.postgrest.postgrest
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/**
 * Sends finished trips to Supabase. Runs when a trip ends, when a network comes up,
 * and after a backoff when an upload failed. A trip's files stay on the phone until
 * the server has the summary and every point. Nothing is sent while an operator's
 * call is live, so the upload never competes with the video.
 */
class TripUploader(
    context: Context,
    private val store: TripStore,
    private val client: () -> SupabaseClient?,
    private val callLive: () -> Boolean,
    /** The paired robot this phone is now, or null while it is not paired. */
    private val currentRobot: () -> String?,
) {
    private val app = context.applicationContext
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val wake = Channel<Unit>(Channel.CONFLATED)
    @Volatile private var attempt = 0

    private val network = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) = kick()
    }

    fun start() {
        runCatching { app.getSystemService(ConnectivityManager::class.java)?.registerDefaultNetworkCallback(network) }
            .onFailure { Log.e(TAG, "network callback", it) }
        scope.launch { loop() }
        kick()
    }

    fun kick() {
        attempt = 0
        wake.trySend(Unit)
    }

    private suspend fun loop() {
        while (true) {
            wake.receive()
            while (true) {
                val waiting = uploadable()
                if (waiting.isEmpty()) break
                if (callLive()) {
                    // Try again in a minute; a kick at the trip's end comes anyway.
                    withTimeoutOrNull(LIVE_RECHECK_MS) { wake.receive() }
                    continue
                }
                var ok = true
                for (trip in waiting) {
                    try {
                        upload(trip)
                    } catch (error: CancellationException) {
                        throw error
                    } catch (error: Exception) {
                        // One trip the server refuses must not hold back the ones after it.
                        Log.e(TAG, "trip ${trip.id} upload failed, attempt $attempt", error)
                        ok = false
                    }
                }
                if (ok) {
                    attempt = 0
                    continue
                }
                val wait = uploadBackoffMs(attempt)
                attempt += 1
                // A new network or a finished trip cuts the wait short.
                withTimeoutOrNull(wait) { wake.receive() }
            }
        }
    }

    /** Finished trips of the current robot. Trips of a robot this phone no longer is are dropped. */
    private fun uploadable(): List<TripMeta> {
        val current = currentRobot()
        return store.pending().filter { meta ->
            when (tripFate(meta.robotId, current)) {
                TripFate.Upload -> true
                TripFate.Wait -> false
                TripFate.Drop -> {
                    Log.i(TAG, "trip ${meta.id} was recorded by robot ${meta.robotId}, not $current: dropped")
                    store.delete(meta.id)
                    false
                }
            }
        }
    }

    private suspend fun upload(start: TripMeta) {
        val supabase = client() ?: error("no session yet")
        var meta = start
        val samples = tripWindow(readTripSamples(store.samplesFile(meta.id, finished = true)), meta)
        if (samples.isEmpty()) {
            // A call that went live and vanished in the same second: nothing to keep.
            store.delete(meta.id)
            return
        }
        val summary = summarize(
            samples,
            startedAt = meta.startedAt,
            endedAt = meta.endedAt ?: samples.last().ts,
            endedByBye = meta.endedBy == "bye",
        )
        if (!meta.summaryUploaded) {
            supabase.postgrest.rpc("record_trip", buildJsonObject { put("p_trip", tripJson(meta, summary)) })
            meta = meta.copy(summaryUploaded = true)
            store.writeMeta(meta, finished = true)
        }
        while (meta.pointsUploaded < samples.size) {
            val batch = samples.subList(meta.pointsUploaded, minOf(samples.size, meta.pointsUploaded + UPLOAD_BATCH))
            supabase.postgrest.rpc(
                "record_trip_points",
                buildJsonObject {
                    put("p_trip_id", meta.id)
                    put("p_points", JsonArray(batch.map(::pointJson)))
                },
            )
            meta = meta.copy(pointsUploaded = meta.pointsUploaded + batch.size)
            store.writeMeta(meta, finished = true)
        }
        store.delete(meta.id)
        Log.i(TAG, "trip ${meta.id} uploaded: ${samples.size} points, ${summary.distanceM} m")
    }

    private companion object {
        const val TAG = "Kevin"
        const val LIVE_RECHECK_MS = 60_000L
    }
}
