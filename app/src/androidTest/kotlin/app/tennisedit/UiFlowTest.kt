package app.tennisedit

import android.app.ActivityManager
import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import androidx.annotation.OptIn
import androidx.lifecycle.ViewModelProvider
import androidx.media3.common.util.UnstableApi
import androidx.test.ext.junit.rules.ActivityScenarioRule
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.uiautomator.By
import androidx.test.uiautomator.Configurator
import androidx.test.uiautomator.Direction
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import app.tennisedit.core.Side
import app.tennisedit.data.ProjectStore
import app.tennisedit.export.ExportManager
import app.tennisedit.export.ExportService
import app.tennisedit.export.ExportState
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import kotlin.math.abs

/**
 * 손가락으로 누르듯 화면을 직접 눌러 가며 처음부터 끝까지 가 보는 시험:
 * 영상 분석 → 랠리 확인 화면에서 득점 표시 → 내보내기 → 갤러리에 저장된 파일 확인,
 * 그리고 저장된 작업을 처음 화면에서 다시 열기.
 */
@OptIn(UnstableApi::class)
@RunWith(AndroidJUnit4::class)
class UiFlowTest {
    @get:Rule
    val activityRule = ActivityScenarioRule(MainActivity::class.java)

    private val instrumentation get() = InstrumentationRegistry.getInstrumentation()
    private val context get() = instrumentation.targetContext
    private val device: UiDevice by lazy { UiDevice.getInstance(instrumentation) }
    private val names = listOf("flow.mp4", "reopen.mp4")

    @Before
    fun setUp() {
        // 재생 위치나 진행률처럼 계속 바뀌는 화면에서는 "화면이 멈출 때까지" 기다리면 끝이 없다.
        Configurator.getInstance().waitForIdleTimeout = 1000
        removeLeftovers()
    }

    /** 앞선 시험이 남긴 작업을 지운다. */
    @After
    fun removeLeftovers() {
        val store = ProjectStore(File(context.filesDir, "projects"))
        store.list().filter { it.videoName in names }.forEach { store.delete(it.id) }
    }

    private fun visibleTexts(): String =
        device.findObjects(By.textContains("")).mapNotNull { runCatching { it.text }.getOrNull() }
            .filter { it.isNotBlank() }.joinToString(" | ").take(600)

    private fun find(text: String, timeoutMs: Long = 40_000): UiObject2 =
        device.wait(Until.findObject(By.text(text)), timeoutMs)
            ?: throw AssertionError("화면에 '$text' 없음. 보이는 글자: ${visibleTexts()}")

    private fun findContaining(text: String, timeoutMs: Long = 40_000): UiObject2 =
        device.wait(Until.findObject(By.textContains(text)), timeoutMs)
            ?: throw AssertionError("화면에 '$text' 포함 글자 없음. 보이는 글자: ${visibleTexts()}")

    private fun tap(text: String, timeoutMs: Long = 40_000) {
        find(text, timeoutMs).click()
    }

    /** 화면 아래로 밀려나 있을 수 있는 버튼을 찾아 누른다. */
    private fun scrollToAndTap(text: String) {
        if (device.wait(Until.findObject(By.text(text)), 5_000) == null) {
            device.findObject(By.scrollable(true))?.scrollUntil(Direction.DOWN, Until.findObject(By.text(text)))
        }
        tap(text)
    }

    private fun waitUntil(what: String, timeoutMs: Long, condition: () -> Boolean) {
        val end = System.currentTimeMillis() + timeoutMs
        while (!condition()) {
            if (System.currentTimeMillis() > end) throw AssertionError("기다리다 시간 초과: $what. 보이는 글자: ${visibleTexts()}")
            Thread.sleep(250)
        }
    }

    private fun viewModel(): AppViewModel {
        lateinit var vm: AppViewModel
        activityRule.scenario.onActivity { vm = ViewModelProvider(it)[AppViewModel::class.java] }
        return vm
    }

    /** 영상 고르기만은 기기의 파일 선택 앱이 하는 일이라, 고른 뒤에 불리는 함수를 바로 불러 분석을 시작한다. */
    private fun analyze(name: String): AppViewModel {
        val video = File(context.cacheDir, name)
        instrumentation.context.assets.open("mini.mp4").use { input ->
            video.outputStream().use { input.copyTo(it) }
        }
        val vm = viewModel()
        find("경기 영상 고르기")
        activityRule.scenario.onActivity { vm.createFromVideo(Uri.fromFile(video)) }
        findContaining("랠리를 찾는 중", 10_000)
        waitUntil("분석", 300_000) { vm.screen.value == Screen.REVIEW || vm.analysis.value.error != null }
        assertNull("분석 오류", vm.analysis.value.error)
        // 느린 기기에서는 랠리 확인 화면이 뜨기까지 시간이 걸린다.
        findContaining("랠리 2개", 90_000)
        return vm
    }

    /** 파일 선택 앱이 없는 기기에서도 버튼을 눌렀을 때 앱이 꺼지지 않아야 한다. */
    @Test
    fun pickButtonNeverCrashes() {
        tap("경기 영상 고르기")
        // 파일 선택 앱이 있는 기기라면 그 화면이 뜨므로 뒤로 돌아온다.
        if (device.wait(Until.findObject(By.text("경기 영상 고르기")), 4_000) == null) device.pressBack()
        find("경기 영상 고르기")
    }

    /** 분석한 작업이 처음 화면 목록에 남고, 눌러서 다시 열 수 있어야 한다. */
    @Test
    fun savedWorkReopensFromHome() {
        val vm = analyze("reopen.mp4")
        val id = vm.project.value!!.id

        tap("← 뒤로")
        find("reopen.mp4")
        find("작업한 영상")

        tap("reopen.mp4")
        find("첫 랠리부터 보기")
        findContaining("랠리 2개")
        assertEquals(id, vm.project.value?.id)

        // 폰의 뒤로 가기 버튼으로도 처음 화면으로 돌아와야 한다.
        device.pressBack()
        find("경기 영상 고르기")
        find("reopen.mp4")
    }

    @Test
    fun fromVideoToSavedEdits() {
        val vm = analyze("flow.mp4")

        // 랠리 확인 화면: 두 랠리에 득점 표시. 표시하면 다음 랠리로 넘어가야 한다.
        tap("첫 랠리부터 보기")
        find("랠리 1 / 2")
        tap("나 득점")
        find("랠리 2 / 2")
        tap("상대 득점")
        find("✓ 상대 득점")
        waitUntil("득점 저장", 10_000) { vm.project.value?.points?.size == 2 }
        assertEquals(listOf(Side.A, Side.B), vm.project.value!!.points.map { it.winner })

        // 내보내기: 기본 설정(랠리 모음 + 하이라이트)
        tap("내보내기")
        find("만들 영상")
        scrollToAndTap("만들기 시작")
        waitUntil("내보내기 시작", 20_000) { ExportManager.state.value !is ExportState.Idle }
        waitUntil("내보내기", 1_500_000) { ExportManager.state.value is ExportState.Done }
        val done = ExportManager.state.value as ExportState.Done
        assertNull("내보내기 오류", done.error)
        assertEquals(2, done.outputs.size)

        // 갤러리에 저장된 파일이 실제로 열리고 길이가 맞는지
        for (output in done.outputs) {
            val size = context.contentResolver.openFileDescriptor(output.uri, "r")!!.use { it.statSize }
            assertTrue("${output.name} 크기 $size", size > 10_000)
            val retriever = MediaMetadataRetriever()
            val duration = try {
                retriever.setDataSource(context, output.uri)
                retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)!!.toLong()
            } finally {
                retriever.release()
            }
            assertTrue("${output.name} 길이 $duration, 예상 ${output.durationMs}", abs(duration - output.durationMs) < 1500)
        }

        // 결과 화면
        find("완성했습니다")
        assertEquals(2, device.findObjects(By.text("보기")).size)
        assertEquals(2, device.findObjects(By.text("공유")).size)

        // 다 만들었으면 알림용 서비스는 스스로 꺼져야 한다.
        waitUntil("서비스 종료", 15_000) { !exportServiceRunning() }

        // 랠리 목록으로 돌아가면 표시해 둔 득점이 그대로 있어야 한다.
        scrollToAndTap("랠리 목록으로")
        find("내보내기")
        findContaining("랠리 2개")
        assertEquals(2, vm.project.value!!.points.size)

        // 뒷정리: 시험으로 만든 편집본은 갤러리에서 지운다.
        for (output in done.outputs) context.contentResolver.delete(output.uri, null, null)
    }

    @Suppress("DEPRECATION")
    private fun exportServiceRunning(): Boolean {
        val manager = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
        return manager.getRunningServices(Int.MAX_VALUE).any { it.service.className == ExportService::class.java.name }
    }
}
