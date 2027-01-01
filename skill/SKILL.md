---
name: sirup-otomasi
description: "Otomasi SIRUP (sirup.inaproc.id) via Chrome/Brave CDP: delegasi PA->PPK, tagging RKA, generate/lengkapi/finalisasi/umumkan paket RUP. Gunakan saat user membahas SIRUP, RUP, RKA, tagging rekening, delegasi PPK, paket, atau folder project sirup-otomasi."
---

# Panduan Kerja CodeBuddy — Proyek SIRUP Otomasi

## Alur kerja wajib
1. Baca `config.json` (atau `config.example.json` bila belum ada) dan pahami `tahunAnggaran`, `lokasi`, aturan `tagging`, aturan `paket`, serta `jadwalKhusus`.
2. Pastikan browser (Chrome/Brave) berjalan dengan CDP port sesuai `cdpPort` (default 9222) dan tab SIRUP sudah login dengan persona yang benar.
3. **Selalu jalankan mode dry-run dulu**, tunjukkan ringkasan rencana ke user, minta konfirmasi, lalu uji `--paket <id>`/`--sub <id>` sebelum eksekusi penuh.
4. Eksekusi penuh hanya dengan `--eksekusi --ya`. Catat log di `rekaman/`.
5. Jangan pernah menyarankan commit `config.json`, `profil/`, `rekaman/`, atau log berisi data pribadi.

## Script
| Script | Fungsi | Persona |
|---|---|---|
| `delegasi.mjs` | delegasi kegiatan PA → PPK (`--dry-run`, `--eksekusi --ya`, `--ppk <id|nama>`, `--tahun`) | PA |
| `explore-rka.mjs` | tarik RKA read-only ke `rekaman/rka-data.json` + `rka-raw/` | PA/PPK |
| `tagging.mjs` | tagging P/NP/S + generate paket (`--dry-run`, `--eksekusi --ya [--tanpa-generate] [--sub <id>]`) | PA/PPK |
| `lengkapi-paket.mjs` | lengkapi paket status 11 → 12 (`--eksekusi --ya [--paket <id>]`) | PPK |
| `finalisasi-paket.mjs` | FD status 12 → 2 (`--eksekusi --ya [--paket <id>]`) | PPK |
| `umumkan-paket.mjs` | umumkan status 2 → 3 (`--eksekusi --ya [--paket <id>]`) | PA/KPA |
| `cek-konsistensi.mjs` | cek konsistensi RKA ↔ Kelola Program ↔ Struktur Anggaran ↔ paket RUP ↔ Moner (P/NP/terumumkan), read-only (`--tahun`, `--json`) | PA/PPK |
| `cdp-eval.mjs "<js>" [id]` | evaluasi JS di tab SIRUP | utilitas |

## Status paket RUP Penyedia
`11` draft belum lengkap → `12` draft lengkap → `2` Final Draft (FD) → `3` Terumumkan (U).

## Endpoint penting
- Daftar paket: `/sirup/datatablectr/dataruppenyedia2018?tahun=<thn>` (DataTables 17 kolom; [9]=status, [7]=final, [8]=umum).
- Edit paket: GET `/sirup/rup/editpaketpenyedia?idPaket=<id>`, POST `/sirup/rup/simpanpaketpenyedia1618`.
- Finalisasi: POST `/sirup/rup/finalisasidraft` body `sDataFinal=<id>=on&...&penyediaAtauSwakelola=penyedia`.
- Umumkan: POST `/sirup/rup/umumkan` body `sData=<id>=on&...&penyediaAtauSwakelola=penyedia`.
- Detail paket: GET `/sirup/penyedia/<id>`.
- Kelola Program: `/sirup/datatablectr/datatablelistprogramdaerahwithoutsubsatker` (DataTables).
- Status identifikasi RKA per sub: `/sirup/rkadctr/rkadaerahkontenstatus`; rincian akun: `/sirup/rkadctr/rkadaerahkontentable`.
- Moner publik: `/sirup/monerctr/getpaginateddatatablesprogram` (pagu, pagu_pengadaan, terumumkan, selisih).
- Struktur Anggaran: GET `/sirup/strukturanggaranctr/strukturanggarannew`, simpan manual POST `/sirup/strukturanggaranctr/simpanstrukturanggaranpemda`.
- `cek-konsistensi.mjs` memeriksa: Total RKA = Kelola Program = Struktur Anggaran = Moner (Pagu Program); Operasi/Modal/BTT cocok; Total paket RUP = P = Moner Pagu Pengadaan; Terumumkan = paket RUP status 3; NP = Total RKA − paket RUP; Belum Teridentifikasi = 0; Moner Selisih = 0.
- Jika Modal Struktur Anggaran 0/selisih, perbarui manual lewat tombol "Perbarui Struktur Anggaran" — jangan langsung Generate RKA SIPD (bisa memuat ulang data RKA/tagging).

## Aturan kustomisasi
- Aturan tagging P/NP/S: `config.json` → `tagging`.
- Aturan jenis/metode paket: `config.json` → `paket.aturan` (regex `cocok` berurutan, first-match).
- Jadwal khusus per ID paket: `config.json` → `paket.jadwalKhusus`.
- Dikecualikan memakai kode metode `16` (override body + `metode_dikecualikan=16`).
- Lokasi kabupaten di form edit dimuat via AJAX; script sudah override `paketLokasi[0].id_kabupaten` di body.

Lihat `docs/PANDUAN-OTOMASI-SIRUP.pdf` untuk panduan lengkap.
