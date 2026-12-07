package dev.kevintherover.robot.trip

import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import java.time.Instant

/** Samples per record_trip_points() call. The server takes up to 1000. */
const val UPLOAD_BATCH = 500

/** Wait after a failed upload: 10 s, 30 s, 1 min, 2 min, then every 5 min. */
fun uploadBackoffMs(attempt: Int): Long {
    val steps = longArrayOf(10_000, 30_000, 60_000, 120_000, 300_000)
    return steps[attempt.coerceIn(0, steps.lastIndex)]
}

/** The trip as record_trip() reads it. */
fun tripJson(meta: TripMeta, summary: TripSummary): JsonObject = buildJsonObject {
    put("id", meta.id)
    put("started_at", Instant.ofEpochMilli(meta.startedAt).toString())
    put("ended_at", Instant.ofEpochMilli(meta.endedAt ?: meta.startedAt).toString())
    TripJson.encodeToJsonElement(TripSummary.serializer(), summary).jsonObject.forEach { (key, value) -> put(key, value) }
}

/** One sample as record_trip_points() reads it. ble_state and heading stay on the phone. */
fun pointJson(sample: TripSample): JsonObject = buildJsonObject {
    put("ts", Instant.ofEpochMilli(sample.ts).toString())
    sample.lat?.let { put("lat", it) }
    sample.lon?.let { put("lon", it) }
    sample.gpsAccuracyM?.let { put("accuracy_m", it) }
    sample.gpsSpeedMps?.let { put("speed_mps", it) }
    put("cmd_l", sample.cmdL)
    put("cmd_r", sample.cmdR)
    sample.motorMv?.let { put("motor_mv", it) }
    sample.phoneBatteryPct?.let { put("phone_battery_pct", it) }
    sample.phoneTempC?.let { put("phone_temp_c", it) }
    sample.rttMs?.let { put("rtt_ms", it) }
    sample.lossPct?.let { put("loss_pct", it) }
    put("link_live", sample.link)
}

/** Samples inside the trip: a bye's 60 s grace is recorded, then cut off here. */
fun tripWindow(samples: List<TripSample>, meta: TripMeta): List<TripSample> {
    val end = meta.endedAt ?: return samples
    return samples.filter { it.ts <= end }
}
