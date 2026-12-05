window.MenuMusic = (function () {
  let ctx = null;
  let timer = null;
  let enabled = true;
  let inLesson = false;
  let inBackground = false;
  let stepIdx = 0;

  // Спокойная татарская пентатоническая мелодия (ре-мажорная пентатоника: D, E, F#, A, B)
  const MELODY = [
    293.66, 329.63, 369.99, 440.00, 369.99, 329.63, 293.66, 0,
    440.00, 493.88, 587.33, 493.88, 440.00, 369.99, 329.63, 0,
    369.99, 440.00, 493.88, 440.00, 369.99, 329.63, 293.66, 0
  ];
  const BASS = [146.83, 146.83, 110.00, 110.00, 123.47, 123.47, 146.83, 110.00];

  function ensureCtx() {
    if (!ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) ctx = new Ctx();
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function playNote(freq, dur, vol, type = 'sine') {
    if (!ctx || !freq) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  function tick() {
    if (!enabled || inLesson || inBackground) {
      stopLoop();
      return;
    }
    ensureCtx();
    const note = MELODY[stepIdx % MELODY.length];
    if (note > 0) {
      playNote(note, 0.95, 0.045, 'triangle');
    }
    if (stepIdx % 3 === 0) {
      const bass = BASS[Math.floor(stepIdx / 3) % BASS.length];
      playNote(bass, 1.8, 0.032, 'sine');
    }
    stepIdx++;
  }

  function startLoop() {
    if (timer || !enabled || inLesson || inBackground) return;
    ensureCtx();
    tick();
    timer = setInterval(tick, 720);
  }

  function stopLoop() {
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
  }

  function setEnabled(val) {
    enabled = !!val;
    if (enabled && !inLesson && !inBackground) {
      startLoop();
    } else {
      stopLoop();
    }
  }

  function setInLesson(val) {
    inLesson = !!val;
    if (inLesson) {
      stopLoop();
    } else if (enabled && !inBackground) {
      startLoop();
    }
  }

  function onAppBackground() {
    inBackground = true;
    stopLoop();
  }

  function onAppForeground() {
    inBackground = false;
    if (enabled && !inLesson) {
      startLoop();
    }
  }

  // Автозапуск после первого касания экрана (требование Web Audio API)
  function unlockOnFirstGesture() {
    const handler = () => {
      if (enabled && !inLesson && !inBackground) {
        startLoop();
      }
      document.removeEventListener('pointerdown', handler);
    };
    document.addEventListener('pointerdown', handler);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) onAppBackground();
      else onAppForeground();
    });
  }

  return {
    init(initialEnabled) {
      enabled = !!initialEnabled;
      unlockOnFirstGesture();
    },
    setEnabled,
    setInLesson,
    onAppBackground,
    onAppForeground,
    isEnabled() { return enabled; }
  };
})();
