package app.tennisedit

import android.app.ActivityManager
import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import androidx.annotation.OptIn
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.lifecycle.ViewModelProvider
import androidx.media3.common.util.UnstableApi
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import app.tennisedit.core.Side
import app.tennisedit.data.ProjectStore
import app.tennisedit.export.ExportManager
import app.tennisedit.export.ExportService
import app.tennisedit.export.ExportState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.After
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import kotlin.math.abs

/**
 * 화면을 직접 눌러 가며 처음부터 끝까지 가 보는 시험:
 * 영상 분석 → 랠리 확인 화면에서 득점 표시 → 내보내기 → 갤러리에 저장된 파일 확인,
 * 그리고 저장된 작업을 처음 화면에서 다시 열기.
 */
@OptIn(UnstableApi::class)
@RunWith(AndroidJUnit4::class)
class UiFlowTest {
    @get:Rule
    val rule = createAndroidComposeRule<MainActivity>()

    private val names = listOf("flow.mp4", "reopen.mp4")

    /** 앞선 시험이 남긴 작업을 지운다. */
    @Before
    @After
    fun removeLeftovers() {
        val context = InstrumentationRegistry.getInstrumentation().targetContext
        val store = ProjectStore(File(context.filesDir, "projects"))
        store.list().filter { it.videoName in names }.forEach { store.delete(it.id) }
    }

    /** 영상 고르기만은 기기의 파일 선택 앱이 하는 일이라, 고른 뒤에 불리는 함수를 바로 불러 분석을 시작한다. */
    private fun analyze(name: String): AppViewModel {
        val activity = rule.activity
        val video = File(activity.cacheDir, name)
        InstrumentationRegistry.getInstrumentation().context.assets.open("mini.mp4").use { input ->
            video.outputStream().use { input.copyTo(it) }
        }
        val vm = ViewModelProvider(activity)[AppViewModel::class.java]
        rule.onNodeWithText("경기 영상 고르기").assertExists()
        rule.runOnUiThread { vm.createFromVideo(Uri.fromFile(video)) }
        rule.waitUntil(300_000) { vm.screen.value == Screen.REVIEW || vm.analysis.value.error != null }
        assertNull("분석 오류", vm.analysis.value.error)
        return vm
    }

    /** 분석한 작업이 처음 화면 목록에 남고, 눌러서 다시 열 수 있어야 한다. */
    @Test
    fun savedWorkReopensFromHome() {
        val vm = analyze("reopen.mp4")
        val id = vm.project.value!!.id
        rule.onNodeWithText("랠리 2개", substring = true).assertExists()

        rule.onNodeWithText("← 뒤로").performClick()
        rule.waitUntil(10_000) { vm.screen.value == Screen.HOME && vm.projects.value.any { it.id == id } }
        rule.onNodeWithText("reopen.mp4").assertExists()

        rule.onNodeWithText("reopen.mp4").performClick()
        rule.waitUntil(10_000) { vm.screen.value == Screen.REVIEW && vm.project.value?.id == id }
        rule.onNodeWithText("랠리 2개", substring = true).assertExists()
        rule.onNodeWithText("첫 랠리부터 보기").assertExists()
    }

    @Test
    fun fromVideoToSavedEdits() {
        val vm = analyze("flow.mp4")
        val activity = rule.activity

        // 랠리 확인 화면: 두 랠리에 득점 표시. 표시하면 다음 랠리로 넘어가야 한다.
        rule.onNodeWithText("랠리 2개", substring = true).assertExists()
        rule.onNodeWithText("첫 랠리부터 보기").performClick()
        rule.onNodeWithText("랠리 1 / 2").assertExists()
        rule.onNodeWithText("나 득점").performClick()
        rule.onNodeWithText("랠리 2 / 2").assertExists()
        rule.onNodeWithText("상대 득점").performClick()
        rule.onNodeWithText("✓ 상대 득점").assertExists()
        rule.waitUntil(10_000) { vm.project.value?.points?.size == 2 }
        assertEquals(listOf(Side.A, Side.B), vm.project.value!!.points.map { it.winner })

        // 내보내기: 기본 설정(랠리 모음 + 하이라이트)
        rule.onNodeWithText("내보내기").performClick()
        rule.onNodeWithText("만들기 시작").performScrollTo().performClick()
        rule.waitUntil(20_000) { ExportManager.state.value !is ExportState.Idle }
        rule.waitUntil(1_200_000) { ExportManager.state.value is ExportState.Done }
        val done = ExportManager.state.value as ExportState.Done
        assertNull("내보내기 오류", done.error)
        assertEquals(2, done.outputs.size)

        // 갤러리에 저장된 파일이 실제로 열리고 길이가 맞는지
        for (output in done.outputs) {
            val size = activity.contentResolver.openFileDescriptor(output.uri, "r")!!.use { it.statSize }
            assertTrue("${output.name} 크기 $size", size > 10_000)
            val retriever = MediaMetadataRetriever()
            val duration = try {
                retriever.setDataSource(activity, output.uri)
                retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)!!.toLong()
            } finally {
                retriever.release()
            }
            assertTrue("${output.name} 길이 $duration, 예상 ${output.durationMs}", abs(duration - output.durationMs) < 1500)
        }

        // 결과 화면
        rule.onNodeWithText("완성했습니다").assertExists()
        rule.onAllNodesWithText("보기").assertCountEquals(2)
        rule.onAllNodesWithText("공유").assertCountEquals(2)

        // 다 만들었으면 알림용 서비스는 스스로 꺼져야 한다.
        rule.waitUntil(15_000) { !exportServiceRunning(activity) }

        // 랠리 목록으로 돌아가면 표시해 둔 득점이 그대로 있어야 한다.
        rule.onNodeWithText("랠리 목록으로").performScrollTo().performClick()
        rule.waitUntil(10_000) { vm.screen.value == Screen.REVIEW }
        rule.onNodeWithText("랠리 2개", substring = true).assertExists()
        assertEquals(2, vm.project.value!!.points.size)

        // 뒷정리: 시험으로 만든 편집본은 갤러리에서 지운다.
        for (output in done.outputs) activity.contentResolver.delete(output.uri, null, null)
    }

    @Suppress("DEPRECATION")
    private fun exportServiceRunning(context: Context): Boolean {
        val manager = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        return manager.getRunningServices(Int.MAX_VALUE).any { it.service.className == ExportService::class.java.name }
    }
}
