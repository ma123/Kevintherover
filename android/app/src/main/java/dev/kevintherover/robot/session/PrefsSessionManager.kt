package dev.kevintherover.robot.session

import android.content.Context
import io.github.jan.supabase.auth.SessionManager
import io.github.jan.supabase.auth.exception.NoSessionFoundException
import io.github.jan.supabase.auth.user.UserSession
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

    override suspend fun saveSession(session: UserSession) {
        prefs.edit().putString(KEY, json.encodeToString(session)).apply()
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
