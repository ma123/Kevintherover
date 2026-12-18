package dev.kevintherover.robot.log

import kotlinx.coroutines.delay
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.intOrNull
import kotlinx.serialization.json.put
import java.io.File

/** The data channel mission control opens to download the logs. See docs/protocol.md. */
const val LOGS_CHANNEL_LABEL = "logs"

/** What a transfer needs from a data channel, so it is tested without WebRTC. */
interface LogPipe {
    /** False once the channel is gone. */
    fun text(message: String): Boolean
    fun bytes(chunk: ByteArray): Boolean
    /** Bytes handed over and not yet on the air. */
    fun buffered(): Long
}

/** hours: how far back; null for everything. */
data class LogRequest(val hours: Int?)

/** { "t": "logs", "hours": 24 }; without hours, everything. Null for anything else. */
fun parseLogRequest(text: String): LogRequest? {
    val record = runCatching { Json.parseToJsonElement(text) }.getOrNull() as? JsonObject ?: return null
    if ((record["t"] as? JsonPrimitive)?.content != "logs") return null
    val hours = (record["hours"] as? JsonPrimitive)?.takeIf { !it.isString }?.intOrNull
    return LogRequest(hours?.takeIf { it > 0 })
}

/**
 * Sends one zip: the header, the bytes in chunks, the end. Stands aside while Kevin
 * drives, so a download never takes the network from the picture and the steering.
 */
suspend fun sendLogs(
    pipe: LogPipe,
    request: LogRequest,
    driving: () -> Boolean,
    export: suspend (Int?) -> File?,
) {
    // At once: mission control then knows this app can do it, however long packing takes.
    if (!pipe.text(message("logs_wait", "reason" to "packing"))) return
    val zip = export(request.hours)
    if (zip == null) {
        pipe.text(message("logs_error", "reason" to "empty"))
        return
    }
    try {
        val header = buildJsonObject {
            put("t", "logs")
            put("name", zip.name)
            put("size", zip.length())
        }
        if (!pipe.text(header.toString())) return
        zip.inputStream().use { input ->
            val buffer = ByteArray(CHUNK_BYTES)
            var pausedFor = WAIT_NOTE_MS
            while (true) {
                while (driving()) {
                    if (pausedFor >= WAIT_NOTE_MS) {
                        if (!pipe.text(message("logs_wait", "reason" to "driving"))) return
                        pausedFor = 0
                    }
                    delay(PAUSE_MS)
                    pausedFor += PAUSE_MS
                }
                pausedFor = WAIT_NOTE_MS
                if (pipe.buffered() > MAX_BUFFERED) {
                    delay(DRAIN_MS)
                    continue
                }
                val read = input.read(buffer)
                if (read < 0) break
                if (!pipe.bytes(buffer.copyOf(read))) return
            }
        }
        pipe.text(message("logs_end"))
    } finally {
        zip.delete()
    }
}

private fun message(type: String, vararg fields: Pair<String, String>): String = buildJsonObject {
    put("t", type)
    for ((key, value) in fields) put(key, value)
}.toString()

/** Every browser takes 16 kB in one message. */
private const val CHUNK_BYTES = 16 * 1024
private const val MAX_BUFFERED = 256L * 1024
private const val DRAIN_MS = 20L
private const val PAUSE_MS = 250L
private const val WAIT_NOTE_MS = 5_000L
