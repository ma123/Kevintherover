package dev.kevintherover.robot.call

import android.util.Log
import dev.kevintherover.robot.protocol.SIGNAL_EVENT
import dev.kevintherover.robot.protocol.SignalMessage
import dev.kevintherover.robot.protocol.parseSignal
import dev.kevintherover.robot.protocol.robotChannelTopic
import dev.kevintherover.robot.protocol.signalJson
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.realtime.RealtimeChannel
import io.github.jan.supabase.realtime.broadcast.BroadcastPayload
import io.github.jan.supabase.realtime.channel
import io.github.jan.supabase.realtime.realtime
import dev.kevintherover.robot.drive.nextBackoffMs
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineDispatcher
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.collect
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.coroutines.yield
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import java.util.UUID

/**
 * Private channel robot:<id>. Broadcasts do not echo. Presence is tracked so
 * mission control can see the phone before the call starts.
 */
class SignalLink(
    private val supabase: SupabaseClient,
    private val robotId: String,
    private val appVersion: String,
    private val dispatcher: CoroutineDispatcher,
    private val onSignal: (SignalMessage) -> Unit,
    private val onStatus: (String) -> Unit,
) {
    private val scope = CoroutineScope(SupervisorJob() + dispatcher)
    private var channel: RealtimeChannel? = null
    private var joined = false
    private val outbox = ArrayDeque<JsonObject>()

    /**
     * Joins the channel, and keeps trying with 1, 2, 4, 8, then 15 s waits when a join fails,
     * for example on a dead LTE patch at start-up. Once joined, supabase-kt rejoins on its own.
     */
    fun start() {
        scope.launch {
            var attempt = 0
            while (isActive) {
                val link = supabase.channel(robotChannelTopic(robotId)) {
                    isPrivate = true
                    broadcast { receiveOwnBroadcasts = false }
                    presence { key = "robot:${UUID.randomUUID()}" }
                }
                channel = link
                try {
                    join(link) { attempt = 0 }
                } catch (error: CancellationException) {
                    throw error
                } catch (error: Exception) {
                    Log.e(TAG, "signal join failed", error)
                    onStatus("error")
                }
                joined = false
                channel = null
                runCatching { supabase.realtime.removeChannel(link) }
                    .onFailure { Log.e(TAG, "signal cleanup failed", it) }
                delay(nextBackoffMs(attempt))
                attempt += 1
            }
        }
    }

    fun send(message: SignalMessage) {
        val payload = signalJson(message)
        scope.launch {
            val link = channel
            if (!joined || link == null) {
                outbox.addLast(payload)
                // Old candidates are useless after a long outage; keep the newest few.
                while (outbox.size > OUTBOX_LIMIT) outbox.removeFirst()
                return@launch
            }
            deliver(link, payload)
        }
    }

    suspend fun close() {
        val link = channel
        channel = null
        joined = false
        outbox.clear()
        scope.cancel()
        if (link != null) {
            runCatching { supabase.realtime.removeChannel(link) }
                .onFailure { Log.e(TAG, "signal close failed", it) }
        }
    }

    private suspend fun join(link: RealtimeChannel, onJoined: () -> Unit) {
        // One thread so the presence collector registers before subscribe.
        // supabase-kt only enables presence when a collector exists at join time.
        coroutineScope {
            launch { link.presenceChangeFlow().collect { } }
            launch {
                link.broadcastFlow(SIGNAL_EVENT).collect { broadcast ->
                    val payload = (broadcast.payload as? BroadcastPayload.Json)?.value
                    if (payload == null) {
                        Log.w(TAG, "signal with a non-JSON payload: ${broadcast.payload}")
                        onStatus("unreadable")
                        return@collect
                    }
                    val message = parseSignal(payload)
                    if (message == null) {
                        Log.w(TAG, "signal I could not parse: $payload")
                        onStatus("unreadable")
                        return@collect
                    }
                    onSignal(message)
                }
            }
            yield()
            withTimeoutOrNull(JOIN_TIMEOUT_MS) {
                link.subscribe(blockUntilSubscribed = true)
                true
            } ?: error("join timed out")
            joined = true
            Log.i(TAG, "joined ${robotChannelTopic(robotId)}")
            onJoined()
            link.track(
                buildJsonObject {
                    put("role", "robot")
                    put("appVersion", appVersion)
                },
            )
            val queued = ArrayList(outbox)
            outbox.clear()
            for (payload in queued) deliver(link, payload)
            onStatus("joined")
        }
    }

    private suspend fun deliver(link: RealtimeChannel, payload: JsonObject) {
        try {
            link.broadcast(SIGNAL_EVENT, BroadcastPayload.Json(payload))
        } catch (error: Exception) {
            Log.e(TAG, "signal send failed", error)
            onStatus("error")
        }
    }

    private companion object {
        const val TAG = "Kevin"
        const val OUTBOX_LIMIT = 64
        const val JOIN_TIMEOUT_MS = 20_000L
    }
}
