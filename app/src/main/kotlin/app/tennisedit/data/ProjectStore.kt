package app.tennisedit.data

import app.tennisedit.core.Envelope
import app.tennisedit.core.Project
import kotlinx.serialization.json.Json
import java.io.DataInputStream
import java.io.DataOutputStream
import java.io.File

/** 프로젝트(영상 하나에 대한 랠리·점수·설정)를 앱 내부 저장소에 JSON으로 보관한다. */
class ProjectStore(private val dir: File) {
    private val json = Json {
        ignoreUnknownKeys = true
        encodeDefaults = true
    }

    init {
        dir.mkdirs()
    }

    private fun file(id: String) = File(dir, "$id.json")
    private fun envelopeFile(id: String) = File(dir, "$id.env")

    fun list(): List<Project> =
        (dir.listFiles { f -> f.name.endsWith(".json") } ?: emptyArray())
            .mapNotNull { runCatching { json.decodeFromString<Project>(it.readText()) }.getOrNull() }
            .sortedByDescending { it.createdAtMs }

    fun load(id: String): Project? =
        runCatching { json.decodeFromString<Project>(file(id).readText()) }.getOrNull()

    fun save(project: Project) {
        val target = file(project.id)
        val tmp = File(dir, "${project.id}.json.tmp")
        tmp.writeText(json.encodeToString(Project.serializer(), project))
        if (!tmp.renameTo(target)) {
            target.writeText(tmp.readText())
            tmp.delete()
        }
    }

    fun delete(id: String) {
        file(id).delete()
        envelopeFile(id).delete()
    }

    /** 소리 분석 결과를 남겨 두면 민감도를 바꿔 다시 감지할 때 영상을 다시 읽지 않아도 된다. */
    fun saveEnvelope(id: String, envelope: Envelope) {
        DataOutputStream(envelopeFile(id).outputStream().buffered(1 shl 16)).use { out ->
            out.writeDouble(envelope.frameSeconds)
            out.writeInt(envelope.size)
            for (v in envelope.db) out.writeFloat(v)
        }
    }

    fun loadEnvelope(id: String): Envelope? = runCatching {
        DataInputStream(envelopeFile(id).inputStream().buffered(1 shl 16)).use { input ->
            val frameSeconds = input.readDouble()
            val size = input.readInt()
            val db = FloatArray(size) { input.readFloat() }
            Envelope(db, frameSeconds)
        }
    }.getOrNull()
}
