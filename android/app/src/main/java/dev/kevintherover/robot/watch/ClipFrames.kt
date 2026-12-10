package dev.kevintherover.robot.watch

import java.nio.ByteBuffer

/**
 * One camera picture kept for a clip: I420, planes packed without padding (Y, then U,
 * then V). The array is reused through a pool, so [width] and [height] can change.
 */
class ClipFrame(capacity: Int) {
    var data = ByteArray(capacity)
        private set
    var width = 0
        private set
    var height = 0
        private set
    /** Clockwise degrees the picture must turn to stand upright. */
    var rotation = 0

    val chromaWidth: Int get() = (width + 1) / 2
    val chromaHeight: Int get() = (height + 1) / 2
    val uOffset: Int get() = width * height
    val vOffset: Int get() = uOffset + chromaWidth * chromaHeight

    fun resize(width: Int, height: Int) {
        val needed = i420Size(width, height)
        if (data.size < needed) data = ByteArray(needed)
        this.width = width
        this.height = height
    }
}

fun i420Size(width: Int, height: Int): Int = width * height + 2 * ((width + 1) / 2) * ((height + 1) / 2)

/** Copies [width] x [height] bytes of a plane with row [stride] into [dst], packed. */
fun packPlane(src: ByteBuffer, stride: Int, width: Int, height: Int, dst: ByteArray, dstOffset: Int) {
    val view = src.duplicate()
    for (row in 0 until height) {
        view.position(row * stride)
        view.get(dst, dstOffset + row * width, width)
    }
}

/**
 * Writes a packed plane into an encoder's input plane, which may have padded rows
 * ([rowStride]) and interleaved chroma ([pixelStride] 2 for NV12/NV21). Only this plane's
 * bytes are written, so the other chroma plane sharing the memory is left alone.
 */
fun writePlane(
    src: ByteArray,
    srcOffset: Int,
    width: Int,
    height: Int,
    dst: ByteBuffer,
    rowStride: Int,
    pixelStride: Int,
) {
    val view = dst.duplicate()
    if (pixelStride == 1) {
        for (row in 0 until height) {
            view.position(row * rowStride)
            view.put(src, srcOffset + row * width, width)
        }
        return
    }
    for (row in 0 until height) {
        val rowStart = row * rowStride
        val from = srcOffset + row * width
        for (col in 0 until width) view.put(rowStart + col * pixelStride, src[from + col])
    }
}

/**
 * The size frames are scaled to for motion and clips: the longer side at most [maxSide],
 * the shape kept, both sides even (the encoder and I420 chroma want even sizes).
 */
fun watchSize(width: Int, height: Int, maxSide: Int = 640): Pair<Int, Int> {
    val longer = maxOf(width, height)
    if (longer <= maxSide) return (width and 1.inv()).coerceAtLeast(2) to (height and 1.inv()).coerceAtLeast(2)
    val w = (width.toLong() * maxSide / longer).toInt() and 1.inv()
    val h = (height.toLong() * maxSide / longer).toInt() and 1.inv()
    return w.coerceAtLeast(2) to h.coerceAtLeast(2)
}
