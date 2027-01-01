#!/usr/bin/env python3
"""Membuat diagram ilustrasi untuk panduan (PNG)."""
from PIL import Image, ImageDraw, ImageFont
import os

BASE = os.path.join(os.path.dirname(__file__), '..', 'docs', 'images')
os.makedirs(BASE, exist_ok=True)
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
FONT_B = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

def f(size, bold=False):
    return ImageFont.truetype(FONT_B if bold else FONT, size)

NAVY = (23, 43, 77)
BLUE = (37, 99, 235)
LBLUE = (219, 234, 254)
GREEN = (22, 163, 74)
LGREEN = (220, 252, 231)
ORANGE = (234, 88, 12)
LORANGE = (255, 237, 213)
PURPLE = (124, 58, 237)
LPURPLE = (237, 233, 254)
GREY = (71, 85, 105)
LGREY = (241, 245, 249)
WHITE = (255, 255, 255)
LINE = (203, 213, 225)

def center_text(d, box, text, font, fill=NAVY, spacing=6):
    x0, y0, x1, y1 = box
    bbox = d.multiline_textbbox((0, 0), text, font=font, spacing=spacing, align='center')
    w, h = bbox[2] - bbox[0], bbox[3] - bbox[1]
    d.multiline_text(((x0 + x1 - w) / 2, (y0 + y1 - h) / 2 - bbox[1]), text, font=font, fill=fill, spacing=spacing, align='center')

def box(d, xy, title, body='', fill=LBLUE, outline=BLUE, tcolor=NAVY, bcolor=GREY, tsize=26, bsize=19, radius=18):
    d.rounded_rectangle(xy, radius=radius, fill=fill, outline=outline, width=3)
    x0, y0, x1, y1 = xy
    if body:
        tb = d.multiline_textbbox((0, 0), title, font=f(tsize, True), align='center')
        bb = d.multiline_textbbox((0, 0), body, font=f(bsize), spacing=5, align='center')
        total = (tb[3] - tb[1]) + 10 + (bb[3] - bb[1])
        ty = y0 + (y1 - y0 - total) / 2
        d.text(((x0 + x1 - (tb[2] - tb[0])) / 2, ty), title, font=f(tsize, True), fill=tcolor)
        d.multiline_text(((x0 + x1 - (bb[2] - bb[0])) / 2, ty + (tb[3] - tb[1]) + 10), body, font=f(bsize), fill=bcolor, spacing=5, align='center')
    else:
        center_text(d, xy, title, f(tsize, True), fill=tcolor)

def arrow(d, p1, p2, color=BLUE, width=5, head=16, both=False):
    d.line([p1, p2], fill=color, width=width)
    import math
    def head_at(pfrom, pto):
        ang = math.atan2(pto[1] - pfrom[1], pto[0] - pfrom[0])
        a1 = ang + math.radians(155)
        a2 = ang - math.radians(155)
        d.polygon([pto, (pto[0] + head * math.cos(a1), pto[1] + head * math.sin(a1)), (pto[0] + head * math.cos(a2), pto[1] + head * math.sin(a2))], fill=color)
    head_at(p1, p2)
    if both:
        head_at(p2, p1)

def label(d, xy, text, size=18, color=GREY, bold=False, anchor='la'):
    d.text(xy, text, font=f(size, bold), fill=color, anchor=anchor)

def img1():
    W, H = 1400, 760
    im = Image.new('RGB', (W, H), WHITE)
    d = ImageDraw.Draw(im)
    label(d, (40, 28), 'Arsitektur Otomasi SIRUP', 34, NAVY, True)
    label(d, (40, 74), 'Script Node.js berjalan lokal dan menyambung ke browser yang sudah login SIRUP lewat CDP.', 19, GREY)

    box(d, (50, 150, 350, 330), 'Pengguna +\nCodeBuddy', 'Terminal / CodeBuddy Code\nmenjalankan script\n& memberi konfirmasi', fill=LPURPLE, outline=PURPLE, tcolor=PURPLE, tsize=22)
    box(d, (470, 150, 860, 330), 'Script Node.js', 'sirup-otomasi\n(CDP mentah via WebSocket)\ndry-run default', fill=LBLUE, outline=BLUE, tcolor=BLUE)
    box(d, (980, 120, 1350, 360), 'Browser', 'Google Chrome / Brave\n\n• Profil terpisah per persona\n• Tab SIRUP (PPK / PA)\n• Port debug 9222', fill=LGREEN, outline=GREEN, tcolor=GREEN)
    box(d, (980, 500, 1350, 680), 'Server SIRUP', 'sirup.inaproc.id\nSSO INAPROC / Auth0\nData RUP & RKA', fill=LORANGE, outline=ORANGE, tcolor=ORANGE)

    arrow(d, (350, 240), (470, 240), PURPLE, 5)
    label(d, (410, 212), 'perintah', 16, PURPLE, anchor='ma')
    arrow(d, (860, 220), (980, 220), BLUE, 5, both=True)
    label(d, (920, 182), 'CDP', 14, BLUE, True, anchor='ma')
    label(d, (920, 202), 'WebSocket', 12, BLUE, anchor='ma')
    arrow(d, (1165, 360), (1165, 500), GREEN, 5, both=True)
    label(d, (1180, 410), 'HTTPS\n(sesi login\nbrowser)', 16, GREEN)

    d.rounded_rectangle((50, 520, 860, 680), radius=16, fill=LGREY, outline=LINE, width=2)
    label(d, (75, 540), 'Prinsip keamanan', 22, NAVY, True)
    for i, t in enumerate([
        '• Script tidak menyimpan password/OTP; sesi login tetap di browser.',
        '• Semua aksi default DRY-RUN. Eksekusi nyata butuh --eksekusi --ya.',
        '• Folder profil browser, config.json, rekaman/, dan log tidak boleh di-commit.',
    ]):
        label(d, (75, 580 + i * 28), t, 17, GREY)
    im.save(os.path.join(BASE, '01-arsitektur.png'))

def img2():
    W, H = 1400, 980
    im = Image.new('RGB', (W, H), WHITE)
    d = ImageDraw.Draw(im)
    label(d, (40, 28), 'Alur Eksekusi RUP 2027', 34, NAVY, True)
    label(d, (40, 74), 'Enam tahap berurutan. Perhatikan peran (PA/KPA vs PPK) dan perubahan status paket.', 19, GREY)

    steps = [
        ('1', 'Delegasi Kegiatan', 'PA → PPK', 'delegasi.mjs', 'PA', PURPLE, LPURPLE, ''),
        ('2', 'Tagging Rekening RKA', 'Tandai P / NP / S + verifikasi Belum=0', 'explore-rka.mjs\ntagging.mjs', 'PA / PPK', BLUE, LBLUE, ''),
        ('3', 'Generate Paket', 'Paket Penyedia terbentuk (draft)', 'tagging.mjs', 'PPK', BLUE, LBLUE, 'Status 11'),
        ('4', 'Lengkapi Paket', 'Jenis, metode, jadwal, TKDN, UMKM, lokasi', 'lengkapi-paket.mjs', 'PPK', ORANGE, LORANGE, '11 → 12'),
        ('5', 'Finalisasi Draf (FD)', 'Centang kolom FD di RUP → Penyedia', 'finalisasi-paket.mjs', 'PPK', GREEN, LGREEN, '12 → 2'),
        ('6', 'Umumkan Paket', 'Centang kolom U di RUP → Penyedia', 'umumkan-paket.mjs', 'PA / KPA', GREEN, LGREEN, '2 → 3'),
    ]
    y = 130
    for no, title, desc, script, role, col, lcol, badge in steps:
        d.rounded_rectangle((60, y, 1340, y + 115), radius=18, fill=lcol, outline=col, width=3)
        d.ellipse((85, y + 25, 150, y + 90), fill=col)
        center_text(d, (85, y + 25, 150, y + 90), no, f(30, True), fill=WHITE)
        label(d, (180, y + 18), title, 26, NAVY, True)
        label(d, (180, y + 58), desc, 18, GREY)
        label(d, (180, y + 86), 'Script: ' + script.replace('\n', ' / '), 16, col, True)
        # role chip
        rw = d.textlength(role, font=f(19, True)) + 32
        d.rounded_rectangle((1320 - rw, y + 18, 1320, y + 54), radius=14, fill=WHITE, outline=col, width=2)
        center_text(d, (1320 - rw, y + 18, 1320, y + 54), role, f(19, True), fill=col)
        if badge:
            bw = d.textlength(badge, font=f(18, True)) + 28
            d.rounded_rectangle((1320 - bw, y + 64, 1320, y + 98), radius=14, fill=col)
            center_text(d, (1320 - bw, y + 64, 1320, y + 98), badge, f(18, True), fill=WHITE)
        if no != '6':
            arrow(d, (700, y + 115), (700, y + 138), LINE, 4, 10)
        y += 138
    im.save(os.path.join(BASE, '02-alur.png'))

def img3():
    W, H = 1400, 760
    im = Image.new('RGB', (W, H), WHITE)
    d = ImageDraw.Draw(im)
    label(d, (40, 28), 'Ilustrasi Kolom Aksi di RUP → Penyedia', 34, NAVY, True)
    label(d, (40, 74), 'Kolom FD (Final Draft) untuk PPK dan kolom U (Umumkan) untuk PA/KPA.', 19, GREY)

    cols = ['No', 'Nama Paket', 'Pagu', 'A', 'FD', 'U', 'Hapus', 'Actions']
    widths = [70, 500, 190, 70, 90, 90, 100, 230]
    x0, y0 = 50, 150
    row_h = 72
    # header
    x = x0
    for c, w in zip(cols, widths):
        fill = LBLUE
        if c == 'FD': fill = LORANGE
        if c == 'U': fill = LGREEN
        d.rectangle((x, y0, x + w, y0 + 62), fill=fill, outline=LINE, width=2)
        center_text(d, (x, y0, x + w, y0 + 62), c, f(22, True), fill=NAVY)
        x += w
    rows = [
        ('1', 'Belanja Makanan dan Minuman Rapat', '1.000.000', '☑', '☐', '☐', '☐', 'Ubah | Hapus', '11'),
        ('2', 'Belanja Tagihan Listrik', '72.000.000', '☑', '☑', '☐', '☐', 'Ubah | Hapus', '12'),
        ('3', 'Belanja Alat Tulis Kantor', '1.000.000', '☑', '☑', '☐', '☐', 'Batalkan FD', '2'),
        ('4', 'Belanja Bahan Cetak', '9.015.000', '☑', '☑', '☑', '☐', 'Revisi', '3'),
    ]
    y = y0 + 62
    for r in rows:
        x = x0
        for i, (c, w) in enumerate(zip(cols, widths)):
            d.rectangle((x, y, x + w, y + row_h), fill=WHITE, outline=LINE, width=2)
            val = r[i]
            if c == 'FD' and r[8] == '11':
                val = '☐ (nonaktif)'
                center_text(d, (x, y, x + w, y + row_h), val, f(14, True), fill=GREY)
            elif c in ('A', 'FD', 'U', 'Hapus'):
                center_text(d, (x, y, x + w, y + row_h), val, f(28, True), fill=BLUE if val == '☑' else GREY)
            else:
                center_text(d, (x, y, x + w, y + row_h), val, f(16 if c in ('Nama Paket', 'Actions', 'Pagu') else 20), fill=NAVY)
            x += w
        # status chip on right? add in No cell second line
        y += row_h
    # callouts
    notes = [
        (60, 540, 'Status 11 (draft belum lengkap):', 'FD nonaktif. Jalankan lengkapi-paket.mjs dulu.', ORANGE, LORANGE),
        (60, 610, 'Status 12 (draft lengkap):', 'PPK dapat mencentang FD → status menjadi 2.', GREEN, LGREEN),
        (60, 680, 'Status 2 (Final Draft):', 'PA/KPA dapat mencentang U → status menjadi 3 (Terumumkan).', BLUE, LBLUE),
    ]
    for x, y, t, s, col, lcol in notes:
        d.rounded_rectangle((x, y, 720, y + 56), radius=12, fill=lcol, outline=col, width=2)
        label(d, (x + 16, y + 8), t, 17, col, True)
        label(d, (x + 16, y + 30), s, 16, GREY)
    # legend right
    d.rounded_rectangle((760, 540, 1350, 736), radius=14, fill=LGREY, outline=LINE, width=2)
    label(d, (785, 555), 'Arti singkatan kolom', 21, NAVY, True)
    for i, t in enumerate([
        'A  = Paket Aktif',
        'FD = Final Draft (dicentang oleh PPK)',
        'U  = Umumkan Paket (dicentang oleh PA/KPA)',
        'Hapus = Hapus paket (sesuai peran)',
    ]):
        label(d, (785, 595 + i * 30), t, 17, GREY)
    im.save(os.path.join(BASE, '03-kolom-rup.png'))

def img4():
    W, H = 1400, 700
    im = Image.new('RGB', (W, H), WHITE)
    d = ImageDraw.Draw(im)
    label(d, (40, 28), 'Alur Login SSO INAPROC (Manual, Sekali Saja)', 34, NAVY, True)
    label(d, (40, 74), 'Captcha/Turnstile dan password diisi sendiri oleh pengguna di jendela browser.', 19, GREY)
    steps = [
        ('1', 'Buka SIRUP', 'sirup.inaproc.id'),
        ('2', 'Email', 'daftar-akun.inaproc.id'),
        ('3', 'Password', 'Auth0 / login-akun.inaproc.id'),
        ('4', 'Manajemen Akses', 'akun.inaproc.id'),
        ('5', 'Pilih SIRUP', 'pilih platform SIRUP'),
        ('6', 'Pilih Persona', 'PA/KPA atau PPK → Masuk'),
    ]
    x = 50
    y = 160
    w, h = 190, 140
    gap = 32
    for i, (no, t, s) in enumerate(steps):
        col = BLUE if i % 2 == 0 else PURPLE
        lcol = LBLUE if i % 2 == 0 else LPURPLE
        d.rounded_rectangle((x, y, x + w, y + h), radius=16, fill=lcol, outline=col, width=3)
        d.ellipse((x + 12, y + 12, x + 48, y + 48), fill=col)
        center_text(d, (x + 12, y + 12, x + 48, y + 48), no, f(20, True), fill=WHITE)
        ts = 19
        while d.textlength(t, font=f(ts, True)) > w - 16 and ts > 11:
            ts -= 1
        center_text(d, (x + 8, y + 55, x + w - 8, y + 92), t, f(ts, True), fill=NAVY)
        center_text(d, (x + 8, y + 92, x + w - 8, y + 132), s, f(13), fill=GREY)
        if i < len(steps) - 1:
            arrow(d, (x + w, y + h / 2), (x + w + gap, y + h / 2), col, 4, 10)
        x += w + gap
    d.rounded_rectangle((50, 380, 1350, 640), radius=16, fill=LGREY, outline=LINE, width=2)
    label(d, (75, 400), 'Catatan penting', 24, NAVY, True)
    notes = [
        '• Login pertama bisa memerlukan captcha/Turnstile — selesaikan manual di browser.',
        '• Setelah masuk, buka halaman SIRUP yang dibutuhkan (mis. /sirup/rup/penyedia atau /sirup/rkadctr/indexdaerah).',
        '• Persona PA/KPA dan PPK dapat memakai profil/jendela browser terpisah; script memilih tab berdasarkan teks role di header.',
        '• Tahun anggaran aktif dicek dari sesi SIRUP (mis. 2027). Pastikan tahun sesuai sebelum eksekusi.',
        '• Jika sesi habis (401/SESSION_EXPIRED), login ulang di browser lalu jalankan script kembali.',
    ]
    for i, t in enumerate(notes):
        label(d, (75, 450 + i * 32), t, 18, GREY)
    im.save(os.path.join(BASE, '04-login.png'))

if __name__ == '__main__':
    img1(); img2(); img3(); img4()
    print('diagrams created in', BASE)
