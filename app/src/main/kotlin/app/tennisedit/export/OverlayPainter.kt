package app.tennisedit.export

import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import app.tennisedit.core.ScoreBoard
import app.tennisedit.core.Side
import kotlin.math.min

/** 한 프레임 위에 얹을 내용. 값이 바뀔 때만 다시 그린다. */
data class OverlayFrame(
    val board: ScoreBoard?,
    /** 지금까지의 타구 수. 0이면 표시하지 않는다. */
    val rallyCount: Int,
    val title: String?,
    val badge: String?,
)

/**
 * 점수판·랠리 횟수·제목을 영상 크기의 투명 비트맵에 그린다.
 * 한 번에 한 구간만 처리되므로 비트맵 하나를 돌려 쓴다.
 *
 * @param videoAspect 세로 쇼츠에서 가운데에 놓이는 영상의 가로세로 비. 가로 영상 편집본이면 null.
 */
class OverlayPainter(private val videoAspect: Float?) {
    private var bitmap: Bitmap? = null
    private var canvas: Canvas? = null
    private var last: OverlayFrame? = null

    private val fill = Paint(Paint.ANTI_ALIAS_FLAG)
    private val text = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = Typeface.DEFAULT_BOLD }
    private val rect = RectF()

    @Synchronized
    fun render(width: Int, height: Int, frame: OverlayFrame): Bitmap {
        var b = bitmap
        if (b == null || b.width != width || b.height != height) {
            b = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            bitmap = b
            canvas = Canvas(b)
            last = null
        }
        if (frame != last) {
            b.eraseColor(Color.TRANSPARENT)
            draw(canvas!!, width, height, frame)
            last = frame
        }
        return b
    }

    @Synchronized
    fun release() {
        bitmap?.recycle()
        bitmap = null
        canvas = null
        last = null
    }

    private fun draw(c: Canvas, w: Int, h: Int, f: OverlayFrame) {
        val u = min(w, h) / 1080f
        if (videoAspect == null) {
            val margin = 40 * u
            f.board?.let { drawBoard(c, it, margin, margin, u) }
            val label = f.badge ?: f.title
            if (label != null) {
                val pillW = pillWidth(label, 44 * u, u)
                drawPill(c, label, w - margin - pillW, margin, 44 * u, u, isBadge = f.badge != null)
            }
            if (f.rallyCount > 0) drawCounter(c, f.rallyCount, w / 2f, h - margin - 120 * u, u)
        } else {
            // 세로 화면: 가운데 영상의 위아래 여백에 배치한다.
            val videoH = min(h.toFloat(), w / videoAspect)
            val top = (h - videoH) / 2f
            val bottom = top + videoH
            val margin = 40 * u
            val boardH = 2 * ROW * u
            val hasBars = top > boardH + 200 * u
            val label = f.badge ?: f.title
            if (hasBars) {
                f.board?.let { drawBoard(c, it, margin, top - boardH - 28 * u, u) }
                if (label != null) {
                    val size = 96 * u
                    val pillW = pillWidth(label, size, u)
                    drawPill(c, label, (w - pillW) / 2f, top - boardH - 28 * u - size * 1.9f - 60 * u, size, u, isBadge = f.badge != null)
                }
                if (f.rallyCount > 0) drawCounter(c, f.rallyCount, w / 2f, bottom + 70 * u, u * 1.5f)
            } else {
                f.board?.let { drawBoard(c, it, margin, margin + 120 * u, u) }
                if (label != null) {
                    val pillW = pillWidth(label, 56 * u, u)
                    drawPill(c, label, w - margin - pillW, margin + 120 * u, 56 * u, u, isBadge = f.badge != null)
                }
                if (f.rallyCount > 0) drawCounter(c, f.rallyCount, w / 2f, h - margin - 360 * u, u * 1.3f)
            }
        }
    }

    private fun drawBoard(c: Canvas, b: ScoreBoard, x: Float, y: Float, u: Float) {
        val row = ROW * u
        val pad = 18 * u
        val serveW = 36 * u
        val setW = 50 * u
        val gameW = 62 * u
        val pointW = 92 * u
        text.textSize = 34 * u
        val maxName = 300 * u
        val nameA = ellipsize(b.nameA, maxName)
        val nameB = ellipsize(b.nameB, maxName)
        val nameW = maxOf(text.measureText(nameA), text.measureText(nameB), 80 * u)
        val sets = b.setsA.size
        val showPoints = b.matchWinner == null
        val total = pad + serveW + nameW + pad + sets * setW + gameW + (if (showPoints) pointW else 0f)

        // 바탕
        fill.color = 0xD9101814.toInt()
        rect.set(x, y, x + total, y + 2 * row)
        c.drawRoundRect(rect, 14 * u, 14 * u, fill)
        // 가운데 구분선
        fill.color = 0x33FFFFFF
        c.drawRect(x, y + row - u, x + total, y + row + u, fill)

        for (i in 0..1) {
            val side = if (i == 0) Side.A else Side.B
            val top = y + i * row
            val baseline = top + row / 2 - (text.descent() + text.ascent()) / 2
            var cx = x + pad

            if (b.server == side) {
                fill.color = ACCENT
                c.drawCircle(cx + 10 * u, top + row / 2, 9 * u, fill)
            }
            cx += serveW

            text.textAlign = Paint.Align.LEFT
            text.color = if (b.matchWinner == side) ACCENT else Color.WHITE
            c.drawText(if (i == 0) nameA else nameB, cx, baseline, text)
            cx += nameW + pad

            text.textAlign = Paint.Align.CENTER
            for (s in 0 until sets) {
                val mine = if (i == 0) b.setsA[s] else b.setsB[s]
                val theirs = if (i == 0) b.setsB[s] else b.setsA[s]
                text.color = if (mine > theirs) Color.WHITE else 0x99FFFFFF.toInt()
                c.drawText(mine.toString(), cx + setW / 2, baseline, text)
                cx += setW
            }

            if (showPoints) {
                fill.color = 0x26FFFFFF
                c.drawRect(cx, top, cx + gameW, top + row, fill)
                text.color = Color.WHITE
                c.drawText((if (i == 0) b.gamesA else b.gamesB).toString(), cx + gameW / 2, baseline, text)
                cx += gameW

                fill.color = ACCENT
                if (i == 0) {
                    rect.set(cx, top, cx + pointW, top + row + 14 * u)
                    c.save()
                    c.clipRect(cx, top, cx + pointW, top + row)
                    c.drawRoundRect(RectF(cx - 14 * u, top, cx + pointW, top + row + 14 * u), 14 * u, 14 * u, fill)
                    c.restore()
                } else {
                    c.save()
                    c.clipRect(cx, top, cx + pointW, top + row)
                    c.drawRoundRect(RectF(cx - 14 * u, top - 14 * u, cx + pointW, top + row), 14 * u, 14 * u, fill)
                    c.restore()
                }
                text.color = 0xFF10180F.toInt()
                c.drawText(if (i == 0) b.pointA else b.pointB, cx + pointW / 2, baseline, text)
            } else {
                // 경기 종료: 마지막 세트까지만 보여준다.
                text.color = if (b.matchWinner == side) ACCENT else 0x99FFFFFF.toInt()
                c.drawText(if (b.matchWinner == side) "WIN" else "", cx + gameW / 2, baseline, text)
            }
        }
        text.textAlign = Paint.Align.LEFT
    }

    private fun pillWidth(label: String, size: Float, u: Float): Float {
        text.textSize = size
        return text.measureText(label) + size * 1.1f
    }

    private fun drawPill(c: Canvas, label: String, x: Float, y: Float, size: Float, u: Float, isBadge: Boolean) {
        text.textSize = size
        val width = text.measureText(label) + size * 1.1f
        val height = size * 1.7f
        fill.color = if (isBadge) 0xE6D7263D.toInt() else ACCENT
        rect.set(x, y, x + width, y + height)
        c.drawRoundRect(rect, height / 2, height / 2, fill)
        text.color = if (isBadge) Color.WHITE else 0xFF10180F.toInt()
        text.textAlign = Paint.Align.CENTER
        c.drawText(label, x + width / 2, y + height / 2 - (text.descent() + text.ascent()) / 2, text)
        text.textAlign = Paint.Align.LEFT
    }

    /** 랠리 횟수. 길어질수록 색을 바꿔 눈에 띄게 한다. */
    private fun drawCounter(c: Canvas, count: Int, centerX: Float, y: Float, u: Float) {
        val numberSize = (if (count >= 20) 96 else if (count >= 10) 84 else 72) * u
        val labelSize = 30 * u
        val number = count.toString()
        text.textSize = numberSize
        val numberW = text.measureText(number)
        text.textSize = labelSize
        val labelW = text.measureText(COUNTER_LABEL)
        val gap = 16 * u
        val padH = 30 * u
        val width = labelW + gap + numberW + padH * 2
        val height = numberSize * 1.25f
        val left = centerX - width / 2

        fill.color = 0xD9101814.toInt()
        rect.set(left, y, left + width, y + height)
        c.drawRoundRect(rect, height / 2, height / 2, fill)

        text.textAlign = Paint.Align.LEFT
        text.textSize = labelSize
        text.color = 0xCCFFFFFF.toInt()
        c.drawText(COUNTER_LABEL, left + padH, y + height / 2 - (text.descent() + text.ascent()) / 2, text)

        text.textSize = numberSize
        text.color = when {
            count >= 20 -> 0xFFFF7043.toInt()
            count >= 10 -> ACCENT
            else -> Color.WHITE
        }
        c.drawText(number, left + padH + labelW + gap, y + height / 2 - (text.descent() + text.ascent()) / 2, text)
    }

    private fun ellipsize(s: String, maxWidth: Float): String {
        if (text.measureText(s) <= maxWidth) return s
        var cut = s
        while (cut.length > 1 && text.measureText("$cut…") > maxWidth) cut = cut.dropLast(1)
        return "$cut…"
    }

    private companion object {
        const val ROW = 62f
        const val ACCENT = 0xFFD7F25B.toInt()
        const val COUNTER_LABEL = "RALLY"
    }
}
