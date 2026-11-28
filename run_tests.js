/**
 * Pengujian otomatis RsystemPakar (tanpa dependensi, hanya Node.js).
 *
 *   node tests/run_tests.js              tabel hasil uji + kode keluar 1 bila ada yang gagal
 *   node tests/run_tests.js --markdown   tabel Markdown untuk README
 */
const fs = require("fs");
const path = require("path");
const { KNOWLEDGE_BASE } = require("../knowledge_base/knowledge_base");
const { createInferenceEngine } = require("../engine/inference_engine");

const CF_TOLERANCE = 0.0005;
const engine = createInferenceEngine(KNOWLEDGE_BASE);
const testCases = JSON.parse(fs.readFileSync(path.join(__dirname, "test_cases.json"), "utf8"));

const formatInput = (input) => {
  const entries = Object.entries(input);
  return entries.length ? entries.map(([id, cf]) => `${id}(${cf})`).join(", ") : "(kosong)";
};
const formatCf = (cf) => cf.toFixed(4).replace(".", ",");

/** Ringkasan teks hasil yang diharapkan dari field `expect`. */
function describeExpectation(expect) {
  const parts = [];
  if ("topDamage" in expect) {
    parts.push(expect.topDamage === null ? "tidak ada kesimpulan"
      : `${expect.topDamage} teratas` + (expect.topCf !== undefined ? `, CF ${formatCf(expect.topCf)}` : ""));
  }
  if (expect.secondDamage) parts.push(`${expect.secondDamage} peringkat 2`);
  if (expect.firedCount !== undefined) parts.push(`${expect.firedCount} aturan terpicu`);
  if (expect.warnings !== undefined) parts.push(`${expect.warnings} peringatan`);
  if (expect.conflicts !== undefined) parts.push(`${expect.conflicts} konflik terdeteksi`);
  return parts.join("; ");
}

/** Menjalankan satu kasus uji dan mengembalikan ringkasan hasil + daftar ketidaksesuaian. */
function runCase(testCase) {
  const { input, expect } = testCase;
  const result = engine.infer(input);
  const conflicts = engine.detectConflicts(input);
  const top = result.ranking[0];
  const topId = top.cf > 0 ? top.id : null;
  const mismatches = [];

  const actualParts = [topId === null ? "tidak ada kesimpulan" : `${topId} teratas, CF ${formatCf(top.cf)}`];
  if (expect.secondDamage) actualParts.push(`${result.ranking[1].id} peringkat 2`);
  actualParts.push(`${result.firedCount} aturan terpicu`);
  if (expect.warnings !== undefined) actualParts.push(`${result.warnings.length} peringatan`);
  if (expect.conflicts !== undefined) actualParts.push(`${conflicts.length} konflik terdeteksi`);

  if ("topDamage" in expect && topId !== expect.topDamage) mismatches.push(`kerusakan teratas ${topId}`);
  if (expect.topCf !== undefined && Math.abs(top.cf - expect.topCf) > CF_TOLERANCE) mismatches.push(`CF ${top.cf}`);
  if (expect.secondDamage && result.ranking[1].id !== expect.secondDamage) mismatches.push("peringkat 2 berbeda");
  if (expect.firedCount !== undefined && result.firedCount !== expect.firedCount) mismatches.push(`terpicu ${result.firedCount}`);
  if (expect.warnings !== undefined && result.warnings.length !== expect.warnings) mismatches.push(`peringatan ${result.warnings.length}`);
  if (expect.conflicts !== undefined && conflicts.length !== expect.conflicts) mismatches.push(`konflik ${conflicts.length}`);

  return { actual: actualParts.join("; "), pass: mismatches.length === 0, mismatches };
}

/** Pemeriksaan tambahan: basis pengetahuan yang rusak harus ditolak dengan jelas. */
function runKnowledgeBaseChecks() {
  const clone = () => JSON.parse(JSON.stringify(KNOWLEDGE_BASE));
  const checks = [];
  const expectRejected = (name, mutate) => {
    const kb = clone();
    mutate(kb);
    let rejected = false;
    try { createInferenceEngine(kb); } catch (error) { rejected = true; }
    checks.push({ name, pass: rejected });
  };
  expectRejected("Premis tidak dikenal ditolak", (kb) => { kb.rules[0].premises = ["G99"]; });
  expectRejected("MB lebih kecil dari MD ditolak", (kb) => { kb.rules[0].mb = 0.1; kb.rules[0].md = 0.5; });
  expectRejected("Siklus aturan ditolak", (kb) => {
    kb.rules.push({ id: "R98", premises: ["D01"], conclusion: "D02", mb: 0.5, md: 0 });
    kb.rules.push({ id: "R99", premises: ["D02"], conclusion: "D01", mb: 0.5, md: 0 });
  });
  return checks;
}

const rows = testCases.map((testCase) => ({ testCase, ...runCase(testCase) }));
const kbChecks = runKnowledgeBaseChecks();

if (process.argv.includes("--markdown")) {
  console.log("| ID | Skenario | Input (gejala dan CF User) | Hasil yang diharapkan | Hasil keluaran aplikasi | Status |");
  console.log("|----|----------|----------------------------|-----------------------|-------------------------|--------|");
  rows.forEach(({ testCase, actual, pass }) => {
    console.log(`| ${testCase.id} | ${testCase.description} | ${formatInput(testCase.input)} | ` +
      `${describeExpectation(testCase.expect)} | ${actual} | ${pass ? "Sesuai" : "Tidak sesuai"} |`);
  });
} else {
  rows.forEach(({ testCase, actual, pass, mismatches }) => {
    console.log(`${pass ? "PASS" : "FAIL"}  ${testCase.id}  ${testCase.description}`);
    console.log(`        input   : ${formatInput(testCase.input)}`);
    console.log(`        harapan : ${describeExpectation(testCase.expect)}`);
    console.log(`        aktual  : ${actual}${mismatches.length ? "  <- " + mismatches.join(", ") : ""}`);
  });
  kbChecks.forEach(({ name, pass }) => console.log(`${pass ? "PASS" : "FAIL"}  KB    ${name}`));
}

const failed = rows.filter((r) => !r.pass).length + kbChecks.filter((c) => !c.pass).length;
if (!process.argv.includes("--markdown")) {
  console.log(`\n${rows.length + kbChecks.length - failed} dari ${rows.length + kbChecks.length} pengujian lulus.`);
}
process.exit(failed ? 1 : 0);
