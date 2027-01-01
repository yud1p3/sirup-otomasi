#!/usr/bin/env python3
"""Membuat panduan onboarding OPD baru: docs/PANDUAN-OPD-BARU.pdf"""
import os
import sys
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak

sys.path.insert(0, os.path.dirname(__file__))
import make_guide_pdf as g  # reuse fonts, styles, helpers

BASE = g.BASE
OUT = os.path.join(BASE, 'docs', 'PANDUAN-OPD-BARU.pdf')
M, W, H = g.M, g.W, g.H


def on_page(canvas, doc):
    canvas.saveState()
    if doc.page > 1:
        canvas.setStrokeColor(g.LINE)
        canvas.setLineWidth(0.5)
        canvas.line(M, H - 34, W - M, H - 34)
        canvas.setFont('DejaVu', 7.5)
        canvas.setFillColor(g.GREY)
        canvas.drawString(M, H - 28, 'Panduan Penerapan Otomasi SIRUP untuk OPD Baru')
        canvas.drawRightString(W - M, H - 28, 'sirup-otomasi')
        canvas.line(M, 32, W - M, 32)
        canvas.drawString(M, 22, 'Lisensi MIT — uji dry-run dan pilot sebelum eksekusi penuh.')
        canvas.drawRightString(W - M, 22, 'Halaman %d' % doc.page)
    canvas.restoreState()


def build():
    doc = SimpleDocTemplate(
        OUT, pagesize=A4, leftMargin=M, rightMargin=M,
        topMargin=44, bottomMargin=42,
        title='Panduan Penerapan Otomasi SIRUP untuk OPD Baru',
        author='Yudi Purwanto',
        subject='Onboarding OPD baru untuk proyek sirup-otomasi',
    )
    s = []
    A = s.append
    E = s.extend
    P, code, callout, table = g.P, g.code, g.callout, g.table

    # Header halaman pertama
    A(Spacer(1, 6))
    A(Paragraph('Panduan Penerapan Otomasi SIRUP', ParagraphStyle(
        't1', fontName='DejaVu-Bold', fontSize=22, leading=27, textColor=g.NAVY)))
    A(Paragraph('Untuk OPD / Instansi Baru', ParagraphStyle(
        't2', fontName='DejaVu-Bold', fontSize=15, leading=20, textColor=g.BLUE, spaceAfter=6)))
    A(P('Panduan ringkas bagi OPD yang baru pertama kali menerapkan proyek <b>sirup-otomasi</b> '
        'untuk mengelola RUP (Rencana Umum Pengadaan) di SIRUP LKPP. Inti keberhasilan penerapan: '
        '<b>kustomisasi config.json yang tepat</b>, lalu selalu <b>dry-run → pilot 1 item → '
        'eksekusi penuh → verifikasi</b>.'))
    A(Spacer(1, 4))

    A(P('1. Hasil yang diharapkan', 'h1'))
    E(g.li([
        'Mendelegasikan kegiatan RKA dari PA ke PPK.',
        'Menandai rekening RKA sebagai <b>P (Penyedia)</b>, <b>NP (Non-Pengadaan)</b>, atau <b>S</b> lalu membuat paket RUP draft.',
        'Melengkapi field wajib paket (jenis, metode, jadwal, TKDN, UMKM, lokasi) hingga status 12.',
        'Finalisasi draf (FD) hingga status 2, lalu mengumumkan paket hingga status 3 (Terumumkan).',
        'Mengecek konsistensi: RKA ↔ Kelola Program ↔ Struktur Anggaran ↔ paket RUP ↔ Moner.',
    ]))

    A(P('2. Prasyarat & checklist tools', 'h1'))
    A(table([
        ['Komponen', 'Kebutuhan', 'Keterangan'],
        ['<b>Node.js</b>', '≥ 22 (disarankan 24)', 'Tanpa <font name="DejaVuMono" size="8">npm install</font>; memakai <font name="DejaVuMono" size="8">fetch</font> & <font name="DejaVuMono" size="8">WebSocket</font> bawaan.'],
        ['<b>Google Chrome</b>', 'Stabil terbaru (native/Flatpak)', 'Browser utama; Brave juga didukung.'],
        ['<b>Git</b>', 'Terbaru', 'Untuk mengkloning repo.'],
        ['<b>CodeBuddy Code</b>', 'Opsional (disarankan)', 'Skill tersedia di <font name="DejaVuMono" size="8">skill/SKILL.md</font>.'],
        ['<b>Akun SIRUP</b>', 'Aktif, peran PA/KPA dan/atau PPK', 'Login manual via SSO INAPROC.'],
    ], [95, 140, g.CW - 235]))

    A(P('3. Unduh proyek & siapkan config', 'h1'))
    A(code('''git clone https://github.com/yud1p3/sirup-otomasi.git
cd sirup-otomasi
cp config.contoh-opd-baru.json config.json
node --version     # pastikan >= v22'''))
    A(Spacer(1, 4))
    A(P('Contoh siap pakai tersedia di <font name="DejaVuMono" size="8.5">config.contoh-opd-baru.json</font>. '
        'Semua nilai contoh (lokasi, aturan, jadwal, tagging) <b>wajib disesuaikan</b> dengan OPD Anda.'))
    A(P('Berkas <font name="DejaVuMono" size="8.5">config.json</font> berisi data instansi dan '
        '<b>tidak boleh di-commit</b> (sudah masuk <font name="DejaVuMono" size="8.5">.gitignore</font>).'))

    A(PageBreak())
    A(P('4. Kustomisasi config.json (tahap paling krusial)', 'h1'))
    A(P('Isi config menentukan hasil akhir otomasi. Sesuaikan bagian berikut:'))

    A(P('4.1 Identitas & lokasi', 'h2'))
    A(code('''{
  "tahunAnggaran": 2027,
  "baseUrl": "https://sirup.inaproc.id",
  "cdpPort": 9222,
  "browser": "auto",
  "lokasi": {
    "id_provinsi": "15",
    "id_kabupaten": "14831",
    "detil_lokasi": "Nama Instansi Anda"
  }
}'''))
    A(Spacer(1, 3))
    A(P('Kode <font name="DejaVuMono" size="8.5">id_provinsi</font> dan '
        '<font name="DejaVuMono" size="8.5">id_kabupaten</font> harus sesuai kode wilayah SIRUP OPD Anda; '
        '<font name="DejaVuMono" size="8.5">detil_lokasi</font> adalah nama instansi yang tampil di paket.'))

    A(P('4.2 Aturan jenis & metode paket (paket.aturan)', 'h2'))
    A(P('Daftar aturan <b>berurutan (first-match)</b>; entri pertama yang regex-nya cocok dengan nama paket yang dipakai.'))
    A(code('''"aturan": [
  { "nama": "Tagihan listrik", "cocok": "tagihan listrik", "jenis": 4, "metode": 16 },
  { "nama": "Jasa konsultansi", "cocok": "jasa konsultansi", "jenis": 3, "metode": 8 },
  { "nama": "Barang lainnya (e-purchasing)", "cocok": "^(belanja|hadiah)", "jenis": 1, "metode": 9 }
]'''))
    A(Spacer(1, 4))
    A(P('<b>Jenis:</b> 1 = Barang, 2 = Pekerjaan Konstruksi, 3 = Jasa Konsultansi, 4 = Jasa Lainnya. '
        '<b>Metode:</b> 9 = E-Purchasing, 8 = Pengadaan Langsung, 7 = Penunjukan Langsung, '
        '15 = Seleksi, 13 = Tender, 14 = Tender Cepat, <b>16 = Dikecualikan</b>.'))
    E(g.li([
        'Letakkan aturan spesifik (listrik, benda pos, pajak, konsultansi) di atas aturan umum.',
        'Jika ada nama paket yang tidak cocok dengan aturan mana pun, <font name="DejaVuMono" size="8.5">lengkapi-paket.mjs</font> akan gagal dan menyebut paket tersebut.',
        'Uji klasifikasi dengan dry-run sebelum eksekusi.',
    ]))

    A(P('4.3 Jadwal (jadwalDefault & jadwalKhusus)', 'h2'))
    A(code('''"jadwalDefault": {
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
}'''))
    A(Spacer(1, 3))
    A(P('Format <font name="DejaVuMono" size="8.5">YYYY-MM</font>. Validasi SIRUP: awal ≤ akhir; '
        'akhir pemilihan ≤ awal kontrak/pemanfaatan.'))

    A(P('4.4 Aturan tagging (P / NP / S)', 'h2'))
    A(P('Menentukan rekening RKA yang ditandai <b>NP (Non-Pengadaan)</b>, <b>P (Penyedia)</b>, atau <b>S</b>. '
        'Sesuaikan pola nama rekening dengan pola akun di OPD Anda: <font name="DejaVuMono" size="8.5">npPatterns</font>, '
        '<font name="DejaVuMono" size="8.5">kebersihanPattern</font>, '
        '<font name="DejaVuMono" size="8.5">kebersihanMinPagu</font>, '
        '<font name="DejaVuMono" size="8.5">mixedPatterns</font>, '
        '<font name="DejaVuMono" size="8.5">mixedItemNpPatterns</font>, '
        '<font name="DejaVuMono" size="8.5">mixedItemPPatterns</font>.'))
    A(P('Field lain: <font name="DejaVuMono" size="8.5">paket.tkdn</font>, '
        '<font name="DejaVuMono" size="8.5">paket.umkm</font>, '
        '<font name="DejaVuMono" size="8.5">browser</font> (auto/chrome/brave), '
        '<font name="DejaVuMono" size="8.5">cdpPort</font> (default 9222).'))

    A(P('4.5 Validasi config', 'h2'))
    A(code('''node lengkapi-paket.mjs        # dry-run: cek daftar paket, jenis, metode, jadwal
node tagging.mjs --dry-run      # cek ringkasan P/NP per rekening/sub kegiatan'''))
    A(Spacer(1, 4))
    A(callout('Kunci',
              'Perbaiki aturan di <font name="DejaVuMono" size="8">config.json</font> sampai hasil dry-run '
              'sesuai dengan kebijakan OPD Anda, baru lanjut ke eksekusi.', g.LORANGE, g.ORANGE))

    A(P('5. Browser CDP & login SIRUP', 'h1'))
    A(P('Tutup semua jendela Chrome dengan profil yang sama, lalu buka dengan port debug (profil khusus disarankan):'))
    A(code('''# Google Chrome native
google-chrome --remote-debugging-port=9222 --remote-allow-origins=* \\
  --user-data-dir="$HOME/.sirup-chrome-profile"

# Google Chrome Flatpak
flatpak run com.google.Chrome --remote-debugging-port=9222 --remote-allow-origins=* \\
  --user-data-dir="$HOME/.sirup-chrome-profile"'''))
    A(Spacer(1, 4))
    E(g.li([
        'Login manual ke SSO INAPROC di browser tersebut.',
        'Buka SIRUP, pilih tahun anggaran dan persona sesuai tahap.',
        'Cek koneksi: <font name="DejaVuMono" size="8.5">node cdp-eval.mjs "location.href"</font>.',
        'Untuk dua persona bersamaan: profil & port berbeda (mis. 9222 PPK, 9223 PA/KPA) + config terpisah via <font name="DejaVuMono" size="8.5">SIRUP_CONFIG=config-pa.json</font>.',
    ]))

    A(P('6. CodeBuddy Code (opsional)', 'h1'))
    A(code('''mkdir -p ~/.codebuddy/skills/sirup-otomasi
cp skill/SKILL.md ~/.codebuddy/skills/sirup-otomasi/SKILL.md
cd ~/sirup-otomasi
codebuddy'''))
    A(Spacer(1, 3))
    A(P('Contoh prompt: “Jalankan dry-run lengkapi-paket dan jelaskan ringkasannya”, '
        '“Uji pilot lengkapi untuk paket &lt;id&gt;, lalu verifikasi.”'))

    A(P('7. Eksekusi bertahap', 'h1'))
    A(P('Semua script <b>default dry-run</b>. Eksekusi nyata wajib '
        '<font name="DejaVuMono" size="8.5">--eksekusi --ya</font>. Uji pilot satu item dulu sebelum semua.'))
    A(table([
        ['Tahap', 'Script', 'Persona', 'Perintah eksekusi'],
        ['1. Delegasi PA → PPK', '<font name="DejaVuMono" size="7.8">delegasi.mjs</font>', 'PA', '<font name="DejaVuMono" size="7.5">node delegasi.mjs --eksekusi --ya</font>'],
        ['2. Tarik RKA (read-only)', '<font name="DejaVuMono" size="7.8">explore-rka.mjs</font>', 'PA/PPK', '<font name="DejaVuMono" size="7.5">node explore-rka.mjs</font>'],
        ['3. Tagging + generate paket', '<font name="DejaVuMono" size="7.8">tagging.mjs</font>', 'PA/PPK', '<font name="DejaVuMono" size="7.5">node tagging.mjs --eksekusi --ya --sub &lt;idSub&gt;</font>'],
        ['4. Lengkapi paket (11 → 12)', '<font name="DejaVuMono" size="7.8">lengkapi-paket.mjs</font>', 'PPK', '<font name="DejaVuMono" size="7.5">node lengkapi-paket.mjs --eksekusi --ya --paket &lt;id&gt;</font>'],
        ['5. Finalisasi FD (12 → 2)', '<font name="DejaVuMono" size="7.8">finalisasi-paket.mjs</font>', 'PPK', '<font name="DejaVuMono" size="7.5">node finalisasi-paket.mjs --eksekusi --ya --paket &lt;id&gt;</font>'],
        ['6. Umumkan (2 → 3)', '<font name="DejaVuMono" size="7.8">umumkan-paket.mjs</font>', 'PA/KPA', '<font name="DejaVuMono" size="7.5">node umumkan-paket.mjs --eksekusi --ya --paket &lt;id&gt;</font>'],
    ], [105, 95, 48, g.CW - 248]))
    A(Spacer(1, 4))
    A(P('Urutan tiap tahap: <b>dry-run</b> (tanpa flag) → <b>pilot</b> 1 item (<font name="DejaVuMono" size="8.5">--paket</font>/<font name="DejaVuMono" size="8.5">--sub</font>) → <b>eksekusi penuh</b>. '
        'Status paket RUP Penyedia: <b>11</b> draft belum lengkap → <b>12</b> draft lengkap → <b>2</b> Final Draft (FD) → <b>3</b> Terumumkan (U).'))

    A(P('8. Verifikasi', 'h1'))
    A(code('''node cek-konsistensi.mjs
node cek-konsistensi.mjs --json'''))
    A(Spacer(1, 4))
    A(P('Semua cek harus <b>OK</b>:'))
    E(g.li([
        'Total RKA = Total Kelola Program = Total Struktur Anggaran = Moner Pagu Program.',
        'RKA Operasi/Modal/BTT = Struktur Anggaran Operasi/Modal/BTT.',
        'Pagu Penyedia (P) = total paket RUP = Moner Pagu Pengadaan.',
        'Pagu Terumumkan = total paket RUP status 3; Moner Selisih = 0.',
        'NP = Total RKA − total paket RUP; Belum Teridentifikasi = 0.',
    ]))
    A(Spacer(1, 3))
    A(callout('Catatan Struktur Anggaran & cache',
              'Jika Belanja Modal di Struktur Anggaran 0/tidak cocok, perbarui manual lewat tombol '
              '<b>Perbarui Struktur Anggaran</b> (hanya mengubah ringkasan; tidak menyentuh RKA/tagging/paket). '
              'Hindari langsung <b>Generate RKA</b> dari SIPD karena dapat memuat ulang data RKA. '
              'Halaman <b>Moner</b> memperbarui data setiap 3 jam setelah menu diakses; halaman '
              '<b>Rekap KLPD</b> memakai snapshot server yang jadwalnya tidak tercantum di halaman.',
              g.LBLUE, g.BLUE))

    A(P('9. Keamanan & tata kelola data', 'h1'))
    E(g.li([
        'Jangan pernah commit <font name="DejaVuMono" size="8.5">config.json</font>, folder profil browser, '
        '<font name="DejaVuMono" size="8.5">rekaman/</font>, log, atau laporan berisi data pegawai/SKPD.',
        'Script tidak menyimpan password/OTP; sesi login tetap di browser.',
        'Gunakan akun resmi; uji pilot sebelum eksekusi penuh; simpan log di <font name="DejaVuMono" size="8.5">rekaman/</font>.',
    ]))

    A(P('10. Troubleshooting ringkas', 'h1'))
    A(table([
        ['Gejala', 'Solusi'],
        ['CDP tidak tersambung', 'Pastikan Chrome dibuka dengan flag debug + <font name="DejaVuMono" size="7.8">--user-data-dir</font>; cek <font name="DejaVuMono" size="7.8">curl http://127.0.0.1:9222/json/version</font>.'],
        ['Tab SIRUP tidak ditemukan / 403', 'Pastikan tab SIRUP terbuka dengan persona benar (PPK untuk lengkapi/finalisasi; PA/KPA untuk umumkan).'],
        ['“Tidak ada aturan cocok” saat lengkapi', 'Tambahkan regex paket tersebut di <font name="DejaVuMono" size="7.8">paket.aturan</font>.'],
        ['Hasil simpan RAGU / lokasi kosong', 'Periksa <font name="DejaVuMono" size="7.8">lokasi.id_kabupaten</font> dan <font name="DejaVuMono" size="7.8">id_provinsi</font>.'],
        ['Sesi habis / 401', 'Login ulang manual di browser lalu jalankan ulang script.'],
        ['Modal Struktur Anggaran 0', 'Perbarui manual via tombol <b>Perbarui Struktur Anggaran</b>.'],
    ], [130, g.CW - 130]))

    A(P('11. Checklist go-live OPD baru', 'h1'))
    for t in [
        'Node.js ≥ 22, Chrome, Git terpasang.',
        'Repo dikloning dan config.json dibuat dari config.example.json.',
        'lokasi (provinsi/kabupaten/nama instansi) sesuai OPD.',
        'paket.aturan mencakup seluruh pola nama paket OPD (dry-run tidak ada yang gagal).',
        'jadwalDefault & jadwalKhusus sesuai kebutuhan.',
        'Aturan tagging (NP/P/S) sesuai pola rekening OPD.',
        'Browser CDP tersambung dan login SIRUP berhasil (persona PPK & PA/KPA).',
        'Semua tahap sudah dry-run dan pilot 1 item berhasil.',
        'node cek-konsistensi.mjs menunjukkan semua OK.',
        'Log & dokumentasi tersimpan; tidak ada file rahasia yang di-commit.',
    ]:
        A(Paragraph('☐  ' + t, g.st['li']))

    A(Spacer(1, 8))
    A(P('Referensi: <font name="DejaVuMono" size="8.5">https://github.com/yud1p3/sirup-otomasi</font> • '
        '<font name="DejaVuMono" size="8.5">docs/PANDUAN-OTOMASI-SIRUP.pdf</font> • '
        '<font name="DejaVuMono" size="8.5">skill/SKILL.md</font>', 'body'))

    doc.build(s, onFirstPage=on_page, onLaterPages=on_page)
    print('PDF dibuat:', OUT)


if __name__ == '__main__':
    build()
