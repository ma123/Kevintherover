package dev.kevintherover.robot.net

import dev.kevintherover.robot.protocol.MODE_CAMERA
import dev.kevintherover.robot.protocol.MODE_ROBOT
import io.github.jan.supabase.SupabaseClient
import io.github.jan.supabase.postgrest.postgrest
import io.github.jan.supabase.postgrest.query.Columns
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

@Serializable
data class RegisterRow(
    @SerialName("robot_id") val robotId: String,
    @SerialName("pair_code") val pairCode: String? = null,
    val paired: Boolean,
)

/** [deviceKey] lets a phone that lost its session keep its robot. See DeviceKey. */
suspend fun registerDevice(client: SupabaseClient, deviceKey: String, name: String = "Kevin"): RegisterRow {
    val rows = client.postgrest.rpc(
        "register_device",
        buildJsonObject {
            put("p_name", name)
            put("p_device_key", deviceKey)
        },
    ).decodeList<RegisterRow>()
    return rows.firstOrNull() ?: error("register_device returned nothing")
}

@Serializable
private data class ModeRow(val mode: String)

/** The mode the owner picked in mission control: "robot" or "camera". */
suspend fun fetchRobotMode(client: SupabaseClient, robotId: String): String? =
    client.postgrest.from("robots")
        .select(Columns.list("mode")) {
            filter { eq("id", robotId) }
        }
        .decodeList<ModeRow>()
        .firstOrNull()
        ?.mode
        ?.takeIf { it == MODE_ROBOT || it == MODE_CAMERA }
