# SIRUP Otomasi

Perangkat bantu otomasi pengelolaan **RUP (Rencana Umum Pengadaan)** pada [SIRUP](https://sirup.inaproc.id) — LKPP, melalui **Google Chrome / Brave** yang dibuka dengan mode remote debugging (CDP). Cocok dipakai oleh PA/KPA dan PPK di dinas/instansi mana pun.

> **Panduan lengkap berilustrasi (PDF):** [`docs/PANDUAN-OTOMASI-SIRUP.pdf`](docs/PANDUAN-OTOMASI-SIRUP.pdf)
>
> **Panduan penerapan untuk OPD baru (PDF):** [`docs/PANDUAN-OPD-BARU.pdf`](docs/PANDUAN-OPD-BARU.pdf) · [versi Markdown](docs/PANDUAN-OPD-BARU.md)

## Fitur

| Script | Fungsi | Peran |
|---|---|---|
| `delegasi.mjs` | Delegasi kegiatan PA → PPK | PA |
| `explore-rka.mjs` | Tarik data RKA (read-only) untuk analisis | PA/PPK |
| `tagging.mjs` | Tagging rekening RKA (P/NP/S) + generate paket | PA/PPK |
| `lengkapi-paket.mjs` | Lengkapi field wajib paket (status 11 → 12) | PPK |
| `finalisasi-paket.mjs` | Finalisasi draf / FD (status 12 → 2) | PPK |
| `umumkan-paket.mjs` | Umumkan paket (status 2 → 3) | PA/KPA |
| `cek-konsistensi.mjs` | Cek konsistensi RKA ↔ Kelola Program ↔ Struktur Anggaran ↔ RUP ↔ Moner (P/NP/terumumkan), read-only | PA/PPK |
| `cdp-eval.mjs` | Evaluasi JS cepat di tab SIRUP | utilitas |

Semua script **default dry-run** (tidak mengubah data). Eksekusi nyata memakai `--eksekusi --ya` dan mendukung `--paket <id>` untuk uji pilot.

## Prasyarat

- **Node.js ≥ 22** (disarankan 24) — script memakai `fetch` dan `WebSocket` bawaan Node.
- **Google Chrome** (disarankan, native atau Flatpak) atau Brave.
- Akun SIRUP yang sudah aktif (PA/KPA dan/atau PPK).
- Git (untuk kloning) dan opsional [CodeBuddy Code](https://cnb.cool/codebuddy/codebuddy-code) sebagai asisten AI.

## Mulai cepat

```bash
git clone https://github.com/yud1p3/sirup-otomasi.git
cd sirup-otomasi
cp config.contoh-opd-baru.json config.json   # lalu sesuaikan dengan dinas Anda
```

1. Tutup semua jendela Chrome, lalu buka dengan port debug (disarankan profil khusus):

   ```bash
   # Google Chrome native
   google-chrome --remote-debugging-port=9222 --remote-allow-origins=* \
     --user-data-dir="$HOME/.sirup-chrome-profile"

   # Google Chrome Flatpak
   flatpak run com.google.Chrome --remote-debugging-port=9222 --remote-allow-origins=* \
     --user-data-dir="$HOME/.sirup-chrome-profile"

   # Brave Flatpak
   flatpak run com.brave.Browser --remote-debugging-port=9222 --remote-allow-origins=*
   ```

2. Login SSO INAPROC di browser tersebut, buka SIRUP, pilih persona (PA/KPA atau PPK) dan tahun anggaran.
3. Jalankan dry-run, periksa rencana, lalu eksekusi (pilot 1 item dulu):

   ```bash
   node delegasi.mjs --dry-run
   node tagging.mjs --dry-run
   node lengkapi-paket.mjs
   node finalisasi-paket.mjs
   node umumkan-paket.mjs
   node cek-konsistensi.mjs
   ```

## Konfigurasi

Salin `config.contoh-opd-baru.json` (atau `config.example.json`) menjadi `config.json` (file ini di-`.gitignore`). Aturan spesifik dinas — pola NP/P, aturan jenis & metode paket, jadwal khusus, lokasi — diatur di sana. Lihat panduan PDF untuk penjelasan tiap field dan contoh adaptasi.

## Keamanan

- **Jangan pernah commit** `config.json`, folder profil browser, folder `rekaman/`, log, atau laporan berisi data pegawai/SKPD.
- Gunakan akun resmi dan uji `--dry-run` sebelum `--eksekusi --ya`.
- Script hanya menyambung ke browser yang sudah Anda login; kredensial tidak disimpan oleh script.

## Lisensi

MIT — lihat [LICENSE](LICENSE).
