# Panduan Penerapan Otomasi SIRUP untuk OPD Baru

Panduan ringkas ini ditujukan bagi OPD/instansi yang baru pertama kali menerapkan proyek
[`sirup-otomasi`](https://github.com/yud1p3/sirup-otomasi) untuk mengelola RUP (Rencana Umum
Pengadaan) di SIRUP LKPP (`https://sirup.inaproc.id`).

> **Inti keberhasilan penerapan:** kustomisasi `config.json` yang tepat, lalu selalu
> **dry-run → pilot 1 item → eksekusi penuh → verifikasi**.

---

## 1. Hasil yang diharapkan

Setelah mengikuti panduan ini, OPD Anda dapat:

1. Mendelegasikan kegiatan RKA dari PA ke PPK.
2. Menandai rekening RKA sebagai **P (Penyedia)**, **NP (Non-Pengadaan)**, atau **S** dan
   membuat paket RUP draft.
3. Melengkapi field wajib paket (jenis, metode, jadwal, TKDN, UMKM, lokasi) hingga status 12.
4. Finalisasi draf (FD) hingga status 2.
5. Mengumumkan paket hingga status 3 (Terumumkan).
6. Mengecek konsistensi data: RKA ↔ Kelola Program ↔ Struktur Anggaran ↔ paket RUP ↔ Moner.

---

## 2. Prasyarat & checklist tools

| Komponen | Kebutuhan | Keterangan |
|---|---|---|
| Node.js | ≥ 22 (disarankan 24) | Tanpa `npm install`; memakai `fetch` & `WebSocket` bawaan. |
| Google Chrome | Stabil terbaru (native/Flatpak) | Browser utama; Brave juga didukung. |
| Git | Terbaru | Untuk mengkloning repo. |
| CodeBuddy Code | Opsional (disarankan) | Asisten AI terminal; skill tersedia di `skill/SKILL.md`. |
| Akun SIRUP | Aktif, peran PA/KPA dan/atau PPK | Login manual via SSO INAPROC. |

Cek versi:
```bash
node --version     # >= v22
google-chrome --version   # atau: flatpak run com.google.Chrome --version
git --version
```

---

## 3. Langkah 1 — Unduh proyek & siapkan config

```bash
git clone https://github.com/yud1p3/sirup-otomasi.git
cd sirup-otomasi
cp config.contoh-opd-baru.json config.json
```

Contoh siap pakai tersedia di [`config.contoh-opd-baru.json`](../config.contoh-opd-baru.json).
Semua nilai contoh (`lokasi`, aturan, jadwal, tagging) **wajib disesuaikan** dengan OPD Anda.

`config.json` **tidak boleh di-commit** (sudah masuk `.gitignore`).

---

## 4. Langkah 2 — Kustomisasi `config.json` (tahap paling krusial)

Isi `config.json` menentukan hasil akhir otomasi. Sesuaikan bagian berikut:

### 4.1 Identitas & lokasi
```json
{
  "tahunAnggaran": 2027,
  "baseUrl": "https://sirup.inaproc.id",
  "cdpPort": 9222,
  "browser": "auto",
  "lokasi": {
    "id_provinsi": "15",
    "id_kabupaten": "14831",
    "detil_lokasi": "Nama Instansi Anda"
  }
}
```
- `id_provinsi` / `id_kabupaten` harus sesuai kode wilayah pada data SIRUP OPD Anda.
- `detil_lokasi` adalah nama instansi yang tampil di field lokasi paket.

### 4.2 Aturan jenis & metode paket (`paket.aturan`)
Daftar aturan **berurutan (first-match)**. Entri pertama yang regex-nya cocok dengan nama paket
yang dipakai.

```json
"aturan": [
  { "nama": "Tagihan listrik", "cocok": "tagihan listrik", "jenis": 4, "metode": 16 },
  { "nama": "Jasa konsultansi", "cocok": "jasa konsultansi", "jenis": 3, "metode": 8 },
  { "nama": "Barang lainnya (e-purchasing)", "cocok": "^(belanja|hadiah)", "jenis": 1, "metode": 9 }
]
```

Kode **jenis**: 1 = Barang, 2 = Pekerjaan Konstruksi, 3 = Jasa Konsultansi, 4 = Jasa Lainnya.  
Kode **metode**: 9 = E-Purchasing, 8 = Pengadaan Langsung, 7 = Penunjukan Langsung,
15 = Seleksi, 13 = Tender, 14 = Tender Cepat, **16 = Dikecualikan**.

Tips:
- Letakkan aturan spesifik (mis. listrik, benda pos, pajak, konsultansi) di atas aturan umum.
- Jika ada nama paket yang tidak cocok dengan aturan mana pun, `lengkapi-paket.mjs` akan gagal
  dan memberitahu paket mana yang perlu ditambah aturannya.
- Uji hasil klasifikasi dengan dry-run sebelum eksekusi.

### 4.3 Jadwal (`paket.jadwalDefault` & `paket.jadwalKhusus`)
Format `YYYY-MM`:
```json
"jadwalDefault": {
  "pemilihan":   ["2027-01", "2027-01"],
  "kontrak":     ["2027-02", "2027-12"],
  "pemanfaatan": ["2027-02", "2027-12"]
},
"jadwalKhusus": {
  "70333103": {
    "jenis": 1, "metode": 8,
    "pemilihan": ["2027-01", "2027-01"],
    "kontrak": ["2027-02", "2027-02"],
    "pemanfaatan": ["2027-02", "2027-02"],
    "catatan": "Contoh paket dengan jadwal khusus"
  }
}
```
Aturan validasi SIRUP: awal ≤ akhir; akhir pemilihan ≤ awal kontrak/pemanfaatan.

### 4.4 Aturan tagging (`tagging`)
Menentukan rekening RKA yang ditandai **NP (Non-Pengadaan)**, **P (Penyedia)**, atau **S**.
Sesuaikan pola nama rekening dengan pola akun di OPD Anda:
```json
"tagging": {
  "npPatterns": [
    "honorarium",
    "jasa pegawai pemerintah dengan perjanjian kerja",
    "iuran jaminan",
    "perjalanan dinas",
    "jasa juri",
    "jasa pengelolaan bmd",
    "jasa tenaga ahli"
  ],
  "kebersihanPattern": "jasa tenaga kebersihan",
  "kebersihanMinPagu": 1000000,
  "mixedPatterns": ["penghargaan atas suatu prestasi"],
  "mixedItemNpPatterns": ["hadiah juara"],
  "mixedItemPPatterns": ["hadiah trophy"]
}
```

### 4.5 Field lain
- `paket.tkdn` / `paket.umkm`: `true`/`false` sesuai kebijakan OPD.
- `browser`: `auto` / `chrome` / `brave`.
- `cdpPort`: default `9222`.

### 4.6 Cara memvalidasi config
1. Jalankan `node lengkapi-paket.mjs` (dry-run) → periksa daftar paket, jenis, metode, jadwal.
2. Jalankan `node tagging.mjs --dry-run` → periksa ringkasan P/NP per rekening/sub kegiatan.
3. Perbaiki aturan sampai hasil dry-run sesuai; baru lanjut ke eksekusi.

---

## 5. Langkah 3 — Browser CDP & login SIRUP

Tutup semua jendela Chrome yang memakai profil yang sama, lalu buka dengan port debug:

```bash
# Google Chrome native
google-chrome --remote-debugging-port=9222 --remote-allow-origins=* \
  --user-data-dir="$HOME/.sirup-chrome-profile"

# Google Chrome Flatpak
flatpak run com.google.Chrome --remote-debugging-port=9222 --remote-allow-origins=* \
  --user-data-dir="$HOME/.sirup-chrome-profile"
```

1. Login manual ke SSO INAPROC di browser tersebut.
2. Buka SIRUP, pilih tahun anggaran dan persona sesuai tahap.
3. Cek koneksi: `node cdp-eval.mjs "location.href"`.
4. Jika ingin dua persona aktif bersamaan, gunakan profil dan port berbeda (mis. 9222 PPK,
   9223 PA/KPA) serta config terpisah: `SIRUP_CONFIG=config-pa.json node umumkan-paket.mjs`.

---

## 6. Langkah 4 (opsional) — CodeBuddy Code

```bash
mkdir -p ~/.codebuddy/skills/sirup-otomasi
cp skill/SKILL.md ~/.codebuddy/skills/sirup-otomasi/SKILL.md
cd ~/sirup-otomasi
codebuddy
```
Contoh prompt: *“Jalankan dry-run lengkapi-paket dan jelaskan ringkasannya.”*,
*“Uji pilot lengkapi untuk paket <id>, lalu verifikasi.”*

---

## 7. Langkah 5 — Eksekusi bertahap

Semua script **default dry-run**. Eksekusi nyata wajib `--eksekusi --ya`. Uji pilot satu item
dulu sebelum semua.

| Tahap | Script | Persona | Dry-run | Pilot | Eksekusi penuh |
|---|---|---|---|---|---|
| 1. Delegasi PA → PPK | `delegasi.mjs` | PA | `node delegasi.mjs --dry-run` | — | `node delegasi.mjs --eksekusi --ya` |
| 2. Tarik RKA | `explore-rka.mjs` | PA/PPK | `node explore-rka.mjs` | — | (read-only) |
| 3. Tagging + generate paket | `tagging.mjs` | PA/PPK | `node tagging.mjs --dry-run` | `node tagging.mjs --eksekusi --ya --sub <idSub>` | `node tagging.mjs --eksekusi --ya` |
| 4. Lengkapi paket (11 → 12) | `lengkapi-paket.mjs` | PPK | `node lengkapi-paket.mjs` | `node lengkapi-paket.mjs --eksekusi --ya --paket <id>` | `node lengkapi-paket.mjs --eksekusi --ya` |
| 5. Finalisasi FD (12 → 2) | `finalisasi-paket.mjs` | PPK | `node finalisasi-paket.mjs` | `node finalisasi-paket.mjs --eksekusi --ya --paket <id>` | `node finalisasi-paket.mjs --eksekusi --ya` |
| 6. Umumkan (2 → 3) | `umumkan-paket.mjs` | PA/KPA | `node umumkan-paket.mjs` | `node umumkan-paket.mjs --eksekusi --ya --paket <id>` | `node umumkan-paket.mjs --eksekusi --ya` |

Status paket RUP Penyedia: **11** draft belum lengkap → **12** draft lengkap → **2** Final Draft
(FD) → **3** Terumumkan (U).

---

## 8. Langkah 6 — Verifikasi

```bash
node cek-konsistensi.mjs
# atau JSON: node cek-konsistensi.mjs --json
```

Yang harus **OK**:
- Total RKA = Total Kelola Program = Total Struktur Anggaran = Moner Pagu Program.
- RKA Operasi/Modal/BTT = Struktur Anggaran Operasi/Modal/BTT.
- Pagu Penyedia (P) = total paket RUP = Moner Pagu Pengadaan.
- Pagu Terumumkan = total paket RUP status 3; Moner Selisih = 0.
- NP = Total RKA − total paket RUP.
- Belum Teridentifikasi = 0.

Catatan:
- **Struktur Anggaran:** jika Belanja Modal 0/tidak cocok, perbarui manual lewat tombol
  **Perbarui Struktur Anggaran** (hanya mengubah ringkasan; tidak menyentuh RKA/tagging/paket).
  Hindari langsung **Generate RKA** dari SIPD karena dapat memuat ulang data RKA.
- **Moner** memperbarui data setiap 3 jam setelah menu diakses.
- **Rekap KLPD** (`/sirup/rekap/klpd/...`) memakai snapshot/cache server yang jadwalnya tidak
  tercantum di halaman; jika masih 0 padahal Moner sudah 100%, tunggu refresh atau laporkan ke
  helpdesk LKPP.

---

## 9. Keamanan & tata kelola data

- Jangan pernah commit `config.json`, folder profil browser, `rekaman/`, log, atau laporan
  berisi data pegawai/SKPD.
- Script tidak menyimpan password/OTP; sesi login tetap di browser.
- Gunakan akun resmi; uji pilot sebelum eksekusi penuh; simpan log di `rekaman/`.

---

## 10. Troubleshooting ringkas

| Gejala | Solusi |
|---|---|
| CDP tidak tersambung | Pastikan Chrome dibuka dengan `--remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir=...`; cek `curl http://127.0.0.1:9222/json/version`. |
| Tab SIRUP tidak ditemukan / 403 | Pastikan tab SIRUP terbuka dengan persona yang benar (PPK untuk lengkapi/finalisasi; PA/KPA untuk umumkan). |
| `lengkapi-paket.mjs` gagal “tidak ada aturan cocok” | Tambahkan regex paket tersebut di `paket.aturan`. |
| Hasil simpan RAGU / lokasi kosong | Periksa `lokasi.id_kabupaten` dan `id_provinsi` di config. |
| Sesi habis / 401 | Login ulang manual di browser lalu jalankan ulang script. |
| Modal Struktur Anggaran 0 | Perbarui manual via tombol **Perbarui Struktur Anggaran**. |

---

## 11. Checklist go-live OPD baru

- [ ] Node.js ≥ 22, Chrome, Git terpasang.
- [ ] Repo dikloning dan `config.json` dibuat dari `config.example.json`.
- [ ] `lokasi` (provinsi/kabupaten/nama instansi) sesuai OPD.
- [ ] `paket.aturan` mencakup seluruh pola nama paket OPD (dry-run tidak ada yang gagal).
- [ ] `jadwalDefault` & `jadwalKhusus` sesuai kebutuhan.
- [ ] Aturan `tagging` (NP/P/S) sesuai pola rekening OPD.
- [ ] Browser CDP tersambung dan login SIRUP berhasil (persona PPK & PA/KPA).
- [ ] Semua tahap sudah dry-run dan pilot 1 item berhasil.
- [ ] `node cek-konsistensi.mjs` menunjukkan semua OK.
- [ ] Log & dokumentasi tersimpan; tidak ada file rahasia yang di-commit.

---

## Referensi

- Repo: https://github.com/yud1p3/sirup-otomasi
- Panduan lengkap: [`PANDUAN-OTOMASI-SIRUP.pdf`](PANDUAN-OTOMASI-SIRUP.pdf)
- Skill CodeBuddy: [`../skill/SKILL.md`](../skill/SKILL.md)
