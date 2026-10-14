(function () {
  "use strict";

  const DATA = window.CONTOUR_ATLAS_DATA;
  const list = document.getElementById("contour-list");
  const view = document.getElementById("contour-view");
  const empty = document.getElementById("empty");
  const search = document.getElementById("search");
  const state = { activeId: null, query: "", mode: "contours" };

  const STATUS_LABELS = {
    draft: "Черновик",
    source_checked: "Сверено с источником",
    clinical_reviewed: "Клинический review",
  };

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function sourceById(id) {
    return DATA.sources.find((source) => source.id === id);
  }

  function searchableText(contour) {
    return [
      contour.title,
      contour.summary,
      ...(contour.tags || []),
      ...contour.layers.flatMap((layer) => [
        layer.label,
        layer.note,
        ...layer.claims.map((claim) => claim.text),
      ]),
    ].join(" ").toLocaleLowerCase("ru");
  }

  function filteredContours() {
    const needle = state.query.trim().toLocaleLowerCase("ru");
    if (!needle) return DATA.contours;
    return DATA.contours.filter((contour) => searchableText(contour).includes(needle));
  }

  function selectContour(id, updateHash) {
    state.activeId = id;
    if (updateHash) history.replaceState(null, "", `#${id}`);
    render();
  }

  function renderList(contours) {
    list.replaceChildren();
    contours.forEach((contour) => {
      const button = element("button", `contour-button${contour.id === state.activeId ? " active" : ""}`);
      button.type = "button";
      button.setAttribute("aria-pressed", contour.id === state.activeId ? "true" : "false");
      button.appendChild(element("span", "contour-number", contour.number));
      const copy = element("span");
      copy.appendChild(element("strong", "", contour.title));
      copy.appendChild(element("small", "", `${contour.layers.length} слоёв`));
      button.appendChild(copy);
      button.addEventListener("click", () => selectContour(contour.id, true));
      list.appendChild(button);
    });
  }

  function renderClaim(claim) {
    const card = element("div", "claim");
    card.appendChild(element("p", "", claim.text));
    const meta = element("div", "claim-meta");
    meta.appendChild(element("span", `status ${claim.status}`, STATUS_LABELS[claim.status]));
    claim.source_ids.forEach((id) => {
      const source = sourceById(id);
      if (!source) return;
      const link = element("a", "source-link", source.title);
      link.href = source.href;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.title = source.note || source.title;
      meta.appendChild(link);
    });
    if (claim.status === "source_checked" || claim.status === "clinical_reviewed") {
      const audit = element("details", "source-audit");
      audit.appendChild(element("summary", "", "Аудит сверки"));
      const auditList = element("ul");
      claim.source_checks.forEach((check) => {
        const source = sourceById(check.source_id);
        auditList.appendChild(element(
          "li",
          "",
          `${source?.title || check.source_id}: ${check.locator} · ${check.checked_at} · ${check.checked_by} · ${check.method}`,
        ));
      });
      audit.appendChild(auditList);
      meta.appendChild(audit);
    }
    card.appendChild(meta);
    return card;
  }

  function renderContour(contour) {
    view.replaceChildren();
    const head = element("header", "contour-head");
    const top = element("div", "contour-head-top");
    top.appendChild(element("span", "contour-number", contour.number));
    top.appendChild(element("span", "eyebrow", "Клиническая карта · 5 слоёв"));
    head.appendChild(top);
    head.appendChild(element("h2", "", contour.title));
    head.appendChild(element("p", "contour-summary", contour.summary));
    const tags = element("div", "tags");
    contour.tags.forEach((tag) => tags.appendChild(element("span", "", tag)));
    head.appendChild(tags);
    view.appendChild(head);

    const layers = element("div", "layers");
    contour.layers.forEach((layer, index) => {
      const section = element("section", "layer");
      const heading = element("header", "layer-heading");
      heading.appendChild(element("span", "layer-index", `Слой ${String(index + 1).padStart(2, "0")}`));
      heading.appendChild(element("h3", "", layer.label));
      heading.appendChild(element("p", "", layer.note));
      section.appendChild(heading);
      const claims = element("div", "claims");
      layer.claims.forEach((claim) => claims.appendChild(renderClaim(claim)));
      section.appendChild(claims);
      layers.appendChild(section);
    });
    view.appendChild(layers);
  }

  function renderMatrix(contours) {
    view.replaceChildren();
    const head = element("header", "matrix-head");
    head.appendChild(element("span", "eyebrow", "Одна строка · пять уровней проверки"));
    head.appendChild(element("h2", "", "Сводная матрица контуров"));
    head.appendChild(element("p", "", "Матрица помогает видеть переходы между уровнями, но не означает, что феномен, измерение и нейробиологическая модель имеют взаимно однозначное соответствие."));
    view.appendChild(head);

    const wrap = element("div", "matrix-wrap");
    const table = element("table", "matrix-table");
    const thead = element("thead");
    const trh = element("tr");
    ["Контур", ...DATA.layer_keys.map((key) => DATA.contours[0].layers.find((layer) => layer.key === key).label)]
      .forEach((label) => trh.appendChild(element("th", "", label)));
    thead.appendChild(trh);
    table.appendChild(thead);
    const tbody = element("tbody");
    contours.forEach((contour) => {
      const row = element("tr");
      const title = element("td");
      title.appendChild(element("span", "contour-number", contour.number));
      title.appendChild(element("span", "matrix-title", contour.title));
      row.appendChild(title);
      contour.layers.forEach((layer) => row.appendChild(element("td", "", layer.claims[0].text)));
      tbody.appendChild(row);
    });
    table.appendChild(tbody);
    wrap.appendChild(table);
    view.appendChild(wrap);
  }

  function renderSources() {
    view.replaceChildren();
    const head = element("header", "sources-head");
    head.appendChild(element("span", "eyebrow", "Реестр происхождения"));
    head.appendChild(element("h2", "", "Источники и границы"));
    head.appendChild(element("p", "", "Локальные атласы используются как связанные слои знания. Внешние рамки и руководства не смешиваются: исследовательская классификация, нейробиологическая модель и клиническая рекомендация сохраняют разные роли."));
    view.appendChild(head);
    const grid = element("div", "source-grid");
    DATA.sources.forEach((source) => {
      const card = element("article", "source-card");
      card.appendChild(element("span", "source-kind", source.kind.replaceAll("-", " ")));
      card.appendChild(element("h3", "", source.title));
      card.appendChild(element("p", "", source.note || source.publisher || ""));
      const link = element("a", "", "Открыть источник ↗");
      link.href = source.href;
      link.target = "_blank";
      link.rel = "noreferrer";
      card.appendChild(link);
      grid.appendChild(card);
    });
    view.appendChild(grid);
  }

  function render() {
    const contours = filteredContours();
    if (!contours.some((contour) => contour.id === state.activeId)) {
      state.activeId = contours[0]?.id || null;
      if (state.activeId) history.replaceState(null, "", `#${state.activeId}`);
    }
    renderList(contours);
    empty.hidden = contours.length !== 0;
    view.hidden = contours.length === 0;
    document.querySelectorAll("[data-mode]").forEach((button) => {
      button.classList.toggle("active", button.dataset.mode === state.mode);
    });
    if (state.mode === "matrix") renderMatrix(contours);
    else if (state.mode === "sources") renderSources();
    else if (state.activeId) renderContour(contours.find((contour) => contour.id === state.activeId));
  }

  function init() {
    if (!DATA || !Array.isArray(DATA.contours)) throw new Error("Contour atlas data is unavailable");
    const hashId = decodeURIComponent(location.hash.slice(1));
    state.activeId = DATA.contours.some((contour) => contour.id === hashId)
      ? hashId
      : DATA.contours[0]?.id || null;
    document.getElementById("build-state").innerHTML =
      `<strong>${DATA.build.contours} контуров · ${DATA.layer_keys.length} слоёв</strong><br>` +
      `${DATA.build.sources} источников · ${DATA.build.source_checked_claims} сверок с аудитом · ` +
      `${DATA.build.clinical_reviewed_claims} клинических review`;
    search.addEventListener("input", () => {
      state.query = search.value;
      render();
    });
    document.querySelectorAll("[data-mode]").forEach((button) => {
      button.addEventListener("click", () => {
        state.mode = button.dataset.mode;
        render();
      });
    });
    window.addEventListener("hashchange", () => {
      const id = decodeURIComponent(location.hash.slice(1));
      if (DATA.contours.some((contour) => contour.id === id)) selectContour(id, false);
    });
    render();
  }

  init();
})();
