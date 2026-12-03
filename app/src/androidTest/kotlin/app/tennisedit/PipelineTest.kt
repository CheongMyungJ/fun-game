package app.tennisedit

import android.graphics.Bitmap
import android.media.MediaExtractor
import android.media.MediaMetadataRetriever
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.util.UnstableApi
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import app.tennisedit.core.DetectParams
import app.tennisedit.core.EditPlanner
import app.tennisedit.core.ExportOptions
import app.tennisedit.core.OutputKind
import app.tennisedit.core.Project
import app.tennisedit.core.RallyDetector
import app.tennisedit.core.Side
import app.tennisedit.export.VideoExporter
import app.tennisedit.media.AudioAnalyzer
import app.tennisedit.media.readVideoInfo
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import kotlin.math.abs

/**
 * 기기에서 실제로 돌려 보는 시험: 영상의 소리를 읽어 랠리를 찾고, 편집본을 만들어 결과 파일을 확인한다.
 *
 * 시험 영상(mini.mp4, 640x360, 40초)에는 타구음을 흉내 낸 소리가 들어 있다.
 *  - 4~10.5초: 5타 랠리(가까운 쪽이 먼저)
 *  - 17초: 한 번의 큰 타구(랠리 아님)
 *  - 22~31.6초: 7타 랠리(먼 쪽이 먼저)
 */
@OptIn(UnstableApi::class)
@RunWith(AndroidJUnit4::class)
class PipelineTest {
    private val context get() = InstrumentationRegistry.getInstrumentation().targetContext
    private lateinit var video: File

    @Before
    fun copyVideo() {
        video = File(context.cacheDir, "mini.mp4")
        InstrumentationRegistry.getInstrumentation().context.assets.open("mini.mp4").use { input ->
            video.outputStream().use { input.copyTo(it) }
        }
    }

    private fun analyze(): Project = runBlocking {
        val uri = Uri.fromFile(video)
        val info = readVideoInfo(context, uri)
        val envelope = AudioAnalyzer.analyze(context, uri) {}
        val detected = RallyDetector.detect(envelope, DetectParams())
        Project(
            id = "test", videoUri = uri.toString(), videoName = "mini.mp4",
            durationMs = info.durationMs, createdAtMs = 0,
            videoWidth = info.width, videoHeight = info.height,
            rallies = detected.rallies, nextRallyId = detected.rallies.size + 1,
        )
    }

    private fun export(project: Project, kind: OutputKind, options: ExportOptions): File {
        val plan = EditPlanner.plan(project, kind, options)
        assertTrue("편집 계획이 비어 있음", plan.isNotEmpty())
        val out = File(context.cacheDir, "out_${kind.fileSuffix}.mp4")
        out.delete()
        runBlocking {
            withContext(Dispatchers.Main) { VideoExporter.export(context, project, kind, plan, out) {} }
        }
        assertTrue("결과 파일이 없음", out.length() > 10_000)
        val expected = EditPlanner.outputDurationMs(plan)
        val actual = metadata(out, MediaMetadataRetriever.METADATA_KEY_DURATION)
        assertTrue("길이 예상 ${expected}ms, 실제 ${actual}ms", abs(actual - expected) < 1500)
        assertEquals("영상과 소리 트랙이 모두 있어야 함", 2, trackCount(out))
        return out
    }

    private fun metadata(file: File, key: Int): Long {
        val r = MediaMetadataRetriever()
        try {
            r.setDataSource(file.absolutePath)
            return r.extractMetadata(key)?.toLongOrNull() ?: -1
        } finally {
            r.release()
        }
    }

    private fun trackCount(file: File): Int {
        val e = MediaExtractor()
        try {
            e.setDataSource(file.absolutePath)
            return e.trackCount
        } finally {
            e.release()
        }
    }

    private fun frameAt(file: File, timeMs: Long): Bitmap {
        val r = MediaMetadataRetriever()
        try {
            r.setDataSource(file.absolutePath)
            return r.getFrameAtTime(timeMs * 1000, MediaMetadataRetriever.OPTION_CLOSEST)!!
        } finally {
            r.release()
        }
    }

    /** 점수판의 포인트 칸과 같은 연두색 화소 수. */
    private fun accentPixels(bitmap: Bitmap, left: Int, top: Int, right: Int, bottom: Int): Int {
        var count = 0
        for (y in top until bottom) for (x in left until right) {
            val p = bitmap.getPixel(x, y)
            val r = (p shr 16) and 0xFF
            val g = (p shr 8) and 0xFF
            val b = p and 0xFF
            if (r in 170..255 && g in 200..255 && b in 40..150) count++
        }
        return count
    }

    @Test
    fun findsRalliesFromVideoSound() {
        val project = analyze()
        assertEquals(640, project.videoWidth)
        assertEquals(360, project.videoHeight)
        val kept = project.clips
        assertEquals("포함된 랠리: ${project.rallies}", 2, kept.size)
        assertTrue("첫 랠리 ${kept[0]}", kept[0].startMs in 0..3800 && kept[0].endMs in 11_500..16_000)
        assertTrue("둘째 랠리 ${kept[1]}", kept[1].startMs in 17_000..21_800 && kept[1].endMs in 32_600..38_000)
        assertEquals(5, kept[0].shotCount)
        assertEquals(7, kept[1].shotCount)
        assertTrue("한 번짜리 타구는 후보로만", project.rallies.any { !it.included })
    }

    @Test
    fun exportsHighlightsWithScoreCounterAndReplay() {
        var project = analyze()
        val clips = project.clips
        project = project.copy(
            rallies = project.rallies.map {
                when (it.id) {
                    clips[0].id -> it.copy(winner = Side.A)
                    clips[1].id -> it.copy(winner = Side.B)
                    else -> it
                }
            },
        )
        val options = ExportOptions(highlightCount = 2)
        val out = export(project, OutputKind.HIGHLIGHTS, options)
        assertEquals(640L, metadata(out, MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH))
        assertEquals(360L, metadata(out, MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT))

        // 첫 구간(BEST 2) 2초 지점: 왼쪽 위 점수판의 포인트 칸과 오른쪽 위 제목이 연두색으로 그려져 있어야 한다.
        val frame = frameAt(out, 2000)
        val board = accentPixels(frame, 0, 0, 200, 60)
        val title = accentPixels(frame, 440, 0, 640, 60)
        assertTrue("점수판이 보이지 않음 ($board)", board > 150)
        assertTrue("제목이 보이지 않음 ($title)", title > 150)
    }

    @Test
    fun exportsVerticalShorts() {
        val project = analyze()
        val out = export(project, OutputKind.SHORTS, ExportOptions(highlightCount = 1, slowMoReplay = false))
        // 세로 영상은 카메라 앱처럼 가로로 인코딩하고 회전 정보를 붙여 저장한다.
        val width = metadata(out, MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)
        val height = metadata(out, MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)
        val rotation = metadata(out, MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)
        val shown = if (rotation == 90L || rotation == 270L) height to width else width to height
        assertEquals("화면에 보이는 크기", 1080L to 1920L, shown)

        // 재생할 때는 세로로 보이고, 위아래 여백은 검정, 가운데는 영상이어야 한다.
        val frame = frameAt(out, 3000)
        assertTrue("세로 화면이 아님 (${frame.width}x${frame.height})", frame.height > frame.width)
        fun brightness(x: Int, y: Int): Int {
            val p = frame.getPixel(x, y)
            return ((p shr 16) and 0xFF) + ((p shr 8) and 0xFF) + (p and 0xFF)
        }
        assertTrue("위쪽 여백이 검정이 아님", brightness(frame.width / 2, frame.height / 30) < 60)
        assertTrue("가운데에 영상이 없음", brightness(frame.width / 2, frame.height / 2) > 120)
    }
}
