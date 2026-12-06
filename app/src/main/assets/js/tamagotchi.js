window.Tamagotchi = (function () {
  let ctx = null;

  function ensurePet(s) {
    if (!s.pet || typeof s.pet !== "object") {
      s.pet = {
        name: "Алмаз",
        hunger: 80,
        mood: 85,
        energy: 85,
        food: 3,
        carePoints: 0,
        sleeping: false,
        lastTickTs: Date.now(),
        lastPetTs: 0
      };
    }
    if (typeof s.pet.sleeping !== "boolean") s.pet.sleeping = false;
    return s.pet;
  }

  function applyDecay() {
    if (!ctx) return;
    const p = ensurePet(ctx.state);
    const now = Date.now();
    const hours = Math.max(0, (now - (p.lastTickTs || now)) / 3600000);
    if (hours >= 0.15) {
      if (p.sleeping) {
        p.energy = Math.min(100, Math.round(p.energy + hours * 14));
        p.hunger = Math.max(15, Math.round(p.hunger - hours * 1.1));
        if (p.energy >= 100 && hours >= 6) {
          p.sleeping = false;
        }
      } else {
        p.hunger = Math.max(10, Math.round(p.hunger - hours * 2.4));
        p.mood   = Math.max(15, Math.round(p.mood   - hours * 2.0));
        p.energy = Math.max(15, Math.round(p.energy - hours * 1.8));
      }
      p.lastTickTs = now;
    }
    syncDockMood();
  }

  function getStage(carePoints) {
    const stages = window.TATAR_EXTRA.petStages;
    let cur = stages[0];
    for (const st of stages) {
      if ((carePoints || 0) >= st.reqCare) cur = st;
    }
    return cur;
  }

  function getBaseMood() {
    if (!ctx) return "neutral";
    const p = ensurePet(ctx.state);
    if (p.sleeping) return "sleepy";
    if (p.hunger <= 30) return "hungry";
    if (p.energy <= 30) return "sleepy";
    if (p.mood >= 80 && p.hunger >= 70) return "happy";
    return "neutral";
  }

  function getSceneMode(p) {
    if (p && p.sleeping) return "night";
    const h = new Date().getHours();
    if (h >= 5 && h < 11) return "morning";
    if (h >= 11 && h < 18) return "day";
    if (h >= 18 && h < 22) return "evening";
    return "night";
  }

  function buildSceneSvg(mode, isSleeping) {
    const isNight = mode === "night";
    const sky = isNight
      ? `<linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0B132B"/><stop offset="100%" stop-color="#1C2541"/></linearGradient>`
      : mode === "evening"
        ? `<linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#312E81"/><stop offset="60%" stop-color="#C2410C"/><stop offset="100%" stop-color="#F59E0B"/></linearGradient>`
        : mode === "morning"
          ? `<linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0E7490"/><stop offset="65%" stop-color="#38BDF8"/><stop offset="100%" stop-color="#FDE68A"/></linearGradient>`
          : `<linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0F766E"/><stop offset="65%" stop-color="#2DD4BF"/><stop offset="100%" stop-color="#CCFBF1"/></linearGradient>`;

    const hillBack = isNight ? "#1E293B" : mode === "evening" ? "#431407" : "#0F766E";
    const hillFront = isNight ? "#0F172A" : mode === "evening" ? "#292524" : "#115E59";
    const towerFill = isNight ? "#334155" : mode === "evening" ? "#7C2D12" : "#0D9488";
    const winGlow = isNight ? `<rect x="255" y="54" width="4" height="6" rx="1" fill="#FDE047"/><rect x="263" y="54" width="4" height="6" rx="1" fill="#FDE047"/><rect x="288" y="64" width="4" height="5" rx="1" fill="#FDE047"/>` : "";

    const celestial = isNight
      ? `<path d="M44 20 A11 11 0 1 0 58 34 A8.5 8.5 0 1 1 44 20 Z" fill="#FDE68A"/>
         <circle cx="88" cy="18" r="1.4" fill="#FFFFFF" opacity="0.85"/>
         <circle cx="132" cy="26" r="1.2" fill="#FFFFFF" opacity="0.7"/>
         <circle cx="192" cy="16" r="1.5" fill="#FDE68A" opacity="0.9"/>
         <circle cx="228" cy="28" r="1.1" fill="#FFFFFF" opacity="0.65"/>
         <circle cx="298" cy="20" r="1.3" fill="#FFFFFF" opacity="0.8"/>`
      : mode === "evening"
        ? `<circle cx="52" cy="46" r="16" fill="#FDE047" opacity="0.9"/>
           <ellipse cx="140" cy="26" rx="22" ry="6" fill="#FFFFFF" opacity="0.22"/>
           <ellipse cx="220" cy="20" rx="18" ry="5" fill="#FFFFFF" opacity="0.18"/>`
        : `<circle cx="50" cy="26" r="12" fill="#FDE047" opacity="0.95"/>
           <ellipse cx="130" cy="24" rx="22" ry="7" fill="#FFFFFF" opacity="0.38"/>
           <ellipse cx="218" cy="19" rx="18" ry="6" fill="#FFFFFF" opacity="0.32"/>`;

    const sleepBed = isSleeping
      ? `<rect x="12" y="84" width="76" height="10" rx="5" fill="#334155" opacity="0.75"/>`
      : "";

    return `<svg class="pet-scene-svg" viewBox="0 0 320 100" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
      <defs>${sky}</defs>
      <rect width="320" height="100" fill="url(#skyG)"/>
      ${celestial}
      <!-- Силуэт Казани (башня и купол) -->
      <path d="M248 76 L248 48 L254 48 L254 38 L259 28 L264 38 L264 48 L272 48 L272 76 Z" fill="${towerFill}" opacity="0.85"/>
      <path d="M278 76 L278 58 Q290 46 302 58 L302 76 Z" fill="${towerFill}" opacity="0.75"/>
      <rect x="289" y="42" width="2" height="10" fill="${towerFill}" opacity="0.85"/>
      ${winGlow}
      <!-- Мягкие холмы -->
      <path d="M0 78 Q80 56 170 74 T320 68 L320 100 L0 100 Z" fill="${hillBack}" opacity="0.85"/>
      <path d="M0 86 Q105 70 210 86 T320 82 L320 100 L0 100 Z" fill="${hillFront}"/>
      ${sleepBed}
    </svg>`;
  }

  function getStatusLine(p) {
    if (p.sleeping) return "Спит и восстанавливает энергию... zZz";
    if (p.hunger <= 30) return "Проголодался — пройди урок или покорми меня.";
    if (p.energy <= 30) return "Немного устал — уложи меня спать или повтори пару слов.";
    if (p.mood <= 40)   return "Скучаю по занятиям. Сыграем в тренажёр?";
    if (p.hunger >= 85 && p.mood >= 85) return "Кәеф бик яхшы! Полный сил и готов учить татарский.";
    return "Всё хорошо! Каждый урок и новое слово делают меня сильнее.";
  }

  function syncDockMood() {
    if (window.Mascot) {
      window.Mascot.setEmotion(getBaseMood());
    }
  }

  function toggleSleep() {
    if (!ctx) return;
    applyDecay();
    const p = ensurePet(ctx.state);
    p.sleeping = !p.sleeping;
    p.lastTickTs = Date.now();
    ctx.saveState(false);
    syncDockMood();
    renderMiniCard();
    if (document.getElementById("petScreen")?.classList.contains("open")) {
      renderRoom();
    }
    window.AppBridge.sfxOk();
    if (window.Mascot) {
      window.Mascot.say(
        p.sleeping ? "Тыныч йокы! Отдохну и восстановлю силы." : "Хәерле көн! Я проснулся и готов учиться.",
        p.sleeping ? "sleepy" : "happy",
        2600
      );
    }
  }

  function rewardActivity(type) {
    if (!ctx) return;
    applyDecay();
    const p = ensurePet(ctx.state);
    if (type === "lesson") {
      p.food += 3;
      p.energy = Math.min(100, p.energy + 22);
      p.mood = Math.min(100, p.mood + 18);
      p.carePoints += 8;
    } else if (type === "trainer") {
      p.food += 1;
      p.mood = Math.min(100, p.mood + 12);
      p.energy = Math.min(100, p.energy + 8);
      p.carePoints += 3;
    } else if (type === "word") {
      p.energy = Math.min(100, p.energy + 2);
      p.mood = Math.min(100, p.mood + 2);
      p.carePoints += 1;
      if (p.carePoints % 5 === 0) p.food += 1;
    }
    p.lastTickTs = Date.now();
    syncDockMood();
    renderMiniCard();
  }

  function renderMiniCard() {
    const slot = document.getElementById("petMiniCard");
    if (!slot || !ctx) return;
    applyDecay();
    const p = ensurePet(ctx.state);
    const st = getStage(p.carePoints);
    const mood = getBaseMood();
    const sceneMode = getSceneMode(p);

    slot.innerHTML = `
      <div class="pet-mini-stage">
        ${buildSceneSvg(sceneMode, p.sleeping)}
        <div class="pet-mini-stage-content">
          <div class="pet-mini-avatar ${p.sleeping ? "sleeping" : ""}">${window.Mascot.buildSvg(mood)}</div>
          <div class="pet-mini-meta">
            <div class="pet-mini-name">${p.name} · ${st.name}</div>
            <div class="pet-mini-treats">${p.sleeping ? "Спит (энергия +)" : `Угощения: <b>${p.food}</b>`}</div>
          </div>
          <div class="pet-mini-actions">
            <button class="pet-stage-btn" id="petQuickSleepBtn">${p.sleeping ? "Разбудить" : "Сон"}</button>
            <button class="pet-stage-btn primary" id="openPetFromHomeBtn">Уход</button>
          </div>
        </div>
      </div>
      <div class="pet-mini-bars three">
        <div class="pet-mini-bar">
          <div class="pet-mini-bar-head"><span>Сытость</span><b>${p.hunger}%</b></div>
          <div class="pet-mini-track"><div class="pet-mini-fill" style="width:${p.hunger}%"></div></div>
        </div>
        <div class="pet-mini-bar">
          <div class="pet-mini-bar-head"><span>Настроение</span><b>${p.mood}%</b></div>
          <div class="pet-mini-track"><div class="pet-mini-fill mood" style="width:${p.mood}%"></div></div>
        </div>
        <div class="pet-mini-bar">
          <div class="pet-mini-bar-head"><span>Энергия</span><b>${p.energy}%</b></div>
          <div class="pet-mini-track"><div class="pet-mini-fill energy" style="width:${p.energy}%"></div></div>
        </div>
      </div>
    `;
    document.getElementById("openPetFromHomeBtn").onclick = openRoom;
    document.getElementById("petQuickSleepBtn").onclick = toggleSleep;
  }

  function openRoom() {
    if (!ctx) return;
    applyDecay();
    document.getElementById("petScreen").classList.add("open");
    renderRoom();
  }

  function closeRoom() {
    document.getElementById("petScreen").classList.remove("open");
    syncDockMood();
    renderMiniCard();
  }

  function renderRoom() {
    const body = document.getElementById("petBody");
    if (!body || !ctx) return;
    const p = ensurePet(ctx.state);
    const st = getStage(p.carePoints);
    const stages = window.TATAR_EXTRA.petStages;
    const nextStage = stages.find(x => x.reqCare > p.carePoints);
    const mood = getBaseMood();
    const sceneMode = getSceneMode(p);
    const canPet = !p.sleeping && (Date.now() - (p.lastPetTs || 0)) > 60000;

    body.innerHTML = `
      <div class="card" style="text-align:center;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <span class="road-badge" style="margin:0;">Ур. ${st.level} • ${st.name} (${st.ru})</span>
          <span class="pill-xp">Угощения: ${p.food}</span>
        </div>

        <div class="pet-room-stage">
          ${buildSceneSvg(sceneMode, p.sleeping)}
          <div id="petRoomAvatar" class="pet-room-avatar ${p.sleeping ? "sleeping" : ""}">${window.Mascot.buildSvg(mood)}</div>
        </div>

        <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-top:8px;">
          <h2 style="margin:0;">${p.name}</h2>
          <button class="btn btn-ghost btn-small" id="renamePetBtn" style="padding:4px 8px;font-size:12px;">Изменить имя</button>
        </div>
        <p class="muted" id="petStatusMsg" style="margin:4px 0 14px;">${getStatusLine(p)}</p>

        <div class="pet-bars">
          <div class="pet-bar-row">
            <span>Сытость</span>
            <div class="progress-track"><div class="progress-fill" style="width:${p.hunger}%"></div></div>
            <b>${p.hunger}%</b>
          </div>
          <div class="pet-bar-row">
            <span>Настроение</span>
            <div class="progress-track"><div class="progress-fill" style="width:${p.mood}%;background:var(--gold-light)"></div></div>
            <b>${p.mood}%</b>
          </div>
          <div class="pet-bar-row">
            <span>Энергия</span>
            <div class="progress-track"><div class="progress-fill" style="width:${p.energy}%;background:var(--primary-light)"></div></div>
            <b>${p.energy}%</b>
          </div>
        </div>

        <div class="muted" style="margin-top:10px;font-size:12px;">
          ${nextStage ? `До звания «${nextStage.name}»: ${nextStage.reqCare - p.carePoints} заботы` : "Достигнута максимальная ступень развития."}
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px;">
          <button class="btn btn-secondary" id="petSleepRoomBtn">${p.sleeping ? "Разбудить" : "Уложить спать"}</button>
          <button class="btn btn-secondary" id="petStrokeBtn">${p.sleeping ? "Спит..." : (canPet ? "Погладить (+10)" : "Доволен")}</button>
        </div>
        <button class="btn" id="petPlayBtn" style="margin-top:8px;">Сыграть (+энергия)</button>
      </div>

      <div class="card">
        <h3>Покормить татарской кухней</h3>
        <p class="muted" style="margin:0 0 10px;">Угощения выдаются за прохождение уроков (+3), тренажёров (+1) и изучение новых слов.</p>
        <div id="petFoodList"></div>
      </div>
    `;

    document.getElementById("renamePetBtn").onclick = openRenameModal;
    document.getElementById("petSleepRoomBtn").onclick = toggleSleep;

    document.getElementById("petStrokeBtn").onclick = () => {
      if (p.sleeping) {
        document.getElementById("petStatusMsg").textContent = "Тсс, он спит. Сначала разбуди его.";
        return;
      }
      if ((Date.now() - (p.lastPetTs || 0)) <= 60000) {
        document.getElementById("petStatusMsg").textContent = "Я уже доволен! Пройди пару слов или покорми меня.";
        return;
      }
      p.lastPetTs = Date.now();
      p.mood = Math.min(100, p.mood + 10);
      p.carePoints += 1;
      ctx.saveState(false);
      window.AppBridge.sfxOk();
      const av = document.getElementById("petRoomAvatar");
      if (av) av.innerHTML = window.Mascot.buildSvg("happy");
      document.getElementById("petStatusMsg").textContent = "Рәхмәт! Мне очень приятно.";
      setTimeout(renderRoom, 900);
    };

    document.getElementById("petPlayBtn").onclick = () => {
      if (p.sleeping) {
        p.sleeping = false;
        ctx.saveState(false);
      }
      closeRoom();
      if (window.Trainers) window.Trainers.startAnagram();
    };

    const foodList = document.getElementById("petFoodList");
    window.TATAR_EXTRA.petFoods.forEach(f => {
      const canBuy = p.food >= f.cost && !p.sleeping;
      const row = document.createElement("div");
      row.className = "word-row";
      row.innerHTML = `
        <div>
          <div class="word-tt" style="font-size:15px;">${f.name}</div>
          <div class="word-ru">Сытость +${f.hunger} • Настроение +${f.mood}</div>
        </div>
        <button class="btn ${canBuy ? "" : "btn-ghost"} btn-small" style="flex-shrink:0;white-space:nowrap;" ${canBuy ? "" : "disabled"}>
          Дать (${f.cost})
        </button>
      `;
      row.querySelector("button").onclick = () => {
        if (p.food < f.cost || p.sleeping) return;
        p.food -= f.cost;
        p.hunger = Math.min(100, p.hunger + f.hunger);
        p.mood = Math.min(100, p.mood + f.mood);
        p.energy = Math.min(100, p.energy + f.energy);
        p.carePoints += f.cost * 2;
        p.lastTickTs = Date.now();
        ctx.saveState(false);
        window.AppBridge.sfxWin();
        window.AppBridge.speak(f.reply, f.reply, false);
        const av = document.getElementById("petRoomAvatar");
        if (av) av.innerHTML = window.Mascot.buildSvg("proud");
        document.getElementById("petStatusMsg").textContent = f.reply;
        setTimeout(() => { renderRoom(); renderMiniCard(); }, 1100);
      };
      foodList.appendChild(row);
    });
  }

  function openRenameModal() {
    if (!ctx) return;
    const p = ensurePet(ctx.state);
    const modal = document.getElementById("renamePetModal");
    const inp = document.getElementById("renamePetInput");
    if (!modal || !inp) return;
    inp.value = p.name || "Алмаз";
    modal.classList.add("open");
    setTimeout(() => { inp.focus(); inp.select(); }, 60);

    document.querySelectorAll("#renamePetKbd .kbd-key").forEach(k => {
      k.onclick = () => {
        if ((inp.value || "").length < 18) {
          inp.value += k.textContent;
          inp.focus();
        }
      };
    });

    document.getElementById("renamePetCancelBtn").onclick = closeRenameModal;
    modal.onclick = (e) => { if (e.target === modal) closeRenameModal(); };
    document.getElementById("renamePetSaveBtn").onclick = () => {
      const val = (inp.value || "").trim().slice(0, 18);
      if (!val) return;
      p.name = val;
      ctx.saveState(false);
      closeRenameModal();
      renderRoom();
      renderMiniCard();
      window.AppBridge.sfxOk();
    };
  }

  function closeRenameModal() {
    const modal = document.getElementById("renamePetModal");
    if (modal) modal.classList.remove("open");
  }

  return {
    init(appCtx) {
      ctx = appCtx;
      ensurePet(ctx.state);
      applyDecay();
      renderMiniCard();
    },
    applyDecay,
    getBaseMood,
    toggleSleep,
    rewardActivity,
    renderMiniCard,
    openRoom,
    closeRoom,
    openRenameModal,
    closeRenameModal
  };
})();
