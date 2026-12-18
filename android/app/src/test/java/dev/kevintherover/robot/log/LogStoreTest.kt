package dev.kevintherover.robot.log

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.rules.TemporaryFolder
import java.io.File
import java.util.zip.ZipFile

class LogStoreTest {
    @get:Rule
    val folder = TemporaryFolder()

    private val noon = 1_797_598_800_000L

    @Test
    fun linesAreOnDiskAtOnce() {
        val store = LogStore(folder.root)
        store.append("events", "one", noon)
        store.append("events", "two", noon)
        assertEquals("one\ntwo\n", folder.root.listFiles()!!.single().readText())
    }

    @Test
    fun eachDriveGetsItsOwnFileEvenInTheSameSecond() {
        val store = LogStore(folder.root)
        store.append("drive", "a", noon)
        store.close("drive")
        store.append("drive", "b", noon)
        val stamp = logStamp(noon)
        assertEquals(setOf("drive-$stamp.jsonl", "drive-$stamp-2.jsonl"), folder.root.list()!!.toSet())
    }

    @Test
    fun theOldestFilesGoWhenTheFolderIsFull() {
        val line = "x".repeat(99)
        val store = LogStore(folder.root, maxBytes = 5_000, maxFileBytes = 1_000)
        repeat(200) { index -> store.append("events", "$index $line".take(99), noon + index * 1_000L) }
        val files = folder.root.listFiles()!!
        assertTrue("${files.sumOf { it.length() }}", files.sumOf { it.length() } <= 5_000)
        assertTrue(files.all { it.length() <= 1_000 })
        val text = files.joinToString("") { it.readText() }
        assertTrue("the newest line stays", "199 x" in text)
        assertFalse("the oldest line goes", text.lines().any { it.startsWith("0 x") })
    }

    @Test
    fun picksFilesWrittenSince() {
        val store = LogStore(folder.root)
        File(folder.root, "drive-old.jsonl").apply { writeText("old\n"); setLastModified(noon - 100_000) }
        File(folder.root, "drive-new.jsonl").apply { writeText("new\n"); setLastModified(noon) }
        assertEquals(listOf("drive-new.jsonl"), store.files(noon - 1_000).map { it.name })
        assertEquals(listOf("drive-old.jsonl", "drive-new.jsonl"), store.files(null).map { it.name })
    }

    @Test
    fun packsWhatIsThereAndSkipsWhatIsGone() {
        val here = folder.newFile("events-1.jsonl").apply { writeText("line\n") }
        val target = File(folder.root, "out.zip")
        zipLogs(listOf(here, File(folder.root, "gone.jsonl")), "Kevin 1.0\n", target)
        ZipFile(target).use { zip ->
            assertEquals(listOf("about.txt", "events-1.jsonl"), zip.entries().toList().map { it.name })
            assertEquals("line\n", zip.getInputStream(zip.getEntry("events-1.jsonl")).reader().readText())
        }
    }
}
