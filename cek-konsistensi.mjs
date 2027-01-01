#!/usr/bin/env node
// cek-konsistensi.mjs — cek konsistensi data RKA, Kelola Program, Struktur Anggaran,
// dan paket RUP (P/NP) secara READ-ONLY (tidak mengubah data apa pun).
//
// Pakai: node cek-konsistensi.mjs [--tahun 2027] [--json]
//
// Yang dibandingkan:
//   1. Kelola Program (/sirup/programdctr/indexprogramd) — pagu per program
//   2. RKA & status identifikasi (/sirup/rkadctr/indexdaerah) — P / NP / S / Gaji / Belum
//   3. Struktur Anggaran (/sirup/strukturanggaranctr/strukturanggarannew) — Operasi/Modal/BTT
//   4. Paket RUP Penyedia (/sirup/rup/penyedia) — total pagu paket
//   5. Moner publik (/sirup/monerctr/indexpublic) — pagu program, pagu pengadaan, pagu terumumkan
import fs from 'fs';
import path from 'path';
import { config, REK } from './lib/config.mjs';
import { pastikanBrowser, pilihTabRole, Tab, daftarTab } from './lib/browser.mjs';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes('--' + n);
const opt = (n, def) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] ? argv[i + 1] : def; };
const TAHUN = Number(opt('tahun', config.tahunAnggaran));
const JSON_MODE = flag('json');

fs.mkdirSync(REK, { recursive: true });
const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
const LOGFILE = path.join(REK, `konsistensi-${stamp}.log`);
const logLines = [];
const say = (...a) => { const s = a.join(' '); logLines.push(s); if (!JSON_MODE) console.log(s); };
const simpanLog = () => { try { fs.writeFileSync(LOGFILE, logLines.join('\n') + '\n'); } catch {} };
const gagal = (msg) => { say('GAGAL: ' + msg); simpanLog(); process.exit(1); };

const fmt = (n) => (n == null || Number.isNaN(n)) ? '-' : Number(n).toLocaleString('id-ID');
const rp = (n) => 'Rp ' + fmt(n);
const sama = (a, b) => Number(a) === Number(b);

function parseStatus(html) {
  html = String(html || '');
  const num = (label) => {
    const esc = label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp('<td[^>]*>\\s*' + esc + '\\s*</td>\\s*<td[^>]*class="rupiahKhusus"[^>]*>\\s*([0-9.,]+)\\s*<');
    const m = html.match(re);
    return m ? Number(m[1].replace(/[^0-9]/g, '')) : null;
  };
  return {
    total: num('Total Pagu'),
    swakelola: num('Pagu Swakelola (Termasuk penyedia di dalamnya)'),
    penyedia: num('Pagu Penyedia'),
    np: num('Pagu Non Pengadaan'),
    gaji: num('Pagu Gaji'),
    belum: num('Pagu Belum Teridentifikasi'),
  };
}

function parseBelanja(html) {
  html = String(html || '');
  let operasi = 0, modal = 0, btt = 0, lain = 0, rows = 0;
  for (const m of html.matchAll(/<tr[^>]*class="rinciObjekAkunTr"[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)]
      .map((x) => x[1].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').trim());
    const kode = cells[0] || '';
    const amt = Number((cells[2] || '').replace(/[^0-9-]/g, '')) || 0;
    if (/(?:^|\.)5\.2\./.test(kode)) modal += amt;
    else if (/(?:^|\.)5\.1\./.test(kode)) operasi += amt;
    else if (/(?:^|\.)5\.3\./.test(kode)) btt += amt;
    else lain += amt;
    rows++;
  }
  return { operasi, modal, btt, lain, rows };
}

let tab, infoTab;
try {
  await pastikanBrowser();
  let hasilTab;
  try { hasilTab = await pilihTabRole(/^(PAKPA|PA)\b/); }
  catch { hasilTab = await pilihTabRole(/^PPK\b/); }
  tab = hasilTab.tab;
  infoTab = hasilTab.info;
  say(`SIRUP ${TAHUN} | mode: CEK KONSISTENSI (read-only, tidak mengubah data) | role: ${hasilTab.info.role} | tab: ${hasilTab.info.url}`);
} catch (e) { gagal(e.message); }

async function ambilTeks(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const t = await tab.eval(`(async () => {
        const r = await fetch(${JSON.stringify(url)}, { cache: 'no-store' });
        return await r.text();
      })()`);
      if (typeof t === 'string') return t;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  return '';
}
const postJson = (url, data) => tab.eval(`(async () => {
  const r = await fetch(${JSON.stringify(url)}, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest' },
    body: new URLSearchParams(${JSON.stringify(data)}).toString(),
  });
  const t = await r.text();
  try { return JSON.parse(t); } catch { return t; }
})()`);

// 1) Kelola Program
const programJson = await tab.eval(`(async () => {
  const p = new URLSearchParams({ draw: '1', start: '0', length: '1000' });
  const r = await fetch('/sirup/datatablectr/datatablelistprogramdaerahwithoutsubsatker?' + p.toString(), { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  return await r.json();
})()`);
const programs = (programJson.aaData || []).map((x) => ({
  id: String(x[0]), nama: String(x[1]), kode: String(x[2]),
  pagu: Number(String(x[4] ?? '').replace(/[^0-9]/g, '')) || 0,
}));
if (!programs.length) gagal('Data Kelola Program kosong. Pastikan akun memiliki akses program SKPD.');

// 2) RKA + status identifikasi + rincian belanja (5.1/5.2/5.3)
const perProgram = [];
const subList = [];
const masalah = [];
for (const p of programs) {
  const kegs = await postJson('/sirup/selfservice/daftarkegiatanbyprogram', { idProgram: p.id });
  if (!Array.isArray(kegs)) { masalah.push(`Program ${p.kode}: gagal mengambil kegiatan`); continue; }
  const prog = { ...p, subPagu: 0, total: 0, penyedia: 0, np: 0, swakelola: 0, gaji: 0, belum: 0, operasi: 0, modal: 0, btt: 0, lain: 0, subCount: 0 };
  for (const k of kegs) {
    const ss = await postJson('/sirup/selfservice/daftarobjekakunbykegiatan', { idKegiatanD: k.id });
    if (!Array.isArray(ss)) { masalah.push(`Kegiatan ${k.id} (${p.kode}): gagal mengambil sub kegiatan`); continue; }
    for (const s of ss) {
      const q = new URLSearchParams({ idSKPD: '', idProgram: p.id, idKegiatan: String(k.id), tahunAnggaran: String(TAHUN), idObjekAkun: String(s.id) }).toString();
      const [statusHtml, contentHtml] = await Promise.all([
        ambilTeks('/sirup/rkadctr/rkadaerahkontenstatus?' + q),
        ambilTeks('/sirup/rkadctr/rkadaerahkontentable?' + q),
      ]);
      const st = parseStatus(statusHtml);
      const bl = parseBelanja(contentHtml);
      const pagu = Number(s.pagu) || 0;
      const row = { program: p.kode, sub: String(s.id), nama: s.uraian_objekakun, pagu, ...st, ...bl };
      subList.push(row);
      prog.subCount++;
      prog.subPagu += pagu;
      prog.total += st.total ?? 0;
      prog.penyedia += st.penyedia ?? 0;
      prog.np += st.np ?? 0;
      prog.swakelola += st.swakelola ?? 0;
      prog.gaji += st.gaji ?? 0;
      prog.belum += st.belum ?? 0;
      prog.operasi += bl.operasi;
      prog.modal += bl.modal;
      prog.btt += bl.btt;
      prog.lain += bl.lain;
      if (st.total == null) masalah.push(`Sub ${row.sub} (${row.nama}): gagal parsing status identifikasi`);
      else {
        if (!sama(st.total, pagu)) masalah.push(`Sub ${row.sub} (${row.nama}): Total Pagu status (${fmt(st.total)}) != pagu sub (${fmt(pagu)})`);
        const jumlah = (st.penyedia ?? 0) + (st.np ?? 0) + (st.swakelola ?? 0) + (st.gaji ?? 0) + (st.belum ?? 0);
        if (!sama(jumlah, st.total)) masalah.push(`Sub ${row.sub} (${row.nama}): P+NP+S+Gaji+Belum (${fmt(jumlah)}) != Total Pagu (${fmt(st.total)})`);
        if ((st.belum ?? 0) > 0) masalah.push(`Sub ${row.sub} (${row.nama}): masih ada Belum Teridentifikasi ${rp(st.belum)}`);
      }
      if (!sama(bl.operasi + bl.modal + bl.btt + bl.lain, pagu)) {
        masalah.push(`Sub ${row.sub} (${row.nama}): rincian belanja RKA (${fmt(bl.operasi + bl.modal + bl.btt + bl.lain)}) != pagu sub (${fmt(pagu)})`);
      }
    }
  }
  perProgram.push(prog);
}

// 3) Struktur Anggaran
const strukturHtml = await ambilTeks('/sirup/strukturanggaranctr/strukturanggarannew');
const inputVal = (name) => {
  const m = strukturHtml.match(new RegExp('name="strukturAnggaranPemda\\.' + name + '"[^>]*value="([^"]*)"'));
  return m ? Number(String(m[1]).replace(/[^0-9-]/g, '')) || 0 : null;
};
const struktur = {
  operasi: inputVal('belanja_operasi'),
  modal: inputVal('belanja_modal'),
  btt: inputVal('belanja_btt'),
};
struktur.total = (struktur.operasi ?? 0) + (struktur.modal ?? 0) + (struktur.btt ?? 0);
const noteM = strukturHtml.match(/diperbarui pada tanggal[\s\S]{0,300}?(\d{2}-\d{2}-\d{4}\s+\d{2}:\d{2}:\d{2})/);
struktur.diperbarui = noteM ? noteM[1] : null;

// 4) Paket RUP Penyedia
const rupList = await tab.eval(`(async () => {
  const tahun = ${JSON.stringify(String(TAHUN))};
  const nc = 17;
  const p = new URLSearchParams({
    tahun, sEcho: '1', iColumns: String(nc), sColumns: Array(nc).fill('').join(','),
    iDisplayStart: '0', iDisplayLength: '1000', sSearch: '', bRegex: 'false',
    iSortCol_0: '0', iSortDir_0: 'asc', iSortingCols: '1', status: '', _: String(Date.now()),
  });
  for (let i = 0; i < nc; i++) {
    p.set('mDataProp_' + i, String(i)); p.set('sSearch_' + i, ''); p.set('bRegex_' + i, 'false');
    p.set('bSearchable_' + i, 'true'); p.set('bSortable_' + i, 'true');
  }
  const r = await fetch('/sirup/datatablectr/dataruppenyedia2018?' + p.toString(), { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  const j = await r.json();
  return (j.aaData || []).map((x) => ({ id: String(x[0]), nama: String(x[2]), pagu: Number(String(x[3]).replace(/[^0-9]/g, '')) || 0, status: String(x[9]), final: String(x[7]), umum: String(x[8]) }));
})()`);
const rup = {
  jumlah: rupList.length,
  total: rupList.reduce((a, x) => a + x.pagu, 0),
  terumumkan: rupList.filter((x) => x.status === '3' || x.umum === 'true').reduce((a, x) => a + x.pagu, 0),
  jumlahTerumumkan: rupList.filter((x) => x.status === '3' || x.umum === 'true').length,
  perStatus: rupList.reduce((a, x) => { a[x.status] = (a[x.status] || 0) + 1; return a; }, {}),
};

// 5) Moner publik — pagu program / pagu pengadaan / pagu terumumkan
const monerRaw = await tab.eval(`(async () => {
  const r = await fetch('/sirup/monerctr/getpaginateddatatablesprogram?keyword=&orderBy=id%20asc&page=0&limit=100', { headers: { 'X-Requested-With': 'XMLHttpRequest' }, cache: 'no-store' });
  const j = await r.json();
  return j.content || [];
})()`);
const monerRows = (Array.isArray(monerRaw) ? monerRaw : []).map((x) => ({
  kode: String(x.kode_programs || ''), nama: String(x.nama || ''),
  pagu: Number(x.pagu) || 0,
  pengadaan: Number(x.pagu_pengadaan) || 0,
  terumumkan: Number(x.terumumkan) || 0,
  selisih: Number(x.selisih) || 0,
  persentase: Number(x.persentase) || 0,
}));
const moner = {
  jumlah: monerRows.length,
  pagu: monerRows.reduce((a, x) => a + x.pagu, 0),
  pengadaan: monerRows.reduce((a, x) => a + x.pengadaan, 0),
  terumumkan: monerRows.reduce((a, x) => a + x.terumumkan, 0),
  selisih: monerRows.reduce((a, x) => a + x.selisih, 0),
};

// Rekonsiliasi
const totalProgram = programs.reduce((a, x) => a + x.pagu, 0);
const totalRka = subList.reduce((a, x) => a + x.pagu, 0);
const sum = (key) => subList.reduce((a, x) => a + (x[key] ?? 0), 0);
const rka = {
  subCount: subList.length,
  total: totalRka,
  totalStatus: sum('total'),
  penyedia: sum('penyedia'),
  np: sum('np'),
  swakelola: sum('swakelola'),
  gaji: sum('gaji'),
  belum: sum('belum'),
  operasi: sum('operasi'),
  modal: sum('modal'),
  btt: sum('btt'),
  lain: sum('lain'),
};

for (const p of perProgram) {
  if (!sama(p.pagu, p.subPagu)) masalah.push(`Program ${p.kode} ${p.nama}: pagu program (${fmt(p.pagu)}) != jumlah sub kegiatan (${fmt(p.subPagu)})`);
  const m = monerRows.find((x) => x.kode === p.kode);
  if (!m) masalah.push(`Moner: program ${p.kode} tidak ditemukan di halaman Moner`);
  else {
    if (!sama(m.pagu, p.pagu)) masalah.push(`Moner ${p.kode}: Pagu Program (${fmt(m.pagu)}) != Kelola Program (${fmt(p.pagu)})`);
    if (!sama(m.pengadaan, p.penyedia)) masalah.push(`Moner ${p.kode}: Pagu Pengadaan (${fmt(m.pengadaan)}) != Pagu Penyedia RKA (${fmt(p.penyedia)})`);
    if (!sama(m.selisih, m.pengadaan - m.terumumkan)) masalah.push(`Moner ${p.kode}: Selisih (${fmt(m.selisih)}) != Pagu Pengadaan - Terumumkan (${fmt(m.pengadaan - m.terumumkan)})`);
    if (m.selisih !== 0) masalah.push(`Moner ${p.kode}: masih ada Selisih ${rp(m.selisih)} (belum semua paket terumumkan)`);
  }
}

const cek = [];
const addCek = (label, ok, detail) => cek.push({ label, ok: !!ok, detail });

addCek('Total pagu sub RKA = Total status identifikasi', sama(rka.total, rka.totalStatus), `${rp(rka.total)} vs ${rp(rka.totalStatus)}`);
addCek('P + NP + S + Gaji + Belum = Total RKA', sama(rka.penyedia + rka.np + rka.swakelola + rka.gaji + rka.belum, rka.total),
  `${fmt(rka.penyedia)} + ${fmt(rka.np)} + ${fmt(rka.swakelola)} + ${fmt(rka.gaji)} + ${fmt(rka.belum)} = ${fmt(rka.penyedia + rka.np + rka.swakelola + rka.gaji + rka.belum)}`);
addCek('Belum Teridentifikasi = 0', rka.belum === 0, rp(rka.belum));
addCek('Total RKA = Total Kelola Program', sama(rka.total, totalProgram), `${rp(rka.total)} vs ${rp(totalProgram)}`);
addCek('Total RKA = Total Struktur Anggaran', sama(rka.total, struktur.total), `${rp(rka.total)} vs ${rp(struktur.total)}`);
addCek('RKA Operasi = Struktur Anggaran Operasi', sama(rka.operasi, struktur.operasi), `${rp(rka.operasi)} vs ${rp(struktur.operasi)}`);
addCek('RKA Modal = Struktur Anggaran Modal', sama(rka.modal, struktur.modal), `${rp(rka.modal)} vs ${rp(struktur.modal)}`);
addCek('RKA BTT = Struktur Anggaran BTT', sama(rka.btt, struktur.btt), `${rp(rka.btt)} vs ${rp(struktur.btt)}`);
addCek('RKA lain (non 5.1/5.2/5.3) = 0', sama(rka.lain, 0), rp(rka.lain));
addCek('Total paket RUP = Pagu Penyedia (P)', sama(rup.total, rka.penyedia), `${rp(rup.total)} vs ${rp(rka.penyedia)}`);
addCek('NP = Total RKA - Total paket RUP', sama(rka.np, rka.total - rup.total), `${rp(rka.np)} vs ${rp(rka.total - rup.total)}`);
addCek('Moner: Pagu Program = Total RKA', sama(moner.pagu, rka.total), `${rp(moner.pagu)} vs ${rp(rka.total)}`);
addCek('Moner: Pagu Pengadaan = Pagu Penyedia (P)', sama(moner.pengadaan, rka.penyedia), `${rp(moner.pengadaan)} vs ${rp(rka.penyedia)}`);
addCek('Moner: Pagu Terumumkan = Paket RUP Terumumkan', sama(moner.terumumkan, rup.terumumkan), `${rp(moner.terumumkan)} vs ${rp(rup.terumumkan)}`);
addCek('Moner: Selisih = 0', moner.selisih === 0, rp(moner.selisih));

const semuaOk = cek.every((x) => x.ok) && masalah.length === 0;

if (JSON_MODE) {
  const out = {
    tahun: TAHUN, role: infoTab.role, waktu: new Date().toISOString(),
    program: programs.map((p) => ({ kode: p.kode, nama: p.nama, pagu: p.pagu })),
    rka, struktur, rup, moner: { ...moner, perProgram: monerRows },
    perProgram: perProgram.map((p) => ({ kode: p.kode, pagu: p.pagu, penyedia: p.penyedia, np: p.np, belum: p.belum, operasi: p.operasi, modal: p.modal })),
    cek, masalah, konsisten: semuaOk, log: LOGFILE,
  };
  console.log(JSON.stringify(out, null, 2));
  simpanLog();
  tab.tutup();
  process.exit(semuaOk ? 0 : 1);
}

say('');
say('=== 1. KELOLA PROGRAM ===');
for (const p of programs) say(`  ${p.kode} | ${rp(p.pagu)} | ${p.nama}`);
say(`  TOTAL PROGRAM: ${rp(totalProgram)}`);

say('');
say('=== 2. RKA & TAGGING ===');
say(`  Jumlah sub kegiatan: ${rka.subCount}`);
say(`  Total Pagu RKA      : ${rp(rka.total)}`);
say(`  Pagu Penyedia (P)   : ${rp(rka.penyedia)}`);
say(`  Pagu Non Pengadaan  : ${rp(rka.np)}`);
say(`  Pagu Swakelola      : ${rp(rka.swakelola)}`);
say(`  Pagu Gaji           : ${rp(rka.gaji)}`);
say(`  Belum Teridentifikasi: ${rp(rka.belum)}`);
say(`  Rincian belanja RKA : Operasi ${rp(rka.operasi)} | Modal ${rp(rka.modal)} | BTT ${rp(rka.btt)} | Lain ${rp(rka.lain)}`);
say('');
say('  Per program:');
for (const p of perProgram) {
  say(`  ${p.kode} | pagu ${rp(p.pagu)} | P ${rp(p.penyedia)} | NP ${rp(p.np)} | Belum ${rp(p.belum)} | Operasi ${rp(p.operasi)} | Modal ${rp(p.modal)}`);
}

say('');
say('=== 3. STRUKTUR ANGGARAN ===');
say(`  Belanja Operasi      : ${rp(struktur.operasi)}`);
say(`  Belanja Modal        : ${rp(struktur.modal)}`);
say(`  Belanja Tidak Terduga: ${rp(struktur.btt)}`);
say(`  Total                : ${rp(struktur.total)}`);
say(`  Terakhir diperbarui  : ${struktur.diperbarui || '-'}`);

say('');
say('=== 4. PAKET RUP PENYEDIA ===');
say(`  Jumlah paket: ${rup.jumlah} (terumumkan: ${rup.jumlahTerumumkan})`);
say(`  Total pagu  : ${rp(rup.total)}`);
say(`  Terumumkan  : ${rp(rup.terumumkan)}`);
say(`  Per status  : ${Object.entries(rup.perStatus).map(([k, v]) => `${k}=${v}`).join(', ') || '-'}`);

say('');
say('=== 5. MONER PUBLIK (PAGU PENGADAAN & TERUMUMKAN) ===');
say('  Kode    | Pagu Program   | Pagu Pengadaan | Terumumkan     | Selisih | Persentase');
for (const m of monerRows) {
  say(`  ${m.kode.padEnd(7)} | ${fmt(m.pagu).padStart(14)} | ${fmt(m.pengadaan).padStart(14)} | ${fmt(m.terumumkan).padStart(14)} | ${fmt(m.selisih).padStart(7)} | ${(m.persentase * 100).toFixed(2)}%`);
}
say(`  TOTAL   | ${fmt(moner.pagu).padStart(14)} | ${fmt(moner.pengadaan).padStart(14)} | ${fmt(moner.terumumkan).padStart(14)} | ${fmt(moner.selisih).padStart(7)} |`);

say('');
say('=== 6. HASIL CEK KONSISTENSI ===');
for (const c of cek) say(`  [${c.ok ? 'OK' : 'SELISIH'}] ${c.label}: ${c.detail}`);
if (masalah.length) {
  say('');
  say(`  Temuan (${masalah.length}):`);
  for (const m of masalah) say(`    - ${m}`);
} else {
  say('');
  say('  Tidak ada anomali pada sub kegiatan / program.');
}
say('');
say(semuaOk
  ? 'KESIMPULAN: SEMUA DATA KONSISTEN.'
  : 'KESIMPULAN: ADA SELISIH — periksa temuan di atas. Jika selisih pada Struktur Anggaran (mis. Modal 0), perbarui manual lewat tombol "Perbarui Struktur Anggaran" (jangan langsung Generate RKA dari SIPD karena dapat memuat ulang data RKA).');
say('Log: ' + LOGFILE);

simpanLog();
tab.tutup();
process.exit(semuaOk ? 0 : 1);
