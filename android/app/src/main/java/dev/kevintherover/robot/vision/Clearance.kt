package dev.kevintherover.robot.vision

import kotlin.math.abs
import kotlin.math.atan
import kotlin.math.tan

/** How the camera sits on the robot. */
data class CameraRig(
    /** Lens above the ground, in metres. */
    val height: Double = DEFAULT_HEIGHT_M,
    /** What the long side of the picture covers, in degrees. */
    val longFov: Double = DEFAULT_FOV,
) {
    companion object {
        const val DEFAULT_HEIGHT_M = 0.20
        const val DEFAULT_FOV = 65.0
    }
}

/** Free metres on the ground in front of him, at most [Clearance.FAR_M]. atMs: when the picture was taken. */
data class View(val left: Double, val center: Double, val right: Double, val atMs: Long)

/** The long side's angle from the lens data Android gives: the sensor's width and the focal length. */
fun lensFov(sensorLongMm: Double, focalMm: Double): Double? {
    if (sensorLongMm <= 0 || focalMm <= 0) return null
    return Math.toDegrees(2 * atan(sensorLongMm / (2 * focalMm))).takeIf { it in 30.0..130.0 }
}

/**
 * Turns the model's map into metres. A cell on the ground is seen at an angle below the
 * horizon, and with the lens height that angle is a distance. An obstacle stands on the
 * ground, so its lowest blocked cell says how far it is.
 */
object Clearance {
    const val FAR_M = 8.0
    /** Half of Kevin's width and a hand on each side. */
    const val HALF_LANE_M = 0.25
    /** The lanes beside it, for going around later. */
    const val SIDE_M = 0.85
    /** This share of a lane's cells in one row makes it blocked: one wrong cell does not. */
    private const val BLOCKED_SHARE = 0.25

    /** pitch: degrees the camera looks down, as in MotionSample; up is negative. */
    fun measure(map: GroundMap, portrait: Boolean, pitch: Double, rig: CameraRig, atMs: Long): View {
        // The picture is 16:9 whatever the model's own input shape is.
        val long = tan(Math.toRadians(rig.longFov / 2))
        val short = long * 9 / 16
        val (halfHeight, halfWidth) = if (portrait) long to short else short to long
        val free = doubleArrayOf(FAR_M, FAR_M, FAR_M)
        val found = booleanArrayOf(false, false, false)
        // From the bottom, the nearest ground, upwards.
        for (row in map.rows - 1 downTo 0) {
            val below = atan(((row + 0.5) / map.rows * 2 - 1) * halfHeight)
            val angle = Math.toRadians(pitch) + below
            if (angle <= 0.0) break
            val distance = rig.height / tan(angle)
            if (distance < 0 || distance >= FAR_M) break
            val cells = IntArray(3)
            val blocked = IntArray(3)
            for (col in 0 until map.cols) {
                val side = distance * ((col + 0.5) / map.cols * 2 - 1) * halfWidth
                val lane = when {
                    abs(side) <= HALF_LANE_M -> 1
                    abs(side) > SIDE_M -> continue
                    side < 0 -> 0
                    else -> 2
                }
                cells[lane] += 1
                if (map[col, row].blocks) blocked[lane] += 1
            }
            for (lane in 0..2) {
                if (found[lane] || blocked[lane] == 0) continue
                if (blocked[lane] >= cells[lane] * BLOCKED_SHARE) {
                    found[lane] = true
                    free[lane] = distance
                }
            }
            if (found.all { it }) break
        }
        return View(free[0], free[1], free[2], atMs)
    }
}

/** What the pilot does with the view. */
enum class EyeUse(val wire: String) {
    Off("off"),
    /** Sees, shows, and logs; drives as if blind. How a new model has to start. */
    Watch("watch"),
    /** Slows down and stops in front of what it sees. */
    Brake("brake"),
    ;

    companion object {
        fun of(wire: String?): EyeUse? = entries.find { it.wire == wire }
    }
}
