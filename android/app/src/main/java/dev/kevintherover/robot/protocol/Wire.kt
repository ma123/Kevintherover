package dev.kevintherover.robot.protocol

import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonObject
import kotlin.math.round

/**
 * Wire shapes from docs/protocol.md. Robot numbers stay on the call.
 * They are never written into the database.
 */

const val SIGNAL_EVENT = "signal"
/** Operator to phone: { "type": "wake" | "standby" | "off" }. Reaches the phone without a call. */
const val POWER_EVENT = "power"

/** Mission control switching between robot and camera: { "mode": "robot" | "camera" }. */
const val MODE_EVENT = "mode"
const val MODE_ROBOT = "robot"
const val MODE_CAMERA = "camera"
const val POWER_AWAKE = "awake"
const val POWER_STANDBY = "standby"
const val DATA_CHANNEL_LABEL = "control"
const val DRIVE_HZ = 20
const val TELEMETRY_MS = 1_000L
const val DRIVE_WATCHDOG_MS = 500L

val ProtocolJson = Json {
    ignoreUnknownKeys = true
    explicitNulls = false
    encodeDefaults = true
}

private val UUID =
    Regex("^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}$")

fun robotChannelTopic(robotId: String): String = "robot:$robotId"

fun clampDrive(value: Double): Int {
    if (!value.isFinite()) return 0
    return round(value).toInt().coerceIn(-100, 100)
}

sealed interface SignalMessage {
    val session: String
}

/** takeover: replace a live call from another window instead of getting "busy". */
data class OfferSignal(
    override val session: String,
    val sdp: String,
    val takeover: Boolean = false,
) : SignalMessage
data class AnswerSignal(override val session: String, val sdp: String) : SignalMessage
/** reason: "busy" (a live operator already drives) or "replaced" (another window took over). */
data class ByeSignal(override val session: String, val reason: String? = null) : SignalMessage
data class CandidateSignal(
    override val session: String,
    val from: String,
    val candidate: String,
    val sdpMid: String?,
    val sdpMLineIndex: Int?,
) : SignalMessage

sealed interface OperatorCommand
/**
 * n: the operator's rising number for drive and stop, so a drive that arrives after a
 * newer stop can be dropped (see DriveGate). Null from an older web app, or a stop the
 * phone makes itself.
 */
data class DriveCommand(val l: Int, val r: Int, val n: Long? = null) : OperatorCommand
/**
 * soft: the operator only let go of the controls or looks at another tab. It ends their
 * own drive; only a stop without it ends Auto. An older app stops on both.
 */
data class StopCommand(val n: Long? = null, val soft: Boolean = false) : OperatorCommand

/**
 * Auto: "start" (with speed, and seconds or a route), "pause", "resume". id: one per press, repeated
 * until the phone answers with it. n: numbered together with drive and stop, so a start
 * that arrives after a newer stop is dropped.
 */
data class AutoCommand(
    val action: String,
    val id: String,
    val n: Long,
    val speed: Int = 0,
    val seconds: Int = 0,
    /** Points on the map as latitude and longitude; null: straight ahead for [seconds]. */
    val route: List<Pair<Double, Double>>? = null,
) : OperatorCommand

/** How the eyes are used ("off", "watch", "brake") and how high the camera sits. Null: leave as it is. */
data class EyeCommand(val use: String?, val heightCm: Int?) : OperatorCommand

/** Mission control is still there. Auto pauses without it. */
data object WatchCommand : OperatorCommand
data class CamCommand(val facing: String) : OperatorCommand
data class QualityCommand(val level: String) : OperatorCommand
data class MicCommand(val on: Boolean) : OperatorCommand
/** The back camera's flash as a lamp. */
data class TorchCommand(val on: Boolean) : OperatorCommand
data class PingCommand(val ts: Long) : OperatorCommand

/** Connect to this Bluetooth address, picked by the operator from the nearby list. */
data class BoardCommand(val id: String) : OperatorCommand

/** Keep the board, but list what else is near for a while, so the operator can switch. */
data object BoardSearchCommand : OperatorCommand

/** Let go of the board and forget it, so another robot can take it. */
data object BoardReleaseCommand : OperatorCommand

private val BLE_ADDRESS = Regex("^[0-9A-F]{2}(:[0-9A-F]{2}){5}$")

@Serializable
data class GpsFix(
    val lat: Double,
    val lon: Double,
    val alt: Double,
    val acc: Double,
    val speed: Double,
    val bearing: Double,
    val sats: Int,
    val fix: Boolean,
)

@Serializable
data class MotionSample(
    val heading: Double,
    val pitch: Double,
    val roll: Double,
    val bump: Boolean,
    val flipped: Boolean,
)

@Serializable
data class PhoneSample(
    val battery: Int,
    val charging: Boolean,
    val batteryTempC: Double,
    val thermal: String,
)

@Serializable
data class NetSample(
    val type: String,
    val signalDbm: Int,
    val level: Int,
    val operator: String,
)

@Serializable
data class EnvSample(
    val lux: Double,
    val pressureHpa: Double,
)

@Serializable
data class BoardSample(
    val ble: String,
    val rssi: Int,
    val profile: String,
    val motorMv: Int,
    /** The connected board's advertised name, if it has one. */
    val name: String? = null,
    /** The connected board's Bluetooth address. */
    val id: String? = null,
    /** True after the operator released the board: the phone waits for a pick. */
    val manual: Boolean = false,
    /** What the phone hears while no board is connected or while searching, strongest first. */
    val nearby: List<NearbyBoard> = emptyList(),
)

/** One Bluetooth LE device in range. known: the phone would connect to it on its own. */
@Serializable
data class NearbyBoard(
    val id: String,
    val name: String? = null,
    val rssi: Int,
    val known: Boolean,
)

@Serializable
data class MediaSample(
    val cam: String,
    val quality: String,
    val mic: Boolean,
    val rttMs: Int,
    val bitrateKbps: Int,
    val fps: Int,
    val width: Int,
    val height: Int,
    val lossPct: Double,
    /** The lamp: left out on a phone without a flash, so mission control hides the switch. */
    val torch: Boolean? = null,
)

/** What the camera sees on the ground. Left out by an app without a model. */
@Serializable
data class ViewSample(
    /** The model, for comparing one with the next. */
    val eye: String,
    /** "off", "watch", or "brake". */
    val use: String,
    val heightCm: Int,
    /** One look, and the time between two. */
    val costMs: Int,
    val everyMs: Int,
    /** Free metres; left out with nothing fresh. */
    val left: Double? = null,
    val center: Double? = null,
    val right: Double? = null,
)

/** Who drives, in telemetry every second and as a message of its own at every change. */
@Serializable
data class AutoSample(
    /** "manual", "auto", or "paused". */
    val mode: String,
    /** Rises with every change, because the channel does not keep the order. */
    val rev: Int,
    /** Why it is in this mode, or why the last request was refused. */
    val reason: String? = null,
    /** The last request the phone answered. */
    val id: String? = null,
    val canResume: Boolean = false,
    val secondsLeft: Int = 0,
    /** This app can drive a route; an older one leaves it out. */
    val routes: Boolean = true,
    /** Points in the route, 0 for none, and the one he drives to, from 1. */
    val points: Int = 0,
    val point: Int = 0,
    val metersLeft: Int = 0,
    /** "north", "turn", or "gps" while he is busy with that on a route. */
    val phase: String? = null,
    /** He knows which way is north: a route starts towards its first point at once. */
    val north: Boolean = false,
)

@Serializable
data class AutoMessage(val t: String = "auto", val auto: AutoSample)

@Serializable
data class TelemetryMessage(
    val t: String = "telemetry",
    val ts: Long,
    val gps: GpsFix? = null,
    val motion: MotionSample? = null,
    val phone: PhoneSample? = null,
    val net: NetSample? = null,
    val env: EnvSample? = null,
    val board: BoardSample? = null,
    val media: MediaSample? = null,
    val auto: AutoSample? = null,
    val view: ViewSample? = null,
    val uptimeS: Long? = null,
)

@Serializable
data class PongMessage(val t: String = "pong", val ts: Long)

@Serializable
data class EventMessage(val t: String = "event", val kind: String)

fun signalJson(message: SignalMessage): JsonObject = when (message) {
    is OfferSignal -> if (message.takeover) {
        JsonObject(
            mapOf(
                "type" to JsonPrimitive("offer"),
                "session" to JsonPrimitive(message.session),
                "sdp" to JsonPrimitive(message.sdp),
                "takeover" to JsonPrimitive(true),
            ),
        )
    } else {
        jsonObject("type" to "offer", "session" to message.session, "sdp" to message.sdp)
    }
    is AnswerSignal -> jsonObject("type" to "answer", "session" to message.session, "sdp" to message.sdp)
    is ByeSignal -> message.reason?.let {
        jsonObject("type" to "bye", "session" to message.session, "reason" to it)
    } ?: jsonObject("type" to "bye", "session" to message.session)
    is CandidateSignal -> JsonObject(
        buildMap {
            put("type", JsonPrimitive("candidate"))
            put("session", JsonPrimitive(message.session))
            put("from", JsonPrimitive(message.from))
            put("candidate", JsonPrimitive(message.candidate))
            put("sdpMid", message.sdpMid?.let { JsonPrimitive(it) } ?: JsonNull)
            put("sdpMLineIndex", message.sdpMLineIndex?.let { JsonPrimitive(it) } ?: JsonNull)
        },
    )
}

fun telemetryJson(message: TelemetryMessage): JsonObject =
    ProtocolJson.encodeToJsonElement(message).jsonObject

fun pongJson(ts: Long): JsonObject = ProtocolJson.encodeToJsonElement(PongMessage(ts = ts)).jsonObject

fun autoJson(sample: AutoSample): JsonObject = ProtocolJson.encodeToJsonElement(AutoMessage(auto = sample)).jsonObject

fun eventJson(kind: String): JsonObject = ProtocolJson.encodeToJsonElement(EventMessage(kind = kind)).jsonObject

fun parseSignal(value: JsonElement?): SignalMessage? {
    val record = value as? JsonObject ?: return null
    val session = record.text("session")?.takeIf { UUID.matches(it) } ?: return null
    return when (record.text("type")) {
        "offer" -> record.text("sdp")?.takeIf { it.isNotEmpty() }?.let { sdp ->
            val takeover = (record["takeover"] as? JsonPrimitive)?.takeIf { !it.isString }?.booleanOrNull == true
            OfferSignal(session, sdp, takeover)
        }
        "answer" -> record.text("sdp")?.takeIf { it.isNotEmpty() }?.let { AnswerSignal(session, it) }
        "bye" -> ByeSignal(session, record.text("reason")?.takeIf { it == "busy" || it == "replaced" })
        "candidate" -> {
            val from = record.text("from")?.takeIf { it == "operator" || it == "robot" } ?: return null
            val candidate = record.text("candidate") ?: return null
            val sdpMid = when (val mid = record["sdpMid"]) {
                null, is JsonNull -> null
                is JsonPrimitive -> if (mid.isString) mid.content else return null
                else -> return null
            }
            val line = when (val index = record["sdpMLineIndex"]) {
                null, is JsonNull -> null
                is JsonPrimitive -> {
                    if (index.isString) return null
                    index.doubleOrNull?.takeIf { it.isFinite() }?.toInt() ?: return null
                }
                else -> return null
            }
            CandidateSignal(session, from, candidate, sdpMid, line)
        }
        else -> null
    }
}

/** "wake", "standby", or "off"; null for anything else. */
fun parsePower(value: JsonElement?): String? {
    val record = value as? JsonObject ?: return null
    return record.text("type")?.takeIf { it == "wake" || it == "standby" || it == "off" }
}

/** "robot" or "camera" from a mode broadcast or the robot row; null for anything else. */
fun parseMode(value: JsonElement?): String? {
    val record = value as? JsonObject ?: return null
    return record.text("mode")?.takeIf { it == MODE_ROBOT || it == MODE_CAMERA }
}

/** [[lat, lon], ...], 1 to 20 of them. One bad point spoils the whole route. */
private fun routeOf(value: JsonElement?): List<Pair<Double, Double>>? {
    val points = value as? JsonArray ?: return null
    if (points.size !in 1..20) return null
    return points.map { item ->
        val pair = item as? JsonArray ?: return null
        if (pair.size != 2) return null
        val (lat, lon) = pair.map { number ->
            (number as? JsonPrimitive)?.takeIf { !it.isString }?.content?.toDoubleOrNull()?.takeIf { it.isFinite() } ?: return null
        }
        if (lat !in -90.0..90.0 || lon !in -180.0..180.0) return null
        lat to lon
    }
}

fun parseOperatorCommand(value: JsonElement?): OperatorCommand? {
    val record = value as? JsonObject ?: return null
    return when (record.text("t")) {
        "stop" -> StopCommand(record.sequence(), soft = record.bool("soft") == true)
        "auto" -> {
            val id = record.text("id")?.takeIf { it.length in 1..64 } ?: return null
            val n = record.sequence() ?: return null
            when (val action = record.text("action")) {
                "pause", "resume" -> AutoCommand(action, id, n)
                "start" -> {
                    val speed = record.num("speed") ?: return null
                    if (speed < 1) return null
                    // A route that cannot be read must not turn into something else.
                    if ("route" in record) {
                        val route = routeOf(record["route"]) ?: return null
                        return AutoCommand(action, id, n, clampDrive(speed), route = route)
                    }
                    val seconds = record.num("seconds") ?: return null
                    if (seconds < 1) return null
                    AutoCommand(action, id, n, clampDrive(speed), seconds.coerceAtMost(3_600.0).toInt())
                }
                else -> null
            }
        }
        "eye" -> {
            val use = record.text("use")
            if (use != null && use !in setOf("off", "watch", "brake")) return null
            val height = record.num("heightCm")?.toInt()?.coerceIn(3, 150)
            if (use == null && height == null) null else EyeCommand(use, height)
        }
        "watch" -> WatchCommand
        "drive" -> {
            val l = record.num("l") ?: return null
            val r = record.num("r") ?: return null
            DriveCommand(clampDrive(l), clampDrive(r), record.sequence())
        }
        "cam" -> record.text("facing")?.takeIf { it == "front" || it == "back" }?.let { CamCommand(it) }
        "quality" -> record.text("level")?.takeIf { it == "thumb" || it == "full" }?.let { QualityCommand(it) }
        "mic" -> record.bool("on")?.let { MicCommand(it) }
        "torch" -> record.bool("on")?.let { TorchCommand(it) }
        "ping" -> record.num("ts")?.let { PingCommand(it.toLong()) }
        "board_search" -> BoardSearchCommand
        "board_release" -> BoardReleaseCommand
        "board" -> record.text("id")?.uppercase()?.takeIf { BLE_ADDRESS.matches(it) }?.let { BoardCommand(it) }
        else -> null
    }
}

private fun jsonObject(vararg pairs: Pair<String, String>): JsonObject =
    JsonObject(pairs.associate { (key, value) -> key to JsonPrimitive(value) })

private fun JsonObject.text(key: String): String? {
    val primitive = this[key] as? JsonPrimitive ?: return null
    return if (primitive.isString) primitive.content else null
}

private fun JsonObject.num(key: String): Double? {
    val primitive = this[key] as? JsonPrimitive ?: return null
    if (primitive.isString) return null
    return primitive.doubleOrNull?.takeIf { it.isFinite() }
}

/** The optional "n" of drive and stop: a whole number of 0 or more, or null. */
private fun JsonObject.sequence(): Long? {
    val value = num("n") ?: return null
    if (value < 0 || value != kotlin.math.floor(value) || value > MAX_SEQUENCE) return null
    return value.toLong()
}

/** 2^53: the largest whole number a browser counts exactly. */
private const val MAX_SEQUENCE = 9_007_199_254_740_992.0

private fun JsonObject.bool(key: String): Boolean? {
    val primitive = this[key] as? JsonPrimitive ?: return null
    if (primitive.isString) return null
    return primitive.booleanOrNull
}
