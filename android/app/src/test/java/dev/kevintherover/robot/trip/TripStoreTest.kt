package dev.kevintherover.robot.trip

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder

class TripStoreTest {
    @get:Rule
    val temp = TemporaryFolder()

    private fun sample(second: Int) = TripSample(
        ts = 1_765_101_600_000L + second * 1_000L,
        lat = 48.1,
        lon = 17.1,
        gpsAccuracyM = 4.5,
        cmdL = 60,
        cmdR = -60,
        motorMv = 7400,
        bleState = "connected",
        link = true,
    )

    @Test
    fun writerAppendsOneJsonLinePerSample() {
        val file = temp.newFile("trip.jsonl")
        TripWriter(file).use { writer ->
            writer.append(sample(0))
            writer.append(sample(1))
            assertEquals(2, writer.unflushed)
            writer.flush()
            assertEquals(0, writer.unflushed)
        }
        val lines = file.readLines()
        assertEquals(2, lines.size)
        val first = Json.parseToJsonElement(lines[0]).jsonObject
        assertEquals("60", first["cmd_l"]?.jsonPrimitive?.content)
        assertEquals("connected", first["ble_state"]?.jsonPrimitive?.content)
        assertEquals("7400", first["motor_mv"]?.jsonPrimitive?.content)
        // Missing readings are left out, not written as null.
        assertNull(first["rtt_ms"])
        assertEquals(listOf(sample(0), sample(1)), readTripSamples(file))
    }

    @Test
    fun appendingAgainKeepsEarlierLines() {
        val file = temp.newFile("trip.jsonl")
        TripWriter(file).use { it.append(sample(0)) }
        TripWriter(file).use { it.append(sample(1)) }
        assertEquals(2, readTripSamples(file).size)
    }

    @Test
    fun aHalfWrittenLastLineIsSkipped() {
        val file = temp.newFile("trip.jsonl")
        TripWriter(file).use { it.append(sample(0)) }
        file.appendText("""{"ts": 17651016010""")
        assertEquals(listOf(sample(0)), readTripSamples(file))
    }

    @Test
    fun finishedTripsWaitForUploadThenGo() {
        val store = TripStore(temp.root)
        val meta = TripMeta(id = "t1", robotId = "r1", startedAt = 1_000)
        store.writeMeta(meta, finished = false)
        TripWriter(store.samplesFile("t1")).use { it.append(sample(0)) }
        assertEquals(listOf(meta), store.unfinished())

        store.finish(meta.copy(endedAt = 2_000, endedBy = "bye"))
        assertTrue(store.unfinished().isEmpty())
        assertEquals("bye", store.pending().single().endedBy)
        assertEquals(1, readTripSamples(store.samplesFile("t1", finished = true)).size)
        assertFalse(store.samplesFile("t1").exists())

        store.delete("t1")
        assertTrue(store.pending().isEmpty())
        assertFalse(store.samplesFile("t1", finished = true).exists())
    }

    @Test
    fun uploadPiecesMatchTheServerShape() {
        val meta = TripMeta(id = "t1", robotId = "r1", startedAt = 1_765_101_600_000L, endedAt = 1_765_101_605_000L)
        val inside = (0..5).map(::sample)
        val grace = (6..9).map(::sample)
        assertEquals(inside, tripWindow(inside + grace, meta))

        val point = pointJson(sample(0))
        assertEquals("2025-12-07T10:00:00Z", point["ts"]?.jsonPrimitive?.content)
        assertEquals("4.5", point["accuracy_m"]?.jsonPrimitive?.content)
        assertEquals("true", point["link_live"]?.jsonPrimitive?.content)
        assertNull(point["ble_state"])

        val summary = summarize(inside, meta.startedAt, meta.endedAt!!, endedByBye = false)
        val trip = tripJson(meta, summary)
        assertEquals("t1", trip["id"]?.jsonPrimitive?.content)
        assertEquals("2025-12-07T10:00:05Z", trip["ended_at"]?.jsonPrimitive?.content)
        assertEquals("5", trip["duration_s"]?.jsonPrimitive?.content)
        assertEquals("7400", trip["min_motor_mv"]?.jsonPrimitive?.content)

        assertEquals(10_000L, uploadBackoffMs(0))
        assertEquals(300_000L, uploadBackoffMs(99))
    }
}
