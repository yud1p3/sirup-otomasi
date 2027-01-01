#!/usr/bin/env node
// delegasi.mjs — delegasikan kegiatan SIRUP ke PPK (tahun anggaran aktif).
//
// Cara kerja: menyambung ke browser (Google Chrome/Brave) yang sudah login SIRUP lewat CDP (port 9222),
// lalu memanggil endpoint SIRUP memakai sesi tab yang sama (fetch di konteks halaman).
//
// Pemakaian:
//   node delegasi.mjs --dry-run              # tampilkan rencana, TIDAK mengubah data (default)
//   node delegasi.mjs --dry-run --semua      # ikut tampilkan kegiatan yang sudah ber-PPK
//   node delegasi.mjs --dry-run --ppk 26855139
//   node delegasi.mjs --eksekusi --ya        # jalankan sungguhan
// Opsi: --tahun 2027  --ppk <idSirup|nama>  --semua  --json
import fs from 'fs';
import path from 'path';
import { REK } from './lib/config.mjs';
import { BASE, pastikanBrowser, pilihTabUrl, Tab, diHalaman } from './lib/browser.mjs';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes('--' + n);
const opt = (n, def) => { const i = argv.indexOf('--' + n); return i >= 0 && argv[i + 1] ? argv[i + 1] : def; };

const EKSEKUSI = flag('eksekusi');
const SEMUA = flag('semua');
const JSON_OUT = flag('json');
const TAHUN_OPT = opt('tahun', null);
const PPK_OPT = opt('ppk', null);

fs.mkdirSync(REK, { recursive: true });
const stamp = new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);
const LOGFILE = path.join(REK, `delegasi-${stamp}.log`);
const logLines = [];
const say = (...a) => {
  const s = a.join(' ');
  logLines.push(s);
  if (!JSON_OUT) console.log(s);
};
const simpanLog = () => { try { fs.writeFileSync(LOGFILE, logLines.join('\n') + '\n'); } catch {} };
const gagal = (msg) => { say('GAGAL: ' + msg); simpanLog(); process.exit(1); };

// ---------- Endpoint SIRUP ----------
const GQL_PPK = 'query { rupDelegasi { ... on RupDelegasiResponse { items { idSirup name } } ... on GenericError { code message reqId } } }';

async function ambilData(tab, tahunOpt) {
  return await diHalaman(tab, async (tahunOpt, gql) => {
    const buatQs = (idProgram, th) => {
      if (idProgram == null) {
        const p = new URLSearchParams({
          sEcho: '1', iColumns: '7', sColumns: ',namaProgram,kodeProgram,,,action',
          iDisplayStart: '0', iDisplayLength: '1000', sSearch: '', bRegex: 'false',
          iSortCol_0: '0', sSortDir_0: 'asc', iSortingCols: '1', _: String(Date.now()),
        });
        for (let i = 0; i < 7; i++) {
          p.set(`mDataProp_${i}`, String(i)); p.set(`sSearch_${i}`, '');
          p.set(`bRegex_${i}`, 'false'); p.set(`bSearchable_${i}`, 'true');
          p.set(`bSortable_${i}`, i === 0 ? 'false' : 'true');
        }
        return p.toString();
      }
      const p = new URLSearchParams({
        tahun: String(th), idProgram: String(idProgram),
        sEcho: '1', iColumns: '6', sColumns: ',namaProgram,,,action',
        iDisplayStart: '0', iDisplayLength: '1000', sSearch: '', bRegex: 'false',
        iSortCol_0: '0', sSortDir_0: 'asc', iSortingCols: '1', _: String(Date.now()),
      });
      for (let i = 0; i < 6; i++) {
        p.set(`mDataProp_${i}`, String(i)); p.set(`sSearch_${i}`, '');
        p.set(`bRegex_${i}`, 'false'); p.set(`bSearchable_${i}`, 'true');
        p.set(`bSortable_${i}`, i === 0 ? 'false' : 'true');
      }
      return p.toString();
    };
    const j = async (u, o) => {
      const r = await fetch(u, o);
      const ct = r.headers.get('content-type') || '';
      const t = await r.text();
      if (r.status === 401 || /SESSION_EXPIRED/.test(t)) return { sesiHabis: true, status: r.status };
      if (!r.ok) return { error: `HTTP ${r.status}`, body: t.slice(0, 300) };
      try { return { data: JSON.parse(t) }; } catch { return { error: 'bukan JSON', body: t.slice(0, 200) }; }
    };
    const ses = await j('/sirup/auth/session?_=' + Date.now());
    if (ses.sesiHabis || !ses.data?.loggedIn) return { sesiHabis: true, detail: ses };
    const tahun = tahunOpt ? Number(tahunOpt) : Number(ses.data.tahunAnggaran);

    const pr = await j('/sirup/datatablectr/datatablelistprogramdaerahwithoutsubsatker?' + buatQs(null), { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
    if (pr.sesiHabis) return { sesiHabis: true };
    if (pr.error) return { error: 'daftar program: ' + pr.error + ' ' + (pr.body || '') };
    const programs = (pr.data.aaData || []).map((r) => ({ id: String(r[0]), nama: r[1], kode: r[2], pagu: r[4], ppk: r[5] }));

    const ppkRes = await j('/sirup/programctr/delegasiPpkGraphQL', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ query: gql }),
    });
    if (ppkRes.sesiHabis) return { sesiHabis: true };
    if (ppkRes.error) return { error: 'daftar PPK: ' + ppkRes.error + ' ' + (ppkRes.body || '') };
    const ppkList = ppkRes.data?.data?.rupDelegasi?.items || [];

    const programsDetail = [];
    for (const p of programs) {
      const kr = await j('/sirup/datatablectr/datatablelistkegiatandaerah?' + buatQs(p.id, tahun), { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      if (kr.sesiHabis) return { sesiHabis: true };
      if (kr.error) return { error: `kegiatan program ${p.id}: ${kr.error} ${kr.body || ''}` };
      const keg = (kr.data.aaData || []).map((r) => ({
        id: String(r[0]), nama: r[1], kode: r[2], pagu: r[3], ppk: r[4] === 'N/A' ? null : r[4],
      }));
      programsDetail.push({ ...p, kegiatan: keg });
    }
    return { tahun, programs: programsDetail, ppkList };
  }, tahunOpt, GQL_PPK);
}

// Eksekusi 1 kegiatan: tiru form editKegiatan -> POST simpankegiatan
async function delegasiSatu(tab, idKegiatan, idPpk, idProgram, tahun) {
  return await diHalaman(tab, async (idKegiatan, idPpk, idProgram, tahun) => {
    const r = await fetch('/sirup/programctr/editKegiatan?idKegiatan=' + encodeURIComponent(idKegiatan));
    const html = await r.text();
    if (r.status === 401 || /SESSION_EXPIRED/.test(html)) return { sesiHabis: true };
    if (!r.ok) return { ok: false, pesan: 'editKegiatan HTTP ' + r.status };
    const fields = new URLSearchParams();
    fields.set('kegiatan.id_predifine', '6');
    fields.set('kegiatan.alasan', '');
    const re = /<input\b[^>]*>/gi;
    let m;
    while ((m = re.exec(html))) {
      const tag = m[0];
      if (/\bdisabled\b/i.test(tag)) continue;
      const name = (tag.match(/\bname="([^"]+)"/) || [])[1];
      const val = (tag.match(/\bvalue="([^"]*)"/) || [])[1] ?? '';
      if (!name) continue;
      if (name === 'kegiatan.id_predifine' || name === 'kegiatan.alasan' || name === 'kegiatan.id_ppk') continue;
      fields.set(name, val.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'"));
    }
    fields.set('kegiatan.id_ppk', String(idPpk));
    fields.set('kegiatan.tahun_anggaran', String(fields.get('kegiatan.tahun_anggaran') || tahun));
    const post = await fetch('/sirup/programctr/simpankegiatan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: fields.toString(),
    });
    const txt = await post.text();
    if (post.status === 401 || /SESSION_EXPIRED/.test(txt)) return { sesiHabis: true };
    if (!post.ok) return { ok: false, pesan: 'simpankegiatan HTTP ' + post.status + ' ' + txt.slice(0, 200) };
    // verifikasi: baca ulang daftar kegiatan program ini
    const vp = new URLSearchParams({
      tahun: String(tahun), idProgram: String(idProgram),
      sEcho: '1', iColumns: '6', sColumns: ',namaProgram,,,action',
      iDisplayStart: '0', iDisplayLength: '1000', sSearch: '', bRegex: 'false',
      iSortCol_0: '0', sSortDir_0: 'asc', iSortingCols: '1', _: String(Date.now()),
    });
    for (let i = 0; i < 6; i++) {
      vp.set(`mDataProp_${i}`, String(i)); vp.set(`sSearch_${i}`, '');
      vp.set(`bRegex_${i}`, 'false'); vp.set(`bSearchable_${i}`, 'true');
      vp.set(`bSortable_${i}`, i === 0 ? 'false' : 'true');
    }
    const kr = await fetch('/sirup/datatablectr/datatablelistkegiatandaerah?' + vp.toString(), { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
    const kd = await kr.json().catch(() => null);
    const row = (kd?.aaData || []).find((x) => String(x[0]) === String(idKegiatan));
    return { ok: true, ppkSekarang: row ? row[4] : null, httpStatus: post.status };
  }, idKegiatan, idPpk, idProgram, tahun);
}

// ---------- main ----------
try { await pastikanBrowser(); } catch (e) { gagal(e.message); }
const target = await pilihTabUrl(/^https:\/\/sirup\.inaproc\.id\//, BASE + '/sirup/home/rekapitulasiindex').catch((e) => gagal(e.message));
const tab = await Tab.buka(target);

const data = await ambilData(tab, TAHUN_OPT);
if (data.sesiHabis) {
  tab.tutup();
  gagal('Sesi SIRUP tidak aktif. Login dulu di jendela browser (tab SIRUP), lalu jalankan ulang.\n  (Catatan: akun.inaproc.id → Manajemen Akses → pilih SIRUP → persona PA → Masuk.)');
}
if (data.error) { tab.tutup(); gagal(data.error); }

const { tahun, programs, ppkList } = data;
if (!ppkList.length) { tab.tutup(); gagal('Daftar PPK dari rupDelegasi kosong.'); }

// Pilih PPK tujuan
let ppk;
if (PPK_OPT) {
  ppk = ppkList.find((p) => String(p.idSirup) === String(PPK_OPT))
     || ppkList.find((p) => p.name.toLowerCase().includes(String(PPK_OPT).toLowerCase()));
  if (!ppk) { tab.tutup(); gagal(`PPK "${PPK_OPT}" tidak ditemukan. Pilihan: ` + ppkList.map((p) => `${p.name} (${p.idSirup})`).join(', ')); }
} else if (ppkList.length === 1) {
  ppk = ppkList[0];
} else {
  tab.tutup();
  gagal('Ada lebih dari satu PPK; pilih dengan --ppk <idSirup|nama>. Pilihan: ' + ppkList.map((p) => `${p.name} (${p.idSirup})`).join(', '));
}

const semuaKegiatan = programs.flatMap((p) => p.kegiatan.map((k) => ({ ...k, idProgram: p.id, namaProgram: p.nama })));
const targetKeg = semuaKegiatan.filter((k) => SEMUA || !k.ppk);
const sudah = semuaKegiatan.filter((k) => k.ppk);

if (JSON_OUT) {
  console.log(JSON.stringify({
    mode: EKSEKUSI ? 'eksekusi' : 'dry-run', tahun, ppkTarget: ppk,
    jumlahProgram: programs.length, jumlahKegiatan: semuaKegiatan.length,
    akanDidelegasikan: targetKeg.map((k) => ({ id: k.id, kode: k.kode, nama: k.nama, pagu: k.pagu, idProgram: k.idProgram })),
    dilewatiSudahBerPpk: sudah.map((k) => ({ id: k.id, kode: k.kode, nama: k.nama, ppk: k.ppk })),
  }, null, 2));
  tab.tutup();
  process.exit(0);
}

say(`SIRUP — tahun anggaran ${tahun} | mode: ${EKSEKUSI ? 'EKSEKUSI' : 'DRY-RUN (tidak mengubah data)'}`);
say(`PPK tujuan: ${ppk.name} (idSirup ${ppk.idSirup})`);
say(`Program: ${programs.length} | Kegiatan total: ${semuaKegiatan.length} | Akan didelegasikan: ${targetKeg.length} | Dilewati (sudah ber-PPK): ${sudah.length}`);
say('');

for (const p of programs) {
  const tk = p.kegiatan.filter((k) => SEMUA || !k.ppk);
  const sd = p.kegiatan.filter((k) => k.ppk);
  say(`PROGRAM ${p.kode} — ${p.nama} (id ${p.id})`);
  if (!p.kegiatan.length) say('  (tidak ada kegiatan)');
  for (const k of p.kegiatan) {
    if (k.ppk && !SEMUA) {
      say(`  [LEWAT] ${k.kode} ${k.nama} — sudah PPK: ${k.ppk}`);
    } else {
      say(`  [${EKSEKUSI ? 'DELEGASI' : 'RENCANA'}] ${k.kode} ${k.nama} | pagu ${k.pagu} | id ${k.id}${k.ppk ? ` (sekarang PPK: ${k.ppk})` : ''}`);
    }
  }
  say(`  -> ${tk.length} akan didelegasikan, ${sd.length} dilewati`);
  say('');
}

if (!EKSEKUSI) {
  say('DRY-RUN selesai. Tidak ada data yang diubah.');
  say(`Log: ${LOGFILE}`);
  simpanLog();
  tab.tutup();
  process.exit(0);
}

// Eksekusi
if (!flag('ya')) {
  say('Mode --eksekusi butuh konfirmasi: jalankan ulang dengan --eksekusi --ya');
  simpanLog(); tab.tutup(); process.exit(1);
}
say(`Mulai mengeksekusi delegasi ${targetKeg.length} kegiatan ke ${ppk.name}...`);
let sukses = 0, gagalN = 0;
for (const k of targetKeg) {
  const r = await delegasiSatu(tab, k.id, ppk.idSirup, k.idProgram, tahun);
  if (r.sesiHabis) { say('Sesi habis di tengah eksekusi. Berhenti.'); simpanLog(); tab.tutup(); process.exit(1); }
  if (r.ok && String(r.ppkSekarang || '').toUpperCase() === String(ppk.name).toUpperCase()) {
    sukses++; say(`OK   ${k.kode} ${k.nama} -> PPK: ${r.ppkSekarang}`);
  } else if (r.ok) {
    gagalN++; say(`RAGU ${k.kode} ${k.nama} -> respons OK tetapi PPK terbaca: ${r.ppkSekarang}`);
  } else {
    gagalN++; say(`GAGAL ${k.kode} ${k.nama} -> ${r.pesan}`);
  }
}
say('');
say(`Selesai: ${sukses} berhasil, ${gagalN} gagal/diragukan. Log: ${LOGFILE}`);
simpanLog();
tab.tutup();
process.exit(gagalN ? 1 : 0);
