package dev.kevintherover.robot.call

import dev.kevintherover.robot.log.Log
import dev.kevintherover.robot.protocol.MODE_EVENT
import dev.kevintherover.robot.protocol.POWER_EVENT
import dev.kevintherover.robot.protocol.SIGNAL_EVENT
import dev.kevintherover.robot.protocol.SignalMessage
import dev.kevintherover.robot.protocol.parseMode
import dev.kevintherover.robot.protocol.parsePower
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
    /** "awake" or "standby", published in presence so mission control knows whether to call. */
    power: String,
    /** "wake", "standby", or "off" from mission control. */
    private val onPower: (String) -> Unit,
    /** "robot" or "camera" from mission control. */
    private val onMode: (String) -> Unit = {},
) {
    @Volatile private var power = power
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

    /** Re-tracks presence with the new power state. A rejoin tracks the latest one too. */
    fun setPower(next: String) {
        power = next
        scope.launch {
            val link = channel
            if (!joined || link == null) return@launch
            try {
                link.track(presence())
            } catch (error: Exception) {
                Log.e(TAG, "presence update failed", error)
                onStatus("error")
            }
        }
    }

    private fun presence() = buildJsonObject {
        put("role", "robot")
        put("appVersion", appVersion)
        put("power", power)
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
                link.broadcastFlow(POWER_EVENT).collect { broadcast ->
                    val payload = (broadcast.payload as? BroadcastPayload.Json)?.value
                    val type = parsePower(payload)
                    if (type == null) {
                        Log.w(TAG, "power message I could not read: ${broadcast.payload}")
                        return@collect
                    }
                    onPower(type)
                }
            }
            launch {
                link.broadcastFlow(MODE_EVENT).collect { broadcast ->
                    val mode = parseMode((broadcast.payload as? BroadcastPayload.Json)?.value)
                    if (mode == null) {
                        Log.w(TAG, "mode message I could not read: ${broadcast.payload}")
                        return@collect
                    }
                    onMode(mode)
                }
            }
            launch {
                link.broadcastFlow(SIGNAL_EVENT).collect { broadcast ->
                    val payload = (broadcast.payload as? BroadcastPayload.Json)?.value
                    if (payload == null) {
                        Log.w(TAG, "signal with a non-JSON payload")
                        onStatus("unreadable")
                        return@collect
                    }
                    val message = parseSignal(payload)
                    if (message == null) {
                        Log.w(TAG, "signal I could not parse, ${payload.toString().length} characters")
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
            link.track(presence())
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
