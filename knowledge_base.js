/**
 * Basis Pengetahuan RsystemPakar: diagnosa kerusakan perangkat keras komputer.
 *
 * Seluruh fakta, aturan, dan bobot disimpan di sini sebagai data. Mesin inferensi
 * (engine/inference_engine.js) tidak berisi pengetahuan domain apa pun, sehingga
 * topik dapat diganti hanya dengan mengubah file ini.
 *
 * Skema:
 *   categories        kategori untuk penyaring gejala di antarmuka
 *   symptoms          gejala (fakta masukan)             { id, text, category }
 *   derivedFacts      fakta turunan (hasil penalaran)    { id, text }
 *   damages           kerusakan (hipotesis akhir)        { id, name, description, repairSteps, risk }
 *   rules             aturan IF-THEN                     { id, premises, conclusion, mb, md }
 *   mutualExclusions  pasangan gejala yang tidak mungkin muncul bersamaan
 *   confidenceLevels  pilihan keyakinan pengguna (CF User)
 *   testScenarios     skenario uji instan di antarmuka
 *
 * Aturan: IF semua premis terpenuhi THEN kesimpulan, dengan
 *   CF pakar = MB - MD   (MB: measure of belief, MD: measure of disbelief)
 * Premis boleh berupa gejala (G..) atau fakta turunan (D..); kesimpulan berupa
 * fakta turunan (D..) atau kerusakan (K..).
 */
const KNOWLEDGE_BASE = {
  categories: [
    { id: "all", label: "Semua" },
    { id: "daya", label: "Daya/Boot" },
    { id: "tampilan", label: "Tampilan/Suhu" },
    { id: "storage", label: "Storage/Memori" },
  ],

  symptoms: [
    { id: "G01", text: "Mati total, kipas diam", category: "daya" },
    { id: "G02", text: "Layar blank, kipas menyala", category: "tampilan" },
    { id: "G03", text: "Bunyi beep atau LED DRAM menyala", category: "daya" },
    { id: "G04", text: "Restart sendiri saat dinyalakan", category: "daya" },
    { id: "G05", text: "CPU sangat panas, kipas maksimal", category: "tampilan" },
    { id: "G06", text: "Mati mendadak saat beban berat", category: "daya" },
    { id: "G07", text: "Layar biru (BSOD) memori", category: "storage" },
    { id: "G08", text: "Artefak grafis, layar berkedip", category: "tampilan" },
    { id: "G09", text: "Driver grafis sering crash", category: "tampilan" },
    { id: "G10", text: "\u201CBoot Device Not Found\u201D", category: "storage" },
    { id: "G11", text: "Booting lambat, sering freeze", category: "storage" },
    { id: "G12", text: "Bunyi klik atau drive hilang", category: "storage" },
  ],

  derivedFacts: [
    { id: "D01", text: "Suplai daya tidak stabil" },
    { id: "D02", text: "Pendinginan CPU tidak memadai" },
  ],

  damages: [
    {
      id: "K01", name: "Power Supply (PSU)", risk: "Tinggi",
      description: "Catu daya gagal menyuplai tegangan stabil ke motherboard dan komponen.",
      repairSteps: [
        "Periksa kabel daya, stopkontak, dan sakelar PSU.",
        "Uji tegangan jalur ATX 24-pin dengan multimeter atau PSU tester.",
        "Coba PSU cadangan dengan daya (watt) setara untuk memastikan sumber masalah.",
        "Ganti PSU bila tegangan tidak stabil atau kipas PSU mati.",
      ],
    },
    {
      id: "K02", name: "RAM / Memori", risk: "Sedang",
      description: "Inisialisasi memori gagal saat POST atau sel memori rusak.",
      repairSteps: [
        "Lepas RAM, bersihkan pin emas, lalu pasang ulang hingga klip mengunci.",
        "Uji satu modul per slot untuk menemukan modul atau slot yang bermasalah.",
        "Jalankan MemTest86 atau Windows Memory Diagnostic minimal satu pass penuh.",
        "Ganti modul yang gagal uji atau samakan kecepatan dan voltase XMP/DOCP.",
      ],
    },
    {
      id: "K03", name: "Overheating", risk: "Tinggi",
      description: "Panas CPU tidak terbuang optimal sehingga memicu thermal shutdown.",
      repairSteps: [
        "Bersihkan debu heatsink, kipas, dan ventilasi casing.",
        "Ganti thermal paste yang sudah mengering dan pasang ulang heatsink.",
        "Pastikan semua kipas berputar dan aliran udara casing searah.",
        "Pantau suhu dengan HWMonitor; di atas 90 \u00B0C saat beban berarti pendinginan perlu diganti.",
      ],
    },
    {
      id: "K04", name: "Storage SSD/HDD", risk: "Kritis",
      description: "Drive tidak terdeteksi, ada bad sector, atau bootloader korup.",
      repairSteps: [
        "Segera cadangkan data penting sebelum melakukan perbaikan lain.",
        "Cek deteksi drive di BIOS serta kabel data dan kabel daya.",
        "Cek status S.M.A.R.T dengan CrystalDiskInfo.",
        "Jalankan chkdsk atau perbaiki bootloader; ganti drive bila bad sector bertambah.",
      ],
    },
    {
      id: "K05", name: "GPU / Display", risk: "Sedang",
      description: "Rendering gagal, VRAM bermasalah, atau sinyal video terputus.",
      repairSteps: [
        "Periksa kabel HDMI/DisplayPort dan coba monitor atau port lain.",
        "Pasang ulang kartu grafis dan pastikan kabel daya PCIe terpasang.",
        "Instal ulang driver dengan DDU lalu pasang driver versi stabil.",
        "Pantau suhu GPU; bila artefak berlanjut, uji di PC lain untuk memastikan kerusakan VRAM.",
      ],
    },
  ],

  rules: [
    // --- Power Supply (K01), memakai fakta turunan D01 ---
    { id: "R01", premises: ["G01"],        conclusion: "K01", mb: 0.95, md: 0.05 },
    { id: "R02", premises: ["G04"],        conclusion: "D01", mb: 0.85, md: 0.10 },
    { id: "R03", premises: ["G06"],        conclusion: "D01", mb: 0.65, md: 0.10 },
    { id: "R04", premises: ["D01"],        conclusion: "K01", mb: 0.90, md: 0.05 },
    // --- Overheating (K03), memakai fakta turunan D02 ---
    { id: "R05", premises: ["G05"],        conclusion: "D02", mb: 0.95, md: 0.05 },
    { id: "R06", premises: ["D02"],        conclusion: "K03", mb: 0.95, md: 0.05 },
    { id: "R07", premises: ["G05", "G06"], conclusion: "K03", mb: 0.95, md: 0.05 },
    { id: "R08", premises: ["G06"],        conclusion: "K03", mb: 0.85, md: 0.05 },
    { id: "R09", premises: ["G04"],        conclusion: "K03", mb: 0.60, md: 0.10 },
    // --- RAM (K02) ---
    { id: "R10", premises: ["G02"],        conclusion: "K02", mb: 0.75, md: 0.10 },
    { id: "R11", premises: ["G03"],        conclusion: "K02", mb: 0.95, md: 0.05 },
    { id: "R12", premises: ["G07"],        conclusion: "K02", mb: 0.85, md: 0.05 },
    { id: "R13", premises: ["G02", "G03"], conclusion: "K02", mb: 0.98, md: 0.02 },
    // --- Storage (K04) ---
    { id: "R14", premises: ["G10"],        conclusion: "K04", mb: 0.95, md: 0.05 },
    { id: "R15", premises: ["G11"],        conclusion: "K04", mb: 0.80, md: 0.10 },
    { id: "R16", premises: ["G12"],        conclusion: "K04", mb: 1.00, md: 0.05 },
    { id: "R17", premises: ["G11", "G12"], conclusion: "K04", mb: 0.98, md: 0.02 },
    // --- GPU (K05) ---
    { id: "R18", premises: ["G02"],        conclusion: "K05", mb: 0.70, md: 0.10 },
    { id: "R19", premises: ["G08"],        conclusion: "K05", mb: 0.95, md: 0.05 },
    { id: "R20", premises: ["G09"],        conclusion: "K05", mb: 0.85, md: 0.05 },
    { id: "R21", premises: ["G08", "G09"], conclusion: "K05", mb: 0.98, md: 0.02 },
  ],

  mutualExclusions: [
    { pair: ["G01", "G02"], reason: "Mati total tidak mungkin disertai layar blank dengan kipas menyala." },
    { pair: ["G01", "G03"], reason: "Tanpa daya sama sekali, tidak ada bunyi beep atau LED DRAM." },
    { pair: ["G01", "G05"], reason: "Kipas diam bertentangan dengan kipas bekerja maksimal." },
    { pair: ["G02", "G08"], reason: "Layar blank (tanpa sinyal) bertentangan dengan layar yang menampilkan artefak." },
  ],

  // Pilihan keyakinan pengguna (CF User)
  confidenceLevels: [
    { label: "Pasti", value: 1.0 },
    { label: "Yakin", value: 0.8 },
    { label: "Cukup yakin", value: 0.6 },
    { label: "Kurang yakin", value: 0.4 },
    { label: "Tidak tahu", value: 0 },
  ],

  // Skenario uji instan: id gejala -> CF User
  testScenarios: [
    { id: "psu",  label: "Uji PSU",      facts: { G01: 1.0, G04: 0.8, G06: 0.6 } },
    { id: "ram",  label: "Uji RAM",      facts: { G02: 0.8, G03: 1.0, G07: 0.8 } },
    { id: "heat", label: "Uji Overheat", facts: { G05: 1.0, G06: 0.8, G04: 0.6 } },
    { id: "disk", label: "Uji Storage",  facts: { G10: 1.0, G12: 0.8 } },
    { id: "gpu",  label: "Uji GPU",      facts: { G08: 1.0, G09: 0.8 } },
  ],
};

if (typeof module !== "undefined") module.exports = { KNOWLEDGE_BASE };
