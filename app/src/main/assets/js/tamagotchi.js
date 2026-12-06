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
        lastTickTs: Date.now(),
        lastPetTs: 0
      };
    }
    return s.pet;
  }

  function applyDecay() {
    if (!ctx) return;
    const p = ensurePet(ctx.state);
    const now = Date.now();
    const hours = Math.max(0, (now - (p.lastTickTs || now)) / 3600000);
    if (hours >= 0.25) {
      p.hunger = Math.max(10, Math.round(p.hunger - hours * 2.4));
      p.mood   = Math.max(15, Math.round(p.mood   - hours * 2.0));
      p.energy = Math.max(15, Math.round(p.energy - hours * 1.8));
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
    if (p.hunger <= 30) return "hungry";
    if (p.energy <= 30) return "sleepy";
    if (p.mood >= 80 && p.hunger >= 70) return "happy";
    return "neutral";
  }

  function getStatusLine(p) {
    if (p.hunger <= 30) return "Проголодался — пройди урок или покорми меня.";
    if (p.energy <= 30) return "Немного устал — давай повторим пару слов.";
    if (p.mood <= 40)   return "Скучаю по занятиям. Сыграем в тренажёр?";
    if (p.hunger >= 85 && p.mood >= 85) return "Кәеф бик яхшы! Полный сил и готов учить татарский.";
    return "Всё хорошо! Каждый урок и новое слово делают меня сильнее.";
  }

  function syncDockMood() {
    if (window.Mascot) {
      window.Mascot.setEmotion(getBaseMood());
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

    slot.innerHTML = `
      <div class="pet-mini-top">
        <div class="pet-mini-avatar">${window.Mascot.buildSvg(mood)}</div>
        <div class="pet-mini-meta">
          <div class="pet-mini-name">${p.name} · ${st.name}</div>
          <div class="pet-mini-treats">Угощения: <b>${p.food}</b></div>
        </div>
        <button class="btn btn-secondary btn-small" id="openPetFromHomeBtn" style="flex-shrink:0;white-space:nowrap;">Уход</button>
      </div>
      <div class="pet-mini-bars">
        <div class="pet-mini-bar">
          <div class="pet-mini-bar-head"><span>Сытость</span><b>${p.hunger}%</b></div>
          <div class="pet-mini-track"><div class="pet-mini-fill" style="width:${p.hunger}%"></div></div>
        </div>
        <div class="pet-mini-bar">
          <div class="pet-mini-bar-head"><span>Настроение</span><b>${p.mood}%</b></div>
          <div class="pet-mini-track"><div class="pet-mini-fill mood" style="width:${p.mood}%"></div></div>
        </div>
      </div>
    `;
    document.getElementById("openPetFromHomeBtn").onclick = openRoom;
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
    const canPet = (Date.now() - (p.lastPetTs || 0)) > 60000;

    body.innerHTML = `
      <div class="card" style="text-align:center;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span class="road-badge" style="margin:0;">Ур. ${st.level} • ${st.name} (${st.ru})</span>
          <span class="pill-xp">Угощения: ${p.food}</span>
        </div>

        <div id="petRoomAvatar" class="pet-room-avatar">${window.Mascot.buildSvg(mood)}</div>

        <div style="display:flex;align-items:center;justify-content:center;gap:8px;margin-top:4px;">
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
          <button class="btn btn-secondary" id="petStrokeBtn">${canPet ? "Погладить (+10)" : "Доволен"}</button>
          <button class="btn" id="petPlayBtn">Сыграть (+энергия)</button>
        </div>
      </div>

      <div class="card">
        <h3>Покормить татарской кухней</h3>
        <p class="muted" style="margin:0 0 10px;">Угощения выдаются за прохождение уроков (+3), тренажёров (+1) и изучение новых слов.</p>
        <div id="petFoodList"></div>
      </div>
    `;

    document.getElementById("renamePetBtn").onclick = openRenameModal;

    document.getElementById("petStrokeBtn").onclick = () => {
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
      closeRoom();
      if (window.Trainers) window.Trainers.startAnagram();
    };

    const foodList = document.getElementById("petFoodList");
    window.TATAR_EXTRA.petFoods.forEach(f => {
      const canBuy = p.food >= f.cost;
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
        if (p.food < f.cost) return;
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
    rewardActivity,
    renderMiniCard,
    openRoom,
    closeRoom,
    openRenameModal,
    closeRenameModal
  };
})();
