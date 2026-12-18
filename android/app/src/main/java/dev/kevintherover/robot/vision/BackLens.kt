package dev.kevintherover.robot.vision

import android.content.Context
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraManager
import dev.kevintherover.robot.log.Log
import kotlin.math.max

/** What the long side of the main back camera covers, in degrees, or null when Android does not say. */
fun backLensFov(context: Context): Double? = try {
    val manager = context.getSystemService(CameraManager::class.java)
    // The first back camera is the main one, and the one calls use.
    manager.cameraIdList.map { manager.getCameraCharacteristics(it) }
        .firstOrNull { it.get(CameraCharacteristics.LENS_FACING) == CameraCharacteristics.LENS_FACING_BACK }
        ?.let { lens ->
            val sensor = lens.get(CameraCharacteristics.SENSOR_INFO_PHYSICAL_SIZE)
            val focal = lens.get(CameraCharacteristics.LENS_INFO_AVAILABLE_FOCAL_LENGTHS)?.firstOrNull()
            if (sensor == null || focal == null) null
            else lensFov(max(sensor.width, sensor.height).toDouble(), focal.toDouble())
        }
} catch (error: Exception) {
    Log.w("Kevin", "back lens unknown", error)
    null
}
