package dev.kevintherover.robot.vision

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class EyeWorkerTest {
    private var now = 1_000L
    private var cost = 50L
    private var fails = false
    private val jobs = ArrayDeque<Runnable>()

    private val eye = object : Eye {
        override val name = "test"
        override val width = 2
        override val height = 2
        override fun look(picture: EyePicture): GroundMap? {
            now += cost
            if (fails) throw IllegalStateException("model")
            return GroundMap(2, 2, Array(4) { Ground.Free })
        }
    }
    private val worker = EyeWorker(eye, { jobs.addLast(it) }, { now }, { 0.0 })

    private fun show(at: Long = now) = worker.look(at, true) { EyePicture(2, 2, ByteArray(12)) }
    private fun work() = jobs.removeFirst().run()

    @Test
    fun looksAtTheNewestAndNeverQueues() {
        assertTrue(worker.wants(now))
        show()
        assertFalse("busy", worker.wants(now + 10_000))
        show()
        assertEquals(1, jobs.size)
        val taken = now
        work()
        assertEquals("the time of the picture, not of the answer", taken, worker.view!!.atMs)
    }

    @Test
    fun aSlowPhoneLooksLessOften() {
        assertEquals(200L, worker.intervalMs)
        cost = 400
        show()
        work()
        assertEquals(800L, worker.intervalMs)
        assertFalse(worker.wants(now))
        assertTrue(worker.wants(now + 800))
        worker.thermal = "moderate"
        assertEquals(1_600L, worker.intervalMs)
    }

    @Test
    fun aBrokenModelSeesNothingAndGivesUp() {
        show()
        work()
        assertNotNull(worker.view)
        fails = true
        repeat(5) {
            now += 10_000
            assertTrue(worker.wants(now))
            show()
            work()
            assertNull("an old view must not stay", worker.view)
        }
        assertFalse(worker.wants(now + 100_000))
    }

    @Test
    fun aPictureThatFailsDoesNotLockIt() {
        worker.look(now, true) { throw IllegalStateException("frame") }
        assertTrue(worker.wants(now + 1_000))
    }
}
