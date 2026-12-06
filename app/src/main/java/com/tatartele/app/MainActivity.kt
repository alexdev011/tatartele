package com.tatartele.app

import android.Manifest
import android.annotation.SuppressLint
import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.media.AudioAttributes
import android.media.MediaPlayer
import android.media.PlaybackParams
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.speech.tts.TextToSpeech
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.ActivityCompat
import androidx.core.content.ContextCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import java.util.Calendar
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

class MainActivity : AppCompatActivity(), TextToSpeech.OnInitListener {

    private lateinit var webView: WebView
    private lateinit var embeddedRHVoice: EmbeddedRHVoice
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var hasSystemTatarVoice = false
    private var mediaPlayer: MediaPlayer? = null

    private val audioExecutor = Executors.newSingleThreadExecutor()
    private val ioExecutor = Executors.newSingleThreadExecutor()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        embeddedRHVoice = EmbeddedRHVoice(this)
        embeddedRHVoice.initAsync {
            runOnUiThread {
                webView.evaluateJavascript(
                    "if (window.refreshAudioStatus) window.refreshAudioStatus();",
                    null
                )
            }
        }

        tts = TextToSpeech(this, this)

        webView = WebView(this)
        setContentView(webView)

        val settings: WebSettings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        settings.mediaPlaybackRequiresUserGesture = false
        settings.cacheMode = WebSettings.LOAD_NO_CACHE

        webView.webViewClient = WebViewClient()
        webView.webChromeClient = WebChromeClient()
        webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")
        webView.loadUrl("file:///android_asset/index.html")

        WidgetStorage.markAppOpened(applicationContext)
        applySystemBarTheme(false)

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript("window.handleAndroidBack ? window.handleAndroidBack() : false") { result ->
                    if (result != "true") {
                        if (webView.canGoBack()) {
                            webView.goBack()
                        } else {
                            finish()
                        }
                    }
                }
            }
        })
    }

    override fun onPause() {
        super.onPause()
        webView.evaluateJavascript("if (window.MenuMusic) window.MenuMusic.onAppBackground();", null)
    }

    override fun onResume() {
        super.onResume()
        WidgetStorage.markAppOpened(applicationContext)
        webView.evaluateJavascript("if (window.MenuMusic) window.MenuMusic.onAppForeground();", null)
    }

    private fun applySystemBarTheme(isDark: Boolean) {
        val statusColor = if (isDark) Color.parseColor("#0F172A") else Color.parseColor("#FFFFFF")
        val navColor = if (isDark) Color.parseColor("#1E293B") else Color.parseColor("#FFFFFF")
        window.statusBarColor = statusColor
        window.navigationBarColor = navColor
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = !isDark
        controller.isAppearanceLightNavigationBars = !isDark
    }

    private fun stopAssetAudio() {
        try {
            mediaPlayer?.stop()
            mediaPlayer?.release()
        } catch (_: Throwable) {}
        mediaPlayer = null
    }

    private fun playAssetAudioAsync(assetPath: String, slow: Boolean) {
        audioExecutor.execute {
            stopAssetAudio()
            try {
                val afd = assets.openFd(assetPath)
                val mp = MediaPlayer()
                mp.setAudioAttributes(
                    AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                        .build()
                )
                mp.setDataSource(afd.fileDescriptor, afd.startOffset, afd.length)
                afd.close()
                mp.setVolume(1.0f, 1.0f)
                mp.prepare()
                try {
                    mp.playbackParams = PlaybackParams().setSpeed(if (slow) 0.72f else 1.02f)
                } catch (_: Throwable) {}
                mp.setOnCompletionListener {
                    try { it.release() } catch (_: Throwable) {}
                    if (mediaPlayer === it) mediaPlayer = null
                }
                mediaPlayer = mp
                mp.start()
            } catch (_: Throwable) {}
        }
    }

    override fun onInit(status: Int) {
        if (status == TextToSpeech.SUCCESS) {
            val ttRes = tts?.isLanguageAvailable(Locale("tt", "RU")) ?: TextToSpeech.LANG_NOT_SUPPORTED
            if (ttRes >= TextToSpeech.LANG_AVAILABLE) {
                hasSystemTatarVoice = true
                tts?.language = Locale("tt", "RU")
            } else {
                hasSystemTatarVoice = false
                tts?.language = Locale("ru", "RU")
            }
            ttsReady = true
        }
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(
                    this,
                    Manifest.permission.POST_NOTIFICATIONS
                ) != PackageManager.PERMISSION_GRANTED
            ) {
                ActivityCompat.requestPermissions(
                    this,
                    arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                    101
                )
            }
        }
    }

    private fun scheduleDailyReminderInternal(hour: Int, minute: Int, enabled: Boolean) {
        val workManager = WorkManager.getInstance(applicationContext)
        if (!enabled) {
            workManager.cancelUniqueWork(ReminderWorker.WORK_NAME)
            return
        }

        val now = Calendar.getInstance()
        val target = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, hour)
            set(Calendar.MINUTE, minute)
            set(Calendar.SECOND, 0)
            if (before(now)) {
                add(Calendar.DAY_OF_YEAR, 1)
            }
        }
        val initialDelayMs = target.timeInMillis - now.timeInMillis

        val request = PeriodicWorkRequestBuilder<ReminderWorker>(24, TimeUnit.HOURS)
            .setInitialDelay(initialDelayMs, TimeUnit.MILLISECONDS)
            .build()

        workManager.enqueueUniquePeriodicWork(
            ReminderWorker.WORK_NAME,
            ExistingPeriodicWorkPolicy.UPDATE,
            request
        )
    }

    private fun openReleasesPageInternal(repoSlug: String) {
        runOnUiThread {
            try {
                val clean = repoSlug.trim().removePrefix("https://github.com/").removeSuffix("/")
                val url = if (clean.contains("/")) {
                    "https://github.com/$clean/releases/latest"
                } else {
                    "https://github.com"
                }
                val intent = Intent(Intent.ACTION_VIEW, Uri.parse(url)).apply {
                    flags = Intent.FLAG_ACTIVITY_NEW_TASK
                }
                startActivity(intent)
            } catch (_: Throwable) {}
        }
    }

    inner class AndroidBridge {
        @JavascriptInterface
        fun playAssetAudio(assetPath: String, slow: Boolean): Boolean {
            playAssetAudioAsync(assetPath, slow)
            return true
        }

        @JavascriptInterface
        fun speak(tatarText: String, phoneticText: String, slow: Boolean) {
            audioExecutor.execute {
                stopAssetAudio()
                if (embeddedRHVoice.isReady() && embeddedRHVoice.speak(tatarText, slow)) {
                    return@execute
                }
                if (!ttsReady) return@execute
                val rate = if (slow) 0.65f else 0.90f
                tts?.setSpeechRate(rate)
                val textToSpeak = if (hasSystemTatarVoice) tatarText else phoneticText
                val params = Bundle().apply {
                    putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f)
                }
                tts?.speak(textToSpeak, TextToSpeech.QUEUE_FLUSH, params, "tatar_tts")
            }
        }

        @JavascriptInterface
        fun hasEmbeddedRHVoice(): Boolean = embeddedRHVoice.isReady()

        @JavascriptInterface
        fun hasTatarTTS(): Boolean = embeddedRHVoice.isReady() || hasSystemTatarVoice

        @JavascriptInterface
        fun getAppVersion(): String = BuildConfig.VERSION_NAME

        @JavascriptInterface
        fun checkForUpdate(repoSlug: String) {
            openReleasesPageInternal(repoSlug)
        }

        @JavascriptInterface
        fun downloadAndInstallUpdate(apkUrl: String) {
            openReleasesPageInternal(apkUrl)
        }

        @JavascriptInterface
        fun scheduleDailyReminder(hour: Int, minute: Int, enabled: Boolean) {
            ioExecutor.execute { scheduleDailyReminderInternal(hour, minute, enabled) }
        }

        @JavascriptInterface
        fun testNotification() {
            ioExecutor.execute {
                ReminderWorker.showNotification(
                    applicationContext,
                    "Сәлам! Уведомления настроены. Я буду напоминать тебе каждый день."
                )
            }
        }

        @JavascriptInterface
        fun requestNotificationPermission() {
            runOnUiThread { requestNotificationPermissionIfNeeded() }
        }

        @JavascriptInterface
        fun syncWidgetData(
            cefr: String,
            currentLesson: Int,
            totalLessons: Int,
            completedLessons: Int,
            lessonTitle: String,
            streak: Int,
            studyMinutesTotal: Int,
            xp: Int
        ) {
            ioExecutor.execute {
                WidgetStorage.save(
                    applicationContext,
                    cefr,
                    currentLesson,
                    totalLessons,
                    completedLessons,
                    lessonTitle,
                    streak,
                    studyMinutesTotal,
                    xp
                )
            }
        }

        @JavascriptInterface
        fun pinWidget(isMini: Boolean): Boolean {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val mgr = AppWidgetManager.getInstance(applicationContext)
                if (mgr.isRequestPinAppWidgetSupported) {
                    val provider = ComponentName(
                        applicationContext,
                        if (isMini) TatarMiniWidgetProvider::class.java else TatarProgressWidgetProvider::class.java
                    )
                    return mgr.requestPinAppWidget(provider, null, null)
                }
            }
            return false
        }

        @JavascriptInterface
        fun setDarkTheme(isDark: Boolean) {
            runOnUiThread { applySystemBarTheme(isDark) }
        }
    }

    override fun onDestroy() {
        stopAssetAudio()
        audioExecutor.shutdownNow()
        ioExecutor.shutdownNow()
        embeddedRHVoice.shutdown()
        tts?.stop()
        tts?.shutdown()
        super.onDestroy()
    }
}
