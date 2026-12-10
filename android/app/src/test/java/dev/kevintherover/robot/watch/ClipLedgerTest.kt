package dev.kevintherover.robot.watch

import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File

class ClipLedgerTest {
    @get:Rule
    val temp = TemporaryFolder()

    private val day = 24L * 60 * 60 * 1_000

    @Test
    fun oldClipsAreDueOldestFirst() {
        val ledger = ClipLedger(File(temp.root, "uploaded.txt"))
        ledger.add("r/b.mp4", 2 * day)
        ledger.add("r/a.mp4", 1 * day)
        ledger.add("r/new.mp4", 9 * day)
        assertEquals(listOf("r/a.mp4", "r/b.mp4"), ledger.due(10 * day, 7 * day))
        assertEquals(listOf("r/a.mp4"), ledger.due(10 * day, 7 * day, limit = 1))
    }

    @Test
    fun itSurvivesARestart() {
        val file = File(temp.root, "uploaded.txt")
        ClipLedger(file).apply {
            add("r/a.mp4", 1)
            add("r/b.mp4", 2)
            remove(listOf("r/a.mp4"))
        }
        val again = ClipLedger(file)
        assertEquals(1, again.size)
        assertEquals(listOf("r/b.mp4"), again.due(10, 0))
    }

    @Test
    fun brokenLinesAreSkipped() {
        val file = File(temp.root, "uploaded.txt")
        file.writeText("r/a.mp4 5\ngarbage\nr/b.mp4 x\n\n")
        assertEquals(1, ClipLedger(file).size)
    }
}
