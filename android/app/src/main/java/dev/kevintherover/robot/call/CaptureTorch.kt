package dev.kevintherover.robot.call

import android.hardware.camera2.CameraCaptureSession
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraDevice
import android.hardware.camera2.CaptureRequest
import android.os.Handler
import android.util.Range
import android.view.Surface
import dev.kevintherover.robot.log.Log
import org.webrtc.Camera2Capturer
import org.webrtc.CameraEnumerationAndroid

/**
 * Turns the flash of a camera that WebRTC is streaming into a lamp.
 *
 * While the camera is open, CameraManager.setTorchMode() is refused, and the WebRTC
 * capturer has no torch switch. So this reaches into its running capture session and
 * repeats the same request it built, with FLASH_MODE_TORCH (or OFF) added. A new session
 * (format change, camera switch) starts without the lamp; the caller sets it again on
 * the session's first frame.
 *
 * The field names are those of org.webrtc.CameraCapturer and Camera2Session, kept by
 * proguard-rules.pro. If a WebRTC update renames them, this returns false and logs.
 */
internal object CaptureTorch {
    private const val TAG = "Kevin"

    /** True when the request was handed to the camera thread. */
    fun apply(capturer: Camera2Capturer, on: Boolean): Boolean {
        return try {
            val session = field(capturer, "currentSession") ?: return false
            val handler = field(capturer, "cameraThreadHandler") as? Handler ?: return false
            handler.post { applyOnCameraThread(session, on) }
        } catch (error: Exception) {
            Log.e(TAG, "torch: capturer not reachable", error)
            false
        }
    }

    private fun applyOnCameraThread(session: Any, on: Boolean) {
        try {
            val capture = field(session, "captureSession") as? CameraCaptureSession ?: return
            val device = field(session, "cameraDevice") as? CameraDevice ?: return
            val surface = field(session, "surface") as? Surface ?: return
            val format = field(session, "captureFormat") as? CameraEnumerationAndroid.CaptureFormat
            val fpsUnit = field(session, "fpsUnitFactor") as? Int ?: 1
            val characteristics = field(session, "cameraCharacteristics") as? CameraCharacteristics

            // The same request Camera2Session builds, plus the flash.
            val builder = device.createCaptureRequest(CameraDevice.TEMPLATE_RECORD)
            if (format != null && fpsUnit > 0) {
                builder.set(
                    CaptureRequest.CONTROL_AE_TARGET_FPS_RANGE,
                    Range(format.framerate.min / fpsUnit, format.framerate.max / fpsUnit),
                )
            }
            builder.set(CaptureRequest.CONTROL_AE_MODE, CaptureRequest.CONTROL_AE_MODE_ON)
            builder.set(CaptureRequest.CONTROL_AE_LOCK, false)
            if (characteristics != null) {
                stabilize(builder, characteristics)
                focus(builder, characteristics)
            }
            builder.set(
                CaptureRequest.FLASH_MODE,
                if (on) CaptureRequest.FLASH_MODE_TORCH else CaptureRequest.FLASH_MODE_OFF,
            )
            builder.addTarget(surface)
            capture.setRepeatingRequest(builder.build(), null, null)
        } catch (error: Exception) {
            // The session may have closed between the post and now; the next one starts dark.
            Log.e(TAG, "torch: request failed", error)
        }
    }

    private fun stabilize(builder: CaptureRequest.Builder, characteristics: CameraCharacteristics) {
        val optical = characteristics.get(CameraCharacteristics.LENS_INFO_AVAILABLE_OPTICAL_STABILIZATION)
        if (optical?.contains(CaptureRequest.LENS_OPTICAL_STABILIZATION_MODE_ON) == true) {
            builder.set(CaptureRequest.LENS_OPTICAL_STABILIZATION_MODE, CaptureRequest.LENS_OPTICAL_STABILIZATION_MODE_ON)
            builder.set(CaptureRequest.CONTROL_VIDEO_STABILIZATION_MODE, CaptureRequest.CONTROL_VIDEO_STABILIZATION_MODE_OFF)
            return
        }
        val video = characteristics.get(CameraCharacteristics.CONTROL_AVAILABLE_VIDEO_STABILIZATION_MODES)
        if (video?.contains(CaptureRequest.CONTROL_VIDEO_STABILIZATION_MODE_ON) == true) {
            builder.set(CaptureRequest.CONTROL_VIDEO_STABILIZATION_MODE, CaptureRequest.CONTROL_VIDEO_STABILIZATION_MODE_ON)
            builder.set(CaptureRequest.LENS_OPTICAL_STABILIZATION_MODE, CaptureRequest.LENS_OPTICAL_STABILIZATION_MODE_OFF)
        }
    }

    private fun focus(builder: CaptureRequest.Builder, characteristics: CameraCharacteristics) {
        val modes = characteristics.get(CameraCharacteristics.CONTROL_AF_AVAILABLE_MODES) ?: return
        if (modes.contains(CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_VIDEO)) {
            builder.set(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_VIDEO)
        }
    }

    /** Reads a private field, looking through the superclasses (currentSession lives in CameraCapturer). */
    private fun field(target: Any, name: String): Any? {
        var type: Class<*>? = target.javaClass
        while (type != null) {
            val current: Class<*> = type
            val found = runCatching { current.getDeclaredField(name) }.getOrNull()
            if (found != null) {
                found.isAccessible = true
                return found.get(target)
            }
            type = current.superclass
        }
        throw NoSuchFieldException(name)
    }
}
