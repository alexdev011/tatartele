window.Mascot = (function () {
  let bubbleTimer = null;
  let emotionTimer = null;
  let isTucked = false;
  let currentHat = { main: "#0F766E", trim: "#F59E0B" };
  let currentMood = "neutral";

  const TIPS = [
    "Нажимай на кнопку динамика, чтобы послушать слово, или на «0.7x» для медленного произношения.",
    "В татарском языке нет мужского и женского рода: «ул» — это и он, и она.",
    "Ударение почти всегда падает на последний слог: кита́п, алма́, сәла́м, рәхмә́т.",
    "После чисел существительное всегда стоит в единственном числе: «өч алма» (три яблока).",
    "Пять минут в день дают больше пользы, чем час раз в неделю.",
    "Глагол в татарском предложении почти всегда стоит в самом конце.",
    "Закон гармонии гласных: мягкие окончания идут к мягким словам, твёрдые — к твёрдым.",
    "Буква «Ә» звучит как мягкое «а» в слове «мяч». Пример: әни (мама).",
    "Буква «Җ» звучит мягко, как «джь». Пример: җир (земля).",
    "Буква «Ң» — носовое «н», как в английском «song». Пример: яңа (новый).",
    "Буква «Һ» — лёгкий выдох без хрипоты, как «h» в слове «hello».",
    "Загляни в «Справочник грамматики» во вкладке «Словарь» — там все главные таблицы.",
    "Слова, которые сложно запомнить, отмечай звёздочкой в словаре, чтобы повторять в карточках.",
    "Пословица: «Тел белгән — ил белер» (Кто знает язык — познает мир).",
    "Двойное нажатие по мне — и я чуть припрячусь сбоку, чтобы не мешать."
  ];

  const OK_PHRASES = [
    "Шәп! Верно.",
    "Бик яхшы! Точно в цель.",
    "Афәрин! Так держать.",
    "Дөрес! Правильный ответ.",
    "Отлично получается.",
    "Верно, идём дальше."
  ];

  const ERR_PHRASES = [
    "Борчылма, ничего страшного. Попробуй ещё раз.",
    "Почти. Посмотри на подсказку ниже.",
    "Запомни это слово — оно ещё встретится.",
    "Ошибаться нормально, так запоминается крепче."
  ];

  const WIN_PHRASES = [
    "Афәрин! Урок пройден.",
    "Отличная работа, шаг за шагом к цели.",
    "Бик шәп! Прогресс обновлён."
  ];

  function buildSvg(mood) {
    const hat = currentHat.main;
    const trim = currentHat.trim;
    let face = "";
    if (mood === "happy") {
      face = `
        <path d="M52 68 Q58 60 64 68" stroke="#1E293B" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        <path d="M76 68 Q82 60 88 68" stroke="#1E293B" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        <path d="M62 80 Q70 89 78 80" stroke="#1E293B" stroke-width="3" stroke-linecap="round" fill="none"/>
        <circle cx="51" cy="76" r="4" fill="#FB7185" fill-opacity="0.35"/>
        <circle cx="89" cy="76" r="4" fill="#FB7185" fill-opacity="0.35"/>`;
    } else if (mood === "proud") {
      face = `
        <path d="M52 67 Q58 60 64 67" stroke="#1E293B" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        <path d="M76 67 Q82 60 88 67" stroke="#1E293B" stroke-width="3.2" stroke-linecap="round" fill="none"/>
        <path d="M61 80 Q70 89 79 80" stroke="#1E293B" stroke-width="3" stroke-linecap="round" fill="none"/>
        <path d="M112 24 L114 30 L120 32 L114 34 L112 40 L110 34 L104 32 L110 30 Z" fill="#F59E0B"/>`;
    } else if (mood === "encourage") {
      face = `
        <path d="M52 68 Q58 73 64 68" stroke="#1E293B" stroke-width="3" stroke-linecap="round" fill="none"/>
        <path d="M76 68 Q82 73 88 68" stroke="#1E293B" stroke-width="3" stroke-linecap="round" fill="none"/>
        <path d="M64 82 Q70 79 76 82" stroke="#1E293B" stroke-width="2.8" stroke-linecap="round" fill="none"/>`;
    } else if (mood === "thinking") {
      face = `
        <path d="M52 68 L64 68" stroke="#1E293B" stroke-width="3" stroke-linecap="round"/>
        <path d="M76 68 L88 68" stroke="#1E293B" stroke-width="3" stroke-linecap="round"/>
        <circle cx="70" cy="82" r="2.8" fill="#1E293B"/>`;
    } else {
      face = `
        <path d="M53 68 Q58 63 63 68" stroke="#1E293B" stroke-width="3" stroke-linecap="round" fill="none"/>
        <path d="M77 68 Q82 63 87 68" stroke="#1E293B" stroke-width="3" stroke-linecap="round" fill="none"/>
        <path d="M65 81 Q70 85 75 81" stroke="#1E293B" stroke-width="2.8" stroke-linecap="round" fill="none"/>`;
    }

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 165" width="100%" height="100%" fill="none">
      <ellipse cx="70" cy="154" rx="30" ry="5" fill="#0F766E" fill-opacity="0.16"/>
      <path d="M40 148 C40 112 50 98 70 98 C90 98 100 112 100 148 Z" fill="${hat}"/>
      <path d="M62 99 L78 99 L76 148 L64 148 Z" fill="#FFFFFF"/>
      <rect x="44" y="132" width="52" height="5" rx="2.5" fill="${trim}"/>
      <circle cx="70" cy="68" r="31" fill="#FDE6C8"/>
      <path d="M41 54 C43 32 97 32 99 54 Z" fill="${hat}"/>
      <rect x="40" y="49" width="60" height="6" rx="3" fill="${trim}"/>
      ${face}
    </svg>`;
  }

  function render() {
    const slot = document.getElementById('mascotSvgSlot');
    if (slot) slot.innerHTML = buildSvg(currentMood);
  }

  function setStyle(mainColor, trimColor) {
    currentHat = { main: mainColor || "#0F766E", trim: trimColor || "#F59E0B" };
    render();
  }

  function setEmotion(mood, revertAfterMs = 0) {
    currentMood = mood || 'neutral';
    render();
    clearTimeout(emotionTimer);
    if (revertAfterMs > 0 && currentMood !== 'neutral') {
      emotionTimer = setTimeout(() => {
        currentMood = 'neutral';
        render();
      }, revertAfterMs);
    }
  }

  function say(text, mood = 'neutral', duration = 3800) {
    const bubble = document.getElementById('mascotBubble');
    const btn = document.getElementById('mascotBtn');
    if (!bubble || !btn) return;

    if (isTucked) {
      isTucked = false;
      btn.classList.remove('tucked');
    }

    setEmotion(mood, duration);
    bubble.textContent = text;
    bubble.classList.add('show');
    btn.classList.remove('bounce');
    void btn.offsetWidth;
    btn.classList.add('bounce');

    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => {
      bubble.classList.remove('show');
    }, duration);
  }

  function init() {
    const btn = document.getElementById('mascotBtn');
    if (!btn) return;
    render();

    let lastTap = 0;
    btn.addEventListener('click', () => {
      const now = Date.now();
      if (now - lastTap < 350) {
        isTucked = !isTucked;
        btn.classList.toggle('tucked', isTucked);
        document.getElementById('mascotBubble')?.classList.remove('show');
      } else {
        const tip = TIPS[Math.floor(Math.random() * TIPS.length)];
        say(tip, 'thinking', 4600);
      }
      lastTap = now;
    });
  }

  return {
    init,
    say,
    setStyle,
    setEmotion,
    cheer() { say(OK_PHRASES[Math.floor(Math.random() * OK_PHRASES.length)], 'happy', 2400); },
    proud(msg) { say(msg || WIN_PHRASES[Math.floor(Math.random() * WIN_PHRASES.length)], 'proud', 4200); },
    encourage() { say(ERR_PHRASES[Math.floor(Math.random() * ERR_PHRASES.length)], 'encourage', 3000); }
  };
})();
