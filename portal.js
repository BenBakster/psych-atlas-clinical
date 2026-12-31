(function () {
  const MODULES = [
    {
      slug: "psychopathology",
      group: "practice",
      number: "01",
      title: "Психопатология",
      subtitle: "Симптоматология и синдромология",
      description: "Квалификация статуса, симптомы, синдромы, регистры и динамика — в схемах, таблицах и дифференциальных рядах.",
      metric: "15 глав · 4 уровня",
      language: "RU",
      status: "Учебный атлас",
      statusTone: "source",
      href: "library/psychopathology/index.html",
      tags: ["симптом", "синдром", "статус", "дифференциальная диагностика"]
    },
    {
      slug: "encyclopaedia",
      group: "practice",
      number: "02",
      title: "Псих энциклопедия",
      subtitle: "Клинический справочник RU / UA",
      description: "Опорная база по психиатрии и наркологии: определения, клинические картины, диагностика и практические связи между темами.",
      metric: "186 статей · 20 категорий",
      language: "RU / UA",
      status: "С источниками",
      statusTone: "source",
      href: "library/encyclopaedia/index.html",
      tags: ["справочник", "диагностика", "клиника", "нозология"]
    },
    {
      slug: "npt",
      group: "treatment",
      number: "03",
      title: "NPT Навигатор",
      subtitle: "Нейропсихофармакотерапия",
      description: "Карточки препаратов, мониторинг, взаимодействия и схемы переключения с видимым происхождением данных.",
      metric: "214 карточек · 8 схем",
      language: "UA / EN",
      status: "Все карточки — draft",
      statusTone: "draft",
      href: "library/npt/index.html",
      tags: ["препарат", "доза", "мониторинг", "взаимодействия", "cross-taper"]
    },
    {
      slug: "law-ukraine",
      group: "law",
      number: "04",
      title: "Правовой атлас",
      subtitle: "Психиатр и нарколог в Украине",
      description: "Согласие, стационар, принуждение, экспертиза, данные и ответственность — рядом с дословным текстом нормы.",
      metric: "44 главы · 34 акта",
      language: "UA",
      status: "Сверять актуальность",
      statusTone: "current",
      href: "library/law-ukraine/index.html",
      tags: ["закон", "согласие", "госпитализация", "ПЗМХ", "экспертиза"]
    },
    {
      slug: "addiction",
      group: "treatment",
      number: "05",
      title: "Клинический атлас зависимостей",
      subtitle: "Психофармакология и восстановление",
      description: "Диагностика, снижение вреда, фармакотерапия и долгосрочное ведение расстройств вследствие употребления веществ.",
      metric: "12 разделов · 4 карты",
      language: "UA",
      status: "Учебный атлас",
      statusTone: "source",
      href: "library/addiction/index.html",
      tags: ["зависимость", "ПАВ", "абстиненция", "снижение вреда"]
    },
    {
      slug: "neuroscience",
      group: "foundations",
      number: "06",
      title: "Атлас нейронаук",
      subtitle: "Purves, 6-е и 7-е издания",
      description: "От сигналов и синапсов до сенсорных систем, движения, памяти и высших функций — через визуальные модели.",
      metric: "35 глав · 7 уровней",
      language: "RU",
      status: "Фундамент",
      statusTone: "source",
      href: "library/neuroscience/index.html",
      tags: ["нейрон", "синапс", "системы", "мозг", "память"]
    },
    {
      slug: "psychedelic-neurobiology",
      group: "foundations",
      number: "07",
      title: "Психоделическая нейробиология",
      subtitle: "Механизмы по уровням анализа",
      description: "Связи от рецептора и клетки до сетей, поведения и клинических гипотез в формате многоуровневого атласа.",
      metric: "14 глав · 7 уровней",
      language: "RU",
      status: "Исследовательский",
      statusTone: "source",
      href: "library/psychedelic-neurobiology/index.html",
      tags: ["психоделики", "5-HT2A", "сети", "поведение", "механизм"]
    },
    {
      slug: "phenomenology",
      group: "foundations",
      number: "08",
      title: "Феноменология опыта",
      subtitle: "Psychedelic experiences",
      description: "Таксономия переживаний, изменений Я, времени, телесности и смысла с переходами между уровнями описания.",
      metric: "6 глав · 6 уровней",
      language: "RU",
      status: "Исследовательский",
      statusTone: "source",
      href: "library/phenomenology/index.html",
      tags: ["феноменология", "переживание", "Я", "время", "сознание"]
    },
    {
      slug: "religion-health",
      group: "foundations",
      number: "09",
      title: "Религия и здоровье",
      subtitle: "Handbook of Religion and Health",
      description: "Карта исследований религии, благополучия, поведения, соматического и психического здоровья.",
      metric: "35 глав · 9 уровней",
      language: "RU",
      status: "Исследовательский",
      statusTone: "source",
      href: "library/religion-health/index.html",
      tags: ["религия", "здоровье", "исследования", "духовность"]
    },
    {
      slug: "religion-mental-health",
      group: "foundations",
      number: "10",
      title: "Религия и психика",
      subtitle: "Исследования и клиническое применение",
      description: "Связи религиозности, копинга, психопатологии и терапевтического контекста с клиническими оговорками.",
      metric: "15 глав · 5 уровней",
      language: "RU",
      status: "Исследовательский",
      statusTone: "source",
      href: "library/religion-mental-health/index.html",
      tags: ["религия", "психика", "копинг", "клиника", "духовность"]
    },
    {
      slug: "depth-explorer",
      group: "foundations",
      number: "11",
      title: "Depth Explorer",
      subtitle: "Навигация по глубине текста",
      description: "Четыре синхронные колонки: уровень анализа, глава, секция и текст — исходный паттерн навигации всего портала.",
      metric: "14 глав · полнотекстовый поиск",
      language: "EN",
      status: "Режим чтения",
      statusTone: "source",
      href: "library/depth-explorer/index.html",
      tags: ["full text", "chapter", "section", "search", "reader"]
    },
    {
      slug: "contour-psychiatry",
      group: "practice",
      number: "12",
      title: "Контурная психиатрия",
      subtitle: "Пять слоёв клинической формулировки",
      description: "Связи феноменологии, HiTOP и RDoC, нейробиологических гипотез, клинических мишеней и маршрутизации — с видимым статусом проверки каждого утверждения.",
      metric: "6 контуров ПТСР · 5 слоёв",
      language: "RU",
      status: "Исследовательский draft",
      statusTone: "draft",
      href: "library/contour-psychiatry/index.html",
      tags: ["контур", "ПТСР", "RDoC", "HiTOP", "феноменология", "боевая травма"]
    }
  ];

  const MOD_MAP = Object.fromEntries(MODULES.map(m => [m.slug, m]));

  const GROUPS = [
    { key: "all", label: "Вся карта", note: "12 модулей" },
    { key: "practice", label: "Клиника", note: "статус и справочник" },
    { key: "treatment", label: "Терапия", note: "лекарства и зависимости" },
    { key: "law", label: "Право", note: "Украина" },
    { key: "foundations", label: "Основания", note: "нейронауки и контекст" }
  ];

  // Bilingual RU/UA/EN normalizer so "клозапин" finds "Клозапін", "депресія" finds "депрессия", etc.
  function norm(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(/[ії]/g, "и")
      .replace(/є/g, "е")
      .replace(/ґ/g, "г")
      .replace(/['’`]/g, "")
      .replace(/([а-яa-z])\1+/g, "$1");
  }

  // Pre-prepare normalized full-base search index once at boot
  const RAW_INDEX = (window.PSYCH_ATLAS_INDEX && Array.isArray(window.PSYCH_ATLAS_INDEX.items))
    ? window.PSYCH_ATLAS_INDEX.items
    : [];
  const SEARCH_INDEX = RAW_INDEX.map(it => {
    const mod = MOD_MAP[it.m];
    return {
      ...it,
      g: mod ? mod.group : "all",
      _t: norm(it.t),
      _s: norm(it.s),
      _k: norm(it.k),
      _all: norm(it.t + " " + it.s + " " + it.k)
    };
  });

  let activeGroup = "all";
  let searchQuery = "";
  let searchModFilter = "all";
  let searchLimit = 40;
  let activeModuleSlug = null;
  let activeModuleHash = "";
  let activeModuleLabel = "";

  // Offline PWA state
  const OFFLINE_META = window.PSYCH_ATLAS_OFFLINE || null;
  const IS_FILE_PROTO = window.location.protocol === "file:";
  const offlineState = {
    supported: !IS_FILE_PROTO && ("caches" in window) && Boolean(OFFLINE_META),
    online: navigator.onLine !== false,
    cached: 0,
    total: OFFLINE_META ? OFFLINE_META.count : 0,
    busy: false,
    ready: IS_FILE_PROTO,
    error: ""
  };

  function runCrossSearch(rawQuery) {
    const trimmed = rawQuery.trim();
    if (trimmed.length < 2) return [];
    const tokens = norm(trimmed).split(/\s+/).filter(Boolean);
    if (!tokens.length) return [];

    const scored = [];
    for (let i = 0; i < SEARCH_INDEX.length; i++) {
      const it = SEARCH_INDEX[i];
      if (activeGroup !== "all" && it.g !== activeGroup) continue;

      let ok = true;
      for (let t = 0; t < tokens.length; t++) {
        if (!it._all.includes(tokens[t])) { ok = false; break; }
      }
      if (!ok) continue;

      const joined = tokens.join(" ");
      let score = 0;
      if (it._t === joined) score += 120;
      else if (it._t.startsWith(joined)) score += 85;
      else if (it._t.includes(joined)) score += 60;

      for (let t = 0; t < tokens.length; t++) {
        const tok = tokens[t];
        if (it._t.includes(tok)) score += 25;
        else if (it._s.includes(tok)) score += 12;
        else score += 5;
      }
      // Slight clinical priority for core bedside references
      if (it.m === "npt" || it.m === "encyclopaedia") score += 4;
      else if (it.m === "psychopathology" || it.m === "law-ukraine") score += 3;

      scored.push({ it, score });
    }

    scored.sort((a, b) => b.score - a.score || a.it.t.localeCompare(b.it.t, "ru"));
    return scored.map(x => x.it);
  }

  function syncFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const mod = params.get("module");
    const hash = params.get("hash") || "";
    activeModuleSlug = MODULES.some(m => m.slug === mod) ? mod : null;
    activeModuleHash = activeModuleSlug ? hash : "";
    activeModuleLabel = "";
    render();
  }

  function openModule(slug, hash = "", label = "") {
    const qs = new URLSearchParams();
    qs.set("module", slug);
    if (hash) qs.set("hash", hash);
    try {
      window.history.pushState({}, "", `?${qs.toString()}`);
    } catch (_) {}
    activeModuleSlug = slug;
    activeModuleHash = hash || "";
    activeModuleLabel = label || "";
    window.scrollTo(0, 0);
    render();
  }

  function closeModule() {
    try {
      window.history.pushState({}, "", window.location.pathname);
    } catch (_) {}
    activeModuleSlug = null;
    activeModuleHash = "";
    activeModuleLabel = "";
    render();
  }

  function esc(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function highlight(text, rawQuery) {
    const safe = esc(text);
    const words = rawQuery.trim().split(/\s+/).filter(w => w.length >= 2);
    if (!words.length) return safe;
    // Build lightweight case-insensitive highlighter (allowing и/і/ї and е/ё/є interchangeably)
    const pat = words
      .map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
        .replace(/[иії]/gi, "[иії]")
        .replace(/[еёє]/gi, "[еёє]"))
      .join("|");
    try {
      return safe.replace(new RegExp(`(${pat})`, "gi"), "<mark>$1</mark>");
    } catch (_) {
      return safe;
    }
  }

  function renderOfflineWidgetHtml() {
    if (IS_FILE_PROTO) {
      return `
        <div class="rail-offline">
          <div class="rail-offline-head">
            <span><i class="offline-dot"></i>Локальный режим</span>
            <span>file://</span>
          </div>
          <div class="rail-offline-meta">Открыто с диска — вся база работает полностью автономно без сети.</div>
        </div>
      `;
    }
    if (!offlineState.supported) return "";
    const pct = offlineState.total ? Math.round((offlineState.cached / offlineState.total) * 100) : 0;
    const mb = OFFLINE_META ? OFFLINE_META.totalMB : 35;
    const btnCls = offlineState.ready ? "rail-offline-btn is-ready" : "rail-offline-btn";
    const btnLabel = offlineState.busy
      ? `Кэширую ${offlineState.cached}/${offlineState.total}…`
      : offlineState.ready
        ? `Офлайн-кэш готов (${offlineState.cached}/${offlineState.total}) ✓`
        : `Скачать офлайн (${mb} МБ)`;
    return `
      <div class="rail-offline" id="offline-widget">
        <div class="rail-offline-head">
          <span><i class="offline-dot ${offlineState.online ? "" : "is-offline"}"></i>${offlineState.online ? "Онлайн" : "Офлайн"}</span>
          <span>${pct}%</span>
        </div>
        ${offlineState.busy || offlineState.cached > 0 ? `<div class="rail-offline-bar"><i style="width:${pct}%"></i></div>` : ""}
        <button type="button" class="${btnCls}" id="offline-cache-btn" ${offlineState.busy ? "disabled" : ""}>${esc(btnLabel)}</button>
        <div class="rail-offline-meta">${
          offlineState.error
            ? esc(offlineState.error)
            : offlineState.ready
              ? "Все 12 модулей и энциклопедия сохранены в браузере."
              : "Сохранит все 12 модулей в кэш браузера для работы без сети."
        }</div>
      </div>
    `;
  }

  async function inspectOfflineCache() {
    if (!offlineState.supported || !OFFLINE_META) return;
    try {
      const cache = await caches.open(OFFLINE_META.version);
      const keys = await cache.keys();
      offlineState.cached = Math.min(keys.length, OFFLINE_META.count);
      offlineState.ready = keys.length >= OFFLINE_META.count;
      updateOfflineWidget();
    } catch (_) {}
  }

  async function precacheAllOffline() {
    if (!offlineState.supported || !OFFLINE_META || offlineState.busy) return;
    offlineState.busy = true;
    offlineState.error = "";
    offlineState.cached = 0;
    updateOfflineWidget();

    try {
      const cache = await caches.open(OFFLINE_META.version);
      const assets = OFFLINE_META.assets || [];
      const BATCH = 4;
      for (let i = 0; i < assets.length; i += BATCH) {
        const chunk = assets.slice(i, i + BATCH);
        await Promise.all(chunk.map(async rel => {
          const url = new URL(rel, window.location.href).href;
          const existing = await cache.match(url);
          if (!existing) {
            const resp = await fetch(url, { cache: "reload" });
            if (resp.ok) await cache.put(url, resp);
          }
          offlineState.cached += 1;
        }));
        updateOfflineWidget();
      }
      // Also ensure root "./" is cached
      try {
        const rootUrl = new URL("./", window.location.href).href;
        const r = await fetch(rootUrl);
        if (r.ok) await cache.put(rootUrl, r);
      } catch (_) {}
      offlineState.ready = offlineState.cached >= assets.length;
    } catch (err) {
      offlineState.error = "Ошибка загрузки: проверьте соединение и повторите.";
    } finally {
      offlineState.busy = false;
      updateOfflineWidget();
    }
  }

  function updateOfflineWidget() {
    const el = document.getElementById("offline-widget");
    if (!el) return;
    const tmp = document.createElement("div");
    tmp.innerHTML = renderOfflineWidgetHtml();
    const fresh = tmp.firstElementChild;
    if (fresh) {
      el.replaceWith(fresh);
      const btn = document.getElementById("offline-cache-btn");
      if (btn) btn.addEventListener("click", precacheAllOffline);
    }
  }

  function render() {
    const app = document.getElementById("app");
    const activeMod = MODULES.find(m => m.slug === activeModuleSlug) || null;

    if (activeMod) {
      const targetHref = activeModuleHash
        ? `${activeMod.href}#${encodeURIComponent(activeModuleHash).replace(/%2F/g, "/")}`
        : activeMod.href;
      app.innerHTML = `
        <main class="reader-shell">
          <header class="reader-head">
            <button class="back-button" id="back-btn" aria-label="Вернуться к карте модулей">
              <span aria-hidden="true">←</span> К карте
            </button>
            <div class="reader-title">
              <span>${esc(activeMod.number)} · ${esc(activeMod.subtitle)}</span>
              <strong>${esc(activeMod.title)}${activeModuleLabel ? `<span class="reader-sub">${esc(activeModuleLabel)}</span>` : ""}</strong>
            </div>
            <div class="reader-actions">
              <span class="status ${esc(activeMod.statusTone)}">${esc(activeMod.status)}</span>
              <a href="${esc(targetHref)}" target="_blank" rel="noreferrer">Открыть отдельно ↗</a>
            </div>
          </header>
          <div class="reader-frame-wrap">
            <iframe class="reader-frame" src="${esc(targetHref)}" title="${esc(activeMod.title)}: ${esc(activeMod.subtitle)}"></iframe>
          </div>
        </main>
      `;
      document.getElementById("back-btn").addEventListener("click", closeModule);
      return;
    }

    const qTrim = searchQuery.trim();
    const qNorm = norm(qTrim);
    const isDeepSearch = qTrim.length >= 2 && SEARCH_INDEX.length > 0;

    const filteredModules = MODULES.filter(m => {
      if (activeGroup !== "all" && m.group !== activeGroup) return false;
      if (!qNorm) return true;
      const hay = norm([m.title, m.subtitle, m.description, m.metric, ...m.tags].join(" "));
      return hay.includes(qNorm);
    });

    const allHits = isDeepSearch ? runCrossSearch(qTrim) : [];
    const facetCounts = {};
    for (const h of allHits) facetCounts[h.m] = (facetCounts[h.m] || 0) + 1;
    if (searchModFilter !== "all" && !facetCounts[searchModFilter]) {
      searchModFilter = "all";
    }
    const visibleHits = searchModFilter === "all"
      ? allHits
      : allHits.filter(h => h.m === searchModFilter);
    const shownHits = visibleHits.slice(0, searchLimit);

    const activeGroupObj = GROUPS.find(g => g.key === activeGroup) || GROUPS[0];

    app.innerHTML = `
      <div class="portal-shell">
        <header class="topbar">
          <a class="brand" href="#top" aria-label="PSYCH ATLAS — к началу">
            <span class="brand-mark">PA</span>
            <span><strong>PSYCH ATLAS</strong><small>клиническая карта знаний</small></span>
          </a>
          <div class="level-strip" aria-label="Слои атласа">
            <span><i></i>Феномен</span>
            <span><i></i>Решение</span>
            <span><i></i>Норма</span>
          </div>
          <label class="search-box">
            <span class="visually-hidden">Сквозной поиск по всем 12 модулям</span>
            <span aria-hidden="true">⌕</span>
            <input id="search-input" placeholder="Клозапин, кататония, ПЗМХ, 5-HT2A…" type="search" value="${esc(searchQuery)}" autocomplete="off" />
            ${qTrim ? `<button type="button" class="search-clear" id="search-clear-btn" aria-label="Очистить поиск">×</button>` : ""}
            <kbd>/</kbd>
          </label>
        </header>
        <div class="workspace" id="top">
          <aside class="rail">
            <div class="rail-label">Навигационный слой</div>
            <nav aria-label="Разделы карты знаний">
              ${GROUPS.map((g, idx) => `
                <button class="${activeGroup === g.key ? "active" : ""}" data-group="${esc(g.key)}">
                  <span class="rail-index">${String(idx + 1).padStart(2, "0")}</span>
                  <span><strong>${esc(g.label)}</strong><small>${esc(g.note)}</small></span>
                </button>
              `).join("")}
            </nav>
            ${renderOfflineWidgetHtml()}
            <div class="rail-note">
              <span>Клиническая оговорка</span>
              Образовательный ресурс. Решения требуют проверки первоисточника, локального протокола и состояния пациента.
            </div>
          </aside>
          <main class="content">
            ${!isDeepSearch ? `
            <section class="overview" aria-labelledby="portal-title">
              <div class="overview-copy">
                <div class="eyebrow">Автономная система · ${SEARCH_INDEX.length || 1301} записей в индексе</div>
                <h1 id="portal-title">От феномена<br/>к клиническому решению</h1>
                <p>Один вход в психопатологию, фармакотерапию, украинское право и фундаментальные атласы. Работает полностью локально и офлайн, без внешних серверов.</p>
              </div>
              <div class="overview-map" aria-label="Логика клинического движения">
                <div class="map-node primary"><span>01</span><b>Феномен</b><small>что наблюдаем</small></div>
                <div class="map-line"><i></i></div>
                <div class="map-node"><span>02</span><b>Синдром</b><small>как устроено</small></div>
                <div class="map-line"><i></i></div>
                <div class="map-node"><span>03</span><b>Тактика</b><small>что проверять</small></div>
                <div class="map-branch"><em>источник</em><em>риск</em><em>право</em></div>
              </div>
            </section>
            <section class="stats" aria-label="Объём базы">
              <div><b>12</b><span>связанных<br/>модулей</span></div>
              <div><b>214</b><span>фармакологических<br/>карточек</span></div>
              <div><b>44</b><span>правовые<br/>главы</span></div>
              <div><b>186</b><span>статей<br/>энциклопедии</span></div>
            </section>
            ` : `
            <section class="global-search" aria-labelledby="global-search-title">
              <div class="global-search-bar">
                <div>
                  <span class="eyebrow">Сквозной поиск по 12 модулям · RU / UA / EN</span>
                  <h2 id="global-search-title">«${esc(qTrim)}»</h2>
                </div>
                <span class="result-count">${visibleHits.length} из ${allHits.length} совпадений</span>
              </div>
              ${allHits.length > 0 ? `
                <div class="global-facets" role="tablist" aria-label="Фильтр по модулю">
                  <button type="button" class="facet-pill ${searchModFilter === "all" ? "active" : ""}" data-facet="all">Все модули<b>${allHits.length}</b></button>
                  ${MODULES.filter(m => facetCounts[m.slug]).map(m => `
                    <button type="button" class="facet-pill ${searchModFilter === m.slug ? "active" : ""}" data-facet="${esc(m.slug)}">${esc(m.number)} ${esc(m.title)}<b>${facetCounts[m.slug]}</b></button>
                  `).join("")}
                </div>
                <div class="global-hit-list">
                  ${shownHits.map((hit, idx) => {
                    const mod = MOD_MAP[hit.m];
                    return `
                      <a class="global-hit" href="?module=${esc(hit.m)}&hash=${encodeURIComponent(hit.h)}" data-hit-idx="${idx}">
                        <div class="global-hit-top">
                          <span class="hit-mod">${esc(mod ? `${mod.number} · ${mod.title}` : hit.m)}</span>
                          <span class="hit-sub">${esc(hit.s)}</span>
                        </div>
                        <h3>${highlight(hit.t, qTrim)}</h3>
                        <p>${highlight(hit.k, qTrim)}</p>
                      </a>
                    `;
                  }).join("")}
                </div>
                ${visibleHits.length > shownHits.length ? `
                  <div class="global-more-wrap">
                    <button type="button" class="global-more-btn" id="show-more-hits">Показать ещё (${visibleHits.length - shownHits.length})</button>
                  </div>
                ` : ""}
              ` : `
                <div class="empty-state">
                  <span>∅</span>
                  <h3>По всей базе совпадений не найдено</h3>
                  <p>Попробуйте международное название (INN), другой корень слова или сбросьте фильтр слоя слева.</p>
                  <button type="button" id="reset-btn">Сбросить поиск</button>
                </div>
              `}
            </section>
            `}
            ${(!isDeepSearch || filteredModules.length > 0) ? `
            <section class="catalogue" aria-labelledby="catalogue-title">
              <div class="section-head">
                <div>
                  <span class="eyebrow">${isDeepSearch ? "Подходящие модули" : "Выберите глубину"}</span>
                  <h2 id="catalogue-title">${isDeepSearch ? `Модули для «${esc(qTrim)}»` : esc(activeGroupObj.label)}</h2>
                </div>
                <span class="result-count">${filteredModules.length} из ${MODULES.length}</span>
              </div>
              <div class="module-grid">
                ${filteredModules.map(m => `
                  <a class="module-card" href="?module=${esc(m.slug)}" data-slug="${esc(m.slug)}">
                    <div class="card-top">
                      <span class="module-number">${esc(m.number)}</span>
                      <div class="card-meta"><span>${esc(m.language)}</span><span>${esc(m.metric)}</span></div>
                    </div>
                    <div class="card-body">
                      <span class="module-subtitle">${esc(m.subtitle)}</span>
                      <h3>${esc(m.title)}</h3>
                      <p>${esc(m.description)}</p>
                    </div>
                    <div class="card-foot">
                      <span class="status ${esc(m.statusTone)}">${esc(m.status)}</span>
                      <span class="open-arrow" aria-hidden="true">↗</span>
                    </div>
                  </a>
                `).join("")}
              </div>
              ${!isDeepSearch && filteredModules.length === 0 ? `
                <div class="empty-state">
                  <span>∅</span>
                  <h3>На этом слое совпадений нет</h3>
                  <p>Сбросьте фильтр или попробуйте более общий термин.</p>
                  <button id="reset-btn">Показать всю карту</button>
                </div>
              ` : ""}
            </section>
            ` : ""}
          </main>
        </div>
        <footer>
          <span>PSYCH ATLAS · STANDALONE</span>
          <p>Собрано из авторских атласов, NPT Navigator и PSYCH :: ENCYCLOPAEDIA OS — полностью автономно.</p>
          <a href="#top">Наверх ↑</a>
        </footer>
      </div>
    `;

    const input = document.getElementById("search-input");
    if (input) {
      input.addEventListener("input", e => {
        searchQuery = e.target.value;
        searchModFilter = "all";
        searchLimit = 40;
        const pos = e.target.selectionStart;
        render();
        const newInput = document.getElementById("search-input");
        if (newInput) {
          newInput.focus();
          try { newInput.setSelectionRange(pos, pos); } catch (_) {}
        }
      });
      input.addEventListener("keydown", e => {
        if (e.key === "Enter" && shownHits.length > 0) {
          e.preventDefault();
          const top = shownHits[0];
          openModule(top.m, top.h, top.t);
        }
      });
    }

    const clearBtn = document.getElementById("search-clear-btn");
    if (clearBtn) {
      clearBtn.addEventListener("click", () => {
        searchQuery = "";
        searchModFilter = "all";
        render();
        const newInput = document.getElementById("search-input");
        if (newInput) newInput.focus();
      });
    }

    document.querySelectorAll("[data-group]").forEach(btn => {
      btn.addEventListener("click", () => {
        activeGroup = btn.getAttribute("data-group");
        searchModFilter = "all";
        searchLimit = 40;
        render();
      });
    });

    document.querySelectorAll("[data-facet]").forEach(btn => {
      btn.addEventListener("click", () => {
        searchModFilter = btn.getAttribute("data-facet");
        searchLimit = 40;
        render();
      });
    });

    document.querySelectorAll("[data-hit-idx]").forEach(el => {
      el.addEventListener("click", e => {
        e.preventDefault();
        const hit = shownHits[Number(el.getAttribute("data-hit-idx"))];
        if (hit) openModule(hit.m, hit.h, hit.t);
      });
    });

    const moreBtn = document.getElementById("show-more-hits");
    if (moreBtn) {
      moreBtn.addEventListener("click", () => {
        searchLimit += 60;
        render();
      });
    }

    document.querySelectorAll("[data-slug]").forEach(card => {
      card.addEventListener("click", e => {
        e.preventDefault();
        openModule(card.getAttribute("data-slug"));
      });
    });

    const resetBtn = document.getElementById("reset-btn");
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        activeGroup = "all";
        searchQuery = "";
        searchModFilter = "all";
        render();
      });
    }

    const offBtn = document.getElementById("offline-cache-btn");
    if (offBtn) offBtn.addEventListener("click", precacheAllOffline);
  }

  window.addEventListener("popstate", syncFromUrl);
  window.addEventListener("online", () => { offlineState.online = true; updateOfflineWidget(); });
  window.addEventListener("offline", () => { offlineState.online = false; updateOfflineWidget(); });
  window.addEventListener("keydown", e => {
    const tag = e.target && e.target.tagName;
    const isInput = tag === "INPUT" || tag === "TEXTAREA";
    if (e.key === "/" && !isInput && !activeModuleSlug) {
      e.preventDefault();
      const input = document.getElementById("search-input");
      if (input) input.focus();
    } else if (e.key === "Escape") {
      if (activeModuleSlug) {
        closeModule();
      } else if (searchQuery) {
        searchQuery = "";
        searchModFilter = "all";
        render();
      }
    }
  });

  if (!IS_FILE_PROTO && "serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./sw.js").then(() => inspectOfflineCache()).catch(() => {});
    });
  }

  syncFromUrl();
})();
