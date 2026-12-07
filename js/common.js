/* ============================================================
   «Вместе проще» — общие функции и клиент Supabase
   ============================================================ */
(function () {
  "use strict";

  var rawConfig = window.APP_CONFIG || {};
  var config = {
    SUPABASE_URL: String(rawConfig.SUPABASE_URL || "").trim(),
    SUPABASE_ANON_KEY: String(rawConfig.SUPABASE_ANON_KEY || "").trim(),
    MEDIA_BUCKET: String(rawConfig.MEDIA_BUCKET || "media").trim() || "media"
  };

  var hasPlaceholders = /YOUR-PROJECT|YOUR_SUPABASE|YOUR_ANON|PLACEHOLDER|PASTE_/i.test(
    config.SUPABASE_URL + " " + config.SUPABASE_ANON_KEY
  );
  var isConfigured = Boolean(
    config.SUPABASE_URL &&
    config.SUPABASE_ANON_KEY &&
    /^https?:\/\//i.test(config.SUPABASE_URL) &&
    !hasPlaceholders
  );

  // В редакционной панели нужны все рубрики, включая пустые.
  var isAdminPage = Boolean(document.body && document.body.classList.contains("admin-page"));

  var client = null;
  if (isConfigured && window.supabase && typeof window.supabase.createClient === "function") {
    try {
      client = window.supabase.createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false
        }
      });
    } catch (error) {
      console.error("Не удалось создать клиент Supabase:", error);
    }
  }

  /* ---------- Версия для слабовидящих ---------- */

  var A11Y_STORAGE_KEY = "vp_a11y";
  var A11Y_DEFAULTS = {
    enabled: false,
    font: "100",
    scheme: "normal",
    spacing: "normal",
    images: "show"
  };

  function a11yDefaults() {
    return Object.assign({}, A11Y_DEFAULTS);
  }

  function a11yOption(value, allowed, fallback) {
    var string = String(value == null ? "" : value);
    return allowed.indexOf(string) === -1 ? fallback : string;
  }

  function readA11yState() {
    var state = a11yDefaults();
    var raw;
    try {
      raw = window.localStorage.getItem(A11Y_STORAGE_KEY);
    } catch (error) {
      return state;
    }
    if (!raw) return state;

    var parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (error) {
      return state;
    }
    if (!parsed || typeof parsed !== "object") return state;

    state.enabled = parsed.enabled === true;
    state.font = a11yOption(parsed.font, ["100", "125", "150"], state.font);
    state.scheme = a11yOption(parsed.scheme, ["normal", "dark", "blue"], state.scheme);
    state.spacing = a11yOption(parsed.spacing, ["normal", "wide"], state.spacing);
    state.images = a11yOption(parsed.images, ["show", "hidden"], state.images);
    return state;
  }

  function storeA11yState(state) {
    try {
      window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(state));
    } catch (error) {
      console.warn("Не удалось сохранить настройки доступности:", error);
    }
  }

  function setRootData(name, value) {
    var root = document.documentElement;
    if (value) root.setAttribute(name, value);
    else root.removeAttribute(name);
  }

  function a11yGroup(name, label, options) {
    var buttons = options.map(function (option) {
      return '<button type="button" data-vp-' + name + '="' + option[0] +
        '" aria-pressed="false">' + option[1] + "</button>";
    });

    return (
      '<div class="vp-a11y-group" role="group" aria-label="' + label + '">' +
        '<span class="vp-a11y-group__label">' + label + "</span>" +
        buttons.join("") +
      "</div>"
    );
  }

  function buildA11yPanel() {
    var existing = document.getElementById("vpA11yPanel");
    if (existing) return existing;

    var panel = document.createElement("div");
    panel.className = "vp-a11y-panel";
    panel.id = "vpA11yPanel";
    panel.hidden = true;
    panel.setAttribute("role", "region");
    panel.setAttribute("aria-label", "Настройки версии для слабовидящих");
    panel.innerHTML =
      '<div class="vp-a11y-panel__inner">' +
        '<strong class="vp-a11y-panel__title">Версия для слабовидящих</strong>' +
        a11yGroup("font", "Размер шрифта", [
          ["100", "100%"], ["125", "125%"], ["150", "150%"]
        ]) +
        a11yGroup("scheme", "Цветовая схема", [
          ["normal", "Обычная"], ["dark", "Тёмная"], ["blue", "Голубая"]
        ]) +
        a11yGroup("spacing", "Межбуквенный интервал", [
          ["normal", "Стандартный"], ["wide", "Увеличенный"]
        ]) +
        a11yGroup("images", "Изображения", [
          ["show", "Показывать"], ["hidden", "Скрывать"]
        ]) +
        '<button class="vp-a11y-panel__reset" type="button" data-vp-a11y-reset>Обычная версия</button>' +
      "</div>";

    document.body.insertBefore(panel, document.body.firstChild);
    return panel;
  }

  function syncA11yPressed(panel, name, value) {
    var attribute = "data-vp-" + name;
    panel.querySelectorAll("[" + attribute + "]").forEach(function (button) {
      button.setAttribute("aria-pressed", button.getAttribute(attribute) === value ? "true" : "false");
    });
  }

  function applyA11yState(state, panel, toggle) {
    var root = document.documentElement;
    root.classList.toggle("vp-a11y", state.enabled);
    setRootData("data-vp-a11y", state.enabled ? "on" : "");
    setRootData("data-vp-font", state.font);
    setRootData("data-vp-scheme", state.scheme === "normal" ? "" : state.scheme);
    setRootData("data-vp-spacing", state.spacing === "wide" ? "wide" : "");
    setRootData("data-vp-images", state.images === "hidden" ? "hidden" : "");

    if (panel) {
      panel.hidden = !state.enabled;
      syncA11yPressed(panel, "font", state.font);
      syncA11yPressed(panel, "scheme", state.scheme);
      syncA11yPressed(panel, "spacing", state.spacing);
      syncA11yPressed(panel, "images", state.images);
    }
    if (toggle) {
      toggle.setAttribute("aria-pressed", state.enabled ? "true" : "false");
    }
  }

  function initAccessibility() {
    var toggle = document.querySelector("[data-vp-a11y-toggle]");
    if (!toggle || !document.body) return;

    var panel = buildA11yPanel();
    var state = readA11yState();
    applyA11yState(state, panel, toggle);

    toggle.addEventListener("click", function () {
      if (state.enabled) {
        state = a11yDefaults();
      } else {
        state.enabled = true;
      }
      storeA11yState(state);
      applyA11yState(state, panel, toggle);
    });

    panel.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || typeof target.closest !== "function") return;
      var button = target.closest("button");
      if (!button || !panel.contains(button)) return;

      if (button.hasAttribute("data-vp-a11y-reset")) {
        state = a11yDefaults();
        storeA11yState(state);
        applyA11yState(state, panel, toggle);
        return;
      }

      var keys = ["font", "scheme", "spacing", "images"];
      for (var index = 0; index < keys.length; index += 1) {
        var key = keys[index];
        var attribute = "data-vp-" + key;
        if (!button.hasAttribute(attribute)) continue;
        state[key] = button.getAttribute(attribute);
        storeA11yState(state);
        applyA11yState(state, panel, toggle);
        return;
      }
    });
  }

  initAccessibility();

  var CATEGORIES = [
    { id: "money", label: "Деньги", description: "Про бюджет, траты и общие финансовые цели." },
    { id: "home", label: "Быт", description: "Про дом, порядок и договорённости, которые облегчают жизнь." },
    { id: "docs", label: "Документы", description: "Про бумаги, которые важно не потерять, и спокойные чек-листы." },
    { id: "relationships", label: "Отношения", description: "Про разговоры, границы и внимание друг к другу." }
  ];

  // В навигации показываем только рубрики из БД или кэша.
  // CATEGORIES выше остаётся справочником старых slug-ов для совместимости ссылок.
  var categories = [];
  var CATEGORY_MAP = {};
  var CATEGORY_CACHE_KEY = "vp_categories_cache_v2";
  var VISIBLE_CATEGORY_CACHE_KEY = "vp_categories_visible_v2";
  // null — данные ещё не загружены: рубрики не фильтруем.
  var visibleCategoryIds = null;
  var categoriesLoaded = false;
  var categoriesRequest = null;

  function rebuildCategoryMap() {
    CATEGORY_MAP = {};
    categories.forEach(function (category) {
      CATEGORY_MAP[category.id] = category;
    });
  }

  // Рубрики всегда упорядочены по sort_order, затем по id из БД.
  function categorySortValue(item) {
    var value = item && item.sort_order != null ? item.sort_order : item && item.sortOrder;
    return Number(value) || 0;
  }

  function categoryDbId(item) {
    if (!item) return null;
    var value = item.dbId != null ? item.dbId : item.id;
    var number = Number(value);
    return isNaN(number) ? null : number;
  }

  function compareCategories(a, b) {
    var byOrder = categorySortValue(a) - categorySortValue(b);
    if (byOrder) return byOrder;

    var idA = categoryDbId(a);
    var idB = categoryDbId(b);
    if (idA !== null && idB !== null && idA !== idB) return idA - idB;

    var nameA = String((a && (a.name || a.label)) || "");
    var nameB = String((b && (b.name || b.label)) || "");
    return nameA.localeCompare(nameB, "ru");
  }

  rebuildCategoryMap();

  function categoryLabelFromId(id) {
    var known = CATEGORIES.find(function (category) {
      return category.id === id;
    });
    if (known) return known.label;
    return String(id || "")
      .split("-")
      .filter(Boolean)
      .map(function (part) {
        return part.charAt(0).toUpperCase() + part.slice(1);
      })
      .join(" ") || "Материалы";
  }

  function categoryDescription(label, id) {
    var known = CATEGORIES.find(function (category) {
      return category.id === id || category.label.toLowerCase() === String(label || "").toLowerCase();
    });
    return known ? known.description : "Материалы рубрики «" + label + "».";
  }

  function categorySlug(name, dbId) {
    var value = String(name || "").trim();
    var known = CATEGORIES.find(function (category) {
      return category.label.toLowerCase() === value.toLowerCase();
    });
    if (known) return known.id;
    return slugifyHeading(value) || "rubric-" + dbId;
  }

  function persistCategories() {
    var stored = categories.map(function (category) {
      return {
        id: category.id,
        label: category.label,
        description: category.description,
        dbId: category.dbId || null,
        sortOrder: Number(category.sortOrder) || 0
      };
    });

    try {
      window.localStorage.setItem(CATEGORY_CACHE_KEY, JSON.stringify(stored));
    } catch (error) {
      console.warn("Не удалось кэшировать рубрики:", error);
    }
  }

  function readVisibleCategoryCache() {
    try {
      var raw = window.localStorage.getItem(VISIBLE_CATEGORY_CACHE_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (!Array.isArray(parsed)) return false;
      visibleCategoryIds = parsed.filter(function (id) {
        return typeof id === "string" && id;
      });
      return true;
    } catch (error) {
      console.warn("Не удалось прочитать кэш видимых рубрик:", error);
      return false;
    }
  }

  function persistVisibleCategories() {
    try {
      window.localStorage.setItem(
        VISIBLE_CATEGORY_CACHE_KEY,
        JSON.stringify(visibleCategoryIds || [])
      );
    } catch (error) {
      console.warn("Не удалось кэшировать видимые рубрики:", error);
    }
  }

  // Рубрики без опубликованных материалов скрываются на всех публичных страницах.
  function applyVisibleCategories() {
    if (!visibleCategoryIds) return false;

    var visible = Object.create(null);
    visibleCategoryIds.forEach(function (id) {
      visible[id] = true;
    });

    var kept = categories.filter(function (category) {
      return visible[category.id];
    });
    if (kept.length === categories.length) return false;

    categories.splice.apply(categories, [0, categories.length].concat(kept));
    rebuildCategoryMap();
    return true;
  }

  // Применяет новый порядок рубрик к интерфейсу и кэшу (после сохранения в БД).
  function applyCategoryOrder(orderedIds) {
    if (!Array.isArray(orderedIds) || !orderedIds.length) return false;

    var byId = {};
    categories.forEach(function (category) {
      byId[category.id] = category;
    });

    var ordered = [];
    orderedIds.forEach(function (id) {
      var category = byId[id];
      if (category && ordered.indexOf(category) === -1) ordered.push(category);
    });
    categories.forEach(function (category) {
      if (ordered.indexOf(category) === -1) ordered.push(category);
    });
    if (!ordered.length) return false;

    ordered.forEach(function (category, index) {
      category.sortOrder = index;
    });
    categories.splice.apply(categories, [0, categories.length].concat(ordered));
    rebuildCategoryMap();
    persistCategories();
    syncSuggestCategories();
    syncCategoryNav();
    document.dispatchEvent(new CustomEvent("vp:categories", { detail: categories.slice() }));
    return true;
  }

  function applyCategoryRows(rows, persist, notify) {
    if (!Array.isArray(rows) || !rows.length) return false;

    var sorted = rows.slice().sort(compareCategories);

    var used = {};
    var mapped = [];

    sorted.forEach(function (row) {
      var name = String(row.name || "").trim();
      if (!name) return;

      var id = categorySlug(name, row.id);
      if (used[id]) id = id + "-" + row.id;
      used[id] = true;

      mapped.push({
        id: id,
        label: name,
        description: categoryDescription(name, id),
        dbId: row.id,
        sortOrder: Number(row.sort_order) || 0
      });
    });

    if (!mapped.length) return false;

    categories.splice.apply(categories, [0, categories.length].concat(mapped));
    rebuildCategoryMap();

    if (persist) persistCategories();
    if (notify !== false) {
      document.dispatchEvent(new CustomEvent("vp:categories", { detail: categories.slice() }));
    }
    return true;
  }

  function readCachedCategories() {
    try {
      var raw = window.localStorage.getItem(CATEGORY_CACHE_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (!Array.isArray(parsed)) return false;

      var cached = parsed.filter(function (item) {
        return item && typeof item.id === "string" && typeof item.label === "string";
      }).map(function (item) {
        return {
          id: item.id,
          label: item.label,
          description: item.description || categoryDescription(item.label, item.id),
          dbId: item.dbId || null,
          sortOrder: Number(item.sortOrder) || 0
        };
      });

      if (visibleCategoryIds) {
        var visible = Object.create(null);
        visibleCategoryIds.forEach(function (id) {
          visible[id] = true;
        });
        cached = cached.filter(function (item) {
          return visible[item.id];
        });
      }

      if (!cached.length) return false;
      cached.sort(compareCategories);
      categories.splice.apply(categories, [0, categories.length].concat(cached));
      rebuildCategoryMap();
      return true;
    } catch (error) {
      console.warn("Не удалось прочитать кэш рубрик:", error);
      return false;
    }
  }

  function seedCategoryFromLocation() {
    var id = "";
    try {
      id = new URLSearchParams(location.search).get("cat") || "";
    } catch (error) {
      id = "";
    }
    if (!id) {
      var hash = String(location.hash || "").replace(/^#/, "");
      if (hash && hash !== "all" && hash !== "top") id = hash;
    }
    if (!id || id === "all" || id === "saved" || CATEGORY_MAP[id]) return;

    var label = categoryLabelFromId(id);
    categories.push({
      id: id,
      label: label,
      description: categoryDescription(label, id),
      dbId: null,
      sortOrder: 0,
      stub: true
    });
    rebuildCategoryMap();
  }

  // Возвращает id рубрик, в которых есть хотя бы одна опубликованная статья.
  // null означает, что проверить не удалось — тогда рубрики не скрываем.
  async function fetchCategoryVisibility() {
    if (!client) return null;

    var attempts = [
      { fields: "id,category,status,publish_at", filterByStatus: true },
      { fields: "id,category,status", filterByStatus: true },
      { fields: "id,category,status", filterByStatus: false },
      { fields: "id,category", filterByStatus: false }
    ];

    var response = null;
    for (var index = 0; index < attempts.length; index += 1) {
      var query = client.from("posts").select(attempts[index].fields);
      if (attempts[index].filterByStatus) query = query.eq("status", "published");
      response = await query;
      if (!response.error || !isMissingColumnError(response.error)) break;
    }

    if (!response || response.error || !Array.isArray(response.data)) return null;

    var seen = Object.create(null);
    response.data.forEach(function (post) {
      if (!isPubliclyVisible(post)) return;
      var id = String((post && post.category) || "");
      if (id) seen[id] = true;
    });
    return Object.keys(seen);
  }

  async function fetchCategories(options) {
    options = options || {};

    if (!client) {
      return { data: categories.slice(), error: null, fallback: true };
    }
    if (categoriesRequest && !options.force) return categoriesRequest;

    var request = (async function () {
      var response = await client
        .from("categories")
        .select("id,name,sort_order")
        .order("sort_order", { ascending: true })
        .order("id", { ascending: true });

      if (response.error) {
        categoriesLoaded = false;
        return { data: categories.slice(), error: response.error, fallback: true };
      }

      var applied = applyCategoryRows(response.data, false, false);
      if (!applied) {
        categoriesLoaded = false;
        return { data: categories.slice(), error: null, fallback: true };
      }

      var visible = isAdminPage ? null : await fetchCategoryVisibility();
      if (visible) {
        visibleCategoryIds = visible;
        applyVisibleCategories();
        persistVisibleCategories();
      }

      persistCategories();
      document.dispatchEvent(new CustomEvent("vp:categories", { detail: categories.slice() }));

      categoriesLoaded = true;
      return { data: categories.slice(), error: null, fallback: false };
    })().catch(function (error) {
      categoriesLoaded = false;
      return { data: categories.slice(), error: error, fallback: true };
    });

    categoriesRequest = request;
    try {
      return await request;
    } finally {
      if (categoriesRequest === request) categoriesRequest = null;
    }
  }

  function syncSuggestCategories() {
    var select = document.getElementById("suggestCategory");
    if (!select) return;

    var previous = select.value;
    var options = ['<option value="">Без рубрики</option>'].concat(categories.map(function (category) {
      return '<option value="' + escapeHtml(category.id) + '">' + escapeHtml(category.label) + "</option>";
    }));

    select.innerHTML = options.join("");
    if (categories.some(function (category) { return category.id === previous; })) {
      select.value = previous;
    }
  }

  // Пункты навигации строим только из реальных рубрик, без stub-записей из URL.
  function navCategories() {
    return categories.filter(function (category) {
      return category && !category.stub;
    });
  }

  function categoryNavLink(category) {
    var link = document.createElement("a");
    link.textContent = category.label;
    link.setAttribute("href", categoryUrl(category.id));
    link.setAttribute("data-category", category.id);
    link.setAttribute("data-vp-category-link", "true");
    return link;
  }

  // Динамические рубрики добавляем только в левую группу: сразу после «Все»
  // и перед «Сохранённым». На страницах без «Сохранённого» — в конец левой группы.
  function categoryNavTarget(nav) {
    var group = nav.querySelector('[data-nav-group="left"]');
    if (group) {
      return {
        parent: group,
        anchor: group.querySelector(".rubrics__saved") || null
      };
    }

    // Запасной вариант для разметки без групп.
    var selectors = [".rubrics__saved", ".rubrics__templates", ".rubrics__game", ".rubrics__about"];
    for (var index = 0; index < selectors.length; index += 1) {
      var element = nav.querySelector(selectors[index]);
      if (element) return { parent: nav, anchor: element };
    }
    return { parent: nav, anchor: null };
  }

  function syncCategoryNav() {
    var items = navCategories();

    document.querySelectorAll(".rubrics").forEach(function (nav) {
      // Удаляем все ранее отрендеренные динамические рубрики перед вставкой.
      Array.prototype.slice.call(nav.querySelectorAll("a[data-vp-category-link]")).forEach(function (link) {
        link.remove();
      });

      var target = categoryNavTarget(nav);
      items.forEach(function (category) {
        target.parent.insertBefore(categoryNavLink(category), target.anchor);
      });
    });

    document.querySelectorAll('.footer-nav[aria-label="Рубрики в подвале"]').forEach(function (nav) {
      Array.prototype.slice.call(nav.querySelectorAll("a")).forEach(function (link) {
        link.remove();
      });

      if (!items.length) {
        var allLink = document.createElement("a");
        allLink.setAttribute("href", "./");
        allLink.textContent = "Все материалы";
        nav.appendChild(allLink);
        return;
      }

      items.forEach(function (category) {
        nav.appendChild(categoryNavLink(category));
      });
    });
  }

  document.addEventListener("vp:categories", function () {
    syncSuggestCategories();
    syncCategoryNav();
  });

  var COVER_VARIANTS = [
    { id: "default", label: "Базовая" },
    { id: "coral", label: "Коралл" },
    { id: "ink", label: "Тёмная" },
    { id: "mint", label: "Мята" },
    { id: "sand", label: "Песок" },
    { id: "grid", label: "Сетка" }
  ];

  var COVER_VARIANT_IDS = COVER_VARIANTS.map(function (variant) {
    return variant.id;
  });

  var WORDS_PER_MINUTE = 150;

  var MONTHS = [
    "января", "февраля", "марта", "апреля", "мая", "июня",
    "июля", "августа", "сентября", "октября", "ноября", "декабря"
  ];
  var MONTHS_SHORT = [
    "янв", "фев", "мар", "апр", "мая", "июн",
    "июл", "авг", "сен", "окт", "ноя", "дек"
  ];

  var DEFAULT_OG_IMAGE = "https://vmesteproshe.github.io/assets/og-cover.png";

  function getCategory(id) {
    return CATEGORY_MAP[id] || { id: id || "", label: "Материалы", description: "" };
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatDate(value, short) {
    if (!value) return "";
    var date = new Date(value);
    if (isNaN(date.getTime())) return "";
    if (short) {
      return date.getDate() + " " + MONTHS_SHORT[date.getMonth()] + " " + date.getFullYear();
    }
    return date.getDate() + " " + MONTHS[date.getMonth()] + " " + date.getFullYear();
  }

  function toIsoDate(value) {
    var date = value ? new Date(value) : new Date();
    if (isNaN(date.getTime())) return "";
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");
    return date.getFullYear() + "-" + month + "-" + day;
  }

  function plainText(markdown) {
    return String(markdown || "")
      .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[#>*_`~|]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function readingMinutes(markdown) {
    var text = plainText(markdown);
    if (!text) return 1;
    var words = text.split(" ").filter(Boolean).length;
    return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
  }

  function getReadingTime(markdown, short) {
    var minutes = readingMinutes(markdown);
    return short ? minutes + " мин" : minutes + " мин чтения";
  }

  function normalizeCoverVariant(value) {
    var variant = String(value || "").trim().toLowerCase();
    return COVER_VARIANT_IDS.indexOf(variant) === -1 ? "default" : variant;
  }

  function normalizePost(post) {
    var normalized = Object.assign({}, post || {});
    normalized.status = normalized.status === "draft" ? "draft" : "published";
    normalized.cover_variant = normalizeCoverVariant(normalized.cover_variant);
    normalized.is_featured = normalized.is_featured === true;
    // До применения миграции v8 колонки views_count нет — считаем просмотры нулём.
    var views = Number(normalized.views_count);
    normalized.views_count = isFinite(views) && views > 0 ? Math.floor(views) : 0;
    return normalized;
  }

  function isPublished(post) {
    return !post || !post.status || post.status === "published";
  }

  // Публикация доступна только после наступления publish_at (если он задан).
  // Проверка дублирует RLS и защиты от старой схемы без колонки publish_at.
  function isPubliclyVisible(post) {
    if (!post) return false;
    if (post.status && post.status !== "published") return false;
    if (post.publish_at) {
      var time = new Date(post.publish_at).getTime();
      if (isFinite(time) && time > Date.now()) return false;
    }
    return true;
  }

  function isMissingColumnError(error) {
    var message = error && (error.message || error.details || error.hint);
    return /42703|PGRST204|column .* does not exist|schema cache/i.test(String(message || ""));
  }

  function plural(count, forms) {
    var number = Math.abs(Number(count)) % 100;
    var last = number % 10;
    if (number > 10 && number < 20) return forms[2];
    if (last > 1 && last < 5) return forms[1];
    if (last === 1) return forms[0];
    return forms[2];
  }

  function fallbackText(markdown) {
    return "<p>" + escapeHtml(markdown || "")
      .replace(/\n{2,}/g, "</p><p>")
      .replace(/\n/g, "<br>") + "</p>";
  }

  // Состояние чек-листов хранится отдельно для каждой статьи.
  var CHECKLIST_KEY_PREFIX = "vp_checklist_";

  function checklistStorageKey(postId) {
    return CHECKLIST_KEY_PREFIX + postId;
  }

  function readChecklistState(postId) {
    if (!postId) return [];
    try {
      var raw = window.localStorage.getItem(checklistStorageKey(postId));
      var parsed = raw ? JSON.parse(raw) : null;
      if (!Array.isArray(parsed)) return [];
      return parsed.map(function (value) {
        return Number(value);
      }).filter(function (value) {
        return isFinite(value) && value >= 0 && Math.floor(value) === value;
      });
    } catch (error) {
      console.warn("Не удалось прочитать отметки чек-листа:", error);
      return [];
    }
  }

  function storeChecklistState(postId, checkedIndexes) {
    if (!postId) return;
    try {
      window.localStorage.setItem(checklistStorageKey(postId), JSON.stringify(checkedIndexes));
    } catch (error) {
      console.warn("Не удалось сохранить отметки чек-листа:", error);
    }
  }

  function checklistBoxes(container) {
    return Array.prototype.slice.call(
      container.querySelectorAll('input[type="checkbox"][data-vp-checklist-index]')
    );
  }

  function updateChecklistProgress(wrapper) {
    if (!wrapper) return;
    var boxes = checklistBoxes(wrapper);
    if (!boxes.length) return;

    var done = boxes.filter(function (box) { return box.checked; }).length;
    var progress = wrapper.querySelector(".checklist__progress");
    if (progress) progress.textContent = "Выполнено " + done + " из " + boxes.length;

    var reset = wrapper.querySelector("[data-vp-checklist-reset]");
    if (reset) reset.disabled = done === 0;
  }

  function initChecklists(container, postId) {
    if (!postId) return;

    var stored = readChecklistState(postId);
    var lists = [];

    checklistBoxes(container).forEach(function (checkbox) {
      var index = Number(checkbox.getAttribute("data-vp-checklist-index"));
      if (stored.indexOf(index) !== -1) {
        checkbox.setAttribute("checked", "checked");
      } else {
        checkbox.removeAttribute("checked");
      }

      var list = checkbox.closest("ul, ol");
      if (list && lists.indexOf(list) === -1) lists.push(list);
    });

    lists.forEach(function (list) {
      var wrapper = document.createElement("div");
      wrapper.className = "checklist";
      wrapper.setAttribute("data-vp-post", String(postId));

      var bar = document.createElement("div");
      bar.className = "checklist__bar";

      var progress = document.createElement("span");
      progress.className = "checklist__progress";

      var reset = document.createElement("button");
      reset.type = "button";
      reset.className = "text-btn checklist__reset";
      reset.setAttribute("data-vp-checklist-reset", "");
      reset.textContent = "Сбросить отметки";

      bar.appendChild(progress);
      bar.appendChild(reset);
      wrapper.appendChild(bar);

      if (list.parentNode) list.parentNode.insertBefore(wrapper, list);
      wrapper.appendChild(list);
      updateChecklistProgress(wrapper);
    });
  }

  document.addEventListener("change", function (event) {
    var checkbox = event.target;
    if (!checkbox || checkbox.tagName !== "INPUT" || checkbox.type !== "checkbox") return;
    if (!checkbox.hasAttribute("data-vp-checklist-index")) return;

    var wrapper = checkbox.closest(".checklist");
    if (!wrapper) return;

    var postId = wrapper.getAttribute("data-vp-post") || "";
    var index = Number(checkbox.getAttribute("data-vp-checklist-index"));
    if (!postId || !isFinite(index)) return;

    var checked = readChecklistState(postId).filter(function (value) {
      return value !== index;
    });
    if (checkbox.checked) checked.push(index);
    checked.sort(function (a, b) { return a - b; });

    storeChecklistState(postId, checked);
    updateChecklistProgress(wrapper);
  });

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") return;

    if (target.closest("[data-print]")) {
      event.preventDefault();
      window.print();
      return;
    }

    var reset = target.closest("[data-vp-checklist-reset]");
    if (!reset) return;

    var wrapper = reset.closest(".checklist");
    if (!wrapper) return;

    event.preventDefault();
    var postId = wrapper.getAttribute("data-vp-post") || "";
    var listIndexes = checklistBoxes(wrapper).map(function (box) {
      return Number(box.getAttribute("data-vp-checklist-index"));
    });
    var checked = readChecklistState(postId).filter(function (index) {
      return listIndexes.indexOf(index) === -1;
    });

    storeChecklistState(postId, checked);
    checklistBoxes(wrapper).forEach(function (box) {
      box.checked = false;
    });
    updateChecklistProgress(wrapper);
  });

  /* ---------- Закладки без регистрации ---------- */

  var BOOKMARKS_KEY = "vp_bookmarks";

  function readBookmarks() {
    try {
      var raw = window.localStorage.getItem(BOOKMARKS_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      if (!Array.isArray(parsed)) return [];

      var seen = Object.create(null);
      return parsed.map(function (value) {
        return value == null ? "" : String(value);
      }).filter(function (value) {
        if (!value || seen[value]) return false;
        seen[value] = true;
        return true;
      });
    } catch (error) {
      console.warn("Не удалось прочитать закладки:", error);
      return [];
    }
  }

  function storeBookmarks(ids) {
    try {
      window.localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(ids));
    } catch (error) {
      console.warn("Не удалось сохранить закладки:", error);
    }
  }

  function isBookmarked(id) {
    var key = id == null ? "" : String(id);
    if (!key) return false;
    return readBookmarks().indexOf(key) !== -1;
  }

  function toggleBookmark(id) {
    var key = id == null ? "" : String(id);
    if (!key) return false;

    var ids = readBookmarks();
    var index = ids.indexOf(key);
    var saved = index === -1;
    if (saved) {
      ids.push(key);
    } else {
      ids.splice(index, 1);
    }
    storeBookmarks(ids);
    document.dispatchEvent(new CustomEvent("vp:bookmarks", {
      detail: { id: key, ids: ids.slice(), saved: saved }
    }));
    return saved;
  }

  function bookmarkStateLabel(saved) {
    return saved ? "В сохранённом" : "Сохранить";
  }

  function bookmarkButtonMarkup(id) {
    var key = id == null ? "" : String(id);
    if (!key) return "";
    var saved = isBookmarked(key);
    var label = bookmarkStateLabel(saved);

    return (
      '<button class="bookmark-btn' + (saved ? " is-active" : "") + '" type="button" ' +
        'data-bookmark="' + escapeHtml(key) + '" aria-pressed="' + (saved ? "true" : "false") + '" ' +
        'aria-label="' + (saved ? "Убрать из сохранённого" : "Сохранить статью") + '" ' +
        'title="' + label + '">' +
        '<span class="bookmark-btn__icon" aria-hidden="true">⚑</span>' +
        '<span class="bookmark-btn__label">' + label + "</span>" +
      "</button>"
    );
  }

  function syncBookmarkButtons(id, saved) {
    var key = id == null ? "" : String(id);
    if (!key) return;
    var label = bookmarkStateLabel(saved);

    document.querySelectorAll("[data-bookmark]").forEach(function (button) {
      if (button.getAttribute("data-bookmark") !== key) return;
      button.classList.toggle("is-active", saved);
      button.setAttribute("aria-pressed", saved ? "true" : "false");
      button.setAttribute("aria-label", saved ? "Убрать из сохранённого" : "Сохранить статью");
      button.setAttribute("title", label);
      var labelElement = button.querySelector(".bookmark-btn__label");
      if (labelElement) labelElement.textContent = label;
    });
  }

  // Перехватываем клик в фазе захвата, чтобы флажок не открывал карточку статьи.
  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") return;
    var button = target.closest("[data-bookmark]");
    if (!button) return;

    event.preventDefault();
    event.stopPropagation();

    var id = button.getAttribute("data-bookmark");
    if (!id) return;
    var saved = toggleBookmark(id);
    syncBookmarkButtons(id, saved);
  }, true);

  /* ---------- Лайтбокс изображений ---------- */

  var lightbox = null;
  var lightboxImage = null;
  var lightboxCaption = null;
  var lightboxClose = null;
  var lightboxLastFocus = null;

  function ensureLightbox() {
    if (lightbox) return lightbox;

    lightbox = document.createElement("div");
    lightbox.className = "lightbox";
    lightbox.id = "imageLightbox";
    lightbox.hidden = true;
    lightbox.setAttribute("aria-hidden", "true");
    lightbox.innerHTML =
      '<button class="lightbox__close" type="button" aria-label="Закрыть изображение">×</button>' +
      '<figure class="lightbox__figure" role="dialog" aria-modal="true" aria-label="Просмотр изображения">' +
        '<img class="lightbox__img" alt="">' +
        '<figcaption class="lightbox__caption"></figcaption>' +
      "</figure>";

    document.body.appendChild(lightbox);
    lightboxImage = lightbox.querySelector(".lightbox__img");
    lightboxCaption = lightbox.querySelector(".lightbox__caption");
    lightboxClose = lightbox.querySelector(".lightbox__close");

    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox) closeLightbox();
    });

    lightboxClose.addEventListener("click", function () {
      closeLightbox();
    });

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && lightbox && !lightbox.hidden) {
        event.preventDefault();
        closeLightbox();
      }
    });

    return lightbox;
  }

  function openLightbox(img) {
    if (!img) return;
    ensureLightbox();

    var src = img.currentSrc || img.getAttribute("src") || "";
    if (!src) return;

    var alt = (img.getAttribute("alt") || "").trim();
    lightboxLastFocus = document.activeElement;
    lightboxImage.src = src;
    lightboxImage.alt = alt;
    lightboxCaption.textContent = alt;
    lightbox.hidden = false;
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";

    if (lightboxClose && typeof lightboxClose.focus === "function") {
      lightboxClose.focus();
    }
  }

  function closeLightbox() {
    if (!lightbox || lightbox.hidden) return;
    lightbox.hidden = true;
    lightbox.setAttribute("aria-hidden", "true");
    lightboxImage.removeAttribute("src");
    lightboxImage.alt = "";
    lightboxCaption.textContent = "";
    document.body.style.overflow = "";

    if (lightboxLastFocus && typeof lightboxLastFocus.focus === "function") {
      lightboxLastFocus.focus();
    }
    lightboxLastFocus = null;
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || target.tagName !== "IMG") return;
    if (!target.closest(".article-body")) return;
    if (target.closest("a, button, [data-no-lightbox], .media__fallback")) return;
    if (target.hasAttribute("data-cover")) return;
    if (target.getAttribute("aria-hidden") === "true" || target.getAttribute("role") === "presentation") return;
    if (target.classList.contains("lightbox__img")) return;

    event.preventDefault();
    openLightbox(target);
  });

  /* ---------- Поделиться ---------- */

  function resetShareLabel(button, original) {
    var timer = Number(button.getAttribute("data-share-timer"));
    if (timer) window.clearTimeout(timer);
    button.removeAttribute("data-share-timer");
    button.textContent = original;
  }

  function copyShareLink(button, url, original) {
    copyText(url).then(function () {
      resetShareLabel(button, original);
      button.textContent = "Ссылка скопирована";
      var timer = window.setTimeout(function () {
        button.removeAttribute("data-share-timer");
        button.textContent = original;
      }, 2000);
      button.setAttribute("data-share-timer", String(timer));
    }).catch(function () {
      window.prompt("Скопируйте ссылку на статью:", url);
    });
  }

  function sharePost(button) {
    if (!button) return;

    var url = window.location.href;
    var original = button.getAttribute("data-share-label") || button.textContent;
    button.setAttribute("data-share-label", original);
    var title = button.getAttribute("data-share-title") || document.title;

    if (navigator.share && typeof navigator.share === "function") {
      try {
        var result = navigator.share({ title: title, url: url });
        if (result && typeof result.catch === "function") {
          result.catch(function (error) {
            if (error && error.name === "AbortError") return;
            copyShareLink(button, url, original);
          });
        }
      } catch (error) {
        copyShareLink(button, url, original);
      }
      return;
    }

    copyShareLink(button, url, original);
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") return;
    var button = target.closest("[data-share-post]");
    if (!button) return;

    event.preventDefault();
    event.stopPropagation();
    sharePost(button);
  }, true);

  function renderMarkdown(markdown, options) {
    options = options || {};
    if (!window.marked || typeof window.marked.parse !== "function") {
      return fallbackText(markdown);
    }

    var dirty;
    try {
      dirty = window.marked.parse(String(markdown || ""), { gfm: true, breaks: true });
    } catch (error) {
      console.error("Ошибка разбора Markdown:", error);
      return fallbackText(markdown);
    }

    var clean = dirty;
    if (window.DOMPurify && typeof window.DOMPurify.sanitize === "function") {
      clean = window.DOMPurify.sanitize(dirty, {
        USE_PROFILES: { html: true },
        ADD_ATTR: ["target", "rel"]
      });
    }

    var template = document.createElement("template");
    template.innerHTML = clean;

    template.content.querySelectorAll("img").forEach(function (img) {
      img.setAttribute("loading", "lazy");
      img.setAttribute("decoding", "async");

      var alt = (img.getAttribute("alt") || "").trim();
      var showCaption = alt && alt !== "Иллюстрация к статье" && alt !== "Иллюстрация";

      var figure = document.createElement("figure");
      img.replaceWith(figure);
      figure.appendChild(img);

      if (showCaption) {
        var caption = document.createElement("figcaption");
        caption.textContent = alt;
        figure.appendChild(caption);
      }
    });

    template.content.querySelectorAll("a[href]").forEach(function (link) {
      var href = link.getAttribute("href") || "";
      if (/^(?:https?:)?\/\//i.test(href)) {
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
      }
    });

    // Чек-листы из Markdown остаются кликабельными в статье.
    var checkboxes = template.content.querySelectorAll('input[type="checkbox"]');
    checkboxes.forEach(function (checkbox, index) {
      checkbox.removeAttribute("disabled");
      checkbox.setAttribute("aria-label", "Отметить пункт чек-листа");
      checkbox.setAttribute("data-vp-checklist-index", String(index));
    });

    if (checkboxes.length && options.postId != null) {
      initChecklists(template.content, String(options.postId));
    }

    // В теле статьи ID и символ # нужны всем h2, а не только при длинном оглавлении.
    var headings = options.toc || options.articleBody
      ? prepareHeadings(template.content, options.articleBody === true)
      : [];
    var toc = options.toc ? buildTableOfContents(headings) : "";
    return toc + template.innerHTML;
  }

  var TRANSLIT = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e",
    "ж": "zh", "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m",
    "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u",
    "ф": "f", "х": "h", "ц": "c", "ч": "ch", "ш": "sh", "щ": "sch", "ъ": "",
    "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya"
  };

  function slugifyHeading(value) {
    return String(value || "")
      .toLowerCase()
      .split("")
      .map(function (char) {
        if (Object.prototype.hasOwnProperty.call(TRANSLIT, char)) return TRANSLIT[char];
        if (/[a-z0-9]/.test(char)) return char;
        if (/\s|[-–—]/.test(char)) return "-";
        return "";
      })
      .join("")
      .replace(/-+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
  }

  // Один проход по h2: транслитерированный ID + кнопка-якорь рядом с заголовком.
  function prepareHeadings(container, withAnchors) {
    var headings = Array.prototype.slice.call(container.querySelectorAll("h2"));
    var used = {};

    return headings.map(function (heading) {
      var label = (heading.textContent || "").trim() || "Раздел";
      var base = slugifyHeading(label) || "section";
      var id = base;
      var index = 2;

      while (used[id]) {
        id = base + "-" + index;
        index += 1;
      }
      used[id] = true;
      heading.id = id;

      if (withAnchors) {
        var anchor = document.createElement("a");
        anchor.className = "heading-anchor";
        anchor.setAttribute("href", "#" + id);
        anchor.setAttribute("data-heading-anchor", id);
        anchor.setAttribute("aria-label", "Ссылка на раздел «" + label + "»");
        anchor.setAttribute("title", "Скопировать ссылку на раздел");
        anchor.textContent = "#";
        heading.appendChild(anchor);
      }

      return { id: id, label: label };
    });
  }

  // Оглавление показываем, только если в статье больше трёх подзаголовков h2.
    // ?????????? ????? ??????? ??????: ?? ????????? ???????????? ??? ?????????????
  // ???? (<details>), ?? ??????? ?????????? (??? ???????????? ????????? TOC).
  function buildTableOfContents(headings) {
    if (!headings || headings.length < 2) return "";

    var items = headings.map(function (heading) {
      return '<li><a href="#' + escapeHtml(heading.id) + '">' +
        escapeHtml(heading.label) + "</a></li>";
    });

    return (
      '<details class="mobile-toc">' +
        '<summary class="mobile-toc__summary">??????????</summary>' +
        '<nav class="mobile-toc__nav" aria-label="??????????">' +
          "<ol>" + items.join("") + "</ol>" +
        "</nav>" +
      "</details>"
    );
  }

  var articleTocState = {
    scope: null,
    headings: [],
    links: [],
    ticking: false
  };

  function tocHeadingLabel(heading) {
    var clone = heading.cloneNode(true);
    clone.querySelectorAll(".heading-anchor").forEach(function (anchor) {
      anchor.remove();
    });
    return (clone.textContent || "").trim() || "Раздел";
  }

  function setActiveTocLink(id) {
    articleTocState.links.forEach(function (link) {
      var active = link.getAttribute("data-toc-link") === id;
      link.classList.toggle("is-active", active);
      if (active) {
        link.setAttribute("aria-current", "true");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  function updateActiveToc() {
    articleTocState.ticking = false;

    var scope = articleTocState.scope;
    if (!scope || !scope.isConnected) {
      clearArticleToc();
      return;
    }

    var headings = articleTocState.headings;
    if (!headings.length) return;

    var offset = 160;
    var current = headings[0];
    headings.forEach(function (heading) {
      if (heading.getBoundingClientRect().top <= offset) current = heading;
    });

    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      current = headings[headings.length - 1];
    }

    if (current) setActiveTocLink(current.id);
  }

  function scheduleTocUpdate() {
    if (!articleTocState.scope || articleTocState.ticking) return;
    articleTocState.ticking = true;
    window.requestAnimationFrame(updateActiveToc);
  }

  function clearArticleToc() {
    articleTocState.scope = null;
    articleTocState.headings = [];
    articleTocState.links = [];
  }

  // Собирает оглавление по всем h2 статьи; показываем от двух заголовков.
  function initArticleToc(scope) {
    var toc = scope && scope.querySelector("[data-article-toc]");
    var body = scope && scope.querySelector(".article-body");

    if (!toc || !body) {
      clearArticleToc();
      return;
    }

    var headings = Array.prototype.slice.call(body.querySelectorAll("h2")).filter(function (heading) {
      return Boolean(heading.id);
    });

    if (headings.length < 2) {
      toc.hidden = true;
      toc.innerHTML = "";
      clearArticleToc();
      return;
    }

    var items = headings.map(function (heading) {
      var id = heading.getAttribute("id");
      return '<li><a href="#' + escapeHtml(id) + '" data-toc-link="' + escapeHtml(id) + '">' +
        escapeHtml(tocHeadingLabel(heading)) + "</a></li>";
    });

    toc.innerHTML =
      '<p class="article-toc-float__title">Содержание</p>' +
      '<nav aria-label="Разделы статьи"><ol>' + items.join("") + "</ol></nav>";
    toc.hidden = false;

    articleTocState.scope = scope;
    articleTocState.headings = headings;
    articleTocState.links = Array.prototype.slice.call(toc.querySelectorAll("[data-toc-link]"));
    updateActiveToc();
  }

  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || typeof target.closest !== "function") return;
    var link = target.closest("[data-toc-link]");
    if (!link) return;

    event.preventDefault();
    var id = link.getAttribute("data-toc-link");
    var heading = id ? document.getElementById(id) : null;
    if (!heading) return;

    var reduceMotion = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    heading.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "start" });
    setActiveTocLink(id);

    try {
      history.replaceState(history.state, "", "#" + encodeURIComponent(id));
    } catch (error) {
      window.location.hash = id;
    }
  });

  window.addEventListener("scroll", scheduleTocUpdate, { passive: true });
  window.addEventListener("resize", scheduleTocUpdate);
  window.addEventListener("load", scheduleTocUpdate);

  function coverMarkup(post, options) {
    options = options || {};
    var category = getCategory(post && post.category);
    var title = post && post.title ? post.title : "";
    var cover = post && post.cover_url ? post.cover_url : "";
    var variant = normalizeCoverVariant(post && post.cover_variant);
    var alt = options.alt == null ? title : options.alt;
    var loading = options.eager
      ? 'loading="eager" fetchpriority="high"'
      : 'loading="lazy"';

    return (
      '<div class="media media--variant-' + variant + " " + escapeHtml(options.className || "") + '">' +
        '<div class="media__fallback" aria-hidden="true">' +
          "<span>Вместе проще</span>" +
          "<strong>" + escapeHtml(category.label) + "</strong>" +
        "</div>" +
        (cover
          ? '<img src="' + escapeHtml(cover) + '" alt="' + escapeHtml(alt) + '" ' + loading + ' decoding="async" data-cover>'
          : "") +
      "</div>"
    );
  }

  // Если картинка не загрузилась, остаётся типографическая заглушка.
  document.addEventListener("error", function (event) {
    var target = event.target;
    if (target && target.tagName === "IMG" && target.hasAttribute("data-cover")) {
      target.remove();
    }
  }, true);

  function setActiveCategory(categoryId) {
    document.querySelectorAll(".rubrics a[data-category]").forEach(function (link) {
      if (categoryId && link.getAttribute("data-category") === categoryId) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  function postUrl(id) {
    return "post.html?id=" + encodeURIComponent(id);
  }

  function homePostUrl(id) {
    return "./?post=" + encodeURIComponent(id);
  }

  // «Читайте также»: сначала материалы той же рубрики, затем остальные опубликованные.
  function pickRelatedPosts(post, posts, limit) {
    var max = Math.max(1, Math.min(3, Number(limit) || 3));
    var currentId = post && post.id != null ? String(post.id) : "";
    var category = post && post.category != null ? String(post.category) : "";
    var source = (Array.isArray(posts) ? posts : []).filter(function (item) {
      return item && String(item.id) !== currentId && isPubliclyVisible(item);
    });

    var same = source.filter(function (item) {
      return String(item.category) === category;
    });
    var rest = source.filter(function (item) {
      return String(item.category) !== category;
    });

    return same.concat(rest).slice(0, max);
  }

  async function fetchRelatedPosts(post, options) {
    options = options || {};
    if (!post || !post.id) return [];

    var result = await fetchPublishedPosts({
      excludeId: post.id,
      limit: Math.max(12, Number(options.limit) || 3)
    });
    if (result.error) {
      console.warn("Не удалось загрузить похожие статьи:", result.error);
      return [];
    }
    return pickRelatedPosts(post, result.data, options.limit || 3);
  }

  function relatedSectionMarkup(post, posts, options) {
    var items = pickRelatedPosts(post, posts, options && options.limit);
    if (!items.length) return "";

    var settings = options || {};
    var makeUrl = typeof settings.url === "function" ? settings.url : postUrl;
    var cards = items.map(function (item) {
      var category = getCategory(item.category);
      var feedAttr = settings.inFeed
        ? ' data-post-link="' + escapeHtml(item.id) + '"'
        : "";

      return (
        '<a class="related-card" href="' + escapeHtml(makeUrl(item.id)) + '"' + feedAttr + '>' +
          '<span class="related-card__tag">' + escapeHtml(category.label) + "</span>" +
          '<span class="related-card__title">' + escapeHtml(item.title || "Без заголовка") + "</span>" +
          '<span class="related-card__meta">' +
            escapeHtml(getReadingTime(item.content, true)) +
            '<span class="related-card__arrow" aria-hidden="true">→</span>' +
          "</span>" +
        "</a>"
      );
    }).join("");

    return (
      '<section class="related" aria-labelledby="relatedTitle">' +
        '<div class="section-bar"><h2 class="eyebrow" id="relatedTitle">Читайте также</h2></div>' +
        '<div class="related-cards">' + cards + "</div>" +
      "</section>"
    );
  }

  function categoryUrl(id) {
    return !id || id === "all" ? "./" : "./?cat=" + encodeURIComponent(id);
  }

  var POST_FIELDS_FULL =
    "id,title,category,excerpt,content,cover_url,cover_variant,author,status,is_featured,created_at,publish_at,views_count";
  var POST_FIELDS_NO_VIEWS =
    "id,title,category,excerpt,content,cover_url,cover_variant,author,status,is_featured,created_at,publish_at";
  var POST_FIELDS_NO_SCHEDULE =
    "id,title,category,excerpt,content,cover_url,cover_variant,author,status,is_featured,created_at,views_count";
  var POST_FIELDS_LEGACY =
    "id,title,category,excerpt,content,cover_url,is_featured,created_at";

  async function fetchPublishedPosts(options) {
    options = options || {};

    if (!client) {
      return { data: [], error: null, legacy: false };
    }

    function buildQuery(fields, filterByStatus) {
      var query = client.from("posts").select(fields);

      if (filterByStatus) query = query.eq("status", "published");
      if (options.excludeId) query = query.neq("id", options.excludeId);
      if (options.category) query = query.eq("category", options.category);

      query = query.order("created_at", { ascending: false });
      if (options.limit) query = query.limit(options.limit);
      return query;
    }

    // Варианты на случай, если миграции v7/v8 ещё не применены в БД.
    var attempts = [
      { fields: POST_FIELDS_FULL, filterByStatus: true },
      { fields: POST_FIELDS_NO_VIEWS, filterByStatus: true },
      { fields: POST_FIELDS_NO_SCHEDULE, filterByStatus: true },
      { fields: POST_FIELDS_LEGACY, filterByStatus: false }
    ];

    var response = null;
    var legacy = false;

    for (var index = 0; index < attempts.length; index += 1) {
      response = await buildQuery(attempts[index].fields, attempts[index].filterByStatus);
      if (!response.error || !isMissingColumnError(response.error)) {
        legacy = !attempts[index].filterByStatus;
        break;
      }
    }

    if (!response) {
      return { data: [], error: null, legacy: false };
    }

    if (response.error) {
      return { data: [], error: response.error, legacy: legacy };
    }

    return {
      data: (Array.isArray(response.data) ? response.data : [])
        .map(normalizePost)
        .filter(isPubliclyVisible),
      error: null,
      legacy: legacy
    };
  }

  async function fetchPostById(id) {
    if (!client || !id) return { data: null, error: null };

    var response = await client.from("posts").select("*").eq("id", id).maybeSingle();
    if (response.error) return { data: null, error: response.error };

    var post = response.data ? normalizePost(response.data) : null;
    return {
      data: post && isPubliclyVisible(post) ? post : null,
      error: null
    };
  }

  // Отметки ставятся в памяти: sessionStorage переживает перезагрузку вкладки,
  // из-за чего устаревшая отметка полностью блокировала RPC на свежей странице.
  var trackedViewIds = Object.create(null);

  // Учитывает просмотр один раз за сессию страницы. Возвращает новое значение
  // views_count из ответа RPC (или null, если просмотр не был учтён).
  async function trackPostView(post) {
    if (!post || !post.id || !client) return null;

    var id = String(post.id);
    if (trackedViewIds[id]) return null;
    trackedViewIds[id] = true;

    try {
      // Клиент берём из той же переменной client, что и остальные функции common.js.
      // Проверку status = 'published' выполняет сама SQL-функция, поэтому
      // дополнительных ранних return по полю status здесь нет.
      var response = await client.rpc("increment_post_views", {
        p_post_id: id
      });
      if (response.error) throw response.error;

      var views = Number(response.data);
      return isFinite(views) && views > 0 ? Math.floor(views) : null;
    } catch (error) {
      // Даём повторить попытку при следующем открытии статьи в этой сессии.
      delete trackedViewIds[id];
      // Миграция v8 может быть ещё не применена: статья должна открываться без счётчика.
      console.warn("Не удалось учесть просмотр статьи:", error);
      return null;
    }
  }

  function isDevHost() {
    return (
      location.protocol === "file:" ||
      location.hostname === "localhost" ||
      location.hostname === "127.0.0.1" ||
      location.hostname === "0.0.0.0"
    );
  }

  function setMeta(selector, value) {
    var element = document.querySelector(selector);
    if (element && value) element.setAttribute("content", value);
  }

  function updateArticleMeta(data) {
    if (!data) return;
    var title = data.title + " — Вместе проще";
    var description = data.excerpt || "Онлайн-гид для молодых семей.";
    document.title = title;
    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[property="og:image"]', data.cover_url || DEFAULT_OG_IMAGE);
    setMeta('meta[property="og:url"]', location.href);
    setMeta('meta[property="og:type"]', "article");
  }

  function suggestFormMarkup() {
    var options = categories.map(function (category) {
      return '<option value="' + escapeHtml(category.id) + '">' + escapeHtml(category.label) + "</option>";
    }).join("");

    return (
      '<section class="suggest" aria-labelledby="suggestTitle">' +
        '<div class="container suggest__inner">' +
          '<div class="suggest__intro">' +
            '<p class="eyebrow">Обратная связь</p>' +
            '<h2 id="suggestTitle">Предложить тему</h2>' +
            '<p>Расскажите, о чём стоит написать. Вопросы читателей помогают выбрать следующий материал — мы читаем каждую заявку.</p>' +
          "</div>" +
          '<form class="suggest__form" id="suggestForm" novalidate>' +
            '<div class="field">' +
              '<label for="suggestCategory">Рубрика</label>' +
              '<select class="field-input" id="suggestCategory" name="category">' +
                '<option value="">Без рубрики</option>' +
                options +
              "</select>" +
            "</div>" +
            '<div class="field field--wide">' +
              '<label for="suggestTopic">Вопрос или тема</label>' +
              '<textarea class="field-input field-textarea" id="suggestTopic" name="topic" rows="3" maxlength="500" required placeholder="Например: как делить расходы, если доходы разные?"></textarea>' +
            "</div>" +
            '<div class="field field--wide">' +
              '<label for="suggestContact">Контакт для ответа <span class="field-optional">необязательно</span></label>' +
              '<input class="field-input" id="suggestContact" name="contact" type="text" maxlength="120" autocomplete="email" placeholder="Почта или телеграм">' +
            "</div>" +
            '<input class="suggest__honeypot" id="suggestWebsite" name="website" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">' +
            '<p class="form-error" id="suggestError" role="alert" hidden></p>' +
            '<div class="suggest__actions">' +
              '<button class="btn" id="suggestSubmit" type="submit">Отправить тему</button>' +
              '<p class="field-status" id="suggestStatus" role="status" aria-live="polite"></p>' +
            "</div>" +
          "</form>" +
        "</div>" +
      "</section>"
    );
  }

  function initTopicSuggestForm() {
    if (!document.getElementById("suggestForm")) {
      var footer = document.querySelector(".site-footer");
      if (footer) footer.insertAdjacentHTML("afterbegin", suggestFormMarkup());
    }

    var form = document.getElementById("suggestForm");
    if (!form) return;

    var categoryInput = document.getElementById("suggestCategory");
    var topicInput = document.getElementById("suggestTopic");
    var contactInput = document.getElementById("suggestContact");
    var honeypotInput = document.getElementById("suggestWebsite");
    var errorElement = document.getElementById("suggestError");
    var statusElement = document.getElementById("suggestStatus");
    var submitButton = document.getElementById("suggestSubmit");

    var SUGGEST_RATE_KEY = "vp_suggest_last_sent";
    var SUGGEST_RATE_MS = 30000;

    function lastSuggestTime() {
      try {
        var raw = window.localStorage.getItem(SUGGEST_RATE_KEY);
        var value = Number(raw);
        return raw && isFinite(value) ? value : 0;
      } catch (error) {
        return 0;
      }
    }

    function rememberSuggestTime() {
      try {
        window.localStorage.setItem(SUGGEST_RATE_KEY, String(Date.now()));
      } catch (error) {
        // Приватный режим может запрещать localStorage — просто не ограничиваем частоту.
      }
    }

    function showError(message) {
      if (!errorElement) return;
      errorElement.textContent = message || "";
      errorElement.hidden = !message;
    }

    function showStatus(message, isError) {
      if (!statusElement) return;
      statusElement.textContent = message || "";
      statusElement.classList.toggle("is-error", Boolean(isError));
      statusElement.classList.toggle("is-success", Boolean(message) && !isError);
    }

    form.addEventListener("submit", async function (event) {
      event.preventDefault();

      showError("");
      showStatus("");

      // Скрытое поле для ботов: если заполнено — успех без запроса в Supabase.
      if (honeypotInput && String(honeypotInput.value || "").trim()) {
        form.reset();
        showStatus("Спасибо! Тема отправлена редакции.");
        if (submitButton) submitButton.textContent = "Отправить ещё";
        return;
      }

      var topic = topicInput ? topicInput.value.trim() : "";
      var contact = contactInput ? contactInput.value.trim() : "";
      var category = categoryInput ? categoryInput.value : "";

      if (topic.length < 5) {
        showError("Напишите вопрос или тему — не короче 5 символов.");
        if (topicInput) topicInput.focus();
        return;
      }

      if (!client) {
        showError("Форма временно недоступна: сайт не подключён к базе данных.");
        return;
      }

      var lastSent = lastSuggestTime();
      var remaining = SUGGEST_RATE_MS - (Date.now() - lastSent);
      if (lastSent && remaining > 0) {
        var seconds = Math.ceil(remaining / 1000);
        showError(
          "Слишком часто. Попробуйте отправить тему через " +
            seconds + " " + plural(seconds, ["секунду", "секунды", "секунд"]) + "."
        );
        return;
      }

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Отправляем…";
      }
      showStatus("Отправляем заявку…");

      try {
        var response = await client.from("topic_suggestions").insert({
          category: category || null,
          topic: topic,
          contact: contact || null
        });

        if (response.error) throw response.error;

        rememberSuggestTime();
        form.reset();
        showStatus("Спасибо! Тема отправлена редакции.");
        if (submitButton) submitButton.textContent = "Отправить ещё";
      } catch (error) {
        console.error("Ошибка отправки темы:", error);
        if (isMissingColumnError(error) || /42P01|relation .* does not exist/i.test(String(error.message || ""))) {
          showError("Форма пока не настроена. Выполните sql/migration_v2.sql в Supabase.");
        } else if (/row-level security|42501/i.test(String(error.message || ""))) {
          showError("Не удалось отправить заявку: нет прав на запись. Попробуйте позже.");
        } else if (/failed to fetch|network|load failed/i.test(String(error.message || ""))) {
          showError("Не удалось связаться с сервером. Проверьте интернет и попробуйте снова.");
        } else {
          showError("Не удалось отправить тему. Попробуйте ещё раз чуть позже.");
        }
        showStatus("");
      } finally {
        if (submitButton) {
          submitButton.disabled = false;
          if (submitButton.textContent === "Отправляем…") submitButton.textContent = "Отправить тему";
        }
      }
    });
  }

  function initChrome() {
    var dateElement = document.getElementById("headerDate");
    if (dateElement) {
      dateElement.textContent = formatDate(new Date());
      dateElement.setAttribute("datetime", toIsoDate(new Date()));
    }

    var yearElement = document.getElementById("copyrightYear");
    if (yearElement) {
      yearElement.textContent = String(new Date().getFullYear());
    }

    document.addEventListener("keydown", function (event) {
      if (
        event.ctrlKey &&
        event.shiftKey &&
        !event.altKey &&
        !event.metaKey &&
        (event.code === "KeyE" || String(event.key).toLowerCase() === "e")
      ) {
        event.preventDefault();
        window.location.href = "admin.html";
      }
    });
  }

  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "fixed";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      try {
        var ok = document.execCommand("copy");
        document.body.removeChild(textarea);
        ok ? resolve() : reject(new Error("Не удалось скопировать"));
      } catch (error) {
        document.body.removeChild(textarea);
        reject(error);
      }
    });
  }

  /* ---------- Якоря подзаголовков и уведомления ---------- */

  var sectionToast = null;
  var sectionToastTimer = null;

  function showToast(message) {
    if (!message) return;
    if (!sectionToast) {
      sectionToast = document.getElementById("vpSectionToast");
      if (!sectionToast) {
        sectionToast = document.createElement("div");
        sectionToast.id = "vpSectionToast";
        sectionToast.className = "toast";
        sectionToast.setAttribute("role", "status");
        sectionToast.setAttribute("aria-live", "polite");
        sectionToast.hidden = true;
        document.body.appendChild(sectionToast);
      }
    }

    sectionToast.textContent = message;
    sectionToast.hidden = false;
    window.clearTimeout(sectionToastTimer);
    sectionToastTimer = window.setTimeout(function () {
      sectionToast.hidden = true;
    }, 2200);
  }

  function scrollToSection(hash, container) {
    var raw = String(hash || "").replace(/^#/, "");
    var id = raw;
    try {
      id = decodeURIComponent(raw);
    } catch (error) {
      id = raw;
    }
    if (!id) return false;

    var target = document.getElementById(id);
    if (!target || (container && !container.contains(target))) return false;

    var reduceMotion = window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start"
    });
    return true;
  }

  function bindHeadingAnchors() {
    document.addEventListener("click", function (event) {
      var target = event.target;
      if (!target || typeof target.closest !== "function") return;
      var anchor = target.closest("[data-heading-anchor]");
      if (!anchor) return;

      event.preventDefault();
      var id = anchor.getAttribute("data-heading-anchor") ||
        String(anchor.getAttribute("href") || "").replace(/^#/, "");
      if (!id) return;

      var url = new URL(window.location.href);
      url.hash = id;
      try {
        history.replaceState(history.state, "", url.href);
      } catch (error) {
        window.location.hash = id;
      }
      scrollToSection("#" + id, document);

      copyText(url.href).then(function () {
        showToast("Ссылка на раздел скопирована");
      }).catch(function () {
        window.prompt("Скопируйте ссылку на раздел:", url.href);
        showToast("Ссылка на раздел скопирована");
      });
    });
  }

  /* ---------- Кнопка «Наверх» ---------- */

  function initBackToTop() {
    var button = document.querySelector("[data-back-to-top]");
    if (!button) return;

    var ticking = false;
    function update() {
      button.classList.toggle("is-visible", window.scrollY > 400);
      ticking = false;
    }

    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }, { passive: true });
    window.addEventListener("resize", update);
    update();

    button.addEventListener("click", function (event) {
      event.preventDefault();
      var reduceMotion = window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }

  if (!isAdminPage) readVisibleCategoryCache();
  readCachedCategories();
  seedCategoryFromLocation();
  syncCategoryNav();

  // На страницах с data-vp-a11y-only не добавляем форму предложек и прочий chrome,
  // но публичная навигация с актуальными рубриками нужна везде.
  if (!document.documentElement.hasAttribute("data-vp-a11y-only")) {
    initChrome();
    initTopicSuggestForm();
    syncSuggestCategories();
    bindHeadingAnchors();
    initBackToTop();
  }

  if (client) fetchCategories();

  window.VP = {
    config: config,
    isConfigured: isConfigured,
    supabase: client,
    categories: categories,
    fetchCategories: fetchCategories,
    applyCategoryOrder: applyCategoryOrder,
    coverVariants: COVER_VARIANTS,
    getCategory: getCategory,
    escapeHtml: escapeHtml,
    formatDate: formatDate,
    toIsoDate: toIsoDate,
    getReadingTime: getReadingTime,
    readingMinutes: readingMinutes,
    plainText: plainText,
    plural: plural,
    renderMarkdown: renderMarkdown,
    initArticleToc: initArticleToc,
    clearArticleToc: clearArticleToc,
    coverMarkup: coverMarkup,
    normalizeCoverVariant: normalizeCoverVariant,
    normalizePost: normalizePost,
    isPublished: isPublished,
    isPubliclyVisible: isPubliclyVisible,
    isMissingColumnError: isMissingColumnError,
    fetchPublishedPosts: fetchPublishedPosts,
    fetchPostById: fetchPostById,
    trackPostView: trackPostView,
    setActiveCategory: setActiveCategory,
    postUrl: postUrl,
    homePostUrl: homePostUrl,
    categoryUrl: categoryUrl,
    isDevHost: isDevHost,
    updateArticleMeta: updateArticleMeta,
    copyText: copyText,
    showToast: showToast,
    scrollToSection: scrollToSection,
    pickRelatedPosts: pickRelatedPosts,
    fetchRelatedPosts: fetchRelatedPosts,
    relatedSectionMarkup: relatedSectionMarkup,
    getBookmarks: readBookmarks,
    isBookmarked: isBookmarked,
    toggleBookmark: toggleBookmark,
    bookmarkButtonMarkup: bookmarkButtonMarkup,
    syncBookmarkButtons: syncBookmarkButtons,
    sharePost: sharePost,
    DEFAULT_OG_IMAGE: DEFAULT_OG_IMAGE
  };
})();
