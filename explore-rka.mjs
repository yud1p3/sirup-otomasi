#!/usr/bin/env node
// Ambil data RKA (read-only) dari halaman indexdaerah untuk analisis tagging.
// Output: rekaman/rka-data.json + rekaman/rka-raw/<subId>.html
import fs from 'fs';
import path from 'path';
import { REK } from './lib/config.mjs';
import { BASE, pastikanBrowser, pilihTabUrl, Tab } from './lib/browser.mjs';

const RAW = path.join(REK, 'rka-raw');
fs.mkdirSync(RAW, { recursive: true });

try { await pastikanBrowser(); } catch (e) { console.error(e.message); process.exit(1); }
const target = await pilihTabUrl(/sirup\.inaproc\.id\/sirup\/rkadctr\/indexdaerah/, BASE + '/sirup/rkadctr/indexdaerah').catch((e) => { console.error(e.message); process.exit(1); });
const tab = await Tab.buka(target);
const ev = async (expr) => await tab.eval(expr);

const meta = await ev(`(() => {
  const tahun = (document.body.innerText.match(/RENCANA KERJA ANGGARAN (\\d{4})/) || [])[1];
  const programs = [...document.querySelectorAll('#idProgram option')].map(o => ({ id: o.value, text: o.text.trim() })).filter(x => x.id);
  return { tahun, programs, url: location.href };
})()`);
console.log('Tahun:', meta.tahun, '| program:', meta.programs.length);

const post = async (url, data) => JSON.parse(await ev(`(async () => {
  const r = await fetch(${JSON.stringify(url)}, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Requested-With': 'XMLHttpRequest' }, body: new URLSearchParams(${JSON.stringify(data)}).toString() });
  return await r.text();
})()`));

const hasil = { tahun: Number(meta.tahun), programs: [] };
for (const p of meta.programs) {
  const kodeProg = (p.text.match(/^\[([^\]]+)\]/) || [])[1] || '';
  const namaProg = p.text.replace(/^\[[^\]]+\]\s*/, '');
  const kegs = await post('/sirup/selfservice/daftarkegiatanbyprogram', { idProgram: p.id });
  const progOut = { id: p.id, kode: kodeProg, nama: namaProg, kegiatan: [] };
  for (const k of kegs) {
    const subs = await post('/sirup/selfservice/daftarobjekakunbykegiatan', { idKegiatanD: k.id });
    const kegOut = { id: String(k.id), kode: k.kode_kegiatans, nama: k.nama, pagu: k.pagu, subKegiatan: [] };
    for (const s of subs) {
      const frag = await ev(`(async () => {
        const p = new URLSearchParams({ idSKPD: '', idProgram: ${JSON.stringify(p.id)}, idKegiatan: ${JSON.stringify(String(k.id))}, tahunAnggaran: ${JSON.stringify(String(meta.tahun))}, idObjekAkun: ${JSON.stringify(String(s.id))} });
        const r = await fetch('/sirup/rkadctr/rkadaerahkontentable?' + p.toString());
        return await r.text();
      })()`);
      fs.writeFileSync(path.join(RAW, `${s.id}.html`), frag);
      const statusFrag = await ev(`(async () => {
        const p = new URLSearchParams({ idSkpd: '', idProgram: ${JSON.stringify(p.id)}, idKegiatan: ${JSON.stringify(String(k.id))}, tahunAnggaran: ${JSON.stringify(String(meta.tahun))}, idObjekAkun: ${JSON.stringify(String(s.id))} });
        const r = await fetch('/sirup/rkadctr/rkadaerahkontenstatus?' + p.toString());
        return await r.text();
      })()`);
      fs.writeFileSync(path.join(RAW, `${s.id}-status.html`), statusFrag);
      kegOut.subKegiatan.push({
        id: String(s.id), kode: s.kode_objekakun, nama: s.uraian_objekakun, pagu: s.pagu,
        sudahGenerate: s.is_generate, fragFile: `${s.id}.html`, statusFile: `${s.id}-status.html`,
      });
    }
    progOut.kegiatan.push(kegOut);
  }
  hasil.programs.push(progOut);
}
fs.writeFileSync(path.join(REK, 'rka-data.json'), JSON.stringify(hasil, null, 2));
console.log('Tersimpan: rekaman/rka-data.json');
for (const p of hasil.programs) {
  console.log(`${p.kode} ${p.nama} (${p.id}) — ${p.kegiatan.length} kegiatan`);
  for (const k of p.kegiatan) console.log(`  ${k.kode} ${k.nama} (${k.id}) — ${k.subKegiatan.length} sub kegiatan`);
}
tab.tutup();
