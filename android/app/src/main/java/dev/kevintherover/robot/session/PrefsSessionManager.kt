package dev.kevintherover.robot.session

import android.content.Context
import io.github.jan.supabase.auth.SessionManager
import io.github.jan.supabase.auth.exception.NoSessionFoundException
import io.github.jan.supabase.auth.user.UserSession
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

/**
 * Keeps the phone's anonymous session on disk so a reboot does not mint a new robot.
 * encodeDefaults stays on: UserSession restores wrong if defaulted fields are dropped.
 */
class PrefsSessionManager(context: Context) : SessionManager {
    private val prefs = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
    private val json = Json {
        encodeDefaults = true
        ignoreUnknownKeys = true
    }

    // commit, not apply: a refresh replaces the refresh token on the server at once.
    // If Android stops the app before an apply() reaches disk, the next start
    // refreshes with the old token, which is refused, and the session is lost.
    override suspend fun saveSession(session: UserSession) {
        val raw = json.encodeToString(session)
        withContext(Dispatchers.IO) { prefs.edit().putString(KEY, raw).commit() }
    }

    override suspend fun loadSession(): UserSession {
        val raw = prefs.getString(KEY, null) ?: throw NoSessionFoundException()
        return json.decodeFromString(raw)
    }

    override suspend fun deleteSession() {
        prefs.edit().remove(KEY).apply()
    }

    private companion object {
        const val PREFS = "kevin-robot-session"
        const val KEY = "session"
    }
}
