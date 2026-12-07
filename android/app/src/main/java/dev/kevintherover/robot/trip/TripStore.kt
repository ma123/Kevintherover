package dev.kevintherover.robot.trip

import java.io.BufferedWriter
import java.io.File
import java.io.FileOutputStream
import java.io.OutputStreamWriter

/**
 * Appends samples to a JSONL file, one JSON object per line. Lines are buffered and
 * reach the disk on flush(); a crash loses at most the lines since the last flush, and
 * a half-written last line is skipped when the file is read.
 */
class TripWriter(file: File) : AutoCloseable {
    private val out = BufferedWriter(OutputStreamWriter(FileOutputStream(file, true), Charsets.UTF_8))
    private var pending = 0

    fun append(sample: TripSample) {
        out.write(TripJson.encodeToString(TripSample.serializer(), sample))
        out.write("\n")
        pending += 1
    }

    /** Lines appended since the last flush. */
    val unflushed: Int get() = pending

    fun flush() {
        out.flush()
        pending = 0
    }

    override fun close() {
        runCatching { out.flush() }
        out.close()
    }
}

/** Every readable line, in file order. Broken lines (a crash mid-write) are skipped. */
fun readTripSamples(file: File): List<TripSample> {
    if (!file.exists()) return emptyList()
    return file.useLines(Charsets.UTF_8) { lines ->
        lines.mapNotNull { line ->
            if (line.isBlank()) return@mapNotNull null
            runCatching { TripJson.decodeFromString(TripSample.serializer(), line) }.getOrNull()
        }.toList()
    }
}

/**
 * Trips on disk under `<root>/trips`. A trip is `<id>.jsonl` (samples) and `<id>.json`
 * (meta). Recording happens in `active/`; a finished trip moves to `done/` and stays
 * there until the upload is confirmed.
 */
class TripStore(root: File) {
    private val active = File(root, "trips/active").apply { mkdirs() }
    private val done = File(root, "trips/done").apply { mkdirs() }

    fun samplesFile(id: String, finished: Boolean = false): File = File(if (finished) done else active, "$id.jsonl")

    private fun metaFile(id: String, finished: Boolean): File = File(if (finished) done else active, "$id.json")

    fun writeMeta(meta: TripMeta, finished: Boolean) {
        val target = metaFile(meta.id, finished)
        // Write then rename, so a crash never leaves half a meta file.
        val temp = File(target.parentFile, "${target.name}.tmp")
        temp.writeText(TripJson.encodeToString(TripMeta.serializer(), meta), Charsets.UTF_8)
        if (!temp.renameTo(target)) {
            target.delete()
            temp.renameTo(target)
        }
    }

    fun readMeta(id: String, finished: Boolean): TripMeta? {
        val file = metaFile(id, finished)
        if (!file.exists()) return null
        return runCatching { TripJson.decodeFromString(TripMeta.serializer(), file.readText(Charsets.UTF_8)) }.getOrNull()
    }

    /** Moves a trip from active to done with its final meta. */
    fun finish(meta: TripMeta) {
        val from = samplesFile(meta.id)
        val to = samplesFile(meta.id, finished = true)
        if (from.exists() && !from.renameTo(to)) {
            from.copyTo(to, overwrite = true)
            from.delete()
        }
        writeMeta(meta, finished = true)
        metaFile(meta.id, finished = false).delete()
    }

    /** Trips still in active: the app stopped while recording. */
    fun unfinished(): List<TripMeta> = idsIn(active).mapNotNull { readMeta(it, finished = false) }

    /** Finished trips waiting for upload, oldest first. */
    fun pending(): List<TripMeta> = idsIn(done).mapNotNull { readMeta(it, finished = true) }.sortedBy { it.startedAt }

    /** Only after the server confirmed every point and the summary. */
    fun delete(id: String) {
        samplesFile(id, finished = true).delete()
        metaFile(id, finished = true).delete()
    }

    private fun idsIn(dir: File): List<String> =
        dir.listFiles { file -> file.name.endsWith(".json") }.orEmpty().map { it.name.removeSuffix(".json") }
}
