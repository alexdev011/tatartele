window.AppBridge = (function () {
  let audioCtx = null;
  let currentAudio = null;

  function ensureAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function playTone(freq, duration, type = 'sine') {
    try {
      ensureAudioCtx();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  function fnv1aHex(text) {
    const norm = (text || "").trim().toLowerCase().replace(/\s+/g, " ");
    let h = 0x811c9dc5;
    for (let i = 0; i < norm.length; i++) {
      h ^= norm.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return "t_" + h.toString(16).padStart(8, "0");
  }

  function speakNativeTTS(tatarText, phoneticText, slow) {
    const cleanPhonetic = (phoneticText || tatarText).replace(/[\[\]\/]/g, '');
    if (window.AndroidBridge && typeof window.AndroidBridge.speak === 'function') {
      window.AndroidBridge.speak(tatarText, cleanPhonetic, !!slow);
      return;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      setTimeout(() => {
        const u = new SpeechSynthesisUtterance(cleanPhonetic);
        u.lang = 'ru-RU';
        u.rate = slow ? 0.65 : 0.90;
        u.volume = 1.0;
        window.speechSynthesis.speak(u);
      }, 30);
    }
  }

  function speak(tatarText, phoneticText, slow = false) {
    if (currentAudio) {
      try {
        currentAudio.pause();
        currentAudio.currentTime = 0;
      } catch (_) {}
      currentAudio = null;
    }

    // 1. ПРИОРИТЕТ: громкие, очищенные и нормализованные MP3-файлы RHVoice (Talgat) внутри APK
    // Проигрываем через нативный Android MediaPlayer (100% громкость, никаких сбоев WebView!)
    const manifest = window.AUDIO_MANIFEST || {};
    const key = fnv1aHex(tatarText);
    const localSrc = manifest[key];

    if (localSrc) {
      if (window.AndroidBridge && typeof window.AndroidBridge.playAssetAudio === 'function') {
        const played = window.AndroidBridge.playAssetAudio(localSrc, !!slow);
        if (played) return;
      }
      // Fallback через HTML5 Audio (для браузера на ПК)
      try {
        const audio = new Audio(localSrc);
        audio.volume = 1.0;
        audio.playbackRate = slow ? 0.72 : 1.02;
        audio.onerror = () => speakNativeTTS(tatarText, phoneticText, slow);
        currentAudio = audio;
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => speakNativeTTS(tatarText, phoneticText, slow));
        }
        return;
      } catch (_) {}
    }

    // 2. Для произвольных фраз пользователя — встроенный нативный RHVoice (или резервный TTS)
    speakNativeTTS(tatarText, phoneticText, slow);
  }

  function getAudioStatusText() {
    const count = Object.keys(window.AUDIO_MANIFEST || {}).length;
    const embedded = !!(window.AndroidBridge && typeof window.AndroidBridge.hasEmbeddedRHVoice === 'function' && window.AndroidBridge.hasEmbeddedRHVoice());
    if (count > 0 && embedded) {
      return `Громкая татарская озвучка (${count} MP3-записей) + встроенный RHVoice для своих фраз.`;
    }
    if (count > 0) {
      return `Громкая татарская озвучка RHVoice (${count} чётких MP3-записей внутри APK).`;
    }
    if (embedded) {
      return "Встроенный движок RHVoice (Talgat) активен.";
    }
    return "Озвучка вшивается автоматически при сборке APK в GitHub Actions.";
  }

  function scheduleReminder(hour, minute, enabled) {
    if (window.AndroidBridge && typeof window.AndroidBridge.scheduleDailyReminder === 'function') {
      window.AndroidBridge.scheduleDailyReminder(hour, minute, !!enabled);
    }
  }

  function requestNotificationPermission() {
    if (window.AndroidBridge && typeof window.AndroidBridge.requestNotificationPermission === 'function') {
      window.AndroidBridge.requestNotificationPermission();
    }
  }

  function testNotification() {
    if (window.AndroidBridge && typeof window.AndroidBridge.testNotification === 'function') {
      window.AndroidBridge.testNotification();
      return true;
    }
    return false;
  }

  function syncWidgetData(cefr, currentLesson, totalLessons, completedLessons, lessonTitle, streak, studyMinutesTotal, xp) {
    if (window.AndroidBridge && typeof window.AndroidBridge.syncWidgetData === 'function') {
      window.AndroidBridge.syncWidgetData(
        String(cefr),
        Number(currentLesson),
        Number(totalLessons),
        Number(completedLessons),
        String(lessonTitle),
        Number(streak),
        Number(studyMinutesTotal),
        Number(xp)
      );
    }
  }

  function pinWidget(isMini) {
    if (window.AndroidBridge && typeof window.AndroidBridge.pinWidget === 'function') {
      return !!window.AndroidBridge.pinWidget(!!isMini);
    }
    return false;
  }

  function getAppVersion() {
    if (window.AndroidBridge && typeof window.AndroidBridge.getAppVersion === 'function') {
      return String(window.AndroidBridge.getAppVersion());
    }
    return "2.2.0";
  }

  function checkForUpdate(repoSlug) {
    if (window.AndroidBridge && typeof window.AndroidBridge.checkForUpdate === 'function') {
      window.AndroidBridge.checkForUpdate(String(repoSlug || ""));
      return true;
    }
    return false;
  }

  function downloadAndInstallUpdate(apkUrl) {
    if (window.AndroidBridge && typeof window.AndroidBridge.downloadAndInstallUpdate === 'function') {
      window.AndroidBridge.downloadAndInstallUpdate(String(apkUrl || ""));
      return true;
    }
    return false;
  }

  function setDarkTheme(isDark) {
    if (window.AndroidBridge && typeof window.AndroidBridge.setDarkTheme === 'function') {
      window.AndroidBridge.setDarkTheme(!!isDark);
    }
  }

  return {
    speak,
    getAudioStatusText,
    scheduleReminder,
    requestNotificationPermission,
    testNotification,
    syncWidgetData,
    pinWidget,
    getAppVersion,
    checkForUpdate,
    downloadAndInstallUpdate,
    setDarkTheme,
    sfxOk() { playTone(587, 0.11); setTimeout(() => playTone(880, 0.18), 85); },
    sfxErr() { playTone(220, 0.2, 'triangle'); },
    sfxWin() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.16), i * 75)); }
  };
})();
