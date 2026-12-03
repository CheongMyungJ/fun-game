package app.tennisedit.media

import android.content.Context
import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.net.Uri
import app.tennisedit.core.Envelope
import app.tennisedit.core.EnvelopeBuilder
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext
import java.nio.ByteOrder
import kotlin.coroutines.coroutineContext

class NoAudioTrackException : Exception("이 영상에는 소리가 없어 랠리를 찾을 수 없습니다.")

/** 영상의 오디오 트랙을 처음부터 끝까지 디코딩해 소리 크기 곡선을 만든다. */
object AudioAnalyzer {
    private const val TIMEOUT_US = 10_000L

    suspend fun analyze(context: Context, uri: Uri, onProgress: (Float) -> Unit): Envelope =
        withContext(Dispatchers.Default) {
            val extractor = MediaExtractor()
            var codec: MediaCodec? = null
            try {
                extractor.setDataSource(context, uri, null)
                val track = (0 until extractor.trackCount).firstOrNull {
                    extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
                } ?: throw NoAudioTrackException()
                val inputFormat = extractor.getTrackFormat(track)
                extractor.selectTrack(track)
                val durationUs = if (inputFormat.containsKey(MediaFormat.KEY_DURATION)) {
                    inputFormat.getLong(MediaFormat.KEY_DURATION)
                } else {
                    0L
                }

                val decoder = MediaCodec.createDecoderByType(inputFormat.getString(MediaFormat.KEY_MIME)!!)
                codec = decoder
                decoder.configure(inputFormat, null, null, 0)
                decoder.start()

                var sampleRate = inputFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                var channels = inputFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                var pcmEncoding = AudioFormat.ENCODING_PCM_16BIT
                var builder: EnvelopeBuilder? = null
                var shorts = ShortArray(0)
                var floats = FloatArray(0)

                val info = MediaCodec.BufferInfo()
                var inputDone = false
                var outputDone = false
                var lastProgress = -1f

                while (!outputDone) {
                    coroutineContext.ensureActive()
                    if (!inputDone) {
                        val inIndex = decoder.dequeueInputBuffer(TIMEOUT_US)
                        if (inIndex >= 0) {
                            val buffer = decoder.getInputBuffer(inIndex)!!
                            val size = extractor.readSampleData(buffer, 0)
                            if (size < 0) {
                                decoder.queueInputBuffer(inIndex, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
                                inputDone = true
                            } else {
                                decoder.queueInputBuffer(inIndex, 0, size, extractor.sampleTime, 0)
                                extractor.advance()
                            }
                        }
                    }
                    when (val outIndex = decoder.dequeueOutputBuffer(info, TIMEOUT_US)) {
                        MediaCodec.INFO_OUTPUT_FORMAT_CHANGED -> {
                            val f = decoder.outputFormat
                            sampleRate = f.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                            channels = f.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
                            if (f.containsKey(MediaFormat.KEY_PCM_ENCODING)) {
                                pcmEncoding = f.getInteger(MediaFormat.KEY_PCM_ENCODING)
                            }
                        }
                        MediaCodec.INFO_TRY_AGAIN_LATER -> Unit
                        else -> if (outIndex >= 0) {
                            if (info.size > 0) {
                                val out = decoder.getOutputBuffer(outIndex)!!
                                out.position(info.offset)
                                out.limit(info.offset + info.size)
                                out.order(ByteOrder.nativeOrder())
                                val b = builder ?: EnvelopeBuilder(sampleRate).also { builder = it }
                                if (pcmEncoding == AudioFormat.ENCODING_PCM_FLOAT) {
                                    val n = info.size / 4
                                    if (floats.size < n) floats = FloatArray(n)
                                    out.asFloatBuffer().get(floats, 0, n)
                                    b.addPcmFloat(floats, n, channels)
                                } else {
                                    val n = info.size / 2
                                    if (shorts.size < n) shorts = ShortArray(n)
                                    out.asShortBuffer().get(shorts, 0, n)
                                    b.addPcm16(shorts, n, channels)
                                }
                                if (durationUs > 0) {
                                    val p = (info.presentationTimeUs.toFloat() / durationUs).coerceIn(0f, 1f)
                                    if (p - lastProgress >= 0.01f) {
                                        lastProgress = p
                                        onProgress(p)
                                    }
                                }
                            }
                            decoder.releaseOutputBuffer(outIndex, false)
                            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outputDone = true
                        }
                    }
                }
                onProgress(1f)
                (builder ?: EnvelopeBuilder(sampleRate)).build()
            } finally {
                runCatching { codec?.stop() }
                runCatching { codec?.release() }
                runCatching { extractor.release() }
            }
        }
}
