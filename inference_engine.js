/**
 * Mesin Inferensi: Forward Chaining + Certainty Factor.
 *
 * Mesin ini tidak mengandung pengetahuan domain; seluruh aturan dibaca dari basis
 * pengetahuan yang diberikan ke createInferenceEngine(knowledgeBase).
 *
 * Alur forward chaining (data-driven):
 *   1. Fakta gejala dari pengguna dimasukkan ke working memory beserta CF User.
 *   2. Agenda: kumpulkan aturan yang belum terpicu dan SEMUA premisnya sudah
 *      bernilai CF > 0 (fakta gejala atau fakta turunan hasil aturan lain).
 *   3. Picu aturan pada level terendah lebih dulu, supaya fakta turunan sudah
 *      final (semua bukti digabung) sebelum dipakai aturan berikutnya.
 *   4. Ulangi langkah 2-3 sampai tidak ada aturan baru yang dapat terpicu.
 *
 * Rumus Certainty Factor:
 *   CF premis      = min(CF semua premis)              (konjungsi AND)
 *   CF(H,E)        = CF premis x CF pakar              (CF pakar = MB - MD)
 *   CF_combine     = CF_lama + CF(H,E) x (1 - CF_lama) (bukti kedua dan seterusnya)
 */
function createInferenceEngine(knowledgeBase) {
  const DECIMALS = 4;
  const round = (value) => +value.toFixed(DECIMALS);

  const symptomIds = new Set(knowledgeBase.symptoms.map((s) => s.id));
  const derivedIds = new Set(knowledgeBase.derivedFacts.map((d) => d.id));
  const damageIds = new Set(knowledgeBase.damages.map((d) => d.id));
  const rules = knowledgeBase.rules.map((rule) => ({
    ...rule,
    cfExpert: round(rule.mb - rule.md),
  }));

  validateKnowledgeBase();
  const ruleLevels = computeRuleLevels();

  // ---------- Validasi basis pengetahuan (kesalahan developer, dilempar saat dimuat) ----------

  function validateKnowledgeBase() {
    const problems = [];
    const seenRuleIds = new Set();
    rules.forEach((rule) => {
      if (seenRuleIds.has(rule.id)) problems.push(`ID aturan ganda: ${rule.id}`);
      seenRuleIds.add(rule.id);
      if (!rule.premises.length) problems.push(`${rule.id}: premis kosong`);
      rule.premises.forEach((p) => {
        if (!symptomIds.has(p) && !derivedIds.has(p)) problems.push(`${rule.id}: premis tidak dikenal "${p}"`);
      });
      if (!derivedIds.has(rule.conclusion) && !damageIds.has(rule.conclusion)) {
        problems.push(`${rule.id}: kesimpulan tidak dikenal "${rule.conclusion}"`);
      }
      const weightsValid = rule.mb >= 0 && rule.mb <= 1 && rule.md >= 0 && rule.md <= 1 && rule.cfExpert >= 0;
      if (!weightsValid) problems.push(`${rule.id}: nilai MB/MD harus dalam rentang 0-1 dan MB >= MD`);
    });
    knowledgeBase.mutualExclusions.forEach(({ pair }) => {
      pair.forEach((id) => {
        if (!symptomIds.has(id)) problems.push(`Mutual exclusion memakai gejala tidak dikenal "${id}"`);
      });
    });
    if (problems.length) throw new Error("Basis pengetahuan tidak valid:\n- " + problems.join("\n- "));
  }

  // Level aturan = level premis tertinggi. Gejala level 0; fakta turunan/kerusakan
  // = 1 + level aturan tertinggi yang menyimpulkannya. Siklus aturan ditolak.
  function computeRuleLevels() {
    const factLevelCache = new Map();
    const visiting = new Set();
    const levels = {};

    function factLevel(factId) {
      if (symptomIds.has(factId)) return 0;
      if (factLevelCache.has(factId)) return factLevelCache.get(factId);
      if (visiting.has(factId)) throw new Error(`Basis pengetahuan tidak valid: siklus aturan pada ${factId}`);
      visiting.add(factId);
      const producers = rules.filter((r) => r.conclusion === factId);
      const level = producers.length ? 1 + Math.max(...producers.map(ruleLevel)) : 0;
      visiting.delete(factId);
      factLevelCache.set(factId, level);
      return level;
    }
    function ruleLevel(rule) {
      if (!(rule.id in levels)) levels[rule.id] = Math.max(...rule.premises.map(factLevel));
      return levels[rule.id];
    }
    rules.forEach(ruleLevel);
    return levels;
  }

  // ---------- Pemeriksaan masukan ----------

  /** Menyaring masukan pengguna. Gejala/CF tidak valid diabaikan dan dicatat sebagai peringatan. */
  function sanitizeFacts(userFacts) {
    const facts = new Map();
    const warnings = [];
    if (userFacts === null || typeof userFacts !== "object" || Array.isArray(userFacts)) {
      if (userFacts !== undefined && userFacts !== null) {
        warnings.push("Masukan harus berupa objek {idGejala: CF}; masukan diabaikan.");
      }
      return { facts, warnings };
    }
    Object.entries(userFacts).forEach(([id, cf]) => {
      if (!symptomIds.has(id)) {
        warnings.push(`Gejala "${id}" tidak dikenal dan diabaikan.`);
      } else if (typeof cf !== "number" || !Number.isFinite(cf) || cf < 0 || cf > 1) {
        warnings.push(`CF untuk ${id} harus angka 0 sampai 1; gejala diabaikan.`);
      } else {
        facts.set(id, cf);
      }
    });
    return { facts, warnings };
  }

  /** Mengembalikan pasangan gejala yang saling meniadakan dan sama-sama dipilih. */
  function detectConflicts(userFacts) {
    const { facts } = sanitizeFacts(userFacts);
    return knowledgeBase.mutualExclusions
      .filter(({ pair }) => facts.has(pair[0]) && facts.has(pair[1]))
      .map(({ pair, reason }) => ({ pair, reason }));
  }

  // ---------- Inferensi ----------

  /**
   * @param {Object<string, number>} userFacts  {idGejala: CFUser}, CFUser 0..1 (boleh 0)
   * @returns {{ranking, derivedFacts, workingMemory, factCf, ruleStatus, firedCount, warnings}}
   */
  function infer(userFacts) {
    const { facts: symptomFacts, warnings } = sanitizeFacts(userFacts);
    const conclusions = new Map(); // id fakta turunan/kerusakan -> { cf, steps[] }
    const firedRuleIds = new Set();

    const cfOf = (factId) => {
      if (symptomFacts.has(factId)) return symptomFacts.get(factId);
      return conclusions.has(factId) ? conclusions.get(factId).cf : 0;
    };
    const premiseCfOf = (rule) => Math.min(...rule.premises.map(cfOf));

    function fireRule(rule) {
      const premiseCf = premiseCfOf(rule);
      const cfHE = round(rule.cfExpert * premiseCf);
      if (!conclusions.has(rule.conclusion)) conclusions.set(rule.conclusion, { cf: 0, steps: [] });
      const entry = conclusions.get(rule.conclusion);
      const isFirst = entry.steps.length === 0;
      const cfBefore = entry.cf;
      const cfAfter = isFirst ? cfHE : round(cfBefore + cfHE * (1 - cfBefore));
      entry.steps.push({
        ruleId: rule.id, premises: rule.premises, premiseCf,
        cfExpert: rule.cfExpert, cfHE, cfBefore, cfAfter, isFirst,
      });
      entry.cf = cfAfter;
      firedRuleIds.add(rule.id);
    }

    // Siklus agenda forward chaining
    for (;;) {
      const ready = rules.filter((r) => !firedRuleIds.has(r.id) && r.premises.every((p) => cfOf(p) > 0));
      if (!ready.length) break;
      const lowestLevel = Math.min(...ready.map((r) => ruleLevels[r.id]));
      ready.filter((r) => ruleLevels[r.id] === lowestLevel).forEach(fireRule);
    }

    const evidenceOf = (id) => conclusions.get(id) || { cf: 0, steps: [] };

    const ranking = knowledgeBase.damages
      .map((damage, order) => ({ ...damage, order, ...evidenceOf(damage.id) }))
      .sort((a, b) => b.cf - a.cf || a.order - b.order);

    const derivedFacts = knowledgeBase.derivedFacts.map((fact) => ({ ...fact, ...evidenceOf(fact.id) }));

    const factCf = {};
    symptomFacts.forEach((cf, id) => { factCf[id] = cf; });
    derivedFacts.forEach((fact) => { if (fact.cf > 0) factCf[fact.id] = fact.cf; });

    const ruleStatus = rules.map((rule) => ({
      id: rule.id,
      premises: rule.premises,
      conclusion: rule.conclusion,
      premiseCf: premiseCfOf(rule),
      fired: firedRuleIds.has(rule.id),
      hasZeroConfidencePremise: rule.premises.some((p) => symptomFacts.get(p) === 0),
    }));

    return {
      ranking,
      derivedFacts,
      workingMemory: [...symptomFacts].map(([id, cf]) => ({ id, cf })),
      factCf,
      ruleStatus,
      firedCount: firedRuleIds.size,
      warnings,
    };
  }

  return { infer, detectConflicts, rules };
}

if (typeof module !== "undefined") module.exports = { createInferenceEngine };
