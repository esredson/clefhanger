plugins {
    id("com.android.application")
}

android {
    namespace = "com.clefhanger"
    compileSdk = 35

    defaultConfig {
        applicationId = "com.clefhanger"
        minSdk = 26
        targetSdk = 34
        versionCode = 2
        versionName = "1.1"
    }

    signingConfigs {
        // A fixed debug key, committed on purpose, so every build installs
        // over the previous one without losing your history.
        getByName("debug") {
            storeFile = file("debug.keystore")
            storePassword = "android"
            keyAlias = "androiddebugkey"
            keyPassword = "android"
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
