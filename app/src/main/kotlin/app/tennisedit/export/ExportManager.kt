package app.tennisedit.export

import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.os.Environment
import android.os.Handler
import android.os.Looper
import android.provider.MediaStore
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.Composition
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import app.tennisedit.core.EditPlanner
import app.tennisedit.core.ExportOptions
import app.tennisedit.core.OutputKind
import app.tennisedit.core.PlannedClip
import app.tennisedit.core.Project
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** 완성된 편집본 하나. */
data class ExportOutput(val kind: OutputKind, val uri: Uri, val name: String, val durationMs: Long)

sealed interface ExportState {
    data object Idle : ExportState

    /** [index]번째(0부터) 편집본을 만드는 중. [progress]는 0..1. */
    data class Running(val index: Int, val total: Int, val kind: OutputKind, val progress: Float) : ExportState

    data class Done(val outputs: List<ExportOutput>, val error: String?) : ExportState
}

/**
 * 편집본 내보내기. 화면을 벗어나도 계속 돌 수 있도록 화면과 분리해 둔다.
 * 영상 합성은 메인 스레드의 루퍼 위에서 제어하고, 실제 디코딩·인코딩은 라이브러리가 따로 돌린다.
 */
@UnstableApi
object ExportManager {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main.immediate)
    private val mainHandler = Handler(Looper.getMainLooper())
    private val _state = MutableStateFlow<ExportState>(ExportState.Idle)
    val state: StateFlow<ExportState> = _state.asStateFlow()
    private var job: Job? = null

    val isRunning: Boolean get() = job?.isActive == true

    fun start(context: Context, project: Project, options: ExportOptions) {
        if (isRunning) return
        val app = context.applicationContext
        val jobs = options.kinds.map { it to EditPlanner.plan(project, it, options) }.filter { it.second.isNotEmpty() }
        if (jobs.isEmpty()) {
            _state.value = ExportState.Done(emptyList(), "편집본에 넣을 랠리가 없습니다.")
            return
        }
        _state.value = ExportState.Running(0, jobs.size, jobs[0].first, 0f)
        ExportService.start(app)
        job = scope.launch {
            val outputs = ArrayList<ExportOutput>()
            var error: String? = null
            try {
                jobs.forEachIndexed { index, (kind, plan) ->
                    _state.value = ExportState.Running(index, jobs.size, kind, 0f)
                    outputs += exportOne(app, project, kind, plan) { p ->
                        _state.value = ExportState.Running(index, jobs.size, kind, p)
                    }
                }
            } catch (e: CancellationException) {
                error = "내보내기를 취소했습니다."
            } catch (e: Exception) {
                error = describe(e)
            } finally {
                _state.value = ExportState.Done(outputs, error)
                ExportService.stop(app)
            }
        }
    }

    fun cancel() {
        job?.cancel()
    }

    /** 결과 화면을 닫을 때 호출한다. */
    fun clear() {
        if (!isRunning) _state.value = ExportState.Idle
    }

    private suspend fun exportOne(
        app: Context,
        project: Project,
        kind: OutputKind,
        plan: List<PlannedClip>,
        onProgress: (Float) -> Unit,
    ): ExportOutput {
        val dir = app.getExternalFilesDir(null) ?: app.cacheDir
        val tmp = File(dir, "export_${kind.fileSuffix}.mp4")
        tmp.delete()
        val built = CompositionFactory.build(project, kind, plan)
        val transformer = Transformer.Builder(app)
            .setVideoMimeType(MimeTypes.VIDEO_H264)
            .setAudioMimeType(MimeTypes.AUDIO_AAC)
            .build()
        try {
            coroutineScope {
                val poll = launch {
                    val holder = ProgressHolder()
                    while (isActive) {
                        if (transformer.getProgress(holder) == Transformer.PROGRESS_STATE_AVAILABLE) {
                            onProgress(holder.progress / 100f)
                        }
                        delay(400)
                    }
                }
                try {
                    suspendCancellableCoroutine { cont ->
                        transformer.addListener(object : Transformer.Listener {
                            override fun onCompleted(composition: Composition, exportResult: ExportResult) {
                                if (cont.isActive) cont.resume(Unit)
                            }

                            override fun onError(
                                composition: Composition,
                                exportResult: ExportResult,
                                exportException: ExportException,
                            ) {
                                if (cont.isActive) cont.resumeWithException(exportException)
                            }
                        })
                        transformer.start(built.composition, tmp.absolutePath)
                        cont.invokeOnCancellation { mainHandler.post { runCatching { transformer.cancel() } } }
                    }
                } finally {
                    poll.cancel()
                }
            }
            onProgress(1f)
            val stamp = SimpleDateFormat("yyyyMMdd_HHmmss", Locale.US).format(Date())
            val base = project.videoName.substringBeforeLast('.').take(40).ifBlank { "tennis" }
            val name = "${base}_${kind.fileSuffix}_$stamp.mp4"
            val uri = withContext(Dispatchers.IO) { saveToGallery(app, tmp, name) }
            return ExportOutput(kind, uri, name, EditPlanner.outputDurationMs(plan))
        } finally {
            tmp.delete()
            built.painter.release()
        }
    }

    /** 갤러리에서 보이도록 Movies/TennisEdit 폴더에 저장한다. */
    private fun saveToGallery(app: Context, file: File, name: String): Uri {
        val resolver = app.contentResolver
        val values = ContentValues().apply {
            put(MediaStore.Video.Media.DISPLAY_NAME, name)
            put(MediaStore.Video.Media.MIME_TYPE, "video/mp4")
            put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/TennisEdit")
            put(MediaStore.Video.Media.IS_PENDING, 1)
        }
        val collection = MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
        val uri = resolver.insert(collection, values) ?: error("저장할 위치를 만들지 못했습니다.")
        try {
            resolver.openOutputStream(uri)!!.use { out -> file.inputStream().use { it.copyTo(out, 1 shl 16) } }
            values.clear()
            values.put(MediaStore.Video.Media.IS_PENDING, 0)
            resolver.update(uri, values, null, null)
        } catch (e: Exception) {
            resolver.delete(uri, null, null)
            throw e
        }
        return uri
    }

    private fun describe(e: Exception): String = when (e) {
        is ExportException -> "영상을 만드는 중 오류가 났습니다 (${e.errorCodeName})."
        else -> "오류: ${e.message ?: e.javaClass.simpleName}"
    }
}
