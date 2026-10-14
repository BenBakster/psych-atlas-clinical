/* NPT-Navigator — допоміжна клінічна логіка інструментів (без DOM).
 *
 * Тут немає жодного медичного знання «від себе»: усе виводиться з полів,
 * які вже є в data/. Тексти показуються дослівно; ця логіка лише групує їх.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.NPT_CLINICAL = api;
})(typeof self !== "undefined" ? self : globalThis, function () {
  "use strict";

  /* ── Взаємодії ─────────────────────────────────────────────
   * Схема допускає mild | moderate | major | critical.
   * Групування для інтерфейсу: критичні / значимі / інформаційні.
   */
  var DDI_BUCKETS = {
    critical: "critical",
    major: "significant",
    moderate: "significant",
    mild: "info",
  };

  function ddiBucket(severity) {
    return DDI_BUCKETS[severity] || "info";
  }

  var DDI_ORDER = { critical: 0, major: 1, moderate: 2, mild: 3 };

  function ddiSortKey(severity) {
    return severity in DDI_ORDER ? DDI_ORDER[severity] : 4;
  }

  /* Ризик подовження QT за побічними ефектами картки. Латиничне «QT» у назвах
   * зустрічається і як «QTc», і як «подовження QRS, QT» — шукаємо обидва. */
  function hasQtRisk(entry) {
    return (entry.side_effects || []).some(function (se) {
      return /qt/i.test(se.name || "");
    });
  }

  /* `risk` у вихідних картках є редакційною міткою, а не висновком про
   * безпечність. Якщо в примітці є пряма заборона/непридатність, текст має
   * пріоритет над міткою, щоб `low` не перетворився на зелене «безпечно». */
  var RE_SAFETY_AVOID = /протипоказ|заборон|не\s+застосов|не\s+рекоменд|уникат|avoid/i;

  function safetyPresentation(safety) {
    var item = safety || {};
    var risk = item.risk || "";
    var note = item.note || "";
    if (RE_SAFETY_AVOID.test(note)) {
      return { bucket: "avoid", kind: "crit", label: "не застосовувати (за приміткою)" };
    }
    if (risk === "contraindicated" || risk === "high") {
      return { bucket: "avoid", kind: "crit", label: risk === "contraindicated" ? "протипоказано" : "високий" };
    }
    if (risk === "low") {
      return { bucket: "limited", kind: "warn", label: "низький · чернетка" };
    }
    return { bucket: "caution", kind: "warn", label: risk === "moderate" ? "помірний" : "потребує перевірки" };
  }

  /* ── Моніторинг: розкладка «до початку → ранній → підтримувальний» ──
   *
   * `frequency` у даних — вільний текст. Розподіл орієнтовний, тому кожен
   * етап показує формулювання дослівно, нічого не переписуючи.
   */
  var RE_AS_NEEDED = /при появі|при симптом|за клінічними показанн|при зміні дози|при підозр|при потреб/i;
  var RE_BASELINE = /перед початком|базов/i;
  var RE_EARLY = /перші|титрац|через \d|стабільної дози|на початку|перший місяць/i;
  var RE_MAINT = /щорічн|кожн|регулярн|щомісяц|раз на|візит|щокварт|щотижн/i;
  var RE_BASELINE_PREFIX = /^\s*перед початком\s*(?:та|і|,)?\s*/i;

  function hasSchedule(text) {
    return RE_AS_NEEDED.test(text) || RE_EARLY.test(text) || RE_MAINT.test(text);
  }

  function monitoringStages(item) {
    var stages = { baseline: [], early: [], maintenance: [], asNeeded: [] };
    if (item.baseline) stages.baseline.push("перед початком");

    var text = (item.frequency || "").trim();
    if (!text) return stages;

    /* «…, далі щорічно» — те, що після «далі», завжди підтримувальний етап,
     * а голова фрази тоді описує ранішу фазу. */
    var chunks = text.split(/\s*,?\s+далі\s+/i);
    var head = chunks[0];
    var wasSplit = chunks.length > 1;
    chunks.slice(1).forEach(function (chunk) {
      if (chunk) stages.maintenance.push(chunk);
    });

    /* Якщо фраза починається з «перед початком», базовий етап отримує її текст,
     * а класифікується лише залишок — інакше уточнення на кшталт
     * «перед початком (виключити AV-блокаду)» просто зникало б. */
    if (RE_BASELINE.test(head)) {
      var rest = RE_BASELINE_PREFIX.test(head) ? head.replace(RE_BASELINE_PREFIX, "").trim() : "";
      if (!rest || !hasSchedule(rest)) {
        setBaseline(stages, head);
        return stages;
      }
      setBaseline(stages, "перед початком");
      head = rest;
    }

    /* Подія («при появі симптомів») — не етап розкладу, тому виключно asNeeded. */
    if (RE_AS_NEEDED.test(head)) {
      stages.asNeeded.push(head);
      return stages;
    }

    if (RE_EARLY.test(head)) stages.early.push(head);
    else stages[wasSplit ? "early" : "maintenance"].push(head);

    return stages;
  }

  /* Базовий етап показує формулювання з даних, а не синтетичне «перед початком». */
  function setBaseline(stages, text) {
    stages.baseline = [text];
  }

  /* Список тестів для кожного етапу: [{test, text, critical, item}] */
  function monitoringPlan(monitoring) {
    var plan = { baseline: [], early: [], maintenance: [], asNeeded: [] };
    (monitoring || []).forEach(function (item) {
      var stages = monitoringStages(item);
      Object.keys(plan).forEach(function (stage) {
        stages[stage].forEach(function (text) {
          plan[stage].push({
            test: item.test || "",
            text: text,
            critical: item.critical || "",
            baseline: Boolean(item.baseline),
          });
        });
      });
    });
    return plan;
  }

  /* ── Еквівалентні дози ─────────────────────────────────────
   * Підстава розрахунку показується явно: препарат-референт, коефіцієнт
   * картки і те, що коефіцієнти взяті з `equivalence` (категорія mixed),
   * а не звірені з першоджерелом.
   */
  var EQUIVALENCE_BASIS = {
    cpz: {
      label: "Хлорпромазинові еквіваленти (антипсихотики)",
      reference: "хлорпромазин 100 мг/добу",
      unit: "мг CPZ-екв.",
    },
    diazepam: {
      label: "Діазепамові еквіваленти (бензодіазепіни)",
      reference: "діазепам 10 мг/добу",
      unit: "мг DZP-екв.",
    },
    imipramine: {
      label: "Іміпрамінові еквіваленти (антидепресанти)",
      reference: "іміпрамін 100 мг/добу",
      unit: "мг IMI-екв.",
    },
  };

  function equivalenceBasis(type) {
    return EQUIVALENCE_BASIS[type] || { label: type, reference: type, unit: "мг" };
  }

  /* Перерахунок: доза → референтні одиниці → доза іншого препарату. */
  function convertDose(dose, fromCoefficient, toCoefficient) {
    if (!isFinite(dose) || !fromCoefficient || !toCoefficient) return null;
    return (dose * fromCoefficient) / toCoefficient;
  }

  return {
    ddiBucket: ddiBucket,
    ddiSortKey: ddiSortKey,
    hasQtRisk: hasQtRisk,
    safetyPresentation: safetyPresentation,
    monitoringStages: monitoringStages,
    monitoringPlan: monitoringPlan,
    equivalenceBasis: equivalenceBasis,
    convertDose: convertDose,
  };
});
