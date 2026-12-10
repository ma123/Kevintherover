package dev.kevintherover.robot.watch

import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import java.io.File

/**
 * Writes one clip: H.264 from the phone's hardware encoder into an MP4 that browsers
 * play. Fed [ClipFrame]s of one size on one thread; [finish] closes the file.
 */
class ClipEncoder(
    file: File,
    val width: Int,
    val height: Int,
    rotation: Int,
    frameRate: Int,
) {
    private val codec: MediaCodec = MediaCodec.createEncoderByType(MIME)
    private val muxer: MediaMuxer = try {
        val format = MediaFormat.createVideoFormat(MIME, width, height).apply {
            setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatYUV420Flexible)
            setInteger(MediaFormat.KEY_BIT_RATE, BIT_RATE)
            setInteger(MediaFormat.KEY_FRAME_RATE, frameRate)
            // A key frame a second: the player can start anywhere without a long wait.
            setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1)
        }
        codec.configure(format, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE)
        MediaMuxer(file.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4).also {
            it.setOrientationHint(((rotation % 360) + 360) % 360)
        }
    } catch (error: Exception) {
        codec.release()
        throw error
    }
    private val info = MediaCodec.BufferInfo()
    private var track = -1
    private var started = false
    private var samples = 0
    private var closed = false

    init {
        try {
            codec.start()
        } catch (error: Exception) {
            codec.release()
            muxer.release()
            throw error
        }
    }

    /** False when the frame was dropped: a different size, or the encoder was busy. */
    fun encode(frame: ClipFrame, ptsUs: Long): Boolean {
        if (closed || frame.width != width || frame.height != height) return false
        var index = codec.dequeueInputBuffer(INPUT_WAIT_US)
        if (index < 0) {
            drain(endOfStream = false)
            index = codec.dequeueInputBuffer(INPUT_WAIT_US)
            if (index < 0) return false
        }
        val image = codec.getInputImage(index)
        if (image == null) {
            codec.queueInputBuffer(index, 0, 0, ptsUs, 0)
            return false
        }
        val planes = image.planes
        val y = planes[0]
        val u = planes[1]
        val v = planes[2]
        val data = frame.data
        writePlane(data, 0, width, height, y.buffer, y.rowStride, y.pixelStride)
        writePlane(data, frame.uOffset, frame.chromaWidth, frame.chromaHeight, u.buffer, u.rowStride, u.pixelStride)
        writePlane(data, frame.vOffset, frame.chromaWidth, frame.chromaHeight, v.buffer, v.rowStride, v.pixelStride)
        codec.queueInputBuffer(index, 0, i420Size(width, height), ptsUs, 0)
        samples++
        drain(endOfStream = false)
        return true
    }

    /** Ends the clip. True when the file holds video; otherwise it should be deleted. */
    fun finish(lastPtsUs: Long): Boolean {
        if (closed) return false
        closed = true
        var ok = false
        try {
            val index = codec.dequeueInputBuffer(EOS_WAIT_US)
            if (index >= 0) {
                codec.queueInputBuffer(index, 0, 0, lastPtsUs + 1, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                drain(endOfStream = true)
            }
            ok = started && samples > 0
        } finally {
            runCatching { codec.stop() }
            codec.release()
            if (started) ok = runCatching { muxer.stop() }.isSuccess && ok
            runCatching { muxer.release() }
        }
        return ok
    }

    /** Drops the clip without finishing the file. */
    fun abort() {
        if (closed) return
        closed = true
        runCatching { codec.stop() }
        codec.release()
        if (started) runCatching { muxer.stop() }
        runCatching { muxer.release() }
    }

    private fun drain(endOfStream: Boolean) {
        var idle = 0
        while (true) {
            val index = codec.dequeueOutputBuffer(info, if (endOfStream) EOS_WAIT_US else 0L)
            when {
                index == MediaCodec.INFO_TRY_AGAIN_LATER -> {
                    if (!endOfStream || ++idle > EOS_TRIES) return
                }
                index == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                    if (!started) {
                        track = muxer.addTrack(codec.outputFormat)
                        muxer.start()
                        started = true
                    }
                }
                index >= 0 -> {
                    val buffer = codec.getOutputBuffer(index)
                    // The muxer takes the codec config from the output format instead.
                    val config = info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0
                    if (buffer != null && started && !config && info.size > 0) {
                        buffer.position(info.offset)
                        buffer.limit(info.offset + info.size)
                        muxer.writeSampleData(track, buffer, info)
                    }
                    codec.releaseOutputBuffer(index, false)
                    if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) return
                }
            }
        }
    }

    private companion object {
        const val MIME = MediaFormat.MIMETYPE_VIDEO_AVC
        /** About 750 kB for 10 s: clear enough to tell who walked in, cheap to keep. */
        const val BIT_RATE = 600_000
        const val INPUT_WAIT_US = 10_000L
        const val EOS_WAIT_US = 10_000L
        const val EOS_TRIES = 200
    }
}
