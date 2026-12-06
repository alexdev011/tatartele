(function () {
  const STORAGE_KEY = "tatartele_state_v8";
  const FLASH_DAILY_XP_CAP = 30;
  const FLASH_XP_PER_WORD = 3;

  // Минималистичные SVG-иконки вместо нейросетевых эмодзи
  const ICO = {
    vol: `<svg class="ico ico-sm" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
    play: `<svg class="ico ico-sm" viewBox="0 0 24 24"><polygon points="6 4 20 12 6 20 6 4"/></svg>`,
    lock: `<svg class="ico ico-sm" viewBox="0 0 24 24"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
    check: `<svg class="ico ico-sm" viewBox="0 0 24 24"><polyline points="20 6 9 17 4 12"/></svg>`,
    gift: `<svg class="ico ico-sm" viewBox="0 0 24 24"><polyline points="20 12 20 22 4 22 4 12"/><rect x="2" y="7" width="20" height="5"/><line x1="12" y1="22" x2="12" y2="7"/><path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/><path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/></svg>`,
    sun: `<svg class="ico ico-sm" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`,
    moon: `<svg class="ico ico-sm" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`,
    musicOn: `<svg class="ico ico-sm" viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>`,
    musicOff: `<svg class="ico ico-sm" viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><line x1="3" y1="3" x2="21" y2="21"/></svg>`
  };

  // Дорога наград (эксклюзивные награды сундуков)
  const ROAD_MILESTONES = [
    { id: "r_1",  req: 1,  badge: "Старт",      title: "Стартовый сундук",        desc: "+40 XP за первый пройденный урок",           xp: 40 },
    { id: "r_12", req: 12, badge: "Уровень A0", title: "Сундук уровня A0",        desc: "Тюбетейка «Золотая Казань» + Блиц-режим",    xp: 80,  unlockHat: "gold",   unlockBlitz: true },
    { id: "r_25", req: 25, badge: "Уровень A1", title: "Сундук уровня A1",        desc: "Тема «Золотая осень» + 120 XP",              xp: 120, unlockPalette: "gold" },
    { id: "r_38", req: 38, badge: "Уровень A2", title: "Сундук уровня A2",        desc: "Тюбетейка «Бархатная бордо» + 150 XP",       xp: 150, unlockHat: "ruby" },
    { id: "r_51", req: 51, badge: "Уровень B1", title: "Сундук уровня B1",        desc: "Тема «Синяя Волга» + 200 XP",                xp: 200, unlockPalette: "kazan" },
    { id: "r_63", req: 63, badge: "Уровень B2", title: "Сундук уровня B2",        desc: "Тюбетейка «Ночная королевская» + 250 XP",    xp: 250, unlockHat: "royal" },
    { id: "r_75", req: 75, badge: "Уровень C1", title: "Сундук уровня C1",        desc: "Тема «Фиолетовый закат» + 500 XP",           xp: 500, unlockPalette: "sunset" }
  ];

  const HATS = [
    { id: "emerald", name: "Изумрудная",         source: "free", reqText: "Базовая",           main: "#0F766E", trim: "#F59E0B" },
    { id: "sky",     name: "Небесно-синяя",      source: "xp",   cost: 150,                    main: "#1D4ED8", trim: "#93C5FD" },
    { id: "mint",    name: "Степной ветер",      source: "xp",   cost: 350,                    main: "#0D9488", trim: "#FDE047" },
    { id: "gold",    name: "Золотая Казань",     source: "road", reqText: "Сундук A0 (12 ур)", main: "#B45309", trim: "#FDE047" },
    { id: "ruby",    name: "Бархатная бордо",    source: "road", reqText: "Сундук A2 (38 ур)", main: "#9F1239", trim: "#FBBF24" },
    { id: "royal",   name: "Ночная королевская", source: "road", reqText: "Сундук B2 (63 ур)", main: "#1E293B", trim: "#F59E0B" }
  ];

  const PALETTES = [
    { id: "default",    name: "Изумрудная",       source: "free", reqText: "Базовая",           color: "#0F766E" },
    { id: "forest",     name: "Лесной мох",       source: "xp",   cost: 180,                    color: "#15803D" },
    { id: "terracotta", name: "Терракота",        source: "xp",   cost: 380,                    color: "#C2410C" },
    { id: "gold",       name: "Золотая осень",    source: "road", reqText: "Сундук A1 (25 ур)", color: "#B45309" },
    { id: "kazan",      name: "Синяя Волга",      source: "road", reqText: "Сундук B1 (51 ур)", color: "#1D4ED8" },
    { id: "sunset",     name: "Фиолетовый закат", source: "road", reqText: "Сундук C1 (75 ур)", color: "#7C3AED" }
  ];

  const defaultState = {
    xp: 0,
    streak: 1,
    lastStudyDate: null,
    studySecondsTotal: 0,
    studyDays: [],
    completedLessons: [],
    wordsAll: [],
    wordsToday: [],
    claimedRewards: [],
    unlockedHats: ["emerald"],
    unlockedPalettes: ["default"],
    blitzUnlocked: false,
    showHints: true,
    onboardingDone: false,
    reminderEnabled: true,
    reminderTime: "19:00",
    freeMode: false,
    darkTheme: false,
    musicEnabled: true,
    activeHat: "emerald",
    activePalette: "default",
    blitzBest: 0,
    dailyDate: null,
    dailyLessons: 0,
    dailyListens: 0,
    dailyGames: 0,
    dailyClaimed: [],
    flashXpToday: 0,
    flashRewardedToday: [],
    wotdClaimedDate: null,
    lastOpenTs: 0,
    userName: "",
    updateRepo: "",
    dailyWordGoal: 10,
    customWords: [],
    srs: {},
    mistakes: {},
    pet: null,
    favoriteWords: [],
    myNotes: []
  };

  let state = loadState();
  let activeLesson = null;
  let lessonSteps = [];
  let currentStepIdx = 0;
  let widgetSyncTimer = null;
  let pendingUpdateApkUrl = "";

  function todayStr() {
    return new Date().toISOString().slice(0, 10);
  }

  function ensureDailyReset(s) {
    const today = todayStr();
    if (s.dailyDate !== today) {
      s.dailyDate = today;
      s.dailyLessons = 0;
      s.dailyListens = 0;
      s.dailyGames = 0;
      s.dailyClaimed = [];
      s.wordsToday = [];
      s.flashXpToday = 0;
      s.flashRewardedToday = [];
    }
    if (!Array.isArray(s.wordsAll)) s.wordsAll = [];
    if (!Array.isArray(s.wordsToday)) s.wordsToday = [];
    if (!Array.isArray(s.studyDays)) s.studyDays = [];
    if (!Array.isArray(s.flashRewardedToday)) s.flashRewardedToday = [];
    if (!Array.isArray(s.favoriteWords)) s.favoriteWords = [];
    return s;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("tatartele_state_v7");
      return ensureDailyReset(raw ? Object.assign({}, defaultState, JSON.parse(raw)) : Object.assign({}, defaultState));
    } catch (_) {
      return ensureDailyReset(Object.assign({}, defaultState));
    }
  }

  function formatStudyTime(totalSeconds) {
    const mins = Math.floor((totalSeconds || 0) / 60);
    if (mins < 60) return `${mins} мин`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m === 0 ? `${h} ч` : `${h} ч ${m} мин`;
  }

  function recordWordPracticed(tt) {
    if (!tt) return;
    ensureDailyReset(state);
    const norm = String(tt).trim().toLowerCase();
    if (!norm) return;
    if (!state.wordsToday.includes(norm)) state.wordsToday.push(norm);
    if (!state.wordsAll.includes(norm)) state.wordsAll.push(norm);
    if (window.Trainers) window.Trainers.enqueueSrs(tt);
    if (window.Tamagotchi) window.Tamagotchi.rewardActivity("word");
    const t = todayStr();
    if (!state.studyDays.includes(t)) {
      state.studyDays.push(t);
      if (state.studyDays.length > 60) state.studyDays = state.studyDays.slice(-60);
    }
  }

  function syncWidgetNow() {
    const flat = getAllLessonsFlat();
    const total = flat.length;
    const done = state.completedLessons.length;
    const nextIdx = flat.findIndex(l => !state.completedLessons.includes(l.id));
    const currentLessonNum = nextIdx === -1 ? total : (nextIdx + 1);
    const currentLessonTitle = nextIdx === -1 ? "Все 75 уроков пройдены" : flat[nextIdx].title;
    const studyMins = Math.floor((state.studySecondsTotal || 0) / 60);

    window.AppBridge.syncWidgetData(
      computeCEFR(),
      currentLessonNum,
      total,
      done,
      currentLessonTitle,
      state.streak,
      studyMins,
      state.xp
    );
  }

  function syncWidgetDebounced() {
    clearTimeout(widgetSyncTimer);
    widgetSyncTimer = setTimeout(syncWidgetNow, 300);
  }

  function saveState(fullRerender = false) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderHeader();
    if (fullRerender) {
      renderRoadTab();
      renderProgressTab();
    } else {
      updateProgressCountersOnly();
    }
    syncWidgetDebounced();
  }

  function applyAppearance() {
    document.documentElement.setAttribute("data-theme", state.darkTheme ? "dark" : "light");
    document.documentElement.setAttribute("data-palette", state.activePalette || "default");
    const themeBtn = document.getElementById("themeToggleBtn");
    if (themeBtn) themeBtn.innerHTML = state.darkTheme ? ICO.sun : ICO.moon;
    const musicBtn = document.getElementById("musicToggleBtn");
    if (musicBtn) musicBtn.innerHTML = state.musicEnabled ? ICO.musicOn : ICO.musicOff;
    const hintsEl = document.getElementById("hintsToggle");
    if (hintsEl) hintsEl.checked = state.showHints;

    const hat = HATS.find(h => h.id === state.activeHat) || HATS[0];
    window.Mascot.setStyle(hat.main, hat.trim);
    window.AppBridge.setDarkTheme(state.darkTheme);
  }

  function syncReminderNative() {
    const [h, m] = (state.reminderTime || "19:00").split(":").map(Number);
    window.AppBridge.scheduleReminder(h, m, state.reminderEnabled);
  }

  function updateStreak() {
    const today = todayStr();
    if (!state.studyDays.includes(today)) state.studyDays.push(today);
    if (state.lastStudyDate === today) return;
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    state.streak = (state.lastStudyDate === yesterday) ? state.streak + 1 : 1;
    state.lastStudyDate = today;
  }

  function getAllLessonsFlat() {
    const list = [];
    window.TATAR_COURSE.forEach(group => {
      group.lessons.forEach(l => list.push(Object.assign({ level: group.level }, l)));
    });
    return list;
  }

  function getAllWordsFlat() {
    const words = [];
    const seen = new Set();
    const pushUnique = (w, defaultCat) => {
      if (!w || !w.tt) return;
      const k = w.tt.trim().toLowerCase();
      if (seen.has(k)) return;
      seen.add(k);
      words.push(Object.assign({ cat: defaultCat || "Курс" }, w));
    };
    if (Array.isArray(state.customWords)) {
      state.customWords.forEach(w => pushUnique(w, "Личный словарь"));
    }
    window.TATAR_COURSE.forEach(g => g.lessons.forEach(l => l.words.forEach(w => pushUnique(w, "Уроки курса"))));
    if (Array.isArray(window.TATAR_EXTRA_WORDS)) {
      window.TATAR_EXTRA_WORDS.forEach(w => pushUnique(w, w.cat || "Словарь"));
    }
    return words;
  }

  function trackListen() {
    ensureDailyReset(state);
    state.dailyListens = (state.dailyListens || 0) + 1;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderDailyQuests();
  }

  function computeCEFR() {
    const done = new Set(state.completedLessons);
    let current = "A0";
    for (const group of window.TATAR_COURSE) {
      if (group.lessons.every(l => done.has(l.id))) {
        current = group.level;
      } else {
        break;
      }
    }
    return current;
  }

  function startStudyTimer() {
    setInterval(() => {
      if (document.hidden) return;
      state.studySecondsTotal = (state.studySecondsTotal || 0) + 15;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (state.studySecondsTotal % 60 === 0) {
        updateProgressCountersOnly();
        syncWidgetDebounced();
      }
    }, 15000);
  }

  // ---------- TIME-OF-DAY GREETING SPLASH ----------
  function showTimeGreetingSplash() {
    const splash = document.getElementById("greetingSplash");
    if (!splash) return;
    const h = new Date().getHours();
    const namePart = state.userName ? `, ${state.userName}` : "";

    let cls = "day", tt = "Хәерле көн!", ru = `Доброго дня${namePart}`, sub = "Хорошее время повторить слова или пройти новый урок.";
    if (h >= 5 && h < 12) {
      cls = "morning"; tt = "Хәерле иртә!"; ru = `Доброго утра${namePart}`; sub = "Пять минут татарского с утра — и серия дней в порядке.";
    } else if (h >= 18 && h < 23) {
      cls = "evening"; tt = "Хәерле кич!"; ru = `Доброго вечера${namePart}`; sub = "Спокойный вечерний урок поможет закрепить материал.";
    } else if (h >= 23 || h < 5) {
      cls = "night"; tt = "Тыныч төн!"; ru = `Доброй ночи${namePart}`; sub = "Тихая минутка с татарским перед сном.";
    }

    splash.classList.remove("morning", "day", "evening", "night", "fade-out");
    splash.classList.add(cls, "open");
    document.getElementById("greetTt").textContent = tt;
    document.getElementById("greetRu").textContent = ru;
    document.getElementById("greetSub").textContent = sub;

    let closed = false;
    function dismiss() {
      if (closed) return;
      closed = true;
      splash.classList.add("fade-out");
      setTimeout(() => splash.classList.remove("open", "fade-out"), 260);
    }

    document.getElementById("greetCloseBtn").onclick = dismiss;
    splash.onclick = dismiss;
    setTimeout(dismiss, 1800);
  }

  // ---------- FIRST-LAUNCH 2-STEP WELCOME MENU ----------
  function initOnboarding() {
    const overlay = document.getElementById("onboardingOverlay");
    if (state.onboardingDone) {
      showTimeGreetingSplash();
      return;
    }

    overlay.classList.add("open");
    const step1 = document.getElementById("onbStep1");
    const step2 = document.getElementById("onbStep2");
    const nameInput = document.getElementById("onbNameInput");
    const timeInput = document.getElementById("onbTimeInput");
    const presetBtns = document.querySelectorAll(".preset-btn");

    document.getElementById("onbNextStepBtn").onclick = () => {
      state.userName = (nameInput.value || "").trim();
      step1.style.display = "none";
      step2.style.display = "block";
    };

    presetBtns.forEach(btn => {
      btn.onclick = () => {
        presetBtns.forEach(b => b.classList.remove("selected"));
        btn.classList.add("selected");
        timeInput.value = btn.dataset.time;
      };
    });

    timeInput.onchange = () => {
      presetBtns.forEach(b => b.classList.toggle("selected", b.dataset.time === timeInput.value));
    };

    document.getElementById("onbSaveBtn").onclick = () => {
      state.reminderTime = timeInput.value || "19:00";
      state.reminderEnabled = true;
      state.onboardingDone = true;
      saveState(true);
      window.AppBridge.requestNotificationPermission();
      syncReminderNative();
      overlay.classList.remove("open");
      const n = state.userName ? `, ${state.userName}` : "";
      window.Mascot.say(`Договорились${n}. Напомню в ${state.reminderTime}.`, "happy", 4200);
    };

    document.getElementById("onbSkipBtn").onclick = () => {
      state.reminderEnabled = false;
      state.onboardingDone = true;
      saveState(true);
      syncReminderNative();
      overlay.classList.remove("open");
      window.Mascot.say("Напоминания всегда можно включить во вкладке «Прогресс».", "neutral", 3800);
    };
  }

  // ---------- HEADER ----------
  function renderHeader() {
    ensureDailyReset(state);
    const total = getAllLessonsFlat().length;
    const done = state.completedLessons.length;
    const pct = Math.round((done / total) * 100);
    document.getElementById("xpVal").textContent = state.xp;
    document.getElementById("streakVal").textContent = state.streak;
    document.getElementById("levelSub").textContent = `Уровень ${computeCEFR()} (${pct}%)`;
    document.getElementById("homeProgressBar").style.width = pct + "%";
    document.getElementById("homeProgressPct").textContent = pct + "%";
    const sub = document.getElementById("homeWordsSub");
    if (sub) sub.textContent = `Слов сегодня: ${state.wordsToday.length} • Всего изучено: ${state.wordsAll.length}`;
  }

  // ---------- TROPHY ROAD TAB ----------
  function renderRoadTab() {
    const done = state.completedLessons.length;
    const total = getAllLessonsFlat().length;
    const pct = Math.min(100, Math.round((done / total) * 100));

    document.getElementById("roadTopBar").style.width = pct + "%";
    document.getElementById("roadTopCount").textContent = `${done} / ${total}`;
    document.getElementById("roadRailFill").style.height = pct + "%";

    const nextM = ROAD_MILESTONES.find(m => done < m.req);
    document.getElementById("roadSubText").textContent = nextM
      ? `До сундука «${nextM.title}» осталось уроков: ${nextM.req - done}`
      : "Все сундуки на Дороге наград открыты.";

    const box = document.getElementById("roadNodes");
    box.innerHTML = "";

    ROAD_MILESTONES.forEach(m => {
      const reached = done >= m.req;
      const claimed = state.claimedRewards.includes(m.id);
      const claimable = reached && !claimed;

      const node = document.createElement("div");
      node.className = "road-node" + (reached ? " reached" : "") + (claimable ? " claimable" : "");
      node.innerHTML = `
        <div class="road-dot">${claimed ? ICO.check : (claimable ? ICO.gift : m.req)}</div>
        <div style="flex:1;min-width:0;">
          <span class="road-badge">${m.badge} • ${m.req} ур.</span>
          <div style="font-weight:800;font-size:14.5px;">${m.title}</div>
          <div class="muted" style="font-size:12px;margin-top:2px;">${m.desc}</div>
        </div>
        <div style="flex-shrink:0;">
          ${claimable
            ? `<button class="btn btn-gold btn-small">Забрать</button>`
            : claimed
              ? `<span style="font-size:12px;font-weight:800;color:var(--primary);">Получено</span>`
              : `<span style="font-size:12px;font-weight:700;color:var(--text-muted);">${done}/${m.req}</span>`
          }
        </div>
      `;

      if (claimable) {
        node.querySelector("button").onclick = () => claimRoadReward(m);
      }
      box.appendChild(node);
    });
  }

  function claimRoadReward(m) {
    if (state.claimedRewards.includes(m.id)) return;
    state.claimedRewards.push(m.id);
    if (m.xp) state.xp += m.xp;
    if (m.unlockHat && !state.unlockedHats.includes(m.unlockHat)) {
      state.unlockedHats.push(m.unlockHat);
      state.activeHat = m.unlockHat;
    }
    if (m.unlockPalette && !state.unlockedPalettes.includes(m.unlockPalette)) {
      state.unlockedPalettes.push(m.unlockPalette);
      state.activePalette = m.unlockPalette;
    }
    if (m.unlockBlitz) state.blitzUnlocked = true;

    applyAppearance();
    saveState(true);
    window.AppBridge.sfxWin();
    window.Mascot.proud(`Открыто: ${m.title}.`);
  }

  // ---------- LESSONS TAB ----------
  function renderLessons() {
    const root = document.getElementById("lessonsList");
    root.innerHTML = "";
    const flat = getAllLessonsFlat();
    let globalIdx = 0;

    window.TATAR_COURSE.forEach(group => {
      const hdr = document.createElement("div");
      hdr.className = "level-header";
      hdr.innerHTML = `
        <div>
          <div style="font-weight:800;font-size:15px;">${group.title}</div>
          <div class="muted" style="font-size:12px;">${group.subtitle}</div>
        </div>
        <span class="level-badge">${group.level}</span>
      `;
      root.appendChild(hdr);

      group.lessons.forEach(lesson => {
        const idx = globalIdx++;
        const isDone = state.completedLessons.includes(lesson.id);
        const prevDone = idx === 0 || state.completedLessons.includes(flat[idx - 1].id);
        const unlocked = state.freeMode || isDone || prevDone;
        const isCurrent = unlocked && !isDone;

        const el = document.createElement("div");
        el.className = "lesson-card" + (isDone ? " done" : "") + (isCurrent ? " current" : "") + (!unlocked ? " locked" : "");
        el.innerHTML = `
          <div class="lesson-icon">${isDone ? ICO.check : idx + 1}</div>
          <div class="lesson-info">
            <div class="lesson-title">${lesson.title}</div>
            <div class="lesson-desc">${lesson.desc}</div>
          </div>
          <div class="play-circle">${unlocked ? ICO.play : ICO.lock}</div>
        `;
        el.addEventListener("click", () => {
          if (!unlocked) {
            window.Mascot.say("Сначала пройди предыдущий урок (или включи свободный доступ в настройках).", "thinking");
            return;
          }
          startLesson(lesson);
        });
        root.appendChild(el);
      });
    });
  }

  // ---------- TATAR WORD-FORMATION EXAMPLES GENERATOR (PROGRESSIVE ONLY) ----------
  function isSoftTatarWord(word) {
    const lower = (word || "").toLowerCase();
    const vowels = lower.match(/[аәоөуүыиеэяюё]/g);
    if (!vowels || !vowels.length) return false;
    return "әөүиеэ".includes(vowels[vowels.length - 1]);
  }

  function shouldShowWordBuild(lesson) {
    if (!lesson || !lesson.id) return false;
    if (lesson.id.startsWith("a0_") || lesson.id === "a1_1") return false;
    return true;
  }

  function buildWordExamplesForLesson(lesson) {
    if (!shouldShowWordBuild(lesson)) return [];
    const out = [];
    const candidates = (lesson.words || []).filter(w =>
      w.tt && !w.tt.includes(" ") && !w.tt.includes("!") && !w.tt.includes("?") && w.tt.length >= 2
    );

    const allowLocative = !lesson.id.startsWith("a1_");
    const sample = candidates.slice(0, allowLocative ? 3 : 2);
    sample.forEach((w, idx) => {
      const root = w.tt;
      const soft = isSoftTatarWord(root);
      const lastCh = root[root.length - 1].toLowerCase();
      const isNasal = "мнң".includes(lastCh);
      const isVoiceless = "птксшчфхц".includes(lastCh);

      if (idx === 0) {
        const suf = isNasal ? (soft ? "нәр" : "нар") : (soft ? "ләр" : "лар");
        out.push({
          root, suf, res: root + suf,
          rule: "Множественное число",
          ru: `${w.ru} (мн. ч.)`,
          ph: w.ph + suf.replace("ә", "э")
        });
      } else if (idx === 1 && allowLocative) {
        const suf = isVoiceless ? (soft ? "тә" : "та") : (soft ? "дә" : "да");
        out.push({
          root, suf, res: root + suf,
          rule: "Где? (местный падеж)",
          ru: `в / на «${w.ru}»`,
          ph: w.ph + suf.replace("ә", "э")
        });
      } else {
        const suf = soft ? "ме?" : "мы?";
        out.push({
          root, suf, res: root + suf,
          rule: "Вопрос «ли?»",
          ru: `«${w.ru}» ли?`,
          ph: w.ph + suf.replace("?", "")
        });
      }
    });
    return out;
  }

  // ---------- KNOWLEDGE CHECK ON RETURN ----------
  let reviewQuestions = [];
  let reviewIdx = 0;
  let reviewCorrect = 0;

  function startKnowledgeReview(isAutoReturn = false) {
    const doneIds = new Set(state.completedLessons);
    const allLessons = getAllLessonsFlat().filter(l => doneIds.has(l.id));
    if (allLessons.length === 0) {
      if (!isAutoReturn) {
        window.Mascot.say("Сначала пройди хотя бы один урок, чтобы было что повторять.", "thinking");
      }
      return;
    }

    const poolWords = [];
    allLessons.forEach(l => (l.words || []).forEach(w => poolWords.push(w)));
    if (poolWords.length < 2) return;

    reviewQuestions = [];
    const shuffled = poolWords.slice().sort(() => Math.random() - 0.5);
    const count = Math.min(3, shuffled.length);
    const allGlobalWords = getAllWordsFlat();

    for (let i = 0; i < count; i++) {
      const target = shuffled[i];
      const opts = [target.ru];
      while (opts.length < 3) {
        const c = allGlobalWords[Math.floor(Math.random() * allGlobalWords.length)];
        if (c && !opts.includes(c.ru)) opts.push(c.ru);
      }
      opts.sort(() => Math.random() - 0.5);
      reviewQuestions.push({ tt: target.tt, ph: target.ph, ru: target.ru, opts });
    }

    reviewIdx = 0;
    reviewCorrect = 0;
    window.MenuMusic.setInLesson(true);
    document.getElementById("reviewScreen").classList.add("open");
    renderReviewStep(isAutoReturn);
  }

  function closeReview() {
    document.getElementById("reviewScreen").classList.remove("open");
    window.MenuMusic.setInLesson(false);
    saveState(true);
  }

  function renderReviewStep(isAutoReturn) {
    const body = document.getElementById("reviewBody");
    if (reviewIdx >= reviewQuestions.length) {
      state.xp += 15;
      updateStreak();
      saveState(true);
      window.AppBridge.sfxWin();
      window.Mascot.proud(`Повторение завершено: ${reviewCorrect}/${reviewQuestions.length}. Серия дней сохранена.`);
      body.innerHTML = `
        <div class="card" style="text-align:center;padding:28px 16px;">
          <h2>Повторение завершено</h2>
          <p class="muted">Правильных ответов: <b>${reviewCorrect} из ${reviewQuestions.length}</b>.<br/>Серия дней (${state.streak} дн.) сохранена.</p>
          <div style="font-weight:800;color:var(--primary);font-size:18px;margin:12px 0;">+15 XP</div>
          <button class="btn" id="reviewDoneBtn">Вернуться к урокам</button>
        </div>
      `;
      document.getElementById("reviewDoneBtn").onclick = closeReview;
      return;
    }

    const q = reviewQuestions[reviewIdx];
    body.innerHTML = `
      ${isAutoReturn && reviewIdx === 0 ? `
        <div class="card" style="background:var(--gold-container);border-color:var(--gold-light);margin-bottom:12px;">
          <div style="font-weight:800;color:var(--gold);">С возвращением — проверим пройденное</div>
          <div class="muted" style="margin-top:2px;">Короткая разминка из 3 слов по твоим прошлым урокам.</div>
        </div>
      ` : ""}
      <span class="step-tag">Повторение • ${reviewIdx + 1} из ${reviewQuestions.length}</span>
      <div class="card" style="text-align:center;">
        <div class="word-tt" style="font-size:24px;">${q.tt}</div>
        ${state.showHints ? `<div class="word-trans" style="margin-top:4px;">[${q.ph}]</div>` : ""}
        <div style="margin-top:10px;">
          <button class="btn btn-secondary btn-small" id="revSpeakBtn">${ICO.vol} Прослушать</button>
        </div>
      </div>
      <div id="revOpts"></div>
      <div id="revFb" class="feedback-box"></div>
      <button class="btn" id="revNextBtn" style="display:none;margin-top:10px;">Дальше</button>
    `;

    document.getElementById("revSpeakBtn").onclick = () => { trackListen(); window.AppBridge.speak(q.tt, q.ph, false); };
    const box = document.getElementById("revOpts");
    let locked = false;

    q.opts.forEach(opt => {
      const b = document.createElement("button");
      b.className = "opt-btn";
      b.textContent = opt;
      b.onclick = () => {
        if (locked) return;
        locked = true;
        recordWordPracticed(q.tt);
        const fb = document.getElementById("revFb");
        if (opt === q.ru) {
          b.classList.add("correct");
          reviewCorrect++;
          fb.className = "feedback-box ok";
          fb.textContent = "Верно.";
          window.AppBridge.sfxOk();
          window.Mascot.cheer();
        } else {
          b.classList.add("wrong");
          if (window.Trainers) window.Trainers.recordMistake(q.tt);
          fb.className = "feedback-box err";
          fb.textContent = `Правильный перевод: ${q.ru}`;
          window.AppBridge.sfxErr();
          window.Mascot.encourage();
        }
        document.getElementById("revNextBtn").style.display = "inline-flex";
      };
      box.appendChild(b);
    });

    document.getElementById("revNextBtn").onclick = () => {
      reviewIdx++;
      renderReviewStep(isAutoReturn);
    };
  }

  function checkReturningUser() {
    const now = Date.now();
    const prev = state.lastOpenTs || 0;
    const hoursAway = prev > 0 ? (now - prev) / 3600000 : 0;
    state.lastOpenTs = now;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));

    if (!state.onboardingDone) return;
    if (state.completedLessons.length > 0 && hoursAway >= 12) {
      setTimeout(() => startKnowledgeReview(true), 2000);
    }
  }

  // ---------- LESSON PLAYER ----------
  function startLesson(lesson) {
    activeLesson = lesson;
    const wb = buildWordExamplesForLesson(lesson);
    lessonSteps = [
      { type: "theory", data: lesson.theory, title: lesson.title },
      { type: "words", data: lesson.words },
      ...(wb.length ? [{ type: "wordbuild", data: wb }] : []),
      ...lesson.quiz.map(q => ({ type: "quiz", data: q })),
      ...lesson.sentences.map(s => ({ type: "sentence", data: s }))
    ];
    currentStepIdx = 0;
    window.MenuMusic.setInLesson(true);
    document.getElementById("lessonScreen").classList.add("open");
    window.Mascot.setEmotion("thinking", 2000);
    renderLessonStep();
  }

  function closeLesson() {
    document.getElementById("lessonScreen").classList.remove("open");
    activeLesson = null;
    window.MenuMusic.setInLesson(false);
    window.Mascot.setEmotion("neutral");
  }

  window.trackListen = trackListen;

  window.refreshAudioStatus = function () {
    const el = document.getElementById("audioStatusText");
    if (el) el.textContent = window.AppBridge.getAudioStatusText();
  };

  window.handleAndroidBack = function () {
    const overlays = [
      ["renamePetModal", () => window.Tamagotchi && window.Tamagotchi.closeRenameModal()],
      ["petScreen", () => window.Tamagotchi && window.Tamagotchi.closeRoom()],
      ["trainerScreen", () => window.Trainers && window.Trainers.closeScreen()],
      ["grammarScreen", closeGrammar],
      ["flashScreen", closeFlashcards],
      ["listenScreen", closeListening],
      ["reviewScreen", closeReview],
      ["matchScreen", closeMatchGame],
      ["blitzScreen", closeBlitz],
      ["lessonScreen", closeLesson]
    ];
    for (const [id, fn] of overlays) {
      const el = document.getElementById(id);
      if (el && el.classList.contains("open")) {
        fn();
        return true;
      }
    }
    return false;
  };

  function renderLessonStep() {
    const step = lessonSteps[currentStepIdx];
    const pct = Math.round((currentStepIdx / lessonSteps.length) * 100);
    document.getElementById("lessonProgress").style.width = pct + "%";
    const body = document.getElementById("lessonBody");
    body.innerHTML = "";

    if (step.type === "theory") {
      body.innerHTML = `
        <span class="step-tag">Шаг 1 • Объяснение</span>
        <div class="card">
          <h2>${step.title}</h2>
          <p style="font-size:14.5px;line-height:1.6;">${step.data}</p>
        </div>
        <button class="btn" id="nextStepBtn">Перейти к словам</button>
      `;
      document.getElementById("nextStepBtn").onclick = nextStep;
    } else if (step.type === "words") {
      body.innerHTML = `<span class="step-tag">Шаг 2 • Слова и произношение</span>`;
      step.data.forEach(w => {
        const row = document.createElement("div");
        row.className = "word-row";
        row.innerHTML = `
          <div>
            <div>
              <span class="word-tt">${w.tt}</span>
              ${state.showHints ? `<span class="word-trans">[${w.ph}]</span>` : ""}
            </div>
            <div class="word-ru">${w.ru}</div>
          </div>
          <div class="audio-btns">
            <button class="btn btn-secondary btn-small" title="Озвучить">${ICO.vol}</button>
            <button class="btn btn-secondary btn-small" title="Медленно">0.7x</button>
          </div>
        `;
        const btns = row.querySelectorAll("button");
        btns[0].onclick = () => { trackListen(); window.AppBridge.speak(w.tt, w.ph, false); };
        btns[1].onclick = () => { trackListen(); window.AppBridge.speak(w.tt, w.ph, true); };
        body.appendChild(row);
      });
      const next = document.createElement("button");
      next.className = "btn";
      next.textContent = "Закрепить на практике";
      next.onclick = nextStep;
      body.appendChild(next);
    } else if (step.type === "wordbuild") {
      body.innerHTML = `<span class="step-tag">Примеры составления слов</span>
        <p class="muted" style="margin:0 0 12px;">Как к словам этого урока добавляются окончания по закону гармонии гласных:</p>`;
      step.data.forEach(ex => {
        const card = document.createElement("div");
        card.className = "wb-card";
        card.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
            <div>
              <div class="muted" style="font-size:11px;font-weight:700;text-transform:uppercase;margin-bottom:5px;">${ex.rule}</div>
              <div class="wb-formula">
                <span class="wb-root">${ex.root}</span>
                <span style="font-weight:800;color:var(--text-muted);">+</span>
                <span class="wb-suf">${ex.suf}</span>
                <span style="font-weight:800;color:var(--text-muted);">=</span>
                <span class="wb-res">${ex.res}</span>
              </div>
              <div class="word-ru">${ex.ru} ${state.showHints ? `<span class="word-trans">[${ex.ph}]</span>` : ""}</div>
            </div>
            <div class="audio-btns">
              <button class="btn btn-secondary btn-small">${ICO.vol}</button>
              <button class="btn btn-secondary btn-small">0.7x</button>
            </div>
          </div>
        `;
        const btns = card.querySelectorAll("button");
        btns[0].onclick = () => { trackListen(); window.AppBridge.speak(ex.res, ex.ph, false); };
        btns[1].onclick = () => { trackListen(); window.AppBridge.speak(ex.res, ex.ph, true); };
        body.appendChild(card);
      });
      const next = document.createElement("button");
      next.className = "btn";
      next.textContent = "Перейти к проверке";
      next.onclick = nextStep;
      body.appendChild(next);
    } else if (step.type === "quiz") {
      const q = step.data;
      body.innerHTML = `
        <span class="step-tag">Проверка</span>
        <div class="card"><h3>${q.q}</h3></div>
        <div id="quizOpts"></div>
        <div id="fbBox" class="feedback-box"></div>
        <button class="btn" id="nextStepBtn" style="display:none;margin-top:12px;">Дальше</button>
      `;
      const box = document.getElementById("quizOpts");
      let answered = false;
      q.opts.forEach((opt, i) => {
        const b = document.createElement("button");
        b.className = "opt-btn";
        b.textContent = opt;
        b.onclick = () => {
          if (answered) return;
          answered = true;
          const fb = document.getElementById("fbBox");
          if (i === q.ans) {
            b.classList.add("correct");
            fb.className = "feedback-box ok";
            fb.textContent = "Верно (+10 XP)";
            state.xp += 10;
            saveState(false);
            window.AppBridge.sfxOk();
            window.Mascot.cheer();
          } else {
            b.classList.add("wrong");
            box.children[q.ans].classList.add("correct");
            fb.className = "feedback-box err";
            fb.textContent = "Правильный ответ: " + q.opts[q.ans];
            window.AppBridge.sfxErr();
            window.Mascot.encourage();
          }
          document.getElementById("nextStepBtn").style.display = "inline-flex";
        };
        box.appendChild(b);
      });
      document.getElementById("nextStepBtn").onclick = nextStep;
    } else if (step.type === "sentence") {
      const s = step.data;
      const chosen = [];
      body.innerHTML = `
        <span class="step-tag">Собери предложение</span>
        <div class="card">
          <div class="muted">Переведи на татарский:</div>
          <h2 style="margin-top:6px;">${s.ru}</h2>
        </div>
        <div class="answer-zone" id="ansZone"></div>
        <div class="chips-pool" id="chipsPool"></div>
        <button class="btn" id="checkSentBtn">Проверить</button>
        <div id="fbBox" class="feedback-box"></div>
        <button class="btn" id="nextStepBtn" style="display:none;margin-top:12px;">Дальше</button>
      `;

      const ansZone = document.getElementById("ansZone");
      const poolEl = document.getElementById("chipsPool");

      function redrawChips() {
        ansZone.innerHTML = "";
        chosen.forEach((item, pos) => {
          const c = document.createElement("button");
          c.className = "chip";
          c.textContent = item.word;
          c.onclick = () => { chosen.splice(pos, 1); redrawChips(); };
          ansZone.appendChild(c);
        });
        poolEl.innerHTML = "";
        s.pool.forEach((word, idx) => {
          const isUsed = chosen.some(c => c.idx === idx);
          const c = document.createElement("button");
          c.className = "chip" + (isUsed ? " used" : "");
          c.textContent = word;
          c.onclick = () => { chosen.push({ word, idx }); redrawChips(); };
          poolEl.appendChild(c);
        });
      }
      redrawChips();

      document.getElementById("checkSentBtn").onclick = () => {
        const userStr = chosen.map(c => c.word).join(" ");
        const targetStr = s.target.join(" ");
        const fb = document.getElementById("fbBox");
        if (userStr === targetStr) {
          fb.className = "feedback-box ok";
          fb.textContent = "Верно: «" + targetStr + "» (+15 XP)";
          state.xp += 15;
          saveState(false);
          window.AppBridge.sfxOk();
          trackListen();
          window.AppBridge.speak(targetStr, targetStr, false);
          window.Mascot.cheer();
          document.getElementById("checkSentBtn").style.display = "none";
          document.getElementById("nextStepBtn").style.display = "inline-flex";
        } else {
          fb.className = "feedback-box err";
          fb.textContent = "Правильный порядок: «" + targetStr + "».";
          window.AppBridge.sfxErr();
          window.Mascot.encourage();
        }
      };
      document.getElementById("nextStepBtn").onclick = nextStep;
    }
  }

  function nextStep() {
    currentStepIdx++;
    if (currentStepIdx >= lessonSteps.length) finishLesson();
    else renderLessonStep();
  }

  function finishLesson() {
    if (activeLesson && Array.isArray(activeLesson.words)) {
      activeLesson.words.forEach(w => recordWordPracticed(w.tt));
    }
    if (!state.completedLessons.includes(activeLesson.id)) {
      state.completedLessons.push(activeLesson.id);
      state.xp += 30;
    } else {
      state.xp += 10;
    }
    ensureDailyReset(state);
    state.dailyLessons = (state.dailyLessons || 0) + 1;
    if (window.Tamagotchi) window.Tamagotchi.rewardActivity("lesson");
    updateStreak();
    saveState(true);
    renderLessons();
    window.AppBridge.sfxWin();

    const done = state.completedLessons.length;
    const readyGift = ROAD_MILESTONES.find(m => done >= m.req && !state.claimedRewards.includes(m.id));
    if (readyGift) {
      window.Mascot.proud(`На Дороге наград открылся «${readyGift.title}».`);
    } else {
      window.Mascot.proud();
    }

    document.getElementById("lessonProgress").style.width = "100%";
    document.getElementById("lessonBody").innerHTML = `
      <div class="card" style="text-align:center;padding:28px 16px;">
        <h2>Булдырдың! Урок завершён</h2>
        <p class="muted">${readyGift ? "На вкладке «Дорога» доступен новый сундук." : `Слов изучено сегодня: ${state.wordsToday.length} • Всего: ${state.wordsAll.length}`}</p>
        <div style="font-weight:800;color:var(--primary);font-size:18px;margin:12px 0;">Опыт: ${state.xp} XP</div>
        <button class="btn" id="doneLessonBtn">Вернуться к урокам</button>
      </div>
    `;
    document.getElementById("doneLessonBtn").onclick = closeLesson;
  }

  // ---------- BLITZ MODE ----------
  let blitzScore = 0;

  function startBlitz() {
    if (!state.blitzUnlocked) {
      window.Mascot.say("Блиц-тренировка откроется в сундуке уровня A0 (после 12 уроков).", "thinking");
      return;
    }
    blitzScore = 0;
    ensureDailyReset(state);
    state.dailyGames = (state.dailyGames || 0) + 1;
    window.MenuMusic.setInLesson(true);
    document.getElementById("blitzScreen").classList.add("open");
    renderBlitzQuestion();
  }

  function closeBlitz() {
    document.getElementById("blitzScreen").classList.remove("open");
    window.MenuMusic.setInLesson(false);
    saveState(true);
  }

  function renderBlitzQuestion() {
    const words = getAllWordsFlat();
    const target = words[Math.floor(Math.random() * words.length)];
    const opts = [target];
    while (opts.length < 4) {
      const cand = words[Math.floor(Math.random() * words.length)];
      if (!opts.some(o => o.ru === cand.ru)) opts.push(cand);
    }
    opts.sort(() => Math.random() - 0.5);

    const body = document.getElementById("blitzBody");
    body.innerHTML = `
      <div class="card" style="text-align:center;">
        <div class="muted">Серия: <b>${blitzScore}</b> • Рекорд: <b>${state.blitzBest}</b></div>
        <div class="word-tt" style="font-size:26px;margin:12px 0 4px;">${target.tt}</div>
        ${state.showHints ? `<div class="word-trans">[${target.ph}]</div>` : ""}
        <div><button class="btn btn-secondary btn-small" id="blitzSpeakBtn" style="margin-top:10px;">${ICO.vol} Прослушать</button></div>
      </div>
      <div id="blitzOpts"></div>
      <div id="blitzFb" class="feedback-box"></div>
    `;
    document.getElementById("blitzSpeakBtn").onclick = () => { trackListen(); window.AppBridge.speak(target.tt, target.ph, false); };
    trackListen();
    window.AppBridge.speak(target.tt, target.ph, false);

    const box = document.getElementById("blitzOpts");
    let locked = false;
    opts.forEach(o => {
      const b = document.createElement("button");
      b.className = "opt-btn";
      b.textContent = o.ru;
      b.onclick = () => {
        if (locked) return;
        locked = true;
        recordWordPracticed(target.tt);
        const fb = document.getElementById("blitzFb");
        if (o.ru === target.ru) {
          b.classList.add("correct");
          blitzScore++;
          if (blitzScore > state.blitzBest) state.blitzBest = blitzScore;
          state.xp += 5;
          saveState(false);
          fb.className = "feedback-box ok";
          fb.textContent = "Верно (+5 XP)";
          window.AppBridge.sfxOk();
          window.Mascot.cheer();
        } else {
          b.classList.add("wrong");
          blitzScore = 0;
          if (window.Trainers) window.Trainers.recordMistake(target.tt);
          fb.className = "feedback-box err";
          fb.textContent = `Правильно: ${target.ru}`;
          window.AppBridge.sfxErr();
          window.Mascot.encourage();
        }
        setTimeout(renderBlitzQuestion, 750);
      };
      box.appendChild(b);
    });
  }

  // ---------- SENTENCE BUILDER ----------
  function initSentenceBuilder() {
    const B = window.SENTENCE_BUILDER;
    const sSub = document.getElementById("sbSub");
    const sTime = document.getElementById("sbTime");
    const sObj = document.getElementById("sbObj");
    const sVerb = document.getElementById("sbVerb");

    B.subjects.forEach((x, i) => sSub.add(new Option(`${x.tt} (${x.ru})`, i)));
    B.times.forEach((x, i) => sTime.add(new Option(x.tt ? `${x.tt} (${x.ru})` : x.ru, i)));
    B.objects.forEach((x, i) => sObj.add(new Option(`${x.tt} (${x.ru})`, i)));
    B.verbs.forEach((x, i) => sVerb.add(new Option(x.ru, i)));

    function updatePreview() {
      const sub = B.subjects[sSub.value];
      const time = B.times[sTime.value];
      const obj = B.objects[sObj.value];
      const verb = B.verbs[sVerb.value].forms[sub.ending];

      const partsTt = [sub.tt, time.tt, obj.tt, verb.tt].filter(Boolean);
      const partsPh = [sub.ph, time.ph, obj.ph, verb.ph].filter(Boolean);
      const partsRu = [sub.ru, time.tt ? time.ru : "", B.verbs[sVerb.value].ru, obj.ru].filter(Boolean);

      document.getElementById("sbResultTt").textContent = partsTt.join(" ");
      document.getElementById("sbResultPh").textContent = state.showHints ? ("[" + partsPh.join(" ") + "]") : "";
      document.getElementById("sbResultRu").textContent = partsRu.join(" ");
    }

    [sSub, sTime, sObj, sVerb].forEach(el => el.addEventListener("change", updatePreview));
    updatePreview();

    document.getElementById("sbSpeakBtn").onclick = () => {
      trackListen();
      window.AppBridge.speak(
        document.getElementById("sbResultTt").textContent,
        document.getElementById("sbResultPh").textContent,
        false
      );
    };

    const input = document.getElementById("myThoughtInput");
    document.querySelectorAll(".kbd-key").forEach(k => {
      k.onclick = () => { input.value += k.textContent; input.focus(); };
    });

    document.getElementById("saveThoughtBtn").onclick = () => {
      const txt = input.value.trim();
      if (!txt) return;
      state.myNotes.unshift(txt);
      input.value = "";
      state.xp += 5;
      saveState(false);
      renderNotes();
      window.Mascot.say("Фраза сохранена в блокноте (+5 XP).", "happy");
    };
    renderNotes();
  }

  function renderNotes() {
    const list = document.getElementById("myNotesList");
    if (!state.myNotes.length) {
      list.innerHTML = `<div class="muted">Пока нет сохранённых фраз.</div>`;
      return;
    }
    list.innerHTML = state.myNotes.map(n => `
      <div class="word-row">
        <div class="word-tt" style="font-size:15px;">${n}</div>
        <button class="btn btn-secondary btn-small" onclick="if(window.trackListen) window.trackListen(); window.AppBridge.speak('${n.replace(/'/g, "")}', '${n.replace(/'/g, "")}', false)">${ICO.vol}</button>
      </div>
    `).join("");
  }

  // ---------- ALPHABET & DICTIONARY ----------
  function renderAlphabetAndDict() {
    const grid = document.getElementById("alphaGrid");
    grid.innerHTML = "";
    window.TATAR_ALPHABET.forEach(item => {
      const cell = document.createElement("div");
      cell.className = "alpha-cell" + (item.special ? " special" : "");
      cell.innerHTML = `
        <div class="alpha-letter">${item.l.split(" ")[0]}</div>
        <div class="alpha-hint">${item.ph}</div>
      `;
      cell.onclick = () => {
        document.getElementById("alphaNote").textContent = `${item.l}: ${item.note}`;
        trackListen();
        window.AppBridge.speak(item.l.split(" ")[0], item.ph, false);
      };
      grid.appendChild(cell);
    });

    const dictRoot = document.getElementById("dictList");
    const dictTitle = document.getElementById("dictTitle");
    const search = document.getElementById("dictSearch");
    const catSelect = document.getElementById("dictCatSelect");
    const allBtn = document.getElementById("dictAllBtn");
    const favBtn = document.getElementById("dictFavBtn");
    const allWords = getAllWordsFlat();
    const PAGE_SIZE = 60;
    let onlyFavs = false;
    let selectedCat = "";
    let visibleLimit = PAGE_SIZE;

    if (dictTitle) dictTitle.textContent = `Словарь (${allWords.length} слов)`;

    if (catSelect) {
      const cats = Array.from(new Set(allWords.map(w => w.cat).filter(Boolean)));
      catSelect.innerHTML = `<option value="">Все категории (${allWords.length})</option>`;
      cats.forEach(c => {
        const cnt = allWords.filter(w => w.cat === c).length;
        catSelect.add(new Option(`${c} (${cnt})`, c));
      });
      catSelect.onchange = () => {
        selectedCat = catSelect.value;
        visibleLimit = PAGE_SIZE;
        drawDict(search.value);
      };
    }

    function drawDict(filter = "") {
      const q = (filter || "").trim().toLowerCase();
      const favs = new Set(state.favoriteWords || []);
      dictRoot.innerHTML = "";
      const filtered = allWords.filter(w => {
        if (onlyFavs && !favs.has(w.tt)) return false;
        if (selectedCat && w.cat !== selectedCat) return false;
        if (!q) return true;
        return w.tt.toLowerCase().includes(q) || w.ru.toLowerCase().includes(q);
      });
      if (!filtered.length) {
        dictRoot.innerHTML = `<div class="muted" style="text-align:center;padding:16px;">${onlyFavs ? "В избранном пока пусто. Нажми на звёздочку рядом со словом." : "Ничего не найдено."}</div>`;
        return;
      }
      const slice = filtered.slice(0, visibleLimit);
      const frag = document.createDocumentFragment();
      slice.forEach(w => {
        const isFav = favs.has(w.tt);
        const row = document.createElement("div");
        row.className = "word-row";
        row.innerHTML = `
          <div>
            <div>
              <span class="word-tt">${w.tt}</span>
              ${state.showHints ? `<span class="word-trans">[${w.ph}]</span>` : ""}
            </div>
            <div class="word-ru">${w.ru}</div>
          </div>
          <div class="audio-btns" style="align-items:center;">
            <button class="fav-star-btn ${isFav ? "active" : ""}" title="В избранное">${isFav ? "★" : "☆"}</button>
            <button class="btn btn-secondary btn-small" title="Озвучить">${ICO.vol}</button>
            <button class="btn btn-secondary btn-small" title="Медленно">0.7x</button>
          </div>
        `;
        const btns = row.querySelectorAll("button");
        btns[0].onclick = () => { toggleFavoriteWord(w.tt); drawDict(search.value); };
        btns[1].onclick = () => { trackListen(); window.AppBridge.speak(w.tt, w.ph, false); };
        btns[2].onclick = () => { trackListen(); window.AppBridge.speak(w.tt, w.ph, true); };
        frag.appendChild(row);
      });
      dictRoot.appendChild(frag);

      if (filtered.length > visibleLimit) {
        const moreBtn = document.createElement("button");
        moreBtn.className = "btn btn-secondary";
        moreBtn.style.marginTop = "8px";
        moreBtn.textContent = `Показать ещё (показано ${visibleLimit} из ${filtered.length})`;
        moreBtn.onclick = () => {
          visibleLimit += PAGE_SIZE;
          drawDict(search.value);
        };
        dictRoot.appendChild(moreBtn);
      }
    }
    if (allBtn && favBtn) {
      allBtn.onclick = () => { onlyFavs = false; visibleLimit = PAGE_SIZE; allBtn.classList.add("active"); favBtn.classList.remove("active"); drawDict(search.value); };
      favBtn.onclick = () => { onlyFavs = true; visibleLimit = PAGE_SIZE; favBtn.classList.add("active"); allBtn.classList.remove("active"); drawDict(search.value); };
    }
    search.oninput = () => { visibleLimit = PAGE_SIZE; drawDict(search.value); };
    drawDict();
  }

  // ---------- GRAMMAR CHEATSHEET (СПРАВОЧНИК) ----------
  function openGrammar() {
    document.getElementById("grammarScreen").classList.add("open");
    const body = document.getElementById("grammarBody");
    body.innerHTML = `
      <div class="card">
        <h3>1. Гармония гласных (сингармонизм)</h3>
        <p class="muted">Все татарские слова делятся на твёрдые и мягкие. Окончание подстраивается под последний слог:</p>
        <table class="gram-table">
          <tr><th>Тип</th><th>Гласные</th><th>Мн. число</th><th>Пример</th></tr>
          <tr><td><b>Твёрдые</b></td><td>а, о, у, ы</td><td>-лар / -нар</td><td>китап → китаплар</td></tr>
          <tr><td><b>Мягкие</b></td><td>ә, ө, ү, е, и</td><td>-ләр / -нәр</td><td>өй → өйләр</td></tr>
        </table>
      </div>

      <div class="card">
        <h3>2. Главные падежи (вместо предлогов)</h3>
        <table class="gram-table">
          <tr><th>Вопрос</th><th>Окончание</th><th>Пример</th></tr>
          <tr><td>Где? (в/на)</td><td>-да / -дә / -та / -тә</td><td>өйдә (дома)</td></tr>
          <tr><td>Куда? (в/к)</td><td>-га / -гә / -ка / -кә</td><td>өйгә (домой)</td></tr>
          <tr><td>Откуда? (из)</td><td>-дан / -дән / -тан / -тән</td><td>өйдән (из дома)</td></tr>
          <tr><td>Кого? Что?</td><td>-ны / -не</td><td>китапны (эту книгу)</td></tr>
        </table>
      </div>

      <div class="card">
        <h3>3. Личные окончания глаголов (настоящее время)</h3>
        <table class="gram-table">
          <tr><th>Лицо</th><th>Окончание</th><th>Пример (барырга — идти)</th></tr>
          <tr><td>Мин (я)</td><td>-м</td><td>мин барам</td></tr>
          <tr><td>Син (ты)</td><td>-сың / -сең</td><td>син барасың</td></tr>
          <tr><td>Ул (он/она)</td><td>—</td><td>ул бара</td></tr>
          <tr><td>Без (мы)</td><td>-быз / -без</td><td>без барабыз</td></tr>
        </table>
      </div>

      <div class="card">
        <h3>4. Важные правила порядка слов</h3>
        <p class="muted" style="margin:0;line-height:1.6;">
          • Глагол почти всегда стоит в самом конце предложения.<br/>
          • После чисел слово остаётся в единственном числе: <b>өч алма</b> (три яблока).<br/>
          • Вопрос «ли?» — частица <b>-мы / -ме</b> в конце слова: <b>Бу өйме?</b><br/>
          • Отрицание действия — суффикс <b>-мый / -ми</b>: <b>белмим</b> (не знаю).
        </p>
      </div>
    `;
  }

  function closeGrammar() {
    document.getElementById("grammarScreen").classList.remove("open");
  }

  // ---------- 7-DAY ACTIVITY STRIP ----------
  function renderWeekStrip() {
    const box = document.getElementById("weekStrip");
    if (!box) return;
    const daysRu = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
    const activeSet = new Set(state.studyDays || []);
    box.innerHTML = "";
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000);
      const iso = d.toISOString().slice(0, 10);
      const lbl = daysRu[d.getDay()];
      const active = activeSet.has(iso);
      const el = document.createElement("div");
      el.className = "week-day" + (active ? " active" : "");
      el.innerHTML = `<span>${lbl}</span><span class="week-dot"></span>`;
      box.appendChild(el);
    }
  }

  function updateProgressCountersOnly() {
    ensureDailyReset(state);
    const total = getAllLessonsFlat().length;
    const done = state.completedLessons.length;
    const pct = Math.round((done / total) * 100);

    const elToday = document.getElementById("statWordsToday");
    const elAll = document.getElementById("statWordsAll");
    const elLes = document.getElementById("statLessons");
    const elTime = document.getElementById("statTime");
    const elBar = document.getElementById("progBar");

    if (elToday) elToday.textContent = state.wordsToday.length;
    if (elAll) elAll.textContent = state.wordsAll.length;
    if (elLes) elLes.textContent = `${done} / ${total}`;
    if (elTime) elTime.textContent = formatStudyTime(state.studySecondsTotal);
    if (elBar) elBar.style.width = pct + "%";
    renderWeekStrip();

    const goal = state.dailyWordGoal || 10;
    const goalText = document.getElementById("dailyGoalText");
    const goalBar = document.getElementById("dailyGoalBar");
    if (goalText) goalText.textContent = `${state.wordsToday.length} / ${goal} слов`;
    if (goalBar) goalBar.style.width = Math.min(100, Math.round((state.wordsToday.length / goal) * 100)) + "%";
    document.querySelectorAll(".goal-pill").forEach(p => {
      p.classList.toggle("active", Number(p.dataset.goal) === goal);
    });

    if (window.Trainers) {
      const due = window.Trainers.getDueSrsWords().length;
      const mis = window.Trainers.getMistakeWords().length;
      const srsSub = document.getElementById("srsDueSub");
      const misSub = document.getElementById("mistakesCountSub");
      if (srsSub) srsSub.textContent = due > 0 ? `К повтору: ${due} сл.` : "Всё повторено";
      if (misSub) misSub.textContent = mis > 0 ? `${mis} сложных слов` : "Ошибок нет";
    }
    if (window.Tamagotchi) window.Tamagotchi.renderMiniCard();
  }

  // ---------- PROGRESS & SETTINGS ----------
  function renderProgressTab() {
    updateProgressCountersOnly();

    const blitzBtn = document.getElementById("startBlitzBtn");
    if (blitzBtn) {
      blitzBtn.textContent = state.blitzUnlocked
        ? `Блиц (рекорд: ${state.blitzBest})`
        : `Блиц (сундук A0)`;
    }

    const hatGrid = document.getElementById("hatsShop");
    hatGrid.innerHTML = "";
    HATS.forEach(h => {
      const unlocked = h.source === "free"
        || state.unlockedHats.includes(h.id)
        || (h.source === "xp" && state.xp >= h.cost);
      const isActive = state.activeHat === h.id;
      const lockLabel = h.source === "xp" ? `${h.cost} XP` : h.reqText;

      const el = document.createElement("div");
      el.className = "shop-item" + (isActive ? " active" : "");
      el.innerHTML = `
        <div class="shop-swatch" style="background:linear-gradient(135deg, ${h.main} 60%, ${h.trim} 60%)"></div>
        <div style="font-weight:700;font-size:13px;">${h.name}</div>
        <button class="btn ${isActive ? "btn-secondary" : (unlocked ? "" : "btn-ghost")} btn-small" style="width:100%;">
          ${isActive ? "Надета" : (unlocked ? "Надеть" : lockLabel)}
        </button>
      `;
      el.querySelector("button").onclick = () => {
        if (!unlocked) {
          window.Mascot.say(
            h.source === "xp"
              ? `Нужно ${h.cost} XP для тюбетейки «${h.name}».`
              : `Выдаётся в ${h.reqText} на Дороге наград.`,
            "thinking"
          );
          return;
        }
        state.activeHat = h.id;
        applyAppearance();
        saveState(true);
      };
      hatGrid.appendChild(el);
    });

    const palGrid = document.getElementById("palettesShop");
    palGrid.innerHTML = "";
    PALETTES.forEach(p => {
      const unlocked = p.source === "free"
        || state.unlockedPalettes.includes(p.id)
        || (p.source === "xp" && state.xp >= p.cost);
      const isActive = state.activePalette === p.id;
      const lockLabel = p.source === "xp" ? `${p.cost} XP` : p.reqText;

      const el = document.createElement("div");
      el.className = "shop-item" + (isActive ? " active" : "");
      el.innerHTML = `
        <div class="shop-swatch" style="background:${p.color}"></div>
        <div style="font-weight:700;font-size:13px;">${p.name}</div>
        <button class="btn ${isActive ? "btn-secondary" : (unlocked ? "" : "btn-ghost")} btn-small" style="width:100%;">
          ${isActive ? "Активна" : (unlocked ? "Выбрать" : lockLabel)}
        </button>
      `;
      el.querySelector("button").onclick = () => {
        if (!unlocked) {
          window.Mascot.say(
            p.source === "xp"
              ? `Нужно ${p.cost} XP для темы «${p.name}».`
              : `Выдаётся в ${p.reqText} на Дороге наград.`,
            "thinking"
          );
          return;
        }
        state.activePalette = p.id;
        applyAppearance();
        saveState(true);
      };
      palGrid.appendChild(el);
    });

    const verEl = document.getElementById("appVersionText");
    if (verEl) verEl.textContent = window.AppBridge.getAppVersion();
    const repoEl = document.getElementById("updateRepoInput");
    if (repoEl && !repoEl.value && state.updateRepo) repoEl.value = state.updateRepo;

    document.getElementById("remToggle").checked = state.reminderEnabled;
    document.getElementById("remTime").value = state.reminderTime;
    document.getElementById("freeModeToggle").checked = state.freeMode;
    document.getElementById("darkThemeToggle").checked = state.darkTheme;
    document.getElementById("musicToggleSetting").checked = state.musicEnabled;
    if (window.refreshAudioStatus) window.refreshAudioStatus();
  }

  // ---------- IN-APP UPDATER CALLBACKS ----------
  window.onUpdateCheckResult = function (jsonStr) {
    const box = document.getElementById("updateStatusBox");
    const installBtn = document.getElementById("installUpdateBtn");
    const checkBtn = document.getElementById("checkUpdateBtn");
    if (checkBtn) checkBtn.disabled = false;
    if (!box) return;
    box.classList.add("show");
    try {
      const d = JSON.parse(jsonStr);
      if (!d.ok) {
        box.textContent = d.error || "Не удалось проверить обновления.";
        if (installBtn) installBtn.style.display = "none";
        return;
      }
      if (d.hasUpdate) {
        pendingUpdateApkUrl = d.apkUrl;
        box.innerHTML = `Доступна новая версия <b>${d.latestVersion}</b> (установлена ${d.currentVersion}).`;
        if (installBtn) {
          installBtn.style.display = "inline-flex";
          installBtn.disabled = false;
          installBtn.textContent = `Скачать и установить v${d.latestVersion}`;
        }
      } else {
        box.textContent = `Установлена актуальная версия (${d.currentVersion}).`;
        if (installBtn) installBtn.style.display = "none";
      }
    } catch (_) {
      box.textContent = "Ошибка разбора ответа сервера.";
    }
  };

  window.onUpdateDownloadProgress = function (pct) {
    const box = document.getElementById("updateStatusBox");
    if (box) {
      box.classList.add("show");
      box.textContent = `Скачивание обновления: ${pct}%`;
    }
  };

  window.onUpdateDownloadDone = function (ok, msg) {
    const box = document.getElementById("updateStatusBox");
    const installBtn = document.getElementById("installUpdateBtn");
    if (installBtn) installBtn.disabled = false;
    if (box) {
      box.classList.add("show");
      box.textContent = msg;
    }
  };

  function initSettings() {
    document.getElementById("hintsToggle").onchange = (e) => {
      state.showHints = e.target.checked;
      saveState(false);
      renderWordOfTheDay();
      renderAlphabetAndDict();
      if (activeLesson) renderLessonStep();
    };

    document.getElementById("themeToggleBtn").onclick = () => {
      state.darkTheme = !state.darkTheme;
      applyAppearance();
      saveState(false);
      document.getElementById("darkThemeToggle").checked = state.darkTheme;
    };

    document.getElementById("musicToggleBtn").onclick = () => {
      state.musicEnabled = !state.musicEnabled;
      window.MenuMusic.setEnabled(state.musicEnabled);
      applyAppearance();
      saveState(false);
      document.getElementById("musicToggleSetting").checked = state.musicEnabled;
    };

    document.getElementById("musicToggleSetting").onchange = (e) => {
      state.musicEnabled = e.target.checked;
      window.MenuMusic.setEnabled(state.musicEnabled);
      applyAppearance();
      saveState(false);
    };

    document.getElementById("darkThemeToggle").onchange = (e) => {
      state.darkTheme = e.target.checked;
      applyAppearance();
      saveState(false);
    };

    document.getElementById("remToggle").onchange = (e) => {
      state.reminderEnabled = e.target.checked;
      saveState(false);
      if (state.reminderEnabled) window.AppBridge.requestNotificationPermission();
      syncReminderNative();
    };

    document.getElementById("remTime").onchange = (e) => {
      state.reminderTime = e.target.value;
      saveState(false);
      syncReminderNative();
    };

    document.getElementById("testNotifBtn").onclick = () => {
      const ok = window.AppBridge.testNotification();
      if (!ok) window.Mascot.say("На Android здесь придёт системное уведомление.", "happy");
    };

    document.getElementById("freeModeToggle").onchange = (e) => {
      state.freeMode = e.target.checked;
      saveState(false);
      renderLessons();
    };

    // Trainers & Grammar
    document.getElementById("startBlitzBtn").onclick = startBlitz;
    document.getElementById("closeBlitzBtn").onclick = closeBlitz;
    document.getElementById("startMatchBtn").onclick = startMatchGame;
    document.getElementById("closeMatchBtn").onclick = closeMatchGame;
    document.getElementById("startReviewBtn").onclick = () => startKnowledgeReview(false);
    document.getElementById("closeReviewBtn").onclick = closeReview;
    document.getElementById("startFlashBtn").onclick = startFlashcards;
    document.getElementById("closeFlashBtn").onclick = closeFlashcards;
    document.getElementById("startListenBtn").onclick = startListening;
    document.getElementById("closeListenBtn").onclick = closeListening;
    document.getElementById("openGrammarBtn").onclick = openGrammar;
    document.getElementById("closeGrammarBtn").onclick = closeGrammar;
    document.getElementById("closePetBtn").onclick = () => window.Tamagotchi.closeRoom();
    document.getElementById("closeTrainerBtn").onclick = () => window.Trainers.closeScreen();

    document.getElementById("startSrsBtn").onclick = () => window.Trainers.startSrs();
    document.getElementById("startMistakesBtn").onclick = () => window.Trainers.startMistakes();
    document.getElementById("startSpellingBtn").onclick = () => window.Trainers.startSpelling();
    document.getElementById("startAnagramBtn").onclick = () => window.Trainers.startAnagram();
    document.getElementById("startDialoguesBtn").onclick = () => window.Trainers.startDialogues();
    document.getElementById("startReadingBtn").onclick = () => window.Trainers.startReading();
    document.getElementById("startHarmonyBtn").onclick = () => window.Trainers.startHarmony();

    document.querySelectorAll(".goal-pill").forEach(btn => {
      btn.onclick = () => {
        state.dailyWordGoal = Number(btn.dataset.goal) || 10;
        saveState(false);
      };
    });

    // Custom Words (Личный словарь)
    const cwTt = document.getElementById("cwTt");
    const cwRu = document.getElementById("cwRu");
    const cwPh = document.getElementById("cwPh");
    document.querySelectorAll("#cwKbd .kbd-key").forEach(k => {
      k.onclick = () => { cwTt.value += k.textContent; cwTt.focus(); };
    });
    document.getElementById("addCustomWordBtn").onclick = () => {
      const tt = (cwTt.value || "").trim();
      const ru = (cwRu.value || "").trim();
      const ph = (cwPh.value || "").trim() || tt;
      if (!tt || !ru) {
        window.Mascot.say("Введи татарское слово и его перевод.", "thinking");
        return;
      }
      if (!Array.isArray(state.customWords)) state.customWords = [];
      state.customWords.unshift({ tt, ru, ph });
      window.Trainers.enqueueSrs(tt);
      cwTt.value = ""; cwRu.value = ""; cwPh.value = "";
      saveState(true);
      renderAlphabetAndDict();
      window.AppBridge.sfxOk();
      window.Mascot.say(`Слово «${tt}» добавлено в словарь и SRS.`, "happy");
    };

    // Widgets
    document.getElementById("pinBigWidgetBtn").onclick = () => {
      syncWidgetNow();
      const ok = window.AppBridge.pinWidget(false);
      if (!ok) window.Mascot.say("Зажми пустое место на рабочем столе → Виджеты → «Татар теле».", "thinking", 5000);
    };
    document.getElementById("pinMiniWidgetBtn").onclick = () => {
      syncWidgetNow();
      const ok = window.AppBridge.pinWidget(true);
      if (!ok) window.Mascot.say("Зажми пустое место на рабочем столе → Виджеты → «Татар теле».", "thinking", 5000);
    };

    // In-App Updater
    document.getElementById("checkUpdateBtn").onclick = () => {
      const repo = (document.getElementById("updateRepoInput").value || "").trim();
      state.updateRepo = repo;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const box = document.getElementById("updateStatusBox");
      box.classList.add("show");
      box.textContent = "Проверка обновлений...";
      document.getElementById("checkUpdateBtn").disabled = true;
      const started = window.AppBridge.checkForUpdate(repo);
      if (!started) {
        document.getElementById("checkUpdateBtn").disabled = false;
        box.textContent = "Обновление из приложения работает только на Android.";
      }
    };

    document.getElementById("installUpdateBtn").onclick = () => {
      if (!pendingUpdateApkUrl) return;
      document.getElementById("installUpdateBtn").disabled = true;
      window.AppBridge.downloadAndInstallUpdate(pendingUpdateApkUrl);
    };

    // Progress Backup (Export / Import)
    const area = document.getElementById("backupCodeArea");
    const applyBtn = document.getElementById("applyBackupBtn");

    document.getElementById("exportBackupBtn").onclick = () => {
      const code = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
      area.style.display = "block";
      applyBtn.style.display = "none";
      area.value = code;
      area.select();
      try { navigator.clipboard.writeText(code); } catch (_) {}
      window.Mascot.say("Код прогресса скопирован. Сохрани его в заметках.", "happy", 3600);
    };

    document.getElementById("importBackupBtn").onclick = () => {
      area.style.display = "block";
      applyBtn.style.display = "inline-flex";
      area.value = "";
      area.placeholder = "Вставь сюда сохранённый код резервной копии...";
      area.focus();
    };

    applyBtn.onclick = () => {
      try {
        const raw = decodeURIComponent(escape(atob(area.value.trim())));
        const parsed = JSON.parse(raw);
        if (!parsed || typeof parsed !== "object") throw new Error("bad");
        state = ensureDailyReset(Object.assign({}, defaultState, parsed));
        window.Trainers.init({ state, saveState, trackListen, recordWordPracticed, getAllWordsFlat, getAllLessonsFlat });
        window.Tamagotchi.init({ state, saveState, trackListen, recordWordPracticed, getAllWordsFlat, getAllLessonsFlat });
        applyAppearance();
        saveState(true);
        renderLessons();
        renderAlphabetAndDict();
        area.style.display = "none";
        applyBtn.style.display = "none";
        window.Mascot.proud("Прогресс успешно восстановлен.");
      } catch (_) {
        window.Mascot.say("Неверный код резервной копии.", "encourage");
      }
    };

    if (state.onboardingDone) syncReminderNative();
  }

  // ---------- WORD OF THE DAY ----------
  function renderWordOfTheDay() {
    const box = document.getElementById("wotdCard");
    if (!box) return;
    const words = getAllWordsFlat();
    const today = todayStr();
    let hash = 0;
    for (let i = 0; i < today.length; i++) hash = (hash * 31 + today.charCodeAt(i)) >>> 0;
    const w = words[hash % words.length];
    const claimed = state.wotdClaimedDate === today;

    box.innerHTML = `
      <div style="flex:1;min-width:0;">
        <span class="road-badge" style="margin-bottom:4px;">Слово дня</span>
        <div>
          <span class="word-tt">${w.tt}</span>
          ${state.showHints ? `<span class="word-trans">[${w.ph}]</span>` : ""}
        </div>
        <div class="word-ru">${w.ru}</div>
      </div>
      <div style="display:flex;gap:6px;align-items:center;">
        <button class="btn btn-secondary btn-small" id="wotdSpeakBtn" title="Озвучить">${ICO.vol}</button>
        <button class="btn ${claimed ? "btn-secondary" : "btn-gold"} btn-small" id="wotdClaimBtn">
          ${claimed ? ICO.check : "+5 XP"}
        </button>
      </div>
    `;
    document.getElementById("wotdSpeakBtn").onclick = () => {
      trackListen();
      window.AppBridge.speak(w.tt, w.ph, false);
    };
    document.getElementById("wotdClaimBtn").onclick = () => {
      if (state.wotdClaimedDate === today) return;
      state.wotdClaimedDate = today;
      recordWordPracticed(w.tt);
      state.xp += 5;
      saveState(false);
      renderWordOfTheDay();
      window.AppBridge.sfxOk();
      window.Mascot.cheer();
    };
  }

  // ---------- DAILY QUESTS ----------
  function renderDailyQuests() {
    const box = document.getElementById("dailyQuestsList");
    if (!box) return;
    ensureDailyReset(state);
    const quests = [
      { id: "q_listen", title: "Послушай 5 татарских слов", cur: Math.min(5, state.dailyListens || 0), req: 5, xp: 15 },
      { id: "q_lesson", title: "Пройди 1 урок", cur: Math.min(1, state.dailyLessons || 0), req: 1, xp: 20 },
      { id: "q_game",   title: "Сыграй в мини-игру", cur: Math.min(1, state.dailyGames || 0), req: 1, xp: 15 }
    ];

    box.innerHTML = "";
    quests.forEach(q => {
      const done = q.cur >= q.req;
      const claimed = (state.dailyClaimed || []).includes(q.id);
      const row = document.createElement("div");
      row.className = "quest-row";
      row.innerHTML = `
        <div>
          <div style="font-weight:700;font-size:13.5px;">${q.title}</div>
          <div class="muted" style="font-size:12px;">${q.cur} / ${q.req}</div>
        </div>
        <div>
          ${claimed
            ? `<span style="font-size:12px;font-weight:800;color:var(--primary);">Получено</span>`
            : done
              ? `<button class="btn btn-gold btn-small">Забрать +${q.xp}</button>`
              : `<span class="muted" style="font-weight:700;">+${q.xp} XP</span>`
          }
        </div>
      `;
      if (done && !claimed) {
        row.querySelector("button").onclick = () => {
          state.dailyClaimed.push(q.id);
          state.xp += q.xp;
          saveState(false);
          renderDailyQuests();
          window.AppBridge.sfxWin();
          window.Mascot.proud(`Задание выполнено (+${q.xp} XP).`);
        };
      }
      box.appendChild(row);
    });
  }

  // ---------- MINI-GAME: MATCH PAIRS ----------
  function startMatchGame() {
    window.MenuMusic.setInLesson(true);
    document.getElementById("matchScreen").classList.add("open");
    renderMatchRound();
  }

  function closeMatchGame() {
    document.getElementById("matchScreen").classList.remove("open");
    window.MenuMusic.setInLesson(false);
    saveState(true);
  }

  function renderMatchRound() {
    const words = getAllWordsFlat();
    const chosen = [];
    while (chosen.length < 5) {
      const w = words[Math.floor(Math.random() * words.length)];
      if (!chosen.some(c => c.tt === w.tt || c.ru === w.ru)) chosen.push(w);
    }

    const tiles = [];
    chosen.forEach((w, idx) => {
      tiles.push({ pairId: idx, side: "tt", text: w.tt, ph: w.ph });
      tiles.push({ pairId: idx, side: "ru", text: w.ru, ph: w.ph });
    });
    tiles.sort(() => Math.random() - 0.5);

    const body = document.getElementById("matchBody");
    body.innerHTML = `
      <div class="card" style="text-align:center;">
        <h3>Соедини 5 пар слов</h3>
        <p class="muted" style="margin:0;">Нажимай на татарское слово и его перевод.</p>
      </div>
      <div class="match-grid" id="matchGrid"></div>
    `;

    const grid = document.getElementById("matchGrid");
    let firstSel = null;
    let matchedCount = 0;

    tiles.forEach(t => {
      const btn = document.createElement("button");
      btn.className = "match-tile";
      btn.textContent = t.text;
      btn.onclick = () => {
        if (btn.classList.contains("matched") || (firstSel && firstSel.btn === btn)) return;
        if (t.side === "tt") {
          trackListen();
          window.AppBridge.speak(t.text, t.ph, false);
        }
        if (!firstSel) {
          firstSel = { t, btn };
          btn.classList.add("selected");
        } else {
          const prev = firstSel;
          firstSel = null;
          if (prev.t.pairId === t.pairId && prev.t.side !== t.side) {
            prev.btn.classList.remove("selected");
            prev.btn.classList.add("matched");
            btn.classList.add("matched");
            recordWordPracticed(prev.t.side === "tt" ? prev.t.text : t.text);
            matchedCount++;
            window.AppBridge.sfxOk();
            if (matchedCount === chosen.length) {
              ensureDailyReset(state);
              state.dailyGames = (state.dailyGames || 0) + 1;
              state.xp += 20;
              saveState(false);
              window.AppBridge.sfxWin();
              window.Mascot.proud("Раунд пройден (+20 XP).");
              setTimeout(() => {
                body.innerHTML = `
                  <div class="card" style="text-align:center;padding:26px 16px;">
                    <h2>Все пары найдены</h2>
                    <p class="muted">+20 XP добавлено к прогрессу.</p>
                    <button class="btn" id="matchAgainBtn" style="margin-top:12px;">Сыграть ещё раунд</button>
                    <button class="btn btn-secondary" id="matchExitBtn" style="margin-top:8px;">Выйти</button>
                  </div>
                `;
                document.getElementById("matchAgainBtn").onclick = renderMatchRound;
                document.getElementById("matchExitBtn").onclick = closeMatchGame;
              }, 280);
            }
          } else {
            prev.btn.classList.remove("selected");
            prev.btn.classList.add("wrong");
            btn.classList.add("wrong");
            window.AppBridge.sfxErr();
            setTimeout(() => {
              prev.btn.classList.remove("wrong");
              btn.classList.remove("wrong");
            }, 380);
          }
        }
      };
      grid.appendChild(btn);
    });
  }

  // ---------- FAVORITE WORDS ----------
  function toggleFavoriteWord(tt) {
    if (!Array.isArray(state.favoriteWords)) state.favoriteWords = [];
    const idx = state.favoriteWords.indexOf(tt);
    if (idx === -1) {
      state.favoriteWords.push(tt);
      window.Mascot.say(`Слово «${tt}» добавлено в избранное.`, "happy", 2000);
    } else {
      state.favoriteWords.splice(idx, 1);
    }
    saveState(false);
  }

  // ---------- FLASHCARDS (ANTI-FARM PROTECTION!) ----------
  let flashDeck = [];
  let flashIdx = 0;
  let flashFlipped = false;
  let flashSessionXp = 0;

  function startFlashcards() {
    ensureDailyReset(state);
    const doneIds = new Set(state.completedLessons);
    let words = [];
    const allWords = getAllWordsFlat();
    if (state.favoriteWords && state.favoriteWords.length >= 3) {
      words = allWords.filter(w => state.favoriteWords.includes(w.tt));
    } else if (doneIds.size > 0) {
      getAllLessonsFlat().filter(l => doneIds.has(l.id)).forEach(l => l.words.forEach(w => words.push(w)));
    }
    if (words.length < 3) words = allWords.slice(0, 20);

    flashDeck = words.slice().sort(() => Math.random() - 0.5).slice(0, 10);
    flashIdx = 0;
    flashFlipped = false;
    flashSessionXp = 0;
    window.MenuMusic.setInLesson(true);
    document.getElementById("flashScreen").classList.add("open");
    renderFlashcard();
  }

  function closeFlashcards() {
    document.getElementById("flashScreen").classList.remove("open");
    window.MenuMusic.setInLesson(false);
    saveState(true);
  }

  function renderFlashcard() {
    ensureDailyReset(state);
    const body = document.getElementById("flashBody");
    if (flashIdx >= flashDeck.length) {
      saveState(true);
      window.AppBridge.sfxWin();
      window.Mascot.proud(flashSessionXp > 0 ? `Колода пройдена (+${flashSessionXp} XP).` : "Колода пройдена.");
      body.innerHTML = `
        <div class="card" style="text-align:center;padding:28px 16px;">
          <h2>Колода пройдена</h2>
          <p class="muted">
            ${flashSessionXp > 0
              ? `Заработано: <b>+${flashSessionXp} XP</b> (сегодня ${state.flashXpToday} / ${FLASH_DAILY_XP_CAP} XP).`
              : `Дневной лимит XP за карточки (${FLASH_DAILY_XP_CAP} XP) уже получен — отличная тренировка памяти.`}
          </p>
          <button class="btn" id="flashAgainBtn" style="margin-top:12px;">Новая колода</button>
          <button class="btn btn-secondary" id="flashDoneBtn" style="margin-top:8px;">Выйти</button>
        </div>
      `;
      document.getElementById("flashAgainBtn").onclick = startFlashcards;
      document.getElementById("flashDoneBtn").onclick = closeFlashcards;
      return;
    }

    const w = flashDeck[flashIdx];
    const capReached = state.flashXpToday >= FLASH_DAILY_XP_CAP;
    body.innerHTML = `
      <div class="muted" style="text-align:center;font-weight:700;">
        Карточка ${flashIdx + 1} из ${flashDeck.length} • XP сегодня: ${state.flashXpToday}/${FLASH_DAILY_XP_CAP}
      </div>
      <div class="flashcard-wrap">
        <div class="flashcard ${flashFlipped ? "flipped" : ""}" id="flashCardEl">
          ${!flashFlipped ? `
            <div class="word-tt" style="font-size:28px;">${w.tt}</div>
            ${state.showHints ? `<div class="word-trans" style="margin-top:8px;font-size:13px;">[${w.ph}]</div>` : ""}
            <div class="muted" style="margin-top:14px;">Нажми на карточку, чтобы проверить перевод</div>
          ` : `
            <div class="muted" style="font-size:13px;">${w.tt}</div>
            <div style="font-size:24px;font-weight:800;margin-top:6px;color:var(--on-primary-container);">${w.ru}</div>
          `}
        </div>
      </div>
      <div style="display:flex;justify-content:center;gap:10px;margin-bottom:14px;">
        <button class="btn btn-secondary btn-small" id="flashSpeakBtn">${ICO.vol} Озвучить</button>
        <button class="btn btn-secondary btn-small" id="flashSlowBtn">0.7x</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button class="btn btn-secondary" id="flashRepeatBtn">Повторить позже</button>
        <button class="btn ${!flashFlipped ? "disabled" : ""}" id="flashKnowBtn" ${!flashFlipped ? "disabled" : ""}>
          ${!flashFlipped ? "Сначала переверни" : (capReached ? "Знаю" : `Знаю (+${FLASH_XP_PER_WORD} XP)`)}
        </button>
      </div>
    `;

    document.getElementById("flashCardEl").onclick = () => {
      flashFlipped = !flashFlipped;
      renderFlashcard();
    };
    document.getElementById("flashSpeakBtn").onclick = () => { trackListen(); window.AppBridge.speak(w.tt, w.ph, false); };
    document.getElementById("flashSlowBtn").onclick = () => { trackListen(); window.AppBridge.speak(w.tt, w.ph, true); };
    document.getElementById("flashRepeatBtn").onclick = () => {
      if (flashDeck.length < 25) flashDeck.push(w);
      flashIdx++;
      flashFlipped = false;
      renderFlashcard();
    };
    document.getElementById("flashKnowBtn").onclick = () => {
      if (!flashFlipped) return;
      recordWordPracticed(w.tt);
      const norm = w.tt.trim().toLowerCase();
      if (state.flashXpToday < FLASH_DAILY_XP_CAP && !state.flashRewardedToday.includes(norm)) {
        const gain = Math.min(FLASH_XP_PER_WORD, FLASH_DAILY_XP_CAP - state.flashXpToday);
        state.flashRewardedToday.push(norm);
        state.flashXpToday += gain;
        state.xp += gain;
        flashSessionXp += gain;
      }
      saveState(false);
      window.AppBridge.sfxOk();
      flashIdx++;
      flashFlipped = false;
      renderFlashcard();
    };
  }

  // ---------- LISTENING TRAINER ----------
  let listenScore = 0;

  function startListening() {
    listenScore = 0;
    ensureDailyReset(state);
    state.dailyGames = (state.dailyGames || 0) + 1;
    window.MenuMusic.setInLesson(true);
    document.getElementById("listenScreen").classList.add("open");
    renderListenQuestion();
  }

  function closeListening() {
    document.getElementById("listenScreen").classList.remove("open");
    window.MenuMusic.setInLesson(false);
    saveState(true);
  }

  function renderListenQuestion() {
    const words = getAllWordsFlat();
    const target = words[Math.floor(Math.random() * words.length)];
    const opts = [target];
    while (opts.length < 4) {
      const c = words[Math.floor(Math.random() * words.length)];
      if (!opts.some(o => o.ru === c.ru)) opts.push(c);
    }
    opts.sort(() => Math.random() - 0.5);

    const body = document.getElementById("listenBody");
    body.innerHTML = `
      <div class="card" style="text-align:center;">
        <div class="muted">Угадано подряд: <b>${listenScore}</b></div>
        <h3 style="margin-top:6px;">Что прозвучало?</h3>
        <button class="listen-big-btn" id="listenPlayBtn" aria-label="Послушать">
          <svg style="width:36px;height:36px;stroke:#FFFFFF;fill:none;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round;" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>
        </button>
        <div><button class="btn btn-secondary btn-small" id="listenSlowBtn">Послушать медленнее (0.7x)</button></div>
      </div>
      <div id="listenOpts"></div>
      <div id="listenFb" class="feedback-box"></div>
    `;

    document.getElementById("listenPlayBtn").onclick = () => { trackListen(); window.AppBridge.speak(target.tt, target.ph, false); };
    document.getElementById("listenSlowBtn").onclick = () => { trackListen(); window.AppBridge.speak(target.tt, target.ph, true); };
    trackListen();
    window.AppBridge.speak(target.tt, target.ph, false);

    const box = document.getElementById("listenOpts");
    let locked = false;
    opts.forEach(o => {
      const b = document.createElement("button");
      b.className = "opt-btn";
      b.textContent = o.ru;
      b.onclick = () => {
        if (locked) return;
        locked = true;
        recordWordPracticed(target.tt);
        const fb = document.getElementById("listenFb");
        if (o.ru === target.ru) {
          b.classList.add("correct");
          listenScore++;
          state.xp += 10;
          saveState(false);
          fb.className = "feedback-box ok";
          fb.textContent = `Верно: «${target.tt}» (+10 XP)`;
          window.AppBridge.sfxOk();
          window.Mascot.cheer();
        } else {
          b.classList.add("wrong");
          listenScore = 0;
          if (window.Trainers) window.Trainers.recordMistake(target.tt);
          fb.className = "feedback-box err";
          fb.textContent = `Это было «${target.tt}» — ${target.ru}`;
          window.AppBridge.sfxErr();
          window.Mascot.encourage();
        }
        setTimeout(renderListenQuestion, 900);
      };
      box.appendChild(b);
    });
  }

  // ---------- NAVIGATION ----------
  function initNav() {
    document.querySelectorAll(".nav-item").forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll(".nav-item").forEach(b => b.classList.remove("active"));
        document.querySelectorAll(".tab-section").forEach(s => s.classList.remove("active"));
        btn.classList.add("active");
        const tabId = btn.dataset.tab;
        document.getElementById(tabId).classList.add("active");
        if (tabId === "tabRoad") renderRoadTab();
        if (tabId === "tabProgress") renderProgressTab();
      };
    });
    document.getElementById("closeLessonBtn").onclick = closeLesson;
  }

  // ---------- BOOT ----------
  document.addEventListener("DOMContentLoaded", () => {
    const sharedCtx = {
      state,
      saveState,
      trackListen,
      recordWordPracticed,
      getAllWordsFlat,
      getAllLessonsFlat
    };
    window.Mascot.init();
    window.Trainers.init(sharedCtx);
    window.Tamagotchi.init(sharedCtx);
    applyAppearance();
    window.MenuMusic.init(state.musicEnabled);
    renderHeader();
    renderWordOfTheDay();
    renderRoadTab();
    renderLessons();
    renderDailyQuests();
    initSentenceBuilder();
    renderAlphabetAndDict();
    renderProgressTab();
    initSettings();
    initNav();
    initOnboarding();
    checkReturningUser();
    syncWidgetNow();
    startStudyTimer();
  });
})();
