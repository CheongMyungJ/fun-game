package app.tennisedit.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin
import kotlin.random.Random

/** 합성한 소리로 랠리 감지를 검증한다. 실제 코트 녹음과는 다르므로 기본 동작만 확인한다. */
class RallyDetectorTest {
    private val sampleRate = 16000

    private class Scene(val sampleRate: Int, seconds: Double, seed: Int = 7) {
        val rnd = Random(seed)
        val samples = FloatArray((seconds * sampleRate).toInt())

        init {
            // 바닥 소음 + 바람 같은 저역 소리
            for (i in samples.indices) {
                samples[i] = (rnd.nextFloat() - 0.5f) * 0.006f +
                    (0.05 * sin(2 * PI * 80.0 * i / sampleRate)).toFloat()
            }
        }

        /** 타구음: 순간적으로 커졌다가 15ms쯤에 잦아드는 잡음. */
        fun hit(t: Double, amp: Double) {
            val start = (t * sampleRate).toInt()
            val len = (0.12 * sampleRate).toInt()
            for (i in 0 until len) {
                val idx = start + i
                if (idx >= samples.size) break
                val envelope = exp(-i / (0.015 * sampleRate))
                samples[idx] += ((rnd.nextFloat() - 0.5f) * 2 * amp * envelope).toFloat()
            }
        }

        /** 함성처럼 길게 이어지는 큰 소리. */
        fun shout(t: Double, seconds: Double, amp: Double) {
            val start = (t * sampleRate).toInt()
            val len = (seconds * sampleRate).toInt()
            for (i in 0 until len) {
                val idx = start + i
                if (idx >= samples.size) break
                samples[idx] += ((rnd.nextFloat() - 0.5f) * 2 * amp).toFloat()
            }
        }

        /** 가까운 선수(큰 소리)와 먼 선수(작은 소리)가 번갈아 치는 랠리. */
        fun rally(start: Double, shots: Int, nearFirst: Boolean, interval: Double = 1.6) {
            for (k in 0 until shots) {
                val near = (k % 2 == 0) == nearFirst
                val jitter = (rnd.nextDouble() - 0.5) * 0.2
                hit(start + k * interval + jitter, if (near) 0.45 + rnd.nextDouble() * 0.15 else 0.05 + rnd.nextDouble() * 0.03)
            }
        }

        fun envelope(): Envelope = EnvelopeBuilder(sampleRate).apply { addMono(samples) }.build()
    }

    private fun scene(): Scene = Scene(sampleRate, 130.0).apply {
        rally(10.0, 5, nearFirst = true)
        rally(40.0, 4, nearFirst = false)
        hit(70.0, 0.5) // 공을 넘겨주는 한 번의 타구
        shout(80.0, 0.7, 0.4)
        rally(100.0, 11, nearFirst = true)
        // 옆 코트 타구음
        var t = 3.0
        while (t < 128.0) {
            hit(t, 0.04)
            t += 2.3 + rnd.nextDouble() * 1.5
        }
    }

    @Test
    fun findsRalliesAndIgnoresNoise() {
        val result = RallyDetector.detect(scene().envelope())
        val kept = result.rallies.filter { it.included }
        assertEquals("포함된 랠리 수: ${result.rallies}", 3, kept.size)

        val starts = listOf(10.0, 40.0, 100.0)
        val ends = listOf(10.0 + 4 * 1.6, 40.0 + 3 * 1.6, 100.0 + 10 * 1.6)
        for (i in 0 until 3) {
            val r = kept[i]
            assertTrue("랠리 $i 시작 ${r.startMs}", r.startMs / 1000.0 in (starts[i] - 4.5)..(starts[i] - 0.5))
            assertTrue("랠리 $i 끝 ${r.endMs}", r.endMs / 1000.0 in (ends[i] + 1.0)..(ends[i] + 5.5))
        }
        // 옆 코트 소리가 앞뒤에 하나씩 끼어들 수 있어 최대 2까지 더 세는 것은 허용한다.
        assertTrue("타구 수 ${kept[0].shotCount}", kept[0].shotCount in 5..7)
        assertTrue("타구 수 ${kept[1].shotCount}", kept[1].shotCount in 4..6)
        assertTrue("타구 수 ${kept[2].shotCount}", kept[2].shotCount in 11..13)
    }

    @Test
    fun countsShotsExactlyOnQuietCourt() {
        val s = Scene(sampleRate, 60.0)
        s.rally(10.0, 7, nearFirst = true)
        s.rally(35.0, 6, nearFirst = false)
        val kept = RallyDetector.detect(s.envelope()).rallies.filter { it.included }
        assertEquals(listOf(7, 6), kept.map { it.shotCount })
    }

    @Test
    fun singleHitIsListedButExcluded() {
        val result = RallyDetector.detect(scene().envelope())
        val single = result.rallies.filter { !it.included }
        assertTrue("한 번짜리 타구는 후보로만 남는다: $single", single.any { 70_000 in it.startMs..it.endMs })
        assertTrue(single.all { it.strongHits < 2 })
    }

    @Test
    fun sustainedSoundIsNotAHit() {
        val result = RallyDetector.detect(scene().envelope())
        assertTrue(result.hits.filter { it.strong }.none { it.timeMs in 79_900..80_800 })
    }

    @Test
    fun ralliesDoNotOverlap() {
        val s = Scene(sampleRate, 60.0)
        s.rally(5.0, 5, nearFirst = true)
        // 앞 랠리의 마지막 큰 타구에서 6.4초 뒤: 다른 랠리지만 여유 구간이 겹친다.
        s.rally(5.0 + 4 * 1.6 + 6.4, 5, nearFirst = true)
        val rallies = RallyDetector.detect(s.envelope()).rallies
        assertEquals(2, rallies.size)
        assertTrue(rallies[0].endMs <= rallies[1].startMs)
    }

    @Test
    fun excludedCandidateDoesNotTrimRally() {
        val s = Scene(sampleRate, 60.0)
        s.rally(5.0, 5, nearFirst = true, interval = 1.5)
        // 마지막 큰 타구(11초 무렵)에서 6.5초 뒤의 한 번짜리 타구: 별도 후보로만 남아야 한다.
        s.hit(17.5, 0.5)
        val rallies = RallyDetector.detect(s.envelope()).rallies
        assertEquals(2, rallies.size)
        val (rally, single) = rallies
        assertTrue(rally.included)
        assertTrue(!single.included)
        // 랠리의 끝은 마지막 큰 타구 뒤 4초 여유를 그대로 갖는다.
        assertTrue("끝 ${rally.endMs}", rally.endMs in 14_700..15_300)
        assertTrue(single.startMs >= rally.endMs)
        assertTrue(17_500 in single.startMs..single.endMs)
    }

    /** 치기 직전의 바운드는 타구로 세지 않고, 상대의 타구는 바운드가 아닌 실제 타구 시각에 맞춘다. */
    @Test
    fun bouncesAreNotCounted() {
        val s = Scene(sampleRate, 40.0)
        // 가까운 쪽(큰 소리)이 0, 3.2, 6.4, 9.6초에, 먼 쪽(작은 소리)이 그 사이 1.6초마다 친다.
        val start = 10.0
        for (k in 0..6) {
            val t = start + k * 1.6
            val near = k % 2 == 0
            // 치기 0.5초 전에 공이 튄다. 가까운 쪽 바운드는 먼 쪽 타구보다 크게 들린다.
            if (k > 0) s.hit(t - 0.5, if (near) 0.12 else 0.02)
            s.hit(t, if (near) 0.5 else 0.06)
        }
        val rally = RallyDetector.detect(s.envelope()).rallies.single { it.included }
        assertEquals("타구 시각 ${rally.shotTimesMs}", 7, rally.shotCount)
        for (k in 0..6) {
            val expected = ((start + k * 1.6) * 1000).toLong()
            assertTrue("타구 $k: ${rally.shotTimesMs[k]} (기대 $expected)", kotlin.math.abs(rally.shotTimesMs[k] - expected) < 150)
        }
    }

    /** 서브 전에 공을 튀기는 소리는 타구로 세지 않는다. */
    @Test
    fun dribblingBeforeServeIsNotCounted() {
        val s = Scene(sampleRate, 40.0)
        for (k in 0..3) s.hit(8.0 + k * 0.5, 0.2)
        s.rally(11.5, 5, nearFirst = true)
        val rally = RallyDetector.detect(s.envelope()).rallies.single { it.included }
        assertEquals("타구 시각 ${rally.shotTimesMs}", 5, rally.shotCount)
        assertTrue("첫 타구 ${rally.shotTimesMs.first()}", rally.shotTimesMs.first() in 11_300..11_700)
    }

    /** 포인트가 끝나고 살살 넘겨주는 타구 두 번은 랠리가 아니다. */
    @Test
    fun softFeedsAreNotARally() {
        val s = Scene(sampleRate, 60.0)
        s.rally(5.0, 7, nearFirst = true)
        s.hit(26.0, 0.2)
        s.hit(29.0, 0.18)
        s.rally(40.0, 5, nearFirst = true)
        val rallies = RallyDetector.detect(s.envelope()).rallies
        assertEquals("포함된 랠리: $rallies", 2, rallies.count { it.included })
        assertTrue(rallies.any { !it.included && it.startMs < 29_000 && it.endMs > 26_000 })
    }

    /** 랠리가 끝난 뒤 한참 있다가 난 타구는 그 랠리에 붙이지 않는다. */
    @Test
    fun lateHitAfterFastRallyIsSeparate() {
        val s = Scene(sampleRate, 60.0)
        // 가까운 쪽 타구가 2.6초마다 이어지는 빠른 랠리
        s.rally(5.0, 9, nearFirst = true, interval = 1.3)
        val lastNear = 5.0 + 8 * 1.3
        // 5.5초 뒤의 타구: 예전 기준(6초)으로는 같은 랠리로 묶였다.
        s.hit(lastNear + 5.5, 0.5)
        val rallies = RallyDetector.detect(s.envelope()).rallies
        val rally = rallies.first { it.included }
        assertTrue("끝 ${rally.endMs}", rally.endMs < (lastNear + 5.0) * 1000)
        assertEquals(9, rally.shotCount)
    }

    @Test
    fun silenceGivesNothing() {
        val env = EnvelopeBuilder(sampleRate).apply { addMono(FloatArray(sampleRate * 20)) }.build()
        assertTrue(RallyDetector.detect(env).rallies.isEmpty())
    }

    @Test
    fun stereoPcm16MatchesMono() {
        val s = scene()
        val mono = s.envelope()
        val stereo = ShortArray(s.samples.size * 2)
        for (i in s.samples.indices) {
            val v = (s.samples[i] * 32767).toInt().coerceIn(-32768, 32767).toShort()
            stereo[2 * i] = v
            stereo[2 * i + 1] = v
        }
        val env = EnvelopeBuilder(sampleRate).apply { addPcm16(stereo, stereo.size, 2) }.build()
        assertEquals(mono.size, env.size)
        val a = RallyDetector.detect(mono).rallies.filter { it.included }.size
        val b = RallyDetector.detect(env).rallies.filter { it.included }.size
        assertEquals(a, b)
    }
}
