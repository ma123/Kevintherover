package dev.kevintherover.robot.trip

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

/**
 * One second of a trip, as one line of the trip file. Null means the phone had no
 * reading: no fresh GPS fix, no board, no call yet.
 */
@Serializable
data class TripSample(
    /** Wall clock, epoch milliseconds. */
    val ts: Long,
    val lat: Double? = null,
    val lon: Double? = null,
    @SerialName("gps_accuracy_m") val gpsAccuracyM: Double? = null,
    @SerialName("gps_speed_mps") val gpsSpeedMps: Double? = null,
    val heading: Double? = null,
    /** The wheels the operator asked for this second; 0 when nobody drives. */
    @SerialName("cmd_l") val cmdL: Int = 0,
    @SerialName("cmd_r") val cmdR: Int = 0,
    /**
     * The wheels turned at some point since the sample before, by the operator or Auto.
     * Null in trips from an older app, which count as if they did.
     */
    val drove: Boolean? = null,
    /** From the board's `B <mV>` line. */
    @SerialName("motor_mv") val motorMv: Int? = null,
    @SerialName("phone_battery_pct") val phoneBatteryPct: Int? = null,
    @SerialName("phone_temp_c") val phoneTempC: Double? = null,
    @SerialName("rtt_ms") val rttMs: Int? = null,
    @SerialName("loss_pct") val lossPct: Double? = null,
    /** "connected", "scanning", or "off". */
    @SerialName("ble_state") val bleState: String = "off",
    /** Whether an operator call was live. Link drops are counted from this. */
    val link: Boolean = false,
)

/** What the phone knows about a trip besides its samples. Kept next to the samples file. */
@Serializable
data class TripMeta(
    val id: String,
    @SerialName("robot_id") val robotId: String,
    @SerialName("started_at") val startedAt: Long,
    @SerialName("ended_at") val endedAt: Long? = null,
    /** "bye", "standby", "off", "idle", "mode" (switched to camera), or "restart" for a trip found unfinished at start-up. */
    @SerialName("ended_by") val endedBy: String? = null,
    /** Samples already stored in Supabase, so an interrupted upload resumes. */
    @SerialName("points_uploaded") val pointsUploaded: Int = 0,
    @SerialName("summary_uploaded") val summaryUploaded: Boolean = false,
)

val TripJson = Json {
    encodeDefaults = true
    explicitNulls = false
    ignoreUnknownKeys = true
}
