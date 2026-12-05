package com.tatartele.app

import android.Manifest
import android.annotation.SuppressLint
import android.content.pm.PackageManager
import android.graphics.Color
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
import java.util.concurrent.TimeUnit

class MainActivity : AppCompatActivity(), TextToSpeech.OnInitListener {

    private lateinit var webView: WebView
    private lateinit var embeddedRHVoice: EmbeddedRHVoice
    private var tts: TextToSpeech? = null
    private var ttsReady = false
    private var hasSystemTatarVoice = false

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Запускаем встроенный прямо в APK движок RHVoice (татарский голос Talgat)
        embeddedRHVoice = EmbeddedRHVoice(this)
        embeddedRHVoice.initAsync {
            runOnUiThread {
                webView.evaluateJavascript(
                    "if (window.refreshAudioStatus) window.refreshAudioStatus();",
                    null
                )
            }
        }

        // Резервный системный TTS (только если не сработал встроенный RHVoice и нет OGG)
        tts = TextToSpeech(this, this)

        webView = WebView(this)
        setContentView(webView)

        val settings: WebSettings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.allowFileAccess = true
        settings.databaseEnabled = true
        settings.cacheMode = WebSettings.LOAD_NO_CACHE

        webView.webViewClient = WebViewClient()
        webView.webChromeClient = WebChromeClient()
        webView.addJavascriptInterface(AndroidBridge(), "AndroidBridge")
        webView.loadUrl("file:///android_asset/index.html")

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

    private fun applySystemBarTheme(isDark: Boolean) {
        val statusColor = if (isDark) Color.parseColor("#111615") else Color.parseColor("#F7F5F0")
        val navColor = if (isDark) Color.parseColor("#181F1D") else Color.parseColor("#FFFFFF")
        window.statusBarColor = statusColor
        window.navigationBarColor = navColor
        val controller = WindowInsetsControllerCompat(window, window.decorView)
        controller.isAppearanceLightStatusBars = !isDark
        controller.isAppearanceLightNavigationBars = !isDark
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

    inner class AndroidBridge {
        @JavascriptInterface
        fun speak(tatarText: String, phoneticText: String, slow: Boolean) {
            // 1. Приоритет: встроенный прямо в APK движок RHVoice (работает для ЛЮБОГО татарского текста)
            if (embeddedRHVoice.isReady() && embeddedRHVoice.speak(tatarText, slow)) {
                return
            }
            // 2. Резерв: системный Android TTS
            if (!ttsReady) return
            val rate = if (slow) 0.62f else 0.92f
            tts?.setSpeechRate(rate)
            val textToSpeak = if (hasSystemTatarVoice) tatarText else phoneticText
            tts?.speak(textToSpeak, TextToSpeech.QUEUE_FLUSH, null, "tatar_tts")
        }

        @JavascriptInterface
        fun hasEmbeddedRHVoice(): Boolean {
            return embeddedRHVoice.isReady()
        }

        @JavascriptInterface
        fun hasTatarTTS(): Boolean {
            return embeddedRHVoice.isReady() || hasSystemTatarVoice
        }

        @JavascriptInterface
        fun scheduleDailyReminder(hour: Int, minute: Int, enabled: Boolean) {
            scheduleDailyReminderInternal(hour, minute, enabled)
        }

        @JavascriptInterface
        fun testNotification() {
            ReminderWorker.showNotification(
                applicationContext,
                "Сәлам! Уведомления настроены. Я буду напоминать тебе каждый день."
            )
        }

        @JavascriptInterface
        fun requestNotificationPermission() {
            runOnUiThread { requestNotificationPermissionIfNeeded() }
        }

        @JavascriptInterface
        fun setDarkTheme(isDark: Boolean) {
            runOnUiThread { applySystemBarTheme(isDark) }
        }
    }

    override fun onDestroy() {
        embeddedRHVoice.shutdown()
        tts?.stop()
        tts?.shutdown()
        super.onDestroy()
    }
}
