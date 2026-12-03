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

    /**
     * 타구가 두세 번뿐인 짧은 구간은, 그중 가장 큰 타구가 기준 크기에서 이만큼(dB) 안에 들어야 랠리로 본다.
     * 포인트가 끝난 뒤 공을 살살 쳐서 넘겨주는 소리를 랠리로 잡지 않기 위한 것이다.
     */
    val shortRallyMarginDb: Float
        get() = when (sensitivity.coerceIn(1, 5)) {
            1 -> 4f
            2 -> 5f
            3 -> 6f
            4 -> 9f
            else -> 14f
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
 *  2. 서브 전에 공을 땅에 튀기는 소리(같은 크기로 빠르게 이어지는 소리)는 뺀다.
 *  3. 후보 중 가장 큰 축에 드는 것들을 "큰 타구음"으로 고른다. 바운드 직후의 타구처럼
 *     1초 안에 붙어 있는 두 소리는 큰 쪽 하나로 본다.
 *  4. 큰 타구음이 [DetectParams.maxGapSec] 안에 이어지면 하나의 랠리로 묶되,
 *     그 랠리의 박자보다 훨씬 긴 공백이 있으면 거기서 나눈다(공 줍고 넘겨주는 소리가 끼어든 경우).
 *  5. 큰 타구음 사이가 공이 한 번 오갈 만큼 벌어져 있으면 그 가운데쯤에 먼 쪽 선수의 타구가
 *     한 번 있었다고 보고 타구 수를 센다.
 */
object RallyDetector {
    private const val MIN_PROMINENCE_DB = 8f
    private const val MIN_ATTACK_DB = 6f
    private const val MIN_DECAY_DB = 6f
    private const val WEAK_EXTRA_RANGE_DB = 16f

    /** 바운드와 그 직후의 타구처럼 이 시간(초) 안에 붙은 큰 소리는 하나의 타구로 본다. */
    private const val PAIR_WINDOW_SEC = 0.9

    /** 큰 타구음 사이가 이보다(초) 벌어져야 그 사이에 상대의 타구가 한 번 있었다고 본다. */
    private const val ROUND_TRIP_MIN_SEC = 2.3

    /** 랠리 안의 공백이 그 랠리 박자의 이 배수를 넘으면(그리고 아래 최소값도 넘으면) 랠리가 끝난 것으로 본다. */
    private const val TEMPO_BREAK_RATIO = 1.6
    private const val TEMPO_BREAK_MIN_SEC = 4.0

    /** 큰 타구음이 이 개수 이상이면 박자만으로 랠리라고 믿는다. */
    private const val CONFIDENT_STRONG_HITS = 4

    /** 먼 쪽 타구가 어떻게 들리는지는 큰 타구음이 이 개수 이상인 랠리에서, 공백이 이만큼 모였을 때만 배운다. */
    private const val LEARN_FROM_STRONG_HITS = 5
    private const val LEARN_MIN_GAPS = 8

    /** 공백 가운데에서 작은 타구음이 이 비율 이상 잡히면 "먼 쪽 타구가 들리는 녹음"으로 본다. */
    private const val FAR_HEARD_RATE = 0.85

    /** 먼 쪽 타구로 인정하는 크기: 배운 크기(중앙값)에서 이만큼(dB) 아래까지. */
    private const val FAR_LEVEL_SLACK_DB = 8.0

    /** 큰 타구음 사이가 좁은 경우가 이 비율 이상이면 "먼 쪽 타구까지 크게 잡히는 녹음"으로 본다. */
    private const val FAR_LOUD_RATE = 0.6

    /** 공 튀기기: 이 간격(초)으로, 비슷한 크기로 세 번 이상 이어지는 소리. */
    private const val DRIBBLE_MIN_GAP_SEC = 0.25
    private const val DRIBBLE_MAX_GAP_SEC = 0.8
    private const val DRIBBLE_MAX_GAP_RATIO = 1.5
    private const val DRIBBLE_MAX_LEVEL_SPREAD_DB = 8f
    private const val DRIBBLE_QUIET_BEFORE_SEC = 3.5

    /** 공을 튀기고 나서 이 시간(초) 안에 나온 첫 타구는 서브로 본다. */
    private const val SERVE_AFTER_DRIBBLE_SEC = 4.0

    private class Candidate(val frame: Int, val timeSec: Double, val level: Float)

    fun detect(env: Envelope, params: DetectParams = DetectParams(), firstId: Int = 1): DetectionResult {
        val candidates = findCandidates(env)
        if (candidates.isEmpty()) return DetectionResult(emptyList(), emptyList(), Float.NaN)

        val reference = referenceLevel(candidates, env.durationSeconds)
        val strongThreshold = reference - params.strongRangeDb
        val weakThreshold = strongThreshold - WEAK_EXTRA_RANGE_DB

        val audible = candidates.filter { it.level >= weakThreshold }
        val loud = audible.filter { it.level >= strongThreshold }

        // 공 튀기는 소리는 타구가 아니다. 큰 소리끼리, 그리고 들리는 소리 전체에서 각각 찾는다
        // (큰 소리끼리만 보면 옆 코트의 작은 소리가 사이에 끼어도 놓치지 않는다).
        val dribbleRuns = dribbleRuns(loud, loud) + dribbleRuns(audible, loud)
        val dribbles = dribbleRuns.flatMapTo(HashSet()) { run -> run.map { it.frame } }
        val dribbleEnds = dribbleRuns.map { it.last().timeSec }.sorted()

        val strong = dedupe(loud.filter { it.frame !in dribbles }, PAIR_WINDOW_SEC)
        val strongFrames = strong.mapTo(HashSet()) { it.frame }
        val weak = audible.filter { it.level < strongThreshold && it.frame !in dribbles }

        val hits = audible.map { Hit((it.timeSec * 1000).roundToLong(), it.level, it.frame in strongFrames) }

        // 큰 타구음을 시간 간격으로 묶는다.
        val chained = ArrayList<MutableList<Candidate>>()
        for (c in strong) {
            val last = chained.lastOrNull()
            if (last != null && c.timeSec - last.last().timeSec <= params.maxGapSec) last.add(c)
            else chained.add(mutableListOf(c))
        }

        // 묶음 안에서 박자보다 훨씬 긴 공백은 랠리의 끝이다.
        val allGaps = chained.flatMap { g -> g.zipWithNext { a, b -> b.timeSec - a.timeSec } }
        val usualGap = if (allGaps.isEmpty()) 3.0 else median(allGaps)
        val groups = ArrayList<List<Candidate>>()
        for (group in chained) {
            val gaps = group.zipWithNext { a, b -> b.timeSec - a.timeSec }
            val tempo = if (gaps.size >= 3) median(gaps) else usualGap
            val breakAt = max(TEMPO_BREAK_MIN_SEC, TEMPO_BREAK_RATIO * tempo)
            var from = 0
            for (i in gaps.indices) {
                if (gaps[i] > breakAt) {
                    groups.add(group.subList(from, i + 1))
                    from = i + 1
                }
            }
            groups.add(group.subList(from, group.size))
        }

        // 이 녹음에서 먼 쪽 선수의 타구가 어떻게 들리는지를, 확실한 랠리(큰 타구음이 많은 묶음)에서 배운다.
        //  - 큰 타구음 사이 가운데쯤에서 작은 타구음이 꾸준히 잡히면: 먼 쪽 타구가 들리는 녹음이다.
        //    그러면 "큰 타구음 둘 사이에 상대의 타구가 없다"는 것은 랠리가 아니라는 근거가 된다.
        //  - 큰 타구음이 촘촘히 이어지면: 먼 쪽 타구까지 큰 소리로 잡히는 녹음이다.
        var wideGaps = 0
        var narrowGaps = 0
        val farLevels = ArrayList<Double>()
        for (group in groups) {
            if (group.size < LEARN_FROM_STRONG_HITS) continue
            for (i in 0 until group.lastIndex) {
                val gap = group[i + 1].timeSec - group[i].timeSec
                if (gap >= ROUND_TRIP_MIN_SEC) {
                    wideGaps++
                    midGapHit(weak, group[i], group[i + 1])?.let { farLevels.add(it.level.toDouble()) }
                } else {
                    narrowGaps++
                }
            }
        }
        val farHeard = wideGaps >= LEARN_MIN_GAPS && farLevels.size >= FAR_HEARD_RATE * wideGaps
        val farFloor = if (farHeard) (median(farLevels) - FAR_LEVEL_SLACK_DB).toFloat() else Float.NEGATIVE_INFINITY
        val farIsLoud = wideGaps + narrowGaps >= LEARN_MIN_GAPS && narrowGaps >= FAR_LOUD_RATE * (wideGaps + narrowGaps)

        val softLevel = reference - params.shortRallyMarginDb
        fun answered(a: Candidate, b: Candidate): Boolean {
            if (b.timeSec - a.timeSec < ROUND_TRIP_MIN_SEC) return true
            val far = midGapHit(weak, a, b) ?: return false
            return far.level >= farFloor
        }

        // 랠리 앞뒤에 붙은 "살살 친 타구"를 떼어 낸다: 포인트 전후에 공을 넘겨주는 소리다.
        // 살살 쳤고, 랠리 쪽 타구와의 사이에 상대의 타구가 없을 때만 뗀다.
        if (farHeard) {
            val trimmed = ArrayList<List<Candidate>>()
            for (group in groups) {
                var from = 0
                var to = group.size
                while (to - from >= 2 && group[from].level < softLevel && !answered(group[from], group[from + 1])) from++
                while (to - from >= 2 && group[to - 1].level < softLevel && !answered(group[to - 2], group[to - 1])) to--
                for (i in 0 until from) trimmed.add(group.subList(i, i + 1))
                trimmed.add(group.subList(from, to))
                for (i in to until group.size) trimmed.add(group.subList(i, i + 1))
            }
            groups.clear()
            groups.addAll(trimmed)
        }

        // 큰 타구음이 두세 번뿐인 묶음이 랠리인지: 넓은 공백의 절반 이상에 상대의 타구가 있어야 한다.
        fun answeredEnough(group: List<Candidate>): Boolean {
            var wide = 0
            var hit = 0
            for (i in 0 until group.lastIndex) {
                if (group[i + 1].timeSec - group[i].timeSec < ROUND_TRIP_MIN_SEC) continue
                wide++
                if (answered(group[i], group[i + 1])) hit++
            }
            return when {
                // 먼 쪽 타구까지 큰 소리로 잡히는 녹음에서 큰 소리 둘이 붙어 있기만 한 것은
                // 넘겨준 공과 그 바운드일 가능성이 높다.
                wide == 0 -> !(farIsLoud && group.size == 2)
                else -> !farHeard || hit * 2 >= wide
            }
        }

        val durationSec = env.durationSeconds
        class Draft(
            var start: Double,
            var end: Double,
            val shots: List<Double>,
            val strongCount: Int,
            val kept: Boolean,
        )

        val drafts = groups.map { group ->
            val shots = ArrayList<Double>()
            val first = group.first().timeSec
            val last = group.last().timeSec
            val gaps = group.zipWithNext { a, b -> b.timeSec - a.timeSec }

            // 공이 한 번 날아가는 시간. 큰 타구음 사이가 넓으면 그 사이에 상대가 한 번 친 것이므로 절반으로 본다.
            val flight = if (gaps.isEmpty()) {
                1.5
            } else {
                median(gaps.map { if (it >= ROUND_TRIP_MIN_SEC) it / 2 else it }).coerceIn(1.0, 2.5)
            }
            val slack = if (gaps.isEmpty()) 1.0 else 0.5

            // 첫 타구 앞의 먼 쪽 타구(먼 쪽 선수의 서브). 치기 직전의 바운드를 타구로 세지 않도록
            // 첫 타구 바로 앞 0.8초는 보지 않는다.
            // 다만 공을 튀긴 직후의 첫 타구는 가까운 쪽 선수의 서브이므로 그 앞에 타구가 있을 수 없다.
            val servedHere = dribbleEnds.any { it < first && first - it <= SERVE_AFTER_DRIBBLE_SEC }
            if (!servedHere) {
                loudestIn(weak, first - flight - slack, first - max(0.8, flight - slack))
                    ?.takeIf { it.level >= farFloor }?.let { shots.add(it.timeSec) }
            }
            for (i in group.indices) {
                val t = group[i].timeSec
                shots.add(t)
                if (i < group.lastIndex) {
                    val next = group[i + 1].timeSec
                    val gap = next - t
                    if (gap >= ROUND_TRIP_MIN_SEC) {
                        // 상대의 타구는 공백의 가운데쯤에 있다. 공백 끝자락의 소리는 다음 타구 직전의 바운드다.
                        val far = midGapHit(weak, group[i], group[i + 1])?.timeSec ?: ((t + next) / 2)
                        shots.add(far)
                    }
                }
            }
            loudestIn(weak, last + max(0.8, flight - slack), last + flight + slack)
                ?.takeIf { it.level >= farFloor }?.let { shots.add(it.timeSec) }

            // 큰 타구음이 많으면 박자만으로 랠리라고 믿는다. 두세 번뿐이면 공을 넘겨주는 소리일 수 있으므로
            // 제대로 친 타구가 하나는 있어야 하고, 먼 쪽 타구가 들리는 녹음이라면 사이사이에 상대의 타구도 있어야 한다.
            val loudest = group.maxOf { it.level }
            val kept = group.size >= params.minStrongHits &&
                (group.size >= CONFIDENT_STRONG_HITS || (loudest >= softLevel && answeredEnough(group)))

            val start = min(shots.first() - params.prePadSec, first - params.prePadSec - 1.0)
            val end = max(shots.last() + params.postPadSec, last + params.postPadSec + 1.5)
            Draft(max(0.0, start), min(durationSec, end), shots, group.size, kept)
        }

        // 앞뒤 구간의 여유가 겹칠 때: 둘 다 편집본에 들어가거나 둘 다 빠지면 가운데에서 나누고,
        // 한쪽만 들어가면 빠지는 후보 쪽이 물러난다(후보 때문에 랠리의 앞뒤가 잘리지 않게).
        for (i in 1 until drafts.size) {
            val prev = drafts[i - 1]
            val cur = drafts[i]
            if (cur.start >= prev.end) continue
            when {
                prev.kept == cur.kept -> {
                    val cut = (prev.shots.last() + cur.shots.first()) / 2
                    prev.end = min(prev.end, cut)
                    cur.start = max(cur.start, cut)
                }
                prev.kept -> cur.start = min(prev.end, cur.shots.first())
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
                included = d.kept,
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

    /**
     * 서브 전에 공을 튀기는 소리를 찾는다: 일정한 간격과 비슷한 크기로 세 번 이상 이어지는 소리.
     * 랠리 도중에도 바운드와 타구, 옆 코트 소리가 우연히 그런 모양이 될 수 있으므로,
     * 바로 앞에 큰 타구음([loud])이 없을 때(랠리가 진행 중이 아닐 때)만 인정한다.
     */
    private fun dribbleRuns(sorted: List<Candidate>, loud: List<Candidate>): List<List<Candidate>> {
        val out = ArrayList<List<Candidate>>()
        var i = 0
        while (i < sorted.size) {
            var j = i
            while (j + 1 < sorted.size) {
                val gap = sorted[j + 1].timeSec - sorted[j].timeSec
                if (gap < DRIBBLE_MIN_GAP_SEC || gap > DRIBBLE_MAX_GAP_SEC) break
                j++
            }
            if (j - i >= 2) {
                val run = sorted.subList(i, j + 1)
                val gaps = run.zipWithNext { a, b -> b.timeSec - a.timeSec }
                val regular = gaps.max() <= gaps.min() * DRIBBLE_MAX_GAP_RATIO
                val top = run.maxOf { it.level }
                val even = top - run.minOf { it.level } <= DRIBBLE_MAX_LEVEL_SPREAD_DB
                val start = run.first().timeSec
                // 튀기는 소리보다 뚜렷이 큰 소리가 바로 앞에 있었다면 랠리 도중이다.
                val midRally = loud.any { it.timeSec < start && start - it.timeSec <= DRIBBLE_QUIET_BEFORE_SEC && it.level > top + 3f }
                if (regular && even && !midRally) out.add(run)
            }
            i = j + 1
        }
        return out
    }

    /** 큰 타구음 둘 사이의 가운데쯤(공백의 30~70%)에서 가장 큰 작은 타구음. 상대 선수의 타구로 본다. */
    private fun midGapHit(weak: List<Candidate>, a: Candidate, b: Candidate): Candidate? {
        val gap = b.timeSec - a.timeSec
        return loudestIn(weak, a.timeSec + 0.3 * gap, a.timeSec + 0.7 * gap)
    }

    private fun median(values: List<Double>): Double {
        val sorted = values.sorted()
        return sorted[sorted.size / 2]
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
