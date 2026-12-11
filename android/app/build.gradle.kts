import java.util.Properties

plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
}

val localProperties = Properties().apply {
    val file = rootProject.file("local.properties")
    if (file.exists()) {
        file.inputStream().use { load(it) }
    }
}

fun quotedLocal(name: String): String {
    val raw = localProperties.getProperty(name).orEmpty().trim()
    val escaped = raw.replace("\\", "\\\\").replace("\"", "\\\"")
    return "\"$escaped\""
}

android {
    namespace = "dev.kevintherover.robot"
    // Google Play requires targetSdk 36 for new apps and updates (since 31 Aug 2026).
    // The current Compose libraries need platform 37.2 to compile.
    compileSdk {
        version = release(37) {
            minorApiLevel = 2
        }
    }

    defaultConfig {
        applicationId = "dev.kevintherover.robot"
        minSdk = 26
        targetSdk = 36
        versionCode = 10
        versionName = "0.8.0"

        buildConfigField("String", "SUPABASE_URL", quotedLocal("SUPABASE_URL"))
        buildConfigField("String", "SUPABASE_ANON_KEY", quotedLocal("SUPABASE_ANON_KEY"))
        buildConfigField("String", "WEB_BASE_URL", quotedLocal("WEB_BASE_URL"))
    }

    buildTypes {
        debug {
            // A LAN trial can use http://192.168.x.x:3000 for WEB_BASE_URL.
            manifestPlaceholders["usesCleartext"] = "true"
        }
        release {
            // Release builds only talk https.
            manifestPlaceholders["usesCleartext"] = "false"
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro",
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }

    testOptions {
        unitTests.isReturnDefaultValues = true
    }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2026.11.01")
    implementation(composeBom)
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.foundation:foundation")
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui-tooling-preview")
    debugImplementation("androidx.compose.ui:ui-tooling")

    implementation("androidx.activity:activity-compose:1.11.0")
    implementation("androidx.core:core-ktx:1.17.0")
    implementation("androidx.lifecycle:lifecycle-runtime-ktx:2.9.4")
    implementation("androidx.lifecycle:lifecycle-runtime-compose:2.9.4")

    implementation("org.jetbrains.kotlinx:kotlinx-coroutines-android:1.11.0")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.11.0")
    implementation("io.ktor:ktor-client-okhttp:3.6.0")

    implementation("io.github.jan-tennert.supabase:auth-kt:3.9.0")
    implementation("io.github.jan-tennert.supabase:postgrest-kt:3.9.0")
    implementation("io.github.jan-tennert.supabase:realtime-kt:3.9.0")
    implementation("io.github.jan-tennert.supabase:storage-kt:3.9.0")
    implementation("io.getstream:stream-webrtc-android:1.3.10")

    testImplementation("junit:junit:4.13.2")
}
