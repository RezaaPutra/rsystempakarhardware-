/**
 * State aplikasi dan inisialisasi mesin inferensi.
 * Dimuat setelah knowledge_base.js dan inference_engine.js.
 */
const state = {
  selectedSymptoms: {},   // { idGejala: CFUser } gejala yang sedang dipilih
  lastConfidence: {},     // CF terakhir per gejala, dipakai saat gejala dipilih ulang
  selectionOrder: [],     // urutan pemilihan, menentukan gejala "baru" saat terjadi konflik
  lastRun: null,          // { facts, signature, result } hasil diagnosa terakhir
  activeCategory: "all",  // penyaring kategori daftar gejala
  searchQuery: "",
  activeRuleFilter: "all",// penyaring tabel aturan menurut kesimpulan (K01..K05, D01..)
  expandedDamageId: null, // kerusakan yang rinciannya sedang dibuka
  currentView: "consult",
  toastTimer: null,
};

// Indeks pencarian cepat berdasarkan ID
const indexById = (items) => Object.fromEntries(items.map((item) => [item.id, item]));
const symptomById = indexById(KNOWLEDGE_BASE.symptoms);
const derivedFactById = indexById(KNOWLEDGE_BASE.derivedFacts);
const damageById = indexById(KNOWLEDGE_BASE.damages);

let engine;
try {
  engine = createInferenceEngine(KNOWLEDGE_BASE);
} catch (error) {
  // Basis pengetahuan rusak: tampilkan pesan yang jelas, bukan layar kosong
  document.body.innerHTML = '<pre style="padding:24px;color:#f43f5e;white-space:pre-wrap">' + error.message + "</pre>";
  throw error;
}
