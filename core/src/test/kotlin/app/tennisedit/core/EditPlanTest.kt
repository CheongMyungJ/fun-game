package app.tennisedit.core

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class EditPlanTest {
    private fun rally(id: Int, startSec: Int, shots: Int, winner: Side? = null, included: Boolean = true, scoreOnly: Boolean = false): Rally {
        val start = startSec * 1000L
        val times = (0 until shots).map { start + 2000 + it * 1600L }
        val end = (times.lastOrNull() ?: start) + 3000
        return Rally(id, start, end, times, strongHits = (shots + 1) / 2, included = included, winner = winner, scoreOnly = scoreOnly)
    }

    private fun project(vararg rallies: Rally) = Project(
        id = "p", videoUri = "content://v", videoName = "v.mp4", durationMs = 3_600_000, createdAtMs = 0,
        rallies = rallies.toList(),
    )

    @Test
    fun ralliesOutputKeepsOrderAndSkipsExcluded() {
        val p = project(rally(2, 100, 4), rally(1, 10, 6), rally(3, 200, 3, included = false))
        val plan = EditPlanner.plan(p, OutputKind.RALLIES, ExportOptions())
        assertEquals(listOf(10_000L, 100_000L), plan.map { it.startMs })
        assertTrue(plan.all { it.speed == 1f && it.scoreBefore == null })
    }

    @Test
    fun scoreAdvancesAcrossPointsIncludingScoreOnly() {
        val p = project(
            rally(1, 10, 6, winner = Side.A),
            rally(2, 50, 0, winner = Side.A, scoreOnly = true),
            rally(3, 100, 4, winner = Side.B),
            rally(4, 150, 4),
        )
        val plan = EditPlanner.plan(p, OutputKind.RALLIES, ExportOptions())
        assertEquals(3, plan.size)
        assertEquals("0", plan[0].scoreBefore!!.pointA)
        assertEquals("15", plan[0].scoreAfter!!.pointA)
        assertNotNull(plan[0].scoreSwitchMs)
        assertTrue(plan[0].scoreSwitchMs!! in plan[0].startMs..plan[0].endMs)
        // 영상 없는 포인트(에이스 등)도 점수에 반영된다.
        assertEquals("30", plan[1].scoreBefore!!.pointA)
        assertEquals("15", plan[1].scoreAfter!!.pointB)
        // 승자를 찍지 않은 랠리는 점수가 그대로다.
        assertEquals(plan[2].scoreBefore, plan[2].scoreAfter)
        assertNull(plan[2].scoreSwitchMs)
    }

    @Test
    fun scoreHiddenWhenOptionOffOrNothingMarked() {
        val marked = project(rally(1, 10, 6, winner = Side.A))
        assertNull(EditPlanner.plan(marked, OutputKind.RALLIES, ExportOptions(showScore = false))[0].scoreBefore)
        val unmarked = project(rally(1, 10, 6))
        assertNull(EditPlanner.plan(unmarked, OutputKind.RALLIES, ExportOptions())[0].scoreBefore)
    }

    @Test
    fun highlightsCountDownWithReplay() {
        val p = project(rally(1, 10, 4), rally(2, 100, 12), rally(3, 200, 8), rally(4, 300, 2))
        val plan = EditPlanner.plan(p, OutputKind.HIGHLIGHTS, ExportOptions(highlightCount = 2))
        assertEquals(4, plan.size)
        assertEquals("BEST 2", plan[0].title)
        assertEquals(200_000L, plan[0].startMs)
        assertEquals("REPLAY", plan[1].badge)
        assertEquals(0.5f, plan[1].speed)
        assertEquals("BEST 1", plan[2].title)
        assertEquals(100_000L, plan[2].startMs)
        // 리플레이는 마지막 타구 주변이고 원본 랠리 안에 있다.
        val best = p.rallies.first { it.id == 2 }
        assertTrue(plan[3].startMs >= best.startMs && plan[3].endMs <= best.endMs)
        assertTrue(best.shotTimesMs.last() in plan[3].startMs..plan[3].endMs)
        assertEquals(plan[3].sourceDurationMs * 2, plan[3].outputDurationMs)
    }

    @Test
    fun rallyCountCaptionOptional() {
        val p = project(rally(1, 10, 4))
        assertTrue(EditPlanner.plan(p, OutputKind.RALLIES, ExportOptions(showRallyCount = false))[0].shotTimesMs.isEmpty())
        assertEquals(4, EditPlanner.plan(p, OutputKind.RALLIES, ExportOptions())[0].shotTimesMs.size)
    }

    @Test
    fun shortsStayUnderLimit() {
        val p = project(rally(1, 10, 20), rally(2, 100, 18), rally(3, 200, 16), rally(4, 300, 5))
        val plan = EditPlanner.plan(p, OutputKind.SHORTS, ExportOptions())
        assertTrue(plan.isNotEmpty())
        assertTrue("길이 ${EditPlanner.outputDurationMs(plan)}", EditPlanner.outputDurationMs(plan) <= 58_000)
    }

    @Test
    fun shortsTrimsSingleLongRally() {
        val p = project(rally(1, 10, 60))
        val plan = EditPlanner.plan(p, OutputKind.SHORTS, ExportOptions())
        assertEquals(1, plan.size)
        assertEquals(58_000L, plan[0].sourceDurationMs)
        assertEquals(p.rallies[0].endMs, plan[0].endMs)
    }

    @Test
    fun emptyProjectGivesEmptyPlan() {
        assertTrue(EditPlanner.plan(project(), OutputKind.HIGHLIGHTS, ExportOptions()).isEmpty())
    }
}
