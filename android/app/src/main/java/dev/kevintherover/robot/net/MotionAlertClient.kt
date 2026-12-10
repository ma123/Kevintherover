package dev.kevintherover.robot.net

import java.net.HttpURLConnection
import java.net.URL

/**
 * Asks the web to e-mail the owner about the motion event this phone just wrote. The
 * web decides whether to send (alerts on, not one in the last minutes) and reads the
 * event itself. True when the web answered; whether it sent is its business.
 */
fun requestMotionAlert(webBaseUrl: String, accessToken: String): Boolean {
    val connection = (URL("$webBaseUrl/api/motion-alert").openConnection() as HttpURLConnection).apply {
        requestMethod = "POST"
        doOutput = true
        setRequestProperty("Authorization", "Bearer $accessToken")
        setRequestProperty("Content-Type", "application/json")
        connectTimeout = 15_000
        readTimeout = 15_000
    }
    try {
        connection.outputStream.use { it.write("{}".toByteArray()) }
        val code = connection.responseCode
        (if (code in 200..299) connection.inputStream else connection.errorStream)?.use { it.readBytes() }
        return code in 200..299
    } finally {
        connection.disconnect()
    }
}
