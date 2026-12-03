package app.tennisedit.ui

import android.Manifest
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.view.WindowManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.annotation.OptIn
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.media3.common.util.UnstableApi
import app.tennisedit.core.EditPlanner
import app.tennisedit.core.ExportOptions
import app.tennisedit.core.OutputKind
import app.tennisedit.core.Project
import app.tennisedit.export.ExportManager
import app.tennisedit.export.ExportOutput
import app.tennisedit.export.ExportState

private fun kindLabel(kind: OutputKind): String = when (kind) {
    OutputKind.RALLIES -> "랠리 모음"
    OutputKind.HIGHLIGHTS -> "베스트 랠리 하이라이트"
    OutputKind.SHORTS -> "세로 쇼츠"
}

@OptIn(UnstableApi::class)
@Composable
fun ExportScreen(project: Project, onOptions: (ExportOptions) -> Unit, onBack: () -> Unit) {
    val context = LocalContext.current
    val state by ExportManager.state.collectAsStateWithLifecycle()
    val options = project.exportOptions
    val running = state is ExportState.Running

    // 만드는 동안에는 화면이 꺼지지 않게 한다.
    DisposableEffect(running) {
        val window = (context as? ComponentActivity)?.window
        if (running) window?.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        onDispose { window?.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
    }

    val notificationPermission = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
        ExportManager.start(context, project, options)
    }
    fun start() {
        if (Build.VERSION.SDK_INT >= 33) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        } else {
            ExportManager.start(context, project, options)
        }
    }

    Column(Modifier.fillMaxSize()) {
        TopBar(
            title = "내보내기",
            onBack = if (running) {
                null
            } else {
                {
                    ExportManager.clear()
                    onBack()
                }
            },
        )
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            when (val s = state) {
                is ExportState.Running -> {
                    Spacer(Modifier.height(24.dp))
                    Text("${kindLabel(s.kind)} 만드는 중 (${s.index + 1}/${s.total})", style = MaterialTheme.typography.titleMedium)
                    LinearProgressIndicator(progress = { s.progress }, modifier = Modifier.fillMaxWidth())
                    Text("${(s.progress * 100).toInt()}%", color = Dim)
                    Text(
                        "다른 앱을 써도 계속 만들어집니다. 폰이 따뜻해질 수 있고, 긴 영상은 시간이 꽤 걸립니다.",
                        style = MaterialTheme.typography.bodySmall,
                        color = Dim,
                    )
                    OutlinedButton(onClick = { ExportManager.cancel() }) { Text("취소") }
                }

                is ExportState.Done -> {
                    Spacer(Modifier.height(12.dp))
                    Text(
                        if (s.outputs.isEmpty()) "만들지 못했습니다" else "완성했습니다",
                        style = MaterialTheme.typography.titleLarge,
                        fontWeight = FontWeight.Bold,
                    )
                    s.error?.let { Text(it, color = Danger) }
                    if (s.outputs.isNotEmpty()) {
                        Text("갤러리의 Movies/TennisEdit 폴더에 저장했습니다.", style = MaterialTheme.typography.bodySmall, color = Dim)
                    }
                    for (output in s.outputs) OutputCard(context, output)
                    Spacer(Modifier.height(4.dp))
                    OutlinedButton(onClick = { ExportManager.clear() }, modifier = Modifier.fillMaxWidth()) { Text("다시 만들기") }
                    Button(
                        onClick = {
                            ExportManager.clear()
                            onBack()
                        },
                        modifier = Modifier.fillMaxWidth(),
                    ) { Text("랠리 목록으로") }
                }

                ExportState.Idle -> {
                    val plans = remember(project, options) {
                        OutputKind.entries.associateWith { EditPlanner.plan(project, it, options) }
                    }
                    val hasScore = remember(project) { project.points.isNotEmpty() }

                    Text("만들 영상", style = MaterialTheme.typography.titleSmall, color = Dim, modifier = Modifier.padding(top = 8.dp))
                    OptionRow(
                        "랠리 모음",
                        "랠리만 이어 붙인 전체 편집본 · " + describe(plans[OutputKind.RALLIES].orEmpty().let { it.size to EditPlanner.outputDurationMs(it) }),
                        options.rallies,
                    ) { onOptions(options.copy(rallies = it)) }
                    OptionRow(
                        "베스트 랠리 하이라이트",
                        "가장 긴 랠리 ${options.highlightCount}개를 5위부터 · " + formatLength(EditPlanner.outputDurationMs(plans[OutputKind.HIGHLIGHTS].orEmpty())),
                        options.highlights,
                    ) { onOptions(options.copy(highlights = it)) }
                    OptionRow(
                        "세로 쇼츠",
                        "60초 이내 세로 영상 · " + formatLength(EditPlanner.outputDurationMs(plans[OutputKind.SHORTS].orEmpty())),
                        options.shorts,
                    ) { onOptions(options.copy(shorts = it)) }

                    if (options.highlights || options.shorts) {
                        Text("하이라이트 랠리 수", style = MaterialTheme.typography.labelMedium, color = Dim)
                        ChoiceRow(listOf(3 to "3개", 5 to "5개", 10 to "10개"), options.highlightCount) {
                            onOptions(options.copy(highlightCount = it))
                        }
                    }

                    Text("화면에 넣을 것", style = MaterialTheme.typography.titleSmall, color = Dim, modifier = Modifier.padding(top = 8.dp))
                    OptionRow(
                        "점수판",
                        if (hasScore) "표시한 득점대로 점수가 올라갑니다" else "득점을 표시한 랠리가 없어 들어가지 않습니다",
                        options.showScore && hasScore,
                        enabled = hasScore,
                    ) { onOptions(options.copy(showScore = it)) }
                    OptionRow("랠리 횟수", "공을 칠 때마다 숫자가 올라갑니다", options.showRallyCount) {
                        onOptions(options.copy(showRallyCount = it))
                    }
                    OptionRow("마지막 샷 슬로모션", "하이라이트 랠리 뒤에 느린 화면으로 한 번 더", options.slowMoReplay) {
                        onOptions(options.copy(slowMoReplay = it))
                    }

                    Spacer(Modifier.height(6.dp))
                    Button(
                        onClick = { start() },
                        enabled = options.kinds.isNotEmpty() && project.clips.isNotEmpty(),
                        modifier = Modifier.fillMaxWidth().height(54.dp),
                    ) { Text("만들기 시작", style = MaterialTheme.typography.titleMedium) }
                    Spacer(Modifier.height(24.dp))
                }
            }
        }
    }
}

private fun describe(countAndLength: Pair<Int, Long>): String =
    "${countAndLength.first}개 · ${formatLength(countAndLength.second)}"

@Composable
private fun OptionRow(title: String, detail: String, checked: Boolean, enabled: Boolean = true, onChange: (Boolean) -> Unit) {
    Surface(
        color = MaterialTheme.colorScheme.surfaceContainer,
        shape = RoundedCornerShape(12.dp),
        modifier = Modifier.fillMaxWidth().clickable(enabled = enabled) { onChange(!checked) },
    ) {
        Row(Modifier.padding(start = 4.dp, end = 12.dp, top = 6.dp, bottom = 6.dp), verticalAlignment = Alignment.CenterVertically) {
            Checkbox(checked = checked, onCheckedChange = onChange, enabled = enabled)
            Column(Modifier.weight(1f)) {
                Text(title, fontWeight = FontWeight.Medium)
                Text(detail, style = MaterialTheme.typography.bodySmall, color = Dim)
            }
        }
    }
}

@Composable
private fun OutputCard(context: Context, output: ExportOutput) {
    Surface(color = MaterialTheme.colorScheme.surfaceContainer, shape = RoundedCornerShape(12.dp), modifier = Modifier.fillMaxWidth()) {
        Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("${kindLabel(output.kind)} · ${formatLength(output.durationMs)}", fontWeight = FontWeight.SemiBold)
            Text(output.name, style = MaterialTheme.typography.bodySmall, color = Dim)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button(onClick = { openVideo(context, output.uri) }, modifier = Modifier.weight(1f)) { Text("보기") }
                OutlinedButton(onClick = { shareVideo(context, output.uri) }, modifier = Modifier.weight(1f)) { Text("공유") }
            }
        }
    }
}

private fun openVideo(context: Context, uri: Uri) {
    val intent = Intent(Intent.ACTION_VIEW)
        .setDataAndType(uri, "video/mp4")
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    runCatching { context.startActivity(intent) }
}

private fun shareVideo(context: Context, uri: Uri) {
    val intent = Intent(Intent.ACTION_SEND)
        .setType("video/mp4")
        .putExtra(Intent.EXTRA_STREAM, uri)
        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
    runCatching { context.startActivity(Intent.createChooser(intent, "편집본 공유")) }
}
