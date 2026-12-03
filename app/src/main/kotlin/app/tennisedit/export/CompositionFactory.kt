package app.tennisedit.export

import androidx.media3.common.C
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.audio.SpeedProvider
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.Crop
import androidx.media3.effect.OverlayEffect
import androidx.media3.effect.Presentation
import androidx.media3.effect.TextureOverlay
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.EditedMediaItemSequence
import androidx.media3.transformer.Effects
import app.tennisedit.core.OutputKind
import app.tennisedit.core.PlannedClip
import app.tennisedit.core.Project
import com.google.common.collect.ImmutableList
import kotlin.math.min
import kotlin.math.roundToInt

/** 편집 계획을 실제 영상 합성 작업으로 바꾼다. */
@UnstableApi
object CompositionFactory {
    private const val MAX_SHORT_SIDE = 1080
    private const val SHORTS_WIDTH = 1080
    private const val SHORTS_HEIGHT = 1920

    /** 세로 쇼츠에서 가로 영상의 가운데만 쓰는 비율(4:3). */
    private const val SHORTS_CROP_ASPECT = 4f / 3f

    class Built(val composition: Composition, val painter: OverlayPainter)

    fun build(project: Project, kind: OutputKind, plan: List<PlannedClip>): Built {
        val srcW = if (project.videoWidth > 0) project.videoWidth else 1920
        val srcH = if (project.videoHeight > 0) project.videoHeight else 1080
        val srcAspect = srcW.toFloat() / srcH
        val vertical = kind == OutputKind.SHORTS

        val layout = ArrayList<Effect>()
        val outW: Int
        val outH: Int
        val painter: OverlayPainter
        if (vertical) {
            var aspect = srcAspect
            if (srcAspect > SHORTS_CROP_ASPECT) {
                val keep = SHORTS_CROP_ASPECT / srcAspect
                layout.add(Crop(-keep, keep, -1f, 1f))
                aspect = SHORTS_CROP_ASPECT
            }
            layout.add(Presentation.createForWidthAndHeight(SHORTS_WIDTH, SHORTS_HEIGHT, Presentation.LAYOUT_SCALE_TO_FIT))
            outW = SHORTS_WIDTH
            outH = SHORTS_HEIGHT
            painter = OverlayPainter(videoAspect = aspect)
        } else {
            val shortSide = min(srcW, srcH)
            if (shortSide > MAX_SHORT_SIDE) {
                layout.add(Presentation.createForShortSide(MAX_SHORT_SIDE))
                val scale = MAX_SHORT_SIDE.toFloat() / shortSide
                outW = (srcW * scale).roundToInt()
                outH = (srcH * scale).roundToInt()
            } else {
                outW = srcW
                outH = srcH
            }
            painter = OverlayPainter(videoAspect = null)
        }

        val items = plan.map { clip ->
            val mediaItem = MediaItem.Builder()
                .setUri(project.videoUri)
                .setClippingConfiguration(
                    MediaItem.ClippingConfiguration.Builder()
                        .setStartPositionMs(clip.startMs)
                        .setEndPositionMs(clip.endMs)
                        .build()
                )
                .build()
            val videoEffects = ArrayList<Effect>(layout)
            val hasOverlay = clip.scoreBefore != null || clip.shotTimesMs.isNotEmpty() ||
                clip.title != null || clip.badge != null
            if (hasOverlay) {
                videoEffects.add(OverlayEffect(ImmutableList.of<TextureOverlay>(ClipOverlay(painter, clip, outW, outH))))
            }
            val builder = EditedMediaItem.Builder(mediaItem)
                .setEffects(Effects(emptyList(), videoEffects))
            if (clip.speed != 1f) builder.setSpeed(ConstantSpeed(clip.speed))
            builder.build()
        }

        val composition = Composition.Builder(EditedMediaItemSequence.withAudioAndVideoFrom(items))
            // HDR로 찍은 영상은 일반 밝기로 바꿔서 만든다. 자막을 얹기 쉽고 어디서나 재생된다.
            .setHdrMode(Composition.HDR_MODE_TONE_MAP_HDR_TO_SDR_USING_OPEN_GL)
            .build()
        return Built(composition, painter)
    }

    private class ConstantSpeed(private val speed: Float) : SpeedProvider {
        override fun getSpeed(timeUs: Long): Float = speed
        override fun getNextSpeedChangeTimeUs(timeUs: Long): Long = C.TIME_UNSET
    }
}
