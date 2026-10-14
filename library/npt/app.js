/* NPT-Navigator SPA — blueprint edition */
(function () {
  "use strict";

  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.prototype.slice.call(document.querySelectorAll(s));
  const db = window.NPT_DB || { parts: [], entries: [], flowcharts: [], sources: [] };
  const EV = window.NPT_EVIDENCE;
  const SE = window.NPT_SEARCH;
  const CL = window.NPT_CLINICAL;

  const SOURCES = EV.sourceIndex(db.sources || []);
  let SEARCH_INDEX = null;
  let CT_GROUPS = null;
  let CORPUS = null;

  /* ── helpers ──────────────────────────────────────────── */

  function esc(s) {
    const d = document.createElement("div");
    d.textContent = s === null || s === undefined ? "" : String(s);
    return d.innerHTML;
  }
  /* esc() не екранує лапки — для значень усередині атрибутів потрібен attr() */
  function attr(s) {
    return esc(s).replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function getTitle(e) {
    return e.type === "drug" ? (e.name_uk || e.title_uk || e.id) : (e.title_uk || e.id);
  }
  function getTitleEn(e) {
    return e.type === "drug" ? (e.name_en || e.title_en || "") : (e.title_en || "");
  }
  function entriesForPart(partId) {
    return db.entries.filter((e) => e._part === partId);
  }
  function findEntry(id) {
    return db.entries.find((e) => e.id === id);
  }
  function findPart(partId) {
    return db.parts.find((p) => p.id === partId);
  }
  function pill(text, kind) {
    return '<span class="pill ' + (kind || "") + '">' + esc(text) + "</span>";
  }
  function statusPill(status) {
    const map = {
      stub: ["каркас", "muted"],
      draft: ["чернетка", "warn"],
      reviewed: ["перевірено", "ok"],
      ready: ["готово", "ok"],
    };
    const [label, kind] = map[status] || [status, "muted"];
    return pill(label, kind);
  }
  function typePill(type) {
    const map = { drug: "препарат", concept: "теорія", flowchart: "алгоритм" };
    return pill(map[type] || type, "muted");
  }
  function drugEntries() {
    return db.entries.filter((e) => e.type === "drug");
  }
  function conceptEntries() {
    return db.entries.filter((e) => e.type === "concept");
  }
  function plural(n, one, few, many) {
    const mod10 = n % 10;
    const mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }
  function searchIndex() {
    if (!SEARCH_INDEX) SEARCH_INDEX = SE.buildIndex(db.entries);
    return SEARCH_INDEX;
  }
  function crossTaperGroups() {
    if (!CT_GROUPS) CT_GROUPS = EV.crossTaperGroups(drugEntries());
    return CT_GROUPS;
  }
  function corpus() {
    if (!CORPUS) CORPUS = EV.corpusStatus(db.entries, SOURCES);
    return CORPUS;
  }

  /* ── disclaimers ─────────────────────────────────────── */
  const DISC_GENERAL = "Довідковий навігатор на основі Riederer et al. (2022) з доповненнями з клінічних гайдлайнів. Не є медичною порадою. Не замінює консультацію лікаря.";
  const DISC_TOOL = "Інструмент має довідковий характер. Дані можуть бути неповними. Клінічні рішення приймає лікар.";
  const DISC_SYNTH = "Алгоритм сконструйований на основі кількох джерел (підручник, NICE, CANMAT, APA, WFSBP) і потребує індивідуалізації.";
  const DISC_DDI = "Перевіряються лише взаємодії, явно внесені до цієї бази. Відсутність знахідки НЕ означає відсутності взаємодії. Це не замінює перевірку в повній базі DDI (Lexicomp, Micromedex тощо).";

  /* enum translations (data stores English, UI shows Ukrainian) */
  const FREQ_UK = { rare: "рідко", uncommon: "нечасто", common: "часто", very_common: "дуже часто" };
  const SEV_UK = { mild: "легка", moderate: "помірна", severe: "тяжка" };
  const DDI_SEV_UK = { critical: "критична", major: "значима", moderate: "помірна", mild: "легка" };
  const RISK_UK = { low: "низький", moderate: "помірний", high: "високий", contraindicated: "протипоказано" };
  function trFreq(v) { return FREQ_UK[v] || v; }
  function trSev(v) { return SEV_UK[v] || v; }
  function trDdiSev(v) { return DDI_SEV_UK[v] || v || "не вказано"; }
  function trRisk(v) { return RISK_UK[v] || v; }

  function disclaimer(text, style) {
    return '<p class="disclaimer' + (style ? " disclaimer--" + style : "") + '">' + esc(text) + "</p>";
  }

  /* recent viewed – localStorage */
  const RECENT_KEY = "npt_recent";
  function getRecent() {
    try { return JSON.parse(localStorage.getItem(RECENT_KEY) || "[]"); } catch { return []; }
  }
  function addRecent(id) {
    let r = getRecent().filter((x) => x !== id);
    r.unshift(id);
    if (r.length > 10) r = r.slice(0, 10);
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(r)); } catch { /* storage may be unavailable */ }
  }

  /* ══════════════════════════════════════════════════════
     ДОКАЗОВІСТЬ: значки і блок походження
     ══════════════════════════════════════════════════════ */

  const EV_LABEL = {
    checked: "звірено з джерелом",
    precise: "джерело вказане, не звірене",
    generic: "без точного джерела",
    none: "джерело не вказане",
  };
  /* Символ дублює колір: попередження мають читатися і без кольору. */
  const EV_MARK = { checked: "✓", precise: "○", generic: "△", none: "✕" };

  const FIELD_LABEL = {
    dosing: "Дозування",
    "dosing.max": "Максимальна доза",
    "safety.pregnancy": "Вагітність",
    "safety.children": "Діти",
    contraindications: "Протипоказання",
    interactions: "Взаємодії",
    monitoring: "Моніторинг",
    cross_taper: "Cross-taper",
    "dosing.initial": "Початкова доза",
    "dosing.target": "Цільова доза",
    "dosing.special": "Корекція дози",
    "safety.lactation": "Лактація",
    "safety.elderly": "Літній вік",
    "safety.hepatic": "Печінка",
    "safety.renal": "Нирки",
    mechanism: "Механізм дії",
    indications: "Показання",
    side_effects: "Побічні ефекти",
    safety: "Особливі популяції",
    equivalence: "Еквівалентні дози",
  };

  function evidenceBadge(entry, field) {
    const ev = EV.fieldEvidence(entry, field, SOURCES);
    let text = EV_MARK[ev.level] + " " + EV_LABEL[ev.level];
    if (ev.level === "generic" && ev.legacyLabel) text += ": " + ev.legacyLabel;
    return '<span class="ev-badge ev-' + ev.level + '" title="' + attr(fieldEvidenceTooltip(ev)) + '">' + esc(text) + "</span>";
  }

  function fieldEvidenceTooltip(ev) {
    if (!ev.mappings.length) return "Для поля не вказано жодного джерела в _provenance.";
    return ev.mappings
      .map((m) => {
        const s = m.source;
        const bits = [s.title];
        if (s.version) bits.push(s.version);
        if (s.year) bits.push(String(s.year));
        bits.push(m.checked ? "звірено " + (m.checkedAt || "") : "не звірено");
        return bits.join(" · ");
      })
      .join("\n");
  }

  function sourceTypeLabel(type) {
    const map = {
      textbook: "підручник",
      prescribing_information: "інструкція до препарату (label)",
      guideline: "клінічний гайдлайн",
    };
    return map[type] || type;
  }

  function locatorText(loc) {
    const bits = [];
    if (loc.chapter) bits.push("глава: " + loc.chapter);
    if (loc.pages) bits.push("стор. " + loc.pages);
    if (loc.table) bits.push("таблиця " + loc.table);
    if (loc.sections && loc.sections.length) bits.push("розділи: " + loc.sections.join("; "));
    return bits.join(" · ");
  }

  /* Смуга статусу перевірки картки — над клінічним вмістом. */
  function verificationStrip(entry) {
    const ev = EV.entryEvidence(entry, SOURCES);
    let html = '<div class="verify-strip">';
    html += '<div class="verify-line">';
    html += '<span class="label">СТАТУС ДАНИХ</span>';
    html += statusPill(entry.status);
    if (entry.status === "draft") {
      html += '<span class="verify-note">не проходила експертного review</span>';
    }
    html += "</div>";
    if (ev.total > 0) {
      const share = ev.checked + " з " + ev.total;
      const kind = ev.checked === 0 ? "crit" : ev.checked < ev.total ? "warn" : "ok";
      html += '<div class="verify-line">';
      html += '<span class="label">КЛЮЧОВІ ПОЛЯ</span>';
      html += pill("звірено " + share, kind);
      html += '<span class="verify-note">дози, протипоказання, взаємодії, моніторинг, вагітність/діти, перехід</span>';
      html += "</div>";
      html += '<div class="verify-fields">';
      ev.fields.forEach((f) => {
        html += '<span class="ev-badge ev-' + f.level + '" title="' + attr(fieldEvidenceTooltip(f)) + '">';
        html += EV_MARK[f.level] + " " + esc(FIELD_LABEL[f.field] || f.field);
        html += "</span>";
      });
      html += "</div>";
    }
    html += "</div>";
    return html;
  }

  /* Повний перелік джерел картки. */
  function provenanceSection(entry) {
    let html = "";
    const mappings = entry._provenance || [];

    if (!mappings.length) {
      html += '<p class="warn-inline">Для цієї картки не вказано жодного точного джерела. Усі клінічні дані потребують перевірки за першоджерелом.</p>';
    } else {
      html += '<div class="prov-list">';
      mappings.forEach((m) => {
        const s = SOURCES[m.source_id];
        if (!s) return;
        const checked = Boolean(m.evidence_checked);
        html += '<div class="prov-item' + (checked ? " prov-checked" : "") + '">';
        html += '<div class="prov-head">';
        html += '<span class="prov-title">' + esc(s.title) + "</span>";
        html += pill(sourceTypeLabel(s.source_type), "muted");
        html += pill(checked ? "✓ звірено" + (m.checked_at ? " " + m.checked_at : "") : "○ не звірено", checked ? "ok" : "warn");
        html += "</div>";
        const meta = [];
        if (s.authors_or_organization) meta.push(s.authors_or_organization);
        if (s.version) meta.push(s.version);
        if (s.year) meta.push(String(s.year));
        if (s.jurisdiction) meta.push(s.jurisdiction);
        if (meta.length) html += '<div class="prov-meta">' + esc(meta.join(" · ")) + "</div>";
        const loc = locatorText(m.locator || {});
        if (loc) html += '<div class="prov-meta">' + esc(loc) + "</div>";
        html += '<div class="prov-fields">поля: ' + esc((m.fields || []).map((f) => FIELD_LABEL[f] || f).join(", ")) + "</div>";
        const url = (m.locator || {}).url;
        /* Тільки http(s): реєстр редагується вручну, а href виконує будь-яку схему. */
        if (url && /^https?:\/\//i.test(url)) {
          html += '<a class="prov-link" href="' + attr(url) + '" target="_blank" rel="noopener noreferrer">відкрити джерело ↗</a>';
        } else if (url) {
          html += '<div class="prov-meta">URL джерела: ' + esc(url) + "</div>";
        }
        if (m.note) html += '<div class="prov-note">' + esc(m.note) + "</div>";
        html += "</div>";
      });
      html += "</div>";
    }

    const legacy = entry._field_sources || {};
    const legacyKeys = Object.keys(legacy);
    if (legacyKeys.length) {
      html += '<div class="label" style="margin-top:12px">КАТЕГОРІЯ ПОХОДЖЕННЯ ПОЛІВ</div>';
      html += '<p class="prov-note">Категорія — не citation: вона каже, звідки поле взяте загалом, але не дає перевірюваного посилання.</p>';
      html += '<div class="prov-legacy">';
      legacyKeys.sort().forEach((k) => {
        html += '<div class="prov-legacy-row"><span>' + esc(FIELD_LABEL[k] || k) + "</span>";
        html += pill(EV.GENERIC_SOURCE_KINDS[legacy[k]] || legacy[k], legacy[k] === "textbook" ? "muted" : "warn");
        html += "</div>";
      });
      html += "</div>";
    }

    if (entry.book_ref) {
      html += '<div class="label" style="margin-top:12px">ПРИВ’ЯЗКА ДО ПІДРУЧНИКА</div>';
      html += '<p class="prov-meta">Riederer P. et al. NeuroPsychopharmacotherapy (Springer, 2022) — частина ' + esc(entry.book_ref.part);
      if (entry.book_ref.pages) html += ", стор. " + esc(entry.book_ref.pages);
      html += "</p>";
    }
    return html;
  }

  /* ── stats ───────────────────────────────────────────── */

  function updateStats() {
    const c = corpus();
    const el = $("#app-stats");
    if (!el) return;
    el.innerHTML =
      c.entries + " карток · " +
      '<span class="stat-warn">' + c.status.draft + " чернеток</span>";
  }

  /* ══════════════════════════════════════════════════════
     VIEWS
     ══════════════════════════════════════════════════════ */

  /* ── Стартовий екран ─────────────────────────────────── */

  function dataStateBanner() {
    const c = corpus();
    let html = '<section class="data-state" aria-label="Стан перевірки даних">';
    html += '<div class="data-state-head"><span class="data-state-mark" aria-hidden="true">△</span>';
    html += "<strong>Дані перевірені частково — звіряйте перед призначенням</strong></div>";
    html += "<ul class=\"data-state-list\">";
    const promoted = c.status.reviewed + c.status.ready;
    html += "<li>" + c.entries + " карток, з них " + c.drugs + " препаратів; статус <strong>чернетка</strong> — у " + c.status.draft + ".</li>";
    html += "<li>Пройшли експертний review: <strong>" + promoted + " з " + c.entries + "</strong> (" + c.status.reviewed + " перевірених, " + c.status.ready + " готових).</li>";
    html += "<li>Ключових полів звірено з першоджерелом: <strong>" + c.highRiskChecked + " з " + (c.highRiskChecked + c.highRiskUnchecked) + "</strong> (дози, протипоказання, критичні взаємодії, моніторинг, вагітність/діти, переходи).</li>";
    html += "<li>Карток без жодного точного джерела: <strong>" + c.withoutPreciseSource + "</strong>.</li>";
    html += "</ul>";
    html += '<p class="data-state-foot">У кожній картці позначено, які саме поля звірені, а які ні.</p>';
    html += "</section>";
    return html;
  }

  const QUICK_ENTRIES = [
    { t: "Знайти препарат", s: "довідник, пошук за назвою і класом", h: "#reference", k: "П" },
    { t: "Порівняти", s: "кілька препаратів в одній матриці", h: "#comparison", k: "≡" },
    { t: "Перевірити взаємодії", s: "критичні / значимі / інформаційні", h: "#tools/ddi", k: "⚡" },
    { t: "Моніторинг", s: "до початку → ранній → підтримувальний", h: "#tools/monitoring", k: "✓" },
    { t: "Переключення", s: "cross-taper і ризик відміни", h: "#tools/cross-taper", k: "↓↑" },
  ];

  function viewDashboard() {
    const c = corpus();
    let html = '<div class="dashboard-greeting">';
    html += '<p class="label">NPT-NAVIGATOR · ДОВІДНИК ПСИХОФАРМАКОТЕРАПІЇ</p>';
    html += '<h1 class="display">З чого почнемо?</h1>';
    html += "</div>";

    html += '<div class="section-divider">Швидкий вхід</div>';
    html += '<div class="quick-grid">';
    QUICK_ENTRIES.forEach((q) => {
      html += '<a href="' + q.h + '" class="wf-card quick-entry">';
      html += '<span class="quick-key mono" aria-hidden="true">' + q.k + "</span>";
      html += '<span class="quick-title">' + esc(q.t) + "</span>";
      html += '<span class="quick-sub">' + esc(q.s) + "</span>";
      html += "</a>";
    });
    html += "</div>";

    html += dataStateBanner();

    /* Recent */
    const recent = getRecent().map(findEntry).filter(Boolean);
    if (recent.length > 0) {
      html += '<div class="section-divider">Нещодавно переглянуті</div>';
      html += '<div class="recent-list">';
      recent.slice(0, 5).forEach((e) => {
        html += '<a href="#' + attr(e.id) + '" class="wf-box recent-item">';
        html += "<span>" + esc(getTitle(e)) + "</span>";
        html += '<span class="dim">' + esc(getTitleEn(e)) + "</span>";
        html += "</a>";
      });
      html += "</div>";
    }

    html += '<div class="section-divider">Розділи</div>';
    html += '<div class="modules-grid">';
    const modules = [
      { n: "01", t: "Довідник препаратів", hash: "#reference", s: "монографії за частинами книги", c: c.drugs + " " + plural(c.drugs, "картка", "картки", "карток") },
      { n: "02", t: "Теоретичні розділи", hash: "#theory", s: db.parts.length + " частин", c: c.concepts + " " + plural(c.concepts, "розділ", "розділи", "розділів") },
      { n: "03", t: "Навігатор вибору", hash: "#navigator", s: "дерево рішень: діагноз → лінія → препарат", c: (db.flowcharts || []).length + " алгоритмів" },
      { n: "04", t: "Клінічні інструменти", hash: "#tools", s: "взаємодії, дози, моніторинг, популяції", c: "5 інструментів" },
    ];
    modules.forEach((m) => {
      html += '<a href="' + m.hash + '" class="wf-card module-card">';
      html += '<span class="module-top"><span class="label module-num">' + m.n + "</span>" + pill(m.c, "muted") + "</span>";
      html += '<span class="module-title">' + esc(m.t) + "</span>";
      html += '<span class="module-desc">' + esc(m.s) + "</span>";
      html += '<span class="module-go" aria-hidden="true">відкрити →</span>';
      html += "</a>";
    });
    html += "</div>";

    html += disclaimer(DISC_GENERAL);
    html += '<footer class="app-footer">На основі: Riederer P. et al. <em>NeuroPsychopharmacotherapy</em>, Springer 2022 · ' + c.entries + " записів · " + db.parts.length + " частин</footer>";
    return html;
  }

  /* ── Пошук ───────────────────────────────────────────── */

  function viewSearch(query) {
    const q = (query || "").trim();
    if (!q) return viewDashboard();

    const results = SE.search(searchIndex(), q, { limit: 60 });

    let html = '<div class="search-head">';
    html += "<h1>Пошук: <strong>" + esc(q) + "</strong></h1>";
    html += '<p class="dim">' + results.length + " " + plural(results.length, "результат", "результати", "результатів") + "</p>";
    html += "</div>";

    if (results.length === 0) {
      html += '<div class="placeholder-stripe">Нічого не знайдено за запитом «' + esc(q) + "».</div>";
      html += '<p class="search-hint">Пошук працює за назвою (укр./англ.), класом, темами і текстом картки — показаннями, ';
      html += "протипоказаннями, побічними ефектами, взаємодіями, моніторингом і нотатками щодо особливих популяцій. ";
      html += "Торгових назв і синонімів у базі немає — шукайте за міжнародною назвою («сертралін» або «sertraline»).</p>";
      return html;
    }

    html += '<div class="entries-list" id="search-results" role="listbox" aria-label="Результати пошуку">';
    results.forEach((r, i) => {
      const e = r.entry;
      const part = findPart(e._part);
      html += '<a href="#' + attr(e.id) + '" class="wf-box entry-list-item search-result" role="option" tabindex="' + (i === 0 ? "0" : "-1") + '" aria-selected="false">';
      html += "<span class=\"entry-main\">";
      html += '<span class="entry-title">' + esc(getTitle(e)) + "</span>";
      html += '<span class="entry-sub">' + esc(getTitleEn(e));
      if (e.class) html += " · " + esc(e.class);
      if (part) html += " · Part " + esc(part.number);
      html += "</span>";
      html += '<span class="entry-match">збіг: ' + esc(r.matchedInLabel) + "</span>";
      html += "</span>";
      html += '<span class="entry-pills">' + typePill(e.type) + " " + statusPill(e.status) + "</span>";
      html += "</a>";
    });
    html += "</div>";
    return html;
  }

  /* ── Теорія ──────────────────────────────────────────── */

  function viewTheory() {
    const conceptCount = conceptEntries().length;
    let html = '<div class="view-head">';
    html += "<h1>Теорія</h1>";
    html += '<p class="dim">' + conceptCount + " концептуальних розділів у " + db.parts.length + " частинах</p>";
    html += "</div>";

    html += '<div class="parts-accordion">';
    db.parts.forEach((p) => {
      /* Препарати живуть у довіднику; тут лише теоретичні розділи, інакше
       * лічильник у шапці не збігався б із вмістом. */
      const entries = entriesForPart(p.id).filter((e) => e.type !== "drug");
      if (!entries.length) return;
      html += '<details class="part-acc"><summary class="part-acc-header">';
      html += '<span class="part-info">';
      html += '<span class="part-label">PART ' + esc(p.number) + "</span>";
      html += '<span class="part-title">' + esc(p.title_uk) + "</span>";
      html += '<span class="part-count">· ' + entries.length + " " + plural(entries.length, "розділ", "розділи", "розділів") + "</span>";
      html += "</span>";
      html += '<span class="acc-toggle" aria-hidden="true"></span>';
      html += "</summary>";
      html += '<div class="part-acc-body">';
      entries.forEach((e, i) => {
        const hasSummary = e.summary || (e.key_points && e.key_points.length > 0);
        if (hasSummary) {
          html += '<details class="chapter-acc-item"><summary class="ch-header">';
          html += '<span class="ch-info"><span class="ch-num">' + String(i + 1).padStart(2, "0") + "</span>";
          html += '<span class="ch-title">' + esc(getTitle(e)) + "</span>";
          html += typePill(e.type) + " " + statusPill(e.status) + "</span>";
          html += '<span class="acc-toggle" aria-hidden="true"></span>';
          html += "</summary>";
          html += '<div class="ch-preview">';
          if (e.summary) {
            html += '<div><p class="label">SUMMARY</p><p class="ch-text">' + esc(e.summary) + "</p></div>";
          }
          if (e.key_points && e.key_points.length) {
            html += '<div><p class="label">KEY POINTS</p><ul class="ch-text">';
            e.key_points.forEach((kp) => (html += "<li>" + esc(kp) + "</li>"));
            html += "</ul></div>";
          }
          html += '<a href="#' + attr(e.id) + '" class="ch-open-link">відкрити повну картку →</a>';
          html += "</div></details>";
        } else {
          html += '<a class="chapter-acc-item chapter-acc-link" href="#' + attr(e.id) + '">';
          html += '<span class="ch-info"><span class="ch-num">' + String(i + 1).padStart(2, "0") + "</span>";
          html += '<span class="ch-title">' + esc(getTitle(e)) + "</span>";
          html += typePill(e.type) + " " + statusPill(e.status) + "</span>";
          html += '<span class="acc-toggle" aria-hidden="true">→</span></a>';
        }
      });
      html += "</div></details>";
    });
    html += "</div>";
    return html;
  }

  /* ── Довідник препаратів ─────────────────────────────── */

  function viewReference() {
    const drugs = drugEntries();
    const drugStatus = { stub: 0, draft: 0, reviewed: 0, ready: 0 };
    drugs.forEach((d) => { if (d.status in drugStatus) drugStatus[d.status] += 1; });
    let html = '<div class="view-head">';
    html += "<h1>Довідник препаратів</h1>";
    html += '<p class="dim">' + drugs.length + " монографій · чернеток: " + drugStatus.draft + "</p>";
    html += "</div>";

    html += '<div class="ref-search-row">';
    html += '<label class="visually-hidden" for="ref-search">Фільтрувати препарати</label>';
    html += '<input type="search" class="wf-input" id="ref-search" placeholder="Фільтр: назва, англійська назва, клас…">';
    html += '<span class="dim mono" id="ref-count"></span>';
    html += "</div>";

    html += '<div class="parts-accordion" id="ref-accordion">';
    db.parts.forEach((p) => {
      const entries = entriesForPart(p.id).filter((e) => e.type === "drug");
      if (!entries.length) return;
      html += '<details class="part-acc"><summary class="part-acc-header">';
      html += '<span class="part-info">';
      html += '<span class="part-label">PART ' + esc(p.number) + "</span>";
      html += '<span class="part-title">' + esc(p.title_uk) + "</span>";
      html += '<span class="part-count">· ' + entries.length + " препаратів</span>";
      html += "</span>";
      html += '<span class="acc-toggle" aria-hidden="true"></span>';
      html += "</summary>";
      html += '<div class="part-acc-body"><div class="entries-list">';
      entries.forEach((e) => {
        const hay = (getTitle(e) + " " + getTitleEn(e) + " " + (e.class || "") + " " + (e.class_en || "") + " " + e.id).toLowerCase();
        html += '<a href="#' + attr(e.id) + '" class="wf-box entry-list-item" data-search="' + attr(hay) + '">';
        html += '<span class="entry-main">';
        html += '<span class="entry-title">' + esc(getTitle(e)) + ' <span class="dim">' + esc(getTitleEn(e)) + "</span></span>";
        if (e.class) html += '<span class="entry-sub">' + esc(e.class) + "</span>";
        html += "</span>";
        html += '<span class="entry-pills">' + statusPill(e.status) + "</span>";
        html += "</a>";
      });
      html += "</div></div></details>";
    });
    html += "</div>";
    return html;
  }

  /* ── Частина ─────────────────────────────────────────── */

  function viewPart(partId) {
    const part = findPart(partId);
    if (!part) return '<p class="dim">Частину не знайдено.</p>';
    const entries = entriesForPart(partId);

    let html = breadcrumb([{ t: "Головна", h: "#" }, { t: "Теорія", h: "#theory" }, { t: part.title_uk }]);
    html += '<div class="view-head">';
    html += '<p class="label">PART ' + esc(part.number) + "</p>";
    html += "<h1>" + esc(part.title_uk) + "</h1>";
    html += '<p class="dim">' + esc(part.title_en) + " · " + entries.length + " записів</p>";
    html += "</div>";

    const types = Array.from(new Set(entries.map((e) => e.type)));
    if (types.length > 1) {
      const tl = { drug: "Препарати", concept: "Теорія", flowchart: "Алгоритми" };
      html += '<div class="filter-bar" id="type-filter" role="group" aria-label="Фільтр за типом">';
      html += '<button type="button" class="filter-chip active" data-filter="all" aria-pressed="true">Усі</button>';
      types.forEach((t) => {
        html += '<button type="button" class="filter-chip" data-filter="' + attr(t) + '" aria-pressed="false">' + esc(tl[t] || t) + "</button>";
      });
      html += "</div>";
    }

    html += '<div class="entries-list" id="entries-list">';
    entries.forEach((e) => {
      html += '<a href="#' + attr(e.id) + '" class="wf-box entry-list-item" data-type="' + attr(e.type) + '">';
      html += '<span class="entry-main"><span class="entry-title">' + esc(getTitle(e)) + "</span>";
      html += '<span class="entry-sub">' + esc(getTitleEn(e)) + "</span></span>";
      html += '<span class="entry-pills">' + typePill(e.type) + " " + statusPill(e.status) + "</span>";
      html += "</a>";
    });
    html += "</div>";
    return html;
  }

  function breadcrumb(items) {
    let html = '<nav class="breadcrumb" aria-label="Навігаційний ланцюжок">';
    items.forEach((it, i) => {
      if (i > 0) html += '<span class="dim" aria-hidden="true">·</span> ';
      if (it.h) html += '<a href="' + attr(it.h) + '">' + esc(it.t) + "</a> ";
      else html += "<span>" + esc(it.t) + "</span>";
    });
    html += "</nav>";
    return html;
  }

  /* ── Картка препарату ────────────────────────────────── */

  function section(title, body, opts) {
    opts = opts || {};
    const open = opts.open ? " open" : "";
    let html = '<details class="expander"' + open + "><summary class=\"expander-header\">";
    html += '<span class="expander-title">' + esc(title) + "</span>";
    html += '<span class="expander-meta">' + (opts.badge || "") + '<span class="acc-toggle" aria-hidden="true"></span></span>';
    html += "</summary>";
    html += '<div class="expander-body">' + body + "</div></details>";
    return html;
  }

  function keyRisks(entry) {
    const risks = [];
    const criticalIa = (entry.interactions || []).filter((ia) => ia.severity === "critical");
    if (criticalIa.length) {
      risks.push({
        kind: "crit",
        title: "Критичні взаємодії (" + criticalIa.length + ")",
        body: criticalIa.map((ia) => esc(ia.drug) + (ia.description ? " — " + esc(ia.description) : "")),
        field: "interactions",
      });
    }
    const severeSe = (entry.side_effects || []).filter((se) => se.severity === "severe");
    if (severeSe.length) {
      risks.push({
        kind: "crit",
        title: "Тяжкі побічні ефекти (" + severeSe.length + ")",
        body: severeSe.map((se) => esc(se.name) + (se.frequency ? " (" + trFreq(se.frequency) + ")" : "")),
        field: "side_effects",
      });
    }
    const popLabels = { pregnancy: "вагітність", lactation: "лактація", elderly: "літній вік", children: "діти", hepatic: "печінка", renal: "нирки" };
    const dangerous = [];
    Object.keys(popLabels).forEach((k) => {
      const s = (entry.safety || {})[k];
      if (s && (s.risk === "contraindicated" || s.risk === "high")) {
        /* Джерело запитуємо саме для цієї популяції: маркування на safety.pregnancy
         * не є перевіркою лактації, і батьківське «safety» тут використовувати не можна. */
        const field = "safety." + k;
        dangerous.push(
          "<strong>" + esc(popLabels[k]) + "</strong> — " + esc(trRisk(s.risk)) +
          (s.note ? ": " + esc(s.note) : "") + " " + evidenceBadge(entry, field)
        );
      }
    });
    if (dangerous.length) {
      risks.push({ kind: "warn", title: "Популяції високого ризику", body: dangerous });
    }
    if (entry.cross_taper && entry.cross_taper.withdrawal_risk === "high") {
      risks.push({
        kind: "warn",
        title: "Високий ризик синдрому відміни",
        body: [esc(entry.cross_taper.taper_schedule || "Схему зменшення дози див. у розділі cross-taper.")],
        field: "cross_taper",
      });
    }
    return risks;
  }

  function viewDrugDetail(entry) {
    const part = findPart(entry._part);
    let html = breadcrumb([
      { t: "Головна", h: "#" },
      { t: "Препарати", h: "#reference" },
      part ? { t: part.title_uk, h: "#" + part.id } : null,
      { t: getTitle(entry) },
    ].filter(Boolean));

    html += '<div class="drug-detail">';
    html += '<div class="drug-main">';

    /* 1. Ідентифікація і клас */
    html += '<header class="drug-head">';
    if (part) html += '<p class="label">PART ' + esc(part.number) + " · " + esc(part.title_uk) + "</p>";
    html += "<h1>" + esc(getTitle(entry));
    const en = getTitleEn(entry);
    if (en) html += ' <span class="en-name">· ' + esc(en) + "</span>";
    html += "</h1>";
    html += '<div class="drug-tags">';
    if (entry.class) html += pill(entry.class);
    if (entry.class_en) html += pill(entry.class_en, "muted");
    html += "</div>";
    html += "</header>";

    /* 2. Статус перевірки */
    html += verificationStrip(entry);

    /* 3. Ключові клінічні ризики */
    const risks = keyRisks(entry);
    if (risks.length) {
      let rb = "";
      risks.forEach((r) => {
        rb += '<div class="risk-item risk-' + r.kind + '">';
        rb += '<div class="risk-title">' + esc(r.title) + (r.field ? " " + evidenceBadge(entry, r.field) : "") + "</div>";
        rb += "<ul>" + r.body.map((b) => "<li>" + b + "</li>").join("") + "</ul>";
        rb += "</div>";
      });
      html += section("Ключові клінічні ризики", rb, { open: true });
    }

    /* 4. Показання і дозування */
    let dosingBody = "";
    if (entry.indications && entry.indications.length) {
      dosingBody += '<p class="label">ПОКАЗАННЯ ' + evidenceBadge(entry, "indications") + "</p><ul>";
      entry.indications.forEach((i) => (dosingBody += "<li>" + esc(i) + "</li>"));
      dosingBody += "</ul>";
    }
    if (entry.dosing) {
      /* Значок на кожній дозі окремо: сверка initial/target не поширюється на max. */
      dosingBody += '<p class="label">ДОЗУВАННЯ</p>';
      dosingBody += '<div class="dose-grid">';
      [["initial", "Початкова", ""], ["target", "Цільова", ""], ["max", "Максимальна", " dose-max"]].forEach(([key, label, cls]) => {
        if (!entry.dosing[key]) return;
        dosingBody += '<div class="dose-cell' + cls + '"><span class="dose-label">' + esc(label) + "</span>";
        dosingBody += '<span class="dose-value">' + esc(entry.dosing[key]) + "</span>";
        dosingBody += evidenceBadge(entry, "dosing." + key) + "</div>";
      });
      dosingBody += "</div>";
      if (entry.dosing.special && Object.keys(entry.dosing.special).length) {
        const popLabels = { elderly: "Літній вік", hepatic: "Печінкова недостатність", renal: "Ниркова недостатність", children: "Діти", pregnancy: "Вагітність", lactation: "Лактація" };
        dosingBody += '<p class="label" style="margin-top:8px">КОРЕКЦІЯ ДОЗИ</p><ul>';
        Object.keys(entry.dosing.special).forEach((k) => {
          dosingBody += "<li><strong>" + esc(popLabels[k] || k) + ":</strong> " + esc(entry.dosing.special[k]) + "</li>";
        });
        dosingBody += "</ul>";
      }
    }
    /* Значків у заголовку немає навмисне: показання і дозування мають різні джерела. */
    if (dosingBody) html += section("Показання та дозування", dosingBody, { open: true });

    /* 5. Протипоказання і особливі популяції */
    let ciBody = "";
    if (entry.contraindications && entry.contraindications.length) {
      ciBody += '<p class="label">ПРОТИПОКАЗАННЯ ' + evidenceBadge(entry, "contraindications") + "</p><ul>";
      entry.contraindications.forEach((c) => (ciBody += "<li>" + esc(c) + "</li>"));
      ciBody += "</ul>";
    }
    if (entry.safety && Object.keys(entry.safety).length) {
      const rows = [
        { key: "pregnancy", label: "Вагітність" },
        { key: "lactation", label: "Лактація" },
        { key: "elderly", label: "Літній вік" },
        { key: "children", label: "Діти" },
        { key: "hepatic", label: "Печінка" },
        { key: "renal", label: "Нирки" },
      ];
      ciBody += '<p class="label" style="margin-top:8px">ОСОБЛИВІ ПОПУЛЯЦІЇ</p>';
      ciBody += '<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Популяція</th><th scope="col">Ризик</th><th scope="col">Коментар</th><th scope="col">Джерело</th></tr></thead><tbody>';
      rows.forEach((r) => {
        const s = entry.safety[r.key];
        if (!s) return;
        const safetyView = CL.safetyPresentation(s);
        ciBody += "<tr><th scope=\"row\">" + esc(r.label) + "</th>";
        ciBody += "<td>" + pill(safetyView.label, safetyView.kind) + "</td>";
        ciBody += "<td>" + esc(s.note || "") + (s.category ? ' <span class="dim">(категорія ' + esc(s.category) + ")</span>" : "") + "</td>";
        ciBody += "<td>" + evidenceBadge(entry, "safety." + r.key) + "</td></tr>";
      });
      ciBody += "</tbody></table></div>";
    }
    if (ciBody) html += section("Протипоказання та особливі популяції", ciBody, { open: true });

    /* 6. Моніторинг */
    if (entry.monitoring && entry.monitoring.length) {
      html += section("Моніторинг", monitoringPlanHtml(entry), { badge: evidenceBadge(entry, "monitoring") });
    }

    /* 7. Взаємодії */
    if (entry.interactions && entry.interactions.length) {
      const sorted = entry.interactions.slice().sort((a, b) => CL.ddiSortKey(a.severity) - CL.ddiSortKey(b.severity));
      let ib = '<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Препарат / чинник</th><th scope="col">Значимість</th><th scope="col">Опис</th></tr></thead><tbody>';
      sorted.forEach((ia) => {
        const bucket = CL.ddiBucket(ia.severity);
        const kind = bucket === "critical" ? "crit" : bucket === "significant" ? "warn" : "muted";
        ib += '<tr class="ddi-row-' + bucket + '"><th scope="row">' + esc(ia.drug) + "</th>";
        ib += "<td>" + pill(trDdiSev(ia.severity), kind) + "</td>";
        ib += "<td>" + esc(ia.description || "") + "</td></tr>";
      });
      ib += "</tbody></table></div>";
      ib += '<p class="warn-inline">' + esc(DISC_DDI) + "</p>";
      html += section("Взаємодії", ib, { badge: evidenceBadge(entry, "interactions") });
    }

    /* 8. Cross-taper */
    if (entry.cross_taper) {
      html += section("Перехід / відміна (cross-taper)", crossTaperHtml(entry), { badge: evidenceBadge(entry, "cross_taper") });
    }

    /* Механізм — довідково */
    if (entry.mechanism) {
      html += section("Механізм дії", "<p>" + esc(entry.mechanism) + "</p>", { badge: evidenceBadge(entry, "mechanism") });
    }

    /* Усі побічні ефекти */
    if (entry.side_effects && entry.side_effects.length) {
      let sb = '<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Побічний ефект</th><th scope="col">Частота</th><th scope="col">Тяжкість</th></tr></thead><tbody>';
      entry.side_effects.forEach((se) => {
        const kind = se.severity === "severe" ? "crit" : se.severity === "moderate" ? "warn" : "muted";
        sb += '<tr><th scope="row">' + esc(se.name) + "</th>";
        sb += "<td>" + (se.frequency ? esc(trFreq(se.frequency)) : "—") + "</td>";
        sb += "<td>" + (se.severity ? pill(trSev(se.severity), kind) : "—") + "</td></tr>";
      });
      sb += "</tbody></table></div>";
      html += section("Побічні ефекти", sb, { badge: evidenceBadge(entry, "side_effects") });
    }

    /* 9. Джерела */
    html += section("Джерела та походження полів", provenanceSection(entry), { open: false });

    html += "</div>"; /* drug-main */

    /* ── бічна панель ── */
    html += '<aside class="drug-sidebar" aria-label="Швидкі факти">';
    if (entry.dosing) {
      html += '<p class="label">ШВИДКІ ФАКТИ</p>';
      if (entry.dosing.initial) html += factCard("Стартова", entry.dosing.initial, evidenceBadge(entry, "dosing.initial"));
      if (entry.dosing.target) html += factCard("Цільова", entry.dosing.target, evidenceBadge(entry, "dosing.target"));
      if (entry.dosing.max) html += factCard("Максимальна", entry.dosing.max, evidenceBadge(entry, "dosing.max"));
    }
    if (entry.safety && Object.keys(entry.safety).length) {
      html += '<p class="label" style="margin-top:10px">БЕЗПЕКА</p><div class="safety-list">';
      [["pregnancy", "Вагітність"], ["lactation", "Лактація"], ["elderly", "Літній вік"], ["children", "Діти"], ["hepatic", "Печінка"], ["renal", "Нирки"]].forEach(([k, label]) => {
        const s = entry.safety[k];
        if (!s) return;
        const safetyView = CL.safetyPresentation(s);
        html += '<div class="safety-row"><span>' + esc(label) + "</span>" + pill(safetyView.label, safetyView.kind) + "</div>";
      });
      html += "</div>";
    }
    if (entry.equivalence) {
      const basis = CL.equivalenceBasis(entry.equivalence.type);
      html += '<p class="label" style="margin-top:10px">ЕКВІВАЛЕНТ</p>';
      html += '<div class="wf-card sidebar-fact"><span class="fact-label">' + esc(basis.reference) + "</span>";
      html += '<span class="fact-value">коеф. ' + esc(entry.equivalence.coefficient) + "</span>";
      if (entry.equivalence.note) html += '<span class="fact-note">' + esc(entry.equivalence.note) + "</span>";
      html += "</div>";
    }
    if (entry.comparison_tags && entry.comparison_tags.length) {
      html += '<p class="label" style="margin-top:10px">ТЕГИ</p><div class="tag-row">';
      entry.comparison_tags.forEach((t) => (html += pill(t, "muted")));
      html += "</div>";
    }
    html += '<p class="label" style="margin-top:10px">ДАЛІ</p><div class="sidebar-actions">';
    html += '<a href="#comparison" class="wf-btn ghost">порівняти →</a>';
    html += '<a href="#tools/ddi" class="wf-btn ghost">взаємодії →</a>';
    html += '<a href="#tools/cross-taper" class="wf-btn ghost">перехід →</a>';
    html += "</div>";
    html += "</aside>";
    html += "</div>";
    return html;
  }

  function factCard(label, value, badge) {
    return '<div class="wf-card sidebar-fact"><span class="fact-label">' + esc(label) + '</span><span class="fact-value">' + esc(value) + "</span>" + (badge || "") + "</div>";
  }

  const STAGE_META = [
    { key: "baseline", title: "До початку", hint: "базові обстеження перед першою дозою" },
    { key: "early", title: "Ранній контроль", hint: "титрація та перші місяці" },
    { key: "maintenance", title: "Підтримувальний контроль", hint: "планова терапія" },
    { key: "asNeeded", title: "За показаннями", hint: "поза розкладом — при симптомах або зміні дози" },
  ];

  function monitoringPlanHtml(entry) {
    const plan = CL.monitoringPlan(entry.monitoring);
    let html = '<div class="mon-stages">';
    STAGE_META.forEach((stage) => {
      const rows = plan[stage.key];
      html += '<div class="mon-stage">';
      html += '<div class="mon-stage-head"><span class="mon-stage-title">' + esc(stage.title) + "</span>";
      html += '<span class="mon-stage-hint">' + esc(stage.hint) + "</span></div>";
      if (!rows.length) {
        html += '<p class="dim mon-empty">немає пунктів</p>';
      } else {
        html += "<ul class=\"mon-list\">";
        rows.forEach((r) => {
          html += '<li><span class="mon-test">' + esc(r.test) + "</span>";
          html += '<span class="mon-when">' + esc(r.text) + "</span>";
          if (r.critical) html += '<span class="mon-crit">критичні значення: ' + esc(r.critical) + "</span>";
          html += "</li>";
        });
        html += "</ul>";
      }
      html += "</div>";
    });
    html += "</div>";
    html += '<p class="prov-note">Розподіл за етапами — орієнтовний: у даних частота записана вільним текстом і наведена тут дослівно.</p>';
    return html;
  }

  function crossTaperHtml(entry) {
    const ct = entry.cross_taper;
    const group = crossTaperGroups()[entry.id];
    const legacy = (entry._field_sources || {}).cross_taper;
    const ev = EV.fieldEvidence(entry, "cross_taper", SOURCES);

    let html = "";
    /* Чесна різниця: підтверджена схема vs шаблон */
    if (ev.level === "checked") {
      html += '<p class="ct-kind ct-kind-ok">✓ Схема звірена з указаним джерелом.</p>';
    } else if (group && group.groupSize > 1) {
      html += '<p class="ct-kind ct-kind-warn">△ Це <strong>типовий шаблон</strong>, а не схема саме для цього препарату: ідентична схема стоїть ще у ' +
        (group.groupSize - 1) + " " + plural(group.groupSize - 1, "препарату", "препаратів", "препаратів") + ". Без джерела; потребує індивідуальної клінічної перевірки.</p>";
    } else if (legacy === "synthesis") {
      html += '<p class="ct-kind ct-kind-warn">△ Схема <strong>сконструйована</strong> (synthesis), не взята з підручника і не звірена з джерелом. Це не клінічна рекомендація.</p>';
    } else {
      html += '<p class="ct-kind ct-kind-warn">△ Схема без точного джерела.</p>';
    }

    if (ct.taper_schedule) {
      html += '<p class="label">ЗМЕНШЕННЯ ДОЗИ</p><p>' + esc(ct.taper_schedule) + "</p>";
    }
    if (ct.withdrawal_risk) {
      const kind = ct.withdrawal_risk === "high" ? "crit" : ct.withdrawal_risk === "moderate" ? "warn" : "ok";
      html += '<p class="label" style="margin-top:8px">РИЗИК ВІДМІНИ</p><p>' + pill(trRisk(ct.withdrawal_risk), kind) + "</p>";
    }
    if (ct.switch_to && ct.switch_to.length) {
      html += '<p class="label" style="margin-top:8px">ПЕРЕХОДИ</p>';
      html += '<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">На що</th><th scope="col">Метод</th><th scope="col">Тривалість</th><th scope="col">Примітка</th></tr></thead><tbody>';
      ct.switch_to.forEach((sw) => {
        const target = findEntry(sw.target);
        const name = target ? getTitle(target) : sw.target;
        html += '<tr><th scope="row">' + (target ? '<a href="#' + attr(sw.target) + '">' + esc(name) + "</a>" : esc(name)) + "</th>";
        html += "<td>" + esc(sw.method || "—") + "</td><td>" + esc(sw.duration || "—") + "</td><td>" + esc(sw.note || "") + "</td></tr>";
      });
      html += "</tbody></table></div>";
    }
    if (group && group.groupSize > 1) {
      html += '<p class="prov-note">Ідентична схема також у: ' + esc(group.members.slice(0, 8).map((id) => {
        const e = findEntry(id);
        return e ? getTitle(e) : id;
      }).join(", ")) + (group.members.length > 8 ? " та інших" : "") + ".</p>";
    }
    return html;
  }

  /* ── Картка концепту ─────────────────────────────────── */

  function viewConceptDetail(entry) {
    const part = findPart(entry._part);
    /* Нумерація і «сусіди» — по тому ж списку, що показує розділ «Теорія». */
    const siblings = entriesForPart(entry._part).filter((e) => e.type !== "drug");
    const idx = siblings.findIndex((e) => e.id === entry.id);
    const prev = idx > 0 ? siblings[idx - 1] : null;
    const next = idx >= 0 && idx < siblings.length - 1 ? siblings[idx + 1] : null;

    let html = breadcrumb([
      { t: "Головна", h: "#" },
      { t: "Теорія", h: "#theory" },
      part ? { t: part.title_uk, h: "#" + part.id } : null,
      { t: getTitle(entry) },
    ].filter(Boolean));

    html += '<article class="concept-detail">';
    html += '<header class="concept-header">';
    if (part) html += '<p class="label">PART ' + esc(part.number) + " · ГЛАВА " + String(idx + 1).padStart(2, "0") + "</p>";
    html += "<h1>" + esc(getTitle(entry)) + "</h1>";
    html += '<p class="en-title">' + esc(getTitleEn(entry)) + "</p>";
    html += "</header>";
    html += verificationStrip(entry);

    if (entry.summary) {
      html += '<div class="wf-box concept-block"><p class="label">SUMMARY</p><p>' + esc(entry.summary) + "</p></div>";
    }
    if (entry.key_points && entry.key_points.length) {
      html += '<div class="wf-box concept-block"><p class="label">KEY POINTS</p><ol>';
      entry.key_points.forEach((kp) => (html += "<li>" + esc(kp) + "</li>"));
      html += "</ol></div>";
    }
    html += section("Джерела та походження полів", provenanceSection(entry), {});

    html += '<nav class="concept-nav" aria-label="Сусідні розділи">';
    html += prev ? '<a href="#' + attr(prev.id) + '">← ' + esc(getTitle(prev)) + "</a>" : '<span class="dim">← початок</span>';
    html += next ? '<a href="#' + attr(next.id) + '">' + esc(getTitle(next)) + " →</a>" : '<span class="dim">кінець →</span>';
    html += "</nav></article>";
    return html;
  }

  function viewEntry(entryId) {
    const entry = findEntry(entryId);
    if (!entry) {
      return '<div class="placeholder-stripe">Запис «' + esc(entryId) + '» не знайдено.</div><p><a class="wf-btn ghost" href="#">← на головну</a></p>';
    }
    addRecent(entryId);
    return entry.type === "drug" ? viewDrugDetail(entry) : viewConceptDetail(entry);
  }

  /* ── Навігатор (дерево рішень) ───────────────────────── */

  const navState = { flowchartId: null, history: [], currentStepId: null };

  function viewNavigator() {
    const flowcharts = db.flowcharts || [];
    if (navState.flowchartId) return viewNavigatorStep();

    let html = breadcrumb([{ t: "Головна", h: "#" }, { t: "Навігатор вибору" }]);
    html += '<div class="view-head"><h1>Навігатор вибору препарату</h1>';
    html += '<p class="dim">Покрокова консультація за діагнозом</p></div>';
    html += disclaimer(DISC_SYNTH, "warn");

    if (!flowcharts.length) return html + '<div class="placeholder-stripe">Немає доступних алгоритмів.</div>';

    html += '<div class="nav-grid">';
    flowcharts.forEach((fc) => {
      html += '<button type="button" class="wf-card nav-card" data-fc="' + attr(fc.id) + '">';
      html += '<span class="label">' + esc(fc.diagnosis_uk || fc.diagnosis || "") + "</span>";
      html += '<span class="nav-card-title">' + esc(fc.title_uk) + "</span>";
      html += '<span class="dim">' + esc(fc.title_en || "") + "</span>";
      html += '<span class="nav-card-meta">' + pill((fc.steps ? fc.steps.length : 0) + " кроків", "muted") + statusPill(fc.status) + "</span>";
      html += '<span class="module-go" aria-hidden="true">розпочати →</span></button>';
    });
    html += "</div>";
    return html;
  }

  function viewNavigatorStep() {
    const fc = (db.flowcharts || []).find((f) => f.id === navState.flowchartId);
    if (!fc || !fc.steps || !fc.steps.length) { navState.flowchartId = null; return viewNavigator(); }
    const step = fc.steps.find((s) => s.id === (navState.currentStepId || "start"));
    if (!step) { navState.flowchartId = null; return viewNavigator(); }

    let html = breadcrumb([{ t: "Головна", h: "#" }, { t: "Навігатор", h: "#navigator" }, { t: fc.title_uk }]);
    html += '<div class="nav-progress"><p class="label">КРОК ' + (navState.history.length + 1) + " · " + esc(fc.diagnosis_uk || "") + "</p>";
    html += '<div class="progress-bar"><span class="progress-fill-draft" style="width:' + Math.min(100, ((navState.history.length + 1) / fc.steps.length) * 100) + '%"></span></div></div>';

    if (step.type === "recommendation") {
      html += '<div class="nav-rec-screen">';
      html += '<p class="nav-rec-badge">РЕКОМЕНДАЦІЯ</p>';
      html += disclaimer(DISC_SYNTH, "inline");
      html += "<h2>" + esc(step.title || "") + "</h2>";
      if (step.recommendations && step.recommendations.length) {
        html += '<div class="nav-rec-list">';
        step.recommendations.forEach((rec) => {
          html += '<div class="wf-card nav-rec-card">';
          html += '<div class="nav-rec-top"><span class="nav-rec-drug">' + esc(rec.name_uk || rec.drug) + "</span>";
          html += pill("рівень " + (rec.evidence || "?"), rec.evidence === "A" ? "ok" : "warn") + "</div>";
          html += '<div class="nav-rec-dose">' + esc(rec.dose || "") + "</div>";
          if (rec.reason) html += '<div class="nav-rec-reason">' + esc(rec.reason) + "</div>";
          if (rec.drug && findEntry(rec.drug)) html += '<a href="#' + attr(rec.drug) + '" class="nav-rec-link">переглянути картку →</a>';
          html += "</div>";
        });
        html += "</div>";
      }
      if (step.alternatives && step.alternatives.length) {
        html += '<div class="nav-alt"><span class="label">АЛЬТЕРНАТИВИ:</span>';
        step.alternatives.forEach((a) => {
          const alt = findEntry(a);
          html += '<a href="#' + attr(a) + '" class="pill muted">' + esc(alt ? getTitle(alt) : a) + "</a> ";
        });
        html += "</div>";
      }
      if (step.note) html += '<p class="nav-note">' + esc(step.note) + "</p>";
      if (step.next_if_failed) {
        html += '<div class="nav-next"><button type="button" class="wf-btn ghost nav-option" data-next="' + attr(step.next_if_failed) + '">Неефективно? Наступний крок →</button></div>';
      }
      html += "</div>";
    } else {
      html += '<div class="nav-question-screen">';
      html += '<h2 class="nav-question">' + esc(step.question || "") + "</h2>";
      if (step.options) {
        html += '<div class="nav-options">';
        step.options.forEach((opt) => {
          html += '<button type="button" class="wf-card nav-option" data-next="' + attr(opt.next) + '">';
          html += "<span>" + esc(opt.label) + '</span><span class="mono dim" aria-hidden="true">→</span></button>';
        });
        html += "</div>";
      }
      html += "</div>";
    }

    html += '<div class="nav-actions">';
    if (navState.history.length) html += '<button type="button" class="wf-btn ghost nav-back">← назад</button>';
    html += '<button type="button" class="wf-btn ghost nav-restart">↺ спочатку</button></div>';
    return html;
  }

  function rerenderNavigator(fn) {
    $("#app").innerHTML = fn();
    bindNavigator();
    window.scrollTo(0, 0);
  }

  function bindNavigator() {
    $$(".nav-card[data-fc]").forEach((card) => {
      card.addEventListener("click", () => {
        navState.flowchartId = card.dataset.fc;
        navState.currentStepId = "start";
        navState.history = [];
        rerenderNavigator(viewNavigator);
      });
    });
    $$(".nav-option[data-next]").forEach((opt) => {
      opt.addEventListener("click", () => {
        navState.history.push(navState.currentStepId);
        navState.currentStepId = opt.dataset.next;
        rerenderNavigator(viewNavigatorStep);
      });
    });
    const back = $(".nav-back");
    if (back) back.addEventListener("click", () => {
      if (navState.history.length) {
        navState.currentStepId = navState.history.pop();
        rerenderNavigator(viewNavigatorStep);
      }
    });
    const restart = $(".nav-restart");
    if (restart) restart.addEventListener("click", () => {
      navState.currentStepId = "start";
      navState.history = [];
      rerenderNavigator(viewNavigatorStep);
    });
  }

  /* ── Порівняння ──────────────────────────────────────── */

  const COMP_MAX = 5;
  const compState = { selected: [] };

  function drugPicker(id, selected, label) {
    let html = '<div class="picker">';
    html += '<label class="label" for="' + attr(id) + '">' + esc(label) + "</label>";
    html += '<select id="' + attr(id) + '" class="wf-input">';
    html += '<option value="">+ додати препарат…</option>';
    drugEntries()
      .slice()
      .sort((a, b) => getTitle(a).localeCompare(getTitle(b), "uk"))
      .forEach((d) => {
        if (selected.indexOf(d.id) >= 0) return;
        html += '<option value="' + attr(d.id) + '">' + esc(getTitle(d)) + " (" + esc(getTitleEn(d)) + ")</option>";
      });
    html += "</select></div>";
    return html;
  }

  function selectedPills(selected) {
    let html = '<div class="comp-pills">';
    selected.forEach((id) => {
      const e = findEntry(id);
      if (!e) return;
      html += '<button type="button" class="pill comp-remove" data-id="' + attr(id) + '" aria-label="Прибрати ' + attr(getTitle(e)) + '">' + esc(getTitle(e)) + " ×</button>";
    });
    html += "</div>";
    return html;
  }

  function viewComparison() {
    let html = breadcrumb([{ t: "Головна", h: "#" }, { t: "Порівняння" }]);
    html += '<div class="view-head"><h1>Порівняння препаратів</h1>';
    html += '<p class="dim">До ' + COMP_MAX + " препаратів в одній матриці</p></div>";
    html += disclaimer(DISC_TOOL);

    html += '<div class="comp-selector">' + drugPicker("comp-add", compState.selected, "Додати препарат") + selectedPills(compState.selected) + "</div>";

    if (compState.selected.length < 2) {
      html += '<div class="placeholder-stripe">Оберіть щонайменше 2 препарати для порівняння.</div>';
      return html;
    }

    const entries = compState.selected.map(findEntry).filter(Boolean);
    const cols = entries.length;

    html += '<div class="table-wrap"><table class="data-table comp-table">';
    html += '<thead><tr><th scope="col">Параметр</th>';
    entries.forEach((e) => {
      html += '<th scope="col"><a href="#' + attr(e.id) + '">' + esc(getTitle(e)) + "</a>";
      html += '<span class="th-sub">' + esc(getTitleEn(e)) + "</span></th>";
    });
    html += "</tr></thead><tbody>";

    function groupRow(title) {
      return '<tr class="comp-group"><th scope="rowgroup" colspan="' + (cols + 1) + '">' + esc(title) + "</th></tr>";
    }
    function row(label, getter, field) {
      let r = '<tr><th scope="row">' + esc(label);
      if (field) r += " " + '<span class="th-ev">' + field + "</span>";
      r += "</th>";
      entries.forEach((e) => (r += "<td>" + getter(e) + "</td>"));
      return r + "</tr>";
    }

    html += groupRow("Ідентифікація");
    html += row("Клас", (e) => esc(e.class || "—"));
    html += row("Статус даних", (e) => statusPill(e.status));

    html += groupRow("Дозування");
    [["initial", "Стартова"], ["target", "Цільова"], ["max", "Максимальна"]].forEach(([key, label]) => {
      html += row(label, (e) => {
        const value = (e.dosing || {})[key];
        if (!value) return '<span class="dim">—</span>';
        return esc(value) + '<span class="cell-ev">' + evidenceBadge(e, "dosing." + key) + "</span>";
      });
    });

    html += groupRow("Безпека");
    [["pregnancy", "Вагітність"], ["lactation", "Лактація"], ["elderly", "Літній вік"], ["children", "Діти"], ["hepatic", "Печінка"], ["renal", "Нирки"]].forEach(([k, label]) => {
      html += row(label, (e) => {
        const s = (e.safety || {})[k];
        if (!s) return '<span class="dim">—</span>';
        const safetyView = CL.safetyPresentation(s);
        return pill(safetyView.label, safetyView.kind) + (s.note ? '<span class="cell-note">' + esc(s.note) + "</span>" : "");
      });
    });

    html += groupRow("Ризики");
    html += row("Критичні взаємодії", (e) => {
      const crit = (e.interactions || []).filter((ia) => ia.severity === "critical");
      return crit.length ? pill(String(crit.length), "crit") + '<span class="cell-note">' + esc(crit.map((c) => c.drug).join("; ")) + "</span>" : '<span class="dim">0</span>';
    });
    html += row("Усього взаємодій у базі", (e) => String((e.interactions || []).length));
    html += row("Ризик відміни", (e) => {
      const ct = e.cross_taper || {};
      if (!ct.withdrawal_risk) return '<span class="dim">—</span>';
      const kind = ct.withdrawal_risk === "high" ? "crit" : ct.withdrawal_risk === "moderate" ? "warn" : "ok";
      return pill(trRisk(ct.withdrawal_risk), kind);
    });

    /* Побічні ефекти — спільні для вибраних препаратів */
    const seNames = [];
    entries.forEach((e) => (e.side_effects || []).forEach((se) => {
      if (seNames.indexOf(se.name) < 0) seNames.push(se.name);
    }));
    /* Порівнюємо лише ті ефекти, які названі однаково в кількох картках: назви в
     * даних не уніфіковані, і рядок із самими прочерками читався б як «ризику немає». */
    const shared = seNames.filter((name) => entries.filter((e) => (e.side_effects || []).some((se) => se.name === name)).length > 1);
    const seList = shared.slice(0, 14);
    if (!seList.length) {
      html += groupRow("Побічні ефекти");
      html += '<tr><td colspan="' + (cols + 1) + '" class="comp-note">Назви побічних ефектів у цих картках не збігаються дослівно, тому порядкове порівняння неможливе — дивіться розділ «Побічні ефекти» у кожній картці.</td></tr>';
    } else {
      html += groupRow("Побічні ефекти (названі однаково)");
      seList.forEach((name) => {
        html += row(name, (e) => {
          const found = (e.side_effects || []).find((se) => se.name === name);
          if (!found) return '<span class="dim">—</span>';
          const kind = found.severity === "severe" ? "crit" : found.severity === "moderate" ? "warn" : "ok";
          return pill(trFreq(found.frequency) || trSev(found.severity) || "є", kind);
        });
      });
    }

    html += groupRow("Еквівалентність");
    html += row("Коефіцієнт", (e) => {
      if (!e.equivalence) return '<span class="dim">—</span>';
      const basis = CL.equivalenceBasis(e.equivalence.type);
      return esc(e.equivalence.coefficient) + '<span class="cell-note">' + esc(basis.reference) + "</span>";
    });

    html += "</tbody></table></div>";
    html += '<p class="prov-note">Порожня клітинка означає, що поля немає в базі, а не що ризику немає.</p>';
    return html;
  }

  function bindComparison() {
    const sel = document.getElementById("comp-add");
    if (sel) sel.addEventListener("change", () => {
      const val = sel.value;
      if (val && compState.selected.length < COMP_MAX && compState.selected.indexOf(val) < 0) {
        compState.selected.push(val);
        rerender(viewComparison, bindComparison);
      }
    });
    $$(".comp-remove").forEach((btn) => btn.addEventListener("click", () => {
      compState.selected = compState.selected.filter((x) => x !== btn.dataset.id);
      rerender(viewComparison, bindComparison);
    }));
  }

  function rerender(viewFn, bindFn) {
    $("#app").innerHTML = viewFn();
    if (bindFn) bindFn();
  }

  /* ── Інструменти ─────────────────────────────────────── */

  function viewTools() {
    const drugs = drugEntries();
    const monCount = drugs.filter((e) => e.monitoring && e.monitoring.length).length;
    const eqCount = drugs.filter((e) => e.equivalence).length;
    const ctCount = drugs.filter((e) => e.cross_taper).length;
    const ddiCount = drugs.filter((e) => e.interactions && e.interactions.length).length;

    let html = breadcrumb([{ t: "Головна", h: "#" }, { t: "Клінічні інструменти" }]);
    html += '<div class="view-head"><h1>Клінічні інструменти</h1>';
    html += '<p class="dim">Працюють лише з даними цієї бази — вона неповна</p></div>';
    html += disclaimer(DISC_GENERAL);

    const tools = [
      { id: "ddi", icon: "⚡", title: "Перевірка взаємодій (DDI)", desc: "Критичні, значимі та інформаційні попередження між обраними препаратами", status: ddiCount + " карток із взаємодіями" },
      { id: "cross-taper", icon: "↓↑", title: "Перехід між препаратами", desc: "Схема зменшення, ризик відміни, старт нового препарату", status: ctCount + " карток" },
      { id: "monitoring", icon: "✓", title: "Моніторинг", desc: "До початку → ранній контроль → підтримувальний", status: monCount + " карток" },
      { id: "calculator", icon: "≡", title: "Еквівалентні дози", desc: "Хлорпромазинові, діазепамові, іміпрамінові еквіваленти з підставою розрахунку", status: eqCount + " карток" },
      { id: "populations", icon: "⚕", title: "Особливі популяції", desc: "Зріз безпеки: вагітність, лактація, літній вік, нирки, печінка, діти", status: drugs.length + " карток" },
    ];

    html += '<div class="tools-grid">';
    tools.forEach((t) => {
      html += '<a href="#tools/' + t.id + '" class="wf-card tool-card">';
      html += '<span class="tool-icon mono" aria-hidden="true">' + t.icon + "</span>";
      html += '<span class="tool-title">' + esc(t.title) + "</span>";
      html += '<span class="tool-desc">' + esc(t.desc) + "</span>";
      html += '<span class="tool-status">' + pill(t.status, "muted") + "</span></a>";
    });
    html += "</div>";
    return html;
  }

  function toolHead(title, subtitle, disc, discStyle) {
    let html = breadcrumb([{ t: "Головна", h: "#" }, { t: "Інструменти", h: "#tools" }, { t: title }]);
    html += '<div class="view-head"><h1>' + esc(title) + "</h1>";
    html += '<p class="dim">' + esc(subtitle) + "</p></div>";
    html += disclaimer(disc, discStyle);
    return html;
  }

  /* DDI checker */
  const ddiState = { selected: [] };

  function ddiWarnings(entries) {
    const warnings = [];
    for (let a = 0; a < entries.length; a++) {
      for (let b = a + 1; b < entries.length; b++) {
        collectPair(entries[a], entries[b], warnings);
        collectPair(entries[b], entries[a], warnings);
      }
    }
    /* Ключ по повному тексту: обрізання опису могло б відкинути запис іншої
     * тяжкості з таким самим початком. */
    const seen = {};
    return warnings.filter((w) => {
      const key = [w.a.id, w.b.id].sort().join("|") + "|" + w.a.id + "|" + (w.ia.drug || "") + "|" + (w.ia.severity || "") + "|" + (w.ia.description || "");
      if (seen[key]) return false;
      seen[key] = true;
      return true;
    });
  }

  /* Одна пара — одна картка попередження; записи з обох сторін наводяться разом. */
  function ddiPairs(warnings) {
    const byPair = {};
    warnings.forEach((w) => {
      const ids = [w.a.id, w.b.id].sort();
      const key = ids.join("|");
      if (!byPair[key]) {
        byPair[key] = { a: findEntry(ids[0]), b: findEntry(ids[1]), severity: w.ia.severity, records: [] };
      }
      const pair = byPair[key];
      if (CL.ddiSortKey(w.ia.severity) < CL.ddiSortKey(pair.severity)) pair.severity = w.ia.severity;
      pair.records.push({ from: w.a, ia: w.ia });
    });
    return Object.keys(byPair)
      .map((k) => byPair[k])
      .sort((x, y) => CL.ddiSortKey(x.severity) - CL.ddiSortKey(y.severity));
  }

  function collectPair(source, other, out) {
    (source.interactions || []).forEach((ia) => {
      const needle = (ia.drug || "").toLowerCase();
      if (!needle) return;
      const name = (getTitle(other) || "").toLowerCase();
      const nameEn = (getTitleEn(other) || "").toLowerCase();
      const cls = (other.class || "").toLowerCase();
      const clsEn = (other.class_en || "").toLowerCase();
      const hit =
        (name && needle.indexOf(name) >= 0) ||
        (nameEn && needle.indexOf(nameEn) >= 0) ||
        (cls && needle.indexOf(cls) >= 0) ||
        (clsEn && needle.indexOf(clsEn) >= 0) ||
        (name && name.indexOf(needle) >= 0);
      if (hit) out.push({ a: source, b: other, ia: ia });
    });
  }

  function viewDDI() {
    let html = toolHead("Перевірка взаємодій", "Додайте препарати пацієнта — перевіряються пари між ними", DISC_DDI, "warn");
    html += '<div class="comp-selector">' + drugPicker("ddi-add", ddiState.selected, "Додати препарат") + selectedPills(ddiState.selected) + "</div>";

    if (ddiState.selected.length < 2) {
      html += '<div class="placeholder-stripe">Оберіть щонайменше 2 препарати.</div>';
      return html;
    }

    const entries = ddiState.selected.map(findEntry).filter(Boolean);
    const pairs = ddiPairs(ddiWarnings(entries));
    const buckets = { critical: [], significant: [], info: [] };
    pairs.forEach((p) => buckets[CL.ddiBucket(p.severity)].push(p));

    const meta = [
      { key: "critical", title: "Критичні", hint: "комбінація потребує рішення до призначення", kind: "crit", mark: "✕" },
      { key: "significant", title: "Значимі", hint: "потрібна корекція дози або посилений контроль", kind: "warn", mark: "△" },
      { key: "info", title: "Інформаційні", hint: "до відома", kind: "muted", mark: "○" },
    ];

    html += '<div class="ddi-summary">';
    meta.forEach((m) => {
      html += '<div class="ddi-sum-card ddi-sum-' + m.key + '"><span class="ddi-sum-num">' + buckets[m.key].length + "</span>";
      html += '<span class="ddi-sum-label">' + m.mark + " " + esc(m.title) + "</span></div>";
    });
    html += "</div>";

    meta.forEach((m) => {
      const list = buckets[m.key];
      if (!list.length) return;
      html += '<div class="label" style="margin-top:14px">' + m.mark + " " + esc(m.title.toUpperCase()) + " · " + esc(m.hint) + "</div>";
      html += '<div class="ddi-list">';
      list.forEach((p) => {
        html += '<div class="wf-card ddi-card ddi-' + m.key + '">';
        html += '<div class="ddi-pair"><strong>' + esc(getTitle(p.a)) + "</strong> ↔ <strong>" + esc(getTitle(p.b)) + "</strong>";
        html += pill(trDdiSev(p.severity), m.kind) + "</div>";
        p.records.forEach((rec) => {
          html += '<div class="ddi-record">';
          html += '<div class="ddi-trigger">картка «' + esc(getTitle(rec.from)) + "» · запис: " + esc(rec.ia.drug) + " " + evidenceBadge(rec.from, "interactions") + "</div>";
          if (rec.ia.description) html += '<div class="ddi-desc">' + esc(rec.ia.description) + "</div>";
          html += "</div>";
        });
        html += "</div>";
      });
      html += "</div>";
    });

    if (!pairs.length) {
      html += '<div class="wf-card ddi-none">';
      html += "<p><strong>У базі немає записаної взаємодії між цими препаратами.</strong></p>";
      html += "<p>Це не доказ відсутності взаємодії: перевірено лише пари, явно внесені до карток. Непрямі механізми (CYP450, QTc, седація, серотонінергічне навантаження) тут не моделюються.</p>";
      html += "</div>";
    }

    /* QT — прямий сигнал із побічних ефектів (і «QTc», і «подовження QRS, QT») */
    const qtc = entries.filter(CL.hasQtRisk);
    if (qtc.length > 1) {
      html += '<div class="wf-card ddi-card ddi-critical" style="margin-top:12px">';
      html += '<div class="ddi-pair">' + pill("✕ QT", "crit") + "</div>";
      html += '<div class="ddi-desc">Кілька обраних препаратів мають у картці ризик подовження QT: <strong>' + qtc.map((e) => esc(getTitle(e))).join(", ") + "</strong>. Розгляньте контроль ЕКГ.</div></div>";
    }
    return html;
  }

  function bindDDI() {
    const sel = document.getElementById("ddi-add");
    if (sel) sel.addEventListener("change", () => {
      const val = sel.value;
      if (val && ddiState.selected.length < 10 && ddiState.selected.indexOf(val) < 0) {
        ddiState.selected.push(val);
        rerender(viewDDI, bindDDI);
      }
    });
    $$(".comp-remove").forEach((btn) => btn.addEventListener("click", () => {
      ddiState.selected = ddiState.selected.filter((x) => x !== btn.dataset.id);
      rerender(viewDDI, bindDDI);
    }));
  }

  /* Калькулятор еквівалентних доз */
  function viewCalculator() {
    const drugs = drugEntries().filter((e) => e.equivalence);
    let html = toolHead("Еквівалентні дози", "Перерахунок у межах одного класу через препарат-референт", DISC_TOOL, "warn");

    const groups = {};
    drugs.forEach((d) => {
      const t = d.equivalence.type;
      (groups[t] = groups[t] || []).push(d);
    });

    html += '<div class="calc-input-row">';
    html += '<div class="wf-card calc-field"><label class="label" for="calc-drug">Препарат</label>';
    html += '<select id="calc-drug" class="wf-input"><option value="">— оберіть —</option>';
    Object.keys(groups).forEach((type) => {
      html += '<optgroup label="' + attr(CL.equivalenceBasis(type).label) + '">';
      groups[type]
        .slice()
        .sort((a, b) => getTitle(a).localeCompare(getTitle(b), "uk"))
        .forEach((d) => {
          html += '<option value="' + attr(d.id) + '">' + esc(getTitle(d)) + " (коеф. " + esc(d.equivalence.coefficient) + ")</option>";
        });
      html += "</optgroup>";
    });
    html += "</select></div>";
    html += '<div class="wf-card calc-field calc-dose"><label class="label" for="calc-dose">Доза, мг/добу</label>';
    html += '<input type="number" id="calc-dose" class="wf-input" placeholder="100" min="0" step="any"></div>';
    html += '<button type="button" class="wf-btn primary" id="calc-go">Розрахувати</button>';
    html += "</div>";
    html += '<div id="calc-results" aria-live="polite"></div>';
    return html;
  }

  function doCalcEquiv() {
    const drugId = document.getElementById("calc-drug").value;
    const dose = parseFloat(document.getElementById("calc-dose").value);
    const results = document.getElementById("calc-results");
    if (!drugId || !isFinite(dose) || dose <= 0) {
      results.innerHTML = '<div class="placeholder-stripe">Оберіть препарат і введіть добову дозу.</div>';
      return;
    }
    const source = findEntry(drugId);
    if (!source || !source.equivalence) return;

    const eqType = source.equivalence.type;
    const coeff = source.equivalence.coefficient;
    const basis = CL.equivalenceBasis(eqType);
    const refDose = dose * coeff;

    let html = '<div class="calc-basis">';
    html += '<p class="label">ПІДСТАВА РОЗРАХУНКУ</p>';
    html += "<ul>";
    html += "<li>Референт: <strong>" + esc(basis.reference) + "</strong>; шкала: " + esc(basis.label) + ".</li>";
    html += "<li>Коефіцієнт картки «" + esc(getTitle(source)) + "»: <strong>" + esc(coeff) + "</strong>" + (source.equivalence.note ? " — " + esc(source.equivalence.note) : "") + ".</li>";
    html += "<li>Формула: доза × коеф. препарату ÷ коеф. цільового препарату.</li>";
    html += "<li>Походження коефіцієнтів: " + evidenceBadge(source, "equivalence") + "</li>";
    html += "</ul>";
    html += '<p class="warn-inline">Обмеження: еквівалентні дози — приблизні й орієнтовані на середню популяцію. Вони не враховують індивідуальну чутливість, рецепторний профіль, шлях введення, депо-форми та переносимість, і не означають терапевтичної взаємозамінності. Перерахунок між різними шкалами (CPZ / діазепам / іміпрамін) не виконується.</p>';
    html += "</div>";

    html += '<div class="wf-card calc-result">';
    html += "<strong>" + esc(getTitle(source)) + " " + dose + " мг/добу</strong> = <strong>" + refDose.toFixed(1) + " " + esc(basis.unit) + "</strong>";
    html += "</div>";

    const sameType = drugEntries()
      .filter((d) => d.equivalence && d.equivalence.type === eqType && d.id !== drugId)
      .sort((a, b) => a.equivalence.coefficient - b.equivalence.coefficient);

    html += '<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">Препарат</th><th scope="col">Коеф.</th><th scope="col">Еквівалентна доза</th><th scope="col">Макс. доза картки</th></tr></thead><tbody>';
    sameType.forEach((d) => {
      const eqDose = CL.convertDose(dose, coeff, d.equivalence.coefficient);
      html += '<tr><th scope="row"><a href="#' + attr(d.id) + '">' + esc(getTitle(d)) + "</a></th>";
      html += '<td class="mono">' + esc(d.equivalence.coefficient) + "</td>";
      html += '<td class="mono"><strong>' + (eqDose === null ? "—" : eqDose.toFixed(1) + " мг") + "</strong></td>";
      html += '<td class="dim">' + esc((d.dosing || {}).max || "—") + "</td></tr>";
    });
    html += "</tbody></table></div>";
    html += '<p class="prov-note">Стовпець «макс. доза картки» наведено, щоб було видно, коли розрахунок виходить за межі, записані в базі. Ці межі самі не звірені з першоджерелом.</p>';
    results.innerHTML = html;
  }

  function bindCalculator() {
    const go = document.getElementById("calc-go");
    if (go) go.addEventListener("click", doCalcEquiv);
    const dose = document.getElementById("calc-dose");
    if (dose) dose.addEventListener("keydown", (e) => { if (e.key === "Enter") doCalcEquiv(); });
    const sel = document.getElementById("calc-drug");
    if (sel) sel.addEventListener("change", () => {
      if (document.getElementById("calc-dose").value) doCalcEquiv();
    });
  }

  /* Моніторинг */
  function viewMonitoring() {
    const drugs = drugEntries().filter((e) => e.monitoring && e.monitoring.length);
    let html = toolHead("Моніторинг", "План обстежень: до початку → ранній контроль → підтримувальний", DISC_TOOL, "warn");
    html += '<div class="picker">';
    html += '<label class="label" for="mon-drug">Препарат</label>';
    html += '<select id="mon-drug" class="wf-input"><option value="">— оберіть —</option>';
    drugs
      .slice()
      .sort((a, b) => getTitle(a).localeCompare(getTitle(b), "uk"))
      .forEach((d) => {
        html += '<option value="' + attr(d.id) + '">' + esc(getTitle(d)) + " (" + esc(getTitleEn(d)) + ")</option>";
      });
    html += "</select></div>";
    html += '<div id="mon-results" aria-live="polite"></div>';
    return html;
  }

  function doMonitoring(drugId) {
    const results = document.getElementById("mon-results");
    if (!drugId) { results.innerHTML = ""; return; }
    const entry = findEntry(drugId);
    if (!entry || !entry.monitoring) {
      results.innerHTML = '<div class="placeholder-stripe">Немає даних моніторингу.</div>';
      return;
    }
    let html = '<div class="mon-head"><h2>' + esc(getTitle(entry)) + "</h2>" + evidenceBadge(entry, "monitoring") + "</div>";
    html += monitoringPlanHtml(entry);
    html += '<p><a class="wf-btn ghost" href="#' + attr(entry.id) + '">← картка ' + esc(getTitle(entry)) + "</a></p>";
    results.innerHTML = html;
  }

  function bindMonitoring() {
    const sel = document.getElementById("mon-drug");
    if (sel) sel.addEventListener("change", () => doMonitoring(sel.value));
  }

  /* Особливі популяції */
  const POP_CONTEXTS = [
    { key: "pregnancy", label: "Вагітність" },
    { key: "lactation", label: "Лактація" },
    { key: "elderly", label: "Літній вік" },
    { key: "children", label: "Діти" },
    { key: "hepatic", label: "Печінка" },
    { key: "renal", label: "Нирки" },
  ];

  function viewPopulations() {
    let html = toolHead("Особливі популяції", "Черновий зріз позначок ризику; не висновок про безпечність", DISC_TOOL, "warn");
    html += '<div class="filter-bar" id="pop-filter" role="group" aria-label="Контекст">';
    POP_CONTEXTS.forEach((c, i) => {
      html += '<button type="button" class="filter-chip' + (i === 0 ? " active" : "") + '" data-ctx="' + attr(c.key) + '" aria-pressed="' + (i === 0) + '">' + esc(c.label) + "</button>";
    });
    html += "</div>";
    html += '<div id="pop-results" aria-live="polite">' + renderPopResults(POP_CONTEXTS[0].key) + "</div>";
    return html;
  }

  function renderPopResults(ctx) {
    const groups = { avoid: [], caution: [], limited: [], unknown: [] };
    drugEntries().forEach((d) => {
      const s = (d.safety || {})[ctx];
      const special = ((d.dosing || {}).special || {})[ctx];
      if (!s && !special) { groups.unknown.push({ drug: d, note: "" }); return; }
      const note = s ? s.note || "" : special;
      const safetyView = s
        ? CL.safetyPresentation(s)
        : { bucket: "caution", kind: "warn", label: "потребує перевірки" };
      groups[safetyView.bucket].push({ drug: d, note: note, presentation: safetyView });
    });

    const meta = [
      { key: "avoid", title: "Уникати / протипоказано", cls: "pop-avoid", mark: "✕" },
      { key: "caution", title: "Обережно", cls: "pop-caution", mark: "△" },
      { key: "limited", title: "Низький позначений ризик · не оцінка безпечності", cls: "pop-caution", mark: "○" },
    ];
    let html = "";
    meta.forEach((m) => {
      const list = groups[m.key];
      if (!list.length) return;
      html += '<div class="label" style="margin-top:12px">' + m.mark + " " + esc(m.title.toUpperCase()) + " (" + list.length + ")</div>";
      html += '<div class="pop-list">';
      list
        .sort((a, b) => getTitle(a.drug).localeCompare(getTitle(b.drug), "uk"))
        .forEach((info) => {
          html += '<div class="wf-card pop-card ' + m.cls + '">';
          html += '<a href="#' + attr(info.drug.id) + '"><strong>' + esc(getTitle(info.drug)) + "</strong></a>";
          if (info.note) html += '<span class="pop-note">' + esc(info.note) + "</span>";
          html += '<span class="pop-ev">' + evidenceBadge(info.drug, "safety." + ctx) + "</span>";
          html += "</div>";
        });
      html += "</div>";
    });
    if (groups.unknown.length) {
      html += '<p class="warn-inline">Без даних для цього контексту: ' + groups.unknown.length + " " + plural(groups.unknown.length, "картка", "картки", "карток") + ". Відсутність запису не означає безпечності.</p>";
    }
    return html || '<div class="placeholder-stripe">Немає даних для цього контексту.</div>';
  }

  function bindPopulations() {
    const chips = $$("#pop-filter .filter-chip");
    chips.forEach((chip) => chip.addEventListener("click", () => {
      chips.forEach((c) => { c.classList.remove("active"); c.setAttribute("aria-pressed", "false"); });
      chip.classList.add("active");
      chip.setAttribute("aria-pressed", "true");
      document.getElementById("pop-results").innerHTML = renderPopResults(chip.dataset.ctx);
    }));
  }

  /* Cross-taper */
  const ctState = { from: "", to: "" };

  function viewCrossTaper() {
    const drugs = drugEntries().filter((e) => e.cross_taper);
    let html = toolHead("Перехід між препаратами", "Схема зменшення, ризик відміни та старт нового препарату", DISC_SYNTH, "warn");

    html += '<div class="calc-input-row">';
    html += '<div class="wf-card calc-field"><label class="label" for="ct-from">З чого (поточний)</label>';
    html += '<select id="ct-from" class="wf-input"><option value="">— оберіть —</option>';
    drugs
      .slice()
      .sort((a, b) => getTitle(a).localeCompare(getTitle(b), "uk"))
      .forEach((d) => {
        html += '<option value="' + attr(d.id) + '"' + (ctState.from === d.id ? " selected" : "") + ">" + esc(getTitle(d)) + "</option>";
      });
    html += "</select></div>";
    html += '<div class="calc-arrow" aria-hidden="true">→</div>';
    html += '<div class="wf-card calc-field"><label class="label" for="ct-to">На що (новий)</label>';
    html += '<select id="ct-to" class="wf-input"><option value="">— оберіть —</option></select></div>';
    html += "</div>";
    html += '<div id="ct-results" aria-live="polite"></div>';
    return html;
  }

  function ctTargets(fromId) {
    const from = findEntry(fromId);
    const listed = [];
    const rest = [];
    drugEntries().forEach((d) => {
      if (d.id === fromId || !d.cross_taper) return;
      const documented = from && from.cross_taper && (from.cross_taper.switch_to || []).some((sw) => sw.target === d.id);
      (documented ? listed : rest).push(d);
    });
    return { listed: listed, rest: rest.sort((a, b) => getTitle(a).localeCompare(getTitle(b), "uk")) };
  }

  function renderCrossTaperResult(fromId, toId) {
    const from = findEntry(fromId);
    const to = findEntry(toId);
    if (!from || !to) return "";
    const documented = ((from.cross_taper || {}).switch_to || []).find((sw) => sw.target === toId);
    const group = crossTaperGroups()[from.id];

    let html = "";
    if (documented) {
      if (group && group.groupSize > 1) {
        html += '<p class="ct-kind ct-kind-warn">△ Перехід описаний у базі, але схема — <strong>типовий шаблон</strong>, спільний ще з ' +
          (group.groupSize - 1) + " препаратами. Джерела немає.</p>";
      } else {
        html += '<p class="ct-kind ct-kind-warn">△ Перехід описаний у картці. Схема сконструйована (synthesis), не звірена з джерелом.</p>';
      }
    } else {
      html += '<p class="ct-kind ct-kind-crit">✕ Такого переходу в базі <strong>немає</strong>. Нижче — лише загальні дані обох карток, не схема переходу.</p>';
    }

    /* Взаємодії пари — той самий пошук, що й у DDI-чекері (обидві картки,
     * збіг за назвою або класом). Без цього перехресний період міг би
     * показуватися як безпечний попри критичний запис на картці цілі. */
    html += crossTaperInteractions(from, to);

    html += '<div class="ct-steps">';
    html += '<div class="wf-card ct-step"><p class="label">КРОК 1 · ЗМЕНШЕННЯ ' + esc(getTitle(from).toUpperCase()) + " " + evidenceBadge(from, "cross_taper") + "</p>";
    html += "<p>" + esc((from.cross_taper || {}).taper_schedule || "Схема зменшення в базі не описана.") + "</p>";
    if ((from.cross_taper || {}).withdrawal_risk) {
      const wr = from.cross_taper.withdrawal_risk;
      html += "<p>Ризик відміни: " + pill(trRisk(wr), wr === "high" ? "crit" : wr === "moderate" ? "warn" : "ok") + "</p>";
    }
    html += "</div>";

    html += '<div class="wf-card ct-step"><p class="label">КРОК 2 · ПЕРЕХІД</p>';
    if (documented) {
      html += "<p><strong>Метод:</strong> " + esc(documented.method || "—") + "</p>";
      if (documented.duration) html += "<p><strong>Тривалість:</strong> " + esc(documented.duration) + "</p>";
      if (documented.note) html += "<p><strong>Примітка:</strong> " + esc(documented.note) + "</p>";
    } else {
      html += '<p class="dim">Для цієї пари схеми в базі немає. Нічого не підставляємо: спосіб переходу визначає лікар.</p>';
    }
    html += "</div>";

    html += '<div class="wf-card ct-step"><p class="label">КРОК 3 · ПОЧАТОК ' + esc(getTitle(to).toUpperCase()) + "</p>";
    if (to.dosing) {
      if (to.dosing.initial) html += "<p>Стартова доза: <strong>" + esc(to.dosing.initial) + "</strong> " + evidenceBadge(to, "dosing.initial") + "</p>";
      if (to.dosing.target) html += "<p>Цільова: " + esc(to.dosing.target) + " " + evidenceBadge(to, "dosing.target") + "</p>";
      if (to.dosing.max) html += "<p>Максимальна: " + esc(to.dosing.max) + " " + evidenceBadge(to, "dosing.max") + "</p>";
    } else {
      html += '<p class="dim">Дозування в базі не описане.</p>';
    }
    html += "</div></div>";
    return html;
  }

  function crossTaperInteractions(from, to) {
    const pairs = ddiPairs(ddiWarnings([from, to]));
    const notable = pairs.filter((p) => CL.ddiBucket(p.severity) !== "info");
    if (!notable.length) {
      return '<p class="prov-note">Записаної взаємодії між цими препаратами в базі немає. Це не доказ її відсутності — перевірте період перекриття у повній базі DDI.</p>';
    }
    let html = '<div class="ct-ddi">';
    html += '<p class="label">УВАГА · ВЗАЄМОДІЇ ПІД ЧАС ПЕРЕХРЕСНОГО ПЕРІОДУ</p>';
    notable.forEach((p) => {
      const bucket = CL.ddiBucket(p.severity);
      const kind = bucket === "critical" ? "crit" : "warn";
      html += '<div class="wf-card ddi-card ddi-' + bucket + '">';
      html += '<div class="ddi-pair"><strong>' + esc(getTitle(p.a)) + "</strong> ↔ <strong>" + esc(getTitle(p.b)) + "</strong>";
      html += pill(trDdiSev(p.severity), kind) + "</div>";
      p.records.forEach((rec) => {
        html += '<div class="ddi-record"><div class="ddi-trigger">картка «' + esc(getTitle(rec.from)) + "» · запис: " + esc(rec.ia.drug) + " " + evidenceBadge(rec.from, "interactions") + "</div>";
        if (rec.ia.description) html += '<div class="ddi-desc">' + esc(rec.ia.description) + "</div>";
        html += "</div>";
      });
      html += "</div>";
    });
    html += '<a class="wf-btn ghost" href="#tools/ddi">повна перевірка взаємодій →</a>';
    html += "</div>";
    return html;
  }

  function bindCrossTaper() {
    const fromSel = document.getElementById("ct-from");
    const toSel = document.getElementById("ct-to");
    const results = document.getElementById("ct-results");
    if (!fromSel || !toSel) return;

    function fillTargets() {
      const targets = ctTargets(fromSel.value);
      let opts = '<option value="">— оберіть —</option>';
      if (targets.listed.length) {
        opts += '<optgroup label="Описані в картці">';
        targets.listed.forEach((d) => (opts += '<option value="' + attr(d.id) + '">' + esc(getTitle(d)) + "</option>"));
        opts += "</optgroup>";
      }
      opts += '<optgroup label="Інші препарати бази (схеми переходу немає)">';
      targets.rest.forEach((d) => (opts += '<option value="' + attr(d.id) + '">' + esc(getTitle(d)) + "</option>"));
      opts += "</optgroup>";
      toSel.innerHTML = opts;
    }

    fromSel.addEventListener("change", () => {
      ctState.from = fromSel.value;
      ctState.to = "";
      fillTargets();
      results.innerHTML = "";
    });
    toSel.addEventListener("change", () => {
      ctState.to = toSel.value;
      results.innerHTML = fromSel.value && toSel.value ? renderCrossTaperResult(fromSel.value, toSel.value) : "";
    });
    if (fromSel.value) fillTargets();
  }

  function viewToolDetail(toolId) {
    if (toolId === "ddi") return viewDDI();
    if (toolId === "calculator") return viewCalculator();
    if (toolId === "monitoring") return viewMonitoring();
    if (toolId === "populations") return viewPopulations();
    if (toolId === "cross-taper") return viewCrossTaper();
    return (
      breadcrumb([{ t: "Головна", h: "#" }, { t: "Інструменти", h: "#tools" }, { t: "Не знайдено" }]) +
      '<div class="placeholder-stripe">Інструмент «' + esc(toolId) + '» не знайдено.</div>' +
      '<p style="margin-top:12px"><a class="wf-btn ghost" href="#tools">← до списку інструментів</a></p>'
    );
  }

  function bindToolDetail(toolId) {
    if (toolId === "ddi") bindDDI();
    if (toolId === "calculator") bindCalculator();
    if (toolId === "monitoring") bindMonitoring();
    if (toolId === "populations") bindPopulations();
    if (toolId === "cross-taper") bindCrossTaper();
  }

  /* ══════════════════════════════════════════════════════
     ROUTER
     ══════════════════════════════════════════════════════ */

  function currentSearchQuery() {
    const hash = location.hash.slice(1);
    if (hash.indexOf("search/") !== 0) return null;
    try { return decodeURIComponent(hash.slice(7)); } catch { return hash.slice(7); }
  }

  function route() {
    const hash = location.hash.slice(1) || "";
    const app = $("#app");
    const searchInput = $("#search");
    if (searchInput && hash.indexOf("search/") !== 0) searchInput.setAttribute("aria-expanded", "false");

    if (hash.indexOf("search/") === 0) {
      const q = currentSearchQuery();
      const input = $("#search");
      if (input && input.value !== q) input.value = q;
      app.innerHTML = viewSearch(q);
      bindSearchResults();
      updateTab("search");
    } else if (!hash) {
      app.innerHTML = viewDashboard();
      updateTab("");
    } else if (hash === "theory") {
      app.innerHTML = viewTheory();
      updateTab("theory");
    } else if (hash === "reference") {
      app.innerHTML = viewReference();
      bindRefSearch();
      updateTab("reference");
    } else if (hash === "navigator") {
      navState.flowchartId = null;
      navState.currentStepId = null;
      navState.history = [];
      app.innerHTML = viewNavigator();
      bindNavigator();
      updateTab("");
    } else if (hash === "comparison") {
      app.innerHTML = viewComparison();
      bindComparison();
      updateTab("");
    } else if (hash === "tools") {
      app.innerHTML = viewTools();
      updateTab("tools");
    } else if (hash.indexOf("tools/") === 0) {
      const toolId = hash.slice(6);
      app.innerHTML = viewToolDetail(toolId);
      bindToolDetail(toolId);
      updateTab("tools");
    } else if (hash.indexOf("part-") === 0 && findPart(hash)) {
      app.innerHTML = viewPart(hash);
      bindTypeFilter();
      updateTab("theory");
    } else {
      app.innerHTML = viewEntry(hash);
      updateTab("");
    }

    window.scrollTo(0, 0);
  }

  function updateTab(active) {
    $$(".tab-item").forEach((t) => {
      const on = t.dataset.tab === active;
      t.classList.toggle("active", on);
      if (on) t.setAttribute("aria-current", "page");
      else t.removeAttribute("aria-current");
    });
  }

  /* ── Прив'язки ───────────────────────────────────────── */

  function bindTypeFilter() {
    const chips = $$("#type-filter .filter-chip");
    chips.forEach((chip) => chip.addEventListener("click", () => {
      chips.forEach((c) => { c.classList.remove("active"); c.setAttribute("aria-pressed", "false"); });
      chip.classList.add("active");
      chip.setAttribute("aria-pressed", "true");
      const filter = chip.dataset.filter;
      $$("#entries-list .entry-list-item").forEach((item) => {
        item.hidden = !(filter === "all" || item.dataset.type === filter);
      });
    }));
  }

  function bindRefSearch() {
    const input = document.getElementById("ref-search");
    const counter = document.getElementById("ref-count");
    if (!input) return;
    input.addEventListener("input", () => {
      const q = SE.normalize(input.value);
      let visible = 0;
      $$("#ref-accordion .entry-list-item").forEach((item) => {
        const hay = SE.normalize(item.dataset.search || "");
        const show = !q || q.split(" ").every((tok) => hay.indexOf(tok) >= 0);
        item.hidden = !show;
        if (show) visible += 1;
      });
      $$("#ref-accordion .part-acc").forEach((acc) => {
        const hasVisible = Array.prototype.some.call(acc.querySelectorAll(".entry-list-item"), (el) => !el.hidden);
        acc.hidden = q ? !hasVisible : false;
        if (q && hasVisible) acc.open = true;
      });
      if (counter) counter.textContent = q ? visible + " " + plural(visible, "збіг", "збіги", "збігів") : "";
    });
  }

  function bindSearchResults() {
    const items = $$(".search-result");
    if (!items.length) return;
    const input = $("#search");
    if (input) input.setAttribute("aria-expanded", "true");
    items.forEach((item, i) => {
      item.addEventListener("keydown", (e) => {
        if (e.key === "ArrowDown") {
          e.preventDefault();
          focusResult(items, i + 1);
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          if (i === 0 && input) input.focus();
          else focusResult(items, i - 1);
        } else if (e.key === "Escape" && input) {
          input.focus();
        }
      });
    });
  }

  function focusResult(items, index) {
    if (index < 0 || index >= items.length) return;
    items.forEach((it) => it.setAttribute("tabindex", "-1"));
    items[index].setAttribute("tabindex", "0");
    items[index].focus();
  }

  let searchTimeout;
  function initSearch() {
    const input = $("#search");
    if (!input) return;

    function apply(q) {
      const target = q ? "#search/" + encodeURIComponent(q) : "#";
      if (location.hash === target) return;
      /* replaceState, щоб набір тексту не засмічував історію; route() викликаємо вручну */
      history.replaceState(null, "", target);
      route();
    }

    input.addEventListener("input", () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        const q = input.value.trim();
        if (q.length >= 2) apply(q);
        else if (q.length === 0) apply("");
      }, 180);
    });

    input.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        input.value = "";
        input.setAttribute("aria-expanded", "false");
        apply("");
      } else if (e.key === "ArrowDown") {
        const first = $(".search-result");
        if (first) { e.preventDefault(); first.focus(); }
      } else if (e.key === "Enter") {
        e.preventDefault();
        const first = $(".search-result");
        if (first) first.click();
      }
    });

    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === "k" || e.key === "K")) {
        e.preventDefault();
        input.focus();
        input.select();
      }
    });
  }

  function initTabBar() {
    $$(".tab-item").forEach((tab) => {
      tab.addEventListener("click", () => {
        const target = tab.dataset.tab;
        if (target === "search") {
          const input = $("#search");
          input.focus();
          input.select();
        } else {
          location.hash = target;
        }
      });
    });
  }

  function initLogo() {
    const logo = $("#logo");
    if (!logo) return;
    logo.addEventListener("click", () => {
      $("#search").value = "";
      if (location.hash === "" || location.hash === "#") route();
      else location.hash = "";
    });
  }

  function init() {
    updateStats();
    initSearch();
    initTabBar();
    initLogo();
    const q = currentSearchQuery();
    if (q) $("#search").value = q;
    route();
    window.addEventListener("hashchange", route);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
