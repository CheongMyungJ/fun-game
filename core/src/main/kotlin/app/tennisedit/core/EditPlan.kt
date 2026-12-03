package app.tennisedit.core

import kotlinx.serialization.Serializable
import kotlin.math.max
import kotlin.math.min

/** 만들 수 있는 편집본 종류. */
enum class OutputKind(val fileSuffix: String) {
    /** 랠리만 이어 붙인 전체 편집본. */
    RALLIES("rallies"),

    /** 가장 긴 랠리 몇 개를 뽑은 하이라이트. */
    HIGHLIGHTS("highlights"),

    /** 세로 화면 60초 이내 쇼츠. */
    SHORTS("shorts"),
}

@Serializable
data class ExportOptions(
    val rallies: Boolean = true,
    val highlights: Boolean = true,
    val shorts: Boolean = false,
    val showScore: Boolean = true,
    val showRallyCount: Boolean = true,
    val slowMoReplay: Boolean = true,
    val highlightCount: Int = 5,
) {
    val kinds: List<OutputKind>
        get() = buildList {
            if (rallies) add(OutputKind.RALLIES)
            if (highlights) add(OutputKind.HIGHLIGHTS)
            if (shorts) add(OutputKind.SHORTS)
        }
}

/** 점수판에 그릴 내용. */
data class ScoreBoard(
    val nameA: String,
    val nameB: String,
    /** 끝난 세트들의 게임 수. */
    val setsA: List<Int>,
    val setsB: List<Int>,
    val gamesA: Int,
    val gamesB: Int,
    val pointA: String,
    val pointB: String,
    val server: Side?,
    val matchWinner: Side?,
) {
    companion object {
        fun of(state: ScoreState, nameA: String, nameB: String): ScoreBoard = ScoreBoard(
            nameA = nameA,
            nameB = nameB,
            setsA = state.completedSets.map { it.gamesA },
            setsB = state.completedSets.map { it.gamesB },
            gamesA = state.gamesA,
            gamesB = state.gamesB,
            pointA = if (state.matchWinner != null) "" else state.pointLabel(Side.A),
            pointB = if (state.matchWinner != null) "" else state.pointLabel(Side.B),
            server = if (state.matchWinner != null) null else state.server,
            matchWinner = state.matchWinner,
        )
    }
}

/** 편집본에 들어갈 구간 하나. 시간은 원본 영상 기준 밀리초. */
data class PlannedClip(
    val startMs: Long,
    val endMs: Long,
    /** 재생 속도. 0.5면 슬로모션. */
    val speed: Float = 1f,
    /** 랠리 횟수 자막에 쓰는 타구 시각. 비어 있으면 자막을 띄우지 않는다. */
    val shotTimesMs: List<Long> = emptyList(),
    val scoreBefore: ScoreBoard? = null,
    val scoreAfter: ScoreBoard? = null,
    /** 이 시각부터 [scoreAfter]를 보여준다. */
    val scoreSwitchMs: Long? = null,
    /** 화면 위쪽 제목(예: "BEST 3"). */
    val title: String? = null,
    /** 작은 딱지(예: "REPLAY"). */
    val badge: String? = null,
) {
    val sourceDurationMs: Long get() = endMs - startMs
    val outputDurationMs: Long get() = (sourceDurationMs / speed).toLong()
}

object EditPlanner {
    private const val SHORTS_LIMIT_MS = 58_000L
    private const val REPLAY_SPEED = 0.5f
    private const val SINGLE_TITLE = "BEST RALLY"

    /** 각 랠리가 시작할 때와 끝난 뒤의 점수. 포인트가 하나도 표시되지 않았으면 빈 맵. */
    fun scoreByRally(project: Project): Map<Int, Pair<ScoreState, ScoreState>> {
        val ordered = project.rallies.filter { it.included }.sortedBy { it.startMs }
        if (ordered.none { it.winner != null }) return emptyMap()
        var state = Scoring.initial(project.format)
        val out = HashMap<Int, Pair<ScoreState, ScoreState>>()
        for (r in ordered) {
            val before = state
            if (r.winner != null) state = Scoring.next(state, project.format, r.winner)
            out[r.id] = before to state
        }
        return out
    }

    /** 현재까지 표시한 포인트를 모두 반영한 점수. */
    fun finalScore(project: Project): ScoreState =
        project.points.fold(Scoring.initial(project.format)) { s, r -> Scoring.next(s, project.format, r.winner!!) }

    fun plan(project: Project, kind: OutputKind, options: ExportOptions): List<PlannedClip> {
        val clips = project.clips
        if (clips.isEmpty()) return emptyList()
        val scores = if (options.showScore) scoreByRally(project) else emptyMap()

        fun base(r: Rally, startMs: Long = r.startMs, title: String? = null): PlannedClip {
            val score = scores[r.id]
            val lastShot = r.shotTimesMs.lastOrNull() ?: r.endMs
            val switchAt = min(r.endMs - 300, max(lastShot + 800, r.endMs - 1500))
            return PlannedClip(
                startMs = startMs,
                endMs = r.endMs,
                shotTimesMs = if (options.showRallyCount) r.shotTimesMs else emptyList(),
                scoreBefore = score?.let { ScoreBoard.of(it.first, project.nameA, project.nameB) },
                scoreAfter = score?.let { ScoreBoard.of(it.second, project.nameA, project.nameB) },
                scoreSwitchMs = if (score != null && score.first != score.second) switchAt else null,
                title = title,
            )
        }

        fun replay(r: Rally): PlannedClip {
            val lastShot = r.shotTimesMs.lastOrNull() ?: (r.endMs - 2000)
            val from = max(r.startMs, lastShot - 1500)
            val to = min(r.endMs, max(lastShot + 2500, from + 1500))
            val score = scores[r.id]
            return PlannedClip(
                startMs = from,
                endMs = to,
                speed = REPLAY_SPEED,
                scoreBefore = score?.let { ScoreBoard.of(it.second, project.nameA, project.nameB) },
                badge = "REPLAY",
            )
        }

        return when (kind) {
            OutputKind.RALLIES -> clips.map { base(it) }

            OutputKind.HIGHLIGHTS -> {
                val best = rank(clips).take(options.highlightCount.coerceAtLeast(1))
                // 5위부터 1위까지 거꾸로 보여준다.
                best.indices.reversed().flatMap { i ->
                    val r = best[i]
                    val title = if (best.size > 1) "BEST ${i + 1}" else null
                    if (options.slowMoReplay) listOf(base(r, title = title), replay(r)) else listOf(base(r, title = title))
                }
            }

            OutputKind.SHORTS -> {
                val ranked = rank(clips)
                val top = ranked.first()
                val picked = ArrayList<Rally>()
                var total = 0L
                for (r in ranked.take(options.highlightCount.coerceAtLeast(1))) {
                    if (total + r.durationMs > SHORTS_LIMIT_MS) continue
                    picked.add(r)
                    total += r.durationMs
                }
                if (picked.isEmpty()) {
                    // 가장 긴 랠리 하나가 제한 시간을 넘으면 끝부분만 쓴다.
                    return listOf(base(top, startMs = max(top.startMs, top.endMs - SHORTS_LIMIT_MS), title = SINGLE_TITLE))
                }
                val order = ranked.filter { it in picked }
                val out = ArrayList<PlannedClip>()
                for (i in order.indices.reversed()) {
                    val title = if (order.size > 1) "BEST ${i + 1}" else SINGLE_TITLE
                    out.add(base(order[i], title = title))
                }
                if (options.slowMoReplay) {
                    val rp = replay(order.first())
                    if (total + rp.outputDurationMs <= SHORTS_LIMIT_MS) out.add(rp)
                }
                out
            }
        }
    }

    /** 타구 수가 많은 순, 같으면 긴 순. */
    fun rank(clips: List<Rally>): List<Rally> =
        clips.sortedWith(compareByDescending<Rally> { it.shotCount }.thenByDescending { it.durationMs }.thenBy { it.startMs })

    fun outputDurationMs(plan: List<PlannedClip>): Long = plan.sumOf { it.outputDurationMs }
}
