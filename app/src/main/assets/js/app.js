(function () {
  const STORAGE_KEY = "tatartele_state_v6";

  const RANKS = [
    { xp: 0,    tt: "Яңа башлангыч", ru: "Новичок" },
    { xp: 100,  tt: "Кызыксынучы",   ru: "Любознательный" },
    { xp: 300,  tt: "Тырыш укучы",   ru: "Старательный ученик" },
    { xp: 600,  tt: "Сүз остасы",    ru: "Знаток слов" },
    { xp: 1000, tt: "Әңгәмәдәш",     ru: "Собеседник" },
    { xp: 1600, tt: "Белгеч",        ru: "Эксперт" },
    { xp: 2500, tt: "Оста",          ru: "Мастер татарского" }
  ];

  const HATS = [
    { id: "emerald", name: "Изумрудная",        cost: 0,    main: "#0F766E", trim: "#F59E0B" },
    { id: "gold",    name: "Золотая Казань",    cost: 120,  main: "#B45309", trim: "#FDE047" },
    { id: "ruby",    name: "Бархатная бордо",   cost: 280,  main: "#9F1239", trim: "#FBBF24" },
    { id: "sky",     name: "Небесно-синяя",     cost: 500,  main: "#1D4ED8", trim: "#93C5FD" },
    { id: "royal",   name: "Ночная королевская",cost: 900,  main: "#1E293B", trim: "#F59E0B" }
  ];

  const PALETTES = [
    { id: "default", name: "Изумрудная классика", cost: 0,   color: "#0F766E" },
    { id: "gold",    name: "Золотая осень",       cost: 200, color: "#B45309" },
    { id: "kazan",   name: "Синяя Волга",         cost: 400, color: "#1D4ED8" }
  ];

  const defaultState = {
    xp: 0,
    streak: 1,
    lastStudyDate: null,
    completedLessons: [],
    onboardingDone: false,
    reminderEnabled: true,
    reminderTime: "19:00",
    freeMode: false,
    darkTheme: false,
    musicEnabled: true,
    activeHat: "emerald",
    activePalette: "default",
    blitzBest: 0,
    myNotes: []
  };

  let state = loadState();
  let activeLesson = null;
  let lessonSteps = [];
  let currentStepIdx = 0;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? Object.assign({}, defaultState, JSON.parse(raw)) : Object.assign({}, defaultState);
    } catch (_) {
      return Object.assign({}, defaultState);
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    renderHeader();
    renderRankBanner();
    renderProgressTab();
  }

  function getRankInfo(xp) {
    let idx = 0;
    for (let i = 0; i < RANKS.length; i++) {
      if (xp >= RANKS[i].xp) idx = i;
    }
    const cur = RANKS[idx];
    const next = RANKS[idx + 1] || null;
    const pct = next ? Math.min(100, Math.round(((xp - cur.xp) / (next.xp - cur.xp)) * 100)) : 100;
    return { cur, next, pct };
  }

  function applyAppearance() {
    document.documentElement.setAttribute("data-theme", state.darkTheme ? "dark" : "light");
    document.documentElement.setAttribute("data-palette", state.activePalette || "default");
    const themeBtn = document.getElementById("themeToggleBtn");
    if (themeBtn) themeBtn.textContent = state.darkTheme ? "☀️" : "🌙";
    const musicBtn = document.getElementById("musicToggleBtn");
    if (musicBtn) musicBtn.textContent = state.musicEnabled ? "🎵" : "🔇";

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

  function addXP(amount) {
    const beforeRank = getRankInfo(state.xp).cur.tt;
    state.xp += amount;
    const afterRank = getRankInfo(state.xp).cur;
    if (afterRank.tt !== beforeRank) {
      setTimeout(() => {
        window.Mascot.proud(`Новое звание: «${afterRank.tt}» (${afterRank.ru})! Проверь награды за XP!`);
      }, 900);
    }
  }

  // ---------- FIRST-LAUNCH ONBOARDING ----------
  function initOnboarding() {
    const overlay = document.getElementById("onboardingOverlay");
    if (state.onboardingDone) {
      setTimeout(() => {
        window.Mascot.say(window.Mascot.greetByTime(), "happy", 4500);
      }, 600);
      return;
    }

    overlay.classList.add("open");
    const timeInput = document.getElementById("onbTimeInput");
    const presetBtns = document.querySelectorAll(".preset-btn");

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
      window.Mascot.say(`Договорились! Буду напоминать каждый день в ${state.reminderTime}. Поехали!`, "happy", 4800);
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

  // ---------- RENDER HEADER & RANK BANNER ----------
  function renderHeader() {
    document.getElementById("xpVal").textContent = state.xp;
    document.getElementById("streakVal").textContent = state.streak;
    document.getElementById("levelSub").textContent = "Уровень " + computeCEFR() + " • " + getRankInfo(state.xp).cur.tt;
  }

  function renderRankBanner() {
    const info = getRankInfo(state.xp);
    const el = document.getElementById("rankBanner");
    if (!el) return;
    const nextTxt = info.next
      ? `До звания «${info.next.tt}»: ещё ${info.next.xp - state.xp} XP`
      : "Максимальное звание достигнуто! 🏆";
    el.innerHTML = `
      <div class="rank-top">
        <span>🏅 ${info.cur.tt} (${info.cur.ru})</span>
        <span>${state.xp} XP</span>
      </div>
      <div style="font-size:12px;opacity:0.9;margin-top:4px;">${nextTxt}</div>
      <div class="rank-bar"><div class="rank-fill" style="width:${info.pct}%"></div></div>
    `;
  }

  // ---------- RENDER LESSONS TAB ----------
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

        const el = document.createElement("div");
        el.className = "lesson-item" + (isDone ? " done" : "") + (!unlocked ? " locked" : "");
        el.innerHTML = `
          <div class="lesson-num">${isDone ? "✓" : idx + 1}</div>
          <div class="lesson-info">
            <div class="lesson-title">${lesson.title}</div>
            <div class="lesson-desc">${lesson.desc}</div>
          </div>
          <div style="font-size:18px;">${unlocked ? "▶" : "🔒"}</div>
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

  // ---------- LESSON PLAYER (PAUSES MENU MUSIC!) ----------
  function startLesson(lesson) {
    activeLesson = lesson;
    lessonSteps = [
      { type: "theory", data: lesson.theory, title: lesson.title },
      { type: "words", data: lesson.words },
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

  window.refreshAudioStatus = function () {
    const el = document.getElementById("audioStatusText");
    if (el) el.textContent = window.AppBridge.getAudioStatusText();
  };

  window.handleAndroidBack = function () {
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
          <p style="font-size:15px;line-height:1.6;">${step.data}</p>
        </div>
        <button class="btn" id="nextStepBtn">Понятно, идём к словам →</button>
      `;
      document.getElementById("nextStepBtn").onclick = nextStep;
    } else if (step.type === "words") {
      body.innerHTML = `<span class="step-tag">Шаг 2 • Новые слова и озвучка</span>`;
      step.data.forEach(w => {
        const row = document.createElement("div");
        row.className = "word-row";
        row.innerHTML = `
          <div>
            <div class="word-tt">${w.tt}</div>
            <div class="word-ph">[${w.ph}]</div>
            <div class="word-ru">${w.ru}</div>
          </div>
          <div class="audio-btns">
            <button class="btn btn-secondary btn-small">🔊</button>
            <button class="btn btn-secondary btn-small">🐢</button>
          </div>
        `;
        const btns = row.querySelectorAll("button");
        btns[0].onclick = () => window.AppBridge.speak(w.tt, w.ph, false);
        btns[1].onclick = () => window.AppBridge.speak(w.tt, w.ph, true);
        body.appendChild(row);
      });
      const next = document.createElement("button");
      next.className = "btn";
      next.textContent = "Закрепить на практике →";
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
            addXP(10);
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
          addXP(15);
          window.AppBridge.sfxOk();
          window.AppBridge.speak(targetStr, targetStr, false);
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
      addXP(30);
    } else {
      addXP(10);
    }
    updateStreak();
    saveState();
    renderLessons();
    window.AppBridge.sfxWin();
    window.Mascot.proud();

    document.getElementById("lessonProgress").style.width = "100%";
    document.getElementById("lessonBody").innerHTML = `
      <div class="card" style="text-align:center;padding:28px 16px;">
        <div style="font-size:46px;">🎉</div>
        <h2>Урок завершён!</h2>
        <p class="muted">Опыт открывает новые звания, тюбетейки и Блиц-тренировку!</p>
        <div style="font-weight:800;color:var(--primary);font-size:18px;margin:12px 0;">Всего опыта: ${state.xp} XP</div>
        <button class="btn" id="doneLessonBtn">Вернуться к урокам</button>
      </div>
    `;
    document.getElementById("doneLessonBtn").onclick = closeLesson;
  }

  // ---------- BONUS BLITZ MODE (UNLOCKED AT 80 XP) ----------
  let blitzScore = 0;

  function startBlitz() {
    if (state.xp < 80) {
      window.Mascot.say(`Набери 80 XP (сейчас ${state.xp}), чтобы открыть Блиц-тренировку!`, "thinking");
      return;
    }
    blitzScore = 0;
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
        <div class="word-ph">[${target.ph}]</div>
        <button class="btn btn-secondary btn-small" id="blitzSpeakBtn" style="margin-top:10px;">🔊 Прослушать</button>
      </div>
      <div id="blitzOpts"></div>
      <div id="blitzFb" class="feedback-box"></div>
    `;
    document.getElementById("blitzSpeakBtn").onclick = () => window.AppBridge.speak(target.tt, target.ph, false);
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
        const fb = document.getElementById("blitzFb");
        if (o.ru === target.ru) {
          b.classList.add("correct");
          blitzScore++;
          if (blitzScore > state.blitzBest) state.blitzBest = blitzScore;
          addXP(5);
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

  // ---------- SENTENCE BUILDER TAB ----------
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
      document.getElementById("sbResultPh").textContent = "[" + partsPh.join(" ") + "]";
      document.getElementById("sbResultRu").textContent = partsRu.join(" ");
    }

    [sSub, sTime, sObj, sVerb].forEach(el => el.addEventListener("change", updatePreview));
    updatePreview();

    document.getElementById("sbSpeakBtn").onclick = () => {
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
      addXP(5);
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
        <button class="btn btn-secondary btn-small" onclick="window.AppBridge.speak('${n.replace(/'/g, "")}', '${n.replace(/'/g, "")}', false)">🔊</button>
      </div>
    `).join("");
  }

  // ---------- ALPHABET & DICTIONARY TAB ----------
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
        window.AppBridge.speak(item.l.split(" ")[0], item.ph, false);
      };
      grid.appendChild(cell);
    });

    const dictRoot = document.getElementById("dictList");
    const search = document.getElementById("dictSearch");
    const allWords = getAllWordsFlat();

    function drawDict(filter = "") {
      const q = filter.toLowerCase();
      dictRoot.innerHTML = "";
      allWords
        .filter(w => w.tt.toLowerCase().includes(q) || w.ru.toLowerCase().includes(q))
        .forEach(w => {
          const row = document.createElement("div");
          row.className = "word-row";
          row.innerHTML = `
            <div>
              <div class="word-tt">${w.tt}</div>
              <div class="word-ph">[${w.ph}] • ${w.ru}</div>
            </div>
            <div class="audio-btns">
              <button class="btn btn-secondary btn-small">🔊</button>
              <button class="btn btn-secondary btn-small">🐢</button>
            </div>
          `;
          const btns = row.querySelectorAll("button");
          btns[0].onclick = () => window.AppBridge.speak(w.tt, w.ph, false);
          btns[1].onclick = () => window.AppBridge.speak(w.tt, w.ph, true);
          dictRoot.appendChild(row);
        });
    }
    search.oninput = () => drawDict(search.value);
    drawDict();
  }

  // ---------- PROGRESS, XP REWARDS & SETTINGS TAB ----------
  function renderProgressTab() {
    const total = getAllLessonsFlat().length;
    const done = state.completedLessons.length;
    const pct = Math.round((done / total) * 100);
    document.getElementById("progLessons").textContent = `${done} из ${total} уроков (${pct}%)`;
    document.getElementById("progBar").style.width = pct + "%";

    const levels = ["A0", "A1", "A2", "B1", "B2", "C1"];
    const curIdx = levels.indexOf(computeCEFR());
    document.getElementById("cefrTrack").innerHTML = levels.map((lv, i) => `
      <div class="cefr-pill ${i <= curIdx ? "reached" : ""}">${lv}</div>
    `).join("");

    // Blitz button status
    const blitzBtn = document.getElementById("startBlitzBtn");
    if (blitzBtn) {
      blitzBtn.textContent = state.xp >= 80
        ? `⚡ Запустить Блиц-тренировку (рекорд: ${state.blitzBest})`
        : `🔒 Блиц-тренировка (нужно 80 XP)`;
    }

    // Mascot hats shop (unlocked by XP milestones)
    const hatGrid = document.getElementById("hatsShop");
    hatGrid.innerHTML = "";
    HATS.forEach(h => {
      const unlocked = state.xp >= h.cost;
      const isActive = state.activeHat === h.id;
      const el = document.createElement("div");
      el.className = "shop-item" + (isActive ? " active" : "");
      el.innerHTML = `
        <div class="shop-swatch" style="background:linear-gradient(135deg, ${h.main} 60%, ${h.trim} 60%)"></div>
        <div style="font-weight:700;font-size:13px;">${h.name}</div>
        <button class="btn ${isActive ? "btn-secondary" : (unlocked ? "" : "btn-ghost")} btn-small" style="width:100%;">
          ${isActive ? "Надета ✓" : (unlocked ? "Надеть" : "🔒 " + h.cost + " XP")}
        </button>
      `;
      el.querySelector("button").onclick = () => {
        if (!unlocked) {
          window.Mascot.say(`Нужно накопить ${h.cost} XP, чтобы открыть тюбетейку «${h.name}»!`, "thinking");
          return;
        }
        state.activeHat = h.id;
        applyAppearance();
        saveState();
        window.Mascot.say(`Как тебе моя новая тюбетейка «${h.name}»?`, "proud");
      };
      hatGrid.appendChild(el);
    });

    // Color palettes unlocked by XP
    const palGrid = document.getElementById("palettesShop");
    palGrid.innerHTML = "";
    PALETTES.forEach(p => {
      const unlocked = state.xp >= p.cost;
      const isActive = state.activePalette === p.id;
      const el = document.createElement("div");
      el.className = "shop-item" + (isActive ? " active" : "");
      el.innerHTML = `
        <div class="shop-swatch" style="background:${p.color}"></div>
        <div style="font-weight:700;font-size:13px;">${p.name}</div>
        <button class="btn ${isActive ? "btn-secondary" : (unlocked ? "" : "btn-ghost")} btn-small" style="width:100%;">
          ${isActive ? "Активна ✓" : (unlocked ? "Выбрать" : "🔒 " + p.cost + " XP")}
        </button>
      `;
      el.querySelector("button").onclick = () => {
        if (!unlocked) {
          window.Mascot.say(`Тема «${p.name}» откроется при ${p.cost} XP!`, "thinking");
          return;
        }
        state.activePalette = p.id;
        applyAppearance();
        saveState();
        window.Mascot.say(`Отличный выбор! Оформление «${p.name}» включено.`, "happy");
      };
      palGrid.appendChild(el);
    });

    // Achievements
    const achs = [
      { icon: "🌱", title: "Первый шаг", desc: "Пройди первый урок", ok: done >= 1 },
      { icon: "⭐", title: "Первая сотня", desc: "Набери 100 XP", ok: state.xp >= 100 },
      { icon: "📚", title: "Уверенный старт", desc: "Пройди 8 уроков (весь A0)", ok: done >= 8 },
      { icon: "✍️", title: "Свои мысли", desc: "Сохрани фразу в блокноте", ok: state.myNotes.length >= 1 },
      { icon: "⚡", title: "Молния", desc: "Набери серию 5 в Блице", ok: state.blitzBest >= 5 },
      { icon: "🔥", title: "Привычка", desc: "Ударный темп 3 дня подряд", ok: state.streak >= 3 }
    ];
    document.getElementById("achList").innerHTML = achs.map(a => `
      <div class="ach-row ${a.ok ? "unlocked" : ""}">
        <div style="font-size:24px;">${a.icon}</div>
        <div>
          <div style="font-weight:700;font-size:14px;">${a.title} ${a.ok ? "✓" : ""}</div>
          <div class="muted" style="font-size:12px;">${a.desc}</div>
        </div>
      </div>
    `).join("");

    document.getElementById("remToggle").checked = state.reminderEnabled;
    document.getElementById("remTime").value = state.reminderTime;
    document.getElementById("freeModeToggle").checked = state.freeMode;
    document.getElementById("darkThemeToggle").checked = state.darkTheme;
    document.getElementById("musicToggleSetting").checked = state.musicEnabled;
    if (window.refreshAudioStatus) window.refreshAudioStatus();
  }

  function initSettings() {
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
      window.Mascot.say(
        state.reminderEnabled ? `Буду напоминать каждый день в ${state.reminderTime}!` : "Напоминания отключены.",
        state.reminderEnabled ? "happy" : "neutral"
      );
    };

    document.getElementById("remTime").onchange = (e) => {
      state.reminderTime = e.target.value;
      saveState();
      syncReminderNative();
      window.Mascot.say(`Время напоминания обновлено: ${state.reminderTime}`, "happy");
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

    if (state.onboardingDone) syncReminderNative();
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
    renderRankBanner();
    renderLessons();
    initSentenceBuilder();
    renderAlphabetAndDict();
    renderProgressTab();
    initSettings();
    initNav();
    initOnboarding();
  });
})();
