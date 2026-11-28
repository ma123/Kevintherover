package dev.kevintherover.robot.net

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.jsonPrimitive
import org.webrtc.PeerConnection
import java.net.HttpURLConnection
import java.net.URL

class IceException(message: String) : Exception(message)

fun fetchIceServers(webBaseUrl: String, accessToken: String): List<PeerConnection.IceServer> {
    val connection = (URL("$webBaseUrl/api/ice").openConnection() as HttpURLConnection).apply {
        requestMethod = "GET"
        setRequestProperty("Authorization", "Bearer $accessToken")
        setRequestProperty("Cache-Control", "no-store")
        connectTimeout = 15_000
        readTimeout = 15_000
    }
    try {
        val body = (if (connection.responseCode in 200..299) connection.inputStream else connection.errorStream)
            ?.bufferedReader()
            ?.use { it.readText() }
            .orEmpty()
        if (connection.responseCode == 401) {
            throw IceException("That session is not valid.")
        }
        if (connection.responseCode !in 200..299) {
            throw IceException(errorText(body) ?: "I couldn't fetch a path for the call.")
        }
        val servers = parseIceServers(body)
        if (servers.isEmpty()) throw IceException("The call path came back empty.")
        return servers
    } finally {
        connection.disconnect()
    }
}

fun stunFallback(): List<PeerConnection.IceServer> =
    listOf(PeerConnection.IceServer.builder("stun:stun.cloudflare.com:3478").createIceServer())

internal fun parseIceServers(body: String): List<PeerConnection.IceServer> {
    val root = Json.parseToJsonElement(body) as? JsonObject ?: return emptyList()
    val raw = root["iceServers"] ?: return emptyList()
    val list = when (raw) {
        is JsonArray -> raw
        is JsonObject -> JsonArray(listOf(raw))
        else -> return emptyList()
    }
    val servers = mutableListOf<PeerConnection.IceServer>()
    for (entry in list) {
        val record = entry as? JsonObject ?: continue
        val urls = when (val urlsValue = record["urls"]) {
            is JsonPrimitive -> listOfNotNull(urlsValue.contentOrNull?.takeIf { it.isNotEmpty() })
            is JsonArray -> urlsValue.mapNotNull { (it as? JsonPrimitive)?.contentOrNull?.takeIf { url -> url.isNotEmpty() } }
            else -> emptyList()
        }
        if (urls.isEmpty()) continue
        val builder = if (urls.size == 1) {
            PeerConnection.IceServer.builder(urls[0])
        } else {
            PeerConnection.IceServer.builder(urls)
        }
        stringField(record, "username")?.let { builder.setUsername(it) }
        stringField(record, "credential")?.let { builder.setPassword(it) }
        servers += builder.createIceServer()
    }
    return servers
}

private fun stringField(record: JsonObject, key: String): String? {
    val primitive = record[key] as? JsonPrimitive ?: return null
    return primitive.contentOrNull?.takeIf { it.isNotEmpty() }
}

private fun errorText(body: String): String? {
    val root = runCatching { Json.parseToJsonElement(body) as? JsonObject }.getOrNull() ?: return null
    return (root["error"] as? JsonPrimitive)?.contentOrNull?.takeIf { it.isNotEmpty() }
}
