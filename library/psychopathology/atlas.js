'use strict';

/* Атлас «Симптоматология и синдромология».
   Содержание разобрано в atlas-data.js (window.ATLAS_DATA) как блоки:
   таблицы, схемы-стрелки, слои, хронологии, деревья, карточки.
   У каждого блока в поле src стоит руководство, из которого он собран. */

const NS = 'http://www.w3.org/2000/svg';

const TONE = {
  plain: { fill: '#FFFDF8', stroke: '#CFC7B2', ink: '#2B271D', dash: null },
  in:    { fill: '#F1ECE0', stroke: '#BDB39A', ink: '#2B271D', dash: null },
  core:  { fill: '#F6DCCF', stroke: '#A63C1B', ink: '#14120E', dash: null },
  out:   { fill: '#E3EEEA', stroke: '#1F5E52', ink: '#123F36', dash: null },
  block: { fill: '#FBF6E9', stroke: '#7A5C12', ink: '#3E2F08', dash: '4 3' }
};

const state = { view: 'overview', ch: 0, sum: null, q: '', results: [], hits: 0 };
let DATA = null, INDEX = [], TERMS = [], hashLock = false;

/* ── Мелкие помощники ──────────────────────────────────── */

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text !== undefined) n.textContent = text;
  return n;
}
function svg(tag, attrs) {
  const n = document.createElementNS(NS, tag);
  if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
  return n;
}
function plain(t) {
  return String(t == null ? '' : t)
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/[\^_]\{([^}]*)\}/g, '$1');
}
/* разбор нашей разметки: **жирный**, ^{верхний}, _{нижний} */
function runs(text) {
  const s = String(text == null ? '' : text);
  const out = [];
  const re = /\*\*([^*]+)\*\*|\^\{([^}]*)\}|_\{([^}]*)\}/g;
  let last = 0, m;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ t: s.slice(last, m.index), b: false, sh: 0 });
    if (m[1] !== undefined) out.push({ t: m[1], b: true, sh: 0 });
    else if (m[2] !== undefined) out.push({ t: m[2], b: false, sh: 1 });
    else out.push({ t: m[3], b: false, sh: -1 });
    last = re.lastIndex;
  }
  if (last < s.length) out.push({ t: s.slice(last), b: false, sh: 0 });
  return out;
}
/* разметка → DOM */
function mark(text) {
  const frag = document.createDocumentFragment();
  for (const r of runs(text)) {
    let node = document.createTextNode(r.t);
    if (r.sh === 1) { const w = el('sup'); w.appendChild(node); node = w; }
    else if (r.sh === -1) { const w = el('sub'); w.appendChild(node); node = w; }
    else if (r.b) { const w = el('b'); w.appendChild(node); node = w; }
    frag.appendChild(node);
  }
  return frag;
}
/* 1 блок, 2 блока, 5 блоков */
function plural(n, forms) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return n + ' ' + forms[2];
  if (b > 1 && b < 5) return n + ' ' + forms[1];
  if (b === 1) return n + ' ' + forms[0];
  return n + ' ' + forms[2];
}
const BLOCKS = ['блок', 'блока', 'блоков'];

function put(parent, cls, text) {
  const n = el(parent === null ? 'div' : parent, cls);
  n.appendChild(mark(text));
  return n;
}

/* измерение текста тем же шрифтом, что и на странице */
const _c = document.createElement('canvas').getContext('2d');
const FONT = '"IBM Plex Sans", "Segoe UI", sans-serif';
function textW(str, fs, bold) {
  _c.font = (bold ? '600 ' : '') + fs + 'px ' + FONT;
  return _c.measureText(str).width;
}
function runsW(list, fs) {
  let w = 0;
  for (const r of list) w += textW(r.t, r.sh ? fs * 0.74 : fs, r.b);
  return w;
}
function words(rs) {
  const out = [];
  let cur = [];
  for (const r of rs) {
    for (const p of r.t.split(/(\s+)/)) {
      if (p === '') continue;
      if (/^\s+$/.test(p)) { if (cur.length) { out.push(cur); cur = []; } }
      else cur.push({ t: p, b: r.b, sh: r.sh });
    }
  }
  if (cur.length) out.push(cur);
  return out;
}
function wrap(text, maxW, fs) {
  const ws = words(runs(text));
  const lines = [];
  let line = [], lw = 0;
  for (const w of ws) {
    const ww = runsW(w, fs);
    const sp = line.length ? textW(' ', fs) : 0;
    if (line.length && lw + sp + ww > maxW) { lines.push(line); line = w.slice(); lw = ww; }
    else { if (line.length) line.push({ t: ' ', b: false, sh: 0 }); line = line.concat(w); lw += sp + ww; }
  }
  if (line.length) lines.push(line);
  return lines.length ? lines : [[{ t: '', b: false, sh: 0 }]];
}
function lineW(line, fs) { return runsW(line, fs); }

/* строка текста в SVG с поддержкой индексов */
function svgLine(line, x, y, fs, anchor, color, weight) {
  const t = svg('text', {
    x: x, y: y, 'font-family': FONT, 'font-size': fs,
    fill: color, 'text-anchor': anchor || 'middle'
  });
  if (weight) t.setAttribute('font-weight', weight);
  let shift = 0;
  for (const r of line) {
    const ts = svg('tspan');
    ts.textContent = r.t;
    const want = r.sh === 1 ? -fs * 0.34 : r.sh === -1 ? fs * 0.22 : 0;
    ts.setAttribute('dy', (want - shift).toFixed(2));
    shift = want;
    if (r.sh) ts.setAttribute('font-size', (fs * 0.74).toFixed(1));
    if (r.b) ts.setAttribute('font-weight', '600');
    t.appendChild(ts);
  }
  return t;
}

/* ── Блок: таблица ─────────────────────────────────────── */

function bTable(b) {
  const wrapEl = el('div', 't-wrap');
  const t = el('table', 't');
  const cols = b.columns || [];
  const head = el('thead');
  const hr = el('tr');
  for (const c of cols) {
    const th = el('th');
    th.appendChild(mark(c.label || ''));
    if (c.align === 'c') th.style.textAlign = 'center';
    if (c.align === 'r') th.style.textAlign = 'right';
    if (c.w) th.style.width = Math.round((c.w / cols.reduce((a, x) => a + (x.w || 1), 0)) * 100) + '%';
    hr.appendChild(th);
  }
  head.appendChild(hr);
  t.appendChild(head);
  const body = el('tbody');
  for (const row of (b.rows || [])) {
    const tr = el('tr');
    for (let i = 0; i < cols.length; i++) {
      const td = el('td');
      td.appendChild(mark(row[i] === undefined || row[i] === null ? '—' : String(row[i])));
      if (cols[i].align === 'c') td.style.textAlign = 'center';
      if (cols[i].align === 'r') td.style.textAlign = 'right';
      tr.appendChild(td);
    }
    body.appendChild(tr);
  }
  t.appendChild(body);
  wrapEl.appendChild(t);
  const out = el('div');
  out.appendChild(wrapEl);
  if (b.footnote) out.appendChild(put('div', 't-foot', b.footnote));
  return out;
}

/* ── Блок: схема-стрелки ───────────────────────────────── */

function bFlow(b) {
  const horiz = b.orientation === 'h';
  const FS = 12.5, FSS = 10.5;
  const raw = (b.nodes || []).filter(n => n && n.id);
  if (!raw.length) return el('div');

  const idx = new Map();
  raw.forEach((n, i) => idx.set(n.id, i));
  const E = (b.edges || []).filter(e => e && idx.has(e.from) && idx.has(e.to) && e.from !== e.to);

  // размеры узлов
  const maxInner = horiz ? 152 : 172;
  const N = raw.map(n => {
    const lines = wrap(n.label || '', maxInner, FS);
    const subs = n.sub ? wrap(n.sub, maxInner, FSS) : [];
    let w = 0;
    for (const l of lines) w = Math.max(w, lineW(l, FS));
    for (const l of subs) w = Math.max(w, lineW(l, FSS));
    return {
      id: n.id, tone: TONE[n.tone] || TONE.plain, lines, subs,
      w: Math.min(maxInner + 24, Math.max(86, Math.ceil(w) + 24)),
      h: lines.length * 17 + (subs.length ? subs.length * 14 + 5 : 0) + 20,
      x: 0, y: 0, layer: 0
    };
  });

  // обратные рёбра ищем обходом в глубину: иначе цикл ломает расчёт слоёв
  const outAdj = N.map(() => []);
  E.forEach((e, ei) => outAdj[idx.get(e.from)].push({ to: idx.get(e.to), ei }));
  const color = new Array(N.length).fill(0);
  const isBack = new Array(E.length).fill(false);
  const stack = [];
  for (let s0 = 0; s0 < N.length; s0++) {
    if (color[s0] !== 0) continue;
    stack.push({ u: s0, k: 0 });
    color[s0] = 1;
    while (stack.length) {
      const top = stack[stack.length - 1];
      if (top.k < outAdj[top.u].length) {
        const { to, ei } = outAdj[top.u][top.k++];
        if (color[to] === 1) isBack[ei] = true;
        else if (color[to] === 0) { color[to] = 1; stack.push({ u: to, k: 0 }); }
      } else { color[top.u] = 2; stack.pop(); }
    }
  }

  // слои по прямым рёбрам: самый длинный путь от истока
  const fwd = E.filter((e, i) => !isBack[i]);
  const layer = new Array(N.length).fill(0);
  for (let it = 0; it < N.length; it++) {
    let moved = false;
    for (const e of fwd) {
      const a = idx.get(e.from), z = idx.get(e.to);
      if (layer[z] < layer[a] + 1) { layer[z] = layer[a] + 1; moved = true; }
    }
    if (!moved) break;
  }
  N.forEach((n, i) => { n.layer = layer[i]; });
  const depth = Math.max(...layer) + 1;
  const rowsAll = [];
  for (let i = 0; i < depth; i++) rowsAll.push([]);
  N.forEach((n, i) => rowsAll[n.layer].push(i));
  const rows = rowsAll.filter(r => r.length);
  rows.forEach((r, li) => r.forEach(i => { N[i].layer = li; }));
  N.forEach((n, i) => { layer[i] = n.layer; });

  // два прохода барицентром — меньше пересечений
  const parents = N.map(() => []);
  for (const e of fwd) {
    const a = idx.get(e.from), z = idx.get(e.to);
    if (layer[z] > layer[a]) parents[z].push(a);
  }
  const posIn = new Array(N.length).fill(0);
  rows.forEach(r => r.forEach((n, k) => { posIn[n] = k; }));
  for (let pass = 0; pass < 2; pass++) {
    for (let li = 1; li < rows.length; li++) {
      const r = rows[li];
      const key = new Map();
      r.forEach((n, k) => {
        const ps = parents[n];
        key.set(n, ps.length ? ps.reduce((a, p) => a + posIn[p], 0) / ps.length : k);
      });
      r.sort((a, z) => (key.get(a) - key.get(z)) || (a - z));
      r.forEach((n, k) => { posIn[n] = k; });
    }
  }

  // расстановка; в горизонтальной схеме подпись стрелки лежит между слоями,
  // поэтому шаг раздвигаем под самую длинную подпись, иначе она налезет на узлы
  const GAP = horiz ? 18 : 26;
  let STEP = horiz ? 62 : 54;
  if (horiz) {
    let lab = 0;
    for (const e of E) {
      if (!e.label) continue;
      const full = lineW(runs(e.label), 10.5);          // подпись в одну строку
      lab = Math.max(lab, Math.min(full, 165));         // длинную разрешаем переносить
    }
    STEP = Math.max(STEP, Math.ceil(lab) + 30);
  }
  let W = 0, H = 0;
  if (!horiz) {
    rows.forEach(r => {
      const w = r.reduce((a, i) => a + N[i].w, 0) + GAP * (r.length - 1);
      W = Math.max(W, w);
    });
    W = Math.max(W, 300);
    let y = 0;
    for (const r of rows) {
      const rw = r.reduce((a, i) => a + N[i].w, 0) + GAP * (r.length - 1);
      const rh = Math.max(...r.map(i => N[i].h));
      let x = (W - rw) / 2;
      for (const i of r) { N[i].x = x; N[i].y = y + (rh - N[i].h) / 2; x += N[i].w + GAP; }
      y += rh + STEP;
    }
    H = y - STEP;
  } else {
    rows.forEach(r => {
      const h = r.reduce((a, i) => a + N[i].h, 0) + GAP * (r.length - 1);
      H = Math.max(H, h);
    });
    let x = 0;
    for (const r of rows) {
      const rh = r.reduce((a, i) => a + N[i].h, 0) + GAP * (r.length - 1);
      const rw = Math.max(...r.map(i => N[i].w));
      let y = (H - rh) / 2;
      for (const i of r) { N[i].x = x + (rw - N[i].w) / 2; N[i].y = y; y += N[i].h + GAP; }
      x += rw + STEP;
    }
    W = x - STEP;
  }

  const PAD = 14;
  let minX = -PAD, minY = -PAD, maxX = W + PAD, maxY = H + PAD;
  const hasSide = E.some((e, i) => isBack[i] || layer[idx.get(e.to)] <= layer[idx.get(e.from)]);
  if (hasSide) { minX -= 26; maxX += 26; }

  const s = svg('svg');
  const gEdges = svg('g'), gNodes = svg('g');
  const placedLabels = [];

  // рёбра
  E.forEach((e, ei) => {
    const a = N[idx.get(e.from)], z = N[idx.get(e.to)];
    const back = isBack[ei] || z.layer < a.layer, same = !back && z.layer === a.layer;
    let p0, p1, p2, p3;
    if (!horiz && !back && !same) {
      p0 = { x: a.x + a.w / 2, y: a.y + a.h };
      p3 = { x: z.x + z.w / 2, y: z.y };
      const d = Math.max(16, (p3.y - p0.y) * 0.36);
      p1 = { x: p0.x, y: p0.y + d }; p2 = { x: p3.x, y: p3.y - d };
    } else if (horiz && !back && !same) {
      p0 = { x: a.x + a.w, y: a.y + a.h / 2 };
      p3 = { x: z.x, y: z.y + z.h / 2 };
      const d = Math.max(16, (p3.x - p0.x) * 0.36);
      p1 = { x: p0.x + d, y: p0.y }; p2 = { x: p3.x - d, y: p3.y };
    } else if (same) {
      const leftToRight = a.x < z.x;
      p0 = { x: leftToRight ? a.x + a.w : a.x, y: a.y + a.h / 2 };
      p3 = { x: leftToRight ? z.x : z.x + z.w, y: z.y + z.h / 2 };
      const d = (leftToRight ? 1 : -1) * Math.max(14, Math.abs(p3.x - p0.x) * 0.3);
      p1 = { x: p0.x + d, y: p0.y - 12 }; p2 = { x: p3.x - d, y: p3.y - 12 };
    } else {
      // обратная связь — дугой сбоку
      const side = Math.max(a.x + a.w, z.x + z.w) + 22;
      p0 = { x: a.x + a.w, y: a.y + a.h / 2 };
      p3 = { x: z.x + z.w, y: z.y + z.h / 2 };
      p1 = { x: side + 14, y: p0.y }; p2 = { x: side + 14, y: p3.y };
      maxX = Math.max(maxX, side + 30);
    }
    const dashed = back || e.style === 'dashed';
    const path = svg('path', {
      d: `M${p0.x.toFixed(1)},${p0.y.toFixed(1)} C${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)} ${p3.x.toFixed(1)},${p3.y.toFixed(1)}`,
      fill: 'none', stroke: e.style === 'block' ? '#7A5C12' : '#A79C80', 'stroke-width': 1.4
    });
    if (dashed) path.setAttribute('stroke-dasharray', '5 4');
    gEdges.appendChild(path);

    // наконечник
    const ang = Math.atan2(p3.y - p2.y, p3.x - p2.x);
    if (e.style === 'block') {
      const bx = Math.cos(ang + Math.PI / 2) * 6, by = Math.sin(ang + Math.PI / 2) * 6;
      gEdges.appendChild(svg('line', {
        x1: (p3.x + bx).toFixed(1), y1: (p3.y + by).toFixed(1),
        x2: (p3.x - bx).toFixed(1), y2: (p3.y - by).toFixed(1),
        stroke: '#7A5C12', 'stroke-width': 2.2
      }));
    } else {
      const L = 7.5, wgt = 3.1;
      const tipX = p3.x, tipY = p3.y;
      const b1x = tipX - Math.cos(ang) * L + Math.cos(ang + Math.PI / 2) * wgt;
      const b1y = tipY - Math.sin(ang) * L + Math.sin(ang + Math.PI / 2) * wgt;
      const b2x = tipX - Math.cos(ang) * L - Math.cos(ang + Math.PI / 2) * wgt;
      const b2y = tipY - Math.sin(ang) * L - Math.sin(ang + Math.PI / 2) * wgt;
      gEdges.appendChild(svg('polygon', {
        points: `${tipX.toFixed(1)},${tipY.toFixed(1)} ${b1x.toFixed(1)},${b1y.toFixed(1)} ${b2x.toFixed(1)},${b2y.toFixed(1)}`,
        fill: '#8B8067'
      }));
    }

    // подпись ребра — в середине кривой, с разведением наложений
    if (e.label) {
      const mx = 0.125 * p0.x + 0.375 * p1.x + 0.375 * p2.x + 0.125 * p3.x;
      let my = 0.125 * p0.y + 0.375 * p1.y + 0.375 * p2.y + 0.125 * p3.y;
      const fs = 10.5, LH = 13;
      const lines = wrap(e.label, horiz ? Math.max(90, STEP - 26) : 150, fs);
      let w = 0;
      for (const l of lines) w = Math.max(w, lineW(l, fs));
      w += 8;
      const h = lines.length * LH + 3;
      const hits = y => placedLabels.some(r =>
        mx - w / 2 < r.x2 && mx + w / 2 > r.x1 && y - h / 2 < r.y2 && y + h / 2 > r.y1);
      for (let k = 1; k <= 6 && hits(my); k++) my += (k % 2 ? 1 : -1) * k * (h + 4);
      placedLabels.push({ x1: mx - w / 2, x2: mx + w / 2, y1: my - h / 2, y2: my + h / 2 });
      gEdges.appendChild(svg('rect', {
        x: (mx - w / 2).toFixed(1), y: (my - h / 2).toFixed(1), width: w.toFixed(1), height: h,
        fill: '#F7F4EE', rx: 2
      }));
      let ly = my - h / 2 + LH - 3;
      for (const l of lines) { gEdges.appendChild(svgLine(l, mx, ly, fs, 'middle', '#6F6752')); ly += LH; }
      minY = Math.min(minY, my - h / 2 - 4);
      maxY = Math.max(maxY, my + h / 2 + 4);
      minX = Math.min(minX, mx - w / 2 - 4);
      maxX = Math.max(maxX, mx + w / 2 + 4);
    }
  });

  // узлы
  for (const n of N) {
    const g = svg('g');
    const r = svg('rect', {
      x: n.x.toFixed(1), y: n.y.toFixed(1), width: n.w.toFixed(1), height: n.h.toFixed(1),
      rx: 3, fill: n.tone.fill, stroke: n.tone.stroke, 'stroke-width': 1.3
    });
    if (n.tone.dash) r.setAttribute('stroke-dasharray', n.tone.dash);
    g.appendChild(r);
    let y = n.y + 10 + 12;
    for (const l of n.lines) {
      g.appendChild(svgLine(l, n.x + n.w / 2, y, FS, 'middle', n.tone.ink, n.tone === TONE.core ? '600' : null));
      y += 17;
    }
    if (n.subs.length) {
      y += 1;
      for (const l of n.subs) {
        g.appendChild(svgLine(l, n.x + n.w / 2, y, FSS, 'middle', '#7B735C'));
        y += 14;
      }
    }
    gNodes.appendChild(g);
  }

  s.appendChild(gEdges);
  s.appendChild(gNodes);
  const vw = maxX - minX, vh = maxY - minY;
  s.setAttribute('viewBox', `${minX.toFixed(1)} ${minY.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
  s.setAttribute('width', Math.round(vw));
  s.setAttribute('height', Math.round(vh));
  // немного шире листа — ужимаем, сильно шире — оставляем прокрутку, чтобы подписи не мельчали
  s.style.maxWidth = '100%';
  s.style.height = 'auto';
  s.style.minWidth = Math.round(vw * 0.8) + 'px';

  const box = el('div', 'd-wrap');
  box.appendChild(s);
  return box;
}

/* ── Блок: слои ────────────────────────────────────────── */

function bStack(b) {
  const box = el('div', 'stack');
  for (const L of (b.layers || [])) {
    const row = el('div', 'layer');
    row.appendChild(put('div', 'layer-l', L.label || ''));
    const right = el('div', 'layer-r');
    for (const it of (L.items || [])) right.appendChild(put('div', 'layer-i', it));
    if (L.note) right.appendChild(put('div', 'layer-n', L.note));
    row.appendChild(right);
    box.appendChild(row);
  }
  return box;
}

/* ── Блок: формулы ─────────────────────────────────────── */

function bFormula(b) {
  const box = el('div', 'forms');
  for (const it of (b.items || [])) {
    const f = el('div', 'form');
    f.appendChild(put('div', 'form-e', it.expr || ''));
    if (it.note) f.appendChild(put('div', 'form-n', it.note));
    box.appendChild(f);
  }
  if (b.where && b.where.length) {
    const w = el('div', 'where');
    for (const it of b.where) {
      const i = el('div', 'where-i');
      i.appendChild(put('span', 'where-s', it.sym || ''));
      i.appendChild(document.createTextNode(' — '));
      i.appendChild(mark(it.def || ''));
      w.appendChild(i);
    }
    box.appendChild(w);
  }
  return box;
}

/* ── Блок: столбики ────────────────────────────────────── */

function bBars(b) {
  const items = (b.items || []).filter(i => typeof i.value === 'number' && isFinite(i.value));
  const box = el('div', 'bars');
  if (!items.length) return box;
  const raw = items.map(i => Math.abs(i.value));
  const rMax = Math.max(...raw), rMin = Math.min(...raw.filter(v => v > 0).concat([rMax]));
  // при «меньше = сильнее» шкалу отражаем, чтобы длинный столбик означал более сильное вещество
  const flip = b.better === 'low' && rMin > 0;
  const t = v => (flip ? (rMax * rMin) / Math.max(v, rMin * 1e-6) : v);
  const vals = raw.map(t);
  const max = Math.max(...vals), min = Math.min(...vals.filter(v => v > 0).concat([max]));
  const log = b.scale === 'log' && min > 0 && max / min >= 10;

  const meta = [];
  if (b.unit) meta.push('единицы: ' + plain(b.unit));
  if (log) meta.push('шкала логарифмическая');
  if (b.better === 'low') meta.push('меньше = сильнее, столбик длиннее = сильнее');
  if (b.better === 'high') meta.push('больше = сильнее');
  if (meta.length) box.appendChild(el('div', 'bars-meta', meta.join(' · ')));

  const lo = Math.log10(min), hi = Math.log10(max);
  items.forEach((it, i) => {
    const v = vals[i];
    let frac;
    if (log) frac = hi === lo ? 1 : (Math.log10(v) - lo + 0.35) / (hi - lo + 0.35);
    else frac = max ? v / max : 0;
    frac = Math.max(0.035, Math.min(1, frac));
    const row = el('div', 'bar');
    row.appendChild(put('div', 'bar-l', it.label || ''));
    const track = el('div', 'bar-track');
    const fill = el('div', 'bar-fill');
    fill.style.width = (frac * 100).toFixed(1) + '%';
    track.appendChild(fill);
    row.appendChild(track);
    const right = el('div', 'bar-r');
    right.appendChild(el('div', 'bar-v', String(it.value) + (b.unit ? ' ' + plain(b.unit) : '')));
    if (it.note) right.appendChild(put('div', 'bar-n', it.note));
    row.appendChild(right);
    box.appendChild(row);
  });
  return box;
}

/* ── Блок: хронология ──────────────────────────────────── */

function bTimeline(b) {
  const box = el('div', 'tl');
  for (const e of (b.events || [])) {
    const it = el('div', 'tl-e');
    it.appendChild(put('div', 'tl-w', e.when || ''));
    it.appendChild(put('div', 'tl-t', e.what || ''));
    if (e.who) it.appendChild(put('div', 'tl-who', e.who));
    box.appendChild(it);
  }
  return box;
}

/* ── Блок: дерево ──────────────────────────────────────── */

function bHier(b) {
  const box = el('div', 'tree');
  const root = b.root || {};
  box.appendChild(put('div', 'tree-root', root.label || ''));
  const build = kids => {
    const ul = el('ul');
    for (const k of (kids || [])) {
      const li = el('li');
      li.appendChild(put('div', 'tree-l', k.label || ''));
      if (k.note) li.appendChild(put('div', 'tree-n', k.note));
      if (k.children && k.children.length) li.appendChild(build(k.children));
      ul.appendChild(li);
    }
    return ul;
  };
  if (root.children && root.children.length) box.appendChild(build(root.children));
  return box;
}

/* ── Блок: карточки и врезка ───────────────────────────── */

function bFacts(b) {
  const box = el('div', 'facts');
  for (const it of (b.items || [])) {
    const c = el('div', 'fact');
    c.appendChild(put('div', 'fact-t', it.term || ''));
    c.appendChild(put('div', 'fact-v', it.value || ''));
    if (it.note) c.appendChild(put('div', 'fact-n', it.note));
    box.appendChild(c);
  }
  return box;
}
function bNote(b) { return put('div', 'callout', b.text || ''); }

const RENDER = {
  table: bTable, flow: bFlow, stack: bStack, formula: bFormula,
  bars: bBars, timeline: bTimeline, hier: bHier, facts: bFacts, note: bNote
};

/* ── Сборка блока ──────────────────────────────────────── */

function renderBlock(b, ctx, i) {
  const box = el('div', 'block');
  box.id = ctx.key + '-b' + i;
  const head = el('div', 'block-head');
  const h = el('h3', 'block-title');
  h.appendChild(mark(b.title || ''));
  head.appendChild(h);
  const anchor = el('button', 'block-anchor', '#');
  anchor.type = 'button';
  anchor.title = 'Ссылка на этот блок — попадёт в адресную строку';
  anchor.addEventListener('click', () => { setHash(box.id); focusBlock(box.id); });
  head.appendChild(anchor);
  if (b.src) head.appendChild(srcButton(b.src, ctx));
  box.appendChild(head);
  const fn = RENDER[b.kind];
  box.appendChild(fn ? fn(b) : put('div', 'callout', b.title || ''));
  if (b.note && b.kind !== 'note') box.appendChild(put('div', 'block-note', b.note));
  return box;
}

function srcButton(src, ctx) {
  const s = String(src);
  const chRef = s.match(/^гл\.?\s*(\d+)$/i);
  if (chRef) {
    const btn = el('button', 'src', s);
    btn.type = 'button';
    btn.title = 'Перейти к главе ' + chRef[1];
    btn.addEventListener('click', () => {
      const i = DATA.chapters.findIndex(c => c.n === Number(chRef[1]));
      if (i >= 0) go({ view: 'chapter', ch: i });
    });
    return btn;
  }
  return el('span', 'src plain', s);
}

/* ── Страница раздела ──────────────────────────────────── */

/* смысловые разделы по порядку: те же, что получают якоря ключ-g1, ключ-g2 … */
function groupsOf(item) {
  const out = [];
  for (const b of (item.blocks || [])) {
    const g = b.group || '';
    if (!out.length || out[out.length - 1] !== g) out.push(g);
  }
  return out;
}

/* при прокрутке подсвечиваем в меню тот раздел, который сейчас на экране */
function watchGroups(key) {
  const sheet = document.getElementById('sheet');
  if (sheet._spy) { sheet.removeEventListener('scroll', sheet._spy); sheet._spy = null; }
  const items = Array.from(document.querySelectorAll('.sub-item'));
  if (!items.length) return;
  const gs = items.map((_, i) => document.getElementById(key + '-g' + (i + 1)));
  if (!gs[0]) return;
  let raf = 0;
  const upd = () => {
    raf = 0;
    const base = sheet.getBoundingClientRect().top;
    let cur = 0;
    for (let i = 0; i < gs.length; i++) {
      if (gs[i] && gs[i].getBoundingClientRect().top - base <= 90) cur = i;
    }
    items.forEach((it, i) => it.classList.toggle('on', i === cur));
  };
  const onScroll = () => { if (!raf) raf = setTimeout(upd, 60); };
  sheet.addEventListener('scroll', onScroll);
  sheet._spy = onScroll;
  upd();
}

function scrollToGroup(key, i) {
  const t = document.getElementById(key + '-g' + (i + 1));
  if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' });
}

function pageSheet(item, ctx) {
  const wrapEl = el('div', 'wrap');

  const head = el('div', 'ch-head');
  head.appendChild(el('div', 'kicker', ctx.kicker));
  const h1 = el('h1', 'ch-title');
  h1.appendChild(mark(item.titleRu || item.title || ''));
  head.appendChild(h1);
  if (ctx.orig) head.appendChild(el('div', 'ch-orig', ctx.orig));
  if (ctx.meta) head.appendChild(el('div', 'ch-meta', ctx.meta));
  if (item.summary) head.appendChild(put('div', 'ch-sum', item.summary));
  if (item.keyNumbers && item.keyNumbers.length) {
    const keys = el('div', 'keys');
    for (const k of item.keyNumbers) {
      const c = el('div', 'key');
      c.appendChild(put('div', 'key-v', k.value || ''));
      c.appendChild(put('div', 'key-l', k.label || ''));
      keys.appendChild(c);
    }
    head.appendChild(keys);
  }
  // быстрый переход по смысловым разделам главы
  const gnames = groupsOf(item);
  if (gnames.length > 1) {
    const chips = el('div', 'chips');
    gnames.forEach((g, i) => {
      const c = put('button', 'chip', g);
      c.type = 'button';
      c.addEventListener('click', () => scrollToGroup(ctx.key, i));
      chips.appendChild(c);
    });
    head.appendChild(chips);
  }
  wrapEl.appendChild(head);

  let group = null, gi = 0;
  (item.blocks || []).forEach((b, i) => {
    if ((b.group || '') !== group) {
      group = b.group || '';
      gi++;
      const g = el('div', 'group');
      g.id = ctx.key + '-g' + gi;
      const gh = el('div', 'group-head');
      gh.appendChild(put('div', 'group-name', group));
      gh.appendChild(el('div', 'group-rule'));
      g.appendChild(gh);
      wrapEl.appendChild(g);
    }
    wrapEl.appendChild(renderBlock(b, ctx, i));
  });
  if (ctx.nav) wrapEl.appendChild(chapterNav());
  return wrapEl;
}

/* соседние главы: читать атлас подряд, не возвращаясь в меню */
function chapterNav() {
  const box = el('div', 'chnav');
  const make = (i, dir) => {
    if (i < 0 || i >= DATA.chapters.length) { box.appendChild(el('div', 'chnav-gap')); return; }
    const c = DATA.chapters[i];
    const b = el('button', 'chnav-b ' + dir);
    b.type = 'button';
    b.appendChild(el('div', 'chnav-k', (dir === 'prev' ? '← глава ' : 'глава ') + c.n + (dir === 'next' ? ' →' : '')));
    b.appendChild(put('div', 'chnav-t', c.titleRu || c.title));
    b.addEventListener('click', () => go({ view: 'chapter', ch: i }));
    box.appendChild(b);
  };
  make(state.ch - 1, 'prev');
  make(state.ch + 1, 'next');
  return box;
}

function pageOverview() {
  const wrapEl = el('div', 'wrap');
  const head = el('div', 'ch-head');
  head.appendChild(el('div', 'kicker', DATA.series || 'Психопатология в схемах и таблицах'));
  const h1 = el('h1', 'ch-title');
  h1.textContent = DATA.title || 'Симптоматология и синдромология';
  head.appendChild(h1);
  if (DATA.subtitle) head.appendChild(el('div', 'ch-orig', DATA.subtitle));
  head.appendChild(el('div', 'ch-meta', (DATA.editors || []).join(' · ')));
  const total = DATA.chapters.reduce((a, c) => a + c.blocks.length, 0) +
    (DATA.summaries || []).reduce((a, s) => a + s.blocks.length, 0);
  head.appendChild(put('div', 'ch-sum',
    'Содержание разложено на ' + total + ' схем, таблиц и классификаций. ' +
    'Серая подпись у каждого блока — руководство и раздел, из которых блок собран.'));
  wrapEl.appendChild(head);

  const g1 = el('div', 'group');
  const gh1 = el('div', 'group-head');
  gh1.appendChild(el('div', 'group-name', 'Поперёк глав'));
  gh1.appendChild(el('div', 'group-rule'));
  g1.appendChild(gh1);
  wrapEl.appendChild(g1);
  const grid1 = el('div', 'ov-grid');
  (DATA.summaries || []).forEach((s, i) => {
    const c = el('button', 'ov-card');
    c.type = 'button';
    c.appendChild(el('div', 'ov-k', 'сквозной раздел'));
    c.appendChild(put('div', 'ov-t', s.titleRu));
    if (s.summary) c.appendChild(put('div', 'ov-s', s.summary));
    c.appendChild(el('div', 'ov-b', plural(s.blocks.length, BLOCKS)));
    c.addEventListener('click', () => go({ view: 'summary', sum: i }));
    grid1.appendChild(c);
  });
  const ixc = el('button', 'ov-card');
  ixc.type = 'button';
  ixc.appendChild(el('div', 'ov-k', 'указатель'));
  ixc.appendChild(put('div', 'ov-t', 'Термины и эпонимы'));
  ixc.appendChild(put('div', 'ov-s',
    'Алфавитный список названий расстройств, симптомов и синдромов со ссылкой на главу, где термин разобран.'));
  ixc.appendChild(el('div', 'ov-b', plural(TERMS.length, ['статья', 'статьи', 'статей'])));
  ixc.addEventListener('click', () => go({ view: 'terms' }));
  grid1.appendChild(ixc);
  wrapEl.appendChild(grid1);

  DATA.levels.forEach((L, li) => {
    const chs = DATA.chapters.map((c, i) => ({ c, i })).filter(x => x.c.level === li);
    if (!chs.length) return;
    const g = el('div', 'group');
    const gh = el('div', 'group-head');
    gh.appendChild(el('div', 'group-name', (li + 1) + ' · ' + L.name + ' — ' + L.note));
    gh.appendChild(el('div', 'group-rule'));
    g.appendChild(gh);
    wrapEl.appendChild(g);
    const grid = el('div', 'ov-grid');
    for (const { c, i } of chs) {
      const card = el('button', 'ov-card');
      card.type = 'button';
      card.appendChild(el('div', 'ov-k', 'Глава ' + c.n));
      card.appendChild(put('div', 'ov-t', c.titleRu || c.title));
      if (c.summary) card.appendChild(put('div', 'ov-s', c.summary));
      card.appendChild(el('div', 'ov-b', plural(c.blocks.length, BLOCKS)));
      card.addEventListener('click', () => go({ view: 'chapter', ch: i }));
      grid.appendChild(card);
    }
    wrapEl.appendChild(grid);
  });
  return wrapEl;
}

/* ── Поиск ─────────────────────────────────────────────── */

/* «ё» и «е», разные тире — одно и то же слово: искать надо по написанному, а не по набранному */
function norm(s) {
  return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').replace(/[‐-―]/g, '-');
}
const KIND_RU = {
  table: 'таблица', flow: 'схема', hier: 'дерево', facts: 'карточки',
  stack: 'слои', timeline: 'этапы', note: 'врезка', formula: 'формулы', bars: 'столбики'
};

function buildIndex() {
  INDEX = [];
  const walk = (v, acc) => {
    if (v == null) return;
    if (typeof v === 'string') { acc.push(v); return; }
    if (typeof v === 'number') { acc.push(String(v)); return; }
    if (Array.isArray(v)) { for (const x of v) walk(x, acc); return; }
    if (typeof v === 'object') { for (const k in v) { if (k !== 'kind' && k !== 'src') walk(v[k], acc); } }
  };
  const add = (item, ctx) => {
    (item.blocks || []).forEach((b, i) => {
      const acc = [];
      walk(b, acc);
      INDEX.push({
        ctx, i, title: b.title || '', kind: b.kind, group: b.group || '',
        text: plain(acc.join(' · ')),
      });
    });
  };
  DATA.chapters.forEach((c, i) => add(c, {
    kind: 'chapter', idx: i, n: c.n, key: 'ch' + c.n,
    label: 'Глава ' + c.n + ' · ' + plain(c.titleRu || c.title)
  }));
  (DATA.summaries || []).forEach((s, i) => add(s, {
    kind: 'summary', idx: i, key: s.id || ('sum' + i),
    label: 'Сквозной раздел · ' + plain(s.titleRu)
  }));
  INDEX.forEach(r => {
    r.low = norm(r.text);
    r.lowTitle = norm(plain(r.title));
    r.lowGroup = norm(r.group);
  });
}

function targetOf(ctx, i) {
  const t = ctx.kind === 'chapter' ? { view: 'chapter', ch: ctx.idx } : { view: 'summary', sum: ctx.idx };
  if (i !== undefined) t.focus = ctx.key + '-b' + i;
  return t;
}

const MAX_RES = 80;

function runSearch(q) {
  state.q = q;
  const n = norm(q).trim();
  if (n.length < 2) { state.results = []; state.hits = 0; render(); return; }
  const words = n.split(/\s+/).filter(w => w.length > 1);
  if (!words.length) { state.results = []; state.hits = 0; render(); return; }
  const out = [];
  for (const r of INDEX) {
    let score = 0, at = -1, ok = true;
    for (const w of words) {
      const inText = r.low.indexOf(w);
      if (inText < 0) { ok = false; break; }
      if (at < 0 || inText < at) at = inText;
      score += r.lowTitle.indexOf(w) >= 0 ? 0 : (r.lowGroup.indexOf(w) >= 0 ? 1 : 3);
    }
    if (!ok) continue;
    if (words.length > 1 && r.low.indexOf(n) >= 0) score -= 2;     // фраза целиком — выше
    out.push({ r, at, words, score });
  }
  out.sort((a, b) => (a.score - b.score) || (a.r.ctx.idx - b.r.ctx.idx) || (a.r.i - b.r.i));
  state.hits = out.length;
  state.results = out.slice(0, MAX_RES);
  render();
}

/* кусок текста вокруг находки, все слова запроса подсвечены */
function snippet(text, low, words, at) {
  const from = Math.max(0, at - 90), to = Math.min(text.length, at + 190);
  const piece = text.slice(from, to);
  const lowPiece = low.slice(from, to);
  const marks = [];
  for (const w of words) {
    let p = lowPiece.indexOf(w);
    while (p >= 0) { marks.push([p, p + w.length]); p = lowPiece.indexOf(w, p + w.length); }
  }
  marks.sort((a, b) => a[0] - b[0]);
  const box = el('div', 'res-s');
  if (from > 0) box.appendChild(document.createTextNode('…'));
  let cur = 0;
  for (const [a, z] of marks) {
    if (a < cur) continue;
    if (a > cur) box.appendChild(document.createTextNode(piece.slice(cur, a)));
    const hit = el('span', 'hit');
    hit.textContent = piece.slice(a, z);
    box.appendChild(hit);
    cur = z;
  }
  box.appendChild(document.createTextNode(piece.slice(cur) + (to < text.length ? '…' : '')));
  return box;
}

function pageSearch() {
  const wrapEl = el('div', 'wrap');
  const q = state.q.trim();
  wrapEl.appendChild(el('div', 'res-count', state.hits
    ? plural(state.hits, BLOCKS) + ' по запросу «' + q + '»' +
      (state.hits > state.results.length ? ' · показаны первые ' + state.results.length : '')
    : 'Ничего не найдено по «' + q + '»'));
  for (const { r, at, words } of state.results) {
    const btn = el('button', 'res');
    btn.type = 'button';
    btn.appendChild(el('div', 'res-path',
      r.ctx.label + '  ›  ' + r.group + '  ·  ' + (KIND_RU[r.kind] || r.kind)));
    const t = el('div', 'res-t');
    t.appendChild(mark(r.title));
    btn.appendChild(t);
    btn.appendChild(snippet(r.text, r.low, words, at));
    btn.addEventListener('click', () => {
      const target = targetOf(r.ctx, r.i);
      document.getElementById('search').value = '';
      state.q = ''; state.results = []; state.hits = 0;
      go(target);
    });
    wrapEl.appendChild(btn);
  }
  return wrapEl;
}

/* ── Указатель терминов ────────────────────────────────── */

/* В указатель идут левые колонки таблиц-перечней и термины карточек.
   Таблицы сравнения (левая колонка — признак, а не название) пропускаем:
   их строки — оси сравнения, а не термины. */
const TERM_COL = /(термин|симптом|синдром|эпоним|расстройств|форма|вариант|назван|феномен|нарушен|вид|состоян|проба|автоматизм|иде|тип)/i;
const AXIS_COL = /(признак|ось|оси|критери|параметр|показател|черта|свойств|сравн|шкал|глава|где)/i;
const TERM_SUF = /(?:ия|ии|оз|озы|изм|мания|фобия|патия|плегия|праксия|гнозия|мнезия|тимия|булия|лалия|фазия|френия|алгия)(?![а-яёa-z])/i;
const TERM_HEAD = /(синдром|симптом|бред|галлюцин|иллюз|мышлен|ступор|возбужден|аффект|деменц|амнез|автоматизм|помрачен|сознан|кататон|депресс|мани|гебефр|апати|абули|тревог|страх|тоск|эйфор|экстаз|ангедон|амбивалент|амбитенд|эмоц|настроен|волев|влечен|памят|внимани|интеллект|слабоуми|олигофрен|дебильн|имбецил|идиот|речев|ассоциац|персевер|резон[еёе]р|регистр|аура|транс|фуга|кома|сопор|оглушен|делир|онейр|амен|сумереч|конфабул|псевдо|криптомнез|парамнез|дисмнез|негативизм|мутизм|стереотип|эхо|каталепс|гибкост|критик|ориентиров|восприят|ощущен|сенестопат|парестез|агноз|метаморфопс|деперсонал|дереал|навязчив|сверхценн|обсесс|компульс|истери|ипохондр|астен|конверс|диссоциат|дефект|регресс|расстройств|нарушен|феномен|дисфор|паратим|мория|раптус|шперрунг|ментизм|разорванн|бессвязн|обстоятельн|символизм|аутиз|дисморф|котар|кандинск|корсаков|парафрен|паранойяльн|параноидн|галлюциноз|психоорганич|псевдопаралит|церебрастен|эксплозивн|эпилепт|соскальзыв|идеи)/i;
const TERM_LAT = /[A-Za-zÀ-ÿ]{3}/;
const TERM_META = new Set(('отличие отношение основа основы суть признак признаки пример примеры итог вывод правило ' +
  'что как где когда зачем механизм значение определение особенности место роль состав структура прогноз ' +
  'ось оси уровень уровни порядок цель условие условия причина причины следствие типичное частота течение ' +
  'исход диагностика оценка проверка вопрос вопросы ядро фон норма против вместо после дополнительно другое').split(' '));

function termOk(t) {
  if (!t || t.length > 42) return false;
  if (!/^[А-ЯЁA-Za-zа-яё«]/.test(t)) return false;
  const w = t.toLowerCase().replace(/[«»"()]/g, '').split(/[\s,]+/);
  if (TERM_META.has(w[0])) return false;
  if (!w.some(x => x.length > 3)) return false;
  return TERM_SUF.test(t) || TERM_HEAD.test(t) || TERM_LAT.test(t);
}

function buildTerms() {
  const map = new Map();
  const push = (raw, ctx, i) => {
    const t = plain(raw).replace(/\s+/g, ' ').trim().replace(/[ .,;:*]+$/, '');
    if (!termOk(t)) return;
    const key = norm(t);
    let e = map.get(key);
    if (!e) { e = { t: t, refs: [] }; map.set(key, e); }
    if (!e.refs.some(r => r.ctx.key === ctx.key && r.i === i)) e.refs.push({ ctx, i });
  };
  const scan = (item, ctx) => {
    (item.blocks || []).forEach((b, i) => {
      if (b.kind === 'facts') {
        for (const it of (b.items || [])) push(it.term || '', ctx, i);
      } else if (b.kind === 'table') {
        const c0 = (b.columns || [])[0];
        if (!c0) return;
        const lab = plain(c0.label || '');
        if (AXIS_COL.test(lab) || !TERM_COL.test(lab)) return;
        for (const r of (b.rows || [])) push(r[0] || '', ctx, i);
      }
    });
  };
  DATA.chapters.forEach((c, i) => scan(c, {
    kind: 'chapter', idx: i, n: c.n, key: 'ch' + c.n,
    label: 'Глава ' + c.n + ' · ' + plain(c.titleRu || c.title), short: String(c.n)
  }));
  (DATA.summaries || []).forEach((s, i) => scan(s, {
    kind: 'summary', idx: i, key: s.id || ('sum' + i),
    label: 'Сквозной раздел · ' + plain(s.titleRu), short: '≡'
  }));
  TERMS = Array.from(map.values());
  for (const e of TERMS) {
    // кавычки и скобки в начале не должны заводить отдельную букву, «ё» идёт вместе с «е»
    const first = (e.t.replace(/^[«»"'([]+/, '')[0] || '#').replace(/ё/gi, 'е').toUpperCase();
    e.lat = /[A-Za-zÀ-ÿ]/.test(first);
    e.letter = /[А-ЯA-Za-zÀ-ÿ]/.test(first) ? first : '#';
    e.low = norm(e.t.replace(/^[«»"'([]+/, ''));
  }
  TERMS.sort((a, b) => (a.lat - b.lat) || a.low.localeCompare(b.low, 'ru'));
}

function pageTerms() {
  const wrapEl = el('div', 'wrap');
  const head = el('div', 'ch-head');
  head.appendChild(el('div', 'kicker', 'Указатель'));
  const h1 = el('h1', 'ch-title');
  h1.textContent = 'Термины и эпонимы';
  head.appendChild(h1);
  head.appendChild(el('div', 'ch-sum',
    'Названия расстройств, симптомов и синдромов из карточек и таблиц-перечней — ' +
    TERMS.length + ' статей. Цифра справа от термина — глава, где он разобран; ≡ — сквозной раздел.'));
  wrapEl.appendChild(head);

  const bar = el('div', 'letters');
  const list = el('div', 'terms');
  const filter = el('input', 'term-filter');
  filter.type = 'text';
  filter.placeholder = 'Сузить указатель…';

  const draw = () => {
    const q = norm(filter.value.trim());
    list.textContent = '';
    bar.textContent = '';
    const shown = q ? TERMS.filter(e => e.low.indexOf(q) >= 0) : TERMS;
    if (!shown.length) {
      list.appendChild(el('div', 'res-count', 'Ничего не найдено по «' + filter.value.trim() + '»'));
      return;
    }
    const letters = [];
    let letter = null, box = null;
    for (const e of shown) {
      if (e.letter !== letter) {
        letter = e.letter;
        letters.push(letter);
        const h = el('div', 'term-let');
        h.id = 'let-' + letters.length;
        h.appendChild(el('span', 'term-let-c', letter));
        h.appendChild(el('span', 'term-let-r'));
        list.appendChild(h);
        box = el('div', 'term-box');
        list.appendChild(box);
      }
      const row = el('div', 'term-row');
      const t = put('button', 'term-t', e.t);
      t.type = 'button';
      t.addEventListener('click', () => go(targetOf(e.refs[0].ctx, e.refs[0].i)));
      row.appendChild(t);
      const refs = el('div', 'term-refs');
      for (const r of e.refs) {
        const c = el('button', 'term-ref', r.ctx.short);
        c.type = 'button';
        c.title = r.ctx.label;
        c.addEventListener('click', () => go(targetOf(r.ctx, r.i)));
        refs.appendChild(c);
      }
      row.appendChild(refs);
      box.appendChild(row);
    }
    letters.forEach((L, i) => {
      const b = el('button', 'letter', L);
      b.type = 'button';
      b.addEventListener('click', () => {
        const t = document.getElementById('let-' + (i + 1));
        if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
      bar.appendChild(b);
    });
  };
  filter.addEventListener('input', draw);
  filter.addEventListener('keydown', e => { if (e.key === 'Escape') { filter.value = ''; draw(); } });
  wrapEl.appendChild(filter);
  wrapEl.appendChild(bar);
  wrapEl.appendChild(list);
  draw();
  return wrapEl;
}

/* ── Навигация ─────────────────────────────────────────── */

function baseHash() {
  return state.view === 'chapter' ? 'ch' + DATA.chapters[state.ch].n
    : state.view === 'summary' ? (DATA.summaries[state.sum].id || 'sum' + state.sum)
    : state.view === 'terms' ? 'указатель' : 'обзор';
}

function setHash(h) {
  if (decodeURIComponent(location.hash) === '#' + h) return;
  try {
    history.replaceState(null, '', '#' + h);
  } catch (e) {
    // страница открыта как файл: менять адрес нельзя, ставим только якорь
    hashLock = true;
    location.hash = '#' + h;
    setTimeout(() => { hashLock = false; }, 0);
  }
}

function focusBlock(id) {
  const jump = () => {
    const t = document.getElementById(id);
    if (t) t.scrollIntoView({ block: 'start', behavior: 'instant' });
    return t;
  };
  // высоты меняются, пока грузятся шрифты и раскладываются схемы: доводим прыжок ещё дважды
  const settle = () => {
    const t = jump();
    if (!t) return;
    setTimeout(jump, 120);
    setTimeout(() => {
      jump();
      t.classList.add('flash');
      setTimeout(() => t.classList.remove('flash'), 1400);
    }, 320);
  };
  if (document.fonts && document.fonts.status !== 'loaded') document.fonts.ready.then(settle);
  else settle();
}

function go(next) {
  Object.assign(state, next);
  state.view = next.view;
  setHash(next.focus || baseHash());
  render();
  document.getElementById('sheet').scrollTop = 0;
  document.body.classList.remove('nav-open');
  if (next.focus) focusBlock(next.focus);
}

function subNav(names, key) {
  const box = el('div', 'sub');
  names.forEach((g, i) => {
    const b = put('button', 'sub-item', g);
    b.type = 'button';
    b.addEventListener('click', () => scrollToGroup(key, i));
    box.appendChild(b);
  });
  return box;
}

function renderSide() {
  const side = document.getElementById('side');
  side.textContent = '';

  const ov = el('button', 'nav-item' + (state.view === 'overview' ? ' sel' : ''));
  ov.type = 'button';
  ov.appendChild(el('span', 'nav-n', '◈'));
  ov.appendChild(el('span', 'nav-t', 'Обзор атласа'));
  ov.addEventListener('click', () => go({ view: 'overview' }));
  side.appendChild(el('div', 'side-head first', 'Атлас'));
  side.appendChild(ov);

  const ix = el('button', 'nav-item' + (state.view === 'terms' ? ' sel' : ''));
  ix.type = 'button';
  ix.appendChild(el('span', 'nav-n', 'А'));
  ix.appendChild(el('span', 'nav-t', 'Указатель терминов'));
  ix.appendChild(el('span', 'nav-b', String(TERMS.length)));
  ix.addEventListener('click', () => go({ view: 'terms' }));
  side.appendChild(ix);

  if ((DATA.summaries || []).length) side.appendChild(el('div', 'side-head', 'Сквозные разделы'));
  (DATA.summaries || []).forEach((s, i) => {
    const here = state.view === 'summary' && state.sum === i;
    const b = el('button', 'nav-item' + (here ? ' sel' : ''));
    b.type = 'button';
    b.appendChild(el('span', 'nav-n', '≡'));
    b.appendChild(put('span', 'nav-t', s.titleRu));
    b.appendChild(el('span', 'nav-b', String(s.blocks.length)));
    b.addEventListener('click', () => go({ view: 'summary', sum: i }));
    side.appendChild(b);
    if (here) side.appendChild(subNav(groupsOf(s), s.id || ('sum' + i)));
  });

  side.appendChild(el('div', 'side-head', 'Главы'));
  DATA.levels.forEach((L, li) => {
    const chs = DATA.chapters.map((c, i) => ({ c, i })).filter(x => x.c.level === li);
    if (!chs.length) return;
    const on = state.view === 'chapter' && DATA.chapters[state.ch].level === li;
    const g = el('div', 'lv-group' + (on ? ' on' : ''));
    const t = el('div', 'lv-title');
    t.appendChild(el('span', 'lv-idx', String(li + 1).padStart(2, '0')));
    t.appendChild(el('span', 'lv-name', L.name));
    g.appendChild(t);
    for (const { c, i } of chs) {
      const here = state.view === 'chapter' && state.ch === i;
      const b = el('button', 'nav-item' + (here ? ' sel' : ''));
      b.type = 'button';
      b.appendChild(el('span', 'nav-n', String(c.n)));
      b.appendChild(put('span', 'nav-t', c.titleRu || c.title));
      b.appendChild(el('span', 'nav-b', String(c.blocks.length)));
      b.addEventListener('click', () => go({ view: 'chapter', ch: i }));
      g.appendChild(b);
      // у открытой главы разворачиваем её смысловые разделы: иначе в полусотне блоков не походишь
      if (here) g.appendChild(subNav(groupsOf(c), 'ch' + c.n));
    }
    side.appendChild(g);
  });
}

function renderLadder() {
  const lad = document.getElementById('ladder');
  lad.textContent = '';
  const curLevel = state.view === 'chapter' ? DATA.chapters[state.ch].level : -1;
  DATA.levels.forEach((L, i) => {
    const b = el('button', 'ladder-step' + (i === curLevel ? ' sel' : ''));
    b.type = 'button';
    b.title = L.note;
    b.appendChild(el('span', 'ladder-bar'));
    b.appendChild(el('span', 'ladder-name', L.name));
    b.addEventListener('click', () => {
      const f = DATA.chapters.findIndex(c => c.level === i);
      if (f >= 0) go({ view: 'chapter', ch: f });
    });
    lad.appendChild(b);
  });
}

function render() {
  renderSide();
  renderLadder();
  const sheet = document.getElementById('sheet');
  sheet.textContent = '';
  if (state.q.trim().length >= 2) { sheet.appendChild(pageSearch()); return; }
  if (state.view === 'overview') { sheet.appendChild(pageOverview()); return; }
  if (state.view === 'terms') { sheet.appendChild(pageTerms()); return; }
  if (state.view === 'summary') {
    const s = DATA.summaries[state.sum];
    const key = s.id || ('sum' + state.sum);
    sheet.appendChild(pageSheet(s, {
      kind: 'summary', key: key,
      kicker: 'Сквозной раздел',
      meta: (s.sources ? s.sources + '  ·  ' : '') + plural(s.blocks.length, BLOCKS)
    }));
    watchGroups(key);
    return;
  }
  const c = DATA.chapters[state.ch];
  sheet.appendChild(pageSheet(c, {
    kind: 'chapter', key: 'ch' + c.n, n: c.n,
    kicker: 'Глава ' + c.n + ' · ' + DATA.levels[c.level].name,
    orig: c.title && c.title !== (c.titleRu || '') ? c.title : '',
    meta: (c.sources ? c.sources + '  ·  ' : '') + plural(c.blocks.length, BLOCKS),
    nav: true
  }));
  watchGroups('ch' + c.n);
}

/* ── Запуск ────────────────────────────────────────────── */

/* Адрес вида #ch11, #diff или #ch11-b7 — глава, сквозной раздел, отдельный блок.
   Возвращает id блока, если он указан. */
function fromHash() {
  const h = decodeURIComponent(location.hash.replace(/^#/, ''));
  if (!h) return null;
  if (h === 'указатель' || h === 'terms') { state.view = 'terms'; return null; }
  if (h === 'обзор') { state.view = 'overview'; return null; }
  let base = h, block = null;
  const mb = h.match(/^(.+)-b\d+$/);
  if (mb) { base = mb[1]; block = h; }
  const m = base.match(/^ch(\d+)$/);
  if (m) {
    const i = DATA.chapters.findIndex(c => c.n === Number(m[1]));
    if (i >= 0) { state.view = 'chapter'; state.ch = i; return block; }
  }
  const si = (DATA.summaries || []).findIndex((s, k) => (s.id || 'sum' + k) === base);
  if (si >= 0) { state.view = 'summary'; state.sum = si; return block; }
  return null;
}

function init() {
  DATA = window.ATLAS_DATA;
  if (!DATA) {
    document.getElementById('sheet').appendChild(el('div', 'loading', 'Не найден atlas-data.js'));
    return;
  }
  if (!DATA.summaries) DATA.summaries = [];
  buildIndex();
  buildTerms();
  const focus = fromHash();
  const s = document.getElementById('search');
  s.addEventListener('input', e => runSearch(e.target.value));
  s.addEventListener('keydown', e => { if (e.key === 'Escape') { s.value = ''; runSearch(''); s.blur(); } });
  document.addEventListener('keydown', e => {
    const inField = /^(INPUT|TEXTAREA)$/.test((e.target && e.target.tagName) || '');
    if (e.key === '/' && !inField) { e.preventDefault(); s.focus(); return; }
    if (inField || e.altKey || e.ctrlKey || e.metaKey) return;
    if (state.view !== 'chapter' || state.q.trim().length >= 2) return;
    if (e.key === 'ArrowLeft' && state.ch > 0) { e.preventDefault(); go({ view: 'chapter', ch: state.ch - 1 }); }
    if (e.key === 'ArrowRight' && state.ch < DATA.chapters.length - 1) { e.preventDefault(); go({ view: 'chapter', ch: state.ch + 1 }); }
  });
  document.getElementById('brand').addEventListener('click', () => go({ view: 'overview' }));
  document.getElementById('navToggle').addEventListener('click',
    () => document.body.classList.toggle('nav-open'));
  window.addEventListener('hashchange', () => {
    if (hashLock) return;
    const f = fromHash();
    render();
    if (f) focusBlock(f);
  });
  render();
  if (focus) focusBlock(focus);
}

window.__atlas = { state, render, go, runSearch };
init();
