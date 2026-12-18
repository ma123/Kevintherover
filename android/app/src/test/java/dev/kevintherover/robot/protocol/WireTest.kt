package dev.kevintherover.robot.protocol

import kotlinx.serialization.json.Json
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.encodeToJsonElement
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class WireTest {
    private val session = "6b1e0b3a-1c2d-4e5f-8a9b-0c1d2e3f4a5b"

    @Test
    fun parsesOfferAndCandidate() {
        val offer = parseSignal(Json.parseToJsonElement("""{"type":"offer","session":"$session","sdp":"v=0"}"""))
        assertTrue(offer is OfferSignal)
        assertEquals("v=0", (offer as OfferSignal).sdp)

        val candidate = parseSignal(
            Json.parseToJsonElement(
                """{"type":"candidate","session":"$session","from":"operator","candidate":"candidate:1","sdpMid":"0","sdpMLineIndex":0}""",
            ),
        )
        assertTrue(candidate is CandidateSignal)
        assertEquals("operator", (candidate as CandidateSignal).from)
        assertEquals(0, candidate.sdpMLineIndex)
    }

    @Test
    fun readsABoardPick() {
        assertEquals(
            BoardCommand("AA:BB:CC:DD:EE:0F"),
            parseOperatorCommand(Json.parseToJsonElement("""{"t":"board","id":"aa:bb:cc:dd:ee:0f"}""")),
        )
        assertNull(parseOperatorCommand(Json.parseToJsonElement("""{"t":"board","id":"not-an-address"}""")))
        assertNull(parseOperatorCommand(Json.parseToJsonElement("""{"t":"board"}""")))
        assertEquals(BoardSearchCommand, parseOperatorCommand(Json.parseToJsonElement("""{"t":"board_search"}""")))
        assertEquals(BoardReleaseCommand, parseOperatorCommand(Json.parseToJsonElement("""{"t":"board_release"}""")))
    }

    @Test
    fun readsTheLamp() {
        assertEquals(TorchCommand(true), parseOperatorCommand(Json.parseToJsonElement("""{"t":"torch","on":true}""")))
        assertEquals(TorchCommand(false), parseOperatorCommand(Json.parseToJsonElement("""{"t":"torch","on":false}""")))
        assertNull(parseOperatorCommand(Json.parseToJsonElement("""{"t":"torch","on":"yes"}""")))
        assertNull(parseOperatorCommand(Json.parseToJsonElement("""{"t":"torch"}""")))
    }

    @Test
    fun leavesTheLampOutWithoutAFlash() {
        val media = MediaSample("back", "full", true, 20, 900, 24, 1280, 720, 0.0)
        assertFalse("torch" in ProtocolJson.encodeToJsonElement(media).jsonObject)
        val lit = ProtocolJson.encodeToJsonElement(media.copy(torch = true)).jsonObject
        assertEquals(true, lit["torch"]?.jsonPrimitive?.booleanOrNull)
    }

    @Test
    fun readsTakeoverAndBusy() {
        val takeover = parseSignal(
            Json.parseToJsonElement("""{"type":"offer","session":"$session","sdp":"v=0","takeover":true}"""),
        ) as OfferSignal
        assertTrue(takeover.takeover)
        val plain = parseSignal(
            Json.parseToJsonElement("""{"type":"offer","session":"$session","sdp":"v=0","takeover":"true"}"""),
        ) as OfferSignal
        assertFalse(plain.takeover)

        val busy = signalJson(ByeSignal(session, "busy"))
        assertEquals("busy", busy["reason"]?.jsonPrimitive?.content)
        assertEquals(ByeSignal(session, "busy"), parseSignal(busy))
        assertNull(signalJson(ByeSignal(session))["reason"])
        assertEquals(ByeSignal(session), parseSignal(Json.parseToJsonElement("""{"type":"bye","session":"$session","reason":"nope"}""")))
    }

    @Test
    fun rejectsASessionThatIsNotAUuid() {
        assertNull(parseSignal(Json.parseToJsonElement("""{"type":"bye","session":"nope"}""")))
        assertNull(parseSignal(Json.parseToJsonElement("""{"type":"offer","session":"$session"}""")))
    }

    @Test
    fun clampsDriveAndKeepsOtherCommands() {
        val drive = parseOperatorCommand(Json.parseToJsonElement("""{"t":"drive","l":140,"r":-3.2}"""))
        assertEquals(DriveCommand(100, -3), drive)
        assertEquals(
            QualityCommand("thumb"),
            parseOperatorCommand(Json.parseToJsonElement("""{"t":"quality","level":"thumb"}""")),
        )
        assertNull(parseOperatorCommand(Json.parseToJsonElement("""{"t":"cam","facing":"side"}""")))
        assertEquals(0, clampDrive(Double.NaN))
    }

    @Test
    fun readsTheOptionalSequenceOfDriveAndStop() {
        assertEquals(
            DriveCommand(10, 20, n = 42),
            parseOperatorCommand(Json.parseToJsonElement("""{"t":"drive","l":10,"r":20,"n":42}""")),
        )
        assertEquals(StopCommand(n = 43), parseOperatorCommand(Json.parseToJsonElement("""{"t":"stop","n":43}""")))
        assertEquals(StopCommand(), parseOperatorCommand(Json.parseToJsonElement("""{"t":"stop"}""")))
        // A number that is not a whole count is ignored, the command still works.
        assertEquals(
            DriveCommand(10, 20),
            parseOperatorCommand(Json.parseToJsonElement("""{"t":"drive","l":10,"r":20,"n":1.5}""")),
        )
        assertEquals(StopCommand(), parseOperatorCommand(Json.parseToJsonElement("""{"t":"stop","n":"7"}""")))
        assertEquals(StopCommand(), parseOperatorCommand(Json.parseToJsonElement("""{"t":"stop","n":-1}""")))
    }

    @Test
    fun telemetryOmitsGroupsThePhoneDoesNotHave() {
        val json = telemetryJson(TelemetryMessage(ts = 10, uptimeS = 4))
        assertEquals("telemetry", json["t"]?.jsonPrimitive?.content)
        assertEquals(4L, json["uptimeS"]?.jsonPrimitive?.content?.toLong())
        assertFalse(json.containsKey("gps"))
        assertFalse(json.containsKey("phone"))
    }

    @Test
    fun answerJsonUsesTheSignalShape() {
        val json = signalJson(AnswerSignal(session, "v=0"))
        assertEquals("answer", json["type"]?.jsonPrimitive?.content)
        assertEquals(session, json["session"]?.jsonPrimitive?.content)
        assertEquals("v=0", json["sdp"]?.jsonPrimitive?.content)
        assertNull(json["from"]?.jsonPrimitive?.booleanOrNull)
    }

    @Test
    fun parsesModes() {
        assertEquals("camera", parseMode(Json.parseToJsonElement("""{"mode":"camera"}""")))
        assertEquals("robot", parseMode(Json.parseToJsonElement("""{"mode":"robot"}""")))
        assertNull(parseMode(Json.parseToJsonElement("""{"mode":"drone"}""")))
        assertNull(parseMode(Json.parseToJsonElement("""{"type":"wake"}""")))
        assertNull(parseMode(null))
    }

    @Test
    fun parsesPowerCommands() {
        assertEquals("wake", parsePower(Json.parseToJsonElement("""{"type":"wake"}""")))
        assertEquals("standby", parsePower(Json.parseToJsonElement("""{"type":"standby"}""")))
        assertEquals("off", parsePower(Json.parseToJsonElement("""{"type":"off"}""")))
        assertNull(parsePower(Json.parseToJsonElement("""{"type":"reboot"}""")))
        assertNull(parsePower(Json.parseToJsonElement("\"wake\"")))
    }

    @Test
    fun readsAutoCommands() {
        fun parse(text: String) = parseOperatorCommand(Json.parseToJsonElement(text))
        assertEquals(
            AutoCommand("start", "a", 7, speed = 40, seconds = 10),
            parse("""{"t":"auto","action":"start","id":"a","n":7,"speed":40,"seconds":10}"""),
        )
        assertEquals(AutoCommand("pause", "b", 8), parse("""{"t":"auto","action":"pause","id":"b","n":8}"""))
        assertEquals(StopCommand(n = 9, soft = true), parse("""{"t":"stop","n":9,"soft":true}"""))
        assertEquals(WatchCommand, parse("""{"t":"watch"}"""))
        // Without a number a late start could not be told from a new one.
        assertNull(parse("""{"t":"auto","action":"start","id":"a","speed":40,"seconds":10}"""))
        assertNull(parse("""{"t":"auto","action":"start","id":"a","n":7}"""))
        assertNull(parse("""{"t":"auto","action":"start","id":"a","n":7,"speed":-5,"seconds":10}"""))
        assertNull(parse("""{"t":"auto","action":"dance","id":"a","n":7}"""))
    }

    @Test
    fun readsARouteOrRefusesAllOfIt() {
        fun parse(route: String) = parseOperatorCommand(
            Json.parseToJsonElement("""{"t":"auto","action":"start","id":"a","n":7,"speed":40,"seconds":5,"route":$route}"""),
        )
        assertEquals(
            AutoCommand("start", "a", 7, speed = 40, route = listOf(48.32 to 17.55, 48.33 to -17.0)),
            parse("[[48.32,17.55],[48.33,-17]]"),
        )
        // Never falls back to driving straight for 5 seconds.
        for (bad in listOf("[]", "null", "5", "[[48.3]]", "[[91,17]]", "[[48,17],[48,181]]", "[[\"48\",17]]", "[[48,17,1]]",
            List(21) { "[48,17]" }.toString())) {
            assertNull(bad, parse(bad))
        }
    }

    @Test
    fun readsEyeSettings() {
        fun parse(text: String) = parseOperatorCommand(Json.parseToJsonElement(text))
        assertEquals(EyeCommand("brake", null), parse("""{"t":"eye","use":"brake"}"""))
        assertEquals(EyeCommand(null, 150), parse("""{"t":"eye","heightCm":900}"""))
        assertNull(parse("""{"t":"eye","use":"drive"}"""))
        assertNull(parse("""{"t":"eye"}"""))
    }
}
