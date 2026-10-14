/* NPT-Navigator — походження та статус перевірки полів.
 *
 * Чиста логіка без DOM: дзеркалить правила scripts/quality_audit.py
 * (HIGH_RISK_FIELDS, mapping_covers, is_precise_mapping, checked_sources_for,
 * normalize_json, cross_taper_template_key), щоб інтерфейс показував той самий
 * статус доказовості, що й аудит.
 *
 * Рівні для поля картки:
 *   checked  — є mapping з evidence_checked: true на джерело з реєстру
 *              (звірено конкретне поле, НЕ експертний review усієї картки);
 *   precise  — є точний локатор (URL / sections / chapter+pages), але не звірено;
 *   generic  — лише категорія _field_sources (guideline/mixed/synthesis/…);
 *   none     — джерело для поля не вказане.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.NPT_EVIDENCE = api;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  /* Ті самі поля, що аудит вважає high-risk. */
  var HIGH_RISK_FIELDS = [
    "dosing",
    "dosing.max",
    "safety.pregnancy",
    "safety.children",
    "contraindications",
    "interactions",
    "monitoring",
    "cross_taper",
  ];

  var GENERIC_SOURCE_KINDS = {
    guideline: "гайдлайн (без версії)",
    prescribing_info: "інструкція до препарату",
    mixed: "змішане",
    synthesis: "клінічний синтез",
    textbook: "підручник",
  };

  function normalizeJson(value) {
    if (value === null || typeof value !== "object") return JSON.stringify(value);
    if (Array.isArray(value)) return "[" + value.map(normalizeJson).join(",") + "]";
    var keys = Object.keys(value).sort();
    return (
      "{" +
      keys
        .map(function (k) {
          return JSON.stringify(k) + ":" + normalizeJson(value[k]);
        })
        .join(",") +
      "}"
    );
  }

  /* Поле джерела покриває запитане поле, якщо збігається або є його предком/нащадком. */
  function mappingCovers(mappingField, requestedField) {
    return (
      mappingField === requestedField ||
      mappingField.indexOf(requestedField + ".") === 0 ||
      requestedField.indexOf(mappingField + ".") === 0
    );
  }

  function isPreciseMapping(mapping, sourceIndex) {
    if (!mapping || !sourceIndex[mapping.source_id]) return false;
    var loc = mapping.locator || {};
    return Boolean(loc.url || (loc.sections && loc.sections.length) || (loc.chapter && loc.pages));
  }

  function sourceIndex(sources) {
    var idx = {};
    (sources || []).forEach(function (s) {
      if (s && s.source_id) idx[s.source_id] = s;
    });
    return idx;
  }

  function rootField(field) {
    return field.split(".")[0];
  }

  /* Статус доказовості одного поля картки. */
  function fieldEvidence(entry, field, idx) {
    idx = idx || {};
    var mappings = [];
    (entry._provenance || []).forEach(function (m) {
      var fields = m.fields || [];
      var covers = fields.some(function (f) {
        return mappingCovers(f, field);
      });
      if (!covers) return;
      /* Джерело поза реєстром показати нічим — validate.py такого не пропускає. */
      if (!idx[m.source_id]) return;
      mappings.push({
        source: idx[m.source_id],
        sourceId: m.source_id,
        locator: m.locator || {},
        checked: Boolean(m.evidence_checked),
        checkedAt: m.checked_at || null,
        precise: isPreciseMapping(m, idx),
        note: m.note || "",
      });
    });

    var checked = mappings.some(function (m) {
      return m.checked;
    });
    var precise = mappings.some(function (m) {
      return m.precise;
    });
    var legacy = (entry._field_sources || {})[rootField(field)] || null;

    var level = "none";
    if (checked) level = "checked";
    else if (precise) level = "precise";
    else if (legacy || mappings.length) level = "generic";

    return {
      field: field,
      level: level,
      legacy: legacy,
      legacyLabel: legacy ? GENERIC_SOURCE_KINDS[legacy] || legacy : null,
      mappings: mappings,
      highRisk: HIGH_RISK_FIELDS.indexOf(field) >= 0,
    };
  }

  /* High-risk поля так, як їх рахує scripts/quality_audit.py: лише для drug-карток,
   * а «interactions» — лише коли є критична взаємодія (в аудиті label critical_ddi). */
  function auditHighRiskFields(entry) {
    if (entry.type !== "drug") return [];
    return HIGH_RISK_FIELDS.filter(function (field) {
      if (field === "interactions") {
        return (entry.interactions || []).some(function (item) {
          return item.severity === "critical";
        });
      }
      return hasPath(entry, field);
    });
  }

  /* Зведення по high-risk полях картки. Набір полів — той самий, що в аудиті,
   * інакше «звірено N з M» на картці не сходилося б із цифрою на стартовому екрані. */
  function entryEvidence(entry, idx) {
    var rows = auditHighRiskFields(entry).map(function (f) {
      return fieldEvidence(entry, f, idx);
    });
    return {
      fields: rows,
      total: rows.length,
      checked: rows.filter(function (r) {
        return r.level === "checked";
      }).length,
      unchecked: rows.filter(function (r) {
        return r.level !== "checked";
      }).length,
    };
  }

  function hasPath(entry, path) {
    var value = entry;
    var parts = path.split(".");
    for (var i = 0; i < parts.length; i++) {
      if (!value || typeof value !== "object" || !(parts[i] in value)) return false;
      value = value[parts[i]];
    }
    if (value === null || value === undefined) return false;
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === "object") return Object.keys(value).length > 0;
    return true;
  }

  /* Групи препаратів з ідентичною схемою cross-taper (як exact_duplicate в аудиті). */
  function crossTaperGroups(drugs) {
    var byKey = {};
    drugs.forEach(function (d) {
      if (!d.cross_taper) return;
      var key = normalizeJson(d.cross_taper);
      (byKey[key] = byKey[key] || []).push(d.id);
    });
    var result = {};
    Object.keys(byKey).forEach(function (key) {
      var members = byKey[key];
      members.forEach(function (id) {
        result[id] = {
          groupSize: members.length,
          members: members.filter(function (m) {
            return m !== id;
          }),
        };
      });
    });
    return result;
  }

  /* Чесний стан корпусу для стартового екрана. */
  function corpusStatus(entries, idx) {
    entries = entries || [];
    var drugs = entries.filter(function (e) {
      return e.type === "drug";
    });
    var status = { stub: 0, draft: 0, reviewed: 0, ready: 0 };
    entries.forEach(function (e) {
      if (e.status in status) status[e.status] += 1;
    });

    var highRiskTotal = 0;
    var highRiskChecked = 0;
    var entriesWithChecked = 0;
    var withoutPreciseSource = 0;

    entries.forEach(function (e) {
      var ev = entryEvidence(e, idx);
      highRiskTotal += ev.total;
      highRiskChecked += ev.checked;
      if (ev.checked > 0) entriesWithChecked += 1;
      var anyPrecise = (e._provenance || []).some(function (m) {
        return isPreciseMapping(m, idx || {});
      });
      if (!anyPrecise) withoutPreciseSource += 1;
    });

    return {
      entries: entries.length,
      drugs: drugs.length,
      concepts: entries.length - drugs.length,
      status: status,
      highRiskTotal: highRiskTotal,
      highRiskChecked: highRiskChecked,
      highRiskUnchecked: highRiskTotal - highRiskChecked,
      entriesWithChecked: entriesWithChecked,
      withoutPreciseSource: withoutPreciseSource,
    };
  }

  return {
    HIGH_RISK_FIELDS: HIGH_RISK_FIELDS,
    GENERIC_SOURCE_KINDS: GENERIC_SOURCE_KINDS,
    normalizeJson: normalizeJson,
    mappingCovers: mappingCovers,
    isPreciseMapping: isPreciseMapping,
    sourceIndex: sourceIndex,
    hasPath: hasPath,
    auditHighRiskFields: auditHighRiskFields,
    fieldEvidence: fieldEvidence,
    entryEvidence: entryEvidence,
    crossTaperGroups: crossTaperGroups,
    corpusStatus: corpusStatus,
  };
});
