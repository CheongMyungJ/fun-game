package app.tennisedit

import android.content.ActivityNotFoundException
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.annotation.OptIn
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.media3.common.util.UnstableApi
import app.tennisedit.export.ExportManager
import app.tennisedit.export.ExportState
import app.tennisedit.ui.AnalyzingScreen
import app.tennisedit.ui.AppTheme
import app.tennisedit.ui.ExportScreen
import app.tennisedit.ui.HomeScreen
import app.tennisedit.ui.ReviewScreen

class MainActivity : ComponentActivity() {
    private val vm: AppViewModel by viewModels()

    @OptIn(UnstableApi::class)
    override fun onCreate(savedInstanceState: Bundle?) {
        enableEdgeToEdge()
        super.onCreate(savedInstanceState)
        setContent {
            AppTheme {
                Surface(modifier = Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.background) {
                    Box(Modifier.fillMaxSize().safeDrawingPadding()) {
                        val screen by vm.screen.collectAsStateWithLifecycle()
                        val project by vm.project.collectAsStateWithLifecycle()
                        val projects by vm.projects.collectAsStateWithLifecycle()
                        val analysis by vm.analysis.collectAsStateWithLifecycle()
                        val exportState by ExportManager.state.collectAsStateWithLifecycle()
                        val exporting = exportState is ExportState.Running

                        val pickVideo = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { uri ->
                            if (uri != null) vm.createFromVideo(uri)
                        }

                        // 화면이 가리키는 프로젝트가 없으면(앱이 다시 만들어진 경우 등) 처음 화면으로.
                        LaunchedEffect(screen, project) {
                            if ((screen == Screen.REVIEW || screen == Screen.EXPORT) && project == null) vm.goHome()
                        }

                        BackHandler(enabled = screen != Screen.HOME) {
                            when (screen) {
                                Screen.ANALYZING -> vm.cancelAnalysis()
                                Screen.REVIEW -> vm.goHome()
                                Screen.EXPORT -> if (!exporting) {
                                    ExportManager.clear()
                                    vm.goTo(Screen.REVIEW)
                                }
                                Screen.HOME -> Unit
                            }
                        }

                        val current = project
                        when {
                            screen == Screen.ANALYZING -> AnalyzingScreen(analysis, onCancel = vm::cancelAnalysis)
                            screen == Screen.REVIEW && current != null -> ReviewScreen(
                                project = current,
                                vm = vm,
                                onBack = vm::goHome,
                                onExport = { vm.goTo(Screen.EXPORT) },
                            )
                            screen == Screen.EXPORT && current != null -> ExportScreen(
                                project = current,
                                onOptions = vm::setExportOptions,
                                onBack = { vm.goTo(Screen.REVIEW) },
                            )
                            else -> HomeScreen(
                                projects = projects,
                                onPickVideo = {
                                    try {
                                        pickVideo.launch(arrayOf("video/*"))
                                    } catch (e: ActivityNotFoundException) {
                                        // 파일을 고르는 기본 앱이 없는 기기.
                                        Toast.makeText(
                                            this@MainActivity,
                                            "이 기기에서 파일을 고르는 앱을 찾지 못했습니다.",
                                            Toast.LENGTH_LONG,
                                        ).show()
                                    }
                                },
                                onOpen = { vm.open(it.id) },
                                onDelete = { vm.deleteProject(it.id) },
                            )
                        }
                    }
                }
            }
        }
    }
}
