package dev.kevintherover.robot.watch

import android.util.Log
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
)

/**
 * Sends motion events to camera_events. Without internet they wait in memory (the last
 * [LIMIT]) and go up with the next event or [flush]. Lost on a restart: an event is a
 * hint to look; the video itself is in the clip (see MotionClips), kept on disk until sent.
 */
class CameraEvents(
    private val scope: CoroutineScope,
    private val client: () -> SupabaseClient?,
) {
    private val lock = Mutex()
    private val pending = ArrayDeque<CameraEventRow>()

    fun record(robotId: String, atMs: Long, score: Double, clipId: String? = null) {
        scope.launch {
            lock.withLock {
                pending.addLast(CameraEventRow(robotId, Instant.ofEpochMilli(atMs).toString(), score.coerceIn(0.0, 1.0), clipId))
                while (pending.size > LIMIT) pending.removeFirst()
            }
            flush()
        }
    }

    suspend fun flush() {
        val supabase = client() ?: return
        lock.withLock {
            while (pending.isNotEmpty()) {
                try {
                    supabase.postgrest.from("camera_events").insert(pending.first())
                    pending.removeFirst()
                } catch (error: CancellationException) {
                    throw error
                } catch (error: Exception) {
                    Log.w(TAG, "camera event upload failed, ${pending.size} waiting", error)
                    return
                }
            }
        }
    }

    private companion object {
        const val TAG = "Kevin"
        const val LIMIT = 100
    }
}
