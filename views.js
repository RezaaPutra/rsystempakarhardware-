/**
 * Fungsi render antarmuka. Setiap fungsi membaca `state` dan menulis HTML ke satu
 * area layar; tidak ada logika inferensi di sini (semua dari `engine`).
 */
const $ = (id) => document.getElementById(id);

const signatureOf = (facts) => JSON.stringify(facts);
const isResultStale = () => !!state.lastRun && state.lastRun.signature !== signatureOf(state.selectedSymptoms);

function showToast(message, kind) {
  const toast = $("toast");
  toast.textContent = message;
  toast.className = "show " + (kind || "");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => { toast.className = ""; }, 2400);
}

// ---------- Konflik gejala (mutual exclusion) ----------

/** Konflik pada pilihan saat ini; gejala yang dipilih lebih akhir dianggap "baru". */
function currentConflicts() {
  return engine.detectConflicts(state.selectedSymptoms).map(({ pair, reason }) => {
    const positionA = state.selectionOrder.indexOf(pair[0]);
    const positionB = state.selectionOrder.indexOf(pair[1]);
    const newer = positionA > positionB ? pair[0] : pair[1];
    const older = positionA > positionB ? pair[1] : pair[0];
    return { newer, older, reason };
  });
}

function conflictingSymptomIds() {
  const ids = {};
  currentConflicts().forEach((c) => { ids[c.newer] = true; ids[c.older] = true; });
  return ids;
}

function renderConflictBanner() {
  $("cfl").innerHTML = currentConflicts().map((c) => (
    `<div class="cb">${WARNING_ICON_SVG}<span><code>${c.newer}</code> bertentangan dengan <code>${c.older}</code>. ` +
    `<em>${c.reason} Ganti akan melepas ${c.older} dan mempertahankan ${c.newer}.</em></span>` +
    `<button class="bt sm" data-swap="${c.older}" aria-label="Ganti: lepas ${c.older}, pertahankan ${c.newer}">Ganti</button></div>`
  )).join("");
}

// ---------- Daftar gejala ----------

function renderSymptomList() {
  const focusedId = document.activeElement && document.activeElement.id;
  const conflicting = conflictingSymptomIds();
  const query = state.searchQuery.trim().toLowerCase();

  const visibleSymptoms = KNOWLEDGE_BASE.symptoms.filter((symptom) => {
    if (state.activeCategory !== "all" && symptom.category !== state.activeCategory) return false;
    return !query || symptom.id.toLowerCase().includes(query) || symptom.text.toLowerCase().includes(query);
  });

  $("ac").innerHTML = visibleSymptoms.length
    ? visibleSymptoms.map((symptom) => {
        const id = symptom.id;
        const selected = state.selectedSymptoms[id] !== undefined;
        const userCf = state.selectedSymptoms[id];
        const options = KNOWLEDGE_BASE.confidenceLevels.map((level) => (
          `<option value="${level.value}"${selected && level.value === userCf ? " selected" : ""}>` +
          `${level.label} (${level.value.toFixed(1)})</option>`
        )).join("");
        return `<div class="sy${selected ? " on" : ""}${conflicting[id] ? " cx" : ""}">` +
          `<span class="sw"><input type="checkbox" id="toggle-${id}" data-toggle="${id}"${selected ? " checked" : ""} aria-label="Gejala ${id}"><i></i></span>` +
          `<label class="nm" for="toggle-${id}"><code>${id}</code><span class="tx">${escapeHtml(symptom.text)}</span></label>` +
          `<select id="cf-${id}" data-cf="${id}"${selected ? "" : " disabled"} aria-label="Tingkat keyakinan ${id}">${options}</select></div>`;
      }).join("")
    : '<div class="emp"><b>Tidak ada gejala yang cocok</b>Ubah kata kunci atau pilih kategori lain.</div>';

  $("symptom-counter").textContent =
    `${Object.keys(state.selectedSymptoms).length} / ${KNOWLEDGE_BASE.symptoms.length} aktif`;
  renderConflictBanner();

  // Pertahankan fokus keyboard setelah daftar digambar ulang
  if (focusedId) {
    const element = $(focusedId);
    if (element && !element.disabled) element.focus();
  }
}

function renderCategoryFilters() {
  $("category-filters").innerHTML = KNOWLEDGE_BASE.categories.map((category) => (
    `<button data-category="${category.id}" class="${category.id === state.activeCategory ? "on" : ""}" ` +
    `aria-pressed="${category.id === state.activeCategory}">${category.label}</button>`
  )).join("");
}

// ---------- Status, hasil utama, dan peringkat ----------

function renderEngineStatus() {
  const badge = $("engine-status");
  if (!state.lastRun) { badge.textContent = "Menunggu input"; badge.className = "st m"; }
  else if (isResultStale()) { badge.textContent = "Input berubah"; badge.className = "st m stale"; }
  else { badge.textContent = "Inferensi aktif"; badge.className = "st m on"; }
}

/** Fakta pemicu: gabungan premis dari semua aturan yang menyimpulkan kerusakan. */
function triggerFactsHtml(topDamage, factCf) {
  const premiseIds = [];
  topDamage.steps.forEach((step) => step.premises.forEach((id) => {
    if (!premiseIds.includes(id)) premiseIds.push(id);
  }));
  return premiseIds.map((id) => (
    `<span><code>${id}</code>${escapeHtml(factLabel(id))}<i class="u">${formatCfExact(factCf[id])}</i></span>`
  )).join("");
}

function renderResultPanel() {
  const panel = $("result-panel");
  if (!state.lastRun) {
    panel.innerHTML = '<div class="emp"><b>Belum ada diagnosa</b>Pilih gejala, lalu tekan Jalankan Diagnosa atau coba salah satu skenario uji.</div>';
    return;
  }
  const { result } = state.lastRun;
  const top = result.ranking[0];
  if (top.cf <= 0) {
    panel.innerHTML = '<div class="emp"><b>Belum ada kesimpulan</b>Semua gejala dipilih dengan keyakinan 0.0. Naikkan tingkat keyakinan minimal satu gejala.</div>';
    return;
  }
  const staleNotice = isResultStale()
    ? '<div class="stl">Input berubah sejak diagnosa terakhir. Jalankan ulang untuk memperbarui hasil.</div>' : "";
  panel.innerHTML = staleNotice +
    `<div class="pd"><div class="hero"><div><div class="bdgs"><span class="bdg em">${top.id}</span>${riskBadgeHtml(top.risk)}</div>` +
    `<p class="nmk">${top.name}</p></div><div><div class="pc">${formatPercent(top.cf)}</div><small>CF combine</small></div></div>` +
    `<p class="desc">${top.description}</p>` +
    `<div class="lb">Fakta pemicu yang cocok</div><div class="trg">${triggerFactsHtml(top, result.factCf)}</div>` +
    `<div class="lb">Langkah perbaikan</div><ol class="rc">${top.repairSteps.map((step) => `<li>${step}</li>`).join("")}</ol>` +
    '<div class="acts"><button class="bt" id="copy-button">Salin Hasil Diagnosa</button></div></div>';
  $("copy-button").onclick = copyReport;
}

function renderRankingPanel() {
  const ranking = state.lastRun
    ? state.lastRun.result.ranking
    : KNOWLEDGE_BASE.damages.map((damage) => ({ ...damage, cf: 0, steps: [] }));

  $("ranking-panel").innerHTML = ranking.map((damage, position) => {
    const percent = damage.cf * 100;
    const isTop = state.lastRun && position === 0 && damage.cf > 0;
    const isOpen = state.expandedDamageId === damage.id;
    const stepRows = damage.steps.map((step) => (
      `<tr><td>${step.ruleId} &middot; IF ${premisesText(step.premises)} THEN ${damage.id}</td>` +
      `<td>${formatCf(step.cfExpert)} &times; ${formatCfExact(step.premiseCf)} = ${step.cfHE.toFixed(4)}</td></tr>`
    )).join("");
    const emptyMessage = state.lastRun
      ? "Tidak ada kaidah yang terpicu untuk kerusakan ini." : "Belum ada diagnosa yang dijalankan.";
    const detail = `<div class="hd2"><p class="desc">${damage.description}</p><div class="bdgs">${riskBadgeHtml(damage.risk)}</div>` +
      (damage.steps.length ? `<table class="mini">${stepRows}</table>` : `<p class="nof">${emptyMessage}</p>`) + "</div>";
    return `<div class="hr${isTop ? " top1" : ""}${isOpen ? " open" : ""}"><button data-damage="${damage.id}" aria-expanded="${isOpen}">` +
      `<div class="hl"><span class="nmh"><code>${damage.id}</code>${damage.name}</span><span class="pv">${percent.toFixed(1)}%</span></div>` +
      `<div class="pb"><i style="width:${percent}%"></i></div></button>${detail}</div>`;
  }).join("");
}

function buildReportText() {
  const { facts, result } = state.lastRun;
  const top = result.ranking[0];
  const symptomsText = Object.keys(facts)
    .map((id) => `${id} ${symptomById[id].text} (${formatCf(facts[id], 1)})`).join("; ");
  return "Laporan RsystemPakar\nGejala: " + symptomsText +
    `\nDiagnosa utama: ${top.name} (${formatPercent(top.cf)}), risiko ${top.risk.toLowerCase()}` +
    "\nLangkah perbaikan:\n" + top.repairSteps.map((step, i) => `${i + 1}. ${step}`).join("\n") +
    "\nPeringkat: " + result.ranking.map((d) => `${d.name} ${formatPercent(d.cf)}`).join(", ");
}

function copyReport() {
  const text = buildReportText();
  const onSuccess = () => showToast("Hasil diagnosa disalin", "ok");
  const onFailure = () => showToast("Gagal menyalin. Salin manual dari layar.", "warn");

  // Cadangan untuk browser tanpa Clipboard API (mis. dibuka lewat file://)
  function copyWithTextarea() {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(area);
      ok ? onSuccess() : onFailure();
    } catch (error) { onFailure(); }
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(onSuccess, copyWithTextarea);
  } else {
    copyWithTextarea();
  }
}

// ---------- Basis pengetahuan ----------

function renderRuleFilters() {
  const conclusions = [...new Set(KNOWLEDGE_BASE.rules.map((rule) => rule.conclusion))];
  const buttons = [`<button data-rule-filter="all" class="${state.activeRuleFilter === "all" ? "on" : ""}">Semua</button>`]
    .concat(conclusions.map((id) => (
      `<button class="m${state.activeRuleFilter === id ? " on" : ""}" data-rule-filter="${id}">${id}</button>`
    )));
  $("rule-filters").innerHTML = buttons.join("");
}

function conclusionName(id) {
  return damageById[id] ? damageById[id].name : factLabel(id);
}

function renderKnowledgeBase() {
  $("damage-table").innerHTML = KNOWLEDGE_BASE.damages.map((damage) => (
    `<tr><td><code class="m"><b>${damage.id}</b></code></td><td><b>${damage.name}</b><br>${damage.description}</td>` +
    `<td>${riskBadgeHtml(damage.risk)}</td></tr>`
  )).join("");

  $("exclusion-table").innerHTML = KNOWLEDGE_BASE.mutualExclusions.map(({ pair, reason }) => (
    `<tr><td><span class="pr"><code>${pair[0]}</code><i>&times;</i><code>${pair[1]}</code></span></td><td>${reason}</td></tr>`
  )).join("");

  const visibleRules = KNOWLEDGE_BASE.rules.filter(
    (rule) => state.activeRuleFilter === "all" || rule.conclusion === state.activeRuleFilter
  );
  $("rule-table").innerHTML = visibleRules.map((rule) => {
    const premiseHtml = rule.premises.map((id) => `<code class="m">${id}</code> ${escapeHtml(factLabel(id))}`)
      .join(' <span class="kw">AND</span> ');
    return `<tr><td><code class="m">${rule.id}</code></td><td><span class="kw">IF</span>${premiseHtml}<br>` +
      `<span class="kw">THEN</span><span class="bdg em">${rule.conclusion}</span> ${conclusionName(rule.conclusion)}</td>` +
      `<td class="r m">${formatCf(rule.mb)}</td><td class="r m">${formatCf(rule.md)}</td>` +
      `<td class="r m"><b>${formatCf(rule.mb - rule.md)}</b></td></tr>`;
  }).join("");
  $("rule-counter").textContent = `${visibleRules.length} kaidah`;
  renderRuleFilters();
}

/** Label rentang dan ringkasan yang bergantung pada isi basis pengetahuan. */
function renderKnowledgeLabels() {
  const { symptoms, damages, rules, mutualExclusions } = KNOWLEDGE_BASE;
  const range = (items) => `${items[0].id}\u2013${items[items.length - 1].id}`;
  $("symptom-range").textContent = range(symptoms);
  $("damage-range").textContent = range(damages);
  $("rule-range").textContent = range(rules);
  $("kb-summary").textContent = `${damages.length} kelas \u00B7 ${mutualExclusions.length} pasangan`;
}

// ---------- Jejak inferensi ----------

function renderEmptyTrace() {
  const counter = $("fired-count");
  counter.textContent = "0";
  counter.className = "";
  $("memory-summary").textContent = "0 fakta \u00B7 0 terpicu";
  $("calc-summary").textContent = "0 hipotesis";
  $("memory-panel").innerHTML = '<div class="emp"><b>Working memory kosong</b>Jalankan diagnosa untuk melihat fakta dan status kaidah.</div>';
  $("calc-panel").innerHTML = '<div class="emp"><b>Belum ada kalkulasi</b>Langkah perhitungan CF muncul setelah diagnosa dijalankan.</div>';
}

function renderWorkingMemory(result) {
  const symptomRows = result.workingMemory.map(({ id, cf }) => (
    `<div class="fc"><span><code>${id}</code>${escapeHtml(factLabel(id))}</span><span class="m">${formatCf(cf, 1)}</span></div>`
  ));
  const derivedRows = result.derivedFacts.filter((fact) => fact.cf > 0).map((fact) => (
    `<div class="fc"><span><code>${fact.id}</code>${escapeHtml(fact.text)} <span class="mu">(fakta turunan)</span></span>` +
    `<span class="m">${formatCfExact(fact.cf)}</span></div>`
  ));

  const ruleRows = result.ruleStatus.map((rule) => {
    const premiseHtml = rule.premises.map((id) => `<code>${id}</code> ${escapeHtml(factLabel(id))}`)
      .join(' <span class="kw">AND</span> ');
    const title = rule.hasZeroConfidencePremise && !rule.fired ? ' title="Gejala dipilih dengan CF User 0.0"' : "";
    return `<div class="rl${rule.fired ? " f" : ""}"><code>${rule.id}</code>` +
      `<span class="it"><span class="kw">IF</span>${premiseHtml} <span class="kw">THEN</span><code>${rule.conclusion}</code></span>` +
      `<span class="fs ${rule.fired ? "y" : "n"}"${title}>${rule.fired ? "FIRED" : "TIDAK TERPENUHI"}</span></div>`;
  });

  $("memory-panel").innerHTML =
    '<div class="wmh"><span>Fakta gejala &amp; fakta turunan (Working Memory)</span><span class="m mu">CF</span></div>' +
    `<div class="fct">${symptomRows.concat(derivedRows).join("")}</div>` +
    `<div class="wmh" style="padding-top:4px"><span>Status evaluasi kaidah</span><span class="m mu">${result.firedCount} / ${result.ruleStatus.length}</span></div>` +
    `<div class="rls">${ruleRows.join("")}</div>`;
}

/** Rumus CF satu langkah aturan, ditulis seperti perhitungan manual. */
function stepFormulaHtml(step, target, factCf) {
  const premiseValues = step.premises.map((id) => formatCfExact(factCf[id]));
  const premiseLine = step.premises.length > 1
    ? `CF premis = min(${premiseValues.join(", ")}) = ${formatCfExact(step.premiseCf)}`
    : `CF premis = ${premiseValues[0]}`;
  const combineLine = step.isFirst
    ? `CF_combine = CF(H,E) = <b>${step.cfAfter.toFixed(4)}</b>`
    : `CF_combine = ${step.cfBefore.toFixed(4)} + ${step.cfHE.toFixed(4)} &times; (1 &minus; ${step.cfBefore.toFixed(4)}) = <b>${step.cfAfter.toFixed(4)}</b>`;
  return `<div class="fm"><span class="sn">${step.ruleId} &middot; IF ${premisesText(step.premises)} THEN ${target}</span><br>` +
    `${premiseLine}<br>CF(H,E) = ${formatCfExact(step.premiseCf)} &times; ${formatCf(step.cfExpert)} = <b>${step.cfHE.toFixed(4)}</b><br>${combineLine}</div>`;
}

function conclusionBlockHtml(entry, factCf, finalLabel) {
  return `<div class="hc"><div class="hh"><span><code>${entry.id}</code>${escapeHtml(entry.name || entry.text)}</span>` +
    `<span class="m">${formatPercent(entry.cf)}</span></div>` +
    entry.steps.map((step) => stepFormulaHtml(step, entry.id, factCf)).join("") +
    `<div class="fm">${finalLabel} ${entry.id} = <b class="ok">${entry.cf.toFixed(4)}</b> (${formatPercent(entry.cf)})</div></div>`;
}

function renderCfCalculation(result) {
  const activeDerived = result.derivedFacts.filter((fact) => fact.steps.length);
  const activeDamages = result.ranking.filter((damage) => damage.steps.length);
  const formulaHeader =
    '<div class="fn" style="margin:0 -16px 2px"><span><b>CF premis</b> = min(CF premis) untuk AND</span>' +
    '<span><b>CF(H,E)</b> = CF premis &times; CF pakar</span>' +
    '<span><b>CF_combine</b> = CF1 + CF2 &times; (1 &minus; CF1)</span></div>';

  const blocks = activeDerived.map((fact) => conclusionBlockHtml(fact, result.factCf, "CF akhir fakta turunan"))
    .concat(activeDamages.map((damage) => conclusionBlockHtml(damage, result.factCf, "CF akhir")));

  $("calc-panel").innerHTML = formulaHeader + (blocks.length
    ? blocks.join("")
    : '<div class="emp"><b>Tidak ada hipotesis aktif</b>Tidak ada kaidah yang terpicu.</div>');
  $("calc-summary").textContent = `${activeDamages.length} hipotesis`;
}

function renderTrace() {
  if (!state.lastRun) { renderEmptyTrace(); return; }
  const { result } = state.lastRun;
  const counter = $("fired-count");
  counter.textContent = result.firedCount;
  counter.className = result.firedCount ? "hot" : "";
  $("memory-summary").textContent = `${result.workingMemory.length} fakta \u00B7 ${result.firedCount} terpicu`;
  renderWorkingMemory(result);
  renderCfCalculation(result);
}

// ---------- Penyegaran gabungan ----------

function refreshAll() {
  renderSymptomList();
  renderEngineStatus();
  renderResultPanel();
  renderRankingPanel();
  if (state.lastRun) renderTrace();
}
