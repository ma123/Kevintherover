package dev.kevintherover.robot.log

import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.ByteArrayOutputStream
import kotlin.random.Random

class LogSenderTest {
    @get:Rule
    val folder = TemporaryFolder()

    private class Pipe(private val breakAfter: Int = Int.MAX_VALUE) : LogPipe {
        val messages = mutableListOf<String>()
        val data = ByteArrayOutputStream()
        var chunks = 0
        var waiting = 0L

        override fun text(message: String): Boolean {
            messages += message
            return true
        }
        override fun bytes(chunk: ByteArray): Boolean {
            if (chunks >= breakAfter) return false
            assertTrue(chunk.size <= 16 * 1024)
            assertTrue("sent into a full buffer", waiting <= 256 * 1024)
            chunks += 1
            waiting += chunk.size
            data.write(chunk)
            return true
        }
        override fun buffered(): Long = waiting.also { waiting = maxOf(0, waiting - 100_000) }
    }

    @Test
    fun readsTheRequest() {
        assertEquals(LogRequest(24), parseLogRequest("""{"t":"logs","hours":24}"""))
        assertEquals(LogRequest(null), parseLogRequest("""{"t":"logs"}"""))
        assertEquals(LogRequest(null), parseLogRequest("""{"t":"logs","hours":0}"""))
        assertNull(parseLogRequest("""{"t":"drive"}"""))
        assertNull(parseLogRequest("nonsense"))
        assertNull(parseLogRequest("[]"))
    }

    @Test
    fun sendsTheWholeFileAndDeletesIt() = runBlocking {
        val bytes = Random(1).nextBytes(700_001)
        val zip = folder.newFile("kevin-logs-1.zip").apply { writeBytes(bytes) }
        val pipe = Pipe()
        var asked: Int? = null
        sendLogs(pipe, LogRequest(24), { false }) { hours -> asked = hours; zip }
        assertEquals(24, asked)
        assertArrayEquals(bytes, pipe.data.toByteArray())
        assertEquals(
            listOf(
                """{"t":"logs_wait","reason":"packing"}""",
                """{"t":"logs","name":"kevin-logs-1.zip","size":700001}""",
                """{"t":"logs_end"}""",
            ),
            pipe.messages,
        )
        assertFalse(zip.exists())
    }

    @Test
    fun waitsWhileKevinDrives() = runBlocking {
        val zip = folder.newFile("a.zip").apply { writeBytes(ByteArray(10)) }
        val pipe = Pipe()
        var checks = 0
        sendLogs(pipe, LogRequest(null), { checks++ < 3 }) { zip }
        assertEquals(1, pipe.messages.count { "driving" in it })
        assertEquals(10, pipe.data.size())
    }

    @Test
    fun stopsAndCleansUpWhenTheChannelGoes() = runBlocking {
        val zip = folder.newFile("a.zip").apply { writeBytes(ByteArray(100_000)) }
        val pipe = Pipe(breakAfter = 2)
        sendLogs(pipe, LogRequest(null), { false }) { zip }
        assertFalse(pipe.messages.any { "logs_end" in it })
        assertFalse(zip.exists())
    }

    @Test
    fun saysWhenThereIsNothing() = runBlocking {
        val pipe = Pipe()
        sendLogs(pipe, LogRequest(1), { false }) { null }
        assertEquals("""{"t":"logs_error","reason":"empty"}""", pipe.messages.last())
    }
}
