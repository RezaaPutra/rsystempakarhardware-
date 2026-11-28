# RsystemPakar

Sistem pakar berbasis web untuk **mendiagnosa kerusakan perangkat keras komputer** (PSU, RAM, overheating, storage, dan GPU). Pengguna memilih gejala beserta tingkat keyakinannya; aplikasi menyimpulkan kerusakan yang paling mungkin, menampilkan aturan yang aktif, dan merinci perhitungan nilai kepastiannya.

Metode: **Forward Chaining** (penalaran maju berbasis aturan) dan **Certainty Factor** (nilai kepastian).

| | |
|---|---|
| **Nama** | Reza Putra Ardiansyah |
| **NIM** | 241011400506 |
| **Mata kuliah** | Kecerdasan Buatan |
| **Domain** | rsystempakarhardware.netlify.app |
| **Demo online** | [rsystempakarhardware.netlify.app](https://rsystempakarhardware.netlify.app) |

> **Disclaimer.** RsystemPakar bersifat edukatif dan hanya membantu menentukan dugaan awal. Hasilnya bukan pengganti teknisi profesional. Membongkar perangkat dan menguji PSU melibatkan tegangan listrik dan komponen sensitif: matikan dan cabut daya sebelum membuka casing, dan serahkan ke teknisi bila ragu.

---

## 1. Teknologi dan Cara Menjalankan

**Teknologi:** HTML, CSS, dan JavaScript murni (tanpa framework, tanpa dependensi, tanpa proses build). 

**Prasyarat**
- Browser modern (Chrome, Edge, Firefox, atau Safari).
- Opsional: [Node.js](https://nodejs.org) 18 atau lebih baru, hanya untuk menjalankan pengujian otomatis.
- Font Inter dan JetBrains Mono dimuat dari Google Fonts; tanpa internet tampilan memakai font sistem.

**Menjalankan aplikasi**
1. Ekstrak berkas ZIP proyek.
2. Buka `index.html` dengan klik ganda (atau seret ke browser). Tidak perlu server atau instalasi.
3. Pada tab **Konsultasi Diagnosa**, centang gejala, pilih tingkat keyakinan, lalu tekan **Jalankan Diagnosa**. Tombol skenario uji di bar atas mengisi gejala dan menjalankan diagnosa sekaligus.

Bila ingin memakai server lokal: `python3 -m http.server 8000` di folder proyek, lalu buka `http://localhost:8000`.

**Menjalankan pengujian otomatis**
```bash
node tests/run_tests.js              # hasil per kasus uji, kode keluar 1 bila ada yang gagal
node tests/run_tests.js --markdown   # tabel Markdown (dipakai pada bagian 6 README ini)
```

### Struktur proyek

```
rsystem-pakar/
├── README.md                          Dokumentasi utama
├── index.html                         Halaman aplikasi (3 tab + "Semua Tampilan")
├── css/
│   └── style.css                      Tema Neumorphism gelap
├── knowledge_base/
│   └── knowledge_base.js              Gejala, kerusakan, aturan + bobot, mutual exclusion, skenario
├── engine/
│   └── inference_engine.js            Mesin inferensi: forward chaining + certainty factor
├── app/
│   ├── state.js                       State aplikasi dan inisialisasi engine
│   ├── formatters.js                  Fungsi pemformat teks/HTML
│   ├── views.js                       Fungsi render tampilan
│   └── main.js                        Aksi pengguna dan event handler
└── tests/
    ├── test_cases.json                Data uji (input dan hasil yang diharapkan)
    └── run_tests.js                   Pengujian otomatis (Node.js)
```

Pemisahan tanggung jawab: **basis pengetahuan** hanya berisi data, **mesin inferensi** tidak berisi pengetahuan domain (menerima basis pengetahuan sebagai parameter), dan **antarmuka** hanya menampilkan hasil dari engine. Karena itu topik dapat diganti hanya dengan mengubah `knowledge_base/knowledge_base.js`.

---

## 2. Basis Pengetahuan (Knowledge Base)

### 2.1 Gejala (fakta masukan)

| ID | Gejala | Kategori |
|----|--------|----------|
| G01 | Mati total, kipas diam | Daya/Boot |
| G02 | Layar blank, kipas menyala | Tampilan/Suhu |
| G03 | Bunyi beep atau LED DRAM menyala | Daya/Boot |
| G04 | Restart sendiri saat dinyalakan | Daya/Boot |
| G05 | CPU sangat panas, kipas maksimal | Tampilan/Suhu |
| G06 | Mati mendadak saat beban berat | Daya/Boot |
| G07 | Layar biru (BSOD) memori | Storage/Memori |
| G08 | Artefak grafis, layar berkedip | Tampilan/Suhu |
| G09 | Driver grafis sering crash | Tampilan/Suhu |
| G10 | “Boot Device Not Found” | Storage/Memori |
| G11 | Booting lambat, sering freeze | Storage/Memori |
| G12 | Bunyi klik atau drive hilang | Storage/Memori |

### 2.2 Kerusakan (hipotesis akhir)

| ID | Kerusakan | Risiko | Deskripsi |
|----|-----------|--------|-----------|
| K01 | Power Supply (PSU) | Tinggi | Catu daya gagal menyuplai tegangan stabil ke motherboard dan komponen. |
| K02 | RAM / Memori | Sedang | Inisialisasi memori gagal saat POST atau sel memori rusak. |
| K03 | Overheating | Tinggi | Panas CPU tidak terbuang optimal sehingga memicu thermal shutdown. |
| K04 | Storage SSD/HDD | Kritis | Drive tidak terdeteksi, ada bad sector, atau bootloader korup. |
| K05 | GPU / Display | Sedang | Rendering gagal, VRAM bermasalah, atau sinyal video terputus. |

### 2.3 Fakta turunan (hasil penalaran antara)

Fakta turunan tidak dipilih pengguna; ia disimpulkan oleh aturan lalu dipakai aturan lain. Inilah yang membuat forward chaining berjalan berantai (gejala → fakta turunan → kerusakan).

| ID | Fakta turunan |
|----|---------------|
| D01 | Suplai daya tidak stabil |
| D02 | Pendinginan CPU tidak memadai |

### 2.4 Aturan IF-THEN dan bobot

Tiap aturan berbentuk **IF** semua premis terpenuhi **THEN** kesimpulan. Bobot: **MB** (measure of belief), **MD** (measure of disbelief), dan **CF pakar = MB − MD**. Aturan dengan dua premis memodelkan sinergi gejala (misalnya layar blank dan beep sekaligus lebih kuat menunjuk RAM).

| ID | IF (premis) | THEN (kesimpulan) | MB | MD | CF pakar |
|----|-------------|-------------------|----|----|----------|
| R01 | G01 (Mati total, kipas diam) | K01 (Power Supply (PSU)) | 0.95 | 0.05 | **0.90** |
| R02 | G04 (Restart sendiri saat dinyalakan) | D01 (Suplai daya tidak stabil) | 0.85 | 0.10 | **0.75** |
| R03 | G06 (Mati mendadak saat beban berat) | D01 (Suplai daya tidak stabil) | 0.65 | 0.10 | **0.55** |
| R04 | D01 (Suplai daya tidak stabil) | K01 (Power Supply (PSU)) | 0.90 | 0.05 | **0.85** |
| R05 | G05 (CPU sangat panas, kipas maksimal) | D02 (Pendinginan CPU tidak memadai) | 0.95 | 0.05 | **0.90** |
| R06 | D02 (Pendinginan CPU tidak memadai) | K03 (Overheating) | 0.95 | 0.05 | **0.90** |
| R07 | G05 (CPU sangat panas, kipas maksimal) **AND** G06 (Mati mendadak saat beban berat) | K03 (Overheating) | 0.95 | 0.05 | **0.90** |
| R08 | G06 (Mati mendadak saat beban berat) | K03 (Overheating) | 0.85 | 0.05 | **0.80** |
| R09 | G04 (Restart sendiri saat dinyalakan) | K03 (Overheating) | 0.60 | 0.10 | **0.50** |
| R10 | G02 (Layar blank, kipas menyala) | K02 (RAM / Memori) | 0.75 | 0.10 | **0.65** |
| R11 | G03 (Bunyi beep atau LED DRAM menyala) | K02 (RAM / Memori) | 0.95 | 0.05 | **0.90** |
| R12 | G07 (Layar biru (BSOD) memori) | K02 (RAM / Memori) | 0.85 | 0.05 | **0.80** |
| R13 | G02 (Layar blank, kipas menyala) **AND** G03 (Bunyi beep atau LED DRAM menyala) | K02 (RAM / Memori) | 0.98 | 0.02 | **0.96** |
| R14 | G10 (“Boot Device Not Found”) | K04 (Storage SSD/HDD) | 0.95 | 0.05 | **0.90** |
| R15 | G11 (Booting lambat, sering freeze) | K04 (Storage SSD/HDD) | 0.80 | 0.10 | **0.70** |
| R16 | G12 (Bunyi klik atau drive hilang) | K04 (Storage SSD/HDD) | 1.00 | 0.05 | **0.95** |
| R17 | G11 (Booting lambat, sering freeze) **AND** G12 (Bunyi klik atau drive hilang) | K04 (Storage SSD/HDD) | 0.98 | 0.02 | **0.96** |
| R18 | G02 (Layar blank, kipas menyala) | K05 (GPU / Display) | 0.70 | 0.10 | **0.60** |
| R19 | G08 (Artefak grafis, layar berkedip) | K05 (GPU / Display) | 0.95 | 0.05 | **0.90** |
| R20 | G09 (Driver grafis sering crash) | K05 (GPU / Display) | 0.85 | 0.05 | **0.80** |
| R21 | G08 (Artefak grafis, layar berkedip) **AND** G09 (Driver grafis sering crash) | K05 (GPU / Display) | 0.98 | 0.02 | **0.96** |

Total **21 aturan**: 4 aturan dengan lebih dari satu premis, dan 2 aturan yang memakai fakta turunan sebagai premis.

### 2.5 Pasangan gejala yang saling meniadakan (mutual exclusion)

Pasangan berikut tidak mungkin terjadi bersamaan. Antarmuka menampilkan banner konflik dan **menolak menjalankan diagnosa** sampai konflik diselesaikan (tombol *Ganti*).

| Pasangan | Alasan |
|----------|--------|
| G01 dan G02 | Mati total tidak mungkin disertai layar blank dengan kipas menyala. |
| G01 dan G03 | Tanpa daya sama sekali, tidak ada bunyi beep atau LED DRAM. |
| G01 dan G05 | Kipas diam bertentangan dengan kipas bekerja maksimal. |
| G02 dan G08 | Layar blank (tanpa sinyal) bertentangan dengan layar yang menampilkan artefak. |

### 2.6 Skala keyakinan pengguna (CF User)

| Pilihan | Nilai CF User |
|---------|---------------|
| Pasti | 1.0 |
| Yakin | 0.8 |
| Cukup yakin | 0.6 |
| Kurang yakin | 0.4 |
| Tidak tahu | 0.0 |

### 2.7 Sumber rujukan

- Metode Certainty Factor: Shortliffe, E. H., & Buchanan, B. G. (1975). *A model of inexact reasoning in medicine*. Mathematical Biosciences, 23(3–4), 351–379.
- Forward chaining dan struktur sistem pakar berbasis aturan: Giarratano, J. C., & Riley, G. D. (2005). *Expert Systems: Principles and Programming* (4th ed.). Course Technology.
- Gejala, hubungan gejala-kerusakan, dan langkah perbaikan: prosedur troubleshooting perangkat keras PC yang umum (membaca beep code/LED POST, uji tegangan PSU, MemTest86, status S.M.A.R.T, pemantauan suhu).
- **Catatan bobot:** nilai MB dan MD adalah estimasi penulis berdasarkan praktik troubleshooting umum dan belum divalidasi oleh pakar formal; nilai tersebut dapat diubah langsung di `knowledge_base.js`.

---

## 3. Metode Inferensi dan Contoh Perhitungan

### 3.1 Forward Chaining

Penalaran maju bersifat *data-driven*: dimulai dari fakta yang diketahui, lalu aturan dipicu sampai tidak ada kesimpulan baru. Implementasi ada pada fungsi `infer()` di `engine/inference_engine.js`.

1. **Working memory** diisi gejala pilihan pengguna beserta CF User. Gejala/CF yang tidak valid diabaikan dan dicatat sebagai peringatan.
2. **Agenda:** kumpulkan aturan yang belum terpicu dan **semua premisnya** bernilai CF > 0 (gejala atau fakta turunan).
3. **Picu** aturan pada *level* terendah terlebih dahulu. Level aturan dihitung dari basis pengetahuan (gejala = level 0; fakta turunan = 1 + level aturan yang menyimpulkannya). Urutan ini memastikan fakta turunan sudah final, yaitu semua buktinya sudah digabung, sebelum dipakai aturan berikutnya.
4. **Ulangi** langkah 2–3 sampai agenda kosong.
5. Urutkan kerusakan dari CF tertinggi. Bila tidak ada aturan terpicu, aplikasi menyatakan "belum ada kesimpulan" tanpa error.

Basis pengetahuan divalidasi saat dimuat: premis atau kesimpulan tidak dikenal, nilai MB/MD tidak wajar, ID aturan ganda, dan siklus aturan ditolak dengan pesan yang jelas.

### 3.2 Certainty Factor

| Langkah | Rumus |
|---------|-------|
| CF premis (konjungsi AND) | `CF premis = min(CF semua premis)` |
| CF satu aturan | `CF(H,E) = CF premis × CF pakar` |
| Menggabungkan bukti kedua dan seterusnya untuk hipotesis yang sama | `CF_combine = CF_lama + CF(H,E) × (1 − CF_lama)` |

Hasil tiap langkah dibulatkan ke 4 desimal.

### 3.3 Contoh penelusuran: skenario PSU

Input: **G01 = 1,0** (mati total), **G04 = 0,8** (restart sendiri), **G06 = 0,6** (mati saat beban berat).
Aturan yang terpicu: 6 dari 21 (R01, R02, R03, R04, R08, R09).

**Tahap 1: aturan level 1 (premis berupa gejala)**

Fakta turunan **D01 (Suplai daya tidak stabil)**:
- **R02** (IF G04 THEN D01): CF premis = G04=0.80 → 0.80; CF(H,E) = 0.80 × 0.75 = **0.6000**
  - CF_combine = CF(H,E) = 0.6000
- **R03** (IF G06 THEN D01): CF premis = G06=0.60 → 0.60; CF(H,E) = 0.60 × 0.55 = **0.3300**
  - CF_combine = 0.6000 + 0.3300 × (1 − 0.6000) = **0.7320**
  - **CF akhir D01 = 0.7320**

Kerusakan **K01** dari gejala langsung (R01):
- **R01** (IF G01 THEN K01): CF premis = G01=1.00 → 1.00; CF(H,E) = 1.00 × 0.90 = **0.9000**
  - CF_combine = CF(H,E) = 0.9000

**Tahap 2: aturan yang memakai fakta turunan** (D01 kini bernilai 0.7320)

- **R04** (IF D01 THEN K01): CF premis = D01=0.732 → 0.732; CF(H,E) = 0.732 × 0.85 = **0.6222**
  - CF_combine = 0.9000 + 0.6222 × (1 − 0.9000) = **0.9622**

**Hasil akhir K01 (Power Supply) = 0.9622 (96.2%)**

Sebagai pembanding, K03 (Overheating) ikut terpicu oleh G06 (R08) dan G04 (R09) dan mencapai **0.6880**, sehingga berada di peringkat kedua. Jadi hasil akhirnya: **K01 = 0.9622** (teratas), **K03 = 0.6880**. Perhitungan ini sama persis dengan yang ditampilkan tab *Jejak Inferensi* dan diverifikasi oleh kasus uji T01.

---

## 4. Fitur Penjelasan (Explanation Facility)

Aplikasi tidak hanya memberi jawaban, tetapi juga alasannya:

| Lokasi di aplikasi | Penjelasan yang ditampilkan |
|--------------------|-----------------------------|
| **Hasil Mesin Inferensi** | Kerusakan teratas, persentase CF, tingkat risiko, deskripsi, **fakta pemicu** (gejala dan fakta turunan beserta nilainya), dan langkah perbaikan. Tombol *Salin Hasil Diagnosa* menyalin laporan teks. |
| **Peringkat Hipotesis** | Semua kerusakan beserta CF combine. Klik satu baris untuk melihat aturan yang mendukungnya dalam bentuk `CF pakar × CF premis = CF(H,E)`. |
| **Jejak Inferensi → Working Memory & Status Kaidah** | Seluruh fakta di working memory (gejala dan fakta turunan), lalu daftar semua aturan dengan status **FIRED** atau **TIDAK TERPENUHI**. |
| **Jejak Inferensi → Rincian Kalkulasi CF** | Perhitungan langkah demi langkah per fakta turunan dan per kerusakan: CF premis, CF(H,E), dan CF_combine sampai CF akhir. |
| **Basis Pengetahuan** | Tabel kerusakan, mutual exclusion, dan seluruh aturan IF-THEN dengan MB, MD, CF pakar, serta penyaring menurut kesimpulan. |
| **Banner konflik** | Memberi tahu pasangan gejala yang bertentangan beserta alasannya, dan menawarkan penyelesaian satu klik. |

Hasil yang sudah usang (gejala diubah setelah diagnosa) diberi penanda *Input berubah* agar pengguna menjalankan ulang diagnosa.

---

## 5. Penanganan Input dan Error

| Situasi | Perilaku |
|---------|----------|
| Menekan *Jalankan Diagnosa* tanpa gejala | Pemberitahuan "Pilih minimal satu gejala dulu"; tidak crash. |
| Gejala bertentangan dipilih bersamaan | Banner konflik; diagnosa ditolak sampai diselesaikan. |
| Semua gejala berkeyakinan 0,0 atau tidak ada aturan yang cocok | Pesan "Belum ada kesimpulan", bukan error. |
| ID gejala tidak dikenal atau CF di luar 0–1 (pemanggilan langsung `infer()`) | Diabaikan dan dilaporkan di `result.warnings`. |
| Basis pengetahuan rusak (premis tak dikenal, siklus, MB < MD) | Pesan galat yang menjelaskan masalahnya saat halaman dimuat. |
| Browser tanpa Clipboard API | Penyalinan memakai metode cadangan; bila gagal, pengguna diberi tahu. |

---

## 6. Skenario Pengujian

Pengujian otomatis (`node tests/run_tests.js`) menjalankan 10 kasus uji dari `tests/test_cases.json`. Nilai CF yang diharapkan pada T01–T05 dihitung manual lebih dulu dengan rumus pada bagian 3.2, lalu dibandingkan dengan keluaran aplikasi (toleransi 0,0005). Kolom *Hasil keluaran aplikasi* di bawah dihasilkan langsung oleh program.

| ID | Skenario | Input (gejala dan CF User) | Hasil yang diharapkan | Hasil keluaran aplikasi | Status |
|----|----------|----------------------------|-----------------------|-------------------------|--------|
| T01 | Gejala khas PSU: mati total, restart sendiri, mati saat beban berat | G01(1), G04(0.8), G06(0.6) | K01 teratas, CF 0,9622; 6 aturan terpicu | K01 teratas, CF 0,9622; 6 aturan terpicu | Sesuai |
| T02 | Gejala khas RAM: layar blank, beep, BSOD memori | G02(0.8), G03(1), G07(0.8) | K02 teratas, CF 0,9960; 5 aturan terpicu | K02 teratas, CF 0,9960; 5 aturan terpicu | Sesuai |
| T03 | Gejala khas overheating: CPU panas, mati saat beban berat, restart | G05(1), G06(0.8), G04(0.6) | K03 teratas, CF 0,9866; 8 aturan terpicu | K03 teratas, CF 0,9866; 8 aturan terpicu | Sesuai |
| T04 | Gejala khas storage: Boot Device Not Found dan bunyi klik | G10(1), G12(0.8) | K04 teratas, CF 0,9760; 2 aturan terpicu | K04 teratas, CF 0,9760; 2 aturan terpicu | Sesuai |
| T05 | Gejala khas GPU: artefak grafis dan driver crash | G08(1), G09(0.8) | K05 teratas, CF 0,9916; 3 aturan terpicu | K05 teratas, CF 0,9916; 3 aturan terpicu | Sesuai |
| T06 | Gejala ambigu: hanya mati mendadak saat beban berat (mengarah ke K03, K01 kedua) | G06(1) | K03 teratas, CF 0,8000; K01 peringkat 2 | K03 teratas, CF 0,8000; K01 peringkat 2; 3 aturan terpicu | Sesuai |
| T07 | Tanpa gejala sama sekali (masukan kosong) | (kosong) | tidak ada kesimpulan; 0 aturan terpicu | tidak ada kesimpulan; 0 aturan terpicu | Sesuai |
| T08 | Gejala dipilih dengan keyakinan 0.0 (Tidak tahu) | G01(0), G10(0) | tidak ada kesimpulan; 0 aturan terpicu | tidak ada kesimpulan; 0 aturan terpicu | Sesuai |
| T09 | Masukan tidak valid (gejala tidak dikenal, CF di luar rentang) bersama satu gejala valid | G99(1), G05(5), G10(1) | K04 teratas, CF 0,9000; 2 peringatan | K04 teratas, CF 0,9000; 1 aturan terpicu; 2 peringatan | Sesuai |
| T10 | Gejala bertentangan: mati total (G01) bersama layar blank, kipas menyala (G02) | G01(1), G02(1) | 1 konflik terdeteksi | K01 teratas, CF 0,9000; 3 aturan terpicu; 1 konflik terdeteksi | Sesuai |

Pemeriksaan tambahan pada `run_tests.js` memastikan basis pengetahuan yang rusak (premis tidak dikenal, MB < MD, dan siklus aturan) ditolak oleh engine.

> Pada T10, mesin inferensi sendiri tetap dapat menghitung; yang menolak menjalankan diagnosa adalah antarmuka, lewat banner konflik. Engine menyediakan `detectConflicts()` yang dipakai antarmuka.

---

## 7. Mengganti Topik Sistem Pakar

Ubah hanya `knowledge_base/knowledge_base.js` (mesin inferensi dan antarmuka tidak perlu disentuh):

- `symptoms`: gejala `{ id, text, category }`
- `derivedFacts`: fakta turunan `{ id, text }`
- `damages`: kesimpulan akhir `{ id, name, description, repairSteps, risk }`
- `rules`: `{ id, premises: [...], conclusion, mb, md }` (CF pakar = MB − MD dihitung otomatis)
- `mutualExclusions`, `confidenceLevels`, `testScenarios`

Setelah mengubah, jalankan `node tests/run_tests.js` dan perbarui `tests/test_cases.json`.

## 8. Batasan

- CF pakar adalah estimasi, bukan hasil kalibrasi data nyata.
- Penggabungan CF mengasumsikan bukti dari aturan berbeda bersifat independen. Aturan gabungan (dua premis) dan aturan tunggal untuk gejala yang sama dapat menggandakan bobot bukti yang berkaitan.
- Hanya CF positif yang didukung (tanpa bukti yang menyangkal hipotesis).
- Hanya lima kelas kerusakan perangkat keras; masalah di luar itu (misalnya motherboard, sistem operasi) tidak dicakup.
