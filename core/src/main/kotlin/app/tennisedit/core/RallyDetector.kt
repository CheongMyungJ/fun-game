package app.tennisedit.core

import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.roundToLong

/** 랠리 감지 설정. */
data class DetectParams(
    /** 1(엄격) ~ 5(느슨). 높을수록 작은 소리도 타구로 인정한다. */
    val sensitivity: Int = DEFAULT_SENSITIVITY,
    /** 큰 타구음 사이가 이 시간(초)보다 벌어지면 다른 랠리로 본다. */
    val maxGapSec: Double = 6.0,
    /** 첫 타구 앞에 붙이는 여유(초). */
    val prePadSec: Double = 2.0,
    /** 마지막 타구 뒤에 붙이는 여유(초). */
    val postPadSec: Double = 2.5,
    /** 큰 타구음이 이 개수 이상이어야 기본으로 편집본에 넣는다. */
    val minStrongHits: Int = 2,
) {
    /** 기준 크기에서 몇 dB 아래까지 "큰 타구음"으로 볼지. */
    val strongRangeDb: Float
        get() = when (sensitivity.coerceIn(1, 5)) {
            1 -> 6f
            2 -> 10f
            3 -> 14f
            4 -> 18f
            else -> 24f
        }

    companion object {
        const val DEFAULT_SENSITIVITY = 3
    }
}

/** 타구음 후보 하나. */
data class Hit(val timeMs: Long, val levelDb: Float, val strong: Boolean)

data class DetectionResult(
    val rallies: List<Rally>,
    val hits: List<Hit>,
    /** 가까운 쪽 선수의 타구음 크기로 추정한 기준값(dB). */
    val referenceDb: Float,
)

/**
 * 소리만으로 랠리 구간을 찾는다.
 *
 * 삼각대를 코트 뒤에 두고 찍으면 가까운 쪽 선수의 타구음이 가장 크게 녹음된다.
 * 먼 쪽 선수의 타구음은 옆 코트 소리와 크기가 비슷해서 믿을 수 없으므로,
 * 큰 타구음만 뼈대로 삼아 랠리를 묶고 작은 타구음은 보조로만 쓴다.
 *
 *  1. 주변보다 갑자기 커졌다가 바로 잦아드는 소리를 타구음 후보로 모은다.
 *  2. 후보 중 가장 큰 축에 드는 것들을 "큰 타구음"으로 고른다.
 *  3. 큰 타구음이 [DetectParams.maxGapSec] 안에 이어지면 하나의 랠리로 묶는다.
 *  4. 큰 타구음 사이마다 먼 쪽 선수의 타구가 한 번 있었다고 보고 타구 수를 센다.
 */
object RallyDetector {
    private const val MIN_PROMINENCE_DB = 8f
    private const val MIN_ATTACK_DB = 6f
    private const val MIN_DECAY_DB = 6f
    private const val WEAK_EXTRA_RANGE_DB = 16f

    private class Candidate(val frame: Int, val timeSec: Double, val level: Float)

    fun detect(env: Envelope, params: DetectParams = DetectParams(), firstId: Int = 1): DetectionResult {
        val candidates = findCandidates(env)
        if (candidates.isEmpty()) return DetectionResult(emptyList(), emptyList(), Float.NaN)

        val reference = referenceLevel(candidates, env.durationSeconds)
        val strongThreshold = reference - params.strongRangeDb
        val weakThreshold = strongThreshold - WEAK_EXTRA_RANGE_DB

        val strong = dedupe(candidates.filter { it.level >= strongThreshold }, 0.25)
        val strongFrames = strong.mapTo(HashSet()) { it.frame }
        val weak = candidates.filter { it.level >= weakThreshold && it.frame !in strongFrames }

        val hits = candidates
            .filter { it.level >= weakThreshold }
            .map { Hit((it.timeSec * 1000).roundToLong(), it.level, it.frame in strongFrames) }

        // 큰 타구음을 시간 간격으로 묶는다.
        val groups = ArrayList<MutableList<Candidate>>()
        for (c in strong) {
            val last = groups.lastOrNull()
            if (last != null && c.timeSec - last.last().timeSec <= params.maxGapSec) last.add(c)
            else groups.add(mutableListOf(c))
        }

        val durationSec = env.durationSeconds
        class Draft(
            var start: Double,
            var end: Double,
            val shots: List<Double>,
            val strongCount: Int,
        )

        val drafts = groups.map { group ->
            // 타구 직후의 바운드나 메아리는 타구로 세지 않는다.
            val nearShots = dedupe(group, 0.9)
            val shots = ArrayList<Double>()
            val first = nearShots.first().timeSec
            val last = nearShots.last().timeSec

            // 먼 쪽 선수의 타구는 가까운 쪽 타구보다 공이 날아오는 시간만큼 앞서거나 뒤선다.
            // 이 랠리의 타구 간격으로 그 시간을 어림해서, 엉뚱한 소리(옆 코트)가 끼어들 틈을 줄인다.
            val flight = if (nearShots.size >= 2) {
                ((last - first) / (nearShots.size - 1) / 2).coerceIn(0.7, 2.5)
            } else {
                1.5
            }
            val slack = if (nearShots.size >= 2) 0.5 else 1.0
            loudestIn(weak, first - flight - slack, first - max(0.4, flight - slack))?.let { shots.add(it.timeSec) }
            for (i in nearShots.indices) {
                val t = nearShots[i].timeSec
                shots.add(t)
                if (i < nearShots.lastIndex) {
                    val next = nearShots[i + 1].timeSec
                    val far = loudestIn(weak, t + 0.4, next - 0.4)?.timeSec ?: ((t + next) / 2)
                    shots.add(far)
                }
            }
            loudestIn(weak, last + max(0.4, flight - slack), last + flight + slack)?.let { shots.add(it.timeSec) }

            val start = min(shots.first() - params.prePadSec, first - params.prePadSec - 1.0)
            val end = max(shots.last() + params.postPadSec, last + params.postPadSec + 1.5)
            Draft(max(0.0, start), min(durationSec, end), shots, nearShots.size)
        }

        // 앞뒤 구간의 여유가 겹칠 때: 둘 다 편집본에 들어가거나 둘 다 빠지면 가운데에서 나누고,
        // 한쪽만 들어가면 빠지는 후보 쪽이 물러난다(후보 때문에 랠리의 앞뒤가 잘리지 않게).
        for (i in 1 until drafts.size) {
            val prev = drafts[i - 1]
            val cur = drafts[i]
            if (cur.start >= prev.end) continue
            val prevKept = prev.strongCount >= params.minStrongHits
            val curKept = cur.strongCount >= params.minStrongHits
            when {
                prevKept == curKept -> {
                    val cut = (prev.shots.last() + cur.shots.first()) / 2
                    prev.end = min(prev.end, cut)
                    cur.start = max(cur.start, cut)
                }
                prevKept -> cur.start = min(prev.end, cur.shots.first())
                else -> prev.end = max(cur.start, prev.shots.last())
            }
        }

        val rallies = drafts.mapIndexed { index, d ->
            Rally(
                id = firstId + index,
                startMs = (d.start * 1000).roundToLong(),
                endMs = (d.end * 1000).roundToLong(),
                shotTimesMs = d.shots.map { (it * 1000).roundToLong() },
                strongHits = d.strongCount,
                included = d.strongCount >= params.minStrongHits,
            )
        }
        return DetectionResult(rallies, hits, reference)
    }

    /** 주변 소리 크기(±1초 중앙값)를 0.2초 간격으로 구한다. */
    private fun background(env: Envelope): FloatArray {
        val db = env.db
        val n = db.size
        val stride = (0.2 / env.frameSeconds).roundToInt().coerceAtLeast(1)
        val half = (1.0 / env.frameSeconds).roundToInt().coerceAtLeast(1)
        val gridSize = (n + stride - 1) / stride
        val grid = FloatArray(gridSize)
        val buf = FloatArray(2 * half / 3 + 2)
        for (g in 0 until gridSize) {
            val center = g * stride
            val from = max(0, center - half)
            val to = min(n - 1, center + half)
            var count = 0
            var j = from
            while (j <= to) {
                buf[count++] = db[j]
                j += 3
            }
            buf.sort(0, count)
            grid[g] = buf[count / 2]
        }
        val bg = FloatArray(n)
        for (i in 0 until n) bg[i] = grid[min(gridSize - 1, (i + stride / 2) / stride)]
        return bg
    }

    private fun findCandidates(env: Envelope): List<Candidate> {
        val db = env.db
        val n = db.size
        val fs = env.frameSeconds
        if (n * fs < 0.5) return emptyList()
        val bg = background(env)

        val peakHalf = (0.04 / fs).roundToInt().coerceAtLeast(1)
        val attackFrames = (0.032 / fs).roundToInt().coerceAtLeast(1)
        val tailFrom = (0.08 / fs).roundToInt().coerceAtLeast(2)
        val tailTo = (0.18 / fs).roundToInt().coerceAtLeast(tailFrom + 1)
        val tailBuf = FloatArray(tailTo - tailFrom + 1)

        val out = ArrayList<Candidate>()
        var i = attackFrames
        while (i < n) {
            val v = db[i]
            if (v - bg[i] < MIN_PROMINENCE_DB) {
                i++
                continue
            }
            // 주변 ±40ms 안에서 가장 큰 프레임만 본다.
            var isPeak = true
            for (j in max(0, i - peakHalf) until i) if (db[j] >= v) {
                isPeak = false
                break
            }
            if (isPeak) for (j in i + 1..min(n - 1, i + peakHalf)) if (db[j] > v) {
                isPeak = false
                break
            }
            if (!isPeak) {
                i++
                continue
            }
            // 갑자기 커졌는가
            var before = Float.MAX_VALUE
            for (j in max(0, i - attackFrames) until i) before = min(before, db[j])
            if (v - before < MIN_ATTACK_DB) {
                i++
                continue
            }
            // 바로 잦아드는가(목소리·함성처럼 길게 이어지는 소리 제외)
            var count = 0
            for (j in i + tailFrom..min(n - 1, i + tailTo)) tailBuf[count++] = db[j]
            if (count >= 3) {
                tailBuf.sort(0, count)
                if (v - tailBuf[count / 2] < MIN_DECAY_DB) {
                    i++
                    continue
                }
            }
            out.add(Candidate(i, i * fs, v))
            i += peakHalf
        }
        return out
    }

    /**
     * 가까운 쪽 선수의 타구음 크기를 추정한다.
     * 영상 1분당 적어도 두 번은 가까운 쪽 선수가 공을 친다고 보고, 그 순위의 크기를 기준으로 삼는다.
     */
    private fun referenceLevel(candidates: List<Candidate>, durationSec: Double): Float {
        val sorted = candidates.map { it.level }.sortedDescending()
        val k = max(1, (durationSec / 60.0 * 2).roundToInt())
        return sorted[min(k, sorted.size) - 1]
    }

    /** [windowSec] 안에 몰린 후보는 가장 큰 것 하나만 남긴다. */
    private fun dedupe(sorted: List<Candidate>, windowSec: Double): List<Candidate> {
        val out = ArrayList<Candidate>()
        for (c in sorted) {
            val last = out.lastOrNull()
            if (last != null && c.timeSec - last.timeSec < windowSec) {
                if (c.level > last.level) out[out.lastIndex] = c
            } else {
                out.add(c)
            }
        }
        return out
    }

    private fun loudestIn(sorted: List<Candidate>, fromSec: Double, toSec: Double): Candidate? {
        if (toSec <= fromSec) return null
        var lo = 0
        var hi = sorted.size
        while (lo < hi) {
            val mid = (lo + hi) ushr 1
            if (sorted[mid].timeSec < fromSec) lo = mid + 1 else hi = mid
        }
        var best: Candidate? = null
        var idx = lo
        while (idx < sorted.size && sorted[idx].timeSec <= toSec) {
            if (best == null || sorted[idx].level > best.level) best = sorted[idx]
            idx++
        }
        return best
    }
}
