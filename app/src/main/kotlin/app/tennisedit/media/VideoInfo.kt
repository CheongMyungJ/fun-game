package app.tennisedit.media

import android.content.Context
import android.media.MediaMetadataRetriever
import android.net.Uri
import android.provider.OpenableColumns

/** 영상 파일의 기본 정보. 크기는 화면에 보이는 방향 기준. */
data class VideoInfo(val name: String, val durationMs: Long, val width: Int, val height: Int)

fun readVideoInfo(context: Context, uri: Uri): VideoInfo {
    var found: String? = null
    runCatching {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst() && !c.isNull(0)) found = c.getString(0)
        }
    }
    // 파일 경로로 직접 연 경우에는 경로의 파일 이름을 쓴다.
    val name = found?.takeIf { it.isNotBlank() }
        ?: uri.lastPathSegment?.takeIf { uri.scheme == "file" && it.isNotBlank() }
        ?: "영상"
    val retriever = MediaMetadataRetriever()
    try {
        retriever.setDataSource(context, uri)
        fun meta(key: Int) = retriever.extractMetadata(key)?.toLongOrNull() ?: 0L
        val duration = meta(MediaMetadataRetriever.METADATA_KEY_DURATION)
        var width = meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH).toInt()
        var height = meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT).toInt()
        val rotation = meta(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION).toInt()
        if (rotation == 90 || rotation == 270) {
            val t = width
            width = height
            height = t
        }
        return VideoInfo(name, duration, width, height)
    } finally {
        runCatching { retriever.release() }
    }
}
