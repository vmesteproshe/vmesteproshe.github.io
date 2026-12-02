(function () {
  "use strict";

  var TOTAL_STEPS = 7;
  var START = {
    fullness: 15,
    mood: 60,
    calm: 65
  };

  var STAT_LABELS = {
    fullness: "Сытость",
    mood: "Настроение",
    calm: "Спокойствие"
  };

  var KIND_LABELS = {
    pressure: "Вариант давления",
    concession: "Вариант уступки",
    calm: "Спокойный подход"
  };

  var MOOD_LABELS = {
    happy: "Малыш доволен",
    wary: "Малыш насторожен",
    grumpy: "Малыш капризничает"
  };

  var SCENES = [
    {
      title: "Первая ложка",
      text: "Суп уже на столе. Малыш отворачивается от тарелки, плотно сжимает губы и мотает головой.",
      options: [
        {
          kind: "pressure",
          label: "Настоять на первой ложке",
          text: "Сказать: «Пока не съешь ложку, из-за стола не выйдешь», и поднести ложку ко рту.",
          effects: { fullness: 10, mood: -25, calm: -20 },
          reaction: "Малыш ещё сильнее сжимает губы и отталкивает ложку. Суп стекает на слюнявчик.",
          takeaway: "Давление не делает еду интереснее: ребёнок запоминает обед как борьбу, и аппетит падает ещё до следующей ложки."
        },
        {
          kind: "concession",
          label: "Отвлечь игрушкой и покормить «за маму»",
          text: "Взять любимую игрушку и незаметно подкладывать ложку, пока малыш смотрит в сторону.",
          effects: { fullness: 5, calm: -15 },
          reaction: "Пара ложек уходит, но малыш следит за игрушкой, а не за едой. Без отвлечения рот снова закрыт.",
          takeaway: "Отвлечение помогает донести ложку, но не учит есть самостоятельно: без игрушки интерес к тарелке пропадает."
        },
        {
          kind: "calm",
          label: "Предложить выбор из двух блюд",
          text: "Поставить рядом суп и овощной гарнир и дать малышу выбрать, с чего начать.",
          effects: { fullness: 18, mood: 15, calm: 10 },
          reaction: "Малыш смотрит на тарелки, трогает ложку и всё-таки пробует суп.",
          takeaway: "Выбор из двух блюд возвращает ребёнку ощущение контроля — и интерес к еде."
        }
      ]
    },
    {
      title: "Включите мультики",
      text: "Малыш тянется к телефону на столе и отказывается открывать рот без видео.",
      options: [
        {
          kind: "pressure",
          label: "Убрать телефон и настоять",
          text: "Спрятать телефон и потребовать есть без экрана: «Пока не поешь, мультиков не будет».",
          effects: { fullness: 10, mood: -25, calm: -20 },
          reaction: "Начинается плач, малыш выгибается в стульчике. Ложка так и остаётся полной.",
          takeaway: "Резкий запрет без альтернативы превращает телефон в главный предмет спора, а обед — в поле битвы."
        },
        {
          kind: "concession",
          label: "Включить мультики",
          text: "Поставить видео и кормить под него, чтобы малыш открывал рот.",
          effects: { fullness: 5, calm: -15 },
          reaction: "Под мультик малыш открывает рот, но не смотрит на еду и не чувствует вкуса.",
          takeaway: "Экран отключает внимание к сигналам сытости: так легко перекормить или не заметить, что ребёнок уже наелся."
        },
        {
          kind: "calm",
          label: "Убрать телефон и предложить выбор",
          text: "Убрать телефон со стола и спросить: «Будешь есть ложкой сам или поможешь рукой?»",
          effects: { fullness: 15, mood: 15, calm: 10 },
          reaction: "Малыш откладывает телефон, берёт ложку и пробует суп сам.",
          takeaway: "Когда телефон исчезает из поля зрения, интерес возвращается к тарелке — особенно если разрешить есть так, как удобно."
        }
      ]
    },
    {
      title: "Подозрительный овощ",
      text: "В тарелке варёная брокколи. Малыш вытаскивает соцветие руками и кладёт на стол.",
      options: [
        {
          kind: "pressure",
          label: "Заставить съесть брокколи",
          text: "Вернуть овощ в тарелку и настоять: «Пока не съешь, сладкого не получишь».",
          effects: { fullness: 10, mood: -25, calm: -20 },
          reaction: "Малыш сжимает губы и отталкивает тарелку. Брокколи летит на пол.",
          takeaway: "Угроза и торг делают новый продукт ещё более подозрительным — и уменьшают шанс, что ребёнок попробует его завтра."
        },
        {
          kind: "concession",
          label: "Убрать овощ и дать привычное",
          text: "Убрать брокколи и заменить её любимыми макаронами, чтобы обед прошёл без слёз.",
          effects: { fullness: 5, calm: -15 },
          reaction: "Макароны съедены, а брокколи больше не появляется в тарелке.",
          takeaway: "Если убирать новый продукт при первом отказе, он так и остаётся «чужим»: знакомство нужно повторять без нажима."
        },
        {
          kind: "calm",
          label: "Разрешить есть руками",
          text: "Не заставлять, разрешить потрогать брокколи руками и оставить её рядом с привычной едой.",
          effects: { fullness: 16, mood: 15, calm: 10 },
          reaction: "Малыш мнёт соцветие, облизывает пальцы и в итоге съедает маленький кусочек.",
          takeaway: "Знакомство с новым вкусом начинается с игры и повторных предложений без давления."
        }
      ]
    },
    {
      title: "Борьба за ложку",
      text: "Ребёнок выхватывает ложку и пытается есть сам, но половина каши падает на слюнявчик.",
      options: [
        {
          kind: "pressure",
          label: "Забрать ложку и кормить самой",
          text: "Отобрать ложку и быстро докормить, пока малыш не размазал кашу по столу.",
          effects: { fullness: 10, mood: -25, calm: -20 },
          reaction: "Малыш вырывает руку и отказывается открывать рот. Каша стынет в тарелке.",
          takeaway: "Отнятая ложка отнимает и желание есть: самостоятельность в этом возрасте — часть аппетита."
        },
        {
          kind: "concession",
          label: "Бегать с ложкой по квартире",
          text: "Взять ложку и ходить за малышом по комнате, подкладывая кашу между играми.",
          effects: { fullness: 5, calm: -15 },
          reaction: "Пара ложек съедена на бегу, но обед превратился в догонялки.",
          takeaway: "Еда в движении не помогает сформировать спокойный ритуал приёма пищи и быстро утомляет родителя."
        },
        {
          kind: "calm",
          label: "Дать вторую ложку и разрешить есть руками",
          text: "Оставить малышу его ложку, дать вторую и разрешить помогать себе руками.",
          effects: { fullness: 17, mood: 15, calm: 10 },
          reaction: "Малыш держит свою ложку, помогает себе рукой и съедает больше, чем казалось.",
          takeaway: "Право есть самому важнее идеальной чистоты: навык приходит с практикой, а не с безупречной ложкой."
        }
      ]
    },
    {
      title: "Требование сладкого",
      text: "Малыш показывает на полку с печеньем и начинает хныкать.",
      options: [
        {
          kind: "pressure",
          label: "Пригрозить и запретить сладкое",
          text: "Сказать: «Будешь хныкать — вообще ничего не получишь», и убрать печенье с глаз.",
          effects: { fullness: 10, mood: -25, calm: -20 },
          reaction: "Хныканье переходит в плач, малыш сползает со стульчика.",
          takeaway: "Запрет без объяснения делает печенье ещё более желанным, а обед — ещё менее привлекательным."
        },
        {
          kind: "concession",
          label: "Дать печенье вместо обеда",
          text: "Достать печенье, чтобы малыш успокоился и хоть что-то съел.",
          effects: { fullness: -5, calm: -15 },
          reaction: "Малыш успокаивается с печеньем, но тарелка остаётся нетронутой.",
          takeaway: "Сладкое вместо обеда быстро успокаивает, но не насыщает и сбивает следующий приём пищи."
        },
        {
          kind: "calm",
          label: "Договориться: сладкое после обеда",
          text: "Предложить выбор: фрукт сейчас или печенье после того, как малыш поест.",
          effects: { fullness: 15, mood: 15, calm: 10 },
          reaction: "Малыш выбирает фрукт, а печенье соглашается оставить на потом.",
          takeaway: "Договорённость «сладкое после еды» сохраняет границу без борьбы и слёз."
        }
      ]
    },
    {
      title: "Усталость за столом",
      text: "К середине обеда ребёнок трёт глаза, крутится в стульчике и стучит кружкой.",
      options: [
        {
          kind: "pressure",
          label: "Не выпускать, пока не доест",
          text: "Придержать стульчик и сказать: «Сначала доедаем, потом играем».",
          effects: { fullness: 10, mood: -25, calm: -20 },
          reaction: "Малыш стучит громче и начинает капризничать. Обед окончательно превращается в испытание.",
          takeaway: "Уставший ребёнок не ест лучше: ещё несколько ложек стоят дороже спокойствия всей семьи."
        },
        {
          kind: "concession",
          label: "Включить мультик, чтобы досидеть",
          text: "Поставить видео, чтобы малыш не крутился и доел тарелку.",
          effects: { fullness: 5, calm: -15 },
          reaction: "Малыш замирает перед экраном, но ложку открывает механически.",
          takeaway: "Экран продлевает сидение за столом, но не возвращает интерес к еде и не снимает усталость."
        },
        {
          kind: "calm",
          label: "Спокойно завершить обед",
          text: "Убрать тарелку, сказать: «Ты уже поел», и предложить отдохнуть.",
          effects: { fullness: 15, mood: 15, calm: 10 },
          reaction: "Малыш слезает со стульчика, прижимается к маме и успокаивается.",
          takeaway: "Вовремя закончить — тоже часть кормления: следующий приём пищи пройдёт спокойнее."
        }
      ]
    },
    {
      title: "Половина порции",
      text: "Съедена половина тарелки. Малыш отодвигает её и просится на пол.",
      options: [
        {
          kind: "pressure",
          label: "Заставить доесть всё",
          text: "Вернуть тарелку и сказать: «Пока не доешь, из-за стола не выйдешь».",
          effects: { fullness: 10, mood: -25, calm: -20 },
          reaction: "Малыш отталкивает тарелку и плачет. Половина каши остаётся, но обед испорчен.",
          takeaway: "Доесть любой ценой — значит научить игнорировать сытость и есть через силу."
        },
        {
          kind: "concession",
          label: "Отпустить и дать сладкое",
          text: "Разрешить встать из-за стола и выдать печенье, чтобы не было слёз.",
          effects: { fullness: 5, calm: -15 },
          reaction: "Малыш уходит с печеньем, а тарелка остаётся на столе.",
          takeaway: "Сладкий «бонус» после половины порции закрепляет отказ от еды и сбивает аппетит к ужину."
        },
        {
          kind: "calm",
          label: "Убрать тарелку до следующего приёма пищи",
          text: "Спокойно убрать тарелку, не заставлять доедать и предложить идти играть.",
          effects: { fullness: 20, mood: 15, calm: 10 },
          reaction: "Малыш слезает со стульчика и идёт играть. Через час он сам просит яблоко.",
          takeaway: "Уважение к сигналам сытости учит ребёнка есть по потребности, а не по уговорам."
        }
      ]
    }
  ];

  var ENDINGS = {
    good: {
      title: "Обед прошёл спокойно",
      text: "Малыш поел без давления, настроение осталось хорошим, а мама сохранила силы. Такой обед хочется повторить завтра."
    },
    fullTired: {
      title: "Тарелка пустая, но все устали",
      text: "Сытость набрана, но ценой настроения и спокойствия. В следующий раз попробуйте дать выбор и вовремя закончить обед, а не уговаривать до последней ложки."
    },
    hungry: {
      title: "Без слёз, но малыш остался голодным",
      text: "Обед прошёл мирно, но порция слишком мала. Предложите еду снова через час — без упрёков, давления и сладких замен."
    },
    tears: {
      title: "Обед закончился капризами",
      text: "Настроение малыша или спокойствие мамы упало до нуля. Это сигнал остановиться, сделать паузу и вернуться к еде позже, когда все отдохнут."
    }
  };

  var root = document.getElementById("gameApp");
  if (!root) return;

  var elements = {
    fullness: root.querySelector("[data-game-fullness]"),
    mood: root.querySelector("[data-game-mood]"),
    calm: root.querySelector("[data-game-calm]"),
    fullnessBar: root.querySelector("[data-game-fullness-bar]"),
    moodBar: root.querySelector("[data-game-mood-bar]"),
    calmBar: root.querySelector("[data-game-calm-bar]"),
    counter: root.querySelector("[data-game-counter]"),
    play: root.querySelector("[data-game-play]"),
    illustration: root.querySelector("[data-game-illustration]"),
    moodLabel: root.querySelector("[data-game-mood-label]"),
    kicker: root.querySelector("[data-game-scene-kicker]"),
    sceneTitle: root.querySelector("[data-game-scene-title]"),
    sceneText: root.querySelector("[data-game-scene-text]"),
    advice: root.querySelector("[data-game-advice]"),
    options: root.querySelector("[data-game-options]"),
    reaction: root.querySelector("[data-game-reaction]"),
    reactionText: root.querySelector("[data-game-reaction-text]"),
    effects: root.querySelector("[data-game-effects]"),
    takeaway: root.querySelector("[data-game-takeaway]"),
    next: root.querySelector("[data-game-next]"),
    ending: root.querySelector("[data-game-ending]"),
    endingTitle: root.querySelector("#gameEndingTitle"),
    endingText: root.querySelector("[data-game-ending-text]"),
    endingStats: root.querySelector("[data-game-ending-stats]"),
    restart: root.querySelector("[data-game-restart]"),
    copy: root.querySelector("[data-game-copy]")
  };

  var state = null;

  function escapeHtml(value) {
    if (window.VP && typeof window.VP.escapeHtml === "function") {
      return window.VP.escapeHtml(value);
    }
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function clampPercent(value) {
    return Math.max(0, Math.min(100, Math.round(value)));
  }

  function initialState() {
    return {
      fullness: START.fullness,
      mood: START.mood,
      calm: START.calm,
      stepIndex: 0,
      completed: 0,
      answered: false,
      choices: [],
      ending: null
    };
  }

  function isFailed() {
    return state.mood <= 0 || state.calm <= 0;
  }

  function moodMode() {
    if (state.mood >= 65) return "happy";
    if (state.mood >= 35) return "wary";
    return "grumpy";
  }

  function setMeter(valueElement, barElement, value) {
    if (valueElement) valueElement.textContent = value + "%";
    if (!barElement) return;

    barElement.style.width = value + "%";
    var meter = barElement.parentNode;
    if (meter && meter.getAttribute("role") === "meter") {
      meter.setAttribute("aria-valuenow", String(value));
    }
    var stat = barElement.closest(".game-stat");
    if (stat) {
      stat.classList.toggle("is-low", value < 35);
      stat.classList.toggle("is-critical", value <= 0);
    }
  }

  function renderStats() {
    setMeter(elements.fullness, elements.fullnessBar, state.fullness);
    setMeter(elements.mood, elements.moodBar, state.mood);
    setMeter(elements.calm, elements.calmBar, state.calm);

    var mode = moodMode();
    if (elements.illustration) {
      elements.illustration.setAttribute("data-mood", mode);
      var art = elements.illustration.querySelector(".game-illustration__art");
      if (art) {
        art.setAttribute("aria-label", "Малыш в детском стульчике перед тарелкой. " + MOOD_LABELS[mode] + ".");
      }
    }
    if (elements.moodLabel) elements.moodLabel.textContent = MOOD_LABELS[mode];
  }

  function optionMarkup(option, index) {
    return (
      '<button class="game-option game-option--' + escapeHtml(option.kind) + '" type="button" data-game-option="' + index + '">' +
        '<span class="game-option__tag">' + escapeHtml(KIND_LABELS[option.kind] || "Вариант") + "</span>" +
        '<span class="game-option__label">' + escapeHtml(option.label) + "</span>" +
        '<span class="game-option__text">' + escapeHtml(option.text) + "</span>" +
      "</button>"
    );
  }

  function effectBadges(effects) {
    return ["fullness", "mood", "calm"].map(function (key) {
      var value = Number(effects[key]) || 0;
      if (!value) return "";
      var tone = value > 0 ? "up" : "down";
      var sign = value > 0 ? "+" : "−";
      return (
        '<span class="game-effect game-effect--' + tone + '">' +
          escapeHtml(STAT_LABELS[key]) + " " + sign + Math.abs(value) + "%" +
        "</span>"
      );
    }).join("");
  }

  function renderScene() {
    var scene = SCENES[state.stepIndex];
    if (!scene) return;

    state.answered = false;

    if (elements.counter) {
      elements.counter.textContent = "Шаг " + (state.stepIndex + 1) + " / " + TOTAL_STEPS;
    }
    if (elements.kicker) {
      elements.kicker.textContent = "Ситуация " + (state.stepIndex + 1);
    }
    if (elements.sceneTitle) elements.sceneTitle.textContent = scene.title;
    if (elements.sceneText) elements.sceneText.textContent = scene.text;

    if (elements.options) {
      elements.options.innerHTML = scene.options.map(optionMarkup).join("");
    }
    if (elements.advice) elements.advice.hidden = false;
    if (elements.reaction) elements.reaction.hidden = true;
    if (elements.reactionText) elements.reactionText.textContent = "";
    if (elements.effects) elements.effects.innerHTML = "";
    if (elements.takeaway) elements.takeaway.textContent = "";
    if (elements.next) elements.next.textContent = "Дальше";

    renderStats();
  }

  function applyEffects(effects) {
    effects = effects || {};
    state.fullness = clampPercent(state.fullness + (Number(effects.fullness) || 0));
    state.mood = clampPercent(state.mood + (Number(effects.mood) || 0));
    state.calm = clampPercent(state.calm + (Number(effects.calm) || 0));
  }

  function chooseOption(index) {
    if (!state || state.answered || state.ending) return;
    var scene = SCENES[state.stepIndex];
    var option = scene && scene.options[index];
    if (!option) return;

    state.answered = true;
    state.completed = state.stepIndex + 1;
    state.choices.push({ title: scene.title, label: option.label });

    applyEffects(option.effects);
    renderStats();

    if (elements.advice) elements.advice.hidden = true;
    if (elements.reactionText) elements.reactionText.textContent = option.reaction;
    if (elements.effects) elements.effects.innerHTML = effectBadges(option.effects);
    if (elements.takeaway) elements.takeaway.textContent = option.takeaway;
    if (elements.reaction) {
      elements.reaction.hidden = false;
      elements.reaction.setAttribute("tabindex", "-1");
      if (typeof elements.reaction.focus === "function") {
        elements.reaction.focus({ preventScroll: true });
      }
    }
  }

  function resolveEnding() {
    if (state.mood <= 0 || state.calm <= 0) return ENDINGS.tears;
    if (state.fullness >= 70 && state.mood >= 50 && state.calm >= 50) return ENDINGS.good;
    if (state.fullness >= 70) return ENDINGS.fullTired;
    if (state.mood >= 50 && state.calm >= 50) return ENDINGS.hungry;
    return ENDINGS.tears;
  }

  function showEnding() {
    state.ending = resolveEnding();

    if (elements.play) elements.play.hidden = true;
    if (!elements.ending) return;

    elements.ending.hidden = false;
    if (elements.endingTitle) elements.endingTitle.textContent = state.ending.title;
    if (elements.endingText) elements.endingText.textContent = state.ending.text;
    if (elements.endingStats) {
      elements.endingStats.innerHTML =
        "<li>Сытость: <strong>" + state.fullness + "%</strong></li>" +
        "<li>Настроение малыша: <strong>" + state.mood + "%</strong></li>" +
        "<li>Спокойствие мамы: <strong>" + state.calm + "%</strong></li>" +
        "<li>Пройдено шагов: <strong>" + state.completed + " из " + TOTAL_STEPS + "</strong></li>";
    }

    if (elements.endingTitle && typeof elements.endingTitle.focus === "function") {
      elements.endingTitle.focus({ preventScroll: true });
    }
    if (typeof elements.ending.scrollIntoView === "function") {
      try {
        elements.ending.scrollIntoView({ block: "nearest", behavior: "smooth" });
      } catch (error) {
        elements.ending.scrollIntoView(false);
      }
    }
  }

  function nextStep() {
    if (!state || state.ending) return;
    if (state.stepIndex >= TOTAL_STEPS - 1 || isFailed()) {
      showEnding();
      return;
    }
    state.stepIndex += 1;
    renderScene();
  }

  function resultText() {
    if (!state || !state.ending) return "";
    var lines = [
      "«Вместе проще» — игра «Накормить без слёз»",
      "Итог: " + state.ending.title,
      "Сытость: " + state.fullness + "%",
      "Настроение малыша: " + state.mood + "%",
      "Спокойствие мамы: " + state.calm + "%",
      "Пройдено шагов: " + state.completed + " из " + TOTAL_STEPS,
      ""
    ];

    state.choices.forEach(function (choice, index) {
      lines.push((index + 1) + ") " + choice.title + ": " + choice.label);
    });
    lines.push("", state.ending.text);
    return lines.join("\n");
  }

  function copyFallback(text) {
    try {
      window.prompt("Скопируйте результат:", text);
    } catch (error) {
      console.warn("Не удалось скопировать результат:", error);
    }
    showCopyFeedback(true);
  }

  function showCopyFeedback(success) {
    if (!elements.copy) return;
    var original = "Скопировать результат";
    elements.copy.textContent = success ? "Результат скопирован" : "Не удалось скопировать";
    window.setTimeout(function () {
      elements.copy.textContent = original;
    }, 2200);
  }

  function copyResult() {
    var text = resultText();
    if (!text) return;

    if (window.VP && typeof window.VP.copyText === "function") {
      window.VP.copyText(text).then(function () {
        showCopyFeedback(true);
      }).catch(function () {
        copyFallback(text);
      });
      return;
    }

    if (navigator.clipboard && window.isSecureContext && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(text).then(function () {
        showCopyFeedback(true);
      }).catch(function () {
        copyFallback(text);
      });
      return;
    }

    copyFallback(text);
  }

  function restart() {
    state = initialState();
    if (elements.play) elements.play.hidden = false;
    if (elements.ending) elements.ending.hidden = true;
    if (elements.endingTitle) elements.endingTitle.textContent = "";
    if (elements.endingText) elements.endingText.textContent = "";
    if (elements.endingStats) elements.endingStats.innerHTML = "";
    renderScene();
  }

  root.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") return;

    var option = target.closest("[data-game-option]");
    if (option && elements.options && elements.options.contains(option)) {
      chooseOption(Number(option.getAttribute("data-game-option")));
      return;
    }

    if (target.closest("[data-game-next]")) {
      nextStep();
      return;
    }

    if (target.closest("[data-game-restart]")) {
      restart();
      return;
    }

    if (target.closest("[data-game-copy]")) {
      copyResult();
    }
  });

  restart();
})();
