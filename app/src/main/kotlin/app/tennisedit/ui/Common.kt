package app.tennisedit.ui

import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

val Accent = Color(0xFFD7F25B)
val OnAccent = Color(0xFF10180F)
val Dim = Color(0xFF9AA59E)
val Danger = Color(0xFFFF8A80)

private val AppColors = darkColorScheme(
    primary = Accent,
    onPrimary = OnAccent,
    primaryContainer = Color(0xFF2E3A1C),
    onPrimaryContainer = Color(0xFFE9F7B0),
    secondary = Color(0xFF8FD3A8),
    onSecondary = Color(0xFF0C1F14),
    secondaryContainer = Color(0xFF24332B),
    onSecondaryContainer = Color(0xFFDDEBE2),
    background = Color(0xFF0F1512),
    onBackground = Color(0xFFE6ECE8),
    surface = Color(0xFF0F1512),
    onSurface = Color(0xFFE6ECE8),
    surfaceVariant = Color(0xFF1B2620),
    onSurfaceVariant = Color(0xFFB7C2BB),
    surfaceContainer = Color(0xFF17201B),
    surfaceContainerHigh = Color(0xFF1E2923),
    surfaceContainerHighest = Color(0xFF263229),
    outline = Color(0xFF55615A),
    outlineVariant = Color(0xFF2F3A33),
    error = Danger,
)

@Composable
fun AppTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = AppColors, content = content)
}

/** 화면 맨 위의 제목 줄. */
@Composable
fun TopBar(title: String, onBack: (() -> Unit)?, actions: @Composable RowScope.() -> Unit = {}) {
    Row(
        modifier = Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (onBack != null) {
            TextButton(onClick = onBack) { Text("← 뒤로") }
        }
        Text(
            text = title,
            modifier = Modifier.weight(1f).padding(horizontal = if (onBack == null) 16.dp else 4.dp),
            style = MaterialTheme.typography.titleMedium,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
        )
        actions()
    }
}

/** 0:07, 12:34, 1:02:03 꼴의 시각. */
fun formatClock(ms: Long): String {
    val total = (ms / 1000).coerceAtLeast(0)
    val h = total / 3600
    val m = (total % 3600) / 60
    val s = total % 60
    return if (h > 0) "%d:%02d:%02d".format(h, m, s) else "%d:%02d".format(m, s)
}

/** 14초, 2분 5초 꼴의 길이. */
fun formatLength(ms: Long): String {
    val total = ((ms + 500) / 1000).coerceAtLeast(0)
    val m = total / 60
    val s = total % 60
    return when {
        m == 0L -> "${s}초"
        s == 0L -> "${m}분"
        else -> "${m}분 ${s}초"
    }
}
