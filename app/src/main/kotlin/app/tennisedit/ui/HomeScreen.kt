package app.tennisedit.ui

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import app.tennisedit.AnalysisState
import app.tennisedit.core.Project
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun HomeScreen(
    projects: List<Project>,
    onPickVideo: () -> Unit,
    onOpen: (Project) -> Unit,
    onDelete: (Project) -> Unit,
) {
    var deleting by remember { mutableStateOf<Project?>(null) }
    val dateFormat = remember { SimpleDateFormat("M월 d일 HH:mm", Locale.KOREA) }

    LazyColumn(
        modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        item {
            Spacer(Modifier.height(20.dp))
            Text("테니스 편집기", style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
            Spacer(Modifier.height(6.dp))
            Text(
                "경기 영상에서 랠리만 골라 편집본을 만듭니다.",
                style = MaterialTheme.typography.bodyMedium,
                color = Dim,
            )
            Spacer(Modifier.height(18.dp))
            Button(onClick = onPickVideo, modifier = Modifier.fillMaxWidth().height(56.dp)) {
                Text("경기 영상 고르기", style = MaterialTheme.typography.titleMedium)
            }
            Spacer(Modifier.height(14.dp))
            Surface(
                color = MaterialTheme.colorScheme.surfaceContainer,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("잘 나오게 찍는 법", style = MaterialTheme.typography.labelLarge, color = Accent)
                    Text(
                        "· 삼각대로 코트 뒤쪽 가운데에 고정해서 찍기\n" +
                            "· 1080p로 찍기(4K는 처리가 오래 걸립니다)\n" +
                            "· 타구음으로 랠리를 찾으므로 소리가 녹음돼야 합니다",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant,
                    )
                }
            }
            if (projects.isNotEmpty()) {
                Spacer(Modifier.height(20.dp))
                Text("작업한 영상", style = MaterialTheme.typography.titleSmall, color = Dim)
            }
        }
        items(projects, key = { it.id }) { p ->
            Surface(
                color = MaterialTheme.colorScheme.surfaceContainer,
                shape = RoundedCornerShape(14.dp),
                modifier = Modifier.fillMaxWidth().clickable { onOpen(p) },
            ) {
                Row(Modifier.padding(start = 14.dp, top = 8.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(p.videoName, maxLines = 1, overflow = TextOverflow.Ellipsis, fontWeight = FontWeight.Medium)
                        Text(
                            "${dateFormat.format(Date(p.createdAtMs))} · ${formatLength(p.durationMs)} · 랠리 ${p.clips.size}개",
                            style = MaterialTheme.typography.bodySmall,
                            color = Dim,
                        )
                    }
                    TextButton(onClick = { deleting = p }) { Text("삭제", color = Dim) }
                }
            }
        }
        item { Spacer(Modifier.height(24.dp)) }
    }

    deleting?.let { p ->
        AlertDialog(
            onDismissRequest = { deleting = null },
            title = { Text("작업을 삭제할까요?") },
            text = { Text("표시해 둔 랠리와 점수가 지워집니다. 원본 영상과 이미 만든 편집본은 그대로 남습니다.") },
            confirmButton = {
                TextButton(onClick = {
                    onDelete(p)
                    deleting = null
                }) { Text("삭제") }
            },
            dismissButton = { TextButton(onClick = { deleting = null }) { Text("취소") } },
        )
    }
}

@Composable
fun AnalyzingScreen(state: AnalysisState, onCancel: () -> Unit) {
    Box(Modifier.fillMaxSize().padding(32.dp), contentAlignment = Alignment.Center) {
        Column(horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(16.dp)) {
            if (state.error != null) {
                Text("분석하지 못했습니다", style = MaterialTheme.typography.titleMedium)
                Text(state.error, textAlign = TextAlign.Center, color = Dim)
                Button(onClick = onCancel) { Text("돌아가기") }
            } else {
                val progress = state.progress ?: 0f
                if (progress <= 0f) CircularProgressIndicator()
                Text("타구음으로 랠리를 찾는 중", style = MaterialTheme.typography.titleMedium)
                LinearProgressIndicator(progress = { progress }, modifier = Modifier.fillMaxWidth())
                Text("${(progress * 100).toInt()}%", color = Dim)
                Text(
                    "한 시간짜리 영상은 1~2분쯤 걸립니다.",
                    style = MaterialTheme.typography.bodySmall,
                    color = Dim,
                )
                OutlinedButton(onClick = onCancel) { Text("취소") }
            }
        }
    }
}
