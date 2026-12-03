package app.tennisedit.core

import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * 바운드·공 튀기기·공 넘겨주기 소리가 섞인 경기에서 감지가 얼마나 맞는지 잰다.
 * 흉내 낸 소리라서 실제 녹음의 정확도를 보장하지는 않지만, 알려진 실수 유형이 되살아나지 않게 막는다.
 *
 * 기준값은 지금 성적보다 조금 느슨하게 잡았다. 감지를 고칠 때는 여기 찍히는 성적표를 보고 판단한다.
 */
class MatchSimTest {
    private class Total(val findable: Int, val clean: Int, val merged: Int, val falseRallies: Int, val countError: Double, val ticksOnBounce: Double)

    private fun run(levels: SoundLevels): Total {
        val scores = (1..4).map { seed ->
            val sim = MatchSim(levels, seed)
            sim.score(RallyDetector.detect(sim.envelope()))
        }
        val total = Total(
            findable = scores.sumOf { it.findable },
            clean = scores.sumOf { it.clean },
            merged = scores.sumOf { it.merged },
            falseRallies = scores.sumOf { it.falseRallies },
            countError = scores.map { it.countError }.average(),
            ticksOnBounce = scores.map { it.ticksOnBounce }.average(),
        )
        println(
            "%s: 온전히 찾음 %d/%d, 두 포인트가 붙음 %d, 가짜 랠리 %d, 타구 수 오차 %.2f, 바운드에 맞춰 올라간 횟수 %.0f%%, 앞뒤 군더더기 %.1f초".format(
                levels.name, total.clean, total.findable, total.merged, total.falseRallies,
                total.countError, total.ticksOnBounce * 100, scores.map { it.extraSeconds }.average(),
            )
        )
        return total
    }

    private fun check(levels: SoundLevels, minCleanRate: Double, maxMerged: Int, maxCountError: Double, maxTicksOnBounce: Double) {
        val t = run(levels)
        assertTrue("${levels.name}: 온전히 찾은 포인트 ${t.clean}/${t.findable}", t.clean >= minCleanRate * t.findable)
        assertTrue("${levels.name}: 붙은 포인트 ${t.merged}", t.merged <= maxMerged)
        assertTrue("${levels.name}: 타구 수 오차 ${t.countError}", t.countError <= maxCountError)
        assertTrue("${levels.name}: 바운드에 맞춰 올라간 횟수 ${t.ticksOnBounce}", t.ticksOnBounce <= maxTicksOnBounce)
    }

    @Test
    fun typicalRecording() = check(SoundLevels.TYPICAL, minCleanRate = 0.94, maxMerged = 4, maxCountError = 2.1, maxTicksOnBounce = 0.14)

    @Test
    fun loudRecording() = check(SoundLevels.LOUD, minCleanRate = 0.92, maxMerged = 5, maxCountError = 3.6, maxTicksOnBounce = 0.20)

    @Test
    fun quietRecording() = check(SoundLevels.QUIET, minCleanRate = 0.95, maxMerged = 2, maxCountError = 1.4, maxTicksOnBounce = 0.10)
}
