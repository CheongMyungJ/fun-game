package app.tennisedit.core

/** 끝난 세트의 게임 스코어. 타이브레이크로 끝났으면 진 쪽의 타이브레이크 점수를 함께 담는다. */
data class SetScore(val gamesA: Int, val gamesB: Int, val tiebreakLoserPoints: Int? = null)

/** 어느 한 시점의 경기 점수. */
data class ScoreState(
    val completedSets: List<SetScore> = emptyList(),
    val gamesA: Int = 0,
    val gamesB: Int = 0,
    val pointsA: Int = 0,
    val pointsB: Int = 0,
    val inTiebreak: Boolean = false,
    /** 현재 타이브레이크를 따는 데 필요한 점수(7 또는 10). */
    val tiebreakTarget: Int = 7,
    /** 지금 서브를 넣는 쪽. */
    val server: Side = Side.A,
    /** 현재 게임(또는 타이브레이크)을 시작한 서버. */
    val gameServer: Side = Side.A,
    val matchWinner: Side? = null,
) {
    val setsA: Int get() = completedSets.count { it.gamesA > it.gamesB }
    val setsB: Int get() = completedSets.count { it.gamesB > it.gamesA }

    fun games(side: Side): Int = if (side == Side.A) gamesA else gamesB
    fun points(side: Side): Int = if (side == Side.A) pointsA else pointsB

    /** 점수판에 쓰는 포인트 표기: 0, 15, 30, 40, AD. 타이브레이크는 숫자 그대로. */
    fun pointLabel(side: Side): String {
        val mine = points(side)
        val theirs = points(side.other)
        if (inTiebreak) return mine.toString()
        if (mine >= 3 && theirs >= 3) {
            return when {
                mine > theirs -> "AD"
                else -> "40"
            }
        }
        return POINT_NAMES[mine.coerceAtMost(3)]
    }

    val isDeuce: Boolean get() = !inTiebreak && pointsA >= 3 && pointsA == pointsB

    companion object {
        private val POINT_NAMES = arrayOf("0", "15", "30", "40")
    }
}

/** 테니스 점수 계산. 포인트를 딴 쪽을 차례로 넣으면 다음 점수를 돌려준다. */
object Scoring {
    fun initial(format: MatchFormat): ScoreState {
        val base = ScoreState(server = format.firstServer, gameServer = format.firstServer)
        return startSet(base, format)
    }

    /** 포인트 목록 전체를 처음부터 계산한다. 결과의 i번째는 i개의 포인트가 끝난 뒤의 점수. */
    fun replay(format: MatchFormat, winners: List<Side>): List<ScoreState> {
        val out = ArrayList<ScoreState>(winners.size + 1)
        var state = initial(format)
        out.add(state)
        for (w in winners) {
            state = next(state, format, w)
            out.add(state)
        }
        return out
    }

    fun next(state: ScoreState, format: MatchFormat, winner: Side): ScoreState {
        if (state.matchWinner != null) return state
        val pa = state.pointsA + if (winner == Side.A) 1 else 0
        val pb = state.pointsB + if (winner == Side.B) 1 else 0

        if (state.inTiebreak) {
            val target = state.tiebreakTarget
            val lead = kotlin.math.abs(pa - pb)
            if ((pa >= target || pb >= target) && lead >= 2) {
                val tbWinner = if (pa > pb) Side.A else Side.B
                val set = SetScore(
                    gamesA = state.gamesA + if (tbWinner == Side.A) 1 else 0,
                    gamesB = state.gamesB + if (tbWinner == Side.B) 1 else 0,
                    tiebreakLoserPoints = minOf(pa, pb),
                )
                return finishSet(state, format, set)
            }
            // 타이브레이크 서브: 첫 포인트 뒤에 바꾸고, 그다음부터 두 포인트마다 바꾼다.
            val played = pa + pb
            val server = if (((played + 1) / 2) % 2 == 0) state.gameServer else state.gameServer.other
            return state.copy(pointsA = pa, pointsB = pb, server = server)
        }

        val gameWon = when {
            format.noAd -> (pa >= 4 || pb >= 4)
            else -> (pa >= 4 || pb >= 4) && kotlin.math.abs(pa - pb) >= 2
        }
        if (!gameWon) return state.copy(pointsA = pa, pointsB = pb)

        val gameWinner = if (pa > pb) Side.A else Side.B
        val ga = state.gamesA + if (gameWinner == Side.A) 1 else 0
        val gb = state.gamesB + if (gameWinner == Side.B) 1 else 0
        val nextServer = state.gameServer.other

        val setWon = (ga >= format.gamesPerSet || gb >= format.gamesPerSet) && kotlin.math.abs(ga - gb) >= 2
        if (setWon) {
            return finishSet(state, format, SetScore(ga, gb))
        }
        val afterGame = state.copy(
            gamesA = ga,
            gamesB = gb,
            pointsA = 0,
            pointsB = 0,
            server = nextServer,
            gameServer = nextServer,
        )
        if (format.tiebreakAt > 0 && ga == format.tiebreakAt && gb == format.tiebreakAt) {
            return afterGame.copy(inTiebreak = true, tiebreakTarget = format.tiebreakPoints)
        }
        return afterGame
    }

    private fun finishSet(state: ScoreState, format: MatchFormat, set: SetScore): ScoreState {
        val sets = state.completedSets + set
        val nextServer = state.gameServer.other
        val done = state.copy(
            completedSets = sets,
            gamesA = 0,
            gamesB = 0,
            pointsA = 0,
            pointsB = 0,
            inTiebreak = false,
            server = nextServer,
            gameServer = nextServer,
        )
        val winner = when {
            done.setsA >= format.setsToWin -> Side.A
            done.setsB >= format.setsToWin -> Side.B
            else -> null
        }
        if (winner != null) return done.copy(matchWinner = winner)
        return startSet(done, format)
    }

    /** 새 세트를 시작한다. 마지막 세트를 매치 타이브레이크로 치르는 방식이면 바로 타이브레이크로 들어간다. */
    private fun startSet(state: ScoreState, format: MatchFormat): ScoreState {
        val deciding = format.setsToWin > 1 &&
            state.setsA == format.setsToWin - 1 && state.setsB == format.setsToWin - 1
        if (deciding && format.finalSetSuperTiebreak) {
            return state.copy(inTiebreak = true, tiebreakTarget = 10)
        }
        return state
    }
}
