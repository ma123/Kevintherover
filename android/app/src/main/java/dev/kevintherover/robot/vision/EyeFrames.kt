package dev.kevintherover.robot.vision

import java.nio.ByteBuffer

/** One plane of a camera picture. */
class Plane(val data: ByteBuffer, val stride: Int)

/**
 * Turns a camera picture into what a model takes: scaled to [outWidth] x [outHeight], upright
 * ([rotation] clockwise, as WebRTC gives it), and RGB instead of brightness and colour apart.
 */
fun toPicture(
    y: Plane,
    u: Plane,
    v: Plane,
    width: Int,
    height: Int,
    rotation: Int,
    outWidth: Int,
    outHeight: Int,
    reuse: ByteArray? = null,
): EyePicture {
    val size = outWidth * outHeight * 3
    val rgb = reuse?.takeIf { it.size == size } ?: ByteArray(size)
    var at = 0
    for (row in 0 until outHeight) {
        for (col in 0 until outWidth) {
            // Where this upright spot is in the picture as the sensor took it, 0 until 1.
            val across = (col + 0.5f) / outWidth
            val down = (row + 0.5f) / outHeight
            val (sx, sy) = when (rotation) {
                90 -> down to 1 - across
                180 -> 1 - across to 1 - down
                270 -> 1 - down to across
                else -> across to down
            }
            val px = (sx * width).toInt().coerceIn(0, width - 1)
            val py = (sy * height).toInt().coerceIn(0, height - 1)
            val luma = ((y.data.get(py * y.stride + px).toInt() and 0xff) - 16).coerceAtLeast(0) * 298
            val cb = (u.data.get(py / 2 * u.stride + px / 2).toInt() and 0xff) - 128
            val cr = (v.data.get(py / 2 * v.stride + px / 2).toInt() and 0xff) - 128
            rgb[at++] = channel(luma + 409 * cr)
            rgb[at++] = channel(luma - 100 * cb - 208 * cr)
            rgb[at++] = channel(luma + 516 * cb)
        }
    }
    return EyePicture(outWidth, outHeight, rgb)
}

private fun channel(value: Int): Byte = ((value + 128) shr 8).coerceIn(0, 255).toByte()
