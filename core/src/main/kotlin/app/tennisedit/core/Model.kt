package app.tennisedit.core

import kotlinx.serialization.Serializable

/** 코트의 두 편. A는 보통 "나", B는 "상대"로 쓴다. */
@Serializable
enum class Side {
    A, B;

    val other: Side get() = if (this == A) B else A
}

/** 경기 방식. */
@Serializable
data class MatchFormat(
    /** 이겨야 하는 세트 수. 1이면 단세트, 2면 3세트 2선승. */
    val setsToWin: Int = 1,
    /** 한 세트를 따는 데 필요한 게임 수. */
    val gamesPerSet: Int = 6,
    /** 타이브레이크에 들어가는 게임 스코어(양쪽 동점). 0이면 타이브레이크 없이 2게임 차까지 진행. */
    val tiebreakAt: Int = 6,
    /** 타이브레이크를 따는 데 필요한 점수. */
    val tiebreakPoints: Int = 7,
    /** 노애드: 듀스에서 다음 포인트를 딴 쪽이 게임을 가져간다. */
    val noAd: Boolean = false,
    /** 마지막 세트를 10점 매치 타이브레이크로 대신한다. */
    val finalSetSuperTiebreak: Boolean = false,
    /** 첫 게임 서버. */
    val firstServer: Side = Side.A,
)

/**
 * 감지된(또는 직접 추가한) 랠리 하나.
 * 시간은 모두 원본 영상 기준 밀리초.
 */
@Serializable
data class Rally(
    val id: Int,
    val startMs: Long,
    val endMs: Long,
    /** 타구로 추정한 시각들. 랠리 횟수 자막과 하이라이트 순위에 쓴다. */
    val shotTimesMs: List<Long> = emptyList(),
    /** 가까운 쪽 선수의 큰 타구음 수. 감지 신뢰도의 근거. */
    val strongHits: Int = 0,
    /** 편집본에 넣을지 여부. */
    val included: Boolean = true,
    /** 이 포인트를 딴 쪽. null이면 점수에 반영하지 않는다. */
    val winner: Side? = null,
    /** 영상 구간 없이 점수만 있는 포인트(에이스·더블폴트처럼 감지되지 않은 경우). */
    val scoreOnly: Boolean = false,
    /** 사용자가 직접 추가한 항목. */
    val manual: Boolean = false,
) {
    val durationMs: Long get() = endMs - startMs
    val shotCount: Int get() = shotTimesMs.size
}

@Serializable
data class Project(
    val id: String,
    val videoUri: String,
    val videoName: String,
    val durationMs: Long,
    val createdAtMs: Long,
    /** 화면에 보이는 방향 기준의 영상 크기(회전 반영). 모르면 0. */
    val videoWidth: Int = 0,
    val videoHeight: Int = 0,
    val rallies: List<Rally> = emptyList(),
    val nameA: String = "나",
    val nameB: String = "상대",
    val format: MatchFormat = MatchFormat(),
    val sensitivity: Int = DetectParams.DEFAULT_SENSITIVITY,
    val nextRallyId: Int = 1,
    val exportOptions: ExportOptions = ExportOptions(),
) {
    val isLandscape: Boolean get() = videoWidth >= videoHeight

    /** 편집본에 들어가는 랠리(영상 구간이 있는 것)만 시간순으로. */
    val clips: List<Rally>
        get() = rallies.filter { it.included && !it.scoreOnly }.sortedBy { it.startMs }

    /** 점수에 반영되는 포인트(영상 유무와 관계없이)만 시간순으로. */
    val points: List<Rally>
        get() = rallies.filter { it.included && it.winner != null }.sortedBy { it.startMs }
}
