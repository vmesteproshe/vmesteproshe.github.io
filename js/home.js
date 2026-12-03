/* Главная страница: лента, рубрики, поиск, статья и история браузера */
(function () {
  "use strict";

  var feed = document.getElementById("homeFeed");
  if (!feed) return;

  var initialMarkup = feed.innerHTML;
  var searchForm = document.getElementById("siteSearchForm");
  var searchInput = document.getElementById("siteSearch");
  var searchClear = document.getElementById("searchClear");
  var searchHint = document.getElementById("searchHint");
  var progress = document.getElementById("readingProgress");
  var progressTicking = false;
  // Якорь из исходного адреса: start-up replaceState ниже его убирает.
  var initialHash = String(location.hash || "");

  var DEFAULT_TITLE = "Вместе проще — онлайн-гид для молодых семей";
  var DEFAULT_DESCRIPTION = "Короткие практичные статьи о деньгах, быту, документах и отношениях — для тех, кто учится жить вместе.";
  var SAVED_FILTER = "saved";
  var PAGE_SIZE = 6;
  var START_HERE_LIMIT = 3;

  var startHere = document.getElementById("startHere");
  var startHereGrid = document.getElementById("startHereGrid");
  var homeLayout = document.getElementById("homeLayout");
  var sidebar = document.getElementById("homeSidebar");
  var sidebarTip = document.getElementById("sidebarTip");
  var sidebarPopular = document.getElementById("sidebarPopular");
  var sidebarPopularList = document.getElementById("sidebarPopularList");

  var SIDEBAR_TIPS = [
    "Договаривайтесь о деньгах до того, как они закончатся: раз в месяц сверяйте общие расходы без упрёков.",
    "Заведите общий список покупок — он снимает половину бытовых споров ещё до похода в магазин.",
    "Не пытайтесь решить конфликт на голодный желудок: сначала ужин, потом разговор.",
    "Разделите домашние дела по зонам ответственности, а не «пополам» — так меньше поводов для обид.",
    "Один вечер в неделю проводите без телефонов и экранов: это дешевле любых развлечений.",
    "Храните копии важных документов в одном месте и знайте, где они лежат, оба.",
    "Говорите о крупных тратах до покупки, а не после: порог можно установить вместе.",
    "Не сравнивайте свою семью с чужой лентой — там видно только лучшее.",
    "Учитесь просить помощь у родителей и друзей заранее, а не в момент аврала.",
    "В споре повторяйте своими словами то, что сказал партнёр, прежде чем возражать.",
    "Считайте не «кто больше сделал», а «что осталось несделанным» — это меняет тон разговора.",
    "Планируйте маленький совместный отдых каждый месяц, даже если это просто прогулка."
  ];
  var sidebarTipIndex = 0;

  var state = {
    posts: [],
    filter: "all",
    sort: "new",
    postId: null,
    query: "",
    loaded: false,
    loading: false,
    error: null,
    legacy: false,
    visibleCount: PAGE_SIZE
  };

  var searchTimer = null;

  /* ---------- Адрес и история ---------- */

  function categoryExists(id) {
    return window.VP.categories.some(function (category) {
      return category.id === id;
    });
  }

  function isKnownFilter(id) {
    return id === "all" || id === SAVED_FILTER || categoryExists(id);
  }

  function filterFromLocation() {
    var params = new URLSearchParams(location.search);
    var category = params.get("cat");

    // В режиме статьи hash — якорь подзаголовка, а не старый фильтр рубрики.
    if (!category && !postIdFromLocation()) {
      var hash = String(location.hash || "").replace(/^#/, "");
      if (hash && hash !== "all" && hash !== "top") category = hash;
    }

    if (category === "all") return "all";
    return isKnownFilter(category) ? category : "all";
  }

  function sortFromLocation() {
    return new URLSearchParams(location.search).get("sort") === "popular" ? "popular" : "new";
  }

  function postIdFromLocation() {
    var id = new URLSearchParams(location.search).get("post");
    return id ? String(id) : null;
  }

  function urlFor(options) {
    options = options || {};
    var params = new URLSearchParams();

    if (options.filter && options.filter !== "all") params.set("cat", options.filter);
    if (options.sort === "popular") params.set("sort", "popular");
    if (options.postId) params.set("post", options.postId);

    var query = params.toString();
    return "./" + (query ? "?" + query : "");
  }

  function historySnapshot() {
    return {
      filter: state.filter,
      sort: state.sort,
      postId: state.postId,
      query: state.query
    };
  }

  function writeHistory(replace) {
    var url = urlFor({ filter: state.filter, sort: state.sort, postId: state.postId });
    try {
      if (replace) {
        history.replaceState(historySnapshot(), "", url);
      } else {
        history.pushState(historySnapshot(), "", url);
      }
    } catch (error) {
      console.warn("Не удалось обновить адрес страницы:", error);
    }
  }

  function navigate(next, replace) {
    next = next || {};

    if (next.filter !== undefined) {
      state.filter = isKnownFilter(next.filter) ? next.filter : "all";
    }
    if (next.sort !== undefined) {
      state.sort = next.sort === "popular" ? "popular" : "new";
      state.posts = sortPosts(state.posts);
    }
    if (next.postId !== undefined) state.postId = next.postId || null;
    if (next.query !== undefined) state.query = String(next.query || "").trim();
    state.visibleCount = PAGE_SIZE;

    syncSearchUi();
    syncSortUi();
    writeHistory(Boolean(replace));
    render({ scroll: true });
  }

  function syncSearchUi() {
    if (searchInput && searchInput.value !== state.query) searchInput.value = state.query;
    if (searchClear) searchClear.hidden = !state.query;
    if (!state.query && searchHint) searchHint.textContent = "";
  }

  function syncSortUi() {
    document.querySelectorAll(".sort-switch [data-sort]").forEach(function (button) {
      var active = button.getAttribute("data-sort") === state.sort;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function updateBookmarkCount() {
    var count = window.VP.getBookmarks().length;
    document.querySelectorAll("[data-bookmark-count]").forEach(function (element) {
      element.textContent = String(count);
    });
  }

  // Навигация показывает только рубрики с опубликованными статьями одинаково на всех страницах.
  // Если после загрузки рубрик выбранной в адресе рубрики больше нет, возвращаемся ко всем.
  document.addEventListener("vp:categories", function () {
    if (!state.loaded || state.filter === "all" || state.filter === SAVED_FILTER) return;
    if (state.postId || state.query || categoryExists(state.filter)) return;
    navigate({ filter: "all", postId: null, query: "" }, true);
  });

  document.addEventListener("vp:bookmarks", function () {
    updateBookmarkCount();
    if (state.filter === SAVED_FILTER && !state.query && !state.postId) {
      render({ scroll: false });
    }
  });
  updateBookmarkCount();

  /* ---------- Сайдбар ---------- */

  function syncHomeLayout() {
    var reading = Boolean(state.postId);

    if (homeLayout) homeLayout.classList.toggle("home-layout--reading", reading);
    if (sidebar) sidebar.hidden = reading;
    if (window.VP && typeof window.VP.clearArticleToc === "function") {
      window.VP.clearArticleToc();
    }
  }

  function showSidebarTip(index) {
    if (!sidebarTip || !SIDEBAR_TIPS.length) return;
    sidebarTipIndex = ((index % SIDEBAR_TIPS.length) + SIDEBAR_TIPS.length) % SIDEBAR_TIPS.length;
    sidebarTip.textContent = SIDEBAR_TIPS[sidebarTipIndex];
  }

  function showNextSidebarTip() {
    if (!SIDEBAR_TIPS.length) return;
    var index = sidebarTipIndex;

    while (index === sidebarTipIndex) {
      index = Math.floor(Math.random() * SIDEBAR_TIPS.length);
    }

    showSidebarTip(index);
  }

  function renderSidebarPopular() {
    if (!sidebarPopular || !sidebarPopularList) return;

    var top = state.posts.slice().sort(function (a, b) {
      var viewsA = Number(a.views_count) || 0;
      var viewsB = Number(b.views_count) || 0;
      if (viewsA !== viewsB) return viewsB - viewsA;
      return postTime(b) - postTime(a);
    }).slice(0, 3);

    if (!top.length) {
      sidebarPopular.hidden = true;
      sidebarPopularList.innerHTML = "";
      return;
    }

    sidebarPopularList.innerHTML = top.map(function (post, index) {
      var views = Number(post.views_count) || 0;
      return (
        '<li><a href="' + window.VP.escapeHtml(window.VP.homePostUrl(post.id)) + '" data-post-link="' +
          window.VP.escapeHtml(post.id) + '">' +
          '<span class="side-popular__rank">' + (index + 1) + "</span>" +
          '<span class="side-popular__body">' +
            '<span class="side-popular__title">' +
              window.VP.escapeHtml(post.title || "Без заголовка") + "</span>" +
            '<span class="side-popular__views">' + views + " " +
              window.VP.plural(views, ["просмотр", "просмотра", "просмотров"]) + "</span>" +
          "</span>" +
        "</a></li>"
      );
    }).join("");

    sidebarPopular.hidden = false;
  }

  function renderSidebar() {
    if (!sidebar) return;

    if (state.postId) {
      sidebar.hidden = true;
      return;
    }

    sidebar.hidden = false;
    showSidebarTip(sidebarTipIndex);
    renderSidebarPopular();
  }

  function postTime(post) {
    var time = new Date(post && post.created_at).getTime();
    return isFinite(time) ? time : 0;
  }

  function sortPosts(list) {
    var items = Array.prototype.slice.call(list || []);
    items.sort(function (a, b) {
      if (state.sort === "popular") {
        var viewsA = Number(a.views_count) || 0;
        var viewsB = Number(b.views_count) || 0;
        if (viewsA !== viewsB) return viewsB - viewsA;
      }
      return postTime(b) - postTime(a);
    });
    return items;
  }

  /* ---------- Мета страницы ---------- */

  function setMeta(selector, value) {
    var element = document.querySelector(selector);
    if (element && value) element.setAttribute("content", value);
  }

  function resetMeta() {
    document.title = DEFAULT_TITLE;
    setMeta('meta[name="description"]', DEFAULT_DESCRIPTION);
    setMeta('meta[property="og:title"]', DEFAULT_TITLE);
    setMeta('meta[property="og:description"]', DEFAULT_DESCRIPTION);
    setMeta('meta[property="og:type"]', "website");
    setMeta('meta[property="og:image"]', window.VP.DEFAULT_OG_IMAGE);
  }

  /* ---------- Разметка ---------- */

  function countLabel(count) {
    return count + " " + window.VP.plural(count, ["материал", "материала", "материалов"]);
  }

  function categoryLink(categoryId, label) {
    return '<a class="tag" href="' + window.VP.escapeHtml(window.VP.categoryUrl(categoryId)) +
      '" data-category="' + window.VP.escapeHtml(categoryId) + '">' +
      window.VP.escapeHtml(label) + "</a>";
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function highlightText(value, query) {
    var safe = window.VP.escapeHtml(value);
    var needle = String(query || "").trim();
    if (!needle) return safe;

    var safeNeedle = window.VP.escapeHtml(needle);
    try {
      return safe.replace(new RegExp("(" + escapeRegExp(safeNeedle) + ")", "gi"), "<mark>$1</mark>");
    } catch (error) {
      return safe;
    }
  }

  function metaMarkup(post, className) {
    var date = post.created_at
      ? '<time datetime="' + window.VP.escapeHtml(window.VP.toIsoDate(post.created_at)) + '">' +
        window.VP.escapeHtml(window.VP.formatDate(post.created_at)) + "</time>"
      : "";
    var author = post.author
      ? "<span>" + window.VP.escapeHtml(post.author) + "</span>"
      : "";
    var reading = window.VP.getReadingTime(post.content, true);
    var readingMarkup = reading ? "<span>" + window.VP.escapeHtml(reading) + "</span>" : "";
    var printMarkup = className === "article-meta"
      ? '<button class="text-btn article-print" type="button" data-print>Распечатать</button>'
      : "";
    var bookmarkMarkup = window.VP.bookmarkButtonMarkup(post.id);

    if (!date && !author && !readingMarkup && !printMarkup && !bookmarkMarkup) return "";
    return '<div class="' + className + '">' + date + author + readingMarkup + printMarkup + bookmarkMarkup + "</div>";
  }

  function cardMarkup(post) {
    var category = window.VP.getCategory(post.category);
    var url = window.VP.homePostUrl(post.id);
    var title = highlightText(post.title || "Без заголовка", state.query);
    var excerpt = post.excerpt
      ? '<p class="card__excerpt">' + highlightText(post.excerpt, state.query) + "</p>"
      : "";

    return (
      '<article class="card">' +
        '<a class="card__media" href="' + window.VP.escapeHtml(url) + '" data-post-link="' +
          window.VP.escapeHtml(post.id) + '" tabindex="-1" aria-hidden="true">' +
          window.VP.coverMarkup(post, { className: "media--card" }) +
        "</a>" +
        '<div class="card__body">' +
          categoryLink(category.id, category.label) +
          '<h2 class="card__title"><a href="' + window.VP.escapeHtml(url) + '" data-post-link="' +
            window.VP.escapeHtml(post.id) + '">' + title + "</a></h2>" +
          excerpt +
          metaMarkup(post, "card__date") +
        "</div>" +
      "</article>"
    );
  }

  function leadMarkup(post) {
    var category = window.VP.getCategory(post.category);
    var url = window.VP.homePostUrl(post.id);

    return (
      '<article class="lead">' +
        '<div class="lead__body">' +
          categoryLink(category.id, category.label) +
          '<h1 class="lead__title" id="leadHeading"><a href="' + window.VP.escapeHtml(url) +
            '" data-post-link="' + window.VP.escapeHtml(post.id) + '">' +
            highlightText(post.title || "Без заголовка", state.query) + "</a></h1>" +
          (post.excerpt ? '<p class="lead__excerpt">' + highlightText(post.excerpt, state.query) + "</p>" : "") +
          metaMarkup(post, "lead__meta") +
          '<a class="lead__cta" href="' + window.VP.escapeHtml(url) + '" data-post-link="' +
            window.VP.escapeHtml(post.id) + '">Читать материал →</a>' +
        "</div>" +
        '<a class="lead__media" href="' + window.VP.escapeHtml(url) + '" data-post-link="' +
          window.VP.escapeHtml(post.id) + '" tabindex="-1" aria-hidden="true">' +
          window.VP.coverMarkup(post, { eager: true }) +
        "</a>" +
      "</article>"
    );
  }

  function startCardMarkup(post) {
    var url = window.VP.homePostUrl(post.id);
    var reading = window.VP.getReadingTime(post.content, true);

    return (
      '<a class="start-card" href="' + window.VP.escapeHtml(url) + '" data-post-link="' +
        window.VP.escapeHtml(post.id) + '">' +
        '<span class="start-card__title">' + window.VP.escapeHtml(post.title || "Без заголовка") + "</span>" +
        (reading ? '<span class="start-card__meta">' + window.VP.escapeHtml(reading) + "</span>" : "") +
      "</a>"
    );
  }

  function renderStartHere() {
    if (!startHere || !startHereGrid) return;

    var show = state.filter === "all" && !state.query && !state.postId && state.posts.length > 0;
    if (!show) {
      startHere.hidden = true;
      startHereGrid.innerHTML = "";
      return;
    }

    var featured = state.posts.filter(function (post) {
      return post.is_featured === true;
    });
    var source = featured.length >= START_HERE_LIMIT ? featured : state.posts;
    var selected = source.slice(0, START_HERE_LIMIT);

    if (!selected.length) {
      startHere.hidden = true;
      return;
    }

    startHereGrid.innerHTML = selected.map(startCardMarkup).join("");
    startHere.hidden = false;

    // Размещаем блок прямо перед основной сеткой статей.
    var feedSection = feed.querySelector(".feed");
    if (feedSection) {
      feedSection.parentNode.insertBefore(startHere, feedSection);
    }
  }

  function loadMoreMarkup(remaining) {
    return (
      '<div class="feed-more">' +
        '<button class="btn btn--secondary" type="button" data-load-more>' +
          "Показать ещё (" + remaining + ")" +
        "</button>" +
      "</div>"
    );
  }

  function skeletonCardMarkup() {
    return (
      '<div class="card card--skeleton" aria-hidden="true">' +
        '<div class="card__media skeleton"></div>' +
        '<div class="skeleton skeleton--tag"></div>' +
        '<div class="skeleton skeleton--card-title"></div>' +
        '<div class="skeleton skeleton--line"></div>' +
      "</div>"
    );
  }

  function skeletonMarkup(mode) {
    if (mode === "article") {
      return (
        '<div class="container article-header" aria-hidden="true">' +
          '<div class="skeleton skeleton--tag"></div>' +
          '<div class="skeleton skeleton--article-title"></div>' +
          '<div class="skeleton skeleton--article-title skeleton--title-short"></div>' +
          '<div class="skeleton skeleton--line"></div>' +
          '<div class="skeleton skeleton--line skeleton--line-short"></div>' +
        "</div>" +
        '<div class="container"><div class="article-cover skeleton"></div></div>' +
        '<div class="container"><div class="article-body article-skeleton" aria-hidden="true">' +
          '<div class="skeleton skeleton--line"></div>' +
          '<div class="skeleton skeleton--line"></div>' +
          '<div class="skeleton skeleton--line skeleton--line-short"></div>' +
          '<div class="skeleton skeleton--heading"></div>' +
          '<div class="skeleton skeleton--line"></div>' +
          '<div class="skeleton skeleton--line"></div>' +
        "</div></div>"
      );
    }

    if (mode === "grid") {
      var cards = "";
      for (var index = 0; index < 6; index += 1) cards += skeletonCardMarkup();
      return (
        '<section class="feed" aria-hidden="true">' +
          '<div class="section-bar"><span class="eyebrow">Загружаем материалы</span></div>' +
          '<div class="post-grid">' + cards + "</div>" +
        "</section>"
      );
    }

    return initialMarkup;
  }

  function emptyMarkup(filter) {
    if (filter !== "all") {
      var category = window.VP.getCategory(filter);
      return (
        '<section class="feed" aria-labelledby="filterTitle">' +
          '<header class="filter-head">' +
            '<p class="eyebrow">Рубрика</p>' +
            '<h1 class="filter-title" id="filterTitle">' + window.VP.escapeHtml(category.label) + "</h1>" +
            '<p class="filter-description">' + window.VP.escapeHtml(category.description) + "</p>" +
            '<p class="filter-count">Пока нет материалов</p>' +
          "</header>" +
          '<div class="state">' +
            '<h2 class="state__title">В этой рубрике пока пусто</h2>' +
            '<p class="state__text">Материалы появятся позже. А пока можно посмотреть всё, что уже вышло.</p>' +
            '<a class="btn" href="./" data-category="all">Смотреть все материалы</a>' +
          "</div>" +
        "</section>"
      );
    }

    var devHint = "";
    if (window.VP.isDevHost() && !window.VP.isConfigured) {
      devHint = '<p class="state__hint">Для локальной проверки укажите ключи Supabase в <code>config.js</code> и выполните SQL из папки <code>sql</code>.</p>';
    }

    return (
      '<section class="state">' +
        '<p class="eyebrow">Главное</p>' +
        '<h1 class="state__title">Здесь скоро появятся материалы</h1>' +
        '<p class="state__text">Редакция готовит первые тексты о деньгах, быте, документах и отношениях. Загляните чуть позже.</p>' +
        devHint +
      "</section>"
    );
  }

  function errorMarkup(message) {
    return (
      '<section class="state">' +
        '<p class="eyebrow">Не удалось загрузить</p>' +
        '<h1 class="state__title">Материалы временно недоступны</h1>' +
        '<p class="state__text">' + window.VP.escapeHtml(message || "Проверьте соединение и попробуйте ещё раз.") + "</p>" +
        '<button class="btn" type="button" data-retry>Попробовать снова</button>' +
        (window.VP.isDevHost() && !window.VP.isConfigured
          ? '<p class="state__hint">Ключи Supabase пока не указаны в <code>config.js</code>.</p>'
          : "") +
      "</section>"
    );
  }

  function notFoundMarkup() {
    return (
      '<section class="state">' +
        '<p class="eyebrow">404</p>' +
        '<h1 class="state__title">Статья не найдена</h1>' +
        '<p class="state__text">Возможно, материал удалён или ссылка устарела.</p>' +
        '<a class="btn" href="./" data-close-post>Все материалы</a>' +
      "</section>"
    );
  }

  function readerMarkup(post) {
    var category = window.VP.getCategory(post.category);
    var content = window.VP.renderMarkdown(post.content, {
      toc: true,
      postId: post.id,
      articleBody: true
    });
    var cover = window.VP.coverMarkup(post, { eager: true });

    return (
      '<article class="article article--inline">' +
        '<header class="container article-header">' +
          '<button class="text-btn reader-back" type="button" data-close-post>← Все материалы</button>' +
          '<nav class="breadcrumbs" aria-label="Вы находитесь здесь">' +
            '<a href="./" data-close-post>Главная</a>' +
            '<span aria-hidden="true">/</span>' +
            '<a href="' + window.VP.escapeHtml(window.VP.categoryUrl(category.id)) + '" data-category="' +
              window.VP.escapeHtml(category.id) + '">' + window.VP.escapeHtml(category.label) + "</a>" +
          "</nav>" +
          categoryLink(category.id, category.label) +
          '<h1 class="article-title">' + window.VP.escapeHtml(post.title || "Без заголовка") + "</h1>" +
          (post.excerpt ? '<p class="article-dek">' + window.VP.escapeHtml(post.excerpt) + "</p>" : "") +
          metaMarkup(post, "article-meta") +
        "</header>" +
        '<div class="container"><div class="article-cover">' + cover + "</div></div>" +
        '<div class="container article-layout">' +
          '<aside class="article-toc-float" data-article-toc aria-label="Содержание" hidden></aside>' +
          '<div class="article-body">' + content + "</div>" +
        "</div>" +
        '<div class="container">' +
          '<div class="article-footer">' +
            '<button class="text-btn" type="button" data-share-post data-share-title="' +
              window.VP.escapeHtml(post.title || "") + '">Поделиться</button>' +
            '<div class="article-footer__side">' +
              '<a class="text-btn" href="' + window.VP.escapeHtml(window.VP.categoryUrl(category.id)) +
                '" data-category="' + window.VP.escapeHtml(category.id) + '">Ещё в рубрике</a>' +
              '<a class="text-btn" href="#top">Наверх</a>' +
            "</div>" +
          "</div>" +
        "</div>" +
        '<div id="relatedSlot"></div>' +
      "</article>"
    );
  }

  /* ---------- Поиск ---------- */

  function matchesQuery(post, query) {
    var needle = String(query || "").toLowerCase();
    if (!needle) return true;

    return (
      String(post.title || "").toLowerCase().indexOf(needle) !== -1 ||
      String(post.excerpt || "").toLowerCase().indexOf(needle) !== -1 ||
      window.VP.plainText(post.content).toLowerCase().indexOf(needle) !== -1
    );
  }

  function searchResults() {
    return state.posts.filter(function (post) {
      return matchesQuery(post, state.query);
    });
  }

  function updateSearchHint(count) {
    if (!searchHint) return;
    if (!state.query) {
      searchHint.textContent = "";
      return;
    }
    if (!state.loaded) {
      searchHint.textContent = "Ищем…";
      return;
    }
    searchHint.textContent = count
      ? count + " " + window.VP.plural(count, ["результат", "результата", "результатов"])
      : "Ничего не найдено";
  }

  function renderSearch() {
    resetMeta();
    document.title = "Поиск: " + state.query + " — Вместе проще";

    var results = searchResults();
    updateSearchHint(results.length);

    var header =
      '<header class="filter-head">' +
        '<p class="eyebrow">Поиск</p>' +
        '<h1 class="filter-title">Результаты</h1>' +
        '<p class="filter-description">Материалы по запросу «' + window.VP.escapeHtml(state.query) + '».</p>' +
        '<p class="filter-count">' + countLabel(results.length) + "</p>" +
      "</header>";

    if (!results.length) {
      feed.innerHTML =
        '<section class="feed">' + header +
          '<div class="state">' +
            '<h2 class="state__title">Ничего не нашлось</h2>' +
            '<p class="state__text">Попробуйте другое слово или посмотрите все материалы.</p>' +
            '<button class="btn" type="button" data-clear-search>Очистить поиск</button>' +
          "</div>" +
        "</section>";
      return;
    }

    feed.innerHTML =
      '<section class="feed">' + header +
        '<div class="post-grid">' + results.map(cardMarkup).join("") + "</div>" +
      "</section>";
  }

  function applySearch(value) {
    state.query = String(value || "").trim();

    if (state.postId) {
      state.postId = null;
    }
    state.visibleCount = PAGE_SIZE;

    syncSearchUi();
    writeHistory(true);
    render({ scroll: false });
  }

  /* ---------- Сохранённое ---------- */

  function savedPosts() {
    var ids = window.VP.getBookmarks();
    return state.posts.filter(function (post) {
      return ids.indexOf(String(post.id)) !== -1;
    });
  }

  function renderSaved() {
    var posts = savedPosts();
    resetMeta();
    document.title = "Сохранённое — Вместе проще";
    window.VP.setActiveCategory(SAVED_FILTER);

    var header =
      '<header class="filter-head">' +
        '<p class="eyebrow">Закладки</p>' +
        '<h1 class="filter-title" id="filterTitle">Сохранённое</h1>' +
        '<p class="filter-description">Материалы, которые вы сохранили на этом устройстве. Закладки не привязаны к аккаунту.</p>' +
        '<p class="filter-count">' + countLabel(posts.length) + "</p>" +
      "</header>";

    if (!posts.length) {
      feed.innerHTML =
        '<section class="feed" aria-labelledby="filterTitle">' + header +
          '<div class="state">' +
            '<h2 class="state__title">Здесь пока пусто</h2>' +
            '<p class="state__text">Нажмите флажок «Сохранить» у понравившейся статьи — она появится в этом списке.</p>' +
            '<a class="btn" href="./" data-category="all">Смотреть все материалы</a>' +
          "</div>" +
        "</section>";
      return;
    }

    feed.innerHTML =
      '<section class="feed" aria-labelledby="filterTitle">' + header +
        '<div class="post-grid">' + posts.map(cardMarkup).join("") + "</div>" +
      "</section>";
  }

  /* ---------- Прогресс чтения ---------- */

  function updateReadingProgress() {
    if (!progress) return;
    if (!state.postId) {
      progress.hidden = true;
      progress.style.transform = "scaleX(0)";
      progressTicking = false;
      return;
    }

    var article = feed.querySelector(".article--inline");
    if (!article) {
      progress.hidden = true;
      progress.style.transform = "scaleX(0)";
      progressTicking = false;
      return;
    }

    var rect = article.getBoundingClientRect();
    var start = window.scrollY + rect.top;
    var end = start + article.offsetHeight - window.innerHeight;
    var ratio;
    if (end <= start) {
      ratio = 1;
    } else {
      ratio = Math.min(1, Math.max(0, (window.scrollY - start) / (end - start)));
    }

    progress.hidden = false;
    progress.style.transform = "scaleX(" + ratio + ")";
    progressTicking = false;
  }

  function requestReadingProgressUpdate() {
    if (!progress || progressTicking) return;
    progressTicking = true;
    window.requestAnimationFrame(updateReadingProgress);
  }

  window.addEventListener("scroll", requestReadingProgressUpdate, { passive: true });
  window.addEventListener("resize", requestReadingProgressUpdate);

  /* ---------- Отрисовка ---------- */

  function render(options) {
    options = options || {};
    feed.setAttribute("aria-busy", state.loading ? "true" : "false");
    syncHomeLayout();

    if (!state.loaded) {
      updateReadingProgress();
      return;
    }

    renderSidebar();

    if (state.error) {
      resetMeta();
      feed.innerHTML = errorMarkup(state.error);
      updateReadingProgress();
      return;
    }

    if (state.query) {
      renderStartHere();
      renderSearch();
      updateReadingProgress();
      return;
    }

    if (state.postId) {
      renderStartHere();
      renderReader();
      return;
    }

    if (state.filter === SAVED_FILTER) {
      renderStartHere();
      renderSaved();
      updateReadingProgress();
      return;
    }

    renderStartHere();

    if (!state.posts.length) {
      resetMeta();
      feed.innerHTML = emptyMarkup(state.filter);
      updateReadingProgress();
      return;
    }

    if (state.filter === "all") {
      renderHome();
    } else {
      renderFilter();
    }

    updateReadingProgress();

    if (options.scroll) {
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
      });
    }
  }

  function renderHome() {
    resetMeta();
    window.VP.setActiveCategory("all");
    renderStartHere();

    var lead = state.sort === "popular"
      ? state.posts[0]
      : state.posts.find(function (post) {
          return post.is_featured === true;
        }) || state.posts[0];
    var rest = state.posts.filter(function (post) {
      return post.id !== lead.id;
    });

    var html =
      '<section class="lead-section" aria-labelledby="leadHeading">' +
        '<div class="section-bar"><span class="eyebrow">Главное</span></div>' +
        leadMarkup(lead) +
      "</section>";

    if (rest.length) {
      var visible = rest.slice(0, state.visibleCount);
      html +=
        '<section class="feed" aria-labelledby="feedTitle">' +
          '<div class="section-bar"><h2 class="eyebrow" id="feedTitle">Ещё в выпуске</h2></div>' +
          '<div class="post-grid" id="mainPostGrid">' + visible.map(cardMarkup).join("") + "</div>" +
          (rest.length > state.visibleCount ? loadMoreMarkup(rest.length - state.visibleCount) : "") +
        "</section>";
    }

    feed.innerHTML = html;
    renderStartHere();
  }

  // Догружаем следующие карточки, не перерисовывая лид и блок «С чего начать».
  function showMorePosts(button) {
    if (state.filter !== "all" || state.query || state.postId) return;

    var lead = state.sort === "popular"
      ? state.posts[0]
      : state.posts.find(function (post) {
          return post.is_featured === true;
        }) || state.posts[0];
    var rest = state.posts.filter(function (post) {
      return post.id !== lead.id;
    });

    var grid = document.getElementById("mainPostGrid");
    if (!grid) return;

    var previousCount = grid.children.length;
    var next = rest.slice(previousCount, previousCount + PAGE_SIZE);
    if (!next.length) return;

    grid.insertAdjacentHTML("beforeend", next.map(cardMarkup).join(""));
    state.visibleCount = previousCount + next.length;

    var remaining = rest.length - state.visibleCount;
    if (remaining > 0) {
      button.textContent = "Показать ещё (" + remaining + ")";
    } else {
      var wrapper = button.closest(".feed-more");
      if (wrapper) wrapper.remove();
    }
  }

  function renderFilter() {
    var category = window.VP.getCategory(state.filter);
    var posts = state.posts.filter(function (post) {
      return post.category === state.filter;
    });

    resetMeta();
    document.title = category.label + " — Вместе проще";
    window.VP.setActiveCategory(state.filter);

    if (!posts.length) {
      feed.innerHTML = emptyMarkup(state.filter);
      return;
    }

    feed.innerHTML =
      '<section class="feed" aria-labelledby="filterTitle">' +
        '<header class="filter-head">' +
          '<p class="eyebrow">Рубрика</p>' +
          '<h1 class="filter-title" id="filterTitle">' + window.VP.escapeHtml(category.label) + "</h1>" +
          '<p class="filter-description">' + window.VP.escapeHtml(category.description) + "</p>" +
          '<p class="filter-count">' + countLabel(posts.length) + "</p>" +
        "</header>" +
        '<div class="post-grid">' + posts.map(cardMarkup).join("") + "</div>" +
      "</section>";
  }

  // Единая точка учёта просмотра: сюда приходят и прямой заход по ?post=...,
  // и клик по карточке в ленте, и возврат по истории браузера.
  var trackedViewIds = Object.create(null);

  function trackCurrentPostView(post) {
    if (!post || !post.id || trackedViewIds[post.id]) return;
    trackedViewIds[post.id] = true;

    window.VP.trackPostView(post).then(function (views) {
      if (typeof views !== "number") return;
      state.posts.forEach(function (item) {
        if (item.id === post.id) item.views_count = views;
      });
      state.posts = sortPosts(state.posts);
    });
  }

  function renderRelated(post) {
    var slot = document.getElementById("relatedSlot");
    if (!slot) return;

    slot.innerHTML =
      '<div class="container">' +
        window.VP.relatedSectionMarkup(post, state.posts, {
          url: window.VP.homePostUrl,
          inFeed: true
        }) +
      "</div>";
  }

  function renderReader() {
    var post = state.posts.find(function (item) {
      return item.id === state.postId;
    });

    if (!post) {
      resetMeta();
      feed.innerHTML = notFoundMarkup();
      updateReadingProgress();
      return;
    }

    window.VP.setActiveCategory(post.category);
    window.VP.updateArticleMeta(post);
    feed.innerHTML = readerMarkup(post);
    window.VP.initArticleToc(feed);

    // Просмотр статьи учитывается и в режиме ?post=..., и при переходе из ленты.
    trackCurrentPostView(post);
    renderRelated(post);

    var hashToScroll = initialHash || String(location.hash || "");
    initialHash = "";
    var scrolledToHeading = hashToScroll && window.VP.scrollToSection(hashToScroll, feed);
    if (!scrolledToHeading) {
      window.scrollTo({
        top: 0,
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
      });
    }
    updateReadingProgress();
  }

  /* ---------- Загрузка ---------- */

  async function load() {
    state.loading = true;
    state.loaded = false;
    state.error = null;

    feed.setAttribute("aria-busy", "true");
    feed.innerHTML = skeletonMarkup(state.postId ? "article" : (state.filter === "all" ? "home" : "grid"));

    if (!window.VP.supabase) {
      state.loading = false;
      state.loaded = true;
      state.posts = [];
      render({ scroll: false });
      return;
    }

    // Сначала получаем актуальные рубрики, чтобы прямые ссылки ?cat=... не сбрасывались.
    await window.VP.fetchCategories();
    if (
      state.filter !== "all" &&
      state.filter !== SAVED_FILTER &&
      !categoryExists(state.filter)
    ) {
      state.filter = "all";
      writeHistory(true);
    }

    var result = await window.VP.fetchPublishedPosts();
    state.loading = false;
    state.loaded = true;

    if (result.error) {
      console.error("Ошибка загрузки статей:", result.error);
      state.error = window.VP.isConfigured
        ? "Проверьте соединение и обновите страницу."
        : "Сайт пока не подключён к базе данных.";
      render({ scroll: false });
      return;
    }

    state.posts = sortPosts(result.data);
    state.legacy = result.legacy;
    if (result.legacy) {
      console.info("Статьи загружены по старой схеме: выполните sql/migration_v2.sql, чтобы включить статусы и стили обложек.");
    }

    render({ scroll: false });
  }

  /* ---------- События ---------- */

  // Делегирование нужно, потому что рубрики в шапке дорисовываются после загрузки из БД.
  document.querySelectorAll(".rubrics").forEach(function (nav) {
    nav.addEventListener("click", function (event) {
      var link = event.target.closest("a[data-category]");
      if (!link || !nav.contains(link)) return;
      event.preventDefault();
      navigate({ filter: link.getAttribute("data-category"), postId: null, query: "" }, false);
    });
  });

  document.querySelectorAll(".sort-switch [data-sort]").forEach(function (button) {
    button.addEventListener("click", function () {
      if (button.getAttribute("data-sort") === state.sort) return;
      navigate({ sort: button.getAttribute("data-sort") }, true);
    });
  });

  feed.addEventListener("click", function (event) {
    var retry = event.target.closest("[data-retry]");
    if (retry) {
      load();
      return;
    }

    var closeTrigger = event.target.closest("[data-close-post]");
    if (closeTrigger) {
      event.preventDefault();
      navigate({ postId: null, query: "" }, false);
      return;
    }

    var clearTrigger = event.target.closest("[data-clear-search]");
    if (clearTrigger) {
      applySearch("");
      if (searchInput) searchInput.focus();
      return;
    }

    var moreTrigger = event.target.closest("[data-load-more]");
    if (moreTrigger) {
      showMorePosts(moreTrigger);
      return;
    }

    var postLink = event.target.closest("[data-post-link]");
    if (postLink) {
      event.preventDefault();
      navigate({ postId: postLink.getAttribute("data-post-link"), query: "" }, false);
      return;
    }

    var categoryLinkElement = event.target.closest("[data-category]");
    if (categoryLinkElement) {
      event.preventDefault();
      navigate({ filter: categoryLinkElement.getAttribute("data-category"), postId: null, query: "" }, false);
    }
  });

  if (sidebar) {
    sidebar.addEventListener("click", function (event) {
      var button = event.target.closest("[data-next-tip]");
      if (!button) return;
      showNextSidebarTip();
    });
  }

  if (searchForm) {
    searchForm.addEventListener("submit", function (event) {
      event.preventDefault();
      window.clearTimeout(searchTimer);
      applySearch(searchInput ? searchInput.value : "");
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", function () {
      var value = searchInput.value;
      window.clearTimeout(searchTimer);
      searchTimer = window.setTimeout(function () {
        applySearch(value);
      }, 90);
    });

    searchInput.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        event.preventDefault();
        window.clearTimeout(searchTimer);
        applySearch("");
      }
    });
  }

  if (searchClear) {
    searchClear.addEventListener("click", function () {
      applySearch("");
      if (searchInput) searchInput.focus();
    });
  }

  window.addEventListener("popstate", function (event) {
    var saved = event.state;

    if (saved && typeof saved === "object" && ("filter" in saved || "postId" in saved)) {
      state.filter = isKnownFilter(saved.filter) ? saved.filter : "all";
      state.sort = saved.sort === "popular" ? "popular" : "new";
      state.postId = saved.postId || null;
      state.query = String(saved.query || "");
    } else {
      state.filter = filterFromLocation();
      state.sort = sortFromLocation();
      state.postId = postIdFromLocation();
      state.query = "";
    }
    state.posts = sortPosts(state.posts);
    state.visibleCount = PAGE_SIZE;

    syncSearchUi();
    syncSortUi();
    render({ scroll: true });
  });

  // Совместимость со старыми ссылками вида ./#money и якорями внутри статьи.
  window.addEventListener("hashchange", function () {
    var hash = String(location.hash || "").replace(/^#/, "");
    if (hash === "all" || categoryExists(hash)) {
      navigate({ filter: hash, postId: null, query: "" }, true);
    } else if (state.postId) {
      if (!window.VP.scrollToSection(location.hash, feed)) {
        window.scrollTo({
          top: 0,
          behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
        });
      }
    }
  });

  /* ---------- Запуск ---------- */

  state.filter = filterFromLocation();
  state.sort = sortFromLocation();
  state.postId = postIdFromLocation();
  state.query = "";
  syncSearchUi();
  syncSortUi();
  syncHomeLayout();
  showSidebarTip(0);

  try {
    var initialUrl = urlFor({ filter: state.filter, sort: state.sort, postId: state.postId });
    history.replaceState(historySnapshot(), "", initialUrl + initialHash);
  } catch (error) {
    console.warn("Не удалось нормализовать адрес страницы:", error);
  }

  load();
})();
