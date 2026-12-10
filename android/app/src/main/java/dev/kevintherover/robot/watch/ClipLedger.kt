package dev.kevintherover.robot.watch

import java.io.File

/**
 * The clips this phone uploaded and when, one "<path> <epoch ms>" line each, so it can
 * delete them from storage once they are old. Lost with the app's data; clips then stay
 * in storage until deleted by hand.
 *
 * Not thread safe: the uploader uses it under its own lock.
 */
class ClipLedger(private val file: File) {
    private val entries = LinkedHashMap<String, Long>()

    init {
        if (file.exists()) {
            file.readLines().forEach { line ->
                val parts = line.trim().split(' ')
                val at = parts.getOrNull(1)?.toLongOrNull()
                if (parts.size == 2 && parts[0].isNotEmpty() && at != null) entries[parts[0]] = at
            }
        }
    }

    val size: Int get() = entries.size

    fun add(path: String, uploadedAtMs: Long) {
        require(' ' !in path && '\n' !in path) { "bad clip path" }
        entries[path] = uploadedAtMs
        save()
    }

    /** Paths uploaded more than [maxAgeMs] before [nowMs], oldest first, at most [limit]. */
    fun due(nowMs: Long, maxAgeMs: Long, limit: Int = 100): List<String> =
        entries.entries
            .filter { nowMs - it.value > maxAgeMs }
            .sortedBy { it.value }
            .take(limit)
            .map { it.key }

    fun remove(paths: Collection<String>) {
        if (paths.isEmpty()) return
        paths.forEach { entries.remove(it) }
        save()
    }

    private fun save() {
        val tmp = File(file.parentFile, file.name + ".tmp")
        tmp.writeText(entries.entries.joinToString("") { "${it.key} ${it.value}\n" })
        if (!tmp.renameTo(file)) {
            file.delete()
            tmp.renameTo(file)
        }
    }
}
