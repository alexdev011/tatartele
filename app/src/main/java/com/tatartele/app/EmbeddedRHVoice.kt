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
import kotlin.math.roundToInt

/**
 * Встроенный движок RHVoice (Tatar / Talgat) с динамическим sampleRate
 * и усилением громкости PCM для чёткой и громкой речи.
 */
class EmbeddedRHVoice(private val context: Context) {

    companion object {
        private const val TAG = "EmbeddedRHVoice"
        private const val ASSET_ROOT = "rhvoice"
        private const val MARKER_FILE = ".extracted_v2"
        private const val PCM_GAIN = 2.2f
    }

    private val executor = Executors.newSingleThreadExecutor()
    @Volatile private var stopRequested = false
    @Volatile private var engineInstance: Any? = null
    @Volatile private var ready = false
    @Volatile private var activeTrack: AudioTrack? = null

    fun isReady(): Boolean = ready

    fun initAsync(onDone: (() -> Unit)? = null) {
        executor.execute {
            try {
                val engineClass = Class.forName("com.github.olga_yakovleva.rhvoice.TTSEngine")
                val dataDir = File(context.filesDir, "rhvoice_data")
                if (!hasBundledData()) {
                    onDone?.invoke()
                    return@execute
                }
                extractAssetsIfNeeded(dataDir)
                val dataPaths = arrayOf(dataDir.absolutePath)
                val configDir = File(context.filesDir, "rhvoice_cfg").apply { mkdirs() }
                val engine = createEngineInstance(engineClass, dataDir.absolutePath, configDir.absolutePath, dataPaths)
                if (engine != null) {
                    engineInstance = engine
                    ready = true
                    Log.i(TAG, "Embedded RHVoice initialized.")
                }
            } catch (_: ClassNotFoundException) {
                Log.i(TAG, "rhvoice-core.aar not bundled; using pre-generated loud MP3 audio.")
            } catch (t: Throwable) {
                Log.e(TAG, "RHVoice init error", t)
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
                    types.size == 4 && types[0] == String::class.java && types[1] == String::class.java ->
                        return ctor.newInstance(dataPath, configPath, resourcePaths, null)
                    types.size == 3 && types[0] == String::class.java && types[1] == String::class.java ->
                        return ctor.newInstance(dataPath, configPath, resourcePaths)
                    types.isEmpty() ->
                        return ctor.newInstance()
                }
            } catch (_: Throwable) {}
        }
        return null
    }

    private fun hasBundledData(): Boolean = try {
        val list = context.assets.list(ASSET_ROOT)
        list != null && list.isNotEmpty()
    } catch (_: Throwable) { false }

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
            outDir.parentFile?.mkdirs()
            context.assets.open(assetPath).use { input ->
                FileOutputStream(outDir).use { output -> input.copyTo(output) }
            }
        } else {
            outDir.mkdirs()
            for (entry in entries) copyAssetDir("$assetPath/$entry", File(outDir, entry))
        }
    }

    fun stop() {
        stopRequested = true
        try {
            activeTrack?.pause()
            activeTrack?.flush()
            activeTrack?.stop()
            activeTrack?.release()
        } catch (_: Throwable) {}
        activeTrack = null
    }

    private fun buildTrack(sampleRate: Int): AudioTrack {
        val sr = sampleRate.coerceIn(8000, 48000)
        val minBuf = AudioTrack.getMinBufferSize(
            sr,
            AudioFormat.CHANNEL_OUT_MONO,
            AudioFormat.ENCODING_PCM_16BIT
        ).coerceAtLeast(4096)
        return AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sr)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setBufferSizeInBytes(minBuf * 2)
            .setTransferMode(AudioTrack.MODE_STREAM)
            .build()
    }

    private fun amplifyShortArray(input: ShortArray): ShortArray {
        val out = ShortArray(input.size)
        for (i in input.indices) {
            val boosted = (input[i] * PCM_GAIN).roundToInt()
            out[i] = boosted.coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
        }
        return out
    }

    fun speak(text: String, slow: Boolean): Boolean {
        val engine = engineInstance ?: return false
        if (!ready) return false

        stop()
        executor.execute {
            stopRequested = false
            var track: AudioTrack? = null
            var detectedRate = 24000
            try {
                val paramsClass = Class.forName("com.github.olga_yakovleva.rhvoice.SynthesisParameters")
                val clientClass = Class.forName("com.github.olga_yakovleva.rhvoice.TTSClient")
                val params = paramsClass.getDeclaredConstructor().newInstance()

                invokeIfExists(params, "setVoiceProfile", arrayOf(String::class.java), arrayOf("talgat"))
                invokeIfExists(params, "setRate", arrayOf(Double::class.javaPrimitiveType!!), arrayOf(if (slow) 0.65 else 0.90))
                invokeIfExists(params, "setVolume", arrayOf(Double::class.javaPrimitiveType!!), arrayOf(1.5))

                val clientProxy = Proxy.newProxyInstance(
                    clientClass.classLoader,
                    arrayOf(clientClass)
                ) { _, method, args ->
                    when (method.name) {
                        "setSampleRate" -> {
                            val sr = (args?.firstOrNull() as? Number)?.toInt() ?: 24000
                            detectedRate = sr
                            true
                        }
                        "playSpeech" -> {
                            if (stopRequested) return@newProxyInstance false
                            if (track == null) {
                                track = buildTrack(detectedRate)
                                activeTrack = track
                                track?.setVolume(AudioTrack.getMaxVolume())
                                track?.play()
                            }
                            val samples = args?.firstOrNull()
                            when (samples) {
                                is ShortArray -> {
                                    val loud = amplifyShortArray(samples)
                                    track?.write(loud, 0, loud.size)
                                }
                                is ByteArray -> {
                                    // Convert little-endian 16-bit PCM bytes, boost, write back
                                    val count = samples.size / 2
                                    val shorts = ShortArray(count)
                                    for (i in 0 until count) {
                                        val lo = samples[i * 2].toInt() and 0xFF
                                        val hi = samples[i * 2 + 1].toInt()
                                        val s = ((hi shl 8) or lo).toShort()
                                        val boosted = (s * PCM_GAIN).roundToInt()
                                        shorts[i] = boosted.coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
                                    }
                                    track?.write(shorts, 0, shorts.size)
                                }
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
                } catch (_: Throwable) {}
                if (activeTrack === track) activeTrack = null
            }
        }
        return true
    }

    private fun invokeIfExists(target: Any, name: String, paramTypes: Array<Class<*>>, args: Array<Any>) {
        try {
            target.javaClass.getMethod(name, *paramTypes).invoke(target, *args)
        } catch (_: Throwable) {}
    }

    fun shutdown() {
        stop()
        executor.execute {
            try {
                engineInstance?.javaClass?.getMethod("shutdown")?.invoke(engineInstance)
            } catch (_: Throwable) {}
            engineInstance = null
            ready = false
        }
        executor.shutdown()
    }
}
