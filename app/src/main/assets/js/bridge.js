window.AppBridge = (function () {
  let audioCtx = null;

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
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (_) {}
  }

  function speak(tatarText, phoneticText, slow = false) {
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

  return {
    speak,
    scheduleReminder,
    requestNotificationPermission,
    testNotification,
    sfxOk() { playTone(587, 0.12); setTimeout(() => playTone(880, 0.2), 90); },
    sfxErr() { playTone(220, 0.22, 'triangle'); },
    sfxWin() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => playTone(f, 0.18), i * 80)); }
  };
})();
