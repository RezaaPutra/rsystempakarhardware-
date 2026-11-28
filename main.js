/**
 * Titik masuk antarmuka: aksi pengguna dan pemasangan event handler.
 * Bergantung pada state.js, formatters.js, dan views.js.
 */
const DEFAULT_USER_CF = 0.8; // CF awal saat gejala pertama kali dicentang

// ---------- Aksi ----------

function deselectSymptom(id) {
  delete state.selectedSymptoms[id];
  state.selectionOrder = state.selectionOrder.filter((selectedId) => selectedId !== id);
}

function runDiagnosis() {
  if (!Object.keys(state.selectedSymptoms).length) {
    showToast("Pilih minimal satu gejala dulu.", "warn");
    return;
  }
  if (currentConflicts().length) {
    showToast("Selesaikan konflik gejala dulu. Tekan Ganti pada banner.", "warn");
    const banner = $("cfl");
    if (banner.scrollIntoView) banner.scrollIntoView({ block: "nearest" });
    return;
  }
  const facts = JSON.parse(signatureOf(state.selectedSymptoms)); // salinan beku untuk jejak
  state.lastRun = { facts, signature: signatureOf(state.selectedSymptoms), result: engine.infer(facts) };
  state.expandedDamageId = null;
  if (state.currentView === "knowledge") switchView("consult");

  renderEngineStatus();
  renderResultPanel();
  renderRankingPanel();
  renderTrace();
  renderSymptomList();

  const top = state.lastRun.result.ranking[0];
  showToast(
    top.cf > 0 ? `Diagnosa utama: ${top.name} (${formatPercent(top.cf)})` : "Belum ada kesimpulan dari gejala ini",
    top.cf > 0 ? "ok" : "warn"
  );
}

/** Mengganti pilihan gejala dengan skenario uji. */
function loadScenario(facts) {
  state.selectedSymptoms = {};
  state.selectionOrder = [];
  Object.entries(facts).forEach(([id, cf]) => {
    state.selectedSymptoms[id] = cf;
    state.lastConfidence[id] = cf;
    state.selectionOrder.push(id);
  });
}

function resetAll() {
  state.selectedSymptoms = {};
  state.selectionOrder = [];
  state.lastRun = null;
  state.expandedDamageId = null;
  state.searchQuery = "";
  state.activeCategory = "all";
  $("symptom-search").value = "";
  renderCategoryFilters();
  refreshAll();
  renderTrace();
  showToast("Pilihan dan hasil direset");
}

function switchView(view) {
  state.currentView = view;
  document.body.classList.toggle("all", view === "all");
  $("view-consult").hidden = !(view === "consult" || view === "all");
  $("view-knowledge").hidden = !(view === "knowledge" || view === "all");
  $("view-trace").hidden = !(view === "trace" || view === "all");
  document.querySelectorAll(".tabs button").forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle("on", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
  window.scrollTo(0, 0);
}

// ---------- Event handler ----------

document.querySelectorAll(".tabs button").forEach((button) => {
  button.onclick = () => switchView(button.dataset.view);
});

$("scenario-buttons").innerHTML = KNOWLEDGE_BASE.testScenarios.map((scenario) => (
  `<button class="bt" data-scenario="${scenario.id}" title="${Object.keys(scenario.facts).join(", ")}">${scenario.label}</button>`
)).join("");

$("scenario-buttons").onclick = (event) => {
  const button = event.target.closest("[data-scenario]");
  if (!button) return;
  const scenario = KNOWLEDGE_BASE.testScenarios.find((s) => s.id === button.dataset.scenario);
  loadScenario(scenario.facts);
  refreshAll();
  runDiagnosis();
};

$("run-button").onclick = runDiagnosis;
$("reset-button").onclick = resetAll;

$("symptom-search").oninput = function () {
  state.searchQuery = this.value;
  renderSymptomList();
};

$("category-filters").onclick = (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  state.activeCategory = button.dataset.category;
  renderCategoryFilters();
  renderSymptomList();
};

$("rule-filters").onclick = (event) => {
  const button = event.target.closest("[data-rule-filter]");
  if (!button) return;
  state.activeRuleFilter = button.dataset.ruleFilter;
  renderKnowledgeBase();
};

// Centang gejala atau ubah tingkat keyakinan
$("ac").onchange = (event) => {
  const target = event.target;
  if (target.dataset.toggle !== undefined) {
    const id = target.dataset.toggle;
    if (target.checked) {
      state.selectedSymptoms[id] = state.lastConfidence[id] !== undefined ? state.lastConfidence[id] : DEFAULT_USER_CF;
      state.selectionOrder.push(id);
    } else {
      deselectSymptom(id);
    }
  } else if (target.dataset.cf !== undefined) {
    const id = target.dataset.cf;
    state.selectedSymptoms[id] = parseFloat(target.value);
    state.lastConfidence[id] = state.selectedSymptoms[id];
  } else {
    return;
  }
  renderSymptomList();
  renderEngineStatus();
  if (state.lastRun) renderResultPanel();
};

// Tombol "Ganti" pada banner konflik: lepas gejala lama
$("cfl").onclick = (event) => {
  const button = event.target.closest("[data-swap]");
  if (!button) return;
  const id = button.dataset.swap;
  deselectSymptom(id);
  renderSymptomList();
  renderEngineStatus();
  if (state.lastRun) renderResultPanel();
  showToast(`${id} dilepas`, "ok");
};

$("ranking-panel").onclick = (event) => {
  const button = event.target.closest("[data-damage]");
  if (!button) return;
  const id = button.dataset.damage;
  state.expandedDamageId = state.expandedDamageId === id ? null : id;
  renderRankingPanel();
};

// ---------- Render awal ----------

renderKnowledgeLabels();
renderCategoryFilters();
renderKnowledgeBase();
refreshAll();
renderTrace();
