package app.tennisedit.core

import app.tennisedit.core.Side.A
import app.tennisedit.core.Side.B
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class ScoringTest {
    private fun play(format: MatchFormat, vararg winners: Side): ScoreState =
        Scoring.replay(format, winners.toList()).last()

    private fun play(format: MatchFormat, start: ScoreState, side: Side, times: Int): ScoreState {
        var s = start
        repeat(times) { s = Scoring.next(s, format, side) }
        return s
    }

    /** [side]가 게임을 [games]번 연속으로 딴다(포인트 4개씩). */
    private fun winGames(format: MatchFormat, start: ScoreState, side: Side, games: Int): ScoreState =
        play(format, start, side, games * 4)

    @Test
    fun pointLabels() {
        val f = MatchFormat()
        var s = Scoring.initial(f)
        assertEquals("0", s.pointLabel(A))
        s = Scoring.next(s, f, A)
        assertEquals("15", s.pointLabel(A))
        s = Scoring.next(s, f, A)
        assertEquals("30", s.pointLabel(A))
        s = Scoring.next(s, f, A)
        assertEquals("40", s.pointLabel(A))
        assertEquals("0", s.pointLabel(B))
        s = Scoring.next(s, f, A)
        assertEquals(1, s.gamesA)
        assertEquals("0", s.pointLabel(A))
    }

    @Test
    fun deuceAndAdvantage() {
        val f = MatchFormat()
        var s = play(f, A, A, A, B, B, B)
        assertTrue(s.isDeuce)
        assertEquals("40", s.pointLabel(A))
        assertEquals("40", s.pointLabel(B))
        s = Scoring.next(s, f, B)
        assertEquals("AD", s.pointLabel(B))
        assertEquals("40", s.pointLabel(A))
        s = Scoring.next(s, f, A)
        assertTrue(s.isDeuce)
        s = Scoring.next(s, f, A)
        s = Scoring.next(s, f, A)
        assertEquals(1, s.gamesA)
        assertEquals(0, s.gamesB)
    }

    @Test
    fun noAdDecidesAtDeuce() {
        val f = MatchFormat(noAd = true)
        val s = play(f, A, A, A, B, B, B, B)
        assertEquals(0, s.gamesA)
        assertEquals(1, s.gamesB)
    }

    @Test
    fun serverAlternatesEachGame() {
        val f = MatchFormat(firstServer = B)
        var s = Scoring.initial(f)
        assertEquals(B, s.server)
        s = winGames(f, s, A, 1)
        assertEquals(A, s.server)
        s = winGames(f, s, A, 1)
        assertEquals(B, s.server)
    }

    @Test
    fun setSixFourEndsSingleSetMatch() {
        val f = MatchFormat()
        var s = Scoring.initial(f)
        s = winGames(f, s, B, 4)
        s = winGames(f, s, A, 5)
        assertNull(s.matchWinner)
        s = winGames(f, s, A, 1)
        assertEquals(A, s.matchWinner)
        assertEquals(listOf(SetScore(6, 4)), s.completedSets)
        // 경기가 끝난 뒤의 포인트는 무시한다.
        assertEquals(s, Scoring.next(s, f, B))
    }

    @Test
    fun sevenFiveSet() {
        val f = MatchFormat()
        var s = Scoring.initial(f)
        s = winGames(f, s, A, 5)
        s = winGames(f, s, B, 5)
        s = winGames(f, s, A, 1)
        assertNull(s.matchWinner)
        assertFalse(s.inTiebreak)
        s = winGames(f, s, A, 1)
        assertEquals(SetScore(7, 5), s.completedSets.single())
    }

    @Test
    fun tiebreakAtSixAll() {
        val f = MatchFormat(firstServer = A)
        var s = Scoring.initial(f)
        s = winGames(f, s, A, 5)
        s = winGames(f, s, B, 5)
        s = winGames(f, s, A, 1)
        s = winGames(f, s, B, 1)
        assertTrue(s.inTiebreak)
        // 12게임이 끝났으니 타이브레이크 첫 서브는 A
        assertEquals(A, s.server)
        s = Scoring.next(s, f, A)
        assertEquals("1", s.pointLabel(A))
        assertEquals(B, s.server)
        s = Scoring.next(s, f, A)
        assertEquals(B, s.server)
        s = Scoring.next(s, f, A)
        assertEquals(A, s.server)
        s = Scoring.next(s, f, A)
        assertEquals(A, s.server)
        s = Scoring.next(s, f, A)
        assertEquals(B, s.server)
        s = play(f, s, B, 5)
        assertTrue(s.inTiebreak) // 5-5
        s = play(f, s, B, 1)
        assertTrue(s.inTiebreak) // 5-6
        s = play(f, s, A, 1)
        assertTrue(s.inTiebreak) // 6-6
        s = play(f, s, A, 2) // 8-6
        assertEquals(SetScore(7, 6, tiebreakLoserPoints = 6), s.completedSets.single())
        assertEquals(A, s.matchWinner)
    }

    @Test
    fun tiebreakAtFiveAll() {
        val f = MatchFormat(tiebreakAt = 5)
        var s = Scoring.initial(f)
        s = winGames(f, s, A, 5)
        s = winGames(f, s, B, 5)
        assertTrue(s.inTiebreak)
        s = play(f, s, B, 7)
        assertEquals(SetScore(5, 6, tiebreakLoserPoints = 0), s.completedSets.single())
        assertEquals(B, s.matchWinner)
    }

    @Test
    fun bestOfThreeWithMatchTiebreak() {
        val f = MatchFormat(setsToWin = 2, finalSetSuperTiebreak = true, firstServer = A)
        var s = Scoring.initial(f)
        s = winGames(f, s, A, 6)
        assertNull(s.matchWinner)
        assertEquals(1, s.setsA)
        s = winGames(f, s, B, 6)
        assertEquals(1, s.setsB)
        assertTrue(s.inTiebreak)
        assertEquals(10, s.tiebreakTarget)
        s = play(f, s, B, 9)
        assertNull(s.matchWinner)
        s = play(f, s, B, 1)
        assertEquals(B, s.matchWinner)
        assertEquals(SetScore(0, 1, tiebreakLoserPoints = 0), s.completedSets.last())
    }

    @Test
    fun nextSetServerFollowsTiebreak() {
        val f = MatchFormat(setsToWin = 2, firstServer = A)
        var s = Scoring.initial(f)
        s = winGames(f, s, A, 5)
        s = winGames(f, s, B, 5)
        s = winGames(f, s, A, 1)
        s = winGames(f, s, B, 1)
        assertEquals(A, s.gameServer)
        s = play(f, s, A, 7)
        assertEquals(1, s.setsA)
        // 타이브레이크에서 먼저 리시브한 B가 다음 세트 첫 서브
        assertEquals(B, s.server)
    }

    @Test
    fun replayGivesStateAfterEachPoint() {
        val states = Scoring.replay(MatchFormat(), listOf(A, B, A))
        assertEquals(4, states.size)
        assertEquals("30", states[3].pointLabel(A))
        assertEquals("15", states[3].pointLabel(B))
    }
}
