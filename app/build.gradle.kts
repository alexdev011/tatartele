plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "com.tatartele.app"
    compileSdk = 34

    defaultConfig {
        applicationId = "com.tatartele.app"
        minSdk = 24
        targetSdk = 34
        versionCode = 20
        versionName = "2.4.4"
    }

    signingConfigs {
        create("release") {
            storeFile = file("tatar_stable.jks")
            storePassword = "tatartele_stable_key"
            keyAlias = "tatartele"
            keyPassword = "tatartele_stable_key"
        }
    }

    buildFeatures {
        buildConfig = true
    }

    buildTypes {
        debug {
            signingConfig = signingConfigs.getByName("release")
        }
        release {
            isDebuggable = false
            isMinifyEnabled = false
            signingConfig = signingConfigs.getByName("release")
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
    androidResources {
        noCompress += listOf("mp3", "ogg", "wav", "bin", "data", "cfg", "fst", "tree", "pdf")
    }
}

dependencies {
    implementation(fileTree(mapOf("dir" to "libs", "include" to listOf("*.jar", "*.aar"))))
    implementation("androidx.core:core-ktx:1.13.1")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.work:work-runtime-ktx:2.9.1")
}
