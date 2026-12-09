package dev.kevintherover.robot.session

import android.content.Context
import java.security.SecureRandom

/**
 * The phone's own key: 32 random bytes as 64 hex characters, made once.
 *
 * Kept apart from the session on purpose. When a refresh is refused, supabase-kt
 * deletes the session and the phone signs in as a new anonymous user. This key
 * survives that, and register_device() uses it to give the new user the same
 * robot (owner, name, trips) instead of a new one that needs pairing again.
 *
 * Gone only with the app's data, like the session. The server keeps its sha256.
 */
object DeviceKey {
    private const val PREFS = "kevin-device"
    private const val KEY = "device_key"
    private val shape = Regex("^[0-9a-f]{64}$")

    @Synchronized
    fun get(context: Context): String {
        val prefs = context.applicationContext.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        prefs.getString(KEY, null)?.takeIf { shape.matches(it) }?.let { return it }
        val bytes = ByteArray(32).also { SecureRandom().nextBytes(it) }
        val made = bytes.joinToString("") { "%02x".format(it.toInt() and 0xff) }
        // commit, not apply: the key must be on disk before the server learns its hash.
        prefs.edit().putString(KEY, made).commit()
        return made
    }
}
