package dev.kevintherover.robot.rtc

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class CallMathTest {
    @Test
    fun qualityLevelsMatchTheProtocol() {
        assertEquals(320, captureProfile("thumb").width)
        assertEquals(10, captureProfile("thumb").frameRate)
        assertEquals(150_000, captureProfile("thumb").maxBitrate)
        assertEquals(1280, captureProfile("full").width)
        assertEquals(1_500_000, captureProfile("full").maxBitrate)
        assertEquals(640, FULL_FALLBACK.width)
        assertEquals(24, FULL_FALLBACK.frameRate)
    }

    @Test
    fun videoStatsUseTheRemoteInboundReport() {
        val read = readOutboundVideo(
            listOf(
                StatRecord(type = "outbound-rtp", kind = "video", bytesSent = 125_000.0, framesPerSecond = 9.6, frameWidth = 320.0, frameHeight = 240.0),
                StatRecord(type = "remote-inbound-rtp", kind = "video", roundTripTime = 0.042, fractionLost = 0.012),
                StatRecord(type = "inbound-rtp", kind = "audio", audioLevel = 0.2),
            ),
            previousBytes = 100_000.0,
            previousMs = 0,
            nowMs = 1_000,
        )
        assertEquals(200, read.stats.bitrateKbps)
        assertEquals(10, read.stats.fps)
        assertEquals(320, read.stats.width)
        assertEquals(42, read.stats.rttMs)
        assertEquals(1.2, read.stats.lossPct, 0.01)
        assertEquals(0.2, inboundAudioLevel(listOf(StatRecord(type = "inbound-rtp", kind = "audio", audioLevel = 0.2))), 0.001)
    }

    @Test
    fun twoCamerasAddUpTheBitrateAndReportTheBigPicture() {
        val read = readOutboundVideo(
            listOf(
                StatRecord(type = "outbound-rtp", kind = "video", bytesSent = 50_000.0, framesPerSecond = 15.0, frameWidth = 320.0, frameHeight = 240.0),
                StatRecord(type = "outbound-rtp", kind = "video", bytesSent = 150_000.0, framesPerSecond = 29.6, frameWidth = 1280.0, frameHeight = 720.0),
            ),
            previousBytes = 100_000.0,
            previousMs = 0,
            nowMs = 1_000,
        )
        assertEquals(800, read.stats.bitrateKbps)
        assertEquals(1280, read.stats.width)
        assertEquals(30, read.stats.fps)
        assertEquals(200_000.0, read.bytes, 0.1)
    }

    @Test
    fun candidatesWaitForTheRemoteDescription() {
        val buffer = CandidateBuffer<String>()
        assertNull(buffer.push("a"))
        assertEquals(listOf("a"), buffer.flush())
        assertEquals("b", buffer.push("b"))
        buffer.reset()
        assertNull(buffer.push("c"))
    }
}
