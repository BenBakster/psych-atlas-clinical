'use strict';

/* Правовий атлас психіатра і нарколога України.
   Зміст розібрано в atlas-data.js (window.ATLAS_DATA) на блоки:
   таблиці, схеми-стрілки, шари, хронології, дерева, картки, врізки.
   Дослівні тексти актів лежать у law.js (window.LAW_DATA): сіра кнопка біля
   блоку відкриває праворуч ту статтю чи пункт, з якого блок зібрано.
   Рушій успадковано від атласів нейронаук — розкладка схем та розмітка ті самі. */

const NS = 'http://www.w3.org/2000/svg';

const TONE = {
  plain: { fill: '#FFFDF8', stroke: '#CFC7B2', ink: '#2B271D', dash: null },
  in:    { fill: '#F1ECE0', stroke: '#BDB39A', ink: '#2B271D', dash: null },
  core:  { fill: '#F6DCCF', stroke: '#A63C1B', ink: '#14120E', dash: null },
  out:   { fill: '#E3EEEA', stroke: '#1F5E52', ink: '#123F36', dash: null },
  block: { fill: '#FBF6E9', stroke: '#7A5C12', ink: '#3E2F08', dash: '4 3' }
};

const state = { view: 'overview', ch: 0, sum: null, act: null, q: '', results: [] };
let DATA = null, LAW = null, INDEX = [], hashLock = false;

/* ── Дрібні помічники ──────────────────────────────────── */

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
/* розбір нашої розмітки: **жирний**, ^{верхній}, _{нижній} */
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
/* розмітка → DOM */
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
/* 1 блок, 2 блоки, 5 блоків */
function plural(n, forms) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return n + ' ' + forms[2];
  if (b > 1 && b < 5) return n + ' ' + forms[1];
  if (b === 1) return n + ' ' + forms[0];
  return n + ' ' + forms[2];
}
const BLOCKS = ['блок', 'блоки', 'блоків'];
const UNITS = ['одиниця', 'одиниці', 'одиниць'];
const ACTS_WORDS = ['акта', 'актів', 'актів'];

function put(parent, cls, text) {
  const n = el(parent === null ? 'div' : parent, cls);
  n.appendChild(mark(text));
  return n;
}

/* вимірювання тексту тим самим шрифтом, що й на сторінці */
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

/* рядок тексту в SVG з підтримкою індексів */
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

/* ── Блок: таблиця ─────────────────────────────────────── */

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

/* ── Блок: схема-стрілки ───────────────────────────────── */

function bFlow(b) {
  const horiz = b.orientation === 'h';
  const FS = 12.5, FSS = 10.5;
  const raw = (b.nodes || []).filter(n => n && n.id);
  if (!raw.length) return el('div');

  const idx = new Map();
  raw.forEach((n, i) => idx.set(n.id, i));
  const E = (b.edges || []).filter(e => e && idx.has(e.from) && idx.has(e.to) && e.from !== e.to);

  // розміри вузлів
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

  // зворотні ребра шукаємо обходом у глибину: інакше цикл ламає розрахунок шарів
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

  // шари по прямих ребрах: найдовший шлях від витоку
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

  // два проходи барицентром — менше перетинів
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

  // розстановка
  const GAP = horiz ? 18 : 26, STEP = horiz ? 62 : 54;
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

  // ребра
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
      // зворотний зв'язок — дугою збоку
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

    // підпис ребра — посередині кривої, з розведенням накладань
    if (e.label) {
      const mx = 0.125 * p0.x + 0.375 * p1.x + 0.375 * p2.x + 0.125 * p3.x;
      let my = 0.125 * p0.y + 0.375 * p1.y + 0.375 * p2.y + 0.125 * p3.y;
      const fs = 10.5;
      const line = wrap(e.label, 150, fs)[0];
      const w = lineW(line, fs) + 8;
      const hits = y => placedLabels.some(r =>
        mx - w / 2 < r.x2 && mx + w / 2 > r.x1 && y - 8 < r.y2 && y + 7 > r.y1);
      for (let k = 1; k <= 6 && hits(my); k++) my += (k % 2 ? 1 : -1) * k * 16;
      placedLabels.push({ x1: mx - w / 2, x2: mx + w / 2, y1: my - 8, y2: my + 7 });
      gEdges.appendChild(svg('rect', {
        x: (mx - w / 2).toFixed(1), y: (my - 8).toFixed(1), width: w.toFixed(1), height: 15,
        fill: '#F7F4EE', rx: 2
      }));
      gEdges.appendChild(svgLine(line, mx, my + 3.5, fs, 'middle', '#6F6752'));
      minY = Math.min(minY, my - 12);
      maxY = Math.max(maxY, my + 12);
      minX = Math.min(minX, mx - w / 2 - 4);
      maxX = Math.max(maxX, mx + w / 2 + 4);
    }
  });

  // вузли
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
  // трохи ширше за аркуш — стискаємо, значно ширше — лишаємо прокрутку, щоб підписи не дрібнішали
  s.style.maxWidth = '100%';
  s.style.height = 'auto';
  s.style.minWidth = Math.round(vw * 0.8) + 'px';

  const box = el('div', 'd-wrap');
  box.appendChild(s);
  return box;
}

/* ── Блок: шари ────────────────────────────────────────── */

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

/* ── Блок: формули ─────────────────────────────────────── */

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

/* ── Блок: стовпчики ───────────────────────────────────── */

function bBars(b) {
  const items = (b.items || []).filter(i => typeof i.value === 'number' && isFinite(i.value));
  const box = el('div', 'bars');
  if (!items.length) return box;
  const raw = items.map(i => Math.abs(i.value));
  const rMax = Math.max(...raw), rMin = Math.min(...raw.filter(v => v > 0).concat([rMax]));
  const flip = b.better === 'low' && rMin > 0;
  const t = v => (flip ? (rMax * rMin) / Math.max(v, rMin * 1e-6) : v);
  const vals = raw.map(t);
  const max = Math.max(...vals), min = Math.min(...vals.filter(v => v > 0).concat([max]));
  const log = b.scale === 'log' && min > 0 && max / min >= 10;

  const meta = [];
  if (b.unit) meta.push('одиниці: ' + plain(b.unit));
  if (log) meta.push('шкала логарифмічна');
  if (b.better === 'low') meta.push('менше = суворіше, стовпчик довший = суворіше');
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

/* ── Блок: хронологія ──────────────────────────────────── */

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

/* ── Блок: картки, врізка, дослівна цитата ─────────────── */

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

/* дослівна норма: те, що не можна переказувати своїми словами */
function bQuote(b) {
  const box = el('div', 'quote');
  for (const t of (b.lines || [b.text || ''])) box.appendChild(put('div', 'quote-l', t));
  if (b.from) box.appendChild(el('div', 'quote-f', b.from));
  return box;
}

/* покрокова процедура з відповідальним і строком */
function bSteps(b) {
  const box = el('div', 'steps');
  (b.items || []).forEach((it, i) => {
    const row = el('div', 'step');
    row.appendChild(el('div', 'step-n', String(i + 1)));
    const body = el('div', 'step-b');
    body.appendChild(put('div', 'step-t', it.what || ''));
    const meta = [];
    if (it.who) meta.push(it.who);
    if (it.when) meta.push(it.when);
    if (meta.length) body.appendChild(put('div', 'step-m', meta.join('  ·  ')));
    if (it.note) body.appendChild(put('div', 'step-nn', it.note));
    row.appendChild(body);
    box.appendChild(row);
  });
  return box;
}

const RENDER = {
  table: bTable, flow: bFlow, stack: bStack, formula: bFormula,
  bars: bBars, timeline: bTimeline, hier: bHier, facts: bFacts,
  note: bNote, quote: bQuote, steps: bSteps
};

/* ── Складання блоку ───────────────────────────────────── */

function renderBlock(b, ctx, i) {
  const box = el('div', 'block');
  box.id = ctx.key + '-b' + i;
  const head = el('div', 'block-head');
  const h = el('h3', 'block-title');
  h.appendChild(mark(b.title || ''));
  head.appendChild(h);
  if (b.src) for (const btn of srcButtons(b.src)) head.appendChild(btn);
  box.appendChild(head);
  const fn = RENDER[b.kind];
  box.appendChild(fn ? fn(b) : put('div', 'callout', b.title || ''));
  if (b.note && b.kind !== 'note') box.appendChild(put('div', 'block-note', b.note));
  return box;
}

/* ── Посилання на норму ────────────────────────────────── */

/* «п. 4» лишається як є, гола цифра для закону стає «ст. 4» */
function unitLabel(act, num) {
  if (/^\d/.test(num) && (act.unit === 'стаття')) return 'ст. ' + num;
  return num;
}
/* «psy:14;kk:19» → [{act, num}] */
function parseRefs(src) {
  const out = [];
  for (const part of String(src).split(/[;]+/)) {
    const s = part.trim();
    if (!s) continue;
    const m = s.match(/^([a-z0-9]+)\s*:\s*(.+)$/i);
    if (!m) { out.push({ raw: s }); continue; }
    const act = LAW && LAW.acts[m[1]];
    for (const num of m[2].split(',').map(x => x.trim()).filter(Boolean)) {
      out.push({ actId: m[1], act, num });
    }
  }
  return out;
}

function srcButtons(src) {
  const refs = parseRefs(src);
  const btns = [];
  // групуємо підряд однакові акти: «ЗПД ст. 14, 16»
  let i = 0;
  while (i < refs.length) {
    const r = refs[i];
    if (r.raw !== undefined) {
      const chRef = r.raw.match(/^гл\.?\s*(\d+)/i);
      if (chRef) {
        const b = el('button', 'src', r.raw);
        b.type = 'button';
        b.title = 'Перейти до глави ' + chRef[1];
        b.addEventListener('click', () => {
          const k = DATA.chapters.findIndex(c => c.n === Number(chRef[1]));
          if (k >= 0) go({ view: 'chapter', ch: k });
        });
        btns.push(b);
      } else {
        btns.push(el('span', 'src plain', r.raw));
      }
      i++;
      continue;
    }
    const group = [r];
    let j = i + 1;
    while (j < refs.length && refs[j].actId === r.actId) { group.push(refs[j]); j++; }
    const abbr = r.act ? r.act.abbr : r.actId;
    const label = abbr + ' ' + group.map(g => unitLabel(r.act || { unit: 'стаття' }, g.num)).join(', ');
    const b = el('button', 'src' + (r.act ? '' : ' plain'), label);
    b.type = 'button';
    if (r.act) {
      b.title = 'Показати дослівний текст: ' + r.act.full;
      b.addEventListener('click', () => openSource(group));
    }
    btns.push(b);
    i = j;
  }
  return btns;
}

/* ── Панель з дослівним текстом норми ──────────────────── */

function openDrawer(kicker, title, build) {
  const ovl = el('div', 'ovl');
  const dr = el('div', 'drawer');
  const head = el('div', 'dr-head');
  const left = el('div');
  left.appendChild(el('div', 'dr-k', kicker));
  left.appendChild(el('div', 'dr-t', title));
  head.appendChild(left);
  const x = el('button', 'dr-x', '✕');
  x.type = 'button';
  head.appendChild(x);
  dr.appendChild(head);
  const body = el('div', 'dr-body');
  build(body);
  dr.appendChild(body);
  ovl.appendChild(dr);
  document.body.appendChild(ovl);
  const close = () => ovl.remove();
  x.addEventListener('click', close);
  ovl.addEventListener('click', e => { if (e.target === ovl) close(); });
  document.addEventListener('keydown', function esc(e) {
    if (e.key === 'Escape') { close(); document.removeEventListener('keydown', esc); }
  });
  return body;
}

function openSource(refs) {
  const first = refs[0];
  if (!first || !first.act) return;
  const act = first.act;
  openDrawer('Дослівно · ' + act.ref, act.full, body => {
    for (const r of refs) {
      const u = act.units[r.num];
      const t = el('div', 'dr-k');
      t.style.paddingTop = '4px';
      t.textContent = unitLabel(act, r.num) + (u && u.title ? '. ' + u.title : '');
      body.appendChild(t);
      if (!u) {
        body.appendChild(el('div', 'dr-empty', 'Цієї одиниці немає у завантаженому тексті акта.'));
        continue;
      }
      if (u.sec) body.appendChild(el('div', 'dr-sec', u.sec));
      for (const p of u.paras) body.appendChild(el('p', 'dr-p', p));
    }
    const a = el('a', 'dr-link', 'Відкрити акт на zakon.rada.gov.ua →');
    a.href = act.url;
    a.target = '_blank';
    a.rel = 'noopener';
    body.appendChild(a);
  });
}

/* ── Сторінка розділу ──────────────────────────────────── */

function pageSheet(item, ctx) {
  const wrapEl = el('div', 'wrap');

  const head = el('div', 'ch-head');
  head.appendChild(el('div', 'kicker', ctx.kicker));
  const h1 = el('h1', 'ch-title');
  h1.appendChild(mark(item.title || ''));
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
  const gnames = [];
  for (const b of (item.blocks || [])) {
    const g = b.group || '';
    if (!gnames.length || gnames[gnames.length - 1] !== g) gnames.push(g);
  }
  if (gnames.length > 1) {
    const chips = el('div', 'chips');
    gnames.forEach((g, i) => {
      const c = put('button', 'chip', g);
      c.type = 'button';
      c.addEventListener('click', () => {
        const t = document.getElementById(ctx.key + '-g' + (i + 1));
        if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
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
  return wrapEl;
}

function pageOverview() {
  const wrapEl = el('div', 'wrap');
  const head = el('div', 'ch-head');
  head.appendChild(el('div', 'kicker', DATA.series || 'Право · психіатрія · наркологія'));
  const h1 = el('h1', 'ch-title');
  h1.textContent = 'Атлас: усе законодавство в схемах і таблицях';
  head.appendChild(h1);
  head.appendChild(el('div', 'ch-orig', DATA.title));
  head.appendChild(el('div', 'ch-meta', DATA.updated || ''));
  const total = DATA.chapters.reduce((a, c) => a + c.blocks.length, 0) +
    DATA.summaries.reduce((a, s) => a + s.blocks.length, 0);
  const nacts = LAW ? Object.keys(LAW.acts).length : 0;
  head.appendChild(put('div', 'ch-sum',
    'Зміст ' + plural(DATA.chapters.length, ['глави', 'глав', 'глав']) + ' розкладено на ' + total +
    ' схем, таблиць і карток. Біля кожного блоку — кнопка з номером статті: вона відкриває ' +
    'дослівний текст норми з ' + plural(nacts, ACTS_WORDS) + ', завантажених у атлас цілком. ' +
    'Нічого не переказано «за пам\'яттю»: будь-яке твердження перевіряється за дві секунди.'));
  wrapEl.appendChild(head);

  const g1 = el('div', 'group');
  const gh1 = el('div', 'group-head');
  gh1.appendChild(el('div', 'group-name', 'Наскрізні розділи'));
  gh1.appendChild(el('div', 'group-rule'));
  g1.appendChild(gh1);
  wrapEl.appendChild(g1);
  const grid1 = el('div', 'ov-grid');
  DATA.summaries.forEach((s, i) => {
    const c = el('button', 'ov-card');
    c.type = 'button';
    c.appendChild(el('div', 'ov-k', 'усе право'));
    c.appendChild(put('div', 'ov-t', s.title));
    if (s.summary) c.appendChild(put('div', 'ov-s', s.summary));
    c.appendChild(el('div', 'ov-b', plural(s.blocks.length, BLOCKS)));
    c.addEventListener('click', () => go({ view: 'summary', sum: i }));
    grid1.appendChild(c);
  });
  const cReg = el('button', 'ov-card');
  cReg.type = 'button';
  cReg.appendChild(el('div', 'ov-k', 'бібліотека'));
  cReg.appendChild(put('div', 'ov-t', 'Реєстр актів'));
  cReg.appendChild(put('div', 'ov-s',
    'Повні тексти всіх нормативних актів атласу — офлайн, зі змістом і переходом до кожної статті.'));
  cReg.appendChild(el('div', 'ov-b', plural(nacts, ACTS_WORDS)));
  cReg.addEventListener('click', () => go({ view: 'acts' }));
  grid1.appendChild(cReg);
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
      card.appendChild(put('div', 'ov-t', c.title));
      if (c.summary) card.appendChild(put('div', 'ov-s', c.summary));
      card.appendChild(el('div', 'ov-b', plural(c.blocks.length, BLOCKS)));
      card.addEventListener('click', () => go({ view: 'chapter', ch: i }));
      grid.appendChild(card);
    }
    wrapEl.appendChild(grid);
  });
  return wrapEl;
}

/* ── Реєстр актів ──────────────────────────────────────── */

const KIND_ORDER = ['конвенція', 'кодекс', 'закон', 'постанова', 'наказ'];

function pageActs() {
  const wrapEl = el('div', 'wrap');
  const head = el('div', 'ch-head');
  head.appendChild(el('div', 'kicker', 'Бібліотека · дослівні тексти'));
  const h1 = el('h1', 'ch-title');
  h1.textContent = 'Реєстр нормативних актів';
  head.appendChild(h1);
  const ids = Object.keys(LAW.acts);
  const units = ids.reduce((a, k) => a + LAW.acts[k].order.length, 0);
  head.appendChild(put('div', 'ch-sum',
    'В атлас завантажено ' + plural(ids.length, ACTS_WORDS) + ' — ' + plural(units, UNITS) +
    ' тексту. Усе працює без інтернету: кнопка біля будь-якого блоку відкриває норму звідси. ' +
    'Тексти взято з zakon.rada.gov.ua у чинній на день збірки редакції.'));
  wrapEl.appendChild(head);

  for (const kind of KIND_ORDER) {
    const list = ids.filter(k => LAW.acts[k].kind === kind);
    if (!list.length) continue;
    const g = el('div', 'group');
    const gh = el('div', 'group-head');
    gh.appendChild(el('div', 'group-name', kind === 'конвенція' ? 'Міжнародні договори'
      : kind === 'кодекс' ? 'Кодекси' : kind === 'закон' ? 'Закони'
      : kind === 'постанова' ? 'Акти Кабінету Міністрів' : 'Накази міністерств'));
    gh.appendChild(el('div', 'group-rule'));
    g.appendChild(gh);
    wrapEl.appendChild(g);
    const grid = el('div', 'ov-grid');
    for (const k of list) {
      const a = LAW.acts[k];
      const card = el('button', 'ov-card');
      card.type = 'button';
      card.appendChild(el('div', 'ov-k', a.abbr));
      card.appendChild(put('div', 'ov-t', a.short));
      card.appendChild(put('div', 'ov-s', a.ref));
      card.appendChild(el('div', 'ov-b', plural(a.order.length, UNITS)));
      card.addEventListener('click', () => openAct(k));
      grid.appendChild(card);
    }
    wrapEl.appendChild(grid);
  }
  return wrapEl;
}

function openAct(id) {
  const act = LAW.acts[id];
  if (!act) return;
  openDrawer('Зміст акта · ' + act.ref, act.full, body => {
    const list = el('div', 'toc');
    for (const num of act.order) {
      const u = act.units[num];
      const b = el('button', 'toc-i');
      b.type = 'button';
      b.appendChild(el('span', 'toc-n', unitLabel(act, num)));
      b.appendChild(el('span', 'toc-t', u.title || ''));
      b.addEventListener('click', () => openSource([{ actId: id, act, num }]));
      list.appendChild(b);
    }
    body.appendChild(list);
    const a = el('a', 'dr-link', 'Відкрити акт на zakon.rada.gov.ua →');
    a.href = act.url;
    a.target = '_blank';
    a.rel = 'noopener';
    body.appendChild(a);
  });
}

/* ── Пошук ─────────────────────────────────────────────── */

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
  DATA.chapters.forEach((c, i) => add(c, { kind: 'chapter', idx: i, n: c.n, label: 'Глава ' + c.n + ' · ' + plain(c.title) }));
  DATA.summaries.forEach((s, i) => add(s, { kind: 'summary', idx: i, label: 'Наскрізне · ' + plain(s.title) }));
  INDEX.forEach(r => { r.low = r.text.toLowerCase(); r.lowTitle = plain(r.title).toLowerCase(); });
}

function runSearch(q) {
  state.q = q;
  const n = q.trim().toLowerCase();
  if (n.length < 2) { state.results = []; render(); return; }
  const out = [];
  for (const r of INDEX) {
    const at = r.low.indexOf(n);
    if (at < 0) continue;
    out.push({ r, at, score: (r.lowTitle.indexOf(n) >= 0 ? 0 : 1) });
    if (out.length >= 200) break;
  }
  out.sort((a, b) => a.score - b.score);
  state.results = out;
  render();
}

function pageSearch() {
  const wrapEl = el('div', 'wrap');
  const q = state.q.trim();
  wrapEl.appendChild(el('div', 'res-count', state.results.length
    ? (state.results.length >= 200 ? '200+ блоків' : plural(state.results.length, BLOCKS)) + ' зі словом «' + q + '»'
    : 'Нічого не знайдено за «' + q + '»'));
  for (const { r, at } of state.results) {
    const btn = el('button', 'res');
    btn.type = 'button';
    btn.appendChild(el('div', 'res-path', r.ctx.label + '  ›  ' + r.group + '  ·  ' + r.kind));
    const t = el('div', 'res-t');
    t.appendChild(mark(r.title));
    btn.appendChild(t);
    const from = Math.max(0, at - 90), to = Math.min(r.text.length, at + q.length + 130);
    const sn = el('div', 'res-s');
    sn.appendChild(document.createTextNode((from > 0 ? '…' : '') + r.text.slice(from, at)));
    const hit = el('span', 'hit');
    hit.textContent = r.text.slice(at, at + q.length);
    sn.appendChild(hit);
    sn.appendChild(document.createTextNode(r.text.slice(at + q.length, to) + (to < r.text.length ? '…' : '')));
    btn.appendChild(sn);
    btn.addEventListener('click', () => {
      const target = r.ctx.kind === 'chapter'
        ? { view: 'chapter', ch: r.ctx.idx }
        : { view: 'summary', sum: r.ctx.idx };
      target.focus = (r.ctx.kind === 'chapter' ? 'ch' + DATA.chapters[r.ctx.idx].n : 'sum' + r.ctx.idx) + '-b' + r.i;
      document.getElementById('search').value = '';
      state.q = ''; state.results = [];
      go(target);
    });
    wrapEl.appendChild(btn);
  }
  return wrapEl;
}

/* ── Навігація ─────────────────────────────────────────── */

function go(next) {
  Object.assign(state, next);
  state.view = next.view;
  const hash = next.view === 'chapter' ? '#ch' + DATA.chapters[state.ch].n
    : next.view === 'summary' ? '#' + DATA.summaries[state.sum].id
    : next.view === 'acts' ? '#акти' : '#огляд';
  if (decodeURIComponent(location.hash) !== hash) {
    try {
      history.replaceState(null, '', hash);
    } catch (e) {
      // сторінку відкрито як файл: міняти адресу не можна, ставимо лише якір
      hashLock = true;
      location.hash = hash;
      setTimeout(() => { hashLock = false; }, 0);
    }
  }
  render();
  const sheet = document.getElementById('sheet');
  sheet.scrollTop = 0;
  if (next.focus) {
    const t = document.getElementById(next.focus);
    if (t) {
      t.scrollIntoView({ block: 'start' });
      t.classList.add('flash');
      setTimeout(() => t.classList.remove('flash'), 1400);
    }
  }
}

function renderSide() {
  const side = document.getElementById('side');
  side.textContent = '';

  const ov = el('button', 'nav-item' + (state.view === 'overview' ? ' sel' : ''));
  ov.type = 'button';
  ov.appendChild(el('span', 'nav-n', '◈'));
  ov.appendChild(el('span', 'nav-t', 'Огляд атласу'));
  ov.addEventListener('click', () => go({ view: 'overview' }));
  side.appendChild(el('div', 'side-head first', 'Атлас'));
  side.appendChild(ov);

  const ac = el('button', 'nav-item' + (state.view === 'acts' ? ' sel' : ''));
  ac.type = 'button';
  ac.appendChild(el('span', 'nav-n', '§'));
  ac.appendChild(el('span', 'nav-t', 'Реєстр актів'));
  ac.appendChild(el('span', 'nav-b', String(LAW ? Object.keys(LAW.acts).length : 0)));
  ac.addEventListener('click', () => go({ view: 'acts' }));
  side.appendChild(ac);

  side.appendChild(el('div', 'side-head', 'Наскрізні розділи'));
  DATA.summaries.forEach((s, i) => {
    const b = el('button', 'nav-item' + (state.view === 'summary' && state.sum === i ? ' sel' : ''));
    b.type = 'button';
    b.appendChild(el('span', 'nav-n', '≡'));
    b.appendChild(put('span', 'nav-t', s.title));
    b.appendChild(el('span', 'nav-b', String(s.blocks.length)));
    b.addEventListener('click', () => go({ view: 'summary', sum: i }));
    side.appendChild(b);
  });

  side.appendChild(el('div', 'side-head', 'Глави за рівнями'));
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
      const b = el('button', 'nav-item' + (state.view === 'chapter' && state.ch === i ? ' sel' : ''));
      b.type = 'button';
      b.appendChild(el('span', 'nav-n', String(c.n)));
      b.appendChild(put('span', 'nav-t', c.title));
      b.appendChild(el('span', 'nav-b', String(c.blocks.length)));
      b.addEventListener('click', () => go({ view: 'chapter', ch: i }));
      g.appendChild(b);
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
  if (state.view === 'acts') { sheet.appendChild(pageActs()); return; }
  if (state.view === 'summary') {
    const s = DATA.summaries[state.sum];
    sheet.appendChild(pageSheet(s, {
      kind: 'summary', key: 'sum' + state.sum,
      kicker: 'Наскрізний розділ · усе право',
      meta: plural(s.blocks.length, BLOCKS)
    }));
    return;
  }
  const c = DATA.chapters[state.ch];
  sheet.appendChild(pageSheet(c, {
    kind: 'chapter', key: 'ch' + c.n, n: c.n,
    kicker: 'Глава ' + c.n + ' · рівень ' + (c.level + 1) + ' · ' + DATA.levels[c.level].name,
    orig: c.acts || '',
    meta: plural(c.blocks.length, BLOCKS)
  }));
}

/* ── Запуск ────────────────────────────────────────────── */

function fromHash() {
  const h = decodeURIComponent(location.hash.replace(/^#/, ''));
  if (!h) return;
  if (h === 'акти') { state.view = 'acts'; return; }
  const m = h.match(/^ch(\d+)$/);
  if (m) {
    const i = DATA.chapters.findIndex(c => c.n === Number(m[1]));
    if (i >= 0) { state.view = 'chapter'; state.ch = i; return; }
  }
  const si = DATA.summaries.findIndex(s => s.id === h);
  if (si >= 0) { state.view = 'summary'; state.sum = si; }
}

function init() {
  DATA = window.ATLAS_DATA;
  LAW = window.LAW_DATA || { acts: {} };
  if (!DATA) {
    document.getElementById('sheet').appendChild(el('div', 'loading', 'Не знайдено atlas-data.js'));
    return;
  }
  buildIndex();
  fromHash();
  const s = document.getElementById('search');
  s.addEventListener('input', e => runSearch(e.target.value));
  s.addEventListener('keydown', e => { if (e.key === 'Escape') { s.value = ''; runSearch(''); s.blur(); } });
  document.addEventListener('keydown', e => {
    if (e.key === '/' && document.activeElement !== s) { e.preventDefault(); s.focus(); }
  });
  document.getElementById('brand').addEventListener('click', () => go({ view: 'overview' }));
  window.addEventListener('hashchange', () => { if (hashLock) return; fromHash(); render(); });
  render();
}

window.__atlas = { state, render, go, runSearch, openAct };
init();
