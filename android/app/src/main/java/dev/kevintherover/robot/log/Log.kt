package dev.kevintherover.robot.log

/**
 * The same calls as android.util.Log, which also reach the log files on the phone (see
 * KevinLog). Logcat needs a cable and forgets; the files are still there after a drive.
 * Import this one instead of android.util.Log.
 */
object Log {
    /** Where entries go besides logcat. Set once at app start; must return at once. */
    @Volatile var sink: ((level: String, tag: String, text: String, error: Throwable?) -> Unit)? = null

    fun i(tag: String, text: String) {
        android.util.Log.i(tag, text)
        sink?.invoke("i", tag, text, null)
    }

    fun w(tag: String, text: String, error: Throwable? = null) {
        android.util.Log.w(tag, text, error)
        sink?.invoke("w", tag, text, error)
    }

    fun e(tag: String, text: String, error: Throwable? = null) {
        android.util.Log.e(tag, text, error)
        sink?.invoke("e", tag, text, error)
    }
}
