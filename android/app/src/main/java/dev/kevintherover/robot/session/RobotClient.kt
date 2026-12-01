package dev.kevintherover.robot.session

import android.content.Context
import dev.kevintherover.robot.BuildConfig
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.auth.Auth
import io.github.jan.supabase.auth.auth
import io.github.jan.supabase.auth.status.SessionStatus
import io.github.jan.supabase.createSupabaseClient
import io.github.jan.supabase.postgrest.Postgrest
import io.github.jan.supabase.realtime.Realtime
import io.github.jan.supabase.realtime.RealtimeProtocolVersion
import io.ktor.client.engine.okhttp.OkHttp

data class AppSecrets(
    val supabaseUrl: String,
    val supabaseAnonKey: String,
    val webBaseUrl: String,
) {
    val ready: Boolean =
        (supabaseUrl.startsWith("https://") || supabaseUrl.startsWith("http://")) &&
            supabaseAnonKey.isNotEmpty() &&
            (webBaseUrl.startsWith("https://") || webBaseUrl.startsWith("http://"))

    companion object {
        fun fromBuild(): AppSecrets = AppSecrets(
            supabaseUrl = BuildConfig.SUPABASE_URL.trim().trimEnd('/'),
            supabaseAnonKey = BuildConfig.SUPABASE_ANON_KEY.trim(),
            webBaseUrl = BuildConfig.WEB_BASE_URL.trim().trimEnd('/'),
        )
    }
}

fun createRobotClient(context: Context, secrets: AppSecrets): SupabaseClient {
    return createSupabaseClient(secrets.supabaseUrl, secrets.supabaseAnonKey) {
        httpEngine = OkHttp.create()
        install(Auth) {
            sessionManager = PrefsSessionManager(context.applicationContext)
            autoLoadFromStorage = true
            autoSaveToStorage = true
            alwaysAutoRefresh = true
        }
        install(Postgrest)
        install(Realtime) {
            // Protocol 2.0.0 (the supabase-kt default) sends broadcasts as binary frames.
            // Those never reached the browser, so the operator never got the answer or the
            // phone's ICE candidates. 1.0.0 sends plain JSON, the same as supabase-js.
            vsn = RealtimeProtocolVersion.V1
        }
    }
}

/**
 * Reuses the stored anonymous user. A failed refresh must not create a second phone,
 * because that would orphan the robot row.
 */
suspend fun ensureRobotSession(client: SupabaseClient) {
    client.auth.awaitInitialization()
    when (client.auth.sessionStatus.value) {
        is SessionStatus.Authenticated -> Unit
        is SessionStatus.NotAuthenticated -> client.auth.signInAnonymously()
        is SessionStatus.RefreshFailure -> client.auth.refreshCurrentSession()
        SessionStatus.Initializing -> client.auth.awaitInitialization()
    }
    if (client.auth.currentSessionOrNull() == null) {
        error("no session")
    }
}
