package app.tennisedit.core

import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.log10
import kotlin.math.roundToInt
import kotlin.math.sin

/**
 * 소리 크기 곡선. 일정한 길이의 프레임마다 고역(타구음이 몰려 있는 대역) 에너지를 dB로 담는다.
 */
class Envelope(val db: FloatArray, val frameSeconds: Double) {
    val size: Int get() = db.size
    val durationSeconds: Double get() = size * frameSeconds

    fun timeMs(frame: Int): Long = (frame * frameSeconds * 1000.0).roundToInt().toLong()
}

/**
 * PCM 오디오를 조금씩 받아 [Envelope]를 만든다.
 * 한 시간짜리 영상도 메모리에 통째로 올리지 않도록 프레임 에너지만 남긴다.
 *
 * 저역(바람, 차 소리, 목소리의 기본음)은 1kHz 고역 통과 필터로 걸러낸다.
 */
class EnvelopeBuilder(val sampleRate: Int) {
    private val frameLength: Int = (sampleRate * FRAME_SECONDS).roundToInt().coerceAtLeast(1)
    val frameSeconds: Double = frameLength.toDouble() / sampleRate

    // RBJ 바이쿼드 고역 통과 필터 계수
    private val b0: Double
    private val b1: Double
    private val b2: Double
    private val a1: Double
    private val a2: Double
    private var x1 = 0.0
    private var x2 = 0.0
    private var y1 = 0.0
    private var y2 = 0.0

    private var acc = 0.0
    private var accCount = 0

    private var frames = FloatArray(1 shl 14)
    private var frameCount = 0

    init {
        val w0 = 2.0 * PI * HIGH_PASS_HZ / sampleRate
        val alpha = sin(w0) / (2.0 * 0.7071)
        val cosW0 = cos(w0)
        val a0 = 1.0 + alpha
        b0 = (1.0 + cosW0) / 2.0 / a0
        b1 = -(1.0 + cosW0) / a0
        b2 = (1.0 + cosW0) / 2.0 / a0
        a1 = -2.0 * cosW0 / a0
        a2 = (1.0 - alpha) / a0
    }

    /** 지금까지 받은 오디오 길이(초). */
    val secondsSoFar: Double get() = frameCount * frameSeconds

    /** 모노 샘플 하나(-1..1)를 넣는다. */
    fun addSample(x: Double) {
        val y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
        x2 = x1
        x1 = x
        y2 = y1
        y1 = y
        acc += y * y
        accCount++
        if (accCount == frameLength) {
            pushFrame((10.0 * log10(acc / frameLength + 1e-12)).toFloat())
            acc = 0.0
            accCount = 0
        }
    }

    fun addMono(samples: FloatArray, offset: Int = 0, length: Int = samples.size) {
        for (i in offset until offset + length) addSample(samples[i].toDouble())
    }

    /** 16비트 인터리브 PCM을 채널 평균으로 모노로 만들어 넣는다. */
    fun addPcm16(samples: ShortArray, length: Int, channels: Int) {
        val ch = channels.coerceAtLeast(1)
        var i = 0
        while (i + ch <= length) {
            var sum = 0
            for (c in 0 until ch) sum += samples[i + c]
            addSample(sum / (ch * 32768.0))
            i += ch
        }
    }

    /** 32비트 float 인터리브 PCM을 넣는다. */
    fun addPcmFloat(samples: FloatArray, length: Int, channels: Int) {
        val ch = channels.coerceAtLeast(1)
        var i = 0
        while (i + ch <= length) {
            var sum = 0f
            for (c in 0 until ch) sum += samples[i + c]
            addSample((sum / ch).toDouble())
            i += ch
        }
    }

    private fun pushFrame(v: Float) {
        if (frameCount == frames.size) frames = frames.copyOf(frames.size * 2)
        frames[frameCount++] = v
    }

    fun build(): Envelope = Envelope(frames.copyOf(frameCount), frameSeconds)

    companion object {
        const val FRAME_SECONDS = 0.008
        const val HIGH_PASS_HZ = 1000.0
    }
}
