package app.tennisedit.ui

import android.graphics.Color as AndroidColor
import androidx.annotation.OptIn
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.min
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LifecycleEventEffect
import androidx.media3.common.MediaItem
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.PlayerView
import app.tennisedit.AppViewModel
import app.tennisedit.core.EditPlanner
import app.tennisedit.core.Project
import app.tennisedit.core.Rally
import app.tennisedit.core.ScoreState
import app.tennisedit.core.Side
import kotlinx.coroutines.delay

/** 세트·게임·포인트를 한 줄로. 예: "6-4 2-1 (30-15)" */
fun scoreLine(s: ScoreState): String {
    val sets = s.completedSets.joinToString(" ") { "${it.gamesA}-${it.gamesB}" }
    if (s.matchWinner != null) return "$sets 경기 끝"
    val games = "${s.gamesA}-${s.gamesB}"
    val points = "(${s.pointLabel(Side.A)}-${s.pointLabel(Side.B)})"
    return listOf(sets, games, points).filter { it.isNotBlank() }.joinToString(" ")
}

@OptIn(UnstableApi::class)
@Composable
fun ReviewScreen(project: Project, vm: AppViewModel, onBack: () -> Unit, onExport: () -> Unit) {
    val context = LocalContext.current
    var selectedId by rememberSaveable { mutableStateOf<Int?>(null) }
    var showExcluded by rememberSaveable { mutableStateOf(false) }
    var showTrim by rememberSaveable { mutableStateOf(false) }
    var menuOpen by remember { mutableStateOf(false) }
    var settingsOpen by remember { mutableStateOf(false) }
    var sensitivityOpen by remember { mutableStateOf(false) }
    var addPointOpen by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf<String?>(null) }

    val ordered = remember(project.rallies) { project.rallies.sortedBy { it.startMs } }
    val visible = remember(ordered, showExcluded) { if (showExcluded) ordered else ordered.filter { it.included } }
    val excludedCount = remember(ordered) { ordered.count { !it.included } }
    val scores = remember(project.rallies, project.format) { EditPlanner.scoreByRally(project) }
    val finalScore = remember(project.rallies, project.format) { EditPlanner.finalScore(project) }
    val selected = ordered.firstOrNull { it.id == selectedId }
    val clips = project.clips

    // ---- 재생기 ----
    var playerError by remember { mutableStateOf<String?>(null) }
    val player = remember(project.videoUri) {
        ExoPlayer.Builder(context).build().apply {
            setMediaItem(MediaItem.fromUri(project.videoUri))
            prepare()
        }
    }
    DisposableEffect(player) {
        val listener = object : Player.Listener {
            override fun onPlayerError(error: PlaybackException) {
                playerError = "영상을 열 수 없습니다. 원본 파일이 옮겨졌거나 지워졌는지 확인해 주세요."
            }
        }
        player.addListener(listener)
        onDispose {
            player.removeListener(listener)
            player.release()
        }
    }
    LifecycleEventEffect(Lifecycle.Event.ON_PAUSE) { player.pause() }

    var positionMs by remember { mutableLongStateOf(0L) }
    var isPlaying by remember { mutableStateOf(false) }
    var stopAtMs by remember { mutableStateOf<Long?>(null) }
    var scrub by remember { mutableFloatStateOf(-1f) }
    LaunchedEffect(player) {
        while (true) {
            positionMs = player.currentPosition
            isPlaying = player.isPlaying
            val stop = stopAtMs
            if (stop != null && player.isPlaying && positionMs >= stop) {
                player.pause()
                stopAtMs = null
            }
            delay(100)
        }
    }

    fun playRange(fromMs: Long, toMs: Long) {
        stopAtMs = toMs
        player.seekTo(fromMs.coerceAtLeast(0))
        player.play()
    }

    fun select(r: Rally, fromEnd: Boolean = false) {
        selectedId = r.id
        if (r.scoreOnly) {
            player.pause()
            return
        }
        val from = if (fromEnd) maxOf(r.startMs, (r.shotTimesMs.lastOrNull() ?: r.endMs) - 3500) else r.startMs
        playRange(from, r.endMs)
    }

    fun step(delta: Int, fromEnd: Boolean = false) {
        if (visible.isEmpty()) return
        val index = visible.indexOfFirst { it.id == selectedId }
        val next = if (index < 0) {
            if (delta > 0) visible.first() else visible.last()
        } else {
            visible.getOrNull(index + delta) ?: return
        }
        select(next, fromEnd)
    }

    /** 득점을 표시하고, 다음 랠리의 끝부분으로 넘어가 바로 이어서 표시할 수 있게 한다. */
    fun mark(r: Rally, side: Side) {
        val newWinner = if (r.winner == side) null else side
        vm.setWinner(r.id, newWinner)
        if (newWinner != null) {
            val index = visible.indexOfFirst { it.id == r.id }
            val next = visible.drop(index + 1).firstOrNull { it.included && !it.scoreOnly }
            if (next != null) select(next, fromEnd = true) else player.pause()
        }
    }

    val listState = rememberLazyListState()
    LaunchedEffect(selectedId, visible.size) {
        val index = visible.indexOfFirst { it.id == selectedId }
        if (index >= 0) listState.animateScrollToItem(maxOf(0, index - 1))
    }

    BoxWithConstraints(Modifier.fillMaxSize()) {
        val aspect = if (project.videoWidth > 0 && project.videoHeight > 0) {
            project.videoWidth.toFloat() / project.videoHeight
        } else {
            16f / 9f
        }
        val playerHeight = min(maxWidth / aspect, maxHeight * 0.36f)

        Column(Modifier.fillMaxSize()) {
            TopBar(title = project.videoName, onBack = onBack) {
                Box {
                    TextButton(onClick = { menuOpen = true }) { Text("더보기") }
                    DropdownMenu(expanded = menuOpen, onDismissRequest = { menuOpen = false }) {
                        DropdownMenuItem(
                            text = { Text("경기 설정(이름·방식)") },
                            onClick = {
                                menuOpen = false
                                settingsOpen = true
                            },
                        )
                        DropdownMenuItem(
                            text = { Text(if (showExcluded) "뺀 후보 숨기기" else "뺀 후보 보기 ($excludedCount)") },
                            onClick = {
                                menuOpen = false
                                showExcluded = !showExcluded
                            },
                        )
                        DropdownMenuItem(
                            text = { Text("이 랠리부터 경기 시작") },
                            enabled = selected != null,
                            onClick = {
                                menuOpen = false
                                selected?.let { vm.markMatchStart(it.id) }
                            },
                        )
                        DropdownMenuItem(
                            text = { Text("영상 없는 포인트 추가") },
                            onClick = {
                                menuOpen = false
                                addPointOpen = true
                            },
                        )
                        DropdownMenuItem(
                            text = { Text("지금 위치에 구간 추가") },
                            onClick = {
                                menuOpen = false
                                selectedId = vm.addManualClip(player.currentPosition)
                            },
                        )
                        DropdownMenuItem(
                            text = { Text("민감도 바꿔 다시 찾기") },
                            onClick = {
                                menuOpen = false
                                sensitivityOpen = true
                            },
                        )
                    }
                }
                Button(
                    onClick = {
                        player.pause()
                        onExport()
                    },
                    enabled = clips.isNotEmpty(),
                    contentPadding = PaddingValues(horizontal = 14.dp),
                    modifier = Modifier.padding(end = 8.dp),
                ) { Text("내보내기") }
            }

            Box(
                Modifier.fillMaxWidth().height(playerHeight).background(Color.Black).clickable {
                    stopAtMs = null
                    if (player.isPlaying) player.pause() else player.play()
                },
                contentAlignment = Alignment.Center,
            ) {
                AndroidView(
                    factory = { ctx ->
                        PlayerView(ctx).apply {
                            useController = false
                            setShutterBackgroundColor(AndroidColor.BLACK)
                            this.player = player
                        }
                    },
                    update = { it.player = player },
                    modifier = Modifier.fillMaxSize(),
                )
                playerError?.let {
                    Text(it, color = Color.White, modifier = Modifier.padding(24.dp))
                }
            }

            Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp), verticalAlignment = Alignment.CenterVertically) {
                TextButton(
                    onClick = {
                        stopAtMs = null
                        if (player.isPlaying) player.pause() else player.play()
                    },
                    contentPadding = PaddingValues(horizontal = 6.dp),
                ) { Text(if (isPlaying) "멈춤" else "재생") }
                val duration = project.durationMs.coerceAtLeast(1)
                Slider(
                    value = if (scrub >= 0f) scrub else (positionMs.toFloat() / duration).coerceIn(0f, 1f),
                    onValueChange = {
                        scrub = it
                        stopAtMs = null
                        player.seekTo((it * duration).toLong())
                    },
                    onValueChangeFinished = { scrub = -1f },
                    modifier = Modifier.weight(1f).height(36.dp),
                )
                Text(
                    "${formatClock(positionMs)} / ${formatClock(project.durationMs)}",
                    style = MaterialTheme.typography.labelMedium,
                    color = Dim,
                    modifier = Modifier.padding(start = 8.dp),
                )
            }

            // ---- 선택한 랠리 ----
            Surface(color = MaterialTheme.colorScheme.surfaceContainer, modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(horizontal = 12.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (selected == null) {
                        Text(
                            if (visible.isEmpty()) {
                                "찾은 랠리가 없습니다. 더보기에서 민감도를 올려 다시 찾아보세요."
                            } else {
                                "아래 목록에서 랠리를 눌러 확인하세요. 누가 포인트를 땄는지 표시하면 점수판이 들어갑니다."
                            },
                            style = MaterialTheme.typography.bodySmall,
                            color = Dim,
                        )
                        FilledTonalButton(
                            onClick = { step(1) },
                            enabled = visible.isNotEmpty(),
                            modifier = Modifier.fillMaxWidth(),
                        ) { Text("첫 랠리부터 보기") }
                    } else {
                        val number = clips.indexOfFirst { it.id == selected.id } + 1
                        val score = scores[selected.id]
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(
                                when {
                                    selected.scoreOnly -> "영상 없는 포인트"
                                    !selected.included -> "뺀 후보"
                                    else -> "랠리 $number / ${clips.size}"
                                },
                                fontWeight = FontWeight.SemiBold,
                            )
                            Spacer(Modifier.width(8.dp))
                            if (!selected.scoreOnly) {
                                Text(
                                    "${formatLength(selected.durationMs)} · 타구 ${selected.shotCount}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = Dim,
                                )
                            }
                            Spacer(Modifier.weight(1f))
                            if (score != null) {
                                Text(scoreLine(score.second), style = MaterialTheme.typography.labelLarge, color = Accent)
                            }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            SmallButton("◀ 이전", Modifier.weight(1f)) { step(-1) }
                            SmallButton("처음부터", Modifier.weight(1f), enabled = !selected.scoreOnly) { select(selected) }
                            SmallButton("끝부분", Modifier.weight(1f), enabled = !selected.scoreOnly) { select(selected, fromEnd = true) }
                            SmallButton("다음 ▶", Modifier.weight(1f)) { step(1) }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            WinnerButton(project.nameA, selected.winner == Side.A, Modifier.weight(1f)) { mark(selected, Side.A) }
                            WinnerButton(project.nameB, selected.winner == Side.B, Modifier.weight(1f)) { mark(selected, Side.B) }
                        }
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            if (selected.manual) {
                                TextButton(onClick = {
                                    vm.deleteRally(selected.id)
                                    selectedId = null
                                }) { Text("삭제", color = Danger) }
                            }
                            if (!selected.scoreOnly) {
                                TextButton(onClick = {
                                    val nowIncluded = !selected.included
                                    vm.setIncluded(selected.id, nowIncluded)
                                    if (!nowIncluded && !showExcluded) step(1, fromEnd = false)
                                }) { Text(if (selected.included) "편집본에서 빼기" else "편집본에 넣기") }
                                Spacer(Modifier.weight(1f))
                                TextButton(onClick = { showTrim = !showTrim }) { Text(if (showTrim) "구간 조정 닫기" else "구간 조정") }
                            }
                        }
                        if (showTrim && !selected.scoreOnly) {
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text("시작", style = MaterialTheme.typography.labelMedium, color = Dim)
                                SmallButton("1초 앞으로", Modifier.weight(1f)) {
                                    vm.nudge(selected.id, -1000, 0)
                                    playRange(selected.startMs - 1000, selected.startMs + 2000)
                                }
                                SmallButton("1초 뒤로", Modifier.weight(1f)) {
                                    vm.nudge(selected.id, 1000, 0)
                                    playRange(selected.startMs + 1000, selected.startMs + 4000)
                                }
                            }
                            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                                Text("끝   ", style = MaterialTheme.typography.labelMedium, color = Dim)
                                SmallButton("1초 앞으로", Modifier.weight(1f)) {
                                    vm.nudge(selected.id, 0, -1000)
                                    playRange(selected.endMs - 4000, selected.endMs - 1000)
                                }
                                SmallButton("1초 뒤로", Modifier.weight(1f)) {
                                    vm.nudge(selected.id, 0, 1000)
                                    playRange(selected.endMs - 2000, selected.endMs + 1000)
                                }
                            }
                        }
                    }
                }
            }

            // ---- 요약 ----
            Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 6.dp), verticalAlignment = Alignment.CenterVertically) {
                Text(
                    "랠리 ${clips.size}개 · ${formatLength(clips.sumOf { it.durationMs })}",
                    style = MaterialTheme.typography.labelMedium,
                    color = Dim,
                    modifier = Modifier.weight(1f),
                )
                if (project.points.isNotEmpty()) {
                    Text(
                        "${project.nameA} ${scoreLine(finalScore)} ${project.nameB}",
                        style = MaterialTheme.typography.labelMedium,
                        color = Accent,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            message?.let {
                Text(it, style = MaterialTheme.typography.bodySmall, color = Accent, modifier = Modifier.padding(horizontal = 14.dp))
            }
            HorizontalDivider(color = MaterialTheme.colorScheme.outlineVariant)

            LazyColumn(state = listState, modifier = Modifier.fillMaxWidth().weight(1f)) {
                items(visible, key = { it.id }) { r ->
                    RallyRow(
                        rally = r,
                        number = clips.indexOfFirst { it.id == r.id } + 1,
                        project = project,
                        selected = r.id == selectedId,
                        onClick = { select(r) },
                    )
                }
                item { Spacer(Modifier.height(24.dp)) }
            }
        }
    }

    if (settingsOpen) {
        MatchSettingsDialog(
            project = project,
            onDismiss = { settingsOpen = false },
            onSave = { nameA, nameB, format ->
                vm.setNames(nameA, nameB)
                vm.setFormat(format)
                settingsOpen = false
            },
        )
    }
    if (sensitivityOpen) {
        SensitivityDialog(
            current = project.sensitivity,
            onDismiss = { sensitivityOpen = false },
            onConfirm = { level ->
                sensitivityOpen = false
                selectedId = null
                player.pause()
                vm.redetect(level) { ok ->
                    message = if (ok) null else "소리 분석 결과가 없어 다시 찾지 못했습니다. 영상을 새로 골라 주세요."
                }
            },
        )
    }
    if (addPointOpen) {
        AddPointDialog(
            nameA = project.nameA,
            nameB = project.nameB,
            onDismiss = { addPointOpen = false },
            onPick = { side ->
                addPointOpen = false
                val after = selected?.endMs ?: player.currentPosition
                selectedId = vm.addScoreOnlyPoint(after, side)
            },
        )
    }
}

@Composable
private fun SmallButton(label: String, modifier: Modifier = Modifier, enabled: Boolean = true, onClick: () -> Unit) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        modifier = modifier.height(38.dp),
        contentPadding = PaddingValues(horizontal = 4.dp),
    ) { Text(label, style = MaterialTheme.typography.labelLarge, maxLines = 1) }
}

@Composable
private fun WinnerButton(name: String, active: Boolean, modifier: Modifier, onClick: () -> Unit) {
    val colors = if (active) {
        ButtonDefaults.buttonColors()
    } else {
        ButtonDefaults.buttonColors(
            containerColor = MaterialTheme.colorScheme.surfaceContainerHighest,
            contentColor = MaterialTheme.colorScheme.onSurface,
        )
    }
    Button(onClick = onClick, colors = colors, modifier = modifier.height(50.dp), contentPadding = PaddingValues(horizontal = 8.dp)) {
        Text(
            if (active) "✓ $name 득점" else "$name 득점",
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            fontWeight = FontWeight.SemiBold,
        )
    }
}

@Composable
private fun RallyRow(rally: Rally, number: Int, project: Project, selected: Boolean, onClick: () -> Unit) {
    val background = if (selected) MaterialTheme.colorScheme.primaryContainer else Color.Transparent
    val dim = !rally.included
    Row(
        modifier = Modifier.fillMaxWidth().background(background).clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = when {
                rally.scoreOnly -> "·"
                dim -> "–"
                else -> number.toString()
            },
            modifier = Modifier.width(34.dp),
            color = if (dim) Dim else MaterialTheme.colorScheme.onSurface,
            fontWeight = FontWeight.SemiBold,
        )
        Column(Modifier.weight(1f)) {
            Text(
                if (rally.scoreOnly) "영상 없는 포인트" else "${formatClock(rally.startMs)} · ${formatLength(rally.durationMs)}",
                color = if (dim) Dim else MaterialTheme.colorScheme.onSurface,
            )
            if (!rally.scoreOnly) {
                Text(
                    buildString {
                        append("타구 ${rally.shotCount}")
                        if (rally.manual) append(" · 직접 추가")
                        if (dim) append(" · 뺌")
                    },
                    style = MaterialTheme.typography.bodySmall,
                    color = Dim,
                )
            }
        }
        val winner = rally.winner
        if (winner != null) {
            Surface(
                color = if (winner == Side.A) Accent else MaterialTheme.colorScheme.secondary,
                shape = RoundedCornerShape(8.dp),
            ) {
                Text(
                    if (winner == Side.A) project.nameA else project.nameB,
                    color = OnAccent,
                    style = MaterialTheme.typography.labelMedium,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
                )
            }
        }
    }
}
