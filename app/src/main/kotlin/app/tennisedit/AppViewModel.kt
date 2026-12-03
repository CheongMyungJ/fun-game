package app.tennisedit

import android.app.Application
import android.content.Intent
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import app.tennisedit.core.DetectParams
import app.tennisedit.core.ExportOptions
import app.tennisedit.core.MatchFormat
import app.tennisedit.core.Project
import app.tennisedit.core.Rally
import app.tennisedit.core.RallyDetector
import app.tennisedit.core.Side
import app.tennisedit.data.ProjectStore
import app.tennisedit.media.AudioAnalyzer
import app.tennisedit.media.readVideoInfo
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.File
import java.util.UUID

enum class Screen { HOME, ANALYZING, REVIEW, EXPORT }

/** 분석 진행 상태. [progress]가 null이면 대기 중. */
data class AnalysisState(val progress: Float? = null, val error: String? = null)

class AppViewModel(app: Application) : AndroidViewModel(app) {
    private val store = ProjectStore(File(app.filesDir, "projects"))

    private val _screen = MutableStateFlow(Screen.HOME)
    val screen: StateFlow<Screen> = _screen.asStateFlow()

    private val _projects = MutableStateFlow<List<Project>>(emptyList())
    val projects: StateFlow<List<Project>> = _projects.asStateFlow()

    private val _project = MutableStateFlow<Project?>(null)
    val project: StateFlow<Project?> = _project.asStateFlow()

    private val _analysis = MutableStateFlow(AnalysisState())
    val analysis: StateFlow<AnalysisState> = _analysis.asStateFlow()

    private var analysisJob: Job? = null

    init {
        refreshProjects()
    }

    fun refreshProjects() {
        viewModelScope.launch {
            _projects.value = withContext(Dispatchers.IO) { store.list() }
        }
    }

    fun goTo(screen: Screen) {
        _screen.value = screen
    }

    fun goHome() {
        _project.value = null
        _screen.value = Screen.HOME
        refreshProjects()
    }

    /** 새 영상을 골랐을 때: 소리를 분석해 랠리를 찾고 프로젝트로 저장한다. */
    fun createFromVideo(uri: Uri) {
        val app = getApplication<Application>()
        runCatching {
            app.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        _analysis.value = AnalysisState(progress = 0f)
        _screen.value = Screen.ANALYZING
        analysisJob = viewModelScope.launch {
            try {
                val info = withContext(Dispatchers.IO) { readVideoInfo(app, uri) }
                val envelope = AudioAnalyzer.analyze(app, uri) { p -> _analysis.value = AnalysisState(progress = p) }
                val id = UUID.randomUUID().toString()
                val project = withContext(Dispatchers.Default) {
                    val detected = RallyDetector.detect(envelope, DetectParams())
                    Project(
                        id = id,
                        videoUri = uri.toString(),
                        videoName = info.name,
                        durationMs = info.durationMs,
                        createdAtMs = System.currentTimeMillis(),
                        videoWidth = info.width,
                        videoHeight = info.height,
                        rallies = detected.rallies,
                        nextRallyId = detected.rallies.size + 1,
                    )
                }
                withContext(Dispatchers.IO) {
                    store.saveEnvelope(id, envelope)
                    store.save(project)
                }
                _project.value = project
                _analysis.value = AnalysisState()
                _screen.value = Screen.REVIEW
            } catch (e: CancellationException) {
                _analysis.value = AnalysisState()
                _screen.value = Screen.HOME
                throw e
            } catch (e: Exception) {
                _analysis.value = AnalysisState(error = e.message ?: "영상을 분석하지 못했습니다.")
            }
        }
    }

    fun cancelAnalysis() {
        analysisJob?.cancel()
        _analysis.value = AnalysisState()
        _screen.value = Screen.HOME
    }

    fun open(id: String) {
        viewModelScope.launch {
            val loaded = withContext(Dispatchers.IO) { store.load(id) } ?: return@launch
            _project.value = loaded
            _screen.value = Screen.REVIEW
        }
    }

    fun deleteProject(id: String) {
        viewModelScope.launch {
            withContext(Dispatchers.IO) { store.delete(id) }
            refreshProjects()
        }
    }

    private fun update(transform: (Project) -> Project) {
        val current = _project.value ?: return
        val next = transform(current)
        if (next == current) return
        _project.value = next
        viewModelScope.launch(Dispatchers.IO) { store.save(next) }
    }

    private fun Project.mapRally(id: Int, transform: (Rally) -> Rally): Project =
        copy(rallies = rallies.map { if (it.id == id) transform(it) else it })

    /** 포인트를 딴 쪽을 표시한다. 같은 쪽을 다시 누르면 지운다. 제외했던 랠리는 표시하면서 다시 넣는다. */
    fun setWinner(rallyId: Int, winner: Side?) = update { p ->
        p.mapRally(rallyId) { it.copy(winner = winner, included = if (winner != null) true else it.included) }
    }

    fun setIncluded(rallyId: Int, included: Boolean) = update { p ->
        p.mapRally(rallyId) { it.copy(included = included) }
    }

    /** 구간의 시작·끝을 조금씩 옮긴다. */
    fun nudge(rallyId: Int, startDeltaMs: Long, endDeltaMs: Long) = update { p ->
        p.mapRally(rallyId) { r ->
            val start = (r.startMs + startDeltaMs).coerceIn(0, maxOf(0, r.endMs - 1000))
            val end = (r.endMs + endDeltaMs).coerceIn(start + 1000, maxOf(start + 1000, p.durationMs))
            r.copy(startMs = start, endMs = end)
        }
    }

    /** 이 랠리부터 경기 시작: 앞의 랠리(연습 랠리 등)를 모두 뺀다. */
    fun markMatchStart(rallyId: Int) = update { p ->
        val start = p.rallies.firstOrNull { it.id == rallyId }?.startMs ?: return@update p
        p.copy(rallies = p.rallies.map { if (it.startMs < start) it.copy(included = false) else it })
    }

    /** 영상 구간 없이 점수만 있는 포인트(에이스, 더블폴트 등)를 [afterMs] 직후에 넣는다. */
    fun addScoreOnlyPoint(afterMs: Long, winner: Side): Int {
        var newId = -1
        update { p ->
            newId = p.nextRallyId
            val point = Rally(
                id = newId, startMs = afterMs + 1, endMs = afterMs + 1,
                included = true, winner = winner, scoreOnly = true, manual = true,
            )
            p.copy(rallies = p.rallies + point, nextRallyId = newId + 1)
        }
        return newId
    }

    /** 현재 재생 위치 주변을 새 구간으로 넣는다. */
    fun addManualClip(positionMs: Long): Int {
        var newId = -1
        update { p ->
            newId = p.nextRallyId
            val start = (positionMs - 5000).coerceAtLeast(0)
            val end = (positionMs + 5000).coerceAtMost(maxOf(p.durationMs, start + 1000))
            val clip = Rally(id = newId, startMs = start, endMs = end, included = true, manual = true)
            p.copy(rallies = p.rallies + clip, nextRallyId = newId + 1)
        }
        return newId
    }

    fun deleteRally(rallyId: Int) = update { p -> p.copy(rallies = p.rallies.filterNot { it.id == rallyId }) }

    fun setNames(nameA: String, nameB: String) = update { it.copy(nameA = nameA, nameB = nameB) }

    fun setFormat(format: MatchFormat) = update { it.copy(format = format) }

    fun setExportOptions(options: ExportOptions) = update { it.copy(exportOptions = options) }

    /**
     * 민감도를 바꿔 랠리를 다시 찾는다. 직접 추가한 항목은 남기고, 자동으로 찾은 랠리와 그 표시는 새로 만든다.
     * 저장해 둔 소리 분석 결과가 없으면 false.
     */
    fun redetect(sensitivity: Int, onDone: (Boolean) -> Unit) {
        val current = _project.value ?: return onDone(false)
        viewModelScope.launch {
            val envelope = withContext(Dispatchers.IO) { store.loadEnvelope(current.id) }
            if (envelope == null) {
                onDone(false)
                return@launch
            }
            val detected = withContext(Dispatchers.Default) {
                RallyDetector.detect(envelope, DetectParams(sensitivity = sensitivity), firstId = current.nextRallyId)
            }
            update { p ->
                p.copy(
                    rallies = p.rallies.filter { it.manual } + detected.rallies,
                    nextRallyId = p.nextRallyId + detected.rallies.size,
                    sensitivity = sensitivity,
                )
            }
            onDone(true)
        }
    }
}
