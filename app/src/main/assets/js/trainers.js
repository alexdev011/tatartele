window.Trainers = (function () {
  let ctx = null;

  // Интервалы Лейтнера (в миллисекундах): Коробка 1..5
  const SRS_INTERVALS = [
    10 * 60 * 1000,         // Коробка 1: 10 минут
    24 * 60 * 60 * 1000,    // Коробка 2: 1 день
    3 * 24 * 60 * 60 * 1000,// Коробка 3: 3 дня
    7 * 24 * 60 * 60 * 1000,// Коробка 4: 7 дней
    21 * 24 * 60 * 60 * 1000// Коробка 5: 21 день
  ];

  const VOL_ICO = `<svg class="ico ico-sm" viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;

  function ensureData(s) {
    if (!s.srs || typeof s.srs !== "object") s.srs = {};
    if (!s.mistakes || typeof s.mistakes !== "object") s.mistakes = {};
    if (!Array.isArray(s.customWords)) s.customWords = [];
  }

  function normKey(tt) {
    return String(tt || "").trim().toLowerCase();
  }

  // Добавить слово в интервальное повторение (SRS)
  function enqueueSrs(tt) {
    if (!ctx || !tt) return;
    ensureData(ctx.state);
    const k = normKey(tt);
    if (!k) return;
    if (!ctx.state.srs[k]) {
      ctx.state.srs[k] = { box: 1, nextTs: Date.now() };
    }
  }

  // Записать ошибку в список «Работа над ошибками»
  function recordMistake(tt) {
    if (!ctx || !tt) return;
    ensureData(ctx.state);
    const k = normKey(tt);
    if (!k) return;
    ctx.state.mistakes[k] = { streak: 0, ts: Date.now() };
    if (ctx.state.srs[k]) {
      ctx.state.srs[k].box = 1;
      ctx.state.srs[k].nextTs = Date.now();
    }
  }

  function getDueSrsWords() {
    if (!ctx) return [];
    ensureData(ctx.state);
    const now = Date.now();
    const all = ctx.getAllWordsFlat();
    const map = new Map();
    all.forEach(w => map.set(normKey(w.tt), w));

    const due = [];
    Object.keys(ctx.state.srs).forEach(k => {
      const rec = ctx.state.srs[k];
      if (rec && rec.nextTs <= now && map.has(k)) {
        due.push(Object.assign({ srsBox: rec.box || 1 }, map.get(k)));
      }
    });
    return due;
  }

  function getMistakeWords() {
    if (!ctx) return [];
    ensureData(ctx.state);
    const all = ctx.getAllWordsFlat();
    const map = new Map();
    all.forEach(w => map.set(normKey(w.tt), w));
    const list = [];
    Object.keys(ctx.state.mistakes).forEach(k => {
      if (map.has(k)) list.push(Object.assign({ mStreak: ctx.state.mistakes[k].streak || 0 }, map.get(k)));
    });
    return list;
  }

  function openScreen(title) {
    window.MenuMusic.setInLesson(true);
    document.getElementById("trainerTitle").textContent = title;
    document.getElementById("trainerScreen").classList.add("open");
  }

  function closeScreen() {
    document.getElementById("trainerScreen").classList.remove("open");
    window.MenuMusic.setInLesson(false);
    if (ctx) ctx.saveState(true);
  }

  function getPoolForPractice() {
    const doneIds = new Set(ctx.state.completedLessons);
    let words = [];
    ctx.getAllLessonsFlat().filter(l => doneIds.has(l.id)).forEach(l => l.words.forEach(w => words.push(w)));
    if (ctx.state.customWords && ctx.state.customWords.length) {
      words = words.concat(ctx.state.customWords);
    }
    if (words.length < 5) words = ctx.getAllWordsFlat().slice(0, 35);
    return words;
  }

  // =========================================================
  // 1. ИНТЕРВАЛЬНОЕ ПОВТОРЕНИЕ (SRS — 5 КОРОБОК ПАМЯТИ)
  // =========================================================
  function startSrs() {
    ensureData(ctx.state);
    let queue = getDueSrsWords();
    if (!queue.length) {
      // Если пока нет просроченных — предлагаем взять 8 слов из изученных/первых уроков
      const pool = getPoolForPractice().slice().sort(() => Math.random() - 0.5).slice(0, 8);
      pool.forEach(w => enqueueSrs(w.tt));
      queue = pool.map(w => Object.assign({ srsBox: (ctx.state.srs[normKey(w.tt)]?.box || 1) }, w));
    } else {
      queue = queue.slice(0, 12);
    }

    openScreen("Интервальное повторение (SRS)");
    let idx = 0;
    let revealed = false;
    let doneCount = 0;

    function render() {
      const body = document.getElementById("trainerBody");
      if (idx >= queue.length) {
        const gain = Math.min(25, doneCount * 3);
        ctx.state.xp += gain;
        ctx.state.dailyGames = (ctx.state.dailyGames || 0) + 1;
        window.Tamagotchi.rewardActivity("trainer");
        ctx.saveState(true);
        window.AppBridge.sfxWin();
        body.innerHTML = `
          <div class="card" style="text-align:center;padding:28px 16px;">
            <h2>Сессия SRS завершена</h2>
            <p class="muted">Повторено слов: <b>${doneCount}</b>. Система сама напомнит их перед тем, как они начнут забываться.</p>
            <div style="font-weight:800;color:var(--primary);font-size:18px;margin:12px 0;">+${gain} XP • +1 угощение</div>
            <button class="btn" id="trDoneBtn">Готово</button>
          </div>
        `;
        document.getElementById("trDoneBtn").onclick = closeScreen;
        return;
      }

      const w = queue[idx];
      const k = normKey(w.tt);
      const boxNum = (ctx.state.srs[k]?.box) || 1;
      body.innerHTML = `
        <div class="muted" style="text-align:center;font-weight:700;">Слово ${idx + 1} из ${queue.length} • Коробка памяти ${boxNum}/5</div>
        <div class="card" style="text-align:center;margin-top:12px;padding:24px 16px;">
          <div class="word-tt" style="font-size:26px;">${w.tt}</div>
          ${ctx.state.showHints ? `<div class="word-trans" style="margin-top:6px;">[${w.ph}]</div>` : ""}
          <div style="margin-top:12px;display:flex;justify-content:center;gap:8px;">
            <button class="btn btn-secondary btn-small" id="srsSpeak">${VOL_ICO} Озвучить</button>
            <button class="btn btn-secondary btn-small" id="srsSlow">0.7x</button>
          </div>
          ${revealed ? `
            <div style="margin-top:18px;padding-top:14px;border-top:1px solid var(--border);">
              <div style="font-size:20px;font-weight:800;color:var(--primary);">${w.ru}</div>
            </div>
          ` : `
            <button class="btn" id="srsRevealBtn" style="margin-top:18px;">Показать перевод</button>
          `}
        </div>
        ${revealed ? `
          <div class="muted" style="text-align:center;margin:8px 0;">Насколько легко вспомнилось?</div>
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;">
            <button class="btn btn-secondary" id="srsAgain">Забыл<br/><span style="font-size:10px;opacity:0.75;">10 мин</span></button>
            <button class="btn btn-secondary" id="srsGood">Вспомнил<br/><span style="font-size:10px;opacity:0.75;">+1 коробка</span></button>
            <button class="btn" id="srsEasy">Легко<br/><span style="font-size:10px;opacity:0.85;">+2 коробки</span></button>
          </div>
        ` : ""}
      `;

      document.getElementById("srsSpeak").onclick = () => { ctx.trackListen(); window.AppBridge.speak(w.tt, w.ph, false); };
      document.getElementById("srsSlow").onclick = () => { ctx.trackListen(); window.AppBridge.speak(w.tt, w.ph, true); };

      if (!revealed) {
        document.getElementById("srsRevealBtn").onclick = () => { revealed = true; render(); };
      } else {
        const grade = (delta, failed) => {
          const cur = ctx.state.srs[k] || { box: 1, nextTs: Date.now() };
          const nextBox = failed ? 1 : Math.min(5, Math.max(1, cur.box + delta));
          ctx.state.srs[k] = { box: nextBox, nextTs: Date.now() + SRS_INTERVALS[nextBox - 1] };
          ctx.recordWordPracticed(w.tt);
          if (failed) {
            recordMistake(w.tt);
            window.AppBridge.sfxErr();
          } else {
            doneCount++;
            window.AppBridge.sfxOk();
          }
          ctx.saveState(false);
          idx++;
          revealed = false;
          render();
        };
        document.getElementById("srsAgain").onclick = () => grade(0, true);
        document.getElementById("srsGood").onclick = () => grade(1, false);
        document.getElementById("srsEasy").onclick = () => grade(2, false);
      }
    }
    render();
  }

  // =========================================================
  // 2. РАБОТА НАД ОШИБКАМИ
  // =========================================================
  function startMistakes() {
    const list = getMistakeWords();
    if (!list.length) {
      window.Mascot.say("Ошибок пока нет — отличная работа!", "happy", 3000);
      return;
    }

    openScreen("Работа над ошибками");
    let idx = 0;
    let fixed = 0;
    const allWords = ctx.getAllWordsFlat();

    function render() {
      const body = document.getElementById("trainerBody");
      if (idx >= list.length) {
        const gain = fixed * 5;
        ctx.state.xp += gain;
        window.Tamagotchi.rewardActivity("trainer");
        ctx.saveState(true);
        window.AppBridge.sfxWin();
        body.innerHTML = `
          <div class="card" style="text-align:center;padding:28px 16px;">
            <h2>Тренировка завершена</h2>
            <p class="muted">Проработано сложных слов: <b>${list.length}</b> • Исправлено полностью: <b>${fixed}</b>.</p>
            <div style="font-weight:800;color:var(--primary);font-size:18px;margin:12px 0;">+${gain} XP • +1 угощение</div>
            <button class="btn" id="trDoneBtn">Готово</button>
          </div>
        `;
        document.getElementById("trDoneBtn").onclick = closeScreen;
        return;
      }

      const target = list[idx];
      const opts = [target.ru];
      while (opts.length < 4) {
        const c = allWords[Math.floor(Math.random() * allWords.length)];
        if (c && !opts.includes(c.ru)) opts.push(c.ru);
      }
      opts.sort(() => Math.random() - 0.5);

      body.innerHTML = `
        <span class="step-tag">Сложное слово ${idx + 1} из ${list.length}</span>
        <div class="card" style="text-align:center;">
          <div class="word-tt" style="font-size:24px;">${target.tt}</div>
          ${ctx.state.showHints ? `<div class="word-trans" style="margin-top:4px;">[${target.ph}]</div>` : ""}
          <div style="margin-top:10px;"><button class="btn btn-secondary btn-small" id="errSpeak">${VOL_ICO} Прослушать</button></div>
        </div>
        <div id="errOpts"></div>
        <div id="errFb" class="feedback-box"></div>
        <button class="btn" id="errNext" style="display:none;margin-top:10px;">Дальше</button>
      `;

      document.getElementById("errSpeak").onclick = () => { ctx.trackListen(); window.AppBridge.speak(target.tt, target.ph, false); };
      const box = document.getElementById("errOpts");
      let locked = false;

      opts.forEach(opt => {
        const b = document.createElement("button");
        b.className = "opt-btn";
        b.textContent = opt;
        b.onclick = () => {
          if (locked) return;
          locked = true;
          const k = normKey(target.tt);
          const fb = document.getElementById("errFb");
          ctx.recordWordPracticed(target.tt);
          if (opt === target.ru) {
            b.classList.add("correct");
            const rec = ctx.state.mistakes[k] || { streak: 0 };
            rec.streak = (rec.streak || 0) + 1;
            if (rec.streak >= 2) {
              delete ctx.state.mistakes[k];
              fixed++;
              fb.className = "feedback-box ok";
              fb.textContent = "Верно! Слово исправлено и убрано из списка ошибок.";
            } else {
              ctx.state.mistakes[k] = rec;
              fb.className = "feedback-box ok";
              fb.textContent = "Верно! Ещё 1 правильный ответ — и слово будет закрыто.";
            }
            window.AppBridge.sfxOk();
          } else {
            b.classList.add("wrong");
            ctx.state.mistakes[k] = { streak: 0, ts: Date.now() };
            fb.className = "feedback-box err";
            fb.textContent = `Правильный перевод: ${target.ru}`;
            window.AppBridge.sfxErr();
          }
          ctx.saveState(false);
          document.getElementById("errNext").style.display = "inline-flex";
        };
        box.appendChild(b);
      });
      document.getElementById("errNext").onclick = () => { idx++; render(); };
    }
    render();
  }

  // =========================================================
  // 3. ПРАВОПИСАНИЕ / ДИКТАНТ (НАПИШИ СЛОВО)
  // =========================================================
  function startSpelling() {
    const pool = getPoolForPractice().filter(w => w.tt && !w.tt.includes(" ") && !w.tt.includes("!") && !w.tt.includes("?") && w.tt.length >= 2 && w.tt.length <= 12);
    const deck = pool.slice().sort(() => Math.random() - 0.5).slice(0, 7);
    if (!deck.length) return;

    openScreen("Письмо и диктант");
    let idx = 0;
    let okCount = 0;

    function render() {
      const body = document.getElementById("trainerBody");
      if (idx >= deck.length) {
        const gain = okCount * 4;
        ctx.state.xp += gain;
        ctx.state.dailyGames = (ctx.state.dailyGames || 0) + 1;
        window.Tamagotchi.rewardActivity("trainer");
        ctx.saveState(true);
        window.AppBridge.sfxWin();
        body.innerHTML = `
          <div class="card" style="text-align:center;padding:28px 16px;">
            <h2>Диктант завершён</h2>
            <p class="muted">Верно написано: <b>${okCount} из ${deck.length}</b>.</p>
            <div style="font-weight:800;color:var(--primary);font-size:18px;margin:12px 0;">+${gain} XP • +1 угощение</div>
            <button class="btn" id="trDoneBtn">Готово</button>
          </div>
        `;
        document.getElementById("trDoneBtn").onclick = closeScreen;
        return;
      }

      const w = deck[idx];
      body.innerHTML = `
        <span class="step-tag">Слово ${idx + 1} из ${deck.length}</span>
        <div class="card" style="text-align:center;">
          <div class="muted">Напиши по-татарски:</div>
          <h2 style="margin:8px 0 12px;font-size:22px;">${w.ru}</h2>
          <div style="display:flex;justify-content:center;gap:8px;">
            <button class="btn btn-secondary btn-small" id="spListen">${VOL_ICO} Прослушать</button>
            <button class="btn btn-secondary btn-small" id="spHint">Подсказка</button>
          </div>
        </div>
        <input id="spInput" class="input-field" autocomplete="off" autocorrect="off" autocapitalize="off" placeholder="Введи татарское слово..." style="font-size:16px;font-weight:700;text-align:center;" />
        <div class="tatar-kbd" style="justify-content:center;">
          <button class="kbd-key">ә</button><button class="kbd-key">ө</button><button class="kbd-key">ү</button>
          <button class="kbd-key">җ</button><button class="kbd-key">ң</button><button class="kbd-key">һ</button>
        </div>
        <button class="btn" id="spCheck">Проверить</button>
        <div id="spFb" class="feedback-box"></div>
        <button class="btn" id="spNext" style="display:none;margin-top:10px;">Дальше</button>
      `;

      const inp = document.getElementById("spInput");
      document.getElementById("spListen").onclick = () => { ctx.trackListen(); window.AppBridge.speak(w.tt, w.ph, false); };
      document.getElementById("spHint").onclick = () => {
        const target = w.tt;
        inp.value = target.slice(0, Math.min(target.length, (inp.value || "").length + 1));
        inp.focus();
      };
      body.querySelectorAll(".kbd-key").forEach(k => {
        k.onclick = () => { inp.value += k.textContent; inp.focus(); };
      });

      document.getElementById("spCheck").onclick = () => {
        const userVal = normKey(inp.value);
        const targetVal = normKey(w.tt);
        const fb = document.getElementById("spFb");
        ctx.recordWordPracticed(w.tt);
        if (userVal === targetVal) {
          okCount++;
          fb.className = "feedback-box ok";
          fb.textContent = `Верно: ${w.tt} (+4 XP)`;
          window.AppBridge.sfxOk();
          window.AppBridge.speak(w.tt, w.ph, false);
        } else {
          recordMistake(w.tt);
          fb.className = "feedback-box err";
          fb.textContent = `Правильное написание: ${w.tt} [${w.ph}]`;
          window.AppBridge.sfxErr();
        }
        ctx.saveState(false);
        document.getElementById("spCheck").style.display = "none";
        document.getElementById("spNext").style.display = "inline-flex";
      };
      document.getElementById("spNext").onclick = () => { idx++; render(); };
    }
    render();
  }

  // =========================================================
  // 4. СОБЕРИ СЛОВО ПО БУКВАМ (АНАГРАММА)
  // =========================================================
  function startAnagram() {
    const pool = getPoolForPractice().filter(w => w.tt && !w.tt.includes(" ") && !w.tt.includes("!") && !w.tt.includes("?") && w.tt.length >= 3 && w.tt.length <= 10);
    const deck = pool.slice().sort(() => Math.random() - 0.5).slice(0, 7);
    if (!deck.length) return;

    openScreen("Собери слово по буквам");
    let idx = 0;
    let okCount = 0;

    function render() {
      const body = document.getElementById("trainerBody");
      if (idx >= deck.length) {
        const gain = okCount * 3;
        ctx.state.xp += gain;
        ctx.state.dailyGames = (ctx.state.dailyGames || 0) + 1;
        window.Tamagotchi.rewardActivity("trainer");
        ctx.saveState(true);
        window.AppBridge.sfxWin();
        body.innerHTML = `
          <div class="card" style="text-align:center;padding:28px 16px;">
            <h2>Все слова собраны</h2>
            <p class="muted">Собрано без ошибок: <b>${okCount} из ${deck.length}</b>.</p>
            <div style="font-weight:800;color:var(--primary);font-size:18px;margin:12px 0;">+${gain} XP • +1 угощение</div>
            <button class="btn" id="trDoneBtn">Готово</button>
          </div>
        `;
        document.getElementById("trDoneBtn").onclick = closeScreen;
        return;
      }

      const w = deck[idx];
      const letters = Array.from(w.tt.toLowerCase());
      const scrambled = letters.map((ch, i) => ({ ch, i })).sort(() => Math.random() - 0.5);
      const chosen = [];

      body.innerHTML = `
        <span class="step-tag">Слово ${idx + 1} из ${deck.length}</span>
        <div class="card" style="text-align:center;">
          <div class="muted">Собери татарское слово:</div>
          <h2 style="margin:6px 0 10px;">${w.ru}</h2>
          <button class="btn btn-secondary btn-small" id="anSpeak">${VOL_ICO} Прослушать</button>
        </div>
        <div class="answer-zone" id="anZone" style="justify-content:center;"></div>
        <div class="chips-pool" id="anPool" style="justify-content:center;"></div>
        <button class="btn" id="anCheck">Проверить</button>
        <div id="anFb" class="feedback-box"></div>
        <button class="btn" id="anNext" style="display:none;margin-top:10px;">Дальше</button>
      `;

      document.getElementById("anSpeak").onclick = () => { ctx.trackListen(); window.AppBridge.speak(w.tt, w.ph, false); };
      const zone = document.getElementById("anZone");
      const poolEl = document.getElementById("anPool");

      function redraw() {
        zone.innerHTML = "";
        chosen.forEach((item, pos) => {
          const b = document.createElement("button");
          b.className = "chip";
          b.textContent = item.ch;
          b.onclick = () => { chosen.splice(pos, 1); redraw(); };
          zone.appendChild(b);
        });
        poolEl.innerHTML = "";
        scrambled.forEach(item => {
          const used = chosen.some(c => c.i === item.i);
          const b = document.createElement("button");
          b.className = "chip" + (used ? " used" : "");
          b.textContent = item.ch;
          b.onclick = () => { chosen.push(item); redraw(); };
          poolEl.appendChild(b);
        });
      }
      redraw();

      document.getElementById("anCheck").onclick = () => {
        const res = chosen.map(c => c.ch).join("");
        const fb = document.getElementById("anFb");
        ctx.recordWordPracticed(w.tt);
        if (res === w.tt.toLowerCase()) {
          okCount++;
          fb.className = "feedback-box ok";
          fb.textContent = `Верно: ${w.tt}`;
          window.AppBridge.sfxOk();
          window.AppBridge.speak(w.tt, w.ph, false);
        } else {
          recordMistake(w.tt);
          fb.className = "feedback-box err";
          fb.textContent = `Правильное слово: ${w.tt}`;
          window.AppBridge.sfxErr();
        }
        ctx.saveState(false);
        document.getElementById("anCheck").style.display = "none";
        document.getElementById("anNext").style.display = "inline-flex";
      };
      document.getElementById("anNext").onclick = () => { idx++; render(); };
    }
    render();
  }

  // =========================================================
  // 5. ИНТЕРАКТИВНЫЕ ДИАЛОГИ (6 СИТУАЦИЙ)
  // =========================================================
  function startDialogues() {
    openScreen("Диалоги");
    const body = document.getElementById("trainerBody");
    body.innerHTML = `<p class="muted" style="margin:0 0 12px;">Выбери ситуацию, чтобы потренировать живое общение с озвучкой:</p>`;
    window.TATAR_EXTRA.dialogues.forEach(dlg => {
      const card = document.createElement("div");
      card.className = "lesson-card";
      card.innerHTML = `
        <div class="lesson-icon">${dlg.level}</div>
        <div class="lesson-info">
          <div class="lesson-title">${dlg.title}</div>
          <div class="lesson-desc">${dlg.desc}</div>
        </div>
      `;
      card.onclick = () => runDialogue(dlg);
      body.appendChild(card);
    });
  }

  function runDialogue(dlg) {
    let stepIdx = 0;
    const history = [];

    function render() {
      const body = document.getElementById("trainerBody");
      if (stepIdx >= dlg.steps.length) {
        ctx.state.xp += 20;
        ctx.state.dailyGames = (ctx.state.dailyGames || 0) + 1;
        window.Tamagotchi.rewardActivity("trainer");
        ctx.saveState(true);
        window.AppBridge.sfxWin();
        body.innerHTML = `
          <div class="card" style="text-align:center;padding:28px 16px;">
            <h2>Диалог завершён</h2>
            <p class="muted">«${dlg.title}» успешно пройден.</p>
            <div style="font-weight:800;color:var(--primary);font-size:18px;margin:12px 0;">+20 XP • +1 угощение</div>
            <button class="btn" id="dlgBackList">К списку диалогов</button>
          </div>
        `;
        document.getElementById("dlgBackList").onclick = startDialogues;
        return;
      }

      const st = dlg.steps[stepIdx];
      body.innerHTML = `
        <span class="step-tag">${dlg.title} • Реплика ${stepIdx + 1}/${dlg.steps.length}</span>
        <div id="dlgChat"></div>
        <div class="card" style="background:var(--primary-container);border-color:var(--primary);">
          <div class="muted" style="font-size:11px;font-weight:800;color:var(--on-primary-container);">${st.speaker}</div>
          <div class="word-tt" style="margin-top:4px;">${st.tt}</div>
          ${ctx.state.showHints ? `<div class="muted" style="font-size:12px;margin-top:2px;">[${st.ph}]</div>` : ""}
          <div class="word-ru" style="margin-top:4px;">${st.ru}</div>
          <button class="btn btn-secondary btn-small" id="dlgSpeakBtn" style="margin-top:8px;background:var(--surface);">${VOL_ICO} Прослушать</button>
        </div>
        <div class="muted" style="margin:10px 0 8px;font-weight:700;">Выбери свой ответ:</div>
        <div id="dlgOpts"></div>
        <div id="dlgFb" class="feedback-box"></div>
      `;

      const chat = document.getElementById("dlgChat");
      history.forEach(h => {
        const line = document.createElement("div");
        line.className = "muted";
        line.style.cssText = "padding:6px 10px;margin-bottom:6px;background:var(--surface-variant);border-radius:12px;font-size:12px;";
        line.innerHTML = `<b>${h.who}:</b> ${h.text}`;
        chat.appendChild(line);
      });

      document.getElementById("dlgSpeakBtn").onclick = () => { ctx.trackListen(); window.AppBridge.speak(st.tt, st.ph, false); };
      window.AppBridge.speak(st.tt, st.ph, false);

      const optsBox = document.getElementById("dlgOpts");
      const shuffled = st.opts.slice().sort(() => Math.random() - 0.5);
      let locked = false;
      shuffled.forEach(o => {
        const b = document.createElement("button");
        b.className = "opt-btn";
        b.innerHTML = `<div>${o.tt}</div><div class="muted" style="font-size:12px;font-weight:500;margin-top:2px;">${o.ru}</div>`;
        b.onclick = () => {
          if (locked) return;
          const fb = document.getElementById("dlgFb");
          if (o.ok) {
            locked = true;
            b.classList.add("correct");
            fb.className = "feedback-box ok";
            fb.textContent = "Отличный ответ!";
            window.AppBridge.sfxOk();
            window.AppBridge.speak(o.tt, o.tt, false);
            history.push({ who: st.speaker, text: st.tt });
            history.push({ who: "Ты", text: o.tt });
            setTimeout(() => { stepIdx++; render(); }, 1050);
          } else {
            b.classList.add("wrong");
            fb.className = "feedback-box err";
            fb.textContent = "Эта фраза не подходит по смыслу, попробуй другую.";
            window.AppBridge.sfxErr();
          }
        };
        optsBox.appendChild(b);
      });
    }
    render();
  }

  // =========================================================
  // 6. ТРЕНАЖЁР ГАРМОНИИ ГЛАСНЫХ (СИНГАРМОНИЗМ)
  // =========================================================
  function startHarmony() {
    const deck = window.TATAR_EXTRA.harmonyDrills.slice().sort(() => Math.random() - 0.5).slice(0, 8);
    openScreen("Тренажёр гармонии гласных");
    let idx = 0;
    let okCount = 0;

    function render() {
      const body = document.getElementById("trainerBody");
      if (idx >= deck.length) {
        const gain = okCount * 3;
        ctx.state.xp += gain;
        ctx.state.dailyGames = (ctx.state.dailyGames || 0) + 1;
        window.Tamagotchi.rewardActivity("trainer");
        ctx.saveState(true);
        window.AppBridge.sfxWin();
        body.innerHTML = `
          <div class="card" style="text-align:center;padding:28px 16px;">
            <h2>Тренировка завершена</h2>
            <p class="muted">Верных окончаний: <b>${okCount} из ${deck.length}</b>.</p>
            <div style="font-weight:800;color:var(--primary);font-size:18px;margin:12px 0;">+${gain} XP • +1 угощение</div>
            <button class="btn" id="trDoneBtn">Готово</button>
          </div>
        `;
        document.getElementById("trDoneBtn").onclick = closeScreen;
        return;
      }

      const d = deck[idx];
      body.innerHTML = `
        <span class="step-tag">Задание ${idx + 1} из ${deck.length}</span>
        <div class="card" style="text-align:center;">
          <div class="muted">${d.task}</div>
          <div class="word-tt" style="font-size:26px;margin:10px 0 4px;">${d.root} + <span style="color:var(--primary);">___</span></div>
          <div class="word-ru">(${d.ru})</div>
        </div>
        <div id="harOpts"></div>
        <div id="harFb" class="feedback-box"></div>
        <button class="btn" id="harNext" style="display:none;margin-top:10px;">Дальше</button>
      `;

      const box = document.getElementById("harOpts");
      let locked = false;
      d.opts.forEach((opt, i) => {
        const b = document.createElement("button");
        b.className = "opt-btn";
        b.textContent = `${d.root}${opt.replace("-", "")}   (${opt})`;
        b.onclick = () => {
          if (locked) return;
          locked = true;
          const fb = document.getElementById("harFb");
          if (i === d.ans) {
            b.classList.add("correct");
            okCount++;
            fb.className = "feedback-box ok";
            fb.textContent = `Верно: ${d.full}. ${d.explain}`;
            window.AppBridge.sfxOk();
            window.AppBridge.speak(d.full, d.full, false);
          } else {
            b.classList.add("wrong");
            box.children[d.ans].classList.add("correct");
            fb.className = "feedback-box err";
            fb.textContent = `Правильно: ${d.full}. ${d.explain}`;
            window.AppBridge.sfxErr();
          }
          document.getElementById("harNext").style.display = "inline-flex";
        };
        box.appendChild(b);
      });
      document.getElementById("harNext").onclick = () => { idx++; render(); };
    }
    render();
  }

  // =========================================================
  // 7. МИНИ-ТЕКСТЫ ДЛЯ ЧТЕНИЯ С ПЕРЕВОДОМ ПО НАЖАТИЮ
  // =========================================================
  function startReading() {
    openScreen("Чтение мини-текстов");
    const body = document.getElementById("trainerBody");
    body.innerHTML = `<p class="muted" style="margin:0 0 12px;">Выбери текст. Внутри можно нажать на любое предложение, чтобы услышать его и открыть перевод.</p>`;
    window.TATAR_EXTRA.readings.forEach(r => {
      const card = document.createElement("div");
      card.className = "lesson-card";
      card.innerHTML = `
        <div class="lesson-icon">${r.level}</div>
        <div class="lesson-info">
          <div class="lesson-title">${r.title}</div>
          <div class="lesson-desc">${r.lines.length} предложений</div>
        </div>
      `;
      card.onclick = () => openReadingText(r);
      body.appendChild(card);
    });
  }

  function openReadingText(r) {
    const body = document.getElementById("trainerBody");
    body.innerHTML = `
      <span class="step-tag">Уровень ${r.level}</span>
      <h2 style="margin:0 0 8px;">${r.title}</h2>
      <p class="muted" style="margin:0 0 12px;">Нажми на предложение — оно озвучится и покажет перевод.</p>
      <div id="readLines"></div>
      <button class="btn" id="readFinishBtn" style="margin-top:12px;">Прочитано (+15 XP)</button>
      <button class="btn btn-secondary" id="readBackBtn" style="margin-top:8px;">К списку текстов</button>
    `;

    const box = document.getElementById("readLines");
    r.lines.forEach(line => {
      const card = document.createElement("div");
      card.className = "card";
      card.style.cursor = "pointer";
      card.innerHTML = `
        <div class="word-tt" style="font-size:16px;line-height:1.45;">${line.tt}</div>
        ${ctx.state.showHints ? `<div class="muted" style="font-size:11.5px;margin-top:3px;">[${line.ph}]</div>` : ""}
        <div class="read-ru" style="display:none;margin-top:8px;padding-top:8px;border-top:1px solid var(--border);color:var(--primary);font-weight:700;font-size:13.5px;">${line.ru}</div>
      `;
      card.onclick = () => {
        const ruEl = card.querySelector(".read-ru");
        ruEl.style.display = ruEl.style.display === "none" ? "block" : "none";
        ctx.trackListen();
        window.AppBridge.speak(line.tt, line.ph, false);
      };
      box.appendChild(card);
    });

    document.getElementById("readFinishBtn").onclick = () => {
      ctx.state.xp += 15;
      window.Tamagotchi.rewardActivity("trainer");
      ctx.saveState(true);
      window.AppBridge.sfxWin();
      window.Mascot.proud("Отличное чтение (+15 XP).");
      startReading();
    };
    document.getElementById("readBackBtn").onclick = startReading;
  }

  return {
    init(appCtx) {
      ctx = appCtx;
      ensureData(ctx.state);
    },
    enqueueSrs,
    recordMistake,
    getDueSrsWords,
    getMistakeWords,
    closeScreen,
    startSrs,
    startMistakes,
    startSpelling,
    startAnagram,
    startDialogues,
    startHarmony,
    startReading
  };
})();
