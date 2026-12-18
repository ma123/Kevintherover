package dev.kevintherover.robot.watch

import dev.kevintherover.robot.log.Log
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.storage.storage
import io.ktor.http.ContentType
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import org.webrtc.VideoFrame
import java.io.File
import java.util.UUID
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.Executors

/** The motion watch's frames, for clips. Called on the watch camera's capture thread. */
interface WatchFrames {
    /** Whether a frame taken now is wanted; checked before converting it. */
    fun wants(nowMs: Long): Boolean

    fun keep(i420: VideoFrame.I420Buffer, rotation: Int, nowMs: Long)

    /** The watch camera closed (a call took it, or camera mode ended). */
    fun closed()
}

/**
 * Records a short clip around each motion event and uploads it to storage at
 * camera-clips/<robot id>/<clip id>.mp4.
 *
 * The watch camera's frames are copied (about 10 a second) into a small pool; the last
 * [PREROLL_MS] are always held, so a clip starts before the motion was noticed. Encoding
 * runs on its own thread. Finished clips wait in the app's files until they are uploaded,
 * so they survive a restart, and are deleted from storage after [KEEP_MS].
 */
class MotionClips(
    root: File,
    private val scope: CoroutineScope,
    private val client: () -> SupabaseClient?,
) : WatchFrames {
    private val dir = File(root, "clips").apply { mkdirs() }
    private val pending = File(dir, "pending").apply { mkdirs() }
    private val ledger = ClipLedger(File(dir, "uploaded.txt"))
    private val uploadLock = Mutex()

    private val worker = Executors.newSingleThreadExecutor { Thread(it, "kevin-clips") }
    private val pool = ArrayBlockingQueue<ClipFrame>(POOL)
    @Volatile private var allocated = 0
    @Volatile private var lastKeptAt = Long.MIN_VALUE / 2

    // Touched only on the worker thread.
    private val window = ClipWindow<ClipFrame>(PREROLL_MS, CLIP_MS, recycle = { pool.offer(it) })
    private var clip: Recording? = null

    private class Recording(val robotId: String, val clipId: String, val file: File) {
        var encoder: ClipEncoder? = null
        var startedAt = 0L
        var lastPtsUs = 0L
        var failed = false
    }

    init {
        // A clip being written when the app died is unreadable: no index at the end.
        pending.walkTopDown().filter { it.isFile && it.name.endsWith(PART) }.forEach { it.delete() }
    }

    override fun wants(nowMs: Long): Boolean = nowMs - lastKeptAt >= FRAME_MS

    override fun keep(i420: VideoFrame.I420Buffer, rotation: Int, nowMs: Long) {
        val slot = pool.poll() ?: newSlot() ?: return
        lastKeptAt = nowMs
        try {
            val width = i420.width
            val height = i420.height
            slot.resize(width, height)
            slot.rotation = rotation
            packPlane(i420.dataY, i420.strideY, width, height, slot.data, 0)
            packPlane(i420.dataU, i420.strideU, slot.chromaWidth, slot.chromaHeight, slot.data, slot.uOffset)
            packPlane(i420.dataV, i420.strideV, slot.chromaWidth, slot.chromaHeight, slot.data, slot.vOffset)
        } catch (error: Exception) {
            Log.e(TAG, "clip frame copy", error)
            pool.offer(slot)
            return
        }
        worker.execute { onFrame(slot, nowMs) }
    }

    override fun closed() {
        worker.execute {
            if (clip != null) endClip()
            window.stop()
        }
    }

    /**
     * Starts a clip for [robotId] now and returns its id for the motion event. The id is
     * given even if recording then fails; the web shows only clips that arrived.
     */
    fun capture(robotId: String, nowMs: Long): String {
        val clipId = UUID.randomUUID().toString()
        worker.execute { startClip(robotId, clipId, nowMs) }
        return clipId
    }

    /** Uploads waiting clips and deletes old ones from storage. Safe to call often. */
    suspend fun flush() {
        val supabase = client() ?: return
        uploadLock.withLock {
            upload(supabase)
            prune(supabase)
        }
    }

    private fun newSlot(): ClipFrame? {
        synchronized(pool) {
            if (allocated >= POOL) return null
            allocated++
        }
        return ClipFrame(0)
    }

    // Worker thread ------------------------------------------------------------------

    private fun startClip(robotId: String, clipId: String, nowMs: Long) {
        if (clip != null) return
        val folder = File(pending, robotId).apply { mkdirs() }
        val recording = Recording(robotId, clipId, File(folder, "$clipId.mp4$PART"))
        clip = recording
        Log.i(TAG, "clip $clipId started")
        window.trigger(nowMs) { frame, at -> record(frame, at) }
    }

    private fun onFrame(frame: ClipFrame, atMs: Long) {
        val done = window.offer(frame, atMs) { kept, at -> record(kept, at) }
        if (done) endClip()
    }

    /** Encodes one frame of the running clip and gives its memory back to the pool. */
    private fun record(frame: ClipFrame, atMs: Long) {
        try {
            val recording = clip ?: return
            if (recording.failed) return
            val encoder = recording.encoder ?: try {
                ClipEncoder(recording.file, frame.width, frame.height, frame.rotation, FRAME_RATE).also {
                    recording.encoder = it
                    recording.startedAt = atMs
                }
            } catch (error: Exception) {
                Log.e(TAG, "clip encoder", error)
                recording.failed = true
                return
            }
            val ptsUs = (atMs - recording.startedAt).coerceAtLeast(0L) * 1_000L
            if (ptsUs <= recording.lastPtsUs && recording.lastPtsUs > 0L) return
            if (encoder.encode(frame, ptsUs)) recording.lastPtsUs = ptsUs
        } catch (error: Exception) {
            Log.e(TAG, "clip frame", error)
            clip?.failed = true
        } finally {
            pool.offer(frame)
        }
    }

    private fun endClip() {
        val recording = clip ?: return
        clip = null
        val encoder = recording.encoder
        val ok = try {
            !recording.failed && encoder != null && encoder.finish(recording.lastPtsUs)
        } catch (error: Exception) {
            Log.e(TAG, "clip finish", error)
            runCatching { encoder?.abort() }
            false
        }
        if (!ok) {
            recording.file.delete()
            Log.w(TAG, "clip ${recording.clipId} dropped")
            return
        }
        val finished = File(recording.file.parentFile, "${recording.clipId}.mp4")
        if (!recording.file.renameTo(finished)) {
            recording.file.delete()
            return
        }
        Log.i(TAG, "clip ${recording.clipId} recorded, ${finished.length() / 1024} kB")
        trimPending()
        scope.launch { flush() }
    }

    /** Without internet clips pile up; keep the newest [PENDING_LIMIT]. */
    private fun trimPending() {
        val files = waitingClips()
        if (files.size <= PENDING_LIMIT) return
        files.dropLast(PENDING_LIMIT).forEach { it.delete() }
    }

    // Upload -------------------------------------------------------------------------

    /** Finished clips, oldest first. */
    private fun waitingClips(): List<File> =
        pending.listFiles().orEmpty()
            .filter { it.isDirectory }
            .flatMap { folder -> folder.listFiles().orEmpty().filter { it.isFile && it.name.endsWith(".mp4") } }
            .sortedBy { it.lastModified() }

    private suspend fun upload(supabase: SupabaseClient) {
        val bucket = supabase.storage.from(BUCKET)
        for (file in waitingClips()) {
            val path = "${file.parentFile?.name}/${file.name}"
            try {
                bucket.upload(path, file.readBytes()) {
                    upsert = false
                    contentType = ContentType.Video.MP4
                }
            } catch (error: CancellationException) {
                throw error
            } catch (error: Exception) {
                // Sent before, but the answer was lost: it is there already.
                if (error.message?.contains("exists", ignoreCase = true) != true) {
                    Log.w(TAG, "clip upload failed, ${waitingClips().size} waiting", error)
                    return
                }
            }
            ledger.add(path, System.currentTimeMillis())
            file.delete()
            Log.i(TAG, "clip $path uploaded")
        }
    }

    private suspend fun prune(supabase: SupabaseClient) {
        val due = ledger.due(System.currentTimeMillis(), KEEP_MS)
        if (due.isEmpty()) return
        try {
            supabase.storage.from(BUCKET).delete(due)
            ledger.remove(due)
            Log.i(TAG, "deleted ${due.size} old clips")
        } catch (error: CancellationException) {
            throw error
        } catch (error: Exception) {
            Log.w(TAG, "old clip delete failed", error)
        }
    }

    private companion object {
        const val TAG = "Kevin"
        const val BUCKET = "camera-clips"
        const val PART = ".part"
        const val FRAME_RATE = 10
        const val FRAME_MS = 1_000L / FRAME_RATE - 10L
        const val PREROLL_MS = 2_000L
        const val CLIP_MS = 10_000L
        /** The pre-roll plus room for frames waiting for the encoder. */
        const val POOL = 32
        const val PENDING_LIMIT = 60
        const val KEEP_MS = 7L * 24 * 60 * 60 * 1_000
    }
}
