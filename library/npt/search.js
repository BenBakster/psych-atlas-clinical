/* NPT-Navigator — пошук по картках.
 *
 * Чиста логіка без DOM. Індексуються ЛИШЕ поля, які реально є в data/:
 * назва (укр/англ), id, клас, comparison_tags, а також текст картки — показання,
 * механізм, summary, key_points, діагноз алгоритму, побічні ефекти,
 * протипоказання, взаємодії, моніторинг (включно з критичними значеннями),
 * нотатки щодо особливих популяцій і корекції дози. Синоніми та торгові назви
 * не вигадуються: якщо їх немає в даних, вони не знайдуться (це обмеження бази).
 *
 * Правила ранжування: точний збіг назви > початок слова в назві > входження
 * в назву > клас > теги > текст картки. Кілька слів працюють як «І».
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.NPT_SEARCH = api;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  var SEP = /[^0-9a-zA-Zа-яёіїєґА-ЯЁІЇЄҐ]+/g;

  /* Регістр, «ё»→«е», будь-яка пунктуація/дефіс → пробіл. */
  function normalize(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .toLowerCase()
      .replace(/ё/g, "е")
      .replace(SEP, " ")
      .trim();
  }

  function tokenize(query) {
    var n = normalize(query);
    if (!n) return [];
    return n.split(" ").filter(Boolean);
  }

  function joinValues(values) {
    return values
      .filter(function (v) {
        return v !== null && v !== undefined && v !== "";
      })
      .map(normalize)
      .filter(Boolean)
      .join(" ");
  }

  function titleOf(entry) {
    return entry.type === "drug"
      ? entry.name_uk || entry.title_uk || entry.id
      : entry.title_uk || entry.id;
  }

  function titleEnOf(entry) {
    return entry.type === "drug" ? entry.name_en || entry.title_en || "" : entry.title_en || "";
  }

  /* Ваги полів: [точний збіг, початок слова, входження]. */
  var FIELD_WEIGHTS = {
    name: [1000, 700, 420],
    nameEn: [950, 660, 400],
    id: [900, 620, 380],
    cls: [300, 240, 190],
    tags: [200, 170, 140],
    body: [80, 70, 45],
  };

  var FIELD_LABELS = {
    name: "назва",
    nameEn: "англійська назва",
    id: "ідентифікатор",
    cls: "клас",
    tags: "теги",
    body: "текст картки",
  };

  function buildIndex(entries) {
    return (entries || []).map(function (entry) {
      var bodyParts = [];
      if (entry.mechanism) bodyParts.push(entry.mechanism);
      if (entry.summary) bodyParts.push(entry.summary);
      if (entry.diagnosis_uk) bodyParts.push(entry.diagnosis_uk);
      if (entry.indications) bodyParts.push(entry.indications.join(" "));
      if (entry.key_points) bodyParts.push(entry.key_points.join(" "));
      if (entry.contraindications) bodyParts.push(entry.contraindications.join(" "));
      /* Клінічно найчастіший запит — за ускладненням («гіпонатріємія»,
       * «агранулоцитоз»), тому побічні, взаємодії та моніторинг теж в індексі. */
      if (entry.side_effects) {
        bodyParts.push(entry.side_effects.map(function (se) { return se.name || ""; }).join(" "));
      }
      if (entry.interactions) {
        bodyParts.push(
          entry.interactions
            .map(function (ia) { return (ia.drug || "") + " " + (ia.description || ""); })
            .join(" ")
        );
      }
      if (entry.monitoring) {
        bodyParts.push(
          entry.monitoring
            .map(function (m) { return (m.test || "") + " " + (m.critical || ""); })
            .join(" ")
        );
      }
      if (entry.safety) {
        bodyParts.push(
          Object.keys(entry.safety)
            .map(function (k) { return (entry.safety[k] || {}).note || ""; })
            .join(" ")
        );
      }
      if (entry.dosing && entry.dosing.special) {
        bodyParts.push(
          Object.keys(entry.dosing.special)
            .map(function (k) { return entry.dosing.special[k]; })
            .join(" ")
        );
      }

      return {
        entry: entry,
        title: titleOf(entry),
        fields: {
          name: normalize(titleOf(entry)),
          nameEn: normalize(titleEnOf(entry)),
          id: normalize(entry.id),
          cls: joinValues([entry.class, entry.class_en]),
          tags: joinValues(entry.comparison_tags || []),
          body: joinValues(bodyParts),
        },
      };
    });
  }

  /* Груба нормалізація закінчення: «гіпонатріємія» має знаходити
   * «гіпонатріємії», «серотоніновий» — «серотонінового». Це не стемер, а
   * запасний варіант із заниженою вагою — точний збіг завжди виграє. */
  function stemToken(token) {
    if (token.length < 6) return "";
    var stem = token.replace(/[аеєиіїоуюяйьы]{1,2}$/, "");
    return stem.length >= 4 && stem !== token ? stem : "";
  }

  function fieldScore(text, token, weights) {
    if (!text) return 0;
    if (text === token) return weights[0];
    if ((" " + text).indexOf(" " + token) >= 0) return weights[1];
    if (text.indexOf(token) >= 0) return weights[2];
    var stem = stemToken(token);
    if (stem && text.indexOf(stem) >= 0) return Math.round(weights[2] * 0.8);
    return 0;
  }

  function search(index, query, options) {
    options = options || {};
    var limit = options.limit || 50;
    var tokens = tokenize(query);
    if (!tokens.length) return [];
    var fullQuery = normalize(query);

    var results = [];
    for (var i = 0; i < index.length; i++) {
      var doc = index[i];
      var total = 0;
      var bestField = null;
      var bestFieldScore = -1;
      var allTokensMatched = true;

      for (var t = 0; t < tokens.length; t++) {
        var tokenBest = 0;
        var tokenBestField = null;
        for (var key in FIELD_WEIGHTS) {
          var s = fieldScore(doc.fields[key], tokens[t], FIELD_WEIGHTS[key]);
          if (s > tokenBest) {
            tokenBest = s;
            tokenBestField = key;
          }
        }
        if (tokenBest === 0) {
          allTokensMatched = false;
          break;
        }
        total += tokenBest;
        if (tokenBest > bestFieldScore) {
          bestFieldScore = tokenBest;
          bestField = tokenBestField;
        }
      }
      if (!allTokensMatched) continue;

      /* Бонус за збіг усього запиту з назвою — щоб «літій» не тонув у тексті інших карток. */
      if (doc.fields.name === fullQuery) total += 3000;
      else if (doc.fields.nameEn === fullQuery) total += 2800;
      else if (doc.fields.id === fullQuery) total += 2600;
      else if ((" " + doc.fields.name).indexOf(" " + fullQuery) >= 0) total += 900;

      results.push({
        entry: doc.entry,
        title: doc.title,
        score: total,
        matchedIn: bestField,
        matchedInLabel: FIELD_LABELS[bestField] || bestField,
      });
    }

    results.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      var aDrug = a.entry.type === "drug" ? 0 : 1;
      var bDrug = b.entry.type === "drug" ? 0 : 1;
      if (aDrug !== bDrug) return aDrug - bDrug;
      if (a.title.length !== b.title.length) return a.title.length - b.title.length;
      return a.title.localeCompare(b.title, "uk");
    });

    return results.slice(0, limit);
  }

  return {
    normalize: normalize,
    tokenize: tokenize,
    buildIndex: buildIndex,
    search: search,
    FIELD_LABELS: FIELD_LABELS,
  };
});
