package dev.kevintherover.robot.watch

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ClipWindowTest {
    private val recycled = mutableListOf<Int>()
    private val recorded = mutableListOf<Int>()
    private val window = ClipWindow<Int>(prerollMs = 2_000, clipMs = 10_000, recycle = { recycled += it })
    private val into: (Int, Long) -> Unit = { frame, _ -> recorded += frame }

    /** Frames 0, 1, 2… taken every 100 ms from [fromMs]; the frame number is its time / 100. */
    private fun feed(fromMs: Long, toMs: Long): Boolean {
        var done = false
        var t = fromMs
        while (t <= toMs) {
            done = window.offer((t / 100).toInt(), t, into) || done
            t += 100
        }
        return done
    }

    @Test
    fun idleKeepsOnlyThePreroll() {
        feed(0, 10_000)
        assertTrue(recorded.isEmpty())
        // 2 s back from 10 s, both ends kept: 8.0 … 10.0 s.
        assertEquals(21, window.held)
        assertEquals((0 until 80).toList(), recycled)
    }

    @Test
    fun aClipStartsWithThePrerollAndLastsTenSeconds() {
        feed(0, 10_000)
        assertTrue(window.trigger(10_000, into))
        assertEquals((80..100).toList(), recorded)
        assertEquals(0, window.held)

        // The clip ends 10 s after its first frame (8 s): at 18 s.
        assertFalse(feed(10_100, 17_900))
        assertTrue(window.recording)
        assertTrue(window.offer(180, 18_000, into))
        assertFalse(window.recording)
        assertEquals((80..180).toList(), recorded)
    }

    @Test
    fun aSecondTriggerDuringAClipIsIgnored() {
        feed(0, 1_000)
        assertTrue(window.trigger(1_000, into))
        val first = recorded.toList()
        assertFalse(window.trigger(1_500, into))
        assertEquals(first, recorded)
    }

    @Test
    fun withoutFramesTheClipStartsAtTheTrigger() {
        assertTrue(window.trigger(5_000, into))
        assertTrue(recorded.isEmpty())
        assertFalse(window.offer(1, 14_900, into))
        assertTrue(window.offer(2, 15_000, into))
    }

    @Test
    fun aStalePrerollIsDroppedAtTheTrigger() {
        feed(0, 1_000)
        // The camera was closed for a while; old frames are not part of the new clip.
        window.trigger(60_000, into)
        assertTrue(recorded.isEmpty())
        assertEquals((0..10).toList(), recycled)
    }

    @Test
    fun stopLetsGoOfEverything() {
        feed(0, 1_000)
        window.stop()
        assertEquals(0, window.held)
        assertFalse(window.recording)
        assertEquals((0..10).toList(), recycled)
    }
}
