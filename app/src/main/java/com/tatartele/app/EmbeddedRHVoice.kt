package com.tatartele.app

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.util.Log
import java.io.File
import java.io.FileOutputStream
import java.lang.reflect.Proxy
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Полностью встроенный движок RHVoice (C++/JNI + татарский язык + голос Talgat).
 * Работает внутри самого APK без установки отдельного приложения RHVoice на телефон.
 */
class EmbeddedRHVoice(private val context: Context) {

    companion object {
        private const val TAG = "EmbeddedRHVoice"
        private const val ASSET_ROOT = "rhvoice"
        private const val MARKER_FILE = ".extracted_v1"
        private const val SAMPLE_RATE = 24000
    }

    private val executor = Executors.newSingleThreadExecutor()
    private val speaking = AtomicBoolean(false)
    @Volatile
    private var stopRequested = false
    @Volatile
    private var engineInstance: Any? = null
    @Volatile
    private var ready = false
    @Volatile
    private var activeTrack: AudioTrack? = null

    fun isReady(): Boolean = ready

    fun initAsync(onDone: (() -> Unit)? = null) {
        executor.execute {
            try {
                // 1. Проверяем, вшит ли класс RHVoice TTSEngine в APK (app/libs/rhvoice-core.aar)
                val engineClass = Class.forName("com.github.olga_yakovleva.rhvoice.TTSEngine")
                val dataDir = File(context.filesDir, "rhvoice_data")

                // 2. Распаковываем языковые данные (Tatar + Talgat) из assets во внутреннюю память
                if (!hasBundledData()) {
                    Log.w(TAG, "Assets folder 'rhvoice' not found in APK.")
                    onDone?.invoke()
                    return@execute
                }
                extractAssetsIfNeeded(dataDir)

                val dataPaths = arrayOf(dataDir.absolutePath)
                val configDir = File(context.filesDir, "rhvoice_cfg").apply { mkdirs() }

                // 3. Создаём TTSEngine через доступный конструктор (поддержка разных версий rhvoice-core)
                val engine = createEngineInstance(engineClass, dataDir.absolutePath, configDir.absolutePath, dataPaths)
                if (engine != null) {
                    engineInstance = engine
                    ready = true
                    Log.i(TAG, "Embedded RHVoice engine initialized successfully (Tatar/Talgat).")
                }
            } catch (e: ClassNotFoundException) {
                Log.i(TAG, "rhvoice-core.aar not bundled in this build; will use bundled OGG audio.")
            } catch (t: Throwable) {
                Log.e(TAG, "Failed to initialize embedded RHVoice", t)
            } finally {
                onDone?.invoke()
            }
        }
    }

    private fun createEngineInstance(
        engineClass: Class<*>,
        dataPath: String,
        configPath: String,
        resourcePaths: Array<String>
    ): Any? {
        for (ctor in engineClass.constructors) {
            val types = ctor.parameterTypes
            try {
                when {
                    // TTSEngine(String dataPath, String configPath, String[] resourcePaths, Logger)
                    types.size == 4 && types[0] == String::class.java && types[1] == String::class.java -> {
                        return ctor.newInstance(dataPath, configPath, resourcePaths, null)
                    }
                    // TTSEngine(String dataPath, String configPath, String[] resourcePaths)
                    types.size == 3 && types[0] == String::class.java && types[1] == String::class.java -> {
                        return ctor.newInstance(dataPath, configPath, resourcePaths)
                    }
                    // TTSEngine()
                    types.isEmpty() -> {
                        return ctor.newInstance()
                    }
                }
            } catch (_: Throwable) {
            }
        }
        return null
    }

    private fun hasBundledData(): Boolean {
        return try {
            val list = context.assets.list(ASSET_ROOT)
            list != null && list.isNotEmpty()
        } catch (_: Throwable) {
            false
        }
    }

    private fun extractAssetsIfNeeded(targetDir: File) {
        val marker = File(targetDir, MARKER_FILE)
        if (marker.exists()) return
        targetDir.mkdirs()
        copyAssetDir(ASSET_ROOT, targetDir)
        marker.writeText("ok")
    }

    private fun copyAssetDir(assetPath: String, outDir: File) {
        val entries = context.assets.list(assetPath) ?: return
        if (entries.isEmpty()) {
            // Это файл
            outDir.parentFile?.mkdirs()
            context.assets.open(assetPath).use { input ->
                FileOutputStream(outDir).use { output ->
                    input.copyTo(output)
                }
            }
        } else {
            outDir.mkdirs()
            for (entry in entries) {
                copyAssetDir("$assetPath/$entry", File(outDir, entry))
            }
        }
    }

    fun stop() {
        stopRequested = true
        try {
            activeTrack?.pause()
            activeTrack?.flush()
            activeTrack?.stop()
            activeTrack?.release()
        } catch (_: Throwable) {
        }
        activeTrack = null
    }

    fun speak(text: String, slow: Boolean): Boolean {
        val engine = engineInstance ?: return false
        if (!ready) return false

        stop()
        executor.execute {
            stopRequested = false
            speaking.set(true)
            var track: AudioTrack? = null
            try {
                val paramsClass = Class.forName("com.github.olga_yakovleva.rhvoice.SynthesisParameters")
                val clientClass = Class.forName("com.github.olga_yakovleva.rhvoice.TTSClient")
                val params = paramsClass.getDeclaredConstructor().newInstance()

                // Настраиваем татарский голос Talgat и скорость речи
                invokeIfExists(params, "setVoiceProfile", arrayOf(String::class.java), arrayOf("talgat"))
                invokeIfExists(params, "setRate", arrayOf(Double::class.javaPrimitiveType!!), arrayOf(if (slow) 0.72 else 1.0))

                val minBuf = AudioTrack.getMinBufferSize(
                    SAMPLE_RATE,
                    AudioFormat.CHANNEL_OUT_MONO,
                    AudioFormat.ENCODING_PCM_16BIT
                ).coerceAtLeast(4096)

                track = AudioTrack.Builder()
                    .setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build()
                    )
                    .setAudioFormat(
                        AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(SAMPLE_RATE)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                            .build()
                    )
                    .setBufferSizeInBytes(minBuf * 2)
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .build()

                activeTrack = track
                track.play()

                val clientProxy = Proxy.newProxyInstance(
                    clientClass.classLoader,
                    arrayOf(clientClass)
                ) { _, method, args ->
                    when (method.name) {
                        "setSampleRate" -> true
                        "playSpeech" -> {
                            if (stopRequested) return@newProxyInstance false
                            val samples = args?.firstOrNull()
                            when (samples) {
                                is ShortArray -> track.write(samples, 0, samples.size)
                                is ByteArray -> track.write(samples, 0, samples.size)
                            }
                            !stopRequested
                        }
                        else -> true
                    }
                }

                val speakMethod = engine.javaClass.getMethod(
                    "speak",
                    String::class.java,
                    paramsClass,
                    clientClass
                )
                speakMethod.invoke(engine, text, params, clientProxy)
            } catch (t: Throwable) {
                Log.e(TAG, "Embedded RHVoice speak error", t)
            } finally {
                try {
                    track?.stop()
                    track?.release()
                } catch (_: Throwable) {
                }
                if (activeTrack === track) activeTrack = null
                speaking.set(false)
            }
        }
        return true
    }

    private fun invokeIfExists(target: Any, name: String, paramTypes: Array<Class<*>>, args: Array<Any>) {
        try {
            val m = target.javaClass.getMethod(name, *paramTypes)
            m.invoke(target, *args)
        } catch (_: Throwable) {
        }
    }

    fun shutdown() {
        stop()
        executor.execute {
            try {
                engineInstance?.javaClass?.getMethod("shutdown")?.invoke(engineInstance)
            } catch (_: Throwable) {
            }
            engineInstance = null
            ready = false
        }
        executor.shutdown()
    }
}
