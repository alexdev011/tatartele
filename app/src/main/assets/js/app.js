(function () {
  const STORAGE_KEY = "tatartele_state_v8";

  // Дорога наград (сундуки за пройденные уроки) — ТОЛЬКО эксклюзивные награды, которых нет в магазине XP!
  const ROAD_MILESTONES = [
    { id: "r_1",  req: 1,  badge: "Старт",      title: "Стартовый сундук 🎁",       desc: "+40 XP за первый пройденный урок!",           xp: 40 },
    { id: "r_12", req: 12, badge: "Уровень A0", title: "Сундук уровня A0 🏆",       desc: "Тюбетейка «Золотая Казань» + Блиц-режим!",    xp: 80,  unlockHat: "gold",   unlockBlitz: true },
    { id: "r_25", req: 25, badge: "Уровень A1", title: "Сундук уровня A1 🏆",       desc: "Тема «Золотая осень» + 120 XP",               xp: 120, unlockPalette: "gold" },
    { id: "r_38", req: 38, badge: "Уровень A2", title: "Сундук уровня A2 🏆",       desc: "Тюбетейка «Бархатная бордо» + 150 XP",        xp: 150, unlockHat: "ruby" },
    { id: "r_51", req: 51, badge: "Уровень B1", title: "Сундук уровня B1 🏆",       desc: "Тема «Синяя Волга» + 200 XP",                 xp: 200, unlockPalette: "kazan" },
    { id: "r_63", req: 63, badge: "Уровень B2", title: "Сундук уровня B2 🏆",       desc: "Тюбетейка «Ночная королевская» + 250 XP",     xp: 250, unlockHat: "royal" },
    { id: "r_75", req: 75, badge: "Уровень C1", title: "Главный сундук Мастера 👑", desc: "Тема «Фиолетовый закат» + 500 XP!",           xp: 500, unlockPalette: "sunset" }
  ];

  // Тюбетейки: source = 'free' | 'xp' (только за опыт) | 'road' (только из сундука на Дороге!)
  const HATS = [
    { id: "emerald", name: "Изумрудная",         source: "free", reqText: "Базовая",          main: "#0F766E", trim: "#F59E0B" },
    { id: "sky",     name: "Небесно-синяя",      source: "xp",   cost: 150,                   main: "#1D4ED8", trim: "#93C5FD" },
    { id: "mint",    name: "Степной ветер",      source: "xp",   cost: 350,                   main: "#0D9488", trim: "#FDE047" },
    { id: "gold",    name: "Золотая Казань",     source: "road", reqText: "Сундук A0 (12 ур)",main: "#B45309", trim: "#FDE047" },
    { id: "ruby",    name: "Бархатная бордо",    source: "road", reqText: "Сундук A2 (38 ур)",main: "#9F1239", trim: "#FBBF24" },
    { id: "royal",   name: "Ночная королевская", source: "road", reqText: "Сундук B2 (63 ур)",main: "#1E293B", trim: "#F59E0B" }
  ];

  // Цветовые темы (все работают и в светлом, и в тёмном режиме!)
  const PALETTES = [
    { id: "default",    name: "Изумрудная",      source: "free", reqText: "Базовая",          color: "#0F766E" },
    { id: "forest",     name: "Лесной мох",      source: "xp",   cost: 180,                   color: "#15803D" },
    { id: "terracotta", name: "Терракота",       source: "xp",   cost: 380,                   color: "#C2410C" },
    { id: "gold",       name: "Золотая осень",   source: "road", reqText: "Сундук A1 (25 ур)",color: "#B45309" },
    { id: "kazan",      name: "Синяя Волга",     source: "road", reqText: "Сундук B1 (51 ур)",color: "#1D4ED8" },
    { id: "sunset",     name: "Фиолетовый закат",source: "road", reqText: "Сундук C1 (75 ур)",color: "#7C3AED" }
  ];

  const defaultState = {
    xp: 0,
    streak: 1,
    lastStudyDate: null,
    studySecondsTotal: 0,
    completedLessons: [],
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
    wotdClaimedDate: null,
    lastOpenTs: 0,
    userName: "",
    favoriteWords: [],
    myNotes: []
  };

  let state = loadState();
  let activeLesson = null;
  let lessonSteps = [];
  let currentStepIdx = 0;

  function ensureDailyReset(s) {
    const today = new Date().toISOString().slice(0, 10);
    if (s.dailyDate !== today) {
      s.dailyDate = today;
      s.dailyLessons = 0;
      s.dailyListens = 0;
      s.dailyGames = 0;
      s.dailyClaimed = [];
    }
    return s;
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("tatartele_state_v7");
      return ensureDailyReset(raw ? Object.assign({}, defaultState, JSON.parse(raw)) : Object.assign({}, defaultState));
    } catch (_) {
      return Object.assign({}, defaultState);
    }
  }

  function formatStudyTime(totalSeconds) {
    const mins = Math.floor((totalSeconds || 0) / 60);
    if (mins < 60) return `${mins} мин`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m === 0 ? `${h} ч` : `${h} ч ${m} мин`;
  }

  function syncWidget() {
    const flat = getAllLessonsFlat();
    const total = flat.length;
    const done = state.completedLessons.length;
    const nextIdx = flat.findIndex(l => !state.completedLessons.includes(l.id));
    const currentLessonNum = nextIdx === -1 ? total : (nextIdx + 1);
    const currentLessonTitle = nextIdx === -1 ? "Все 75 уроков пройдены!" : flat[nextIdx].title;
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

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderHeader();
    renderRoadTab();
    renderProgressTab();
    syncWidget();
  }

  function applyAppearance() {
    document.documentElement.setAttribute("data-theme", state.darkTheme ? "dark" : "light");
    document.documentElement.setAttribute("data-palette", state.activePalette || "default");
    const themeBtn = document.getElementById("themeToggleBtn");
    if (themeBtn) themeBtn.textContent = state.darkTheme ? "☀️" : "🌙";
    const musicBtn = document.getElementById("musicToggleBtn");
    if (musicBtn) musicBtn.textContent = state.musicEnabled ? "🎵" : "🔇";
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
    const today = new Date().toISOString().slice(0, 10);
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
    window.TATAR_COURSE.forEach(g => g.lessons.forEach(l => l.words.forEach(w => words.push(w))));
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

  // Трекер реального времени занятий (тикает каждые 15 секунд, пока приложение открыто)
  function startStudyTimer() {
    setInterval(() => {
      if (document.hidden) return;
      state.studySecondsTotal = (state.studySecondsTotal || 0) + 15;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      if (state.studySecondsTotal % 60 === 0) {
        renderProgressTab();
        syncWidget();
      }
    }, 15000);
  }

  // ---------- TIME-OF-DAY GREETING SPLASH ----------
  function showTimeGreetingSplash() {
    const splash = document.getElementById("greetingSplash");
    if (!splash) return;
    const h = new Date().getHours();
    const namePart = state.userName ? `, ${state.userName}` : "";

    let cls = "day", tt = "Хәерле көн!", ru = `Доброго дня${namePart}!`, sub = "Отличное время, чтобы выучить пару новых татарских слов.";
    if (h >= 5 && h < 12) {
      cls = "morning"; tt = "Хәерле иртә!"; ru = `Доброго утра${namePart}!`; sub = "Начни день с 5 минут татарского и сохрани огонёк 🔥";
    } else if (h >= 18 && h < 23) {
      cls = "evening"; tt = "Хәерле кич!"; ru = `Доброго вечера${namePart}!`; sub = "Спокойный вечерний урок поможет закрепить знания.";
    } else if (h >= 23 || h < 5) {
      cls = "night"; tt = "Тыныч төн!"; ru = `Доброй ночи${namePart}!`; sub = "Тихая минутка с татарским перед сном.";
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
      setTimeout(() => splash.classList.remove("open", "fade-out"), 350);
    }

    document.getElementById("greetCloseBtn").onclick = dismiss;
    splash.onclick = dismiss;
    setTimeout(dismiss, 2600);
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
      saveState();
      window.AppBridge.requestNotificationPermission();
      syncReminderNative();
      overlay.classList.remove("open");
      const n = state.userName ? `, ${state.userName}` : "";
      window.Mascot.say(`Договорились${n}! Буду напоминать каждый день в ${state.reminderTime}. Поехали!`, "happy", 4800);
    };

    document.getElementById("onbSkipBtn").onclick = () => {
      state.reminderEnabled = false;
      state.onboardingDone = true;
      saveState();
      syncReminderNative();
      overlay.classList.remove("open");
      window.Mascot.say("Хорошо! Напоминания всегда можно включить во вкладке «Прогресс».", "neutral", 4200);
    };
  }

  // ---------- HEADER ----------
  function renderHeader() {
    const total = getAllLessonsFlat().length;
    const done = state.completedLessons.length;
    const pct = Math.round((done / total) * 100);
    document.getElementById("xpVal").textContent = state.xp;
    document.getElementById("streakVal").textContent = state.streak;
    document.getElementById("levelSub").textContent = `Уровень ${computeCEFR()} (${pct}%)`;
    document.getElementById("homeProgressBar").style.width = pct + "%";
    document.getElementById("homeProgressPct").textContent = pct + "%";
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
      : "Все сундуки на Дороге наград открыты! Ты настоящий Мастер! 👑";

    const box = document.getElementById("roadNodes");
    box.innerHTML = "";

    ROAD_MILESTONES.forEach(m => {
      const reached = done >= m.req;
      const claimed = state.claimedRewards.includes(m.id);
      const claimable = reached && !claimed;

      const node = document.createElement("div");
      node.className = "road-node" + (reached ? " reached" : "") + (claimable ? " claimable" : "");
      node.innerHTML = `
        <div class="road-dot">${claimed ? "✓" : (claimable ? "🎁" : m.req)}</div>
        <div style="flex:1;min-width:0;">
          <span class="road-badge">${m.badge} • ${m.req} ур.</span>
          <div style="font-weight:800;font-size:14.5px;">${m.title}</div>
          <div class="muted" style="font-size:12px;margin-top:2px;">${m.desc}</div>
        </div>
        <div style="flex-shrink:0;">
          ${claimable
            ? `<button class="btn btn-gold btn-small">Забрать 🎁</button>`
            : claimed
              ? `<span style="font-size:12px;font-weight:800;color:var(--primary);">Получено ✓</span>`
              : `<span style="font-size:12px;font-weight:700;color:var(--text-muted);">🔒 ${done}/${m.req}</span>`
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
    saveState();
    window.AppBridge.sfxWin();
    window.Mascot.proud(`Подарок открыт: ${m.title}!`);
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
          <div class="lesson-icon">${isDone ? "✓" : idx + 1}</div>
          <div class="lesson-info">
            <div class="lesson-title">${lesson.title}</div>
            <div class="lesson-desc">${lesson.desc}</div>
          </div>
          <div class="play-circle">${unlocked ? "▶" : "🔒"}</div>
        `;
        el.addEventListener("click", () => {
          if (!unlocked) {
            window.Mascot.say("Сначала пройди предыдущий урок (или включи «Свободный доступ» в Прогрессе).", "thinking");
            return;
          }
          startLesson(lesson);
        });
        root.appendChild(el);
      });
    });
  }


  // ---------- TATAR WORD-FORMATION EXAMPLES GENERATOR ----------
  function isSoftTatarWord(word) {
    const lower = (word || "").toLowerCase();
    const vowels = lower.match(/[аәоөуүыиеэяюё]/g);
    if (!vowels || !vowels.length) return false;
    const lastV = vowels[vowels.length - 1];
    return "әөүиеэ".includes(lastV);
  }

  // Показываем примеры составления слов ТОЛЬКО когда пользователь дошёл до гармонии гласных (a1_2 и выше)!
  function shouldShowWordBuild(lesson) {
    if (!lesson || !lesson.id) return false;
    // На уровне A0 и в a1_1 (знакомство) не грузим окончаниями раньше времени!
    if (lesson.id.startsWith("a0_") || lesson.id === "a1_1") return false;
    return true;
  }

  function buildWordExamplesForLesson(lesson) {
    if (!shouldShowWordBuild(lesson)) return [];
    const out = [];
    const candidates = (lesson.words || []).filter(w =>
      w.tt && !w.tt.includes(" ") && !w.tt.includes("!") && !w.tt.includes("?") && w.tt.length >= 2
    );

    const allowLocative = !lesson.id.startsWith("a1_"); // Местный падеж -да/-дә только с уровня A2+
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
          ru: `${w.ru} → (много / мн. ч.)`,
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

  // ---------- KNOWLEDGE CHECK ON RETURN (ПРОВЕРКА ПРОЙДЕННОГО) ----------
  let reviewQuestions = [];
  let reviewIdx = 0;
  let reviewCorrect = 0;

  function startKnowledgeReview(isAutoReturn = false) {
    const doneIds = new Set(state.completedLessons);
    const allLessons = getAllLessonsFlat().filter(l => doneIds.has(l.id));
    if (allLessons.length === 0) {
      if (!isAutoReturn) {
        window.Mascot.say("Сначала пройди хотя бы 1 урок — и я проверю твои знания!", "thinking");
      }
      return;
    }

    const poolWords = [];
    allLessons.forEach(l => (l.words || []).forEach(w => poolWords.push(w)));
    if (poolWords.length < 2) return;

    // Собираем 3 вопроса из пройденных уроков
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
      reviewQuestions.push({
        tt: target.tt,
        ph: target.ph,
        ru: target.ru,
        opts
      });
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
    saveState();
  }

  function renderReviewStep(isAutoReturn) {
    const body = document.getElementById("reviewBody");
    if (reviewIdx >= reviewQuestions.length) {
      state.xp += 15;
      updateStreak();
      saveState();
      window.AppBridge.sfxWin();
      window.Mascot.proud(`Отличное повторение! Верно: ${reviewCorrect}/${reviewQuestions.length}. Огонёк 🔥 сохранён!`);
      body.innerHTML = `
        <div class="card" style="text-align:center;padding:28px 16px;">
          <div style="font-size:46px;">🔥</div>
          <h2>Знания проверены!</h2>
          <p class="muted">Правильных ответов: <b>${reviewCorrect} из ${reviewQuestions.length}</b>.<br/>Твой огонёк (${state.streak} дн.) в безопасности!</p>
          <div style="font-weight:800;color:var(--primary);font-size:18px;margin:12px 0;">+15 XP</div>
          <button class="btn" id="reviewDoneBtn">Перейти к урокам</button>
        </div>
      `;
      document.getElementById("reviewDoneBtn").onclick = closeReview;
      return;
    }

    const q = reviewQuestions[reviewIdx];
    body.innerHTML = `
      ${isAutoReturn && reviewIdx === 0 ? `
        <div class="card" style="background:var(--gold-container);border-color:var(--gold-light);margin-bottom:12px;">
          <div style="font-weight:800;color:var(--gold);">🔥 С возвращением! Проверим пройденное</div>
          <div class="muted" style="margin-top:2px;">Короткая разминка из 3 слов по твоим пройденным урокам, чтобы не забыть и сохранить огонёк.</div>
        </div>
      ` : ""}
      <span class="step-tag">Повторение • Вопрос ${reviewIdx + 1} из ${reviewQuestions.length}</span>
      <div class="card" style="text-align:center;">
        <div class="word-tt" style="font-size:24px;">${q.tt}</div>
        ${state.showHints ? `<div class="word-trans" style="margin-top:4px;">[${q.ph}]</div>` : ""}
        <div style="margin-top:10px;">
          <button class="btn btn-secondary btn-small" id="revSpeakBtn">🔊 Прослушать</button>
        </div>
      </div>
      <div id="revOpts"></div>
      <div id="revFb" class="feedback-box"></div>
      <button class="btn" id="revNextBtn" style="display:none;margin-top:10px;">Дальше →</button>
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
        const fb = document.getElementById("revFb");
        if (opt === q.ru) {
          b.classList.add("correct");
          reviewCorrect++;
          fb.className = "feedback-box ok";
          fb.textContent = "Верно! Память отличная!";
          window.AppBridge.sfxOk();
          window.Mascot.cheer();
        } else {
          b.classList.add("wrong");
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

    // Если пользователь уже проходил уроки и не заходил >= 12 часов — запускаем проверку знаний и напоминаем про огонёк
    if (state.completedLessons.length > 0 && hoursAway >= 12) {
      setTimeout(() => {
        startKnowledgeReview(true);
      }, 700);
    }
  }

  // ---------- LESSON PLAYER ----------
  function startLesson(lesson) {
    activeLesson = lesson;
    lessonSteps = [
      { type: "theory", data: lesson.theory, title: lesson.title },
      { type: "words", data: lesson.words },
      ...(buildWordExamplesForLesson(lesson).length ? [{ type: "wordbuild", data: buildWordExamplesForLesson(lesson) }] : []),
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
    const fl = document.getElementById("flashScreen");
    if (fl && fl.classList.contains("open")) { closeFlashcards(); return true; }
    const ls = document.getElementById("listenScreen");
    if (ls && ls.classList.contains("open")) { closeListening(); return true; }
    const rev = document.getElementById("reviewScreen");
    if (rev && rev.classList.contains("open")) { closeReview(); return true; }
    const match = document.getElementById("matchScreen");
    if (match && match.classList.contains("open")) { closeMatchGame(); return true; }
    const blitz = document.getElementById("blitzScreen");
    if (blitz && blitz.classList.contains("open")) {
      closeBlitz();
      return true;
    }
    const screen = document.getElementById("lessonScreen");
    if (screen && screen.classList.contains("open")) {
      closeLesson();
      return true;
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
        <span class="step-tag">Шаг 1 • Объяснение с нуля</span>
        <div class="card">
          <h2>${step.title}</h2>
          <p style="font-size:14.5px;line-height:1.6;">${step.data}</p>
        </div>
        <button class="btn" id="nextStepBtn">Понятно, идём к словам →</button>
      `;
      document.getElementById("nextStepBtn").onclick = nextStep;
    } else if (step.type === "words") {
      body.innerHTML = `<span class="step-tag">Шаг 2 • Слова и озвучка</span>`;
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
            <button class="btn btn-secondary btn-small">🔊</button>
            <button class="btn btn-secondary btn-small">🐢</button>
          </div>
        `;
        const btns = row.querySelectorAll("button");
        btns[0].onclick = () => { trackListen(); window.AppBridge.speak(w.tt, w.ph, false); };
        btns[1].onclick = () => { trackListen(); window.AppBridge.speak(w.tt, w.ph, true); };
        body.appendChild(row);
      });
      const next = document.createElement("button");
      next.className = "btn";
      next.textContent = "Закрепить на практике →";
      next.onclick = nextStep;
      body.appendChild(next);
    } else if (step.type === "wordbuild") {
      body.innerHTML = `<span class="step-tag">Шаг 2.5 • Примеры составления слов</span>
        <p class="muted" style="margin:0 0 12px;">Смотри, как к словам этого урока приклеиваются окончания по закону гармонии гласных:</p>`;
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
              <button class="btn btn-secondary btn-small">🔊</button>
              <button class="btn btn-secondary btn-small">🐢</button>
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
      next.textContent = "Перейти к проверке →";
      next.onclick = nextStep;
      body.appendChild(next);
    } else if (step.type === "quiz") {
      const q = step.data;
      body.innerHTML = `
        <span class="step-tag">Шаг 3 • Проверка</span>
        <div class="card"><h3>${q.q}</h3></div>
        <div id="quizOpts"></div>
        <div id="fbBox" class="feedback-box"></div>
        <button class="btn" id="nextStepBtn" style="display:none;margin-top:12px;">Дальше →</button>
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
            fb.textContent = "Верно! +10 XP";
            state.xp += 10;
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
        <span class="step-tag">Шаг 4 • Собери предложение</span>
        <div class="card">
          <div class="muted">Переведи на татарский:</div>
          <h2 style="margin-top:6px;">${s.ru}</h2>
        </div>
        <div class="answer-zone" id="ansZone"></div>
        <div class="chips-pool" id="chipsPool"></div>
        <button class="btn" id="checkSentBtn">Проверить предложение</button>
        <div id="fbBox" class="feedback-box"></div>
        <button class="btn" id="nextStepBtn" style="display:none;margin-top:12px;">Дальше →</button>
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
          fb.textContent = "Отлично! «" + targetStr + "» (+15 XP)";
          state.xp += 15;
          window.AppBridge.sfxOk();
          trackListen(); window.AppBridge.speak(targetStr, targetStr, false);
          window.Mascot.cheer();
          document.getElementById("checkSentBtn").style.display = "none";
          document.getElementById("nextStepBtn").style.display = "inline-flex";
        } else {
          fb.className = "feedback-box err";
          fb.textContent = "Подсказка: правильный порядок — «" + targetStr + "».";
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
    if (!state.completedLessons.includes(activeLesson.id)) {
      state.completedLessons.push(activeLesson.id);
      state.xp += 30;
    } else {
      state.xp += 10;
    }
    ensureDailyReset(state);
    state.dailyLessons = (state.dailyLessons || 0) + 1;
    updateStreak();
    saveState();
    renderLessons();
    window.AppBridge.sfxWin();

    const done = state.completedLessons.length;
    const readyGift = ROAD_MILESTONES.find(m => done >= m.req && !state.claimedRewards.includes(m.id));
    if (readyGift) {
      window.Mascot.proud(`Ура! На Дороге наград тебя ждёт сундук: «${readyGift.title}»!`);
    } else {
      window.Mascot.proud();
    }

    document.getElementById("lessonProgress").style.width = "100%";
    document.getElementById("lessonBody").innerHTML = `
      <div class="card" style="text-align:center;padding:28px 16px;">
        <div style="font-size:48px;">🏆</div>
        <h2>Булдырдың! Урок завершён!</h2>
        <p class="muted">${readyGift ? "На вкладке «Дорога» открылся новый сундук 🎁!" : "Полоска на Дороге наград продвинулась вперёд!"}</p>
        <div style="font-weight:800;color:var(--primary);font-size:18px;margin:12px 0;">Опыт: ${state.xp} XP</div>
        <button class="btn" id="doneLessonBtn">Вернуться к урокам</button>
      </div>
    `;
    document.getElementById("doneLessonBtn").onclick = closeLesson;
  }

  // ---------- BLITZ MODE (ONLY UNLOCKED FROM LEVEL A0 CHEST!) ----------
  let blitzScore = 0;

  function startBlitz() {
    if (!state.blitzUnlocked) {
      window.Mascot.say("Блиц-тренировка откроется в сундуке уровня A0 (после 12 уроков)!", "thinking");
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
    saveState();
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
        <div><button class="btn btn-secondary btn-small" id="blitzSpeakBtn" style="margin-top:10px;">🔊 Прослушать</button></div>
      </div>
      <div id="blitzOpts"></div>
      <div id="blitzFb" class="feedback-box"></div>
    `;
    document.getElementById("blitzSpeakBtn").onclick = () => { trackListen(); window.AppBridge.speak(target.tt, target.ph, false); };
    trackListen(); window.AppBridge.speak(target.tt, target.ph, false);

    const box = document.getElementById("blitzOpts");
    let locked = false;
    opts.forEach(o => {
      const b = document.createElement("button");
      b.className = "opt-btn";
      b.textContent = o.ru;
      b.onclick = () => {
        if (locked) return;
        locked = true;
        const fb = document.getElementById("blitzFb");
        if (o.ru === target.ru) {
          b.classList.add("correct");
          blitzScore++;
          if (blitzScore > state.blitzBest) state.blitzBest = blitzScore;
          state.xp += 5;
          saveState();
          fb.className = "feedback-box ok";
          fb.textContent = "Верно! +5 XP";
          window.AppBridge.sfxOk();
          window.Mascot.cheer();
        } else {
          b.classList.add("wrong");
          blitzScore = 0;
          fb.className = "feedback-box err";
          fb.textContent = `Правильно: ${target.ru}`;
          window.AppBridge.sfxErr();
          window.Mascot.encourage();
        }
        setTimeout(renderBlitzQuestion, 900);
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
      trackListen(); window.AppBridge.speak(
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
      saveState();
      renderNotes();
      window.Mascot.say("Фраза сохранена в блокноте! +5 XP", "happy");
    };
    renderNotes();
  }

  function renderNotes() {
    const list = document.getElementById("myNotesList");
    if (!state.myNotes.length) {
      list.innerHTML = `<div class="muted">Пока нет сохранённых фраз. Попробуй написать простую мысль на татарском выше!</div>`;
      return;
    }
    list.innerHTML = state.myNotes.map(n => `
      <div class="word-row">
        <div class="word-tt" style="font-size:15px;">${n}</div>
        <button class="btn btn-secondary btn-small" onclick="if(window.trackListen) window.trackListen(); window.AppBridge.speak('${n.replace(/'/g, "")}', '${n.replace(/'/g, "")}', false)">🔊</button>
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
        trackListen(); window.AppBridge.speak(item.l.split(" ")[0], item.ph, false);
      };
      grid.appendChild(cell);
    });

    const dictRoot = document.getElementById("dictList");
    const search = document.getElementById("dictSearch");
    const allBtn = document.getElementById("dictAllBtn");
    const favBtn = document.getElementById("dictFavBtn");
    const allWords = getAllWordsFlat();
    let onlyFavs = false;

    function drawDict(filter = "") {
      const q = filter.toLowerCase();
      const favs = new Set(state.favoriteWords || []);
      dictRoot.innerHTML = "";
      const filtered = allWords.filter(w => {
        if (onlyFavs && !favs.has(w.tt)) return false;
        return w.tt.toLowerCase().includes(q) || w.ru.toLowerCase().includes(q);
      });
      if (!filtered.length) {
        dictRoot.innerHTML = `<div class="muted" style="text-align:center;padding:16px;">${onlyFavs ? "В Избранном пока пусто. Нажми на ☆ рядом со словом, чтобы сохранить его!" : "Ничего не найдено."}</div>`;
        return;
      }
      filtered.forEach(w => {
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
            <button class="btn btn-secondary btn-small">🔊</button>
            <button class="btn btn-secondary btn-small">🐢</button>
          </div>
        `;
        const btns = row.querySelectorAll("button");
        btns[0].onclick = () => { toggleFavoriteWord(w.tt); drawDict(search.value); };
        btns[1].onclick = () => { trackListen(); window.AppBridge.speak(w.tt, w.ph, false); };
        btns[2].onclick = () => { trackListen(); window.AppBridge.speak(w.tt, w.ph, true); };
        dictRoot.appendChild(row);
      });
    }
    if (allBtn && favBtn) {
      allBtn.onclick = () => { onlyFavs = false; allBtn.classList.add("active"); favBtn.classList.remove("active"); drawDict(search.value); };
      favBtn.onclick = () => { onlyFavs = true; favBtn.classList.add("active"); allBtn.classList.remove("active"); drawDict(search.value); };
    }
    search.oninput = () => drawDict(search.value);
    drawDict();
  }

  // ---------- PROGRESS & SETTINGS ----------
  function renderProgressTab() {
    const total = getAllLessonsFlat().length;
    const done = state.completedLessons.length;
    const pct = Math.round((done / total) * 100);
    document.getElementById("progLessons").textContent =
      `${done} из ${total} уроков (${pct}%) • ⏱ Занимался: ${formatStudyTime(state.studySecondsTotal)}`;
    document.getElementById("progBar").style.width = pct + "%";

    const blitzBtn = document.getElementById("startBlitzBtn");
    if (blitzBtn) {
      blitzBtn.textContent = state.blitzUnlocked
        ? `⚡ Запустить Блиц-тренировку (рекорд: ${state.blitzBest})`
        : `🔒 Блиц-тренировка (сундук A0 • 12 уроков)`;
    }

    // Тюбетейки: чёткое разделение «за XP» vs «только из сундука на Дороге»
    const hatGrid = document.getElementById("hatsShop");
    hatGrid.innerHTML = "";
    HATS.forEach(h => {
      const unlocked = h.source === "free"
        || state.unlockedHats.includes(h.id)
        || (h.source === "xp" && state.xp >= h.cost);
      const isActive = state.activeHat === h.id;
      const lockLabel = h.source === "xp" ? `🔒 ${h.cost} XP` : `🏆 ${h.reqText}`;

      const el = document.createElement("div");
      el.className = "shop-item" + (isActive ? " active" : "");
      el.innerHTML = `
        <div class="shop-swatch" style="background:linear-gradient(135deg, ${h.main} 60%, ${h.trim} 60%)"></div>
        <div style="font-weight:700;font-size:13px;">${h.name}</div>
        <button class="btn ${isActive ? "btn-secondary" : (unlocked ? "" : "btn-ghost")} btn-small" style="width:100%;">
          ${isActive ? "Надета ✓" : (unlocked ? "Надеть" : lockLabel)}
        </button>
      `;
      el.querySelector("button").onclick = () => {
        if (!unlocked) {
          window.Mascot.say(
            h.source === "xp"
              ? `Накопи ${h.cost} XP, чтобы открыть тюбетейку «${h.name}»!`
              : `Эта тюбетейка выдаётся только в ${h.reqText} на Дороге наград!`,
            "thinking"
          );
          return;
        }
        state.activeHat = h.id;
        applyAppearance();
        saveState();
        window.Mascot.say(`Новая тюбетейка «${h.name}» надета!`, "proud");
      };
      hatGrid.appendChild(el);
    });

    // Цветовые темы (работают в светлом И тёмном режиме!)
    const palGrid = document.getElementById("palettesShop");
    palGrid.innerHTML = "";
    PALETTES.forEach(p => {
      const unlocked = p.source === "free"
        || state.unlockedPalettes.includes(p.id)
        || (p.source === "xp" && state.xp >= p.cost);
      const isActive = state.activePalette === p.id;
      const lockLabel = p.source === "xp" ? `🔒 ${p.cost} XP` : `🏆 ${p.reqText}`;

      const el = document.createElement("div");
      el.className = "shop-item" + (isActive ? " active" : "");
      el.innerHTML = `
        <div class="shop-swatch" style="background:${p.color}"></div>
        <div style="font-weight:700;font-size:13px;">${p.name}</div>
        <button class="btn ${isActive ? "btn-secondary" : (unlocked ? "" : "btn-ghost")} btn-small" style="width:100%;">
          ${isActive ? "Активна ✓" : (unlocked ? "Выбрать" : lockLabel)}
        </button>
      `;
      el.querySelector("button").onclick = () => {
        if (!unlocked) {
          window.Mascot.say(
            p.source === "xp"
              ? `Накопи ${p.cost} XP, чтобы открыть тему «${p.name}»!`
              : `Эта тема выдаётся только в ${p.reqText} на Дороге наград!`,
            "thinking"
          );
          return;
        }
        state.activePalette = p.id;
        applyAppearance();
        saveState();
        window.Mascot.say(`Тема «${p.name}» включена!`, "happy");
      };
      palGrid.appendChild(el);
    });

    document.getElementById("remToggle").checked = state.reminderEnabled;
    document.getElementById("remTime").value = state.reminderTime;
    document.getElementById("freeModeToggle").checked = state.freeMode;
    document.getElementById("darkThemeToggle").checked = state.darkTheme;
    document.getElementById("musicToggleSetting").checked = state.musicEnabled;
    if (window.refreshAudioStatus) window.refreshAudioStatus();
  }

  function initSettings() {
    document.getElementById("hintsToggle").onchange = (e) => {
      state.showHints = e.target.checked;
      saveState();
      renderWordOfTheDay();
      renderAlphabetAndDict();
      if (activeLesson) renderLessonStep();
    };

    document.getElementById("themeToggleBtn").onclick = () => {
      state.darkTheme = !state.darkTheme;
      applyAppearance();
      saveState();
    };

    document.getElementById("musicToggleBtn").onclick = () => {
      state.musicEnabled = !state.musicEnabled;
      window.MenuMusic.setEnabled(state.musicEnabled);
      applyAppearance();
      saveState();
      window.Mascot.say(state.musicEnabled ? "Фоновая музыка включена 🎵" : "Фоновая музыка выключена 🔇", "neutral", 2400);
    };

    document.getElementById("musicToggleSetting").onchange = (e) => {
      state.musicEnabled = e.target.checked;
      window.MenuMusic.setEnabled(state.musicEnabled);
      applyAppearance();
      saveState();
    };

    document.getElementById("darkThemeToggle").onchange = (e) => {
      state.darkTheme = e.target.checked;
      applyAppearance();
      saveState();
    };

    document.getElementById("remToggle").onchange = (e) => {
      state.reminderEnabled = e.target.checked;
      saveState();
      if (state.reminderEnabled) window.AppBridge.requestNotificationPermission();
      syncReminderNative();
    };

    document.getElementById("remTime").onchange = (e) => {
      state.reminderTime = e.target.value;
      saveState();
      syncReminderNative();
    };

    document.getElementById("testNotifBtn").onclick = () => {
      const ok = window.AppBridge.testNotification();
      if (!ok) window.Mascot.say("На Android здесь придёт системное пуш-уведомление!", "happy");
    };

    document.getElementById("freeModeToggle").onchange = (e) => {
      state.freeMode = e.target.checked;
      saveState();
      renderLessons();
    };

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

    document.getElementById("pinBigWidgetBtn").onclick = () => {
      syncWidget();
      const ok = window.AppBridge.pinWidget(false);
      if (!ok) window.Mascot.say("Зажми пустое место на рабочем столе телефона → Виджеты → «Татар теле».", "thinking", 5500);
    };
    document.getElementById("pinMiniWidgetBtn").onclick = () => {
      syncWidget();
      const ok = window.AppBridge.pinWidget(true);
      if (!ok) window.Mascot.say("Зажми пустое место на рабочем столе телефона → Виджеты → «Татар теле».", "thinking", 5500);
    };

    if (state.onboardingDone) syncReminderNative();
  }


  // ---------- WORD OF THE DAY ----------
  function renderWordOfTheDay() {
    const box = document.getElementById("wotdCard");
    if (!box) return;
    const words = getAllWordsFlat();
    const today = new Date().toISOString().slice(0, 10);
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
        <button class="btn btn-secondary btn-small" id="wotdSpeakBtn">🔊</button>
        <button class="btn ${claimed ? "btn-secondary" : "btn-gold"} btn-small" id="wotdClaimBtn">
          ${claimed ? "✓" : "+5 XP"}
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
      state.xp += 5;
      saveState();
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
      { id: "q_game",   title: "Сыграй в «Найди пару» или Блиц", cur: Math.min(1, state.dailyGames || 0), req: 1, xp: 15 }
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
          <div class="muted" style="font-size:12px;">Прогресс: ${q.cur} / ${q.req}</div>
        </div>
        <div>
          ${claimed
            ? `<span style="font-size:12px;font-weight:800;color:var(--primary);">✓ +${q.xp}</span>`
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
          saveState();
          renderDailyQuests();
          window.AppBridge.sfxWin();
          window.Mascot.proud(`Задание выполнено! +${q.xp} XP!`);
        };
      }
      box.appendChild(row);
    });
  }

  // ---------- MINI-GAME: MATCH PAIRS (НАЙДИ ПАРУ) ----------
  function startMatchGame() {
    window.MenuMusic.setInLesson(true);
    document.getElementById("matchScreen").classList.add("open");
    renderMatchRound();
  }

  function closeMatchGame() {
    document.getElementById("matchScreen").classList.remove("open");
    window.MenuMusic.setInLesson(false);
    saveState();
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
            matchedCount++;
            window.AppBridge.sfxOk();
            if (matchedCount === chosen.length) {
              ensureDailyReset(state);
              state.dailyGames = (state.dailyGames || 0) + 1;
              state.xp += 20;
              saveState();
              window.AppBridge.sfxWin();
              window.Mascot.proud("Раунд пройден! +20 XP!");
              setTimeout(() => {
                body.innerHTML = `
                  <div class="card" style="text-align:center;padding:26px 16px;">
                    <div style="font-size:44px;">🎉</div>
                    <h2>Все пары найдены!</h2>
                    <p class="muted">+20 XP добавлено в копилку.</p>
                    <button class="btn" id="matchAgainBtn" style="margin-top:12px;">Сыграть ещё раунд</button>
                    <button class="btn btn-secondary" id="matchExitBtn" style="margin-top:8px;">Выйти</button>
                  </div>
                `;
                document.getElementById("matchAgainBtn").onclick = renderMatchRound;
                document.getElementById("matchExitBtn").onclick = closeMatchGame;
              }, 350);
            }
          } else {
            prev.btn.classList.remove("selected");
            prev.btn.classList.add("wrong");
            btn.classList.add("wrong");
            window.AppBridge.sfxErr();
            setTimeout(() => {
              prev.btn.classList.remove("wrong");
              btn.classList.remove("wrong");
            }, 420);
          }
        }
      };
      grid.appendChild(btn);
    });
  }


  // ---------- FAVORITE WORDS (⭐) ----------
  function toggleFavoriteWord(tt) {
    if (!Array.isArray(state.favoriteWords)) state.favoriteWords = [];
    const idx = state.favoriteWords.indexOf(tt);
    if (idx === -1) {
      state.favoriteWords.push(tt);
      window.Mascot.say(`Слово «${tt}» добавлено в Избранное ⭐`, "happy", 2200);
    } else {
      state.favoriteWords.splice(idx, 1);
    }
    saveState();
  }

  // ---------- FLASHCARDS (🃏 КАРТОЧКИ) ----------
  let flashDeck = [];
  let flashIdx = 0;
  let flashFlipped = false;

  function startFlashcards() {
    const doneIds = new Set(state.completedLessons);
    let words = [];
    // Если есть избранные или пройденные — учим их, иначе берём слова из первых уроков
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
    window.MenuMusic.setInLesson(true);
    document.getElementById("flashScreen").classList.add("open");
    renderFlashcard();
  }

  function closeFlashcards() {
    document.getElementById("flashScreen").classList.remove("open");
    window.MenuMusic.setInLesson(false);
    saveState();
  }

  function renderFlashcard() {
    const body = document.getElementById("flashBody");
    if (flashIdx >= flashDeck.length) {
      state.xp += 15;
      saveState();
      window.AppBridge.sfxWin();
      window.Mascot.proud("Все карточки пройдены! +15 XP!");
      body.innerHTML = `
        <div class="card" style="text-align:center;padding:28px 16px;">
          <div style="font-size:46px;">🃏</div>
          <h2>Колода пройдена!</h2>
          <p class="muted">Ты повторил ${flashDeck.length} слов (+15 XP).</p>
          <button class="btn" id="flashAgainBtn" style="margin-top:12px;">Новая колода</button>
          <button class="btn btn-secondary" id="flashDoneBtn" style="margin-top:8px;">Выйти</button>
        </div>
      `;
      document.getElementById("flashAgainBtn").onclick = startFlashcards;
      document.getElementById("flashDoneBtn").onclick = closeFlashcards;
      return;
    }

    const w = flashDeck[flashIdx];
    body.innerHTML = `
      <div class="muted" style="text-align:center;font-weight:700;">Карточка ${flashIdx + 1} из ${flashDeck.length} • Нажми, чтобы перевернуть</div>
      <div class="flashcard-wrap">
        <div class="flashcard ${flashFlipped ? "flipped" : ""}" id="flashCardEl">
          ${!flashFlipped ? `
            <div class="word-tt" style="font-size:28px;">${w.tt}</div>
            ${state.showHints ? `<div class="word-trans" style="margin-top:8px;font-size:13px;">[${w.ph}]</div>` : ""}
            <div class="muted" style="margin-top:14px;">Тапни, чтобы увидеть перевод</div>
          ` : `
            <div class="muted" style="font-size:13px;">${w.tt}</div>
            <div style="font-size:24px;font-weight:800;margin-top:6px;color:var(--on-primary-container);">${w.ru}</div>
          `}
        </div>
      </div>
      <div style="display:flex;justify-content:center;gap:10px;margin-bottom:14px;">
        <button class="btn btn-secondary btn-small" id="flashSpeakBtn">🔊 Озвучить</button>
        <button class="btn btn-secondary btn-small" id="flashSlowBtn">🐢 Медленно</button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
        <button class="btn btn-secondary" id="flashRepeatBtn">↻ Повторить позже</button>
        <button class="btn" id="flashKnowBtn">Знаю ✓</button>
      </div>
    `;

    document.getElementById("flashCardEl").onclick = () => {
      flashFlipped = !flashFlipped;
      renderFlashcard();
    };
    document.getElementById("flashSpeakBtn").onclick = () => { trackListen(); window.AppBridge.speak(w.tt, w.ph, false); };
    document.getElementById("flashSlowBtn").onclick = () => { trackListen(); window.AppBridge.speak(w.tt, w.ph, true); };
    document.getElementById("flashRepeatBtn").onclick = () => {
      flashDeck.push(w);
      flashIdx++;
      flashFlipped = false;
      renderFlashcard();
    };
    document.getElementById("flashKnowBtn").onclick = () => {
      window.AppBridge.sfxOk();
      flashIdx++;
      flashFlipped = false;
      renderFlashcard();
    };
  }

  // ---------- LISTENING TRAINER (🎧 АУДИРОВАНИЕ) ----------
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
    saveState();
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
        <button class="listen-big-btn" id="listenPlayBtn">🔊</button>
        <div><button class="btn btn-secondary btn-small" id="listenSlowBtn">🐢 Послушать медленнее</button></div>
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
        const fb = document.getElementById("listenFb");
        if (o.ru === target.ru) {
          b.classList.add("correct");
          listenScore++;
          state.xp += 10;
          saveState();
          fb.className = "feedback-box ok";
          fb.textContent = `Верно! Это было «${target.tt}» (+10 XP)`;
          window.AppBridge.sfxOk();
          window.Mascot.cheer();
        } else {
          b.classList.add("wrong");
          listenScore = 0;
          fb.className = "feedback-box err";
          fb.textContent = `Это было «${target.tt}» — ${target.ru}`;
          window.AppBridge.sfxErr();
          window.Mascot.encourage();
        }
        setTimeout(renderListenQuestion, 1100);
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
        document.getElementById(btn.dataset.tab).classList.add("active");
      };
    });
    document.getElementById("closeLessonBtn").onclick = closeLesson;
  }

  // ---------- BOOT ----------
  document.addEventListener("DOMContentLoaded", () => {
    window.Mascot.init();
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
    syncWidget();
    startStudyTimer();
  });
})();
