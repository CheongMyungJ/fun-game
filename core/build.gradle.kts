import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    alias(libs.plugins.kotlin.jvm)
    alias(libs.plugins.kotlin.serialization)
}

java {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
}

kotlin {
    compilerOptions {
        jvmTarget.set(JvmTarget.JVM_17)
    }
}

dependencies {
    implementation(libs.kotlinx.serialization.json)
    testImplementation(libs.junit)
}

// 로컬에서 WAV 파일로 랠리 감지를 시험해 보는 도구:
//   ./gradlew :core:detectWav --args="sample.wav"
tasks.register<JavaExec>("detectWav") {
    group = "verification"
    description = "Runs rally detection on a WAV file and prints the result."
    classpath = sourceSets["main"].runtimeClasspath
    mainClass.set("app.tennisedit.core.DetectWavKt")
    jvmArgs("-Dstdout.encoding=UTF-8", "-Dfile.encoding=UTF-8")
}
