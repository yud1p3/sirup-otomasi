#!/usr/bin/env node
// umumkan-paket.mjs — umumkan paket Penyedia RUP (Final Draft -> Terumumkan, sesi PA/KPA).
// Default: DRY-RUN. Eksekusi: --eksekusi --ya [--paket <id>] [--tahun <thn>]
import fs from 'fs';
import path from 'path';
import { config, REK } from './lib/config.mjs';
import { pastikanBrowser, pilihTabRole, diHalaman } from './lib/browser.mjs';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes('--' + n);
const opt = (n, def) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] ? argv[i + 1] : def; };
const EKSEKUSI = flag('eksekusi');
const PAKET_FILTER = opt('paket', null);
const TAHUN = Number(opt('tahun', config.tahunAnggaran));

fs.mkdirSync(REK, { recursive: true });
const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
const LOGFILE = path.join(REK, `umumkan-${stamp}.log`);
const logLines = [];
const say = (...a) => { const s = a.join(' '); logLines.push(s); console.log(s); };
const simpanLog = () => { try { fs.writeFileSync(LOGFILE, logLines.join('\n') + '\n'); } catch {} };
const gagal = (msg) => { say('GAGAL: ' + msg); simpanLog(); process.exit(1); };
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

let tab;
try {
  await pastikanBrowser();
  const hasilTab = await pilihTabRole(/^PAKPA\b/);
  tab = hasilTab.tab;
  say(`SIRUP ${TAHUN} | UMUMKAN PAKET | mode: ${EKSEKUSI ? 'EKSEKUSI' : 'DRY-RUN (tidak mengubah data)'} | role: ${hasilTab.info.role}`);
} catch (e) { gagal(e.message); }

const bacaDaftar = async () => await diHalaman(tab, async (tahun) => {
  const nc = 17;
  const p = new URLSearchParams({
    tahun: String(tahun), sEcho: '1', iColumns: String(nc), sColumns: Array(nc).fill('').join(','),
    iDisplayStart: '0', iDisplayLength: '1000', sSearch: '', bRegex: 'false',
    iSortCol_0: '0', iSortDir_0: 'asc', iSortingCols: '1', status: '', _: String(Date.now()),
  });
  for (let i = 0; i < nc; i++) {
    p.set(`mDataProp_${i}`, String(i)); p.set(`sSearch_${i}`, ''); p.set(`bRegex_${i}`, 'false');
    p.set(`bSearchable_${i}`, 'true'); p.set(`bSortable_${i}`, 'true');
  }
  const j = await (await fetch('/sirup/datatablectr/dataruppenyedia2018?' + p.toString(), { headers: { 'X-Requested-With': 'XMLHttpRequest' } })).json();
  return (j.aaData || []).map((x) => ({ id: String(x[0]), nama: String(x[2]), pagu: String(x[3]), status: String(x[9]), final: String(x[7]), umum: String(x[8]) }));
}, TAHUN);

const listPaket = await bacaDaftar();
const semua = listPaket.filter((p) => !PAKET_FILTER || p.id === String(PAKET_FILTER));
const siap = semua.filter((p) => p.status === '2' && p.final === 'true' && p.umum !== 'true');
const skip = semua.filter((p) => !(p.status === '2' && p.final === 'true' && p.umum !== 'true'));
say(`Total paket: ${listPaket.length} | dipilih: ${semua.length} | siap diumumkan (FD): ${siap.length} | dilewati: ${skip.length}`);
for (const p of skip) say(`  [LEWAT status=${p.status} final=${p.final} umum=${p.umum}] ${p.id} ${p.nama}`);
say('');
for (const p of siap) say(`  [UMUMKAN] ${p.id} | ${p.pagu} | ${p.nama}`);

if (!EKSEKUSI) {
  say('');
  say('DRY-RUN selesai. Tidak ada data yang diubah.');
  say('Log: ' + LOGFILE);
  simpanLog(); tab.tutup(); process.exit(0);
}
if (!flag('ya')) { say('Mode --eksekusi butuh konfirmasi: tambahkan --ya'); simpanLog(); tab.tutup(); process.exit(1); }
if (!siap.length) { say('Tidak ada paket yang perlu diumumkan.'); simpanLog(); tab.tutup(); process.exit(0); }

const panggil = async (ids) => await diHalaman(tab, async (ids) => {
  const sData = ids.map((id) => `${id}=on`).join('&');
  const body = new URLSearchParams({ sData, penyediaAtauSwakelola: 'penyedia' }).toString();
  const res = await fetch('/sirup/rup/umumkan', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body });
  const t = await res.text();
  const clean = t.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  return { status: res.status, url: res.url, pesan: clean.slice(0, 400) };
}, ids);

const bacaStatus = async () => {
  const rows = await bacaDaftar();
  const map = {};
  for (const x of rows) map[x.id] = { status: x.status, final: x.final, umum: x.umum };
  return map;
};

let okN = 0, gagalN = 0;
for (const p of siap) {
  say('');
  say(`== UMUMKAN ${p.id} ${p.nama}`);
  try {
    const res = await panggil([p.id]);
    await tidur(300);
    const st = await bacaStatus();
    const cur = st[p.id] || {};
    if (cur.umum === 'true' || cur.status === '3') {
      okN++;
      say(`  OK (HTTP ${res.status}) -> status=${cur.status} umum=${cur.umum}`);
    } else {
      gagalN++;
      say(`  RAGU (HTTP ${res.status}) -> status=${cur.status} umum=${cur.umum} | url=${res.url} | pesan: ${res.pesan.slice(0, 250)}`);
    }
  } catch (e) { gagalN++; say('  ERROR: ' + e.message); }
}

say('');
say(`SELESAI UMUMKAN: OK=${okN}, gagal/ragu=${gagalN}`);
say('Log: ' + LOGFILE);
simpanLog();
tab.tutup();
process.exit(gagalN ? 1 : 0);
