window.Mascot = (function () {
  let bubbleTimer = null;
  let emotionTimer = null;
  let isTucked = false;
  let currentHat = { main: "#0F766E", trim: "#F59E0B" };
  let currentMood = "neutral";

  const TIPS = [
    "Сәлам! Нажимай на динамик 🔊, чтобы слышать слово чётко, или на 🐢 для медленного темпа.",
    "В татарском языке нет мужского и женского рода: «ул» — это и он, и она!",
    "Ударение почти всегда падает на последний слог: кита́п, алма́, сәла́м, рәхмә́т!",
    "После чисел слово всегда в единственном числе: «өч алма» (три яблока).",
    "Занимайся хотя бы 5 минут в день — регулярность творит чудеса!",
    "Глагол в татарском предложении почти всегда стоит в самом конце.",
    "В татарском слова строятся по закону гармонии гласных: мягкие к мягким, твёрдые к твёрдым.",
    "Буква «Ә» звучит как мягкое «а» в слове «мяч». Попробуй сказать: әни!",
    "Буква «Җ» звучит мягко, как «джь» в слове «джинсы». Пример: җир (земля).",
    "Буква «Ң» — носовое «н», как в английском «song». Пример: яңа (новый).",
    "Буква «Һ» — лёгкий выдох без хрипоты, как «h» в слове «hello».",
    "Знаешь ли ты? Слово «рәхмәт» (спасибо) звучит очень тепло и открывает любые двери!",
    "Собирай опыт (XP) — за него можно открывать новые тюбетейки, темы и Блиц-тренировку!",
    "Попробуй вкладку «Фразы» — там можно самому собирать татарские предложения.",
    "Если фон-музыка отвлекает, её можно выключить кнопкой 🎵 в самом верху.",
    "Не стесняйся ошибаться: каждая ошибка — это шаг к свободному татарскому!",
    "Пословица дня: «Тел белгән — ил белер» (Кто знает язык — познает мир).",
    "Попробуй прочитать вслух 3 новых слова из словаря — так память работает вдвое быстрее!",
    "Двойной тап по мне — и я чуть-чуть припрячусь сбоку, чтобы не мешать.",
    "Слово «әйдә» (давай / пойдём) — одно из самых популярных и дружелюбных в татарском!"
  ];

  const OK_PHRASES = [
    "Шәп! Отлично получается!",
    "Бик яхшы! Прямо в точку!",
    "Афәрин! Молодец!",
    "Дөрес! Так держать!",
    "Супер! Ты схватываешь на лету!",
    "Искиткеч! Великолепно!",
    "Бер дигән! Просто блеск!",
    "Вот это прогресс! +XP в копилку!",
    "Ты сегодня в ударе!",
    "Точно! Настоящий знаток!"
  ];

  const ERR_PHRASES = [
    "Борчылма, не страшно! Попробуй ещё раз.",
    "Почти получилось! Взгляни на подсказку.",
    "Ошибки помогают запомнить крепче. Идём дальше!",
    "Ничего страшного, в следующий раз точно попадёшь!",
    "Спокойно, мы только учимся — всё впереди!",
    "Запомни это слово — оно скоро снова пригодится!",
    "Не сдавайся, у тебя точно получится!"
  ];

  const WIN_PHRASES = [
    "Афәрин! Урок пройден — твой уровень стал выше!",
    "Ура! Ещё один шаг к свободному татарскому!",
    "Бик шәп! Загляни в Прогресс — посмотри, сколько XP ты набрал!",
    "Горжусь тобой! Ты отлично справился с уроком!",
    "Татарский тебе покоряется! Продолжай в том же духе!"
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

  function say(text, mood = 'neutral', duration = 4200) {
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

  function greetByTime() {
    const h = new Date().getHours();
    if (h >= 5 && h < 12) return "Хәерле иртә! Доброе утро! Отличное время для пары татарских слов.";
    if (h >= 12 && h < 18) return "Хәерле көн! Добрый день! Продолжим учить татарский?";
    if (h >= 18 && h < 23) return "Хәерле кич! Добрый вечер! Давай закрепим пару уроков перед отдыхом.";
    return "Сәлам, полуночник! Пара тихих минут с татарским перед сном?";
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
        say(tip, 'thinking', 4800);
      }
      lastTap = now;
    });
  }

  return {
    init,
    say,
    setStyle,
    setEmotion,
    greetByTime,
    cheer() { say(OK_PHRASES[Math.floor(Math.random() * OK_PHRASES.length)], 'happy', 2600); },
    proud(msg) { say(msg || WIN_PHRASES[Math.floor(Math.random() * WIN_PHRASES.length)], 'proud', 4600); },
    encourage() { say(ERR_PHRASES[Math.floor(Math.random() * ERR_PHRASES.length)], 'encourage', 3200); }
  };
})();
