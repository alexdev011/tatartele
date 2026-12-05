(function () {
  const STORAGE_KEY = "tatartele_state_v3";

  const ICON_SPEAKER = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/></svg>`;
  const ICON_SLOW = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>`;
  const ICON_PLAY = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>`;
  const ICON_LOCK = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`;
  const ICON_CHECK = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
  const ICON_SUN = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`;
  const ICON_MOON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;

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
    renderProgressTab();
  }

  function applyTheme(isDark) {
    state.darkTheme = !!isDark;
    document.documentElement.setAttribute("data-theme", state.darkTheme ? "dark" : "light");
    const btn = document.getElementById("themeToggleBtn");
    if (btn) btn.innerHTML = state.darkTheme ? ICON_SUN : ICON_MOON;
    const sw = document.getElementById("darkThemeToggle");
    if (sw) sw.checked = state.darkTheme;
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

  // ---------- FIRST-LAUNCH ONBOARDING ----------
  function initOnboarding() {
    const overlay = document.getElementById("onboardingOverlay");
    if (state.onboardingDone) {
      setTimeout(() => {
        window.Mascot.say("Сәлам! Рад снова тебя видеть. Продолжим?", "happy", 3800);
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
      window.Mascot.say(`Договорились! Буду напоминать каждый день в ${state.reminderTime}.`, "happy", 4600);
    };

    document.getElementById("onbSkipBtn").onclick = () => {
      state.reminderEnabled = false;
      state.onboardingDone = true;
      saveState();
      syncReminderNative();
      overlay.classList.remove("open");
      window.Mascot.say("Хорошо. Напоминания всегда можно включить во вкладке «Прогресс».", "neutral", 4200);
    };
  }

  // ---------- RENDER HEADER ----------
  function renderHeader() {
    document.getElementById("xpVal").textContent = state.xp;
    document.getElementById("streakVal").textContent = state.streak;
    document.getElementById("levelSub").textContent = "Уровень " + computeCEFR() + " • Оффлайн";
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
          <div class="level-title">${group.title}</div>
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
          <div class="lesson-num">${isDone ? ICON_CHECK : idx + 1}</div>
          <div class="lesson-info">
            <div class="lesson-title">${lesson.title}</div>
            <div class="lesson-desc">${lesson.desc}</div>
          </div>
          <div class="lesson-status-icon">${unlocked ? ICON_PLAY : ICON_LOCK}</div>
        `;
        el.addEventListener("click", () => {
          if (!unlocked) {
            window.Mascot.say("Сначала пройди предыдущий урок или включи «Свободный доступ» в Прогрессе.", "thinking");
            return;
          }
          startLesson(lesson);
        });
        root.appendChild(el);
      });
    });
  }

  // ---------- LESSON PLAYER ----------
  function startLesson(lesson) {
    activeLesson = lesson;
    lessonSteps = [
      { type: "theory", data: lesson.theory, title: lesson.title },
      { type: "words", data: lesson.words },
      ...lesson.quiz.map(q => ({ type: "quiz", data: q })),
      ...lesson.sentences.map(s => ({ type: "sentence", data: s }))
    ];
    currentStepIdx = 0;
    document.getElementById("lessonScreen").classList.add("open");
    window.Mascot.setEmotion("thinking", 2000);
    renderLessonStep();
  }

  function closeLesson() {
    document.getElementById("lessonScreen").classList.remove("open");
    activeLesson = null;
    window.Mascot.setEmotion("neutral");
  }

  window.refreshAudioStatus = function () {
    const el = document.getElementById("audioStatusText");
    if (el) el.textContent = window.AppBridge.getAudioStatusText();
  };

  window.handleAndroidBack = function () {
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
        <span class="step-tag">Шаг 1 • Объяснение</span>
        <div class="card">
          <h2>${step.title}</h2>
          <p style="font-size:15px;line-height:1.6;margin:8px 0 0;">${step.data}</p>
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
            <div class="word-tt">${w.tt}</div>
            <div class="word-ph">[${w.ph}]</div>
            <div class="word-ru">${w.ru}</div>
          </div>
          <div class="audio-btns">
            <button class="btn btn-secondary btn-small" title="Озвучить">${ICON_SPEAKER}</button>
            <button class="btn btn-secondary btn-small" title="Медленно">${ICON_SLOW}</button>
          </div>
        `;
        const btns = row.querySelectorAll("button");
        btns[0].onclick = () => window.AppBridge.speak(w.tt, w.ph, false);
        btns[1].onclick = () => window.AppBridge.speak(w.tt, w.ph, true);
        body.appendChild(row);
      });
      const next = document.createElement("button");
      next.className = "btn";
      next.textContent = "Закрепить на практике";
      next.onclick = nextStep;
      body.appendChild(next);
    } else if (step.type === "quiz") {
      const q = step.data;
      body.innerHTML = `
        <span class="step-tag">Шаг 3 • Проверка</span>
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
        <span class="step-tag">Шаг 4 • Сборка предложения</span>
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
          c.onclick = () => {
            chosen.splice(pos, 1);
            redrawChips();
          };
          ansZone.appendChild(c);
        });
        poolEl.innerHTML = "";
        s.pool.forEach((word, idx) => {
          const isUsed = chosen.some(c => c.idx === idx);
          const c = document.createElement("button");
          c.className = "chip" + (isUsed ? " used" : "");
          c.textContent = word;
          c.onclick = () => {
            chosen.push({ word, idx });
            redrawChips();
          };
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
    if (currentStepIdx >= lessonSteps.length) {
      finishLesson();
    } else {
      renderLessonStep();
    }
  }

  function finishLesson() {
    if (!state.completedLessons.includes(activeLesson.id)) {
      state.completedLessons.push(activeLesson.id);
      state.xp += 30;
    }
    updateStreak();
    saveState();
    renderLessons();
    window.AppBridge.sfxWin();
    window.Mascot.proud("Афәрин! Урок пройден — твой уровень растёт.");

    document.getElementById("lessonProgress").style.width = "100%";
    document.getElementById("lessonBody").innerHTML = `
      <div class="card" style="text-align:center;padding:28px 16px;">
        <img src="img/mascot_proud.svg" alt="Молодец" style="width:105px;height:135px;object-fit:contain;" />
        <h2>Урок завершён</h2>
        <p class="muted">Ты стал ещё ближе к свободному владению татарским языком.</p>
        <div style="font-weight:800;color:var(--primary);font-size:17px;margin:12px 0;">Всего опыта: ${state.xp} XP</div>
        <button class="btn" id="doneLessonBtn">Вернуться к урокам</button>
      </div>
    `;
    document.getElementById("doneLessonBtn").onclick = closeLesson;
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
      k.onclick = () => {
        input.value += k.textContent;
        input.focus();
      };
    });

    document.getElementById("saveThoughtBtn").onclick = () => {
      const txt = input.value.trim();
      if (!txt) return;
      state.myNotes.unshift(txt);
      input.value = "";
      saveState();
      renderNotes();
      window.Mascot.say("Фраза сохранена в блокноте.", "happy");
    };
    renderNotes();
  }

  function renderNotes() {
    const list = document.getElementById("myNotesList");
    if (!state.myNotes.length) {
      list.innerHTML = `<div class="muted">Пока нет сохранённых фраз. Попробуй написать простую мысль на татарском выше.</div>`;
      return;
    }
    list.innerHTML = state.myNotes.map(n => `
      <div class="word-row">
        <div class="word-tt" style="font-size:15px;">${n}</div>
        <button class="btn btn-secondary btn-small" onclick="window.AppBridge.speak('${n.replace(/'/g, "")}', '${n.replace(/'/g, "")}', false)">${ICON_SPEAKER}</button>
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
    const allWords = [];
    window.TATAR_COURSE.forEach(g => g.lessons.forEach(l => l.words.forEach(w => allWords.push(w))));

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
            <button class="btn btn-secondary btn-small">${ICON_SPEAKER}</button>
          `;
          row.querySelector("button").onclick = () => window.AppBridge.speak(w.tt, w.ph, false);
          dictRoot.appendChild(row);
        });
    }
    search.oninput = () => drawDict(search.value);
    drawDict();
  }

  // ---------- PROGRESS & SETTINGS TAB ----------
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

    document.getElementById("remToggle").checked = state.reminderEnabled;
    document.getElementById("remTime").value = state.reminderTime;
    document.getElementById("freeModeToggle").checked = state.freeMode;
    document.getElementById("darkThemeToggle").checked = state.darkTheme;
    if (window.refreshAudioStatus) window.refreshAudioStatus();
  }

  function initSettings() {
    document.getElementById("themeToggleBtn").onclick = () => {
      applyTheme(!state.darkTheme);
      saveState();
    };

    document.getElementById("darkThemeToggle").onchange = (e) => {
      applyTheme(e.target.checked);
      saveState();
    };

    document.getElementById("remToggle").onchange = (e) => {
      state.reminderEnabled = e.target.checked;
      saveState();
      if (state.reminderEnabled) window.AppBridge.requestNotificationPermission();
      syncReminderNative();
      window.Mascot.say(
        state.reminderEnabled
          ? `Буду напоминать каждый день в ${state.reminderTime}.`
          : "Ежедневные напоминания отключены.",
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
      if (!ok) {
        window.Mascot.say("На Android здесь придёт системное уведомление.", "happy");
      }
    };

    document.getElementById("freeModeToggle").onchange = (e) => {
      state.freeMode = e.target.checked;
      saveState();
      renderLessons();
    };

    if (state.onboardingDone) {
      syncReminderNative();
    }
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
    applyTheme(state.darkTheme);
    renderHeader();
    renderLessons();
    initSentenceBuilder();
    renderAlphabetAndDict();
    renderProgressTab();
    initSettings();
    initNav();
    window.Mascot.init();
    initOnboarding();
  });
})();
