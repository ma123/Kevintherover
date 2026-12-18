package dev.kevintherover.robot.watch

import dev.kevintherover.robot.log.Log
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.postgrest.postgrest
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import java.time.Instant

@Serializable
private data class CameraEventRow(
    @SerialName("robot_id") val robotId: String,
    val at: String,
    val score: Double,
    @SerialName("clip_id") val clipId: String? = null,
    /** motion, covered, or moved. */
    val kind: String = "motion",
)

/**
 * Sends motion events to camera_events. Without internet they wait in memory (the last
 * [LIMIT]) and go up with the next event or [flush]. Lost on a restart: an event is a
 * hint to look; the video itself is in the clip (see MotionClips), kept on disk until sent.
 */
class CameraEvents(
    private val scope: CoroutineScope,
    private val client: () -> SupabaseClient?,
    /** Called once after fresh events went up, so the owner can be alerted. */
    private val onFreshEvent: suspend () -> Unit = {},
) {
    private val lock = Mutex()
    private val pending = ArrayDeque<CameraEventRow>()

    fun record(robotId: String, atMs: Long, score: Double, clipId: String? = null, kind: String = "motion") {
        scope.launch {
            lock.withLock {
                pending.addLast(CameraEventRow(robotId, Instant.ofEpochMilli(atMs).toString(), score.coerceIn(0.0, 1.0), clipId, kind))
                while (pending.size > LIMIT) pending.removeFirst()
            }
            flush()
        }
    }

    suspend fun flush() {
        val supabase = client() ?: return
        var fresh = false
        lock.withLock {
            var failed = false
            while (!failed && pending.isNotEmpty()) {
                try {
                    val row = pending.first()
                    supabase.postgrest.from("camera_events").insert(row)
                    pending.removeFirst()
                    if (isFresh(row.at, System.currentTimeMillis())) fresh = true
                } catch (error: CancellationException) {
                    throw error
                } catch (error: Exception) {
                    Log.w(TAG, "camera event upload failed, ${pending.size} waiting", error)
                    failed = true
                }
            }
        }
        // Outside the lock: the alert is a web call and must not hold up new events.
        if (fresh) {
            try {
                onFreshEvent()
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                Log.w(TAG, "motion alert request failed", error)
            }
        }
    }

    /** Events that waited offline are old news: no alert for them. */
    private fun isFresh(at: String, nowMs: Long): Boolean =
        runCatching { nowMs - Instant.parse(at).toEpochMilli() < FRESH_MS }.getOrDefault(false)

    private companion object {
        const val TAG = "Kevin"
        const val LIMIT = 100
        const val FRESH_MS = 2 * 60_000L
    }
}
