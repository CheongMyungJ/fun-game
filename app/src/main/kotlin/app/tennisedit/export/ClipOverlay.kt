package app.tennisedit.export

import android.graphics.Bitmap
import androidx.media3.common.C
import androidx.media3.common.util.Size
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BitmapOverlay
import app.tennisedit.core.PlannedClip

/**
 * 구간 하나에 얹는 자막. 시간이 흐르면서 랠리 횟수가 올라가고, 포인트가 끝나면 점수가 바뀐다.
 *
 * 프레임 시각의 기준점은 편집 방식에 따라 달라질 수 있으므로,
 * 이 구간에서 처음 받은 프레임을 구간의 시작으로 본다.
 */
@UnstableApi
class ClipOverlay(
    private val painter: OverlayPainter,
    private val clip: PlannedClip,
    private val fallbackWidth: Int,
    private val fallbackHeight: Int,
) : BitmapOverlay() {
    private var firstTimeUs = C.TIME_UNSET
    private var width = fallbackWidth
    private var height = fallbackHeight

    override fun configure(videoSize: Size) {
        super.configure(videoSize)
        if (videoSize.width > 0 && videoSize.height > 0) {
            width = videoSize.width
            height = videoSize.height
        }
    }

    override fun getBitmap(presentationTimeUs: Long): Bitmap {
        if (firstTimeUs == C.TIME_UNSET) firstTimeUs = presentationTimeUs
        val sourceMs = clip.startMs + (presentationTimeUs - firstTimeUs) / 1000
        val count = clip.shotTimesMs.count { it <= sourceMs }
        val switched = clip.scoreSwitchMs?.let { sourceMs >= it } ?: false
        val frame = OverlayFrame(
            board = if (switched) clip.scoreAfter else clip.scoreBefore,
            rallyCount = count,
            title = clip.title,
            badge = clip.badge,
        )
        return painter.render(width, height, frame)
    }
}
