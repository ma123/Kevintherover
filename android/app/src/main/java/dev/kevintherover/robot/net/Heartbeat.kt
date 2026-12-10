package dev.kevintherover.robot.net

import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.os.BatteryManager
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.postgrest.postgrest
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/** Battery percent and whether it is on the charger, from the sticky broadcast; null if unknown. */
fun batteryNow(context: Context): Pair<Int, Boolean>? {
    val sticky = context.registerReceiver(null, IntentFilter(Intent.ACTION_BATTERY_CHANGED)) ?: return null
    val level = sticky.getIntExtra(BatteryManager.EXTRA_LEVEL, -1)
    val scale = sticky.getIntExtra(BatteryManager.EXTRA_SCALE, -1)
    if (level < 0 || scale <= 0) return null
    val status = sticky.getIntExtra(BatteryManager.EXTRA_STATUS, -1)
    val charging = status == BatteryManager.BATTERY_STATUS_CHARGING || status == BatteryManager.BATTERY_STATUS_FULL
    return (level * 100) / scale to charging
}

/**
 * "This camera is alive": the server marks the time, battery and charger. A camera that
 * stops sending these is reported offline to its owner (if they asked), and one off the
 * charger for a while is reported too. See the camera_heartbeat migration.
 */
suspend fun sendHeartbeat(client: SupabaseClient, battery: Int?, charging: Boolean?) {
    client.postgrest.rpc(
        "camera_heartbeat",
        buildJsonObject {
            put("p_battery", battery)
            put("p_charging", charging)
        },
    )
}
