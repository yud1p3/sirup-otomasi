#!/usr/bin/env node
// tagging.mjs — tagging rekening belanja RKA (P/S/NP) + generate draft paket di SIRUP.
// Default: DRY-RUN (tidak mengubah data).
//
// Pemakaian:
//   node tagging.mjs --dry-run                 # tampilkan rencana tagging semua sub kegiatan
//   node tagging.mjs --dry-run --sub 17077196  # batasi 1 sub kegiatan
//   node tagging.mjs --eksekusi --ya           # tagging + verifikasi status + generate paket
//   node tagging.mjs --eksekusi --ya --tanpa-generate   # tagging + verifikasi saja
//   node tagging.mjs --eksekusi --ya --sub 17077196     # pilot 1 sub kegiatan
// Opsi: --tahun 2027
//
// Aturan tagging (disepakati 2027-01-01):
//   Level 4 (rekening belanja) -> P / NP, kecuali rekening campuran di-tag di level item:
//   - NP: Honorarium*, Jasa Pegawai PPPK*, Iuran Jaminan* PPPK, Perjalanan Dinas*,
//         Jasa Juri*, Jasa Pengelolaan BMD*, Jasa Tenaga Ahli*,
//         Jasa Tenaga Kebersihan dengan pagu < 1.000.000 (honorarium)
//   - P : sisanya (termasuk Jasa Tenaga Kebersihan pagu besar, Makanan-Minuman Rapat/Tamu,
//         Bahan Cetak, Jasa Pelayanan Kearsipan, Sewa Kendaraan, Pemeliharaan Bangunan,
//         Pajak/Bea/Perizinan, Natura, Jasa Penyelenggaraan Acara, semua belanja modal/barang)
//   - CAMPURAN: "Belanja Penghargaan atas Suatu Prestasi" -> item:
//         "Hadiah Trophy" = P, "Satuan biaya hadiah juara I/II/III..." = NP
//   - Swakelola (S): tidak ada di RKA 2027 ini.
import fs from 'fs';
import path from 'path';
import { config, REK } from './lib/config.mjs';
import { BASE, pastikanBrowser, pilihTabUrl, Tab, diHalaman } from './lib/browser.mjs';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes('--' + n);
const opt = (n, def) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] ? argv[i + 1] : def; };
const EKSEKUSI = flag('eksekusi');
const TANPA_GENERATE = flag('tanpa-generate');
const SUB_FILTER = opt('sub', null);
const TAHUN = Number(opt('tahun', config.tahunAnggaran));

fs.mkdirSync(REK, { recursive: true });
const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
const LOGFILE = path.join(REK, `tagging-${stamp}.log`);
const logLines = [];
const say = (...a) => { const s = a.join(' '); logLines.push(s); console.log(s); };
const simpanLog = () => { try { fs.writeFileSync(LOGFILE, logLines.join('\n') + '\n'); } catch {} };
const gagal = (msg) => { say('GAGAL: ' + msg); simpanLog(); process.exit(1); };

// ---------- Parser HTML ----------
const clean = (s) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

function parseRows(html) {
  const rows = [];
  const re = /<tr\b([^>]*)>([\s\S]*?)<\/tr>/g;
  let m;
  while ((m = re.exec(html))) {
    const attrs = m[1], body = m[2];
    const tid = (attrs.match(/data-tt-id="([^"]*)"/) || [])[1];
    if (!tid) continue;
    const tds = [...body.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((x) => x[1]);
    const cls = (attrs.match(/class="([^"]*)"/) || [])[1] || '';
    const parent = (attrs.match(/data-tt-parent-id="([^"]*)"/) || [])[1] || null;
    const radios = {};
    for (const rm of body.matchAll(/<input\b[^>]*>/g)) {
      const tag = rm[0];
      const rc = (tag.match(/class="([^"]*)"/) || [])[1];
      if (!['ispenyedia', 'isswakelola', 'np'].includes(rc)) continue;
      const rid = (tag.match(/id="penyedia(\d+)"/) || tag.match(/id="swakelola(\d+)"/) || tag.match(/id="np(\d+)"/) || [])[1];
      const kode = rc === 'ispenyedia' ? 'P' : rc === 'isswakelola' ? 'S' : 'NP';
      radios[kode] = { rid, checked: /\bchecked\b/.test(tag), disabled: /\bdisabled\b/.test(tag) };
    }
    const rid = Object.values(radios).find((v) => v.rid)?.rid || null;
    rows.push({
      ttId: tid, parent, cls,
      level: cls.startsWith('SubRinciObjekAkunTr') ? 5 : cls.startsWith('rinciObjekAkunTr') ? 4 : cls.startsWith('subKegiatanTr') ? 3 : Number(tid.split('.')[0]),
      kode: clean(tds[0] || ''), uraian: clean(tds[1] || ''), pagu: clean(tds[2] || ''),
      rid, radios,
    });
  }
  return rows;
}
function parseStatus(html) {
  const ambil = (label) => {
    const re = new RegExp(label.replace(/[()]/g, '\\$&') + '\\s*</td>\\s*<td[^>]*>\\s*(\\d+)', 'i');
    const m = html.match(re);
    return m ? Number(m[1]) : null;
  };
  return {
    total: ambil('Total Pagu'),
    swakelola: ambil('Pagu Swakelola (Termasuk penyedia di dalamnya)'),
    penyedia: ambil('Pagu Penyedia'),
    nonPengadaan: ambil('Pagu Non Pengadaan'),
    gaji: ambil('Pagu Gaji'),
    belum: ambil('Pagu Belum Teridentifikasi'),
  };
}

// ---------- Aturan klasifikasi ----------
function tagLevel4(uraian, pagu) {
  const s = uraian.toLowerCase();
  const tg = config.tagging || {};
  for (const pat of tg.mixedPatterns || []) if (s.includes(String(pat).toLowerCase())) return 'MIXED';
  for (const pat of tg.npPatterns || []) if (s.includes(String(pat).toLowerCase())) return 'NP';
  if (tg.kebersihanPattern && s.includes(String(tg.kebersihanPattern).toLowerCase())) {
    return pagu < Number(tg.kebersihanMinPagu ?? 1000000) ? 'NP' : 'P';
  }
  return 'P';
}
function tagItem(uraian) {
  const s = uraian.toLowerCase();
  const tg = config.tagging || {};
  for (const pat of tg.mixedItemNpPatterns || []) if (s.includes(String(pat).toLowerCase())) return 'NP';
  for (const pat of tg.mixedItemPPatterns || []) if (s.includes(String(pat).toLowerCase())) return 'P';
  return null;
}
const ACTION = { P: 'penyediaaction', S: 'swakelolaaction', NP: 'npaction' };

// ---------- Ambil data live ----------
try { await pastikanBrowser(); } catch (e) { gagal(e.message); }
const target = await pilihTabUrl(/\/sirup\/rkadctr\/indexdaerah/, BASE + '/sirup/rkadctr/indexdaerah').catch((e) => gagal(e.message));
const tab = await Tab.buka(target);
await new Promise((r) => setTimeout(r, 1500));

const cekHalaman = await diHalaman(tab, () => ({
  url: location.href,
  judul: (document.body.innerText.match(/RENCANA KERJA ANGGARAN (\d{4})/) || [])[1] || null,
  programs: [...document.querySelectorAll('#idProgram option')].map((o) => ({ id: o.value, text: o.text.trim() })).filter((x) => x.id),
}));
if (String(cekHalaman.judul) !== String(TAHUN)) {
  tab.tutup();
  gagal(`Halaman RKA bukan tahun ${TAHUN} (terbaca: ${cekHalaman.judul}). Set tahun anggaran di SIRUP dulu.`);
}

const sesi = await diHalaman(tab, async () => {
  const r = await fetch('/sirup/auth/session?_=' + Date.now());
  return await r.text();
});
let sesiJ;
try { sesiJ = JSON.parse(sesi); } catch { sesiJ = null; }
if (!sesiJ?.loggedIn) { tab.tutup(); gagal('Sesi SIRUP tidak aktif. Login dulu di browser.'); }

const postForm = async (url, data) => {
  const txt = await diHalaman(tab, async (url, data) => {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest' }, body: new URLSearchParams(data).toString() });
    return await r.text();
  }, url, data);
  return JSON.parse(txt);
};
const getTeks = async (url) => await diHalaman(tab, async (url) => {
  const r = await fetch(url, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  return await r.text();
}, url);

// ---------- Susun rencana ----------
say(`SIRUP RKA ${TAHUN} | mode: ${EKSEKUSI ? 'EKSEKUSI' : 'DRY-RUN (tidak mengubah data)'}`);
const plans = [];
let totalP = 0, totalNP = 0, totalItemP = 0, totalItemNP = 0;

for (const p of cekHalaman.programs) {
  const kodeProg = (p.text.match(/^\[([^\]]+)\]/) || [])[1] || '';
  const namaProg = p.text.replace(/^\[[^\]]+\]\s*/, '');
  const kegs = await postForm('/sirup/selfservice/daftarkegiatanbyprogram', { idProgram: p.id });
  for (const k of kegs) {
    const subs = await postForm('/sirup/selfservice/daftarobjekakunbykegiatan', { idKegiatanD: k.id });
    for (const s of subs) {
      if (SUB_FILTER && String(s.id) !== String(SUB_FILTER)) continue;
      const qs = new URLSearchParams({ idSKPD: '', idProgram: String(p.id), idKegiatan: String(k.id), tahunAnggaran: String(TAHUN), idObjekAkun: String(s.id) }).toString();
      const frag = await getTeks('/sirup/rkadctr/rkadaerahkontentable?' + qs);
      const rows = parseRows(frag);
      const statusHtml = await getTeks('/sirup/rkadctr/rkadaerahkontenstatus?' + qs.replace('idSKPD=', 'idSkpd='));
      const status = parseStatus(statusHtml);

      const actions = []; // {rid, tag, level, kode, uraian, pagu, checked, alasan}
      let nP = 0, nNP = 0, nMixed = 0;
      const lv4 = rows.filter((r) => r.level === 4);
      for (const r of lv4) {
        const pagu = Number(r.pagu.replace(/\./g, '')) || 0;
        const t = tagLevel4(r.uraian, pagu);
        if (t === 'MIXED') {
          nMixed++;
          const kids = rows.filter((c) => c.level === 5 && c.parent === r.ttId);
          if (!kids.length) { tab.tutup(); gagal(`Rekening campuran tanpa item: ${r.uraian}`); }
          for (const c of kids) {
            const tt = tagItem(c.uraian);
            if (!tt) { tab.tutup(); gagal(`Item campuran tidak dikenal: "${c.uraian}" (${c.kode})`); }
            actions.push({ rid: c.rid, tag: tt, level: 5, kode: c.kode, uraian: c.uraian, pagu: c.pagu, checked: c.radios, parentUraian: r.uraian });
            if (tt === 'NP') totalItemNP++; else totalItemP++;
          }
        } else {
          if (!r.rid) { tab.tutup(); gagal(`Radio id tidak ditemukan untuk ${r.uraian} (${r.kode})`); }
          actions.push({ rid: r.rid, tag: t, level: 4, kode: r.kode, uraian: r.uraian, pagu: r.pagu, checked: r.radios });
          if (t === 'NP') totalNP++; else totalP++;
        }
      }
      plans.push({ program: { id: p.id, kode: kodeProg, nama: namaProg }, kegiatan: { id: String(k.id), kode: k.kode_kegiatans, nama: k.nama }, sub: { id: String(s.id), kode: s.kode_objekakun, nama: s.uraian_objekakun, pagu: s.pagu, isGenerate: s.is_generate }, rows, actions, status, counts: { P: nP, NP: nNP, mixed: nMixed } });
    }
  }
}

// ---------- Tampilkan rencana ----------
for (const pl of plans) {
  say('');
  say(`SUB ${pl.sub.kode} — ${pl.sub.nama} (id ${pl.sub.id}) | pagu ${Number(pl.sub.pagu).toLocaleString('id-ID')}`);
  say(`  status sekarang: Penyedia=${pl.status.penyedia ?? '?'} NP=${pl.status.nonPengadaan ?? '?'} S=${pl.status.swakelola ?? '?'} Belum=${pl.status.belum ?? '?'}`);
  for (const a of pl.actions) {
    const prefix = a.level === 5 ? `    item (${a.parentUraian.slice(0, 38)}…)` : '  ';
    const tanda = a.level === 5 ? '  ·' : ' ';
    say(`${prefix}${tanda} [${a.tag}] ${a.kode} ${a.uraian} | pagu ${a.pagu} | rid ${a.rid}`);
  }
}
say('');
say(`RINGKASAN: ${plans.length} sub kegiatan | rekening level-4: P=${totalP}, NP=${totalNP} | item level-5 (rekening campuran): P=${totalItemP}, NP=${totalItemNP}`);
say(`Total aksi tagging: ${plans.reduce((n, p) => n + p.actions.length, 0)}`);

if (!EKSEKUSI) {
  say('DRY-RUN selesai. Tidak ada data yang diubah.');
  say('Log: ' + LOGFILE);
  simpanLog(); tab.tutup(); process.exit(0);
}

// ---------- Eksekusi ----------
if (!flag('ya')) {
  say('Mode --eksekusi butuh konfirmasi: tambahkan --ya');
  simpanLog(); tab.tutup(); process.exit(1);
}

const tidur = (ms) => new Promise((r) => setTimeout(r, ms));
const hitungPaketSub = async (pl) => {
  const nc = 17;
  const p = new URLSearchParams({
    tahun: String(TAHUN), idProgram: String(pl.program.id), idKegiatan: String(pl.kegiatan.id), idOutput: String(pl.sub.id),
    sEcho: '1', iColumns: String(nc), sColumns: Array(nc).fill('').join(','),
    iDisplayStart: '0', iDisplayLength: '500', sSearch: '', bRegex: 'false',
    iSortCol_0: '0', sSortDir_0: 'asc', iSortingCols: '1', status: '', _: String(Date.now()),
  });
  for (let i = 0; i < nc; i++) {
    p.set(`mDataProp_${i}`, String(i)); p.set(`sSearch_${i}`, ''); p.set(`bRegex_${i}`, 'false');
    p.set(`bSearchable_${i}`, 'true'); p.set(`bSortable_${i}`, 'true');
  }
  try {
    const txt = await diHalaman(tab, async (url) => {
      const r = await fetch(url, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      return await r.text();
    }, '/sirup/datatablectr/dataruppenyedia2018withfilter?' + p.toString());
    const j = JSON.parse(txt);
    return { n: Number(j.iTotalRecords || 0), ids: (j.aaData || []).map((x) => String(x[0])) };
  } catch { return { n: -1, ids: [] }; }
};
const panggil = async (url) => await diHalaman(tab, async (url) => {
  const r = await fetch(url, { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  return { status: r.status, ok: r.ok, url: r.url, body: (await r.text()).slice(0, 20000) };
}, url);

let subOk = 0, subGagal = 0, aksiOk = 0, aksiSkip = 0, aksiGagal = 0;
for (const pl of plans) {
  say('');
  say(`== EKSEKUSI SUB ${pl.sub.kode} — ${pl.sub.nama} (id ${pl.sub.id})`);
  const expP = pl.actions.filter((a) => a.tag === 'P').length;
  const expPS = pl.actions.filter((a) => a.tag === 'P' || a.tag === 'S').length;
  const paketAda = await hitungPaketSub(pl);
  if (expPS === 0 || pl.sub.isGenerate === true || (expP > 0 && paketAda.n === expP)) {
    say(`  SKIP sub kegiatan ini — sudah selesai/digenerate (is_generate=${pl.sub.isGenerate}, paket penyedia=${paketAda.n}/${expP}).`);
    subOk++;
    continue;
  }
  let gagalSub = false;
  for (const a of pl.actions) {
    const sudah = a.checked?.[a.tag]?.checked;
    if (sudah) { aksiSkip++; say(`  SKIP ${a.uraian} — sudah [${a.tag}]`); continue; }
    const lain = Object.entries(a.checked || {}).find(([k, v]) => k !== a.tag && v.checked);
    if (lain) {
      const cl = await panggil(`/sirup/rkadctr/cleardatapyswbyid?id=${a.rid}`);
      say(`  (bersihkan tag lama [${lain[0]}] ${a.uraian}: HTTP ${cl.status})`);
      await tidur(150);
    }
    const res = await panggil(`/sirup/rkadctr/${ACTION[a.tag]}?id=${a.rid}`);
    if (res.ok) { aksiOk++; say(`  OK   [${a.tag}] ${a.kode} ${a.uraian} (rid ${a.rid})`); }
    else { aksiGagal++; gagalSub = true; say(`  GAGAL [${a.tag}] ${a.kode} ${a.uraian} (rid ${a.rid}) HTTP ${res.status} ${res.body}`); }
    await tidur(150);
  }
  // verifikasi status
  const qs = new URLSearchParams({ idSkpd: '', idProgram: String(pl.program.id), idKegiatan: String(pl.kegiatan.id), tahunAnggaran: String(TAHUN), idObjekAkun: String(pl.sub.id) }).toString();
  const st = parseStatus(await getTeks('/sirup/rkadctr/rkadaerahkontenstatus?' + qs));
  say(`  STATUS: Total=${st.total} Penyedia=${st.penyedia} NP=${st.nonPengadaan} S=${st.swakelola} Gaji=${st.gaji} Belum=${st.belum}`);
  if (st.belum !== 0) {
    say(`  !! Pagu Belum Teridentifikasi = ${st.belum} (tidak 0) — sub kegiatan ini TIDAK digenerate.`);
    gagalSub = true;
  }
  if (gagalSub) { subGagal++; continue; }

  if (TANPA_GENERATE) { say('  (generate paket dilewati: --tanpa-generate)'); subOk++; continue; }

  // Generate paket
  const gen = await panggil(`/sirup/rkadctr/generatepaket?idObjekAkun=${pl.sub.id}`);
  say(`  GENERATE: HTTP ${gen.status} -> ${gen.url}`);
  // verifikasi: pesan sukses di respons + jumlah paket penyedia untuk sub kegiatan ini
  const pesanSukses = /Berhasil melakukan generate paket/i.test(gen.body || '');
  const paketSetelah = await hitungPaketSub(pl);
  say(`  VERIFIKASI: pesanSukses=${pesanSukses}, paket penyedia=${paketSetelah.n} (diharapkan ${expP})`);
  if (gen.ok && pesanSukses && (expP === 0 || paketSetelah.n === expP)) {
    subOk++; say(`  SELESAI sub ${pl.sub.kode}: draft paket dibuat (${paketSetelah.n} paket penyedia).`);
  } else {
    subGagal++; say(`  RAGU sub ${pl.sub.kode}: HTTP ${gen.status}, pesanSukses=${pesanSukses}, paket=${paketSetelah.n}/${expP}`);
  }
  await tidur(200);
}

say('');
say(`SELESAI: sub kegiatan OK=${subOk}, gagal=${subGagal} | aksi tagging OK=${aksiOk}, skip=${aksiSkip}, gagal=${aksiGagal}`);
say('Log: ' + LOGFILE);
simpanLog();
tab.tutup();
process.exit(subGagal || aksiGagal ? 1 : 0);
