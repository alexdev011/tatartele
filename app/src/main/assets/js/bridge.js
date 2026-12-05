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
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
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

  function hasEmbeddedRHVoice() {
    return !!(window.AndroidBridge && typeof window.AndroidBridge.hasEmbeddedRHVoice === 'function' && window.AndroidBridge.hasEmbeddedRHVoice());
  }

  function speakNative(tatarText, phoneticText, slow) {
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
        u.rate = slow ? 0.65 : 0.92;
        window.speechSynthesis.speak(u);
      }, 40);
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

    // 1. Если в APK активен нативный встроенный RHVoice (Talgat) — синтезируем им ЛЮБОЙ текст
    if (hasEmbeddedRHVoice()) {
      speakNative(tatarText, phoneticText, slow);
      return;
    }

    // 2. Иначе проигрываем вшитый в APK татарский OGG-файл (сгенерированный RHVoice Talgat)
    const manifest = window.AUDIO_MANIFEST || {};
    const key = fnv1aHex(tatarText);
    const localSrc = manifest[key];
    if (localSrc) {
      try {
        const audio = new Audio(localSrc);
        audio.playbackRate = slow ? 0.72 : 1.0;
        audio.onerror = () => speakNative(tatarText, phoneticText, slow);
        currentAudio = audio;
        const p = audio.play();
        if (p && typeof p.catch === 'function') {
          p.catch(() => speakNative(tatarText, phoneticText, slow));
        }
        return;
      } catch (_) {}
    }

    // 3. Резерв
    speakNative(tatarText, phoneticText, slow);
  }

  function getAudioStatusText() {
    const embedded = hasEmbeddedRHVoice();
    const count = Object.keys(window.AUDIO_MANIFEST || {}).length;
    if (embedded) {
      return "Встроенный движок RHVoice (Talgat) активен — озвучивает любые татарские слова и фразы полностью оффлайн.";
    }
    if (count > 0) {
      return `Встроенная татарская озвучка RHVoice (${count} записей внутри APK, полностью оффлайн).`;
    }
    return "Озвучка подключится автоматически при сборке APK через GitHub Actions.";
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
    setDarkTheme,
    sfxOk() { playTone(587, 0.11); setTimeout(() => playTone(880, 0.18), 85); },
    sfxErr() { playTone(220, 0.2, 'triangle'); },
    sfxWin() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.16), i * 75)); }
  };
})();
