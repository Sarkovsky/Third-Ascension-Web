plugins { id("com.android.application") }

// Where the game is hosted. Change these two lines if you deploy elsewhere (e.g. "fleet-scout-flhpf.web.app").
val gameHost = "ais-pre-x7wiz2sabwckigmy5dg2aw-84042870311.asia-east1.run.app"
val gameUrl = "https://$gameHost/"

android {
    namespace = "com.thirdascension.game"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.thirdascension.game"
        minSdk = 24
        targetSdk = 35
        versionCode = 1
        versionName = "0.1.0"
        manifestPlaceholders["hostName"] = gameHost
        manifestPlaceholders["defaultUrl"] = gameUrl
        resValue("string", "asset_statements",
            "[{\\\"relation\\\": [\\\"delegate_permission/common.handle_all_urls\\\"], \\\"target\\\": {\\\"namespace\\\": \\\"web\\\", \\\"site\\\": \\\"https://$gameHost\\\"}}]")
    }
    buildTypes { release { isMinifyEnabled = false } }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
}

dependencies { implementation("com.google.androidbrowserhelper:androidbrowserhelper:2.5.0") }
