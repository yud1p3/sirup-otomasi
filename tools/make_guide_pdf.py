#!/usr/bin/env python3
"""Membuat panduan PDF berilustrasi: docs/PANDUAN-OTOMASI-SIRUP.pdf"""
import os
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.units import mm
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Image, Table, TableStyle,
    PageBreak, KeepTogether, Preformatted, Flowable,
)

BASE = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
IMG = os.path.join(BASE, 'docs', 'images')
OUT = os.path.join(BASE, 'docs', 'PANDUAN-OTOMASI-SIRUP.pdf')
FDIR = '/usr/share/fonts/truetype/dejavu/'

pdfmetrics.registerFont(TTFont('DejaVu', FDIR + 'DejaVuSans.ttf'))
pdfmetrics.registerFont(TTFont('DejaVu-Bold', FDIR + 'DejaVuSans-Bold.ttf'))
pdfmetrics.registerFont(TTFont('DejaVu-Oblique', FDIR + 'DejaVuSans-Oblique.ttf'))
pdfmetrics.registerFont(TTFont('DejaVu-BoldOblique', FDIR + 'DejaVuSans-BoldOblique.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuMono', FDIR + 'DejaVuSansMono.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuMono-Bold', FDIR + 'DejaVuSansMono-Bold.ttf'))
pdfmetrics.registerFontFamily('DejaVu', normal='DejaVu', bold='DejaVu-Bold',
                              italic='DejaVu-Oblique', boldItalic='DejaVu-BoldOblique')
pdfmetrics.registerFontFamily('DejaVuMono', normal='DejaVuMono', bold='DejaVuMono-Bold',
                              italic='DejaVuMono', boldItalic='DejaVuMono-Bold')

NAVY = colors.HexColor('#172B4D')
BLUE = colors.HexColor('#2563EB')
LBLUE = colors.HexColor('#DBEAFE')
GREEN = colors.HexColor('#16A34A')
LGREEN = colors.HexColor('#DCFCE7')
ORANGE = colors.HexColor('#EA580C')
LORANGE = colors.HexColor('#FFEDD5')
PURPLE = colors.HexColor('#7C3AED')
LPURPLE = colors.HexColor('#EDE9FE')
GREY = colors.HexColor('#475569')
LGREY = colors.HexColor('#F1F5F9')
LINE = colors.HexColor('#CBD5E1')
RED = colors.HexColor('#DC2626')
LRED = colors.HexColor('#FEE2E2')
CODEBG = colors.HexColor('#0F172A')
CODEFG = colors.HexColor('#E2E8F0')

W, H = A4
M = 48
CW = W - 2 * M  # lebar konten

st = {
    'body': ParagraphStyle('body', fontName='DejaVu', fontSize=9.6, leading=14.4,
                           textColor=NAVY, alignment=TA_JUSTIFY, spaceAfter=5),
    'li': ParagraphStyle('li', fontName='DejaVu', fontSize=9.6, leading=14.4,
                         textColor=NAVY, leftIndent=12, bulletIndent=2, spaceAfter=3),
    'h1': ParagraphStyle('h1', fontName='DejaVu-Bold', fontSize=16, leading=20,
                         textColor=NAVY, spaceBefore=6, spaceAfter=8, keepWithNext=1),
    'h2': ParagraphStyle('h2', fontName='DejaVu-Bold', fontSize=11.5, leading=15,
                         textColor=BLUE, spaceBefore=10, spaceAfter=4, keepWithNext=1),
    'h3': ParagraphStyle('h3', fontName='DejaVu-Bold', fontSize=10, leading=13,
                         textColor=NAVY, spaceBefore=7, spaceAfter=2, keepWithNext=1),
    'small': ParagraphStyle('small', fontName='DejaVu', fontSize=8, leading=11,
                            textColor=GREY, alignment=TA_CENTER),
    'caption': ParagraphStyle('caption', fontName='DejaVu-Oblique', fontSize=8.2, leading=11,
                              textColor=GREY, alignment=TA_CENTER, spaceBefore=3, spaceAfter=10),
    'code': ParagraphStyle('code', fontName='DejaVuMono', fontSize=7.8, leading=10.8,
                           textColor=CODEFG),
    'toc': ParagraphStyle('toc', fontName='DejaVu', fontSize=10, leading=16, textColor=NAVY),
    'callout': ParagraphStyle('callout', fontName='DejaVu', fontSize=9, leading=13, textColor=NAVY),
}


def P(t, s='body'):
    return Paragraph(t, st[s])


def li(items):
    return [Paragraph(t, st['li'], bulletText='•') for t in items]


def esc(s):
    return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')


def code(text):
    t = Table([[Preformatted(text.strip('\n'), st['code'])]], colWidths=[CW])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), CODEBG),
        ('LEFTPADDING', (0, 0), (-1, -1), 10),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
        ('TOPPADDING', (0, 0), (-1, -1), 7),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
        ('LINEBEFORE', (0, 0), (0, -1), 3, BLUE),
    ]))
    return t


def callout(title, text, bg=LORANGE, border=ORANGE):
    inner = Paragraph('<b>' + title + '</b><br/>' + text, st['callout'])
    t = Table([[inner]], colWidths=[CW])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, -1), bg),
        ('LINEBEFORE', (0, 0), (0, -1), 3, border),
        ('LEFTPADDING', (0, 0), (-1, -1), 10),
        ('RIGHTPADDING', (0, 0), (-1, -1), 10),
        ('TOPPADDING', (0, 0), (-1, -1), 7),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 7),
    ]))
    return t


def table(rows, widths, header=True, zebra=True):
    data = []
    for r_i, row in enumerate(rows):
        out = []
        for c in row:
            if isinstance(c, str):
                if header and r_i == 0:
                    out.append(Paragraph('<b>' + c + '</b>', ParagraphStyle(
                        'th', fontName='DejaVu-Bold', fontSize=8.6, leading=11.5,
                        textColor=colors.white)))
                else:
                    out.append(Paragraph(c, ParagraphStyle(
                        'td', fontName='DejaVu', fontSize=8.5, leading=11.8,
                        textColor=NAVY)))
            else:
                out.append(c)
        data.append(out)
    t = Table(data, colWidths=widths, repeatRows=1 if header else 0)
    style = [
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 4),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 4),
        ('LINEBELOW', (0, 0), (-1, -1), 0.4, LINE),
    ]
    if header:
        style.append(('BACKGROUND', (0, 0), (-1, 0), NAVY))
    if zebra:
        for i in range(1, len(data)):
            if i % 2 == 0:
                style.append(('BACKGROUND', (0, i), (-1, i), LGREY))
    t.setStyle(TableStyle(style))
    return t


def img(name, caption):
    path = os.path.join(IMG, name)
    from PIL import Image as PILImage
    iw, ih = PILImage.open(path).size
    w = CW
    h = w * ih / iw
    im = Image(path, width=w, height=h)
    im.hAlign = 'CENTER'
    return [im, Paragraph(caption, st['caption'])]


class Cover(Flowable):
    def __init__(self):
        super().__init__()
        self.width = CW
        self.height = 190 * mm

    def draw(self):
        c = self.canv
        c.setFillColor(NAVY)
        c.roundRect(0, self.height - 92 * mm, self.width, 92 * mm, 16, fill=1, stroke=0)
        c.setFillColor(colors.HexColor('#93C5FD'))
        c.setFont('DejaVu-Bold', 11)
        c.drawString(22, self.height - 20 * mm, 'PANDUAN TEKNIS — VERSI 1.0')
        c.setFillColor(colors.white)
        c.setFont('DejaVu-Bold', 31)
        c.drawString(22, self.height - 36 * mm, 'Otomasi SIRUP')
        c.setFont('DejaVu-Bold', 19)
        c.drawString(22, self.height - 47 * mm, 'RUP 2027 via Google Chrome / Brave')
        c.setFont('DejaVu', 10.5)
        c.setFillColor(colors.HexColor('#CBD5E1'))
        c.drawString(22, self.height - 58 * mm, 'Delegasi PA → PPK  •  Tagging RKA  •  Generate, Lengkapi,')
        c.drawString(22, self.height - 64 * mm, 'Finalisasi (FD), dan Umumkan Paket RUP')
        c.setFillColor(colors.HexColor('#1E3A8A'))
        c.roundRect(22, self.height - 82 * mm, 150, 10 * mm, 5, fill=1, stroke=0)
        c.setFillColor(colors.white)
        c.setFont('DejaVu-Bold', 8.5)
        c.drawString(30, self.height - 79 * mm, 'Node.js ≥ 22  •  Tanpa dependensi')

        c.setFillColor(NAVY)
        c.setFont('DejaVu-Bold', 13)
        c.drawString(22, self.height - 112 * mm, 'Isi panduan')
        items = [
            '1.  Pendahuluan & arsitektur',
            '2.  Persiapan tools (Node.js, Chrome, Git, CodeBuddy Code)',
            '3.  Menyiapkan proyek & login SIRUP',
            '4.  Menjalankan dengan CodeBuddy Code',
            '5.  Konfigurasi config.json untuk dinas Anda',
            '6.  Panduan eksekusi tiap script',
            '7.  Keamanan, troubleshooting & FAQ',
        ]
        c.setFont('DejaVu', 10)
        c.setFillColor(GREY)
        for i, it in enumerate(items):
            c.drawString(24, self.height - 123 * mm - i * 7.2 * mm, it)

        c.setFillColor(colors.HexColor('#64748B'))
        c.setFont('DejaVu', 8.5)
        c.drawString(22, 8 * mm, 'Repo: github.com/yud1p3/sirup-otomasi   •   Lisensi MIT   •   Tahun 2027')


def on_page(canvas, doc):
    canvas.saveState()
    if doc.page > 1:
        canvas.setStrokeColor(LINE)
        canvas.setLineWidth(0.5)
        canvas.line(M, H - 34, W - M, H - 34)
        canvas.setFont('DejaVu', 7.5)
        canvas.setFillColor(GREY)
        canvas.drawString(M, H - 28, 'Panduan Otomasi SIRUP — RUP 2027')
        canvas.drawRightString(W - M, H - 28, 'sirup-otomasi')
        canvas.line(M, 32, W - M, 32)
        canvas.drawString(M, 22, 'Lisensi MIT — gunakan dengan akun resmi dan uji dry-run terlebih dahulu.')
        canvas.drawRightString(W - M, 22, 'Halaman %d' % doc.page)
    canvas.restoreState()


def build():
    doc = SimpleDocTemplate(
        OUT, pagesize=A4, leftMargin=M, rightMargin=M,
        topMargin=44, bottomMargin=42,
        title='Panduan Otomasi SIRUP (RUP 2027)',
        author='Yudi Purwanto',
        subject='Panduan persiapan tools, penggunaan CodeBuddy, dan eksekusi otomasi SIRUP',
    )
    s = []
    A = s.append
    E = s.extend

    # ---------------- COVER ----------------
    A(Spacer(1, 4))
    A(Cover())
    A(PageBreak())

    # ---------------- 1. PENDAHULUAN ----------------
    A(P('1. Pendahuluan', 'h1'))
    A(P('Panduan ini menjelaskan cara menyiapkan tools, menjalankan proyek <b>sirup-otomasi</b> '
        'dengan bantuan <b>CodeBuddy Code</b>, serta mengeksekusi otomasi pengelolaan <b>RUP '
        '(Rencana Umum Pengadaan)</b> di SIRUP LKPP (<font name="DejaVuMono" size="8.5">sirup.inaproc.id</font>) '
        'untuk tahun anggaran 2027. Proyek ini dirancang generik sehingga dapat dipakai dinas/instansi '
        'mana pun dengan menyesuaikan berkas konfigurasi <font name="DejaVuMono" size="8.5">config.json</font>.'))
    A(P('Semua script berjalan lokal di komputer Anda dan menyambung ke <b>browser yang sudah Anda '
        'login</b> ke SIRUP melalui Chrome DevTools Protocol (CDP). Script <b>tidak pernah</b> '
        'menyimpan password, OTP, atau cookie — sesi login tetap berada di browser.'))
    A(P('Fitur utama', 'h2'))
    A(table([
        ['Script', 'Fungsi', 'Persona'],
        ['<font name="DejaVuMono" size="8">delegasi.mjs</font>', 'Delegasi kegiatan dari PA ke PPK', 'PA'],
        ['<font name="DejaVuMono" size="8">explore-rka.mjs</font>', 'Tarik data RKA (read-only) untuk analisis', 'PA / PPK'],
        ['<font name="DejaVuMono" size="8">tagging.mjs</font>', 'Tagging rekening RKA (P / NP / S) + generate paket', 'PA / PPK'],
        ['<font name="DejaVuMono" size="8">lengkapi-paket.mjs</font>', 'Lengkapi field wajib paket (status 11 → 12)', 'PPK'],
        ['<font name="DejaVuMono" size="8">finalisasi-paket.mjs</font>', 'Finalisasi draf / FD (status 12 → 2)', 'PPK'],
        ['<font name="DejaVuMono" size="8">umumkan-paket.mjs</font>', 'Umumkan paket (status 2 → 3)', 'PA / KPA'],
        ['<font name="DejaVuMono" size="8">cek-konsistensi.mjs</font>', 'Cek konsistensi RKA ↔ Kelola Program ↔ Struktur Anggaran ↔ RUP ↔ Moner', 'PA / PPK'],
        ['<font name="DejaVuMono" size="8">cdp-eval.mjs</font>', 'Evaluasi JavaScript cepat di tab SIRUP', 'Utilitas'],
    ], [125, CW - 125 - 78, 78]))
    A(Spacer(1, 6))
    A(P('Semua script <b>default dry-run</b> (hanya menampilkan rencana, tidak mengubah data). '
        'Eksekusi nyata memerlukan dua flag sekaligus: <font name="DejaVuMono" size="8.5">--eksekusi --ya</font>. '
        'Anda juga dapat menguji satu item lebih dulu dengan <font name="DejaVuMono" size="8.5">--paket &lt;id&gt;</font> '
        'atau <font name="DejaVuMono" size="8.5">--sub &lt;id&gt;</font>.'))
    A(P('Arsitektur', 'h2'))
    E(img('01-arsitektur.png', 'Gambar 1. Arsitektur otomasi: script Node.js ↔ browser (CDP) ↔ server SIRUP.'))

    # ---------------- 2. PERSIAPAN TOOLS ----------------
    A(P('2. Persiapan Tools', 'h1'))
    A(P('Siapkan komponen berikut di komputer yang akan dipakai menjalankan otomasi. '
        'Semua tool bersifat gratis dan lintas platform (Linux, Windows, macOS).'))
    A(table([
        ['Komponen', 'Kebutuhan', 'Keterangan'],
        ['<b>Node.js</b>', 'Versi ≥ 22 (disarankan 24)', 'Script memakai <font name="DejaVuMono" size="8">fetch</font> dan <font name="DejaVuMono" size="8">WebSocket</font> bawaan Node — tanpa <font name="DejaVuMono" size="8">npm install</font>.'],
        ['<b>Google Chrome</b>', 'Stabil terbaru (native / Flatpak)', 'Browser utama. Brave juga didukung sebagai alternatif.'],
        ['<b>Git</b>', 'Terbaru', 'Untuk mengkloning repo dan menyimpan perubahan.'],
        ['<b>CodeBuddy Code</b>', 'Opsional (disarankan)', 'Asisten AI di terminal untuk menyiapkan config, dry-run, dan eksekusi.'],
        ['<b>Akun SIRUP</b>', 'Aktif & punya akses PA/KPA dan/atau PPK', 'Login manual lewat SSO INAPROC di browser.'],
    ], [92, 128, CW - 220]))

    A(P('2.1 Instalasi Node.js ≥ 22', 'h2'))
    A(code('''# Ubuntu/Debian (via NodeSource) — atau unduh dari https://nodejs.org
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs
node --version    # pastikan v22.x atau lebih baru

# Alternatif: nvm (Linux/macOS)
nvm install 22 && nvm use 22'''))
    A(Spacer(1, 4))
    A(P('Untuk Windows/macOS, unduh installer LTS dari situs resmi Node.js lalu pastikan perintah '
        '<font name="DejaVuMono" size="8.5">node --version</font> di terminal/PowerShell menunjukkan ≥ 22.'))

    A(P('2.2 Google Chrome', 'h2'))
    A(P('Gunakan Google Chrome sebagai browser otomasi. Chrome dapat berupa paket native maupun Flatpak. '
        'Script mendeteksi otomatis Chrome native, Chrome Flatpak, lalu Brave (bisa diatur lewat field '
        '<font name="DejaVuMono" size="8.5">browser</font> di config).'))
    A(code('''# Ubuntu/Debian — Google Chrome native
wget -q -O - https://dl.google.com/linux/linux_signing_key.pub | sudo gpg --dearmor -o /usr/share/keyrings/google-chrome.gpg
echo "deb [arch=amd64 signed-by=/usr/share/keyrings/google-chrome.gpg] http://dl.google.com/linux/chrome/deb/ stable main" | sudo tee /etc/apt/sources.list.d/google-chrome.list
sudo apt-get update && sudo apt-get install -y google-chrome-stable

# Alternatif Flatpak
flatpak install -y flathub com.google.Chrome

# Alternatif Brave (Flatpak)
flatpak install -y flathub com.brave.Browser'''))
    A(Spacer(1, 4))
    A(P('Cek versi:', 'h3'))
    A(code('''google-chrome --version
# Flatpak:
flatpak run com.google.Chrome --version'''))

    A(P('2.3 Git', 'h2'))
    A(code('''sudo apt-get install -y git
git --version
git config --global user.name "Nama Anda"
git config --global user.email "email@instansi.go.id"'''))

    A(P('2.4 CodeBuddy Code (opsional, disarankan)', 'h2'))
    A(P('CodeBuddy Code adalah asisten AI di terminal. Dengan CodeBuddy, Anda cukup memberi instruksi '
        'berbahasa Indonesia (mis. “jalankan dry-run lengkapi paket lalu tampilkan ringkasannya”) dan '
        'CodeBuddy akan membaca skill proyek serta menjalankan script yang tepat. Panduan lengkap ada di '
        'Bagian 4. Instalasi umum (Linux/macOS):'))
    A(code('''# Pasang CodeBuddy Code (lihat dokumentasi resmi untuk pembaruan perintah)
npm install -g @tencent-ai/codebuddy-code
codebuddy --version

# Alternatif instalasi resmi (curl):
# curl -fsSL https://cnb.cool/codebuddy/codebuddy-code/-/raw/main/install.sh | bash'''))
    A(Spacer(1, 4))
    A(P('Setelah terpasang, jalankan <font name="DejaVuMono" size="8.5">codebuddy</font> di dalam folder '
        'proyek dan ikuti proses login akun yang diminta.'))

    A(P('2.5 Akun SIRUP & SSO INAPROC', 'h2'))
    A(E(li([
        'Siapkan akun SIRUP yang sudah terdaftar dan aktif di SSO INAPROC.',
        'Akun PA/KPA dipakai untuk delegasi, tagging (bila diatur), dan <b>umumkan paket</b>.',
        'Akun PPK dipakai untuk tagging, <b>lengkapi paket</b>, dan <b>finalisasi draf (FD)</b>.',
        'Jika akun belum memiliki peran tersebut, minta admin instansi mengaktifkannya di SIRUP.',
    ])))

    # ---------------- 3. PROYEK & LOGIN ----------------
    A(P('3. Menyiapkan Proyek & Login SIRUP', 'h1'))
    A(P('3.1 Kloning dan konfigurasi awal', 'h2'))
    A(code('''git clone https://github.com/yud1p3/sirup-otomasi.git
cd sirup-otomasi
cp config.example.json config.json      # sesuaikan untuk dinas Anda (lihat Bagian 5)
node --version                          # pastikan >= 22'''))
    A(Spacer(1, 4))
    A(P('Struktur folder penting:'))
    A(table([
        ['Berkas / Folder', 'Keterangan'],
        ['<font name="DejaVuMono" size="8">*.mjs</font>', 'Script utama (delegasi, tagging, lengkapi, finalisasi, umumkan, dll).'],
        ['<font name="DejaVuMono" size="8">lib/config.mjs</font>', 'Pemuat konfigurasi (<font name="DejaVuMono" size="8">config.json</font> atau env <font name="DejaVuMono" size="8">SIRUP_CONFIG</font>).'],
        ['<font name="DejaVuMono" size="8">lib/browser.mjs</font>', 'Deteksi Chrome/Brave & koneksi CDP (port default 9222).'],
        ['<font name="DejaVuMono" size="8">config.example.json</font>', 'Contoh konfigurasi generik untuk disalin menjadi <font name="DejaVuMono" size="8">config.json</font>.'],
        ['<font name="DejaVuMono" size="8">skill/SKILL.md</font>', 'Skill CodeBuddy untuk proyek ini.'],
        ['<font name="DejaVuMono" size="8">docs/</font>', 'Panduan PDF ini dan gambar ilustrasi.'],
        ['<font name="DejaVuMono" size="8">rekaman/</font>', 'Output data & log (tidak ikut git).'],
    ], [135, CW - 135]))

    A(P('3.2 Membuka Chrome dengan port debug (CDP)', 'h2'))
    A(P('Script menyambung ke browser melalui port <b>9222</b>. Chrome harus dijalankan dengan flag '
        '<font name="DejaVuMono" size="8.5">--remote-debugging-port</font>. Sejak Chrome 136, '
        'remote debugging <b>tidak diizinkan</b> pada profil default, sehingga gunakan '
        '<font name="DejaVuMono" size="8.5">--user-data-dir</font> khusus (profil terpisah). '
        'Tutup semua jendela Chrome lebih dulu bila memakai profil yang sama.'))
    A(code('''# Google Chrome native — profil khusus (disarankan)
google-chrome --remote-debugging-port=9222 --remote-allow-origins=* \\
  --user-data-dir="$HOME/.sirup-chrome-profile"

# Google Chrome Flatpak
flatpak run com.google.Chrome --remote-debugging-port=9222 --remote-allow-origins=* \\
  --user-data-dir="$HOME/.sirup-chrome-profile"

# Alternatif Brave (Flatpak)
flatpak run com.brave.Browser --remote-debugging-port=9222 --remote-allow-origins=*'''))
    A(Spacer(1, 4))
    A(P('Jika Anda ingin memakai profil Chrome yang sudah ada (sudah login), tetap diperlukan '
        '<font name="DejaVuMono" size="8.5">--user-data-dir</font> tersendiri; lakukan login sekali di profil baru tersebut. '
        'Pengaturan ini tidak mengganggu Chrome harian Anda.'))
    A(P('Cek koneksi CDP dari terminal:', 'h3'))
    A(code('''node cdp-eval.mjs "location.href"
# atau
curl -s http://127.0.0.1:9222/json/version'''))
    A(Spacer(1, 4))
    A(callout('Catatan port',
              'Bila port 9222 sudah terpakai program lain, ubah <font name="DejaVuMono" size="8">cdpPort</font> '
              'di <font name="DejaVuMono" size="8">config.json</font> dan sesuaikan flag '
              '<font name="DejaVuMono" size="8">--remote-debugging-port</font>.', LBLUE, BLUE))

    A(P('3.3 Login SSO INAPROC & memilih persona', 'h2'))
    A(P('Login dilakukan <b>manual sekali</b> di jendela browser yang terbuka dengan port debug. '
        'Script tidak pernah mengisi password atau menyelesaikan captcha. Setelah login, buka halaman '
        'SIRUP untuk tahun anggaran yang diinginkan (mis. 2027) dan pastikan persona aktif terlihat '
        'di header (mis. <b>PPK - …</b> atau <b>PAKPA - …</b>).'))
    E(img('04-login.png', 'Gambar 2. Alur login SSO INAPROC (manual) hingga memilih persona.'))
    A(P('Persona & jendela browser', 'h3'))
    A(E(li([
        'Script memilih tab berdasarkan <b>teks role di header</b> (PPK untuk lengkapi/finalisasi, '
        'PAKPA untuk umumkan), bukan berdasarkan URL. Pastikan tab SIRUP dengan persona yang benar sedang terbuka.',
        'Cara termudah: gunakan satu profil browser dan ganti persona saat login sesuai tahap yang sedang dikerjakan.',
        'Jika ingin dua persona aktif bersamaan, buka dua profil terpisah di port berbeda (mis. 9222 untuk PPK, '
        '9223 untuk PA/KPA), lalu jalankan script dengan berkas konfigurasi berbeda: '
        '<font name="DejaVuMono" size="8.5">SIRUP_CONFIG=config-pa.json node umumkan-paket.mjs</font>.',
        'Pada Brave, beberapa jendela profil dapat berbagi endpoint CDP yang sama; script tetap memilih tab '
        'berdasarkan role di header.',
    ])))

    # ---------------- 4. CODEBUDDY ----------------
    A(P('4. Menjalankan dengan CodeBuddy Code', 'h1'))
    A(P('CodeBuddy Code membantu Anda menjalankan alur otomasi dengan aman: membaca konfigurasi, '
        'menjalankan dry-run, menampilkan ringkasan, dan menunggu konfirmasi sebelum eksekusi. '
        'Proyek menyediakan skill siap pakai di <font name="DejaVuMono" size="8.5">skill/SKILL.md</font>.'))
    A(P('4.1 Memasang skill proyek', 'h2'))
    A(P('Salin berkas skill ke folder skill CodeBuddy agar dikenali otomatis:'));
    A(code('''# Salin skill proyek ke folder skill pribadi CodeBuddy
mkdir -p ~/.codebuddy/skills/sirup-otomasi
cp skill/SKILL.md ~/.codebuddy/skills/sirup-otomasi/SKILL.md

# Atau, bila CodeBuddy mendukung skill tingkat proyek, cukup buka folder proyek
# dan minta CodeBuddy membaca skill/SKILL.md.'''))
    A(Spacer(1, 4))
    A(P('Isi skill menjelaskan alur kerja wajib (dry-run dulu → konfirmasi → pilot → eksekusi), '
        'daftar script beserta flag, status paket RUP, endpoint penting, dan aturan kustomisasi. '
        'Anda dapat menyesuaikan skill ini sesuai kebiasaan instansi.'))
    A(P('4.2 Memulai sesi CodeBuddy', 'h2'))
    A(code('''cd ~/sirup-otomasi
codebuddy'''))
    A(Spacer(1, 4))
    A(P('Contoh perintah (prompt) yang bisa Anda ketik ke CodeBuddy:', 'h3'))
    A(table([
        ['Tahap', 'Contoh prompt'],
        ['Cek kesiapan', '“Cek apakah Chrome CDP 9222 sudah tersambung dan tab SIRUP PPK terbuka.”'],
        ['Dry-run', '“Jalankan dry-run lengkapi-paket dan jelaskan ringkasannya.”'],
        ['Pilot', '“Uji pilot lengkapi hanya untuk paket 70333195, lalu verifikasi hasilnya.”'],
        ['Eksekusi', '“Kalau hasil pilot benar, eksekusi lengkapi untuk semua paket.”'],
        ['Laporan', '“Rekap berapa paket yang sudah berstatus 3 dan total pagunya.”'],
        ['Kustomisasi', '“Tambahkan aturan E-Purchasing untuk paket belanja alat tulis di config.json.”'],
    ], [85, CW - 85]))
    A(Spacer(1, 4))
    A(callout('Prinsip kerja aman bersama CodeBuddy',
              'Selalu minta CodeBuddy menampilkan rencana dry-run lebih dulu, periksa daftar paket dan '
              'nilainya, baru izinkan <font name="DejaVuMono" size="8">--eksekusi --ya</font>. '
              'CodeBuddy mengikuti skill proyek yang mewajibkan konfirmasi sebelum eksekusi.', LGREEN, GREEN))

    # ---------------- 5. KONFIGURASI ----------------
    A(P('5. Konfigurasi config.json untuk Dinas Anda', 'h1'))
    A(P('Salin <font name="DejaVuMono" size="8.5">config.example.json</font> menjadi '
        '<font name="DejaVuMono" size="8.5">config.json</font>, lalu sesuaikan. Berkas '
        '<font name="DejaVuMono" size="8.5">config.json</font> berisi data instansi dan <b>tidak boleh</b> '
        'di-commit (sudah ada di <font name="DejaVuMono" size="8.5">.gitignore</font>).'))
    A(P('5.1 Field utama', 'h2'))
    A(table([
        ['Field', 'Contoh', 'Fungsi'],
        ['<font name="DejaVuMono" size="8">tahunAnggaran</font>', '2027', 'Tahun anggaran RUP yang diproses.'],
        ['<font name="DejaVuMono" size="8">cdpPort</font>', '9222', 'Port remote debugging browser.'],
        ['<font name="DejaVuMono" size="8">browser</font>', 'auto', '<font name="DejaVuMono" size="8">auto</font> / <font name="DejaVuMono" size="8">chrome</font> / <font name="DejaVuMono" size="8">brave</font>.'],
        ['<font name="DejaVuMono" size="8">lokasi</font>', 'id_provinsi, id_kabupaten, detil_lokasi', 'Kode wilayah & nama instansi untuk field lokasi paket.'],
        ['<font name="DejaVuMono" size="8">paket.tkdn / umkm</font>', 'true / true', 'Nilai centang TKDN & UMKM pada paket.'],
        ['<font name="DejaVuMono" size="8">paket.jadwalDefault</font>', 'pemilihan, kontrak, pemanfaatan', 'Jadwal default (format <font name="DejaVuMono" size="8">YYYY-MM</font>).'],
        ['<font name="DejaVuMono" size="8">paket.jadwalKhusus</font>', '{ "idPaket": {...} }', 'Pengecualian jadwal per ID paket.'],
        ['<font name="DejaVuMono" size="8">paket.aturan</font>', 'daftar regex → jenis & metode', 'Aturan berurutan (first-match) penentuan jenis & metode pengadaan.'],
        ['<font name="DejaVuMono" size="8">tagging</font>', 'npPatterns, kebersihanPattern, dll.', 'Aturan penandaan rekening RKA (P / NP / S).'],
    ], [118, 122, CW - 240]))

    A(P('5.2 Contoh mengubah lokasi & jadwal', 'h2'))
    A(code('''{
  "tahunAnggaran": 2027,
  "baseUrl": "https://sirup.inaproc.id",
  "cdpPort": 9222,
  "browser": "auto",
  "lokasi": {
    "id_provinsi": "15",
    "id_kabupaten": "14831",
    "detil_lokasi": "Nama Instansi Anda"
  },
  "paket": {
    "tkdn": true,
    "umkm": true,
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
        "catatan": "Pengadaan rak bertingkat"
      }
    },
    "aturan": [
      { "nama": "Tagihan listrik", "cocok": "tagihan listrik", "jenis": 4, "metode": 16 },
      { "nama": "Barang lainnya (e-purchasing)", "cocok": "^(belanja|hadiah)", "jenis": 1, "metode": 9 }
    ]
  }
}'''))
    A(Spacer(1, 5))
    A(P('Cara kerja aturan paket', 'h3'))
    A(E(li([
        'Setiap entri <font name="DejaVuMono" size="8.5">aturan</font> memiliki regex <font name="DejaVuMono" size="8.5">cocok</font> '
        'yang diuji terhadap nama paket secara berurutan; entri pertama yang cocok yang dipakai.',
        'Kode <b>jenis</b>: 1 = Barang, 2 = Pekerjaan Konstruksi, 3 = Jasa Konsultansi, 4 = Jasa Lainnya.',
        'Kode <b>metode</b>: 9 = E-Purchasing, 8 = Pengadaan Langsung, 7 = Penunjukan Langsung, '
        '15 = Seleksi, 13 = Tender, 14 = Tender Cepat, <b>16 = Dikecualikan</b>.',
        'Jadwal khusus per ID paket menimpa jadwal default untuk paket tersebut.',
        'Aturan <b>tagging</b> mengatur pola nama rekening yang ditandai NP (Non-Penyedia) / P (Penyedia) '
        'dan pola khusus (mis. tenaga kebersihan).',
        'Sesuaikan kode wilayah (provinsi/kabupaten) dengan data wilayah SIRUP instansi Anda.',
    ])))

    # ---------------- 6. EKSEKUSI ----------------
    A(P('6. Panduan Eksekusi', 'h1'))
    A(P('Enam tahap di bawah dijalankan berurutan. Perhatikan peran (PA/KPA vs PPK) dan perubahan status paket. '
        'Setiap tahap selalu dimulai dengan dry-run, lalu pilot satu item, baru eksekusi penuh.'))
    E(img('02-alur.png', 'Gambar 3. Alur enam tahap otomasi RUP dan perubahan status paket.'))
    A(P('Status paket RUP Penyedia', 'h2'))
    A(table([
        ['Status', 'Arti', 'Kolom aksi aktif', 'Script tahap berikutnya'],
        ['<b>11</b>', 'Draft belum lengkap', 'FD nonaktif', '<font name="DejaVuMono" size="8">lengkapi-paket.mjs</font>'],
        ['<b>12</b>', 'Draft lengkap', 'FD (PPK)', '<font name="DejaVuMono" size="8">finalisasi-paket.mjs</font>'],
        ['<b>2</b>', 'Final Draft (FD)', 'U (PA/KPA)', '<font name="DejaVuMono" size="8">umumkan-paket.mjs</font>'],
        ['<b>3</b>', 'Terumumkan (U)', 'Revisi / Batalkan', 'Selesai'],
    ], [48, 118, 105, CW - 271]))
    A(Spacer(1, 5))
    E(img('03-kolom-rup.png', 'Gambar 4. Ilustrasi kolom aksi (A, FD, U, Hapus) pada halaman RUP → Penyedia.'))

    def step(title, role, commands, notes):
        els = [P(title, 'h2'),
               Paragraph('<b>Persona:</b> ' + role, st['body']),
               code(commands), Spacer(1, 4)]
        els.extend(li(notes))
        els.append(Spacer(1, 3))
        return els

    E(step('6.1 Delegasi Kegiatan (PA → PPK)', 'PA', '''# Dry-run: tampilkan rencana delegasi (default)
node delegasi.mjs --dry-run
node delegasi.mjs --dry-run --semua              # ikut tampilkan yang sudah ber-PPK
node delegasi.mjs --dry-run --ppk 26855139       # batasi ke PPK tertentu

# Eksekusi
node delegasi.mjs --eksekusi --ya

# Opsi lain: --tahun 2027  --json''', [
        'Menugaskan kegiatan RKA kepada PPK yang dipilih sesuai data instansi.',
        'Bila argumen <font name="DejaVuMono" size="8.5">--eksekusi</font> dipakai tanpa '
        '<font name="DejaVuMono" size="8.5">--ya</font>, script berhenti dan meminta konfirmasi.',
    ]))
    E(step('6.2 Tarik Data RKA (read-only)', 'PA / PPK', '''node explore-rka.mjs
# Hasil tersimpan di rekaman/rka-data.json dan rekaman/rka-raw/''', [
        'Tidak mengubah data apa pun di SIRUP; hanya membaca dan menyimpan data untuk analisis/tagging.',
    ]))
    E(step('6.3 Tagging Rekening RKA & Generate Paket', 'PA / PPK', '''# Dry-run semua sub kegiatan
node tagging.mjs --dry-run
node tagging.mjs --dry-run --sub 17077196        # batasi 1 sub kegiatan

# Pilot 1 sub kegiatan
node tagging.mjs --eksekusi --ya --sub 17077196

# Eksekusi penuh (tagging + verifikasi + generate paket)
node tagging.mjs --eksekusi --ya

# Tagging + verifikasi saja, tanpa generate paket
node tagging.mjs --eksekusi --ya --tanpa-generate''', [
        'Menandai rekening RKA sebagai P (Penyedia), NP (Non-Penyedia), atau S sesuai aturan di config.',
        'Setelah tagging, script memverifikasi agar tidak ada sisa rekening “Belum” dan membuat paket draft (status 11).',
        'Uji pilot pada satu sub kegiatan dan periksa hasilnya di SIRUP sebelum menjalankan semua.',
    ]))
    E(step('6.4 Lengkapi Paket (status 11 → 12)', 'PPK', '''# Dry-run semua paket
node lengkapi-paket.mjs

# Pilot 1 paket
node lengkapi-paket.mjs --eksekusi --ya --paket 70333195

# Eksekusi semua paket
node lengkapi-paket.mjs --eksekusi --ya

# Tahun lain
node lengkapi-paket.mjs --tahun 2028''', [
        'Mengisi jenis pengadaan, metode (termasuk Dikecualikan/E-Purchasing/Pengadaan Langsung), jadwal, TKDN, UMKM, dan lokasi.',
        'Metode Dikecualikan (kode 16) diverifikasi lewat halaman detail paket karena tidak tersedia di dropdown form edit.',
        'Lokasi kabupaten di-override langsung di body POST karena opsi kabupaten dimuat via AJAX.',
        'Log hasil tersimpan di folder <font name="DejaVuMono" size="8.5">rekaman/</font>.',
    ]))
    E(step('6.5 Finalisasi Draf / FD (status 12 → 2)', 'PPK', '''# Dry-run
node finalisasi-paket.mjs

# Pilot 1 paket
node finalisasi-paket.mjs --eksekusi --ya --paket 70333195

# Eksekusi semua paket berstatus 12
node finalisasi-paket.mjs --eksekusi --ya''', [
        'Hanya memproses paket dengan status 12 yang belum final; mencentang kolom FD.',
        'Verifikasi dilakukan dengan memastikan paket menjadi final (status 2).',
    ]))
    E(step('6.6 Umumkan Paket (status 2 → 3)', 'PA / KPA', '''# Dry-run
node umumkan-paket.mjs

# Pilot 1 paket
node umumkan-paket.mjs --eksekusi --ya --paket 70333195

# Eksekusi semua paket Final Draft
node umumkan-paket.mjs --eksekusi --ya''', [
        'Memerlukan tab SIRUP dengan persona PA/KPA (header <font name="DejaVuMono" size="8.5">PAKPA - …</font>).',
        'Hanya memproses paket dengan status 2, final, dan belum diumumkan; mencentang kolom U.',
        'Setelah selesai, verifikasi jumlah paket berstatus 3 di halaman RUP → Penyedia.',
    ]))
    E(step('6.7 Utilitas: cdp-eval.mjs', 'Utilitas', '''# Evaluasi JavaScript di tab SIRUP aktif
node cdp-eval.mjs "location.href"
node cdp-eval.mjs "document.title"

# Pilih tab berdasarkan potongan URL / id tab
node cdp-eval.mjs "location.href" rup''', [
        'Berguna untuk pengecekan cepat koneksi CDP, URL tab, atau isi halaman.',
    ]))
    E(step('6.8 Cek konsistensi data (read-only)', 'PA / PPK', '''node cek-konsistensi.mjs
node cek-konsistensi.mjs --tahun 2028
node cek-konsistensi.mjs --json''', [
        'Membandingkan Kelola Program, RKA (P / NP / S / Gaji / Belum), Struktur Anggaran (Operasi / Modal / BTT), paket RUP, dan halaman Moner publik (Pagu Program / Pagu Pengadaan / Pagu Terumumkan / Selisih).',
        'Rumus kunci: Total RKA = Kelola Program = Struktur Anggaran = Moner Pagu Program; Pagu Penyedia (P) = total paket RUP = Moner Pagu Pengadaan; Pagu Terumumkan = paket RUP status 3; NP = Total RKA − P; Belum Teridentifikasi = 0; Moner Selisih = 0.',
        'Halaman Moner publik (Statistik Moner) memperbarui data setiap 3 jam setelah menu diakses — jika angka Moner belum berubah, akses ulang menu tersebut lalu cek kembali.',
        'Jika Belanja Modal di Struktur Anggaran tidak cocok (mis. 0), perbarui manual lewat tombol “Perbarui Struktur Anggaran”. Hindari langsung “Generate RKA” dari SIPD karena dapat memuat ulang data RKA/tagging.',
    ]))
    A(P('6.9 Ringkasan urutan perintah (all-in-one)', 'h2'))
    A(code('''# 1) Siapkan browser & login manual ke SIRUP (persona sesuai tahap)
# 2) Cek koneksi
node cdp-eval.mjs "location.href"

# 3) Tahap PA
node delegasi.mjs --dry-run
node delegasi.mjs --eksekusi --ya
node explore-rka.mjs
node tagging.mjs --dry-run
node tagging.mjs --eksekusi --ya --sub <idSub>     # pilot dulu
node tagging.mjs --eksekusi --ya

# 4) Tahap PPK
node lengkapi-paket.mjs
node lengkapi-paket.mjs --eksekusi --ya --paket <idPaket>
node lengkapi-paket.mjs --eksekusi --ya
node finalisasi-paket.mjs
node finalisasi-paket.mjs --eksekusi --ya --paket <idPaket>
node finalisasi-paket.mjs --eksekusi --ya

# 5) Tahap PA/KPA
node umumkan-paket.mjs
node umumkan-paket.mjs --eksekusi --ya --paket <idPaket>
node umumkan-paket.mjs --eksekusi --ya

# 6) Cek konsistensi (read-only)
node cek-konsistensi.mjs'''))

    # ---------------- 7. KEAMANAN & TROUBLESHOOTING ----------------
    A(P('7. Keamanan, Troubleshooting & FAQ', 'h1'))
    A(P('7.1 Prinsip keamanan', 'h2'))
    A(E(li([
        'Script tidak menyimpan password/OTP; sesi login tetap di browser dan hanya menyambung ke browser lokal.',
        'Semua aksi default <b>dry-run</b>; eksekusi nyata wajib <font name="DejaVuMono" size="8.5">--eksekusi --ya</font>.',
        'Jangan pernah commit <font name="DejaVuMono" size="8.5">config.json</font>, folder profil browser, '
        '<font name="DejaVuMono" size="8.5">rekaman/</font>, log, atau laporan berisi data pegawai/SKPD.',
        'Gunakan akun resmi instansi; uji pilot satu item sebelum eksekusi penuh.',
        'Aktifkan verifikasi dua langkah pada akun SSO bila tersedia.',
    ])))
    A(P('7.2 Troubleshooting', 'h2'))
    A(table([
        ['Gejala', 'Penyebab umum', 'Solusi'],
        ['Tidak bisa konek CDP / port 9222', 'Chrome tidak dijalankan dengan flag debug, atau port terpakai.',
         'Jalankan ulang Chrome dengan <font name="DejaVuMono" size="7.8">--remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir=...</font>; cek <font name="DejaVuMono" size="7.8">curl http://127.0.0.1:9222/json/version</font>.'],
        ['Tab SIRUP tidak ditemukan', 'Tab belum terbuka atau persona tidak sesuai.',
         'Buka SIRUP dan login dengan persona yang diminta script; pastikan header menampilkan PPK/PAKPA.'],
        ['HTTP 403 saat edit paket', 'Tab yang terbuka berpersona PA, bukan PPK.',
         'Jalankan lengkapi/finalisasi dari tab/profil PPK.'],
        ['Hasil simpan “RAGU” / “Mohon di isi informasi kabupaten”', 'Field lokasi kabupaten tidak terkirim.',
         'Pastikan <font name="DejaVuMono" size="7.8">lokasi.id_kabupaten</font> di config benar; script meng-override body POST.'],
        ['Metode Dikecualikan tidak tersimpan', 'Dropdown form tidak punya opsi 16.',
         'Script mengirim kode 16 + <font name="DejaVuMono" size="7.8">metode_dikecualikan=16</font> dan verifikasi lewat halaman detail.'],
        ['Sesi habis / 401 / SESSION_EXPIRED', 'Cookie login kedaluwarsa.',
         'Login ulang manual di browser lalu jalankan ulang script.'],
        ['Paket tidak terproses', 'Status paket sudah melewati tahap.',
         'Cek filter status di script (mis. lengkapi hanya status 11). Jalankan dry-run untuk melihat daftar.'],
        ['Port bentrok untuk dua persona', 'Dua instance browser memakai port sama.',
         'Gunakan port berbeda (9222/9223) dan config terpisah via <font name="DejaVuMono" size="7.8">SIRUP_CONFIG</font>.'],
    ], [105, 125, CW - 230]))

    A(P('7.3 FAQ', 'h2'))
    A(P('<b>Apakah data saya aman?</b> Ya. Script berjalan lokal, hanya mengirim request ke SIRUP memakai '
        'sesi browser Anda. Tidak ada data yang dikirim ke server lain.'))
    A(P('<b>Apakah bisa dipakai dinas lain?</b> Bisa. Ubah <font name="DejaVuMono" size="8.5">config.json</font> '
        '(lokasi, jadwal, aturan jenis/metode, tagging) sesuai kebutuhan instansi Anda.'))
    A(P('<b>Apakah wajib memakai CodeBuddy?</b> Tidak wajib. Semua script dapat dijalankan langsung dari terminal. '
        'CodeBuddy membantu menyusun perintah, membaca hasil dry-run, dan menjaga alur aman.'))
    A(P('<b>Bagaimana berkontribusi?</b> Buat fork, perbaiki di branch baru, lalu kirim Pull Request. '
        'Jangan sertakan data instansi/rahasia dalam kontribusi.'))
    A(Spacer(1, 10))
    A(callout('Lisensi MIT',
              'Proyek ini dirilis di bawah Lisensi MIT. Anda bebas menggunakan, mengubah, dan membagikannya '
              'dengan tetap mencantumkan hak cipta. Lihat berkas <font name="DejaVuMono" size="8">LICENSE</font> '
              'di repositori.', LGREY, NAVY))

    doc.build(s, onFirstPage=on_page, onLaterPages=on_page)
    print('PDF dibuat:', OUT)


if __name__ == '__main__':
    build()
