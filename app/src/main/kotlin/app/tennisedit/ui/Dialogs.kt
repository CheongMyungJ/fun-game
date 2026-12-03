package app.tennisedit.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import app.tennisedit.core.MatchFormat
import app.tennisedit.core.Project
import app.tennisedit.core.Side
import kotlin.math.roundToInt

/** 여러 선택지 중 하나를 고르는 버튼 줄. */
@Composable
fun <T> ChoiceRow(options: List<Pair<T, String>>, selected: T, onSelect: (T) -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(6.dp), modifier = Modifier.fillMaxWidth()) {
        for ((value, label) in options) {
            val active = value == selected
            Button(
                onClick = { onSelect(value) },
                colors = if (active) {
                    ButtonDefaults.buttonColors()
                } else {
                    ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.surfaceContainerHighest,
                        contentColor = MaterialTheme.colorScheme.onSurface,
                    )
                },
                contentPadding = androidx.compose.foundation.layout.PaddingValues(horizontal = 6.dp),
                modifier = Modifier.weight(1f).height(40.dp),
            ) { Text(label, maxLines = 1, style = MaterialTheme.typography.labelLarge) }
        }
    }
}

@Composable
private fun Label(text: String) {
    Text(text, style = MaterialTheme.typography.labelMedium, color = Dim, modifier = Modifier.padding(top = 6.dp))
}

@Composable
fun MatchSettingsDialog(
    project: Project,
    onDismiss: () -> Unit,
    onSave: (nameA: String, nameB: String, format: MatchFormat) -> Unit,
) {
    var nameA by remember { mutableStateOf(project.nameA) }
    var nameB by remember { mutableStateOf(project.nameB) }
    var format by remember { mutableStateOf(project.format) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("경기 설정") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = nameA,
                        onValueChange = { nameA = it.take(12) },
                        label = { Text("내 이름(팀)") },
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                    OutlinedTextField(
                        value = nameB,
                        onValueChange = { nameB = it.take(12) },
                        label = { Text("상대 이름(팀)") },
                        singleLine = true,
                        modifier = Modifier.weight(1f),
                    )
                }
                Label("첫 게임 서브")
                ChoiceRow(
                    listOf(Side.A to nameA.ifBlank { "나" }, Side.B to nameB.ifBlank { "상대" }),
                    format.firstServer,
                ) { format = format.copy(firstServer = it) }

                Label("세트")
                ChoiceRow(listOf(1 to "1세트", 2 to "3세트(2선승)"), format.setsToWin) {
                    format = format.copy(setsToWin = it)
                }

                Label("한 세트 게임 수")
                ChoiceRow(listOf(4 to "4게임", 6 to "6게임"), format.gamesPerSet) { games ->
                    // 타이브레이크 시점은 게임 수에 맞춰 같은 종류로 옮긴다.
                    val tiebreak = when (format.tiebreakAt) {
                        0 -> 0
                        format.gamesPerSet -> games
                        else -> games - 1
                    }
                    format = format.copy(gamesPerSet = games, tiebreakAt = tiebreak)
                }

                Label("타이브레이크")
                val g = format.gamesPerSet
                ChoiceRow(
                    listOf(g to "$g:$g 에서", (g - 1) to "${g - 1}:${g - 1} 에서", 0 to "없음"),
                    format.tiebreakAt,
                ) { format = format.copy(tiebreakAt = it) }

                Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                    Column(Modifier.weight(1f)) {
                        Text("노애드")
                        Text("듀스에서 한 포인트로 게임을 정합니다", style = MaterialTheme.typography.bodySmall, color = Dim)
                    }
                    Switch(checked = format.noAd, onCheckedChange = { format = format.copy(noAd = it) })
                }
                if (format.setsToWin > 1) {
                    Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.fillMaxWidth()) {
                        Column(Modifier.weight(1f)) {
                            Text("마지막 세트는 10점 타이브레이크")
                            Text("세트 스코어 1:1이면 매치 타이브레이크로", style = MaterialTheme.typography.bodySmall, color = Dim)
                        }
                        Switch(
                            checked = format.finalSetSuperTiebreak,
                            onCheckedChange = { format = format.copy(finalSetSuperTiebreak = it) },
                        )
                    }
                }
            }
        },
        confirmButton = {
            TextButton(onClick = { onSave(nameA.trim().ifBlank { "나" }, nameB.trim().ifBlank { "상대" }, format) }) {
                Text("저장")
            }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("취소") } },
    )
}

@Composable
fun SensitivityDialog(current: Int, onDismiss: () -> Unit, onConfirm: (Int) -> Unit) {
    var level by remember { mutableFloatStateOf(current.toFloat()) }
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("민감도 바꿔 다시 찾기") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(
                    "랠리를 너무 적게 찾았으면 올리고, 엉뚱한 구간이 많으면 내리세요. " +
                        "자동으로 찾은 랠리와 득점 표시는 새로 만들어지고, 직접 추가한 항목은 남습니다.",
                    style = MaterialTheme.typography.bodySmall,
                )
                Slider(value = level, onValueChange = { level = it }, valueRange = 1f..5f, steps = 3)
                Text(
                    when (level.roundToInt()) {
                        1 -> "1 · 아주 큰 타구음만"
                        2 -> "2 · 큰 타구음 위주"
                        3 -> "3 · 보통"
                        4 -> "4 · 작은 타구음도"
                        else -> "5 · 아주 작은 소리까지"
                    },
                    color = Accent,
                )
            }
        },
        confirmButton = { TextButton(onClick = { onConfirm(level.roundToInt()) }) { Text("다시 찾기") } },
        dismissButton = { TextButton(onClick = onDismiss) { Text("취소") } },
    )
}

@Composable
fun AddPointDialog(nameA: String, nameB: String, onDismiss: () -> Unit, onPick: (Side) -> Unit) {
    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("영상 없는 포인트 추가") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(
                    "에이스나 더블폴트처럼 랠리로 잡히지 않은 포인트를 점수에만 반영합니다. " +
                        "선택한 랠리 바로 뒤에 들어갑니다.",
                    style = MaterialTheme.typography.bodySmall,
                )
                Button(onClick = { onPick(Side.A) }, modifier = Modifier.fillMaxWidth()) { Text("$nameA 득점") }
                Button(onClick = { onPick(Side.B) }, modifier = Modifier.fillMaxWidth()) { Text("$nameB 득점") }
            }
        },
        confirmButton = {},
        dismissButton = { TextButton(onClick = onDismiss) { Text("취소") } },
    )
}
