package dev.kevintherover.robot.log

import java.io.File
import java.io.FileNotFoundException
import java.io.FileOutputStream
import java.time.Instant
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import java.util.zip.Deflater
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream

private val STAMP = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss").withZone(ZoneOffset.UTC)

/** UTC, so names sort in time order across clock changes: 20261218-134400. */
fun logStamp(ms: Long): String = STAMP.format(Instant.ofEpochMilli(ms))

/** A file that does not exist yet: name.ext, then name-2.ext, ... */
fun freshFile(dir: File, name: String, extension: String): File {
    var file = File(dir, "$name.$extension")
    var number = 2
    while (file.exists()) {
        file = File(dir, "$name-$number.$extension")
        number += 1
    }
    return file
}

/**
 * Log files in one folder: `events-<time>.jsonl`, `drive-<time>.jsonl`, `crash-<time>.txt`.
 * Every line goes to the system at once, so even a native crash loses none. When the folder
 * grows past [maxBytes], the oldest files go. Not thread-safe: use it from one thread.
 */
class LogStore(
    private val dir: File,
    private val maxBytes: Long = 200L * 1024 * 1024,
    private val maxFileBytes: Long = 10L * 1024 * 1024,
) {
    private class Open(val file: File, val out: FileOutputStream, var size: Long)

    private val open = mutableMapOf<String, Open>()

    init {
        dir.mkdirs()
        prune()
    }

    /** Adds one line to the stream's file; starts a new file when that one is full. */
    fun append(stream: String, line: String, nowMs: Long) {
        val bytes = (line + "\n").toByteArray(Charsets.UTF_8)
        var target = open[stream]
        if (target != null && target.size + bytes.size > maxFileBytes) {
            close(stream)
            target = null
        }
        if (target == null) {
            prune()
            val file = freshFile(dir, "$stream-${logStamp(nowMs)}", "jsonl")
            target = Open(file, FileOutputStream(file, true), 0)
            open[stream] = target
        }
        target.out.write(bytes)
        target.size += bytes.size
    }

    /** The next line of this stream starts a new file. */
    fun close(stream: String) {
        val target = open.remove(stream) ?: return
        runCatching { target.out.close() }
    }

    /** Files written to since [sinceMs], oldest first; null for all of them. */
    fun files(sinceMs: Long?): List<File> =
        all().filter { sinceMs == null || it.lastModified() >= sinceMs }

    private fun all(): List<File> =
        dir.listFiles { file -> file.isFile }.orEmpty().sortedWith(compareBy({ it.lastModified() }, { it.name }))

    private fun prune() {
        // Leaves room for the file about to grow, so the limit holds while it fills up.
        val limit = maxBytes - maxFileBytes
        val busy = open.values.map { it.file }.toSet()
        val files = all()
        var total = files.sumOf { it.length() }
        for (file in files) {
            if (total <= limit) return
            if (file in busy) continue
            val size = file.length()
            if (file.delete()) total -= size
        }
    }
}

/**
 * Packs log files with a short about.txt. Runs next to the writer: a file still being
 * written is taken as it is now, and one deleted meanwhile is left out.
 */
fun zipLogs(files: List<File>, about: String, target: File) {
    ZipOutputStream(FileOutputStream(target).buffered()).use { zip ->
        // Old phone, plain text: the fastest level already makes it several times smaller.
        zip.setLevel(Deflater.BEST_SPEED)
        zip.putNextEntry(ZipEntry("about.txt"))
        zip.write(about.toByteArray(Charsets.UTF_8))
        zip.closeEntry()
        for (file in files) {
            val input = try {
                file.inputStream()
            } catch (gone: FileNotFoundException) {
                continue
            }
            input.use {
                zip.putNextEntry(ZipEntry(file.name).apply { time = file.lastModified() })
                it.copyTo(zip)
                zip.closeEntry()
            }
        }
    }
}
