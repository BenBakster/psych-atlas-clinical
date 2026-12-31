#!/usr/bin/env node
/**
 * Deterministic generator for PSYCH ATLAS standalone portal:
 *  1. search-index.js   — unified cross-module search index (works over http:// AND file://)
 *  2. offline-assets.js — exact asset manifest for Service Worker & 1-click offline caching
 *
 * Zero external dependencies (Node.js built-ins only).
 */
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const LIB = path.join(ROOT, "library");

function loadBrowserScript(relPath) {
  const full = path.join(LIB, relPath);
  const code = fs.readFileSync(full, "utf8").replace(/^\uFEFF/, "");
  const sandbox = { window: {} };
  sandbox.self = sandbox.window;
  vm.runInNewContext(code, sandbox, { filename: relPath });
  return sandbox.window;
}

function cleanText(val, maxLen = 280) {
  if (!val) return "";
  const flat = Array.isArray(val) ? val.map((x) => cleanText(x, 120)).join(" ")
    : typeof val === "object" ? Object.values(val).map((x) => cleanText(x, 80)).join(" ")
    : String(val);
  const s = flat.replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  return s.length > maxLen ? s.slice(0, maxLen - 1).trimEnd() + "…" : s;
}

function collectBlockText(block, maxLen = 220) {
  const parts = [];
  if (block.title) parts.push(block.title);
  if (block.group) parts.push(block.group);
  if (block.note) parts.push(block.note);
  if (block.text) parts.push(block.text);
  if (Array.isArray(block.items)) {
    for (const it of block.items.slice(0, 8)) {
      if (typeof it === "string") parts.push(it);
      else if (it && typeof it === "object") {
        parts.push(it.term || "", it.label || "", it.title || "", it.value || "");
      }
    }
  }
  if (Array.isArray(block.rows)) {
    for (const row of block.rows.slice(0, 6)) {
      if (Array.isArray(row)) parts.push(row.slice(0, 2).join(" "));
    }
  }
  if (Array.isArray(block.nodes)) {
    for (const n of block.nodes.slice(0, 8)) {
      parts.push(n.label || n.title || n.text || "");
    }
  }
  return cleanText(parts.join(" · "), maxLen);
}

const items = [];
const perModule = {};

function pushItem(rec) {
  items.push(rec);
  perModule[rec.m] = (perModule[rec.m] || 0) + 1;
}

// 1. NPT Navigator (214 entries: 126 drugs + 88 concepts)
{
  const db = loadBrowserScript("npt/database.js").NPT_DB;
  const partMap = Object.fromEntries((db.parts || []).map((p) => [p.id, p]));
  for (const e of db.entries || []) {
    if (e.type === "drug") {
      const titleUk = e.name_uk || e.title_uk || e.id;
      const titleEn = e.name_en || e.title_en || "";
      const title = titleEn && titleEn.toLowerCase() !== titleUk.toLowerCase()
        ? `${titleUk} (${titleEn})`
        : titleUk;
      const cls = cleanText(e.class || e.class_en || "Препарат", 90);
      const kw = cleanText([
        e.id, titleUk, titleEn, e.class, e.class_en,
        e.mechanism, e.indications, e.comparison_tags, e.monitoring
      ], 260);
      pushItem({
        m: "npt",
        h: e.id,
        t: title,
        s: `Препарат · ${cls}`,
        k: kw,
      });
    } else {
      const part = partMap[e._part];
      const titleUk = e.title_uk || e.name_uk || e.id;
      const titleEn = e.title_en || "";
      const kw = cleanText([
        e.id, titleUk, titleEn, e.summary, e.key_points, part?.title_uk
      ], 240);
      pushItem({
        m: "npt",
        h: e.id,
        t: titleUk,
        s: `Раздел NPT · ${part ? part.title_uk : "Теория"}`,
        k: kw,
      });
    }
  }
}

// 2. Psych Encyclopaedia (186 entries)
{
  const list = loadBrowserScript("encyclopaedia/database.js").PSYCH_DATABASE || [];
  for (const e of list) {
    const typeLabels = {
      matrix: "Алгоритм", table: "Таблица", flowchart: "Схема",
      calculator: "Калькулятор", checklist: "Чек-лист", text: "Статья"
    };
    const kw = cleanText([
      e.id, e.cmd_alias, e.category, ...(e.tags || []), e.description
    ], 250);
    pushItem({
      m: "encyclopaedia",
      h: e.id,
      t: e.title,
      s: `${e.category} · ${typeLabels[e.type] || e.type}`,
      k: kw,
    });
  }
}

// 3. Psychopathology (15 chapters + block-level anchors + 3 cross-cutting summaries)
{
  const data = loadBrowserScript("psychopathology/atlas-data.js").ATLAS_DATA;
  for (const ch of data.chapters || []) {
    const chKey = `ch${ch.n}`;
    const chTitle = ch.titleRu || ch.title;
    const blockTitles = (ch.blocks || []).map((b) => b.title).filter(Boolean).slice(0, 8);
    pushItem({
      m: "psychopathology",
      h: chKey,
      t: `Гл. ${ch.n}. ${chTitle}`,
      s: `Психопатология · ${data.levels?.[ch.level]?.name || "Глава"}`,
      k: cleanText([ch.summary, ...blockTitles], 260),
    });
    // Index distinct named blocks with exact #chN-bI anchor
    const seenBlockTitles = new Set([chTitle.toLowerCase()]);
    (ch.blocks || []).forEach((b, bi) => {
      if (!b.title) return;
      const norm = b.title.trim().toLowerCase();
      if (seenBlockTitles.has(norm)) return;
      seenBlockTitles.add(norm);
      pushItem({
        m: "psychopathology",
        h: `${chKey}-b${bi}`,
        t: b.title,
        s: `Гл. ${ch.n} · ${chTitle}`,
        k: collectBlockText(b, 200),
      });
    });
  }
  for (const [si, sum] of (data.summaries || []).entries()) {
    const key = sum.id || `sum${si}`;
    pushItem({
      m: "psychopathology",
      h: key,
      t: sum.title,
      s: "Психопатология · Сквозной раздел",
      k: cleanText([sum.summary, ...(sum.blocks || []).map((b) => b.title).slice(0, 10)], 240),
    });
  }
}

// 4. Law Ukraine (44 chapters + acts + key block topics)
{
  const data = loadBrowserScript("law-ukraine/atlas-data.js").ATLAS_DATA;
  for (const ch of data.chapters || []) {
    const blockTitles = (ch.blocks || []).map((b) => b.title).filter(Boolean);
    pushItem({
      m: "law-ukraine",
      h: `ch${ch.n}`,
      t: `Гл. ${ch.n}. ${ch.title}`,
      s: cleanText(ch.acts || data.levels?.[ch.level]?.name || "Право України", 90),
      k: cleanText([ch.acts, ch.summary, ...blockTitles.slice(0, 6)], 280),
    });
  }
}

// 5. Addiction Clinical Atlas (16 chapters/maps)
{
  const data = loadBrowserScript("addiction/atlas-data.js").ATLAS_DATA;
  (data.chapters || []).forEach((ch, idx) => {
    const label = ch.crosscut ? `Карта ${ch.n - 12}` : `Розділ ${ch.n}`;
    const blockTitles = (ch.blocks || []).map((b) => b.title).filter(Boolean);
    pushItem({
      m: "addiction",
      h: `m${idx}`,
      t: `${label}. ${ch.title}`,
      s: `Атлас залежностей · стор. ${ch.page}–${ch.end}`,
      k: cleanText([ch.summary, ...blockTitles.slice(0, 8)], 260),
    });
  });
}

// 6. Contour Psychiatry (6 PTSD contours × 5 layers)
{
  const data = loadBrowserScript("contour-psychiatry/atlas-data.js").CONTOUR_ATLAS_DATA;
  for (const c of data.contours || []) {
    const layerSnippets = Object.values(c.layers || {}).map((l) =>
      cleanText([l.title, l.lead, l.summary, ...(l.items || []).map((x) => x.label || x.title || x.text || "")], 90)
    );
    pushItem({
      m: "contour-psychiatry",
      h: c.id,
      t: `${c.number}. ${c.title}`,
      s: "Контурная психиатрия · ПТСР · 5 слоёв",
      k: cleanText([c.summary, ...(c.tags || []), ...layerSnippets], 280),
    });
  }
}

// 7–11. Standard Atlas Modules (Neuroscience, Psychedelic Neurobiology, Phenomenology, Religion & Health, Religion & Mental Health)
const ATLAS_MODULES = [
  ["neuroscience", "Атлас нейронаук (Purves)"],
  ["psychedelic-neurobiology", "Психоделическая нейробиология"],
  ["phenomenology", "Феноменология опыта"],
  ["religion-health", "Религия и здоровье"],
  ["religion-mental-health", "Религия и психика"],
];

for (const [slug, label] of ATLAS_MODULES) {
  const data = loadBrowserScript(`${slug}/atlas-data.js`).ATLAS_DATA;
  for (const ch of data.chapters || []) {
    const titleRu = ch.titleRu || ch.title;
    const orig = ch.title && ch.title !== titleRu ? ch.title : "";
    const blockTitles = (ch.blocks || []).map((b) => b.title).filter(Boolean).slice(0, 6);
    pushItem({
      m: slug,
      h: `ch${ch.n}`,
      t: `Гл. ${ch.n}. ${titleRu}`,
      s: `${label}${data.levels?.[ch.level]?.name ? " · " + data.levels[ch.level].name : ""}`,
      k: cleanText([orig, ch.authors, ch.summary, ...blockTitles], 260),
    });
  }
}

// 12. Depth Explorer (14 English full-text chapters)
{
  const book = loadBrowserScript("depth-explorer/book.js").BOOK_DATA;
  for (const ch of book.chapters || []) {
    const secTitles = (ch.sections || []).map((s) => s.title).filter((t) => t && t !== "References").slice(0, 6);
    pushItem({
      m: "depth-explorer",
      h: `ch${ch.n}`,
      t: `Ch. ${ch.n}. ${ch.title}`,
      s: `Depth Explorer · ${book.levels?.[ch.level]?.name || "Full Text"}`,
      k: cleanText([ch.authors, ...(ch.keywords || []), ch.abstract, ...secTitles], 260),
    });
  }
}

const payload = {
  generatedAt: new Date().toISOString().slice(0, 10),
  total: items.length,
  perModule,
  items,
};

const indexOut = path.join(ROOT, "search-index.js");
fs.writeFileSync(
  indexOut,
  `/* Auto-generated by scripts/build_search_index.mjs — ${items.length} indexed records across 12 modules */\nwindow.PSYCH_ATLAS_INDEX = ${JSON.stringify(payload)};\n`,
  "utf8"
);

// Build exact offline asset list for Service Worker + 1-click Offline Cache
const offlineFiles = [];
let totalBytes = 0;

function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name.startsWith(".") || ent.name === "scripts" || ent.name === "README.md" || ent.name === "sw.js") continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walk(full);
    } else if (ent.isFile()) {
      const rel = path.relative(ROOT, full).split(path.sep).join("/");
      const sz = fs.statSync(full).size;
      offlineFiles.push(rel);
      totalBytes += sz;
    }
  }
}
walk(ROOT);
offlineFiles.sort();

const offlineOut = path.join(ROOT, "offline-assets.js");
const manifestObj = {
  version: "psych-atlas-v2.0",
  count: offlineFiles.length,
  totalMB: Number((totalBytes / (1024 * 1024)).toFixed(1)),
  assets: offlineFiles,
};
fs.writeFileSync(
  offlineOut,
  `/* Auto-generated by scripts/build_search_index.mjs */\nself.PSYCH_ATLAS_OFFLINE = ${JSON.stringify(manifestObj)};\n`,
  "utf8"
);

console.log(`INDEX BUILT: ${items.length} records -> search-index.js (${(fs.statSync(indexOut).size / 1024).toFixed(1)} KB)`);
console.log("PER MODULE:", perModule);
console.log(`OFFLINE MANIFEST: ${offlineFiles.length} files (${manifestObj.totalMB} MB) -> offline-assets.js`);
