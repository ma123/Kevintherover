package dev.kevintherover.robot.log

import android.app.ActivityManager
import android.app.Application
import android.app.ApplicationExitInfo
import android.content.Context
import android.os.Build
import dev.kevintherover.robot.BuildConfig
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.util.concurrent.Callable
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

/**
 * The phone's own logs, in files/logs: events (every [Log] call), drives (10 lines a second
 * while the wheels turn), and crashes. They stay on the phone until somebody shares them
 * from its screen or downloads them in mission control.
 *
 * Writing happens on one low-priority thread. Callers only hand over a line: when the disk
 * is slow, lines are dropped and counted, and driving never waits.
 */
object KevinLog {
    private const val EVENTS = "events"
    private const val DRIVE = "drive"
    private const val MAX_WAITING = 2_000
    private const val OLD_ZIP_MS = 60 * 60_000L
    private const val LAST_EXIT = "last-exit"
    private const val TAG = "Kevin"

    private val writer = Executors.newSingleThreadExecutor { task ->
        Thread(task, "kevin-log").apply {
            isDaemon = true
            priority = Thread.MIN_PRIORITY
        }
    }
    private val waiting = AtomicInteger(0)
    private val dropped = AtomicInteger(0)
    private val repeats = RepeatFilter()

    private lateinit var app: Application
    /** Made and used on the writer thread. */
    private var store: LogStore? = null

    /** First thing at app start, so a crash while starting is logged too. */
    fun start(application: Application) {
        app = application
        val dir = logDir()
        submit { store = LogStore(dir) }
        Log.sink = { level, tag, text, error -> event(level, tag, text, error) }
        catchCrashes(dir)
        Log.i(TAG, "app started: ${about().lines().filter { it.isNotBlank() }.joinToString(", ")}")
        submit { logLastExits() }
    }

    private fun event(level: String, tag: String, text: String, error: Throwable?) {
        val now = System.currentTimeMillis()
        submit {
            val lost = dropped.getAndSet(0)
            if (lost > 0) write(EVENTS, EventLine(now, "w", TAG, "log: $lost lines dropped, the disk was too slow"))
            for (line in repeats.pass(eventLine(now, level, tag, text, error))) write(EVENTS, line)
        }
    }

    fun drive(line: DriveLine) = submit {
        store?.append(DRIVE, LogJson.encodeToString(DriveLine.serializer(), line), line.ts)
    }

    /** The drive is over; the next one gets a file of its own. */
    fun endDrive() = submit { store?.close(DRIVE) }

    private fun write(stream: String, line: EventLine) {
        store?.append(stream, LogJson.encodeToString(EventLine.serializer(), line), line.ts)
    }

    private fun submit(task: () -> Unit) {
        if (waiting.incrementAndGet() > MAX_WAITING) {
            waiting.decrementAndGet()
            dropped.incrementAndGet()
            return
        }
        writer.execute {
            waiting.decrementAndGet()
            // A full disk must not take the robot down, and logging it would only loop.
            try {
                task()
            } catch (error: Exception) {
                android.util.Log.e(TAG, "log write failed", error)
            }
        }
    }

    /**
     * Packs the logs of the last [hours] (null: all) into a zip in the cache folder, or
     * returns null when there are none.
     */
    suspend fun export(hours: Int?): File? = withContext(Dispatchers.IO) {
        val since = hours?.let { System.currentTimeMillis() - it * 3_600_000L }
        // On the writer thread, after every line handed over so far.
        val files = writer.submit(Callable { store?.files(since).orEmpty() }).get(10, TimeUnit.SECONDS)
        if (files.isEmpty()) return@withContext null
        val out = File(app.cacheDir, "logs").apply { mkdirs() }
        // Zips of earlier shares; a fresh one may still be on its way out.
        val old = System.currentTimeMillis() - OLD_ZIP_MS
        out.listFiles().orEmpty().filter { it.lastModified() < old }.forEach { it.delete() }
        val zip = synchronized(this@KevinLog) {
            freshFile(out, "kevin-logs-${logStamp(System.currentTimeMillis())}", "zip").apply { createNewFile() }
        }
        try {
            zipLogs(files, about(), zip)
            zip
        } catch (error: Exception) {
            zip.delete()
            throw error
        }
    }

    private fun about(): String = """
        Kevin ${BuildConfig.VERSION_NAME} (${BuildConfig.VERSION_CODE})
        ${Build.MANUFACTURER} ${Build.MODEL}
        Android ${Build.VERSION.RELEASE} (API ${Build.VERSION.SDK_INT})
    """.trimIndent() + "\n"

    private fun logDir() = File(app.filesDir, "logs")

    /** Writes the stack trace on the dying thread, then lets Android end the app as usual. */
    private fun catchCrashes(dir: File) {
        val before = Thread.getDefaultUncaughtExceptionHandler()
        Thread.setDefaultUncaughtExceptionHandler { thread, error ->
            try {
                val now = System.currentTimeMillis()
                dir.mkdirs()
                freshFile(dir, "crash-${logStamp(now)}", "txt")
                    .writeText("${about()}\nthread ${thread.name}\n\n${redact(error.stackTraceToString())}")
                // The lines just before the crash are the ones that explain it.
                writer.submit { }.get(1, TimeUnit.SECONDS)
            } catch (ignored: Throwable) {
                // Nothing more can be done here.
            } finally {
                before?.uncaughtException(thread, error)
            }
        }
    }

    /** Why Android ended the app before: also native crashes, freezes, and low memory. */
    private fun logLastExits() {
        if (Build.VERSION.SDK_INT < 30) return
        val prefs = app.getSharedPreferences("kevin-log", Context.MODE_PRIVATE)
        val seen = prefs.getLong(LAST_EXIT, 0L)
        val manager = app.getSystemService(ActivityManager::class.java) ?: return
        val exits = manager.getHistoricalProcessExitReasons(null, 0, 10)
            .filter { it.timestamp > seen }
            .sortedBy { it.timestamp }
        for (exit in exits) {
            val detail = exit.description?.let { ": $it" }.orEmpty()
            Log.i(TAG, "app ended at ${logStamp(exit.timestamp)} UTC by ${exitName(exit.reason)}$detail")
        }
        exits.lastOrNull()?.let { prefs.edit().putLong(LAST_EXIT, it.timestamp).apply() }
    }

    private fun exitName(reason: Int): String = when (reason) {
        ApplicationExitInfo.REASON_ANR -> "a freeze (ANR)"
        ApplicationExitInfo.REASON_CRASH -> "a crash"
        ApplicationExitInfo.REASON_CRASH_NATIVE -> "a native crash"
        ApplicationExitInfo.REASON_LOW_MEMORY -> "low memory"
        ApplicationExitInfo.REASON_EXCESSIVE_RESOURCE_USAGE -> "too much battery or memory use"
        ApplicationExitInfo.REASON_USER_REQUESTED -> "the user"
        ApplicationExitInfo.REASON_USER_STOPPED -> "a stopped user"
        ApplicationExitInfo.REASON_PERMISSION_CHANGE -> "a permission change"
        ApplicationExitInfo.REASON_SIGNALED -> "a signal"
        ApplicationExitInfo.REASON_EXIT_SELF -> "itself"
        else -> "reason $reason"
    }
}
