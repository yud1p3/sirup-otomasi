#!/usr/bin/env node
// lengkapi-paket.mjs — lengkapi field wajib paket Penyedia RUP (sesi PPK).
// Default: DRY-RUN. Eksekusi: --eksekusi --ya [--paket <id>] [--tahun <thn>]
//
// Aturan pengisian (jenis, metode, jadwal, lokasi, TKDN, UMKM) dibaca dari config.json
// (lihat config.example.json). Field yang diisi via POST /sirup/rup/simpanpaketpenyedia1618:
//   - Jenis Pengadaan + jumlah pagu
//   - Metode Pemilihan (termasuk Dikecualikan = 16)
//   - Jadwal Pemanfaatan / Pelaksanaan Kontrak / Pemilihan Penyedia (format YYYY-MM)
//   - TKDN, UMKM, Lokasi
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
const LOGFILE = path.join(REK, `lengkapi-${stamp}.log`);
const logLines = [];
const say = (...a) => { const s = a.join(' '); logLines.push(s); console.log(s); };
const simpanLog = () => { try { fs.writeFileSync(LOGFILE, logLines.join('\n') + '\n'); } catch {} };
const gagal = (msg) => { say('GAGAL: ' + msg); simpanLog(); process.exit(1); };
const tidur = (ms) => new Promise((r) => setTimeout(r, ms));

const NAMA_METODE = { 9: 'E-Purchasing', 8: 'Pengadaan Langsung', 15: 'Seleksi', 13: 'Tender', 14: 'Tender Cepat', 16: 'Dikecualikan' };
const NAMA_JENIS = { 1: 'Barang', 2: 'Pekerjaan Konstruksi', 3: 'Jasa Konsultansi', 4: 'Jasa Lainnya' };
const LOKASI = config.lokasi;

function tentukan(p) {
  const nama = String(p.nama || '');
  const s = nama.toLowerCase();
  const khusus = (config.paket.jadwalKhusus || {})[p.id];
  let jenis, metode, sumber;
  if (khusus && khusus.jenis && khusus.metode) {
    jenis = Number(khusus.jenis);
    metode = Number(khusus.metode);
    sumber = 'khusus';
  } else {
    const aturan = (config.paket.aturan || []).find((r) => new RegExp(r.cocok, 'i').test(s));
    if (!aturan) throw new Error(`Tidak ada aturan yang cocok untuk paket ${p.id} "${nama}". Tambahkan aturan di config.json bagian paket.aturan.`);
    jenis = Number(aturan.jenis);
    metode = Number(aturan.metode);
    sumber = aturan.nama || 'aturan';
  }
  const jd = config.paket.jadwalDefault || {};
  const pilih = (k) => (khusus && khusus[k]) || jd[k];
  return {
    jenis, metode,
    jumlah_pagu: Number(p.pagu),
    pemilihan: pilih('pemilihan'),
    kontrak: pilih('kontrak'),
    pemanfaatan: pilih('pemanfaatan'),
    sumber,
    catatan: (khusus && khusus.catatan) || '',
  };
}

let tab;
try {
  await pastikanBrowser();
  const hasilTab = await pilihTabRole(/^PPK\b/);
  tab = hasilTab.tab;
  say(`SIRUP ${TAHUN} | mode: ${EKSEKUSI ? 'EKSEKUSI' : 'DRY-RUN (tidak mengubah data)'} | tab: ${hasilTab.info.url} | role: ${hasilTab.info.role}`);
} catch (e) { gagal(e.message); }

const listPaket = await diHalaman(tab, async (tahun) => {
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
  const r = await fetch('/sirup/datatablectr/dataruppenyedia2018?' + p.toString(), { headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  const j = await r.json();
  return (j.aaData || []).map((x) => ({ id: String(x[0]), nama: String(x[2]), pagu: String(x[3]), status: String(x[9]) }));
}, TAHUN);

if (!listPaket.length) gagal(`Daftar paket penyedia ${TAHUN} kosong.`);
say(`Paket penyedia ${TAHUN}: ${listPaket.length} paket`);

const rencana = [];
for (const p of listPaket) {
  if (PAKET_FILTER && p.id !== String(PAKET_FILTER)) continue;
  let aturan;
  try { aturan = tentukan(p); } catch (e) { gagal(e.message); }
  rencana.push({ ...p, ...aturan });
}

say('');
for (const r of rencana) {
  const jd = `pemilihan ${r.pemilihan[0]}..${r.pemilihan[1]} | kontrak ${r.kontrak[0]}..${r.kontrak[1]} | pemanfaatan ${r.pemanfaatan[0]}..${r.pemanfaatan[1]}`;
  say(`[${r.status}] ${r.id} | ${r.pagu} | ${NAMA_JENIS[r.jenis]} | ${NAMA_METODE[r.metode]} | ${jd} | ${r.nama}${r.catatan ? '  <-- ' + r.catatan : ''}`);
}
say('');
const hitung = {};
for (const r of rencana) { const k = `${NAMA_JENIS[r.jenis]} / ${NAMA_METODE[r.metode]}`; hitung[k] = (hitung[k] || 0) + 1; }
say('RINGKASAN JENIS/METODE:');
for (const [k, v] of Object.entries(hitung).sort()) say(`  ${k}: ${v}`);

if (!EKSEKUSI) {
  say('DRY-RUN selesai. Tidak ada data yang diubah.');
  say('Log: ' + LOGFILE);
  simpanLog(); tab.tutup(); process.exit(0);
}
if (!flag('ya')) {
  say('Mode --eksekusi butuh konfirmasi: tambahkan --ya');
  simpanLog(); tab.tutup(); process.exit(1);
}

const isiPaket = async (r) => await diHalaman(tab, async (paket, aturan, lokasi, tkdn, umkm) => {
  const ambil = async (url, opts) => {
    const res = await fetch(url, opts);
    return { status: res.status, url: res.url, text: await res.text() };
  };
  const edit = await ambil('/sirup/rup/editpaketpenyedia?idPaket=' + encodeURIComponent(paket.id));
  if (edit.status !== 200) return { ok: false, tahap: 'fetch-edit', status: edit.status, body: edit.text.slice(0, 300) };
  const doc = new DOMParser().parseFromString(edit.text, 'text/html');
  const form = doc.querySelector('form[action*="simpanpaketpenyedia"]');
  if (!form) return { ok: false, tahap: 'form-tidak-ada' };

  const setVal = (name, val) => { const el = form.querySelector(`[name="${name}"]`); if (!el) throw new Error('field tidak ada: ' + name); el.value = val; };
  setVal('paketLokasi[0].id_provinsi', lokasi.id_provinsi);
  setVal('paketLokasi[0].id_kabupaten', lokasi.id_kabupaten);
  setVal('paketLokasi[0].detil_lokasi', lokasi.detil_lokasi);
  setVal('paketJenis[0].jenisid', String(aturan.jenis));
  setVal('paketJenis[0].jumlah_pagu', String(aturan.jumlah_pagu));
  if (aturan.metode !== 16) setVal('paket.metode_pengadaan', String(aturan.metode));
  const setRadio = (name, val) => {
    for (const el of form.querySelectorAll(`input[type=radio][name="${name}"]`)) el.checked = (el.value === String(val));
  };
  setRadio('isTKDN', tkdn ? 'true' : 'false');
  setRadio('isUMKM', umkm ? 'true' : 'false');
  setRadio('paket.dikecualikan', aturan.metode === 16 ? 'true' : 'false');
  setVal('tanggalAwalKebutuhan', aturan.pemanfaatan[0]);
  setVal('tanggalKebutuhan', aturan.pemanfaatan[1]);
  setVal('tanggalAwalPekerjaan', aturan.kontrak[0]);
  setVal('tanggalAkhirPekerjaan', aturan.kontrak[1]);
  setVal('tanggalAwalPengadaan', aturan.pemilihan[0]);
  setVal('tanggalAkhirPengadaan', aturan.pemilihan[1]);
  const md = form.querySelector('[name="metode_dikecualikan"]');
  if (md) md.value = aturan.metode === 16 ? '16' : '';

  const params = new URLSearchParams();
  for (const el of form.querySelectorAll('input,select,textarea')) {
    if (!el.name || el.disabled) continue;
    if (el.tagName === 'INPUT') {
      const t = (el.type || 'text').toLowerCase();
      if (['checkbox', 'radio'].includes(t)) { if (el.checked) params.append(el.name, el.value); }
      else if (t !== 'file' && t !== 'submit' && t !== 'button') params.append(el.name, el.value);
    } else if (el.tagName === 'SELECT') {
      if (el.multiple) { for (const o of el.selectedOptions) params.append(el.name, o.value); }
      else params.append(el.name, el.value);
    } else params.append(el.name, el.value);
  }
  // Override lokasi (select kabupaten dimuat via AJAX saat provinsi berubah)
  params.set('paketLokasi[0].id_provinsi', lokasi.id_provinsi);
  params.set('paketLokasi[0].id_kabupaten', lokasi.id_kabupaten);
  params.set('paketLokasi[0].detil_lokasi', lokasi.detil_lokasi);
  if (aturan.metode === 16) {
    params.set('paket.metode_pengadaan', '16');
    params.set('metode_dikecualikan', '16');
  } else {
    params.set('paket.metode_pengadaan', String(aturan.metode));
    params.set('metode_dikecualikan', '');
  }

  const post = await ambil('/sirup/rup/simpanpaketpenyedia1618', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest' },
    body: params.toString(),
  });
  const teks = post.text.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const pesan = (teks.match(/Mohon[^.]{0,200}/) || [])[0] || '';
  const cek = await ambil('/sirup/rup/editpaketpenyedia?idPaket=' + encodeURIComponent(paket.id));
  const doc2 = new DOMParser().parseFromString(cek.text, 'text/html');
  const g = (n) => {
    const el = doc2.querySelector(`[name="${n}"]`);
    if (!el) return null;
    if (el.tagName === 'SELECT') return el.value;
    if (el.type === 'radio') return [...doc2.querySelectorAll(`input[type=radio][name="${n}"]`)].find((x) => x.checked)?.value ?? null;
    return el.value;
  };
  const terbaca = {
    jenis: g('paketJenis[0].jenisid'), jumlah: g('paketJenis[0].jumlah_pagu'),
    metode: g('paket.metode_pengadaan'), metode_dikec: g('metode_dikecualikan'),
    tkdn: g('isTKDN'), umkm: g('isUMKM'),
    pemanfaatan: [g('tanggalAwalKebutuhan'), g('tanggalKebutuhan')],
    kontrak: [g('tanggalAwalPekerjaan'), g('tanggalAkhirPekerjaan')],
    pemilihan: [g('tanggalAwalPengadaan'), g('tanggalAkhirPengadaan')],
    prov: g('paketLokasi[0].id_provinsi'), kab: g('paketLokasi[0].id_kabupaten'), detil: g('paketLokasi[0].detil_lokasi'),
  };
  let detailMetode = null;
  if (aturan.metode === 16) {
    const det = await ambil('/sirup/penyedia/' + encodeURIComponent(paket.id));
    const dtxt = det.text.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
    detailMetode = (dtxt.match(/Metode Pemilihan\s+(.+?)\s+Pemanfaatan/) || [])[1] || null;
  }
  return { ok: post.status >= 200 && post.status < 400, postStatus: post.status, teks: (pesan || teks.slice(0, 300)), terbaca, detailMetode };
}, r, r, LOKASI, config.paket.tkdn !== false, config.paket.umkm !== false);

let okN = 0, gagalN = 0;
for (const r of rencana) {
  say('');
  say(`== ${r.id} ${r.nama}`);
  try {
    const h = await isiPaket(r);
    if (!h.ok) { gagalN++; say(`  GAGAL ${h.tahap || 'post'} HTTP ${h.status || h.postStatus} ${h.body || h.teks || ''}`); continue; }
    const t = h.terbaca || {};
    const cocokJenis = String(t.jenis) === String(r.jenis) && String(t.jumlah) === String(r.jumlah_pagu);
    const cocokMetode = r.metode === 16 ? (h.detailMetode === 'Dikecualikan') : String(t.metode) === String(r.metode);
    const cocokJadwal = JSON.stringify(t.pemanfaatan) === JSON.stringify(r.pemanfaatan) && JSON.stringify(t.kontrak) === JSON.stringify(r.kontrak) && JSON.stringify(t.pemilihan) === JSON.stringify(r.pemilihan);
    const cocokLokasi = t.prov === LOKASI.id_provinsi && t.kab === LOKASI.id_kabupaten && t.detil === LOKASI.detil_lokasi;
    const cocok = cocokJenis && cocokMetode && cocokJadwal && cocokLokasi;
    if (cocok) {
      okN++;
      say(`  OK (HTTP ${h.postStatus}) jenis=${t.jenis} metode=${r.metode === 16 ? 'Dikecualikan' : t.metode} jadwal=${t.pemilihan[0]}..${t.pemilihan[1]}/${t.kontrak[0]}..${t.kontrak[1]}/${t.pemanfaatan[0]}..${t.pemanfaatan[1]}`);
    } else {
      gagalN++;
      say(`  RAGU HTTP ${h.postStatus} | jenis ${t.jenis}/${r.jenis} jumlah ${t.jumlah}/${r.jumlah_pagu} metode ${t.metode}/${r.metode} | jadwal ${JSON.stringify({ p: t.pemanfaatan, k: t.kontrak, m: t.pemilihan })} | lokasi ${t.prov}/${t.kab}/${t.detil} | teks: ${h.teks}`);
    }
  } catch (e) { gagalN++; say('  ERROR: ' + e.message); }
  await tidur(200);
}

say('');
say(`SELESAI: OK=${okN}, gagal/ragu=${gagalN}`);
say('Log: ' + LOGFILE);
simpanLog();
tab.tutup();
process.exit(gagalN ? 1 : 0);
