/** Fungsi pemformat teks/HTML kecil yang dipakai antarmuka. */

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (ch) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
  ));
}

const formatPercent = (cf) => (cf * 100).toFixed(1) + "%";
const formatCf = (cf, decimals = 2) => cf.toFixed(decimals);

/** CF tanpa pembulatan berlebih (maks. 4 desimal, minimal 2) agar hitung manual tetap cocok. */
function formatCfExact(cf) {
  const trimmed = String(+cf.toFixed(4));
  const decimals = trimmed.includes(".") ? trimmed.split(".")[1].length : 0;
  return decimals >= 2 ? trimmed : cf.toFixed(2);
}

/** Nomor tampil dua digit tidak diperlukan lagi karena ID sudah berlabel (G01, K01, R01). */
function factLabel(factId) {
  if (symptomById[factId]) return symptomById[factId].text;
  if (derivedFactById[factId]) return derivedFactById[factId].text;
  return factId;
}

function riskBadgeHtml(risk) {
  const colorClass = risk === "Sedang" ? "am" : "ro";
  return `<span class="bdg ${colorClass}"><i class="dt"></i>Risiko ${risk}</span>`;
}

/** "G01 AND G02" untuk ditampilkan pada aturan. */
const premisesText = (premises) => premises.join(" AND ");

/** Ikon peringatan untuk banner konflik. */
const WARNING_ICON_SVG =
  '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" ' +
  'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 20h20L12 3Z"/>' +
  '<path d="M12 10v4M12 17.5v.01"/></svg>';
