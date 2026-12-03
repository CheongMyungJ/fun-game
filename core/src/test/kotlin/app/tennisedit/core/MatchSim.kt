package app.tennisedit.core

import kotlin.math.abs
import kotlin.math.exp
import kotlin.math.pow
import kotlin.random.Random

/**
 * 실제 경기에 가까운 소리를 흉내 낸다. 타구음만 있는 이상적인 소리가 아니라,
 * 감지를 헷갈리게 하는 소리를 함께 넣는다.
 *
 *  - 공이 땅에 튀는 소리(타구 직전, 가까운 쪽은 꽤 크게 들린다)
 *  - 서브 전에 공을 땅에 튀기는 소리
 *  - 포인트가 끝난 뒤 공을 주워 넘겨주는 타구
 *  - 옆 코트 타구음
 *
 * 크기는 가까운 쪽 선수의 타구음을 0dB로 본 상대값이다.
 */
class SoundLevels(
    val name: String,
    val nearBounce: Double,
    val farHit: Double,
    val farBounce: Double,
    val dribble: Double,
    val feedNear: Double,
    val feedFar: Double,
    val neighbor: Double,
) {
    companion object {
        /** 보통의 경우: 먼 쪽 타구는 작게, 가까운 쪽 바운드는 그보다 조금 크게 들린다. */
        val TYPICAL = SoundLevels("보통", nearBounce = -15.0, farHit = -18.0, farBounce = -28.0, dribble = -12.0, feedNear = -6.0, feedFar = -21.0, neighbor = -24.0)

        /** 먼 쪽 타구와 바운드까지 크게 녹음된 경우. */
        val LOUD = SoundLevels("크게 녹음", nearBounce = -9.0, farHit = -10.0, farBounce = -20.0, dribble = -7.0, feedNear = -4.0, feedFar = -13.0, neighbor = -22.0)

        /** 먼 쪽 소리가 거의 안 들리는 경우. */
        val QUIET = SoundLevels("작게 녹음", nearBounce = -21.0, farHit = -27.0, farBounce = -36.0, dribble = -18.0, feedNear = -8.0, feedFar = -30.0, neighbor = -30.0)

        val ALL = listOf(TYPICAL, LOUD, QUIET)
    }
}

class TruePoint(val shots: List<Double>, val nearShots: Int) {
    val start get() = shots.first()
    val end get() = shots.last()
}

class MatchSim(val levels: SoundLevels, seed: Int, points: Int = 40, val sampleRate: Int = 16000) {
    private val rnd = Random(seed)
    val truePoints = ArrayList<TruePoint>()

    /** 타구가 아닌데 타구처럼 들릴 수 있는 소리(바운드, 공 튀기기)의 시각. */
    val bounceTimes = ArrayList<Double>()

    /** 포인트 밖에서 공을 넘겨주는 타구의 시각. */
    val feedTimes = ArrayList<Double>()
    val samples: FloatArray

    private class Event(val t: Double, val db: Double, val decay: Double)

    private val events = ArrayList<Event>()

    private fun uniform(a: Double, b: Double) = a + rnd.nextDouble() * (b - a)
    private fun jitter(db: Double, spread: Double = 3.0) = db + uniform(-spread, spread)

    private fun hit(t: Double, db: Double) {
        events.add(Event(t, db, 0.015))
    }

    private fun bounce(t: Double, db: Double) {
        events.add(Event(t, db, 0.02))
        bounceTimes.add(t)
    }

    init {
        var t = 8.0
        repeat(points) {
            val nearServes = rnd.nextBoolean()
            if (nearServes) {
                // 서브 전에 공 튀기기
                val n = rnd.nextInt(2, 6)
                val spacing = uniform(0.45, 0.6)
                repeat(n) {
                    bounce(t, jitter(levels.dribble, 2.0))
                    t += spacing
                }
                t += uniform(1.3, 2.1)
            } else {
                t += 1.0
            }

            val shotCount = when (rnd.nextInt(100)) {
                in 0..9 -> 1
                in 10..24 -> 2
                in 25..39 -> 3
                in 40..54 -> 4
                in 55..74 -> rnd.nextInt(5, 7)
                in 75..91 -> rnd.nextInt(7, 11)
                else -> rnd.nextInt(11, 17)
            }
            val shots = ArrayList<Double>()
            var nearShots = 0
            for (k in 0 until shotCount) {
                val near = (k % 2 == 0) == nearServes
                if (k > 0) {
                    val flight = if (rnd.nextInt(10) == 0) uniform(2.2, 2.8) else uniform(1.2, 2.0)
                    t += flight
                    // 발리가 아니면 치기 직전에 공이 튄다.
                    if (rnd.nextInt(10) != 0) bounce(t - uniform(0.35, 0.7), jitter(if (near) levels.nearBounce else levels.farBounce))
                }
                hit(t, if (near) jitter(if (k == 0) 2.0 else 0.0) else jitter(levels.farHit))
                shots.add(t)
                if (near) nearShots++
            }
            truePoints.add(TruePoint(shots, nearShots))

            // 마지막 공이 떨어지는 소리
            val lastNear = (shotCount - 1) % 2 == 0 == nearServes
            if (rnd.nextInt(3) != 0) bounce(t + uniform(1.0, 1.6), jitter(if (lastNear) levels.farBounce else levels.nearBounce))

            // 포인트 사이: 공을 주워 넘겨준다.
            val pause = uniform(10.0, 24.0)
            repeat(rnd.nextInt(0, 6)) {
                val ft = t + uniform(3.0, pause - 3.0)
                val near = rnd.nextBoolean()
                hit(ft, jitter(if (near) levels.feedNear else levels.feedFar))
                feedTimes.add(ft)
                bounce(ft + uniform(1.0, 1.4), jitter(if (near) levels.farBounce else levels.nearBounce))
            }
            t += pause
        }

        // 옆 코트
        var n = 3.0
        while (n < t) {
            hit(n, jitter(levels.neighbor, 4.0))
            n += uniform(2.0, 5.0)
        }

        samples = FloatArray(((t + 5.0) * sampleRate).toInt())
        for (i in samples.indices) samples[i] = (rnd.nextFloat() - 0.5f) * 0.004f
        for (e in events) {
            val amp = 0.5 * 10.0.pow(e.db / 20.0)
            val start = (e.t * sampleRate).toInt()
            val len = (0.12 * sampleRate).toInt()
            for (i in 0 until len) {
                val idx = start + i
                if (idx < 0 || idx >= samples.size) break
                samples[idx] += ((rnd.nextFloat() - 0.5f) * 2 * amp * exp(-i / (e.decay * sampleRate))).toFloat()
            }
        }
    }

    fun envelope(): Envelope = EnvelopeBuilder(sampleRate).apply { addMono(samples) }.build()

    /** 감지 결과를 정답과 견준 성적. */
    class Score(
        /** 가까운 쪽 타구가 두 번 이상 있어 찾을 수 있어야 하는 포인트 수. */
        val findable: Int,
        /** 그중 한 구간에 온전히, 그 포인트만 담긴 것. */
        val clean: Int,
        /** 두 포인트 이상이 한 구간에 붙어 버린 구간 수. */
        val merged: Int,
        /** 포인트가 하나도 없는데 편집본에 들어간 구간 수. */
        val falseRallies: Int,
        /** 온전히 찾은 포인트에서 타구 수가 틀린 정도의 평균. */
        val countError: Double,
        /** 센 타구 중 바운드 소리에 맞춰 올라간 것의 비율. */
        val ticksOnBounce: Double,
        /** 온전히 찾은 포인트에서 앞뒤로 더 들어간 시간(초)의 평균. */
        val extraSeconds: Double,
    ) {
        override fun toString() = "찾을 포인트 %d, 온전히 %d, 붙음 %d, 가짜 %d, 타구수 오차 %.2f, 바운드에 올라감 %.0f%%, 군더더기 %.1f초"
            .format(findable, clean, merged, falseRallies, countError, ticksOnBounce * 100, extraSeconds)
    }

    fun score(result: DetectionResult): Score {
        val kept = result.rallies.filter { it.included }
        fun pointsIn(r: Rally) = truePoints.filter { p -> p.shots.any { it * 1000 >= r.startMs && it * 1000 <= r.endMs } }

        var merged = 0
        var falseRallies = 0
        for (r in kept) {
            val inside = pointsIn(r)
            if (inside.size >= 2) merged++
            if (inside.isEmpty()) falseRallies++
        }

        val findable = truePoints.filter { it.nearShots >= 2 }
        var clean = 0
        var countErrorSum = 0.0
        var ticks = 0
        var ticksOnBounce = 0
        var extra = 0.0
        for (p in findable) {
            val r = kept.firstOrNull { it.startMs <= p.start * 1000 + 200 && it.endMs >= p.end * 1000 - 200 } ?: continue
            if (pointsIn(r).size != 1) continue
            clean++
            countErrorSum += abs(r.shotCount - p.shots.size)
            extra += (p.start - r.startMs / 1000.0) + (r.endMs / 1000.0 - p.end)
            for (s in r.shotTimesMs) {
                val st = s / 1000.0
                ticks++
                val nearHit = p.shots.any { abs(it - st) < 0.25 }
                val nearBounce = bounceTimes.any { abs(it - st) < 0.12 }
                if (nearBounce && !nearHit) ticksOnBounce++
            }
        }
        return Score(
            findable = findable.size,
            clean = clean,
            merged = merged,
            falseRallies = falseRallies,
            countError = if (clean > 0) countErrorSum / clean else 0.0,
            ticksOnBounce = if (ticks > 0) ticksOnBounce.toDouble() / ticks else 0.0,
            extraSeconds = if (clean > 0) extra / clean else 0.0,
        )
    }
}
