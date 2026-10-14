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
      metric: "≈124 статьи · 20 категорий",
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
      language: "RU",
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

  const GROUPS = [
    { key: "all", label: "Вся карта", note: "12 модулей" },
    { key: "practice", label: "Клиника", note: "статус и справочник" },
    { key: "treatment", label: "Терапия", note: "лекарства и зависимости" },
    { key: "law", label: "Право", note: "Украина" },
    { key: "foundations", label: "Основания", note: "нейронауки и контекст" }
  ];

  let activeGroup = "all";
  let searchQuery = "";
  let activeModuleSlug = null;

  function syncFromUrl() {
    const param = new URLSearchParams(window.location.search).get("module");
    activeModuleSlug = MODULES.some(m => m.slug === param) ? param : null;
    render();
  }

  function openModule(slug) {
    try {
      window.history.pushState({}, "", `?module=${slug}`);
    } catch (_) {}
    activeModuleSlug = slug;
    window.scrollTo(0, 0);
    render();
  }

  function closeModule() {
    try {
      window.history.pushState({}, "", window.location.pathname);
    } catch (_) {}
    activeModuleSlug = null;
    render();
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function render() {
    const app = document.getElementById("app");
    const activeMod = MODULES.find(m => m.slug === activeModuleSlug) || null;

    if (activeMod) {
      app.innerHTML = `
        <main class="reader-shell">
          <header class="reader-head">
            <button class="back-button" id="back-btn" aria-label="Вернуться к карте модулей">
              <span aria-hidden="true">←</span> К карте
            </button>
            <div class="reader-title">
              <span>${esc(activeMod.number)} · ${esc(activeMod.subtitle)}</span>
              <strong>${esc(activeMod.title)}</strong>
            </div>
            <div class="reader-actions">
              <span class="status ${esc(activeMod.statusTone)}">${esc(activeMod.status)}</span>
              <a href="${esc(activeMod.href)}" target="_blank" rel="noreferrer">Открыть отдельно ↗</a>
            </div>
          </header>
          <div class="reader-frame-wrap">
            <iframe class="reader-frame" src="${esc(activeMod.href)}" title="${esc(activeMod.title)}: ${esc(activeMod.subtitle)}"></iframe>
          </div>
        </main>
      `;
      document.getElementById("back-btn").addEventListener("click", closeModule);
      return;
    }

    const q = searchQuery.trim().toLocaleLowerCase("ru");
    const filtered = MODULES.filter(m => {
      if (activeGroup !== "all" && m.group !== activeGroup) return false;
      if (!q) return true;
      const hay = [m.title, m.subtitle, m.description, m.metric, ...m.tags].join(" ").toLocaleLowerCase("ru");
      return hay.includes(q);
    });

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
            <span class="visually-hidden">Поиск по модулям</span>
            <span aria-hidden="true">⌕</span>
            <input id="search-input" placeholder="Симптом, препарат, норма…" type="search" value="${esc(searchQuery)}" />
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
            <div class="rail-note">
              <span>Клиническая оговорка</span>
              Образовательный ресурс. Решения требуют проверки первоисточника, локального протокола и состояния пациента.
            </div>
          </aside>
          <main class="content">
            <section class="overview" aria-labelledby="portal-title">
              <div class="overview-copy">
                <div class="eyebrow">Единая система · редакция 14.08.2026</div>
                <h1 id="portal-title">От феномена<br/>к клиническому решению</h1>
                <p>Один вход в психопатологию, фармакотерапию, украинское право и фундаментальные атласы. Каждый слой сохраняет собственные источники и уровень уверенности.</p>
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
              <div><b>≈124</b><span>статьи<br/>энциклопедии</span></div>
            </section>
            <section class="catalogue" aria-labelledby="catalogue-title">
              <div class="section-head">
                <div>
                  <span class="eyebrow">Выберите глубину</span>
                  <h2 id="catalogue-title">${searchQuery ? `Результаты для «${esc(searchQuery)}»` : esc(activeGroupObj.label)}</h2>
                </div>
                <span class="result-count">${filtered.length} из ${MODULES.length}</span>
              </div>
              <div class="module-grid">
                ${filtered.map(m => `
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
              ${filtered.length === 0 ? `
                <div class="empty-state">
                  <span>∅</span>
                  <h3>На этом слое совпадений нет</h3>
                  <p>Сбросьте фильтр или попробуйте более общий термин.</p>
                  <button id="reset-btn">Показать всю карту</button>
                </div>
              ` : ""}
            </section>
          </main>
        </div>
        <footer>
          <span>PSYCH ATLAS</span>
          <p>Собрано из авторских атласов, NPT Navigator и PSYCH :: ENCYCLOPAEDIA OS.</p>
          <a href="#top">Наверх ↑</a>
        </footer>
      </div>
    `;

    const input = document.getElementById("search-input");
    if (input) {
      input.addEventListener("input", e => {
        searchQuery = e.target.value;
        const pos = e.target.selectionStart;
        render();
        const newInput = document.getElementById("search-input");
        if (newInput) {
          newInput.focus();
          try { newInput.setSelectionRange(pos, pos); } catch (_) {}
        }
      });
    }

    document.querySelectorAll("[data-group]").forEach(btn => {
      btn.addEventListener("click", () => {
        activeGroup = btn.getAttribute("data-group");
        render();
      });
    });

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
        render();
      });
    }
  }

  window.addEventListener("popstate", syncFromUrl);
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
        render();
      }
    }
  });

  syncFromUrl();
})();
