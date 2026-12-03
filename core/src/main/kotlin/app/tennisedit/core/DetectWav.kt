package app.tennisedit.core

import java.io.DataInputStream
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder

/** 16비트 PCM WAV 파일을 읽어 [Envelope]로 만든다. 감지 로직을 PC에서 시험할 때 쓴다. */
fun envelopeFromWav(file: File): Envelope {
    DataInputStream(file.inputStream().buffered(1 shl 16)).use { input ->
        val header = ByteArray(12)
        input.readFully(header)
        require(String(header, 0, 4) == "RIFF" && String(header, 8, 4) == "WAVE") { "WAV 파일이 아닙니다" }
        var channels = 1
        var sampleRate = 48000
        var bits = 16
        val chunkHeader = ByteArray(8)
        while (true) {
            input.readFully(chunkHeader)
            val id = String(chunkHeader, 0, 4)
            val size = ByteBuffer.wrap(chunkHeader, 4, 4).order(ByteOrder.LITTLE_ENDIAN).int
            if (id == "fmt ") {
                val fmt = ByteArray(size)
                input.readFully(fmt)
                val bb = ByteBuffer.wrap(fmt).order(ByteOrder.LITTLE_ENDIAN)
                bb.short
                channels = bb.short.toInt()
                sampleRate = bb.int
                bb.int
                bb.short
                bits = bb.short.toInt()
                require(bits == 16) { "16비트 PCM만 지원합니다" }
            } else if (id == "data") {
                val builder = EnvelopeBuilder(sampleRate)
                val bytes = ByteArray(1 shl 16)
                val shorts = ShortArray(bytes.size / 2)
                var remaining = if (size <= 0) Long.MAX_VALUE else size.toLong() and 0xFFFFFFFFL
                var carry = 0
                while (remaining > 0) {
                    val want = minOf(bytes.size - carry.toLong(), remaining).toInt()
                    val read = input.read(bytes, carry, want)
                    if (read < 0) break
                    remaining -= read
                    val total = carry + read
                    val frameBytes = 2 * channels
                    val usable = total - total % frameBytes
                    ByteBuffer.wrap(bytes, 0, usable).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(shorts, 0, usable / 2)
                    builder.addPcm16(shorts, usable / 2, channels)
                    carry = total - usable
                    System.arraycopy(bytes, usable, bytes, 0, carry)
                }
                return builder.build()
            } else {
                input.skipBytes(size + (size and 1))
            }
        }
    }
    @Suppress("UNREACHABLE_CODE")
    error("data 청크가 없습니다")
}

private fun fmt(ms: Long): String {
    val s = ms / 1000.0
    return "%d:%05.2f".format((s / 60).toInt(), s % 60)
}

/** 사용법: detectWav <파일.wav> [민감도 1~5] */
fun main(args: Array<String>) {
    if (args.isEmpty()) {
        println("usage: detectWav <file.wav> [sensitivity 1..5]")
        return
    }
    val env = envelopeFromWav(File(args[0]))
    val params = DetectParams(sensitivity = args.getOrNull(1)?.toIntOrNull() ?: DetectParams.DEFAULT_SENSITIVITY)
    val result = RallyDetector.detect(env, params)
    println("길이 %.1f초, 타구음 후보 %d개(큰 소리 %d개), 기준 %.1f dB".format(
        env.durationSeconds, result.hits.size, result.hits.count { it.strong }, result.referenceDb))
    for (r in result.rallies) {
        println("%s #%-3d %s ~ %s  %5.1f초  타구 %2d (큰 소리 %d)".format(
            if (r.included) "O" else "-", r.id, fmt(r.startMs), fmt(r.endMs), r.durationMs / 1000.0, r.shotCount, r.strongHits))
    }
    val kept = result.rallies.filter { it.included }
    println("포함 %d개, 합계 %.1f초 / 후보 %d개".format(kept.size, kept.sumOf { it.durationMs } / 1000.0, result.rallies.size))
    if (args.contains("--hits")) {
        for (h in result.hits) println("  %s %s %.1f".format(fmt(h.timeMs), if (h.strong) "S" else "w", h.levelDb))
    }
}
