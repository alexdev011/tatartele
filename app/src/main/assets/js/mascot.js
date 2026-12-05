window.Mascot = (function () {
  let bubbleTimer = null;
  let emotionTimer = null;
  let isTucked = false;

  const EMOTIONS = {
    neutral: "img/mascot_neutral.svg",
    happy: "img/mascot_happy.svg",
    proud: "img/mascot_proud.svg",
    encourage: "img/mascot_encourage.svg",
    thinking: "img/mascot_thinking.svg"
  };

  const TIPS = [
    "Сәлам! Нажимай на кнопку звука, чтобы слышать каждое слово в обычном и медленном темпе.",
    "В татарском языке нет мужского и женского рода — учить гораздо проще.",
    "Ударение почти всегда падает на последний слог: кита́п, алма́, сәла́м.",
    "Занимайся по 5 минут в день — так слова переходят в долгую память.",
    "Не бойся длинных слов: они просто складываются из корня и понятных окончаний.",
    "Буква «Ә» звучит как мягкое «а» в слове «мяч». Попробуй сказать: әни."
  ];

  const OK_PHRASES = [
    "Шәп! Отлично получается.",
    "Бик яхшы! Прямо в точку.",
    "Афәрин! Молодец.",
    "Дөрес! Идём дальше."
  ];

  const ERR_PHRASES = [
    "Борчылма, не страшно. Попробуй ещё раз.",
    "Почти! Взгляни на подсказку и повтори.",
    "Ошибки помогают запомнить. Давай ещё попытку."
  ];

  function setEmotion(mood, revertAfterMs = 0) {
    const img = document.getElementById('mascotImg');
    if (!img) return;
    img.src = EMOTIONS[mood] || EMOTIONS.neutral;

    clearTimeout(emotionTimer);
    if (revertAfterMs > 0 && mood !== 'neutral') {
      emotionTimer = setTimeout(() => {
        img.src = EMOTIONS.neutral;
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

  function init() {
    const btn = document.getElementById('mascotBtn');
    if (!btn) return;
    setEmotion('neutral');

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
    setEmotion,
    cheer() { say(OK_PHRASES[Math.floor(Math.random() * OK_PHRASES.length)], 'happy', 2600); },
    proud(msg) { say(msg || "Афәрин! Урок пройден!", 'proud', 4500); },
    encourage() { say(ERR_PHRASES[Math.floor(Math.random() * ERR_PHRASES.length)], 'encourage', 3200); }
  };
})();
