'use strict';

/* Depth Explorer — порт логики из прототипа Depth Explorer.dc.html.
   Данные берутся из book.js (window.BOOK_DATA), чтобы страница работала
   и по file:// без локального сервера. */

// Настройки прототипа (панель data-props в Claude Design)
const CONFIG = {
  accent: '#A63C1B',   // варианты из прототипа: #A63C1B, #1F5E52, #3B3A87, #7A5C12
  readingWidth: 760,   // 600–1000, шаг 20
  showRefs: true
};

const state = { book: null, err: '', lv: 0, ch: 0, sec: 0, q: '', results: [] };

// Кэши: готовые списки секций по главам и их текст в нижнем регистре для поиска
let DISPLAY = [];
let LOWER = [];

const els = {
  ladder: document.getElementById('ladder'),
  depthLabel: document.getElementById('depthLabel'),
  search: document.getElementById('search'),
  view: document.getElementById('view')
};

// Для сохранения позиций прокрутки между перерисовками
let last = { mode: null, lv: -1, ch: -1, sec: -1 };

function el(tag, className, text) {
  const n = document.createElement(tag);
  if (className) n.className = className;
  if (text !== undefined) n.textContent = text;
  return n;
}

function displaySections(c) {
  if (!c) return [];
  const out = [{ num: '', title: 'Abstract', paras: [c.abstract], kind: 'abs' }];
  for (const s of c.sections) {
    if (s.title === 'References') { if (CONFIG.showRefs) out.push({ ...s, kind: 'refs' }); }
    else out.push({ ...s, kind: 'body' });
  }
  return out;
}

function pick(lv, ch, sec) {
  state.lv = lv; state.ch = ch; state.sec = sec;
  state.q = ''; state.results = [];
  els.search.value = '';
  render();
}

function goLevel(i) {
  const f = state.book.chapters.findIndex(c => c.level === i);
  pick(i, f < 0 ? state.ch : f, 0);
}

function runSearch(q) {
  state.q = q;
  const b = state.book;
  if (!b || q.trim().length < 3) {
    state.results = [];
    render({ queryChanged: true });
    return;
  }
  const needle = q.trim().toLowerCase();
  const out = [];
  outer:
  for (let ci = 0; ci < b.chapters.length; ci++) {
    const c = b.chapters[ci];
    const secs = DISPLAY[ci];
    for (let si = 0; si < secs.length; si++) {
      const s = secs[si];
      const low = LOWER[ci][si];
      for (let pi = 0; pi < s.paras.length; pi++) {
        const p = s.paras[pi];
        const i = low[pi].indexOf(needle);
        if (i < 0) continue;
        const from = Math.max(0, i - 110), to = Math.min(p.length, i + needle.length + 150);
        out.push({
          ci, si,
          path: 'Level ' + (c.level + 1) + ' · ' + b.levels[c.level].name + '  ›  Ch. ' + c.n + '  ›  ' + (s.num ? s.num + ' ' : '') + s.title,
          pre: (from > 0 ? '…' : '') + p.slice(from, i),
          hit: p.slice(i, i + needle.length),
          post: p.slice(i + needle.length, to) + (to < p.length ? '…' : '')
        });
        if (out.length >= 120) break outer;
      }
    }
  }
  state.results = out;
  render({ queryChanged: true });
}

/* ── Построение видов ──────────────────────────────────── */

function buildLoading() {
  return el('div', 'loading', state.err || 'Opening the volume…');
}

function buildSearch() {
  const view = el('div', 'search-view col');
  const inner = el('div', 'search-inner');
  view.appendChild(inner);

  const n = state.results.length;
  const q = state.q.trim();
  inner.appendChild(el('div', 'result-count', n
    ? n + (n >= 120 ? '+ passages' : ' passages') + ' containing “' + q + '”'
    : 'No passage contains “' + q + '”'));

  const b = state.book;
  for (const r of state.results) {
    const btn = el('button', 'result');
    btn.type = 'button';
    btn.appendChild(el('span', 'result-path', r.path));
    const snippet = el('span', 'result-snippet');
    snippet.appendChild(el('span', '', r.pre));
    snippet.appendChild(el('span', 'hit', r.hit));
    snippet.appendChild(el('span', '', r.post));
    btn.appendChild(snippet);
    btn.addEventListener('click', () => pick(b.chapters[r.ci].level, r.ci, r.si));
    inner.appendChild(btn);
  }
  return view;
}

function buildBrowse() {
  const b = state.book;
  const { lv, ch, sec } = state;
  const chap = b.chapters[ch];
  const secs = DISPLAY[ch];
  const cur = secs[Math.min(sec, secs.length - 1)] || secs[0];

  const grid = el('div', 'browse');

  // Колонка 1 — уровни анализа
  const nav1 = el('nav', 'nav-col col');
  nav1.appendChild(el('div', 'col-head', '1 · Level of analysis'));
  b.levels.forEach((L, i) => {
    const n = b.chapters.filter(c => c.level === i).length;
    const btn = el('button', 'level' + (i === lv ? ' sel' : ''));
    btn.type = 'button';
    const row = el('span', 'level-row');
    row.appendChild(el('span', 'level-idx', String(i + 1).padStart(2, '0')));
    row.appendChild(el('span', 'level-name', L.name));
    row.appendChild(el('span', 'level-count', n + (n === 1 ? ' ch' : ' chs')));
    btn.appendChild(row);
    btn.appendChild(el('span', 'level-note', L.note));
    btn.addEventListener('click', () => goLevel(i));
    nav1.appendChild(btn);
  });

  // Колонка 2 — главы текущего уровня
  const nav2 = el('nav', 'nav-col col');
  nav2.appendChild(el('div', 'col-head', '2 · Chapter'));
  b.chapters.forEach((c, i) => {
    if (c.level !== lv) return;
    const btn = el('button', 'chapter' + (i === ch ? ' sel' : ''));
    btn.type = 'button';
    btn.appendChild(el('span', 'chapter-title', c.title));
    btn.appendChild(el('span', 'chapter-authors', c.authors));
    const bodySecs = c.sections.filter(s => s.title !== 'References').length;
    btn.appendChild(el('span', 'chapter-stat',
      'p. ' + c.page + '  ·  ' + bodySecs + ' sections  ·  ' + c.words.toLocaleString('en-US') + ' words'));
    btn.addEventListener('click', () => pick(lv, i, 0));
    nav2.appendChild(btn);
  });

  // Колонка 3 — секции текущей главы
  const nav3 = el('nav', 'nav-col col');
  nav3.appendChild(el('div', 'col-head', '3 · Section'));
  secs.forEach((s, i) => {
    const btn = el('button', 'section' + (i === sec ? ' sel' : ''));
    btn.type = 'button';
    btn.appendChild(el('span', 'section-num', s.kind === 'refs' ? '—' : (s.num || '·')));
    const title = el('span', 'section-title', s.title);
    const depth = s.num ? s.num.split('.').length : 1;
    if (depth > 1) title.style.paddingLeft = ((depth - 1) * 11) + 'px';
    btn.appendChild(title);
    btn.addEventListener('click', () => {
      state.sec = i; state.q = ''; state.results = [];
      els.search.value = '';
      render();
    });
    nav3.appendChild(btn);
  });

  // Колонка 4 — чтение
  const main = el('main', 'reading col');
  const article = el('article', 'article');
  const head = el('div', 'article-head');
  head.appendChild(el('div', 'kicker',
    chap.sub ? 'Chapter ' + chap.n + ' · ' + chap.sub : 'Chapter ' + chap.n + ' · p. ' + chap.page));
  head.appendChild(el('h1', 'read-title',
    cur.kind === 'abs' ? chap.title : (cur.num ? cur.num + '  ' + cur.title : cur.title)));
  head.appendChild(el('div', 'read-meta',
    cur.kind === 'abs'
      ? chap.authors + (chap.keywords ? '  ·  ' + chap.keywords : '')
      : chap.title + '  ·  ' + chap.authors));
  article.appendChild(head);

  if (cur.kind === 'refs') {
    for (const p of cur.paras) article.appendChild(el('p', 'ref', p));
  } else if (cur.paras.length === 0) {
    article.appendChild(el('p', 'empty-note', 'A parent heading — its text lives in the subsections below it.'));
  } else {
    for (const p of cur.paras) article.appendChild(el('p', 'para', p));
  }
  main.appendChild(article);

  grid.appendChild(nav1);
  grid.appendChild(nav2);
  grid.appendChild(nav3);
  grid.appendChild(main);
  return grid;
}

/* ── Рендер ────────────────────────────────────────────── */

function renderHeader() {
  const b = state.book;
  els.ladder.textContent = '';
  if (!b) { els.depthLabel.textContent = ''; return; }

  b.levels.forEach((L, i) => {
    const btn = el('button', 'ladder-step' + (i === state.lv ? ' sel' : ''));
    btn.type = 'button';
    btn.title = L.note;
    btn.appendChild(el('span', 'ladder-bar'));
    btn.appendChild(el('span', 'ladder-name', L.name));
    btn.addEventListener('click', () => goLevel(i));
    els.ladder.appendChild(btn);
  });

  const secs = DISPLAY[state.ch];
  els.depthLabel.textContent =
    'Level ' + (state.lv + 1) + '/7 · ' + b.levels[state.lv].name +
    '   Ch. ' + b.chapters[state.ch].n + '/14   §' + (state.sec + 1) + '/' + secs.length;
}

function render(opts = {}) {
  const b = state.book;
  const isSearch = b && (state.results.length > 0 || state.q.trim().length >= 3);
  const mode = !b ? 'loading' : (isSearch ? 'search' : 'browse');

  renderHeader();

  // Снять позиции прокрутки до перерисовки
  const scrolls = {};
  if (last.mode === 'browse' && mode === 'browse') {
    const cols = els.view.querySelectorAll('.browse > *');
    cols.forEach((c, i) => { scrolls[i] = c.scrollTop; });
  } else if (last.mode === 'search' && mode === 'search' && !opts.queryChanged) {
    const sv = els.view.querySelector('.search-view');
    if (sv) scrolls.search = sv.scrollTop;
  }

  els.view.textContent = '';
  els.view.appendChild(mode === 'loading' ? buildLoading() : mode === 'search' ? buildSearch() : buildBrowse());

  if (mode === 'browse') {
    const cols = els.view.querySelectorAll('.browse > *');
    if (last.mode === 'browse') {
      // Навигация: колонка со сменившимся списком уходит наверх, остальные сохраняют позицию
      cols[0].scrollTop = scrolls[0] || 0;
      cols[1].scrollTop = state.lv === last.lv ? (scrolls[1] || 0) : 0;
      cols[2].scrollTop = (state.lv === last.lv && state.ch === last.ch) ? (scrolls[2] || 0) : 0;
      const same = state.lv === last.lv && state.ch === last.ch && state.sec === last.sec;
      cols[3].scrollTop = same ? (scrolls[3] || 0) : 0;
    } else {
      // Возврат из поиска (или первый показ): выбранные пункты — в зоне видимости
      for (let i = 0; i < 3; i++) {
        const sel = cols[i].querySelector('.sel');
        if (sel) sel.scrollIntoView({ block: 'nearest' });
      }
    }
  } else if (mode === 'search' && scrolls.search !== undefined) {
    const sv = els.view.querySelector('.search-view');
    if (sv) sv.scrollTop = scrolls.search;
  }

  last = { mode, lv: state.lv, ch: state.ch, sec: state.sec };
}

/* ── Запуск ────────────────────────────────────────────── */

function init() {
  document.documentElement.style.setProperty('--accent', CONFIG.accent);
  document.documentElement.style.setProperty('--read-w', CONFIG.readingWidth + 'px');

  els.search.addEventListener('input', e => runSearch(e.target.value));
  els.search.addEventListener('keydown', e => {
    // как в прототипе: до загрузки книги Escape ничего не делает
    if (e.key === 'Escape' && state.book) { els.search.value = ''; runSearch(''); }
  });

  const data = window.BOOK_DATA;
  if (!data) {
    state.err = 'Could not load book.js — data file is missing';
    render();
    return;
  }
  state.book = data;
  state.ch = Math.max(0, data.chapters.findIndex(c => c.level === 0));
  DISPLAY = data.chapters.map(displaySections);
  LOWER = DISPLAY.map(secs => secs.map(s => s.paras.map(p => p.toLowerCase())));

  const applyHash = () => {
    const h = decodeURIComponent((location.hash || '').replace(/^#/, ''));
    const m = h.match(/^ch(\d+)(?::s(\d+))?$/);
    if (!m) return false;
    const chNum = Number(m[1]);
    const secIdx = m[2] ? Number(m[2]) : 0;
    const ci = data.chapters.findIndex(c => c.n === chNum);
    if (ci >= 0) {
      const ch = data.chapters[ci];
      pick(ch.level, ci, Math.min(secIdx, Math.max(0, DISPLAY[ci].length - 1)));
      return true;
    }
    return false;
  };
  window.addEventListener('hashchange', applyHash);
  if (!applyHash()) render();
}

// Отладочный доступ из консоли
window.__dx = { state, render, runSearch, pick, CONFIG };

init();
