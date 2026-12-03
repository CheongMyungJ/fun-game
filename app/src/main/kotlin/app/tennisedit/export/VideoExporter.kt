package app.tennisedit.export

import android.content.Context
import android.os.Handler
import android.os.Looper
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.transformer.Composition
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.ProgressHolder
import androidx.media3.transformer.Transformer
import app.tennisedit.core.OutputKind
import app.tennisedit.core.PlannedClip
import app.tennisedit.core.Project
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.suspendCancellableCoroutine
import java.io.File
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** 편집 계획 하나를 영상 파일 하나로 만든다. */
@UnstableApi
object VideoExporter {
    private val mainHandler = Handler(Looper.getMainLooper())

    /**
     * [plan]대로 [output] 파일을 만든다. 메인 스레드에서 불러야 한다.
     * 취소되면 만들던 작업을 멈춘다. 실패하면 [ExportException]을 던진다.
     */
    suspend fun export(
        context: Context,
        project: Project,
        kind: OutputKind,
        plan: List<PlannedClip>,
        output: File,
        onProgress: (Float) -> Unit,
    ) {
        check(Looper.myLooper() == Looper.getMainLooper()) { "메인 스레드에서 불러야 합니다" }
        val built = CompositionFactory.build(project, kind, plan)
        val transformer = Transformer.Builder(context)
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
                        transformer.start(built.composition, output.absolutePath)
                        cont.invokeOnCancellation { mainHandler.post { runCatching { transformer.cancel() } } }
                    }
                } finally {
                    poll.cancel()
                }
            }
            onProgress(1f)
        } finally {
            built.painter.release()
        }
    }
}
