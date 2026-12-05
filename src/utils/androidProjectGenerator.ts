import JSZip from 'jszip';

export interface PlayStoreBuildConfig {
  appName: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  hostDomain?: string;
  sha256Fingerprint?: string;
}

export const DEFAULT_PLAY_STORE_CONFIG: PlayStoreBuildConfig = {
  appName: 'AviatorX',
  packageName: 'com.aviatorx.crashgame',
  versionName: '1.0.0',
  versionCode: 1,
  hostDomain: typeof window !== 'undefined' ? window.location.host : 'aviatorx.app',
  sha256Fingerprint: 'AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99',
};

export function generateDigitalAssetLinksJson(config: PlayStoreBuildConfig): string {
  const payload = [
    {
      relation: ['delegate_permission/common.handle_all_urls'],
      target: {
        namespace: 'android_app',
        package_name: config.packageName,
        sha256_cert_fingerprints: [
          config.sha256Fingerprint || DEFAULT_PLAY_STORE_CONFIG.sha256Fingerprint,
        ],
      },
    },
  ];
  return JSON.stringify(payload, null, 2);
}

/**
 * Generates a complete, self-contained Android Studio project (.zip) that wraps the sealed
 * single-file Aviator crash game inside a hardware-accelerated Android WebView with
 * LocalStorage + IndexedDB persistence, Web Audio support, WhatsApp deep-linking, and
 * Google Play Store AAB build configuration (Target SDK 35).
 */
export async function buildAndroidStudioProjectZip(
  config: PlayStoreBuildConfig = DEFAULT_PLAY_STORE_CONFIG
): Promise<Blob> {
  const zip = new JSZip();
  const pkgPath = config.packageName.replace(/\./g, '/');

  // Fetch the sealed standalone game HTML and generated PNG icons from public/
  let gameHtml = '';
  try {
    const res = await fetch('/aviator.html');
    if (res.ok) {
      gameHtml = await res.text();
    }
  } catch {
    // Fallback handled below
  }
  if (!gameHtml) {
    gameHtml = '<!DOCTYPE html><html><body><h1>AviatorX</h1></body></html>';
  }

  let icon512Bytes: ArrayBuffer | null = null;
  let icon192Bytes: ArrayBuffer | null = null;
  try {
    const [r512, r192] = await Promise.all([
      fetch('/pwa-512x512.png'),
      fetch('/pwa-192x192.png'),
    ]);
    if (r512.ok) icon512Bytes = await r512.arrayBuffer();
    if (r192.ok) icon192Bytes = await r192.arrayBuffer();
  } catch {
    // Ignore fetch errors
  }

  // 1. Root settings.gradle.kts
  zip.file(
    'settings.gradle.kts',
    `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}
rootProject.name = "${config.appName.replace(/[^a-zA-Z0-9_-]/g, '')}"
include(":app")
`
  );

  // 2. Root build.gradle.kts
  zip.file(
    'build.gradle.kts',
    `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`
  );

  // 3. gradle.properties
  zip.file(
    'gradle.properties',
    `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`
  );

  // 4. app/build.gradle.kts (Target SDK 35 for Google Play Store 2025/2026 compliance)
  zip.file(
    'app/build.gradle.kts',
    `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${config.packageName}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${config.packageName}"
        minSdk = 24
        targetSdk = 35
        versionCode = ${Math.max(1, Math.floor(config.versionCode || 1))}
        versionName = "${config.versionName || '1.0.0'}"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            isDebuggable = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.activity:activity-ktx:1.9.3")
    implementation("androidx.webkit:webkit:1.12.1")
}
`
  );

  // 5. app/proguard-rules.pro
  zip.file(
    'app/proguard-rules.pro',
    `-keepattributes *Annotation*,JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
`
  );

  // 6. app/src/main/AndroidManifest.xml
  zip.file(
    'app/src/main/AndroidManifest.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />

    <!-- Allow opening WhatsApp for agent deposit & withdrawal verification -->
    <queries>
        <package android:name="com.whatsapp" />
        <package android:name="com.whatsapp.w4b" />
        <intent>
            <action android:name="android.intent.action.VIEW" />
            <data android:scheme="https" />
        </intent>
    </queries>

    <application
        android:allowBackup="true"
        android:hardwareAccelerated="true"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.AviatorApp">

        <activity
            android:name=".MainActivity"
            android:configChanges="orientation|screenSize|screenLayout|keyboardHidden|uiMode"
            android:exported="true"
            android:launchMode="singleTask"
            android:screenOrientation="portrait"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>

</manifest>
`
  );

  // 7. app/src/main/java/<pkgPath>/MainActivity.kt
  zip.file(
    `app/src/main/java/${pkgPath}/MainActivity.kt`,
    `package ${config.packageName}

import android.annotation.SuppressLint
import android.content.ActivityNotFoundException
import android.content.ContentValues
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Environment
import android.provider.MediaStore
import android.util.Base64
import android.view.View
import android.view.WindowInsets
import android.view.WindowInsetsController
import android.webkit.CookieManager
import android.webkit.DownloadListener
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        window.statusBarColor = Color.parseColor("#090C12")
        window.navigationBarColor = Color.parseColor("#090C12")
        WindowCompat.setDecorFitsSystemWindows(window, true)

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#090C12"))
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
        }
        setContentView(webView)

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.allowFileAccess = true
        settings.allowContentAccess = true
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.setSupportZoom(false)
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true

        CookieManager.getInstance().setAcceptCookie(true)
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true)

        webView.webChromeClient = WebChromeClient()

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val uri = request?.url ?: return false
                val scheme = uri.scheme?.lowercase() ?: ""
                val host = uri.host?.lowercase() ?: ""

                // Route WhatsApp links (wa.me / api.whatsapp.com / whatsapp://) to external WhatsApp app
                if (scheme == "whatsapp" || host.contains("wa.me") || host.contains("whatsapp.com")) {
                    return openExternalUri(uri)
                }

                if (scheme == "tel" || scheme == "mailto") {
                    return openExternalUri(uri)
                }

                return false
            }
        }

        // Support Admin-Only JSON/HTML backups via data/blob URLs if triggered
        webView.setDownloadListener(DownloadListener { url, _, _, mimeType, _ ->
            if (url.startsWith("data:")) {
                saveDataUriDownload(url, mimeType)
            } else if (url.startsWith("http://") || url.startsWith("https://")) {
                openExternalUri(Uri.parse(url))
            }
        })

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    finish()
                }
            }
        })

        if (savedInstanceState == null) {
            webView.loadUrl("file:///android_asset/index.html")
        } else {
            webView.restoreState(savedInstanceState)
        }
    }

    private fun openExternalUri(uri: Uri): Boolean {
        return try {
            val intent = Intent(Intent.ACTION_VIEW, uri).apply {
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            }
            startActivity(intent)
            true
        } catch (e: ActivityNotFoundException) {
            Toast.makeText(this, "No app installed to handle this link.", Toast.LENGTH_SHORT).show()
            true
        }
    }

    private fun saveDataUriDownload(dataUrl: String, mimeType: String?) {
        try {
            val commaIndex = dataUrl.indexOf(',')
            if (commaIndex == -1) return
            val base64Data = dataUrl.substring(commaIndex + 1)
            val bytes = Base64.decode(base64Data, Base64.DEFAULT)
            val ext = if (mimeType?.contains("json") == true) "json" else "html"
            val fileName = "aviatorx-backup-\${System.currentTimeMillis()}.\$ext"

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                val values = ContentValues().apply {
                    put(MediaStore.Downloads.DISPLAY_NAME, fileName)
                    put(MediaStore.Downloads.MIME_TYPE, mimeType ?: "application/octet-stream")
                    put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS)
                }
                val resolver = contentResolver
                val itemUri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values)
                if (itemUri != null) {
                    resolver.openOutputStream(itemUri)?.use { it.write(bytes) }
                    Toast.makeText(this, "Saved \$fileName to Downloads", Toast.LENGTH_SHORT).show()
                }
            }
        } catch (_: Exception) {
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        webView.saveState(outState)
    }

    override fun onPause() {
        webView.onPause()
        super.onPause()
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}
`
  );

  // 8. app/src/main/res/values/strings.xml & themes.xml
  zip.file(
    'app/src/main/res/values/strings.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${config.appName}</string>
</resources>
`
  );

  zip.file(
    'app/src/main/res/values/themes.xml',
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.AviatorApp" parent="Theme.AppCompat.NoActionBar">
        <item name="android:statusBarColor">#090C12</item>
        <item name="android:navigationBarColor">#090C12</item>
        <item name="android:windowBackground">#090C12</item>
    </style>
</resources>
`
  );

  // 9. Bundle sealed single-file Aviator HTML game into app/src/main/assets/index.html
  zip.file('app/src/main/assets/index.html', gameHtml);

  // 10. Bundle app launcher icons + Play Store 512x512 hi-res icon
  if (icon192Bytes) {
    zip.file('app/src/main/res/mipmap-hdpi/ic_launcher.png', icon192Bytes);
    zip.file('app/src/main/res/mipmap-xhdpi/ic_launcher.png', icon192Bytes);
    zip.file('app/src/main/res/mipmap-xxhdpi/ic_launcher.png', icon192Bytes);
  }
  if (icon512Bytes) {
    zip.file('app/src/main/res/mipmap-xxxhdpi/ic_launcher.png', icon512Bytes);
    zip.file('play-store-assets/ic_launcher_playstore_512x512.png', icon512Bytes);
  }

  // 11. Digital Asset Links JSON for TWA (Bubblewrap / PWABuilder)
  zip.file('play-store-assets/assetlinks.json', generateDigitalAssetLinksJson(config));

  // 12. Play Store Upload & Signing Guide
  zip.file(
    'PLAY_STORE_UPLOAD_GUIDE.md',
    `# Google Play Store Upload Guide — ${config.appName} (${config.packageName})

This package contains everything needed to build a signed **Android App Bundle (\`.aab\`)** or **APK (\`.apk\`)** for Google Play Console.

## Option 1: Build Signed \`.aab\` in Android Studio (Offline Self-Contained App)

The \`app/src/main/assets/index.html\` file already embeds the complete sealed AviatorX game, including:
- 1XBet-style crash math engine + 5,000+ MB high-risk mode (with occasional ~2.5x odds)
- Real-time email & phone validation + Registration Screenshot Alert
- Secret 5-tap logo admin panel (\`vidusha5621\`), Maintenance ON/OFF switch, User CRUD, and Live Database viewer
- Direct WhatsApp deep links (\`+94 78 437 4948\`) and persistent LocalStorage + IndexedDB storage

### Steps:
1. Extract this ZIP archive and open the folder in **Android Studio (Ladybug / Koala or newer)**.
2. Wait for Gradle Sync to finish.
3. In the top menu, click **Build → Generate Signed App Bundle / APK...**
4. Select **Android App Bundle** and click **Next**.
5. Click **Create new...** under Key store path to create your upload keystore (\`aviatorx-upload-key.jks\`), fill in a password and alias, and click **OK**.
6. Choose the **release** build variant and click **Create**.
7. Upload the generated \`app/release/app-release.aab\` to **Google Play Console → Production / Internal Testing → Create new release**.

---

## Option 2: Command-Line Release Build

\`\`\`bash
# Build signed or unsigned release Android App Bundle (.aab)
./gradlew bundleRelease

# Or build an installable APK for direct device testing
./gradlew assembleDebug
\`\`\`

---

## Option 3: Trusted Web Activity (TWA) via Bubblewrap / PWABuilder

If you host the web app on a custom HTTPS domain (\`${config.hostDomain}\`), you can also package it via Bubblewrap:
1. Copy \`play-store-assets/assetlinks.json\` to \`https://${config.hostDomain}/.well-known/assetlinks.json\`.
2. Run:
   \`\`\`bash
   npx @bubblewrap/cli init --manifest https://${config.hostDomain}/manifest.webmanifest
   npx @bubblewrap/cli build
   \`\`\`

---

## Play Store Graphics Included
- \`play-store-assets/ic_launcher_playstore_512x512.png\`: 512×512 high-res app icon required by Google Play Console.
`
  );

  return zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
}
