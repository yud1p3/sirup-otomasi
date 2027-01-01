// lib/browser.mjs — utilitas CDP mentah + deteksi/launch Google Chrome atau Brave
import { spawn, spawnSync } from 'child_process';
import { config } from './config.mjs';

export const PORT = Number(config.cdpPort || 9222);
export const BASE = config.baseUrl || 'https://sirup.inaproc.id';

export async function portHidup(port = PORT) {
  try { const r = await fetch(`http://127.0.0.1:${port}/json/version`); return r.ok; } catch { return false; }
}

function which(bin) { return spawnSync('which', [bin]).status === 0; }
function flatpakAda(id) { return spawnSync('flatpak', ['info', id]).status === 0; }

export function deteksiBrowser() {
  const pref = String(config.browser || 'auto').toLowerCase();
  const daftar = [];
  const chromeNative = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser'].find(which);
  if (chromeNative) daftar.push({ kind: 'chrome', mode: 'native', cmd: chromeNative, args: [], label: 'Google Chrome' });
  if (flatpakAda('com.google.Chrome')) daftar.push({ kind: 'chrome', mode: 'flatpak', cmd: 'flatpak', args: ['run', 'com.google.Chrome'], label: 'Google Chrome (Flatpak)' });
  if (flatpakAda('com.brave.Browser')) daftar.push({ kind: 'brave', mode: 'flatpak', cmd: 'flatpak', args: ['run', 'com.brave.Browser'], label: 'Brave (Flatpak)' });
  if (pref === 'chrome') daftar.sort((a, b) => (a.kind === 'chrome' ? -1 : 1) - (b.kind === 'chrome' ? -1 : 1));
  if (pref === 'brave') daftar.sort((a, b) => (a.kind === 'brave' ? -1 : 1) - (b.kind === 'brave' ? -1 : 1));
  return daftar[0] || null;
}

function browserProsesJalan() {
  for (const pat of ['[/]opt/google/chrome/chrome', '[/]app/extra/chrome/chrome', '[/]app/brave/brave', '[/]usr/bin/google-chrome', '[/]usr/bin/chromium']) {
    if (spawnSync('pgrep', ['-f', pat]).status === 0) return true;
  }
  return false;
}

export async function pastikanBrowser() {
  if (await portHidup()) return;
  const b = deteksiBrowser();
  if (!b) {
    throw new Error(`Browser (Google Chrome/Brave) tidak ditemukan. Install Google Chrome, atau buka browser manual dengan --remote-debugging-port=${PORT}.`);
  }
  if (browserProsesJalan()) {
    const contoh = b.mode === 'flatpak'
      ? `flatpak run ${b.args[1]} --remote-debugging-port=${PORT} --remote-allow-origins=*`
      : `${b.cmd} --remote-debugging-port=${PORT} --remote-allow-origins=*`;
    throw new Error(`${b.label} sedang berjalan tanpa port debug ${PORT}. Tutup semua jendela ${b.label}, lalu jalankan ulang lewat:\n  ${contoh}`);
  }
  const args = [...(b.args || []), `--remote-debugging-port=${PORT}`, '--remote-allow-origins=*', '--no-first-run', '--no-default-browser-check'];
  if (config.userDataDir) args.push(`--user-data-dir=${config.userDataDir}`);
  if (Array.isArray(config.browserArgs)) args.push(...config.browserArgs);
  const p = spawn(b.cmd, args, { stdio: 'ignore', detached: true });
  p.unref();
  let ok = false;
  for (let i = 0; i < 60 && !ok; i++) { await new Promise((r) => setTimeout(r, 500)); ok = await portHidup(); }
  if (!ok) {
    throw new Error(`${b.label} tidak membuka port debug ${PORT}. Untuk Chrome versi baru, jalankan manual dengan --user-data-dir khusus lalu login SIRUP.`);
  }
}

export async function daftarTab() {
  return await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
}

export class Tab {
  constructor(ws) { this.ws = ws; this.seq = 0; this.pending = new Map(); }
  static async buka(target) {
    const ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
    const tab = new Tab(ws);
    ws.addEventListener('message', (ev) => {
      let m; try { m = JSON.parse(ev.data); } catch { return; }
      if (m.id && tab.pending.has(m.id)) { tab.pending.get(m.id)(m); tab.pending.delete(m.id); }
    });
    return tab;
  }
  send(method, params = {}) {
    return new Promise((resolve) => {
      const id = ++this.seq;
      this.pending.set(id, resolve);
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expr) {
    const m = await this.send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (m.result?.exceptionDetails) throw new Error('JS error: ' + (m.result.exceptionDetails.exception?.description || m.result.exceptionDetails.text));
    return m.result?.result?.value;
  }
  tutup() { try { this.ws.close(); } catch {} }
}

export const diHalaman = (tab, fn, ...args) => tab.eval(`(${fn.toString()})(${args.map((a) => JSON.stringify(a)).join(',')})`);

export async function bukaTab(url, polaUrl) {
  const baru = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' })).json();
  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 500));
    const list = await daftarTab();
    const t = list.find((x) => x.id === baru.id);
    if (t && t.url && (!polaUrl || polaUrl.test(t.url))) return t;
  }
  return null;
}

export async function pilihTabUrl(polaUrl, bukaUrl) {
  let list = await daftarTab();
  let t = list.find((x) => x.type === 'page' && polaUrl.test(x.url));
  if (t) return t;
  if (bukaUrl) t = await bukaTab(bukaUrl, polaUrl);
  if (!t) throw new Error('Tab SIRUP yang dibutuhkan tidak ditemukan: ' + polaUrl);
  return t;
}

export async function pilihTabRole(roleRegex) {
  const list = await daftarTab();
  const kandidat = list.filter((t) => t.type === 'page' && /sirup\.inaproc\.id/.test(t.url));
  for (const t of kandidat) {
    let tab;
    try {
      tab = await Tab.buka(t);
      const info = await diHalaman(tab, () => {
        const txt = document.body.innerText || '';
        const role = (txt.match(/\b(PAKPA|PPK|PA|KPAD)\s*-\s*[A-Z ]+/) || [])[0] || null;
        return { url: location.href, role, title: document.title };
      });
      if (info.role && roleRegex.test(info.role)) return { tab, target: t, info };
      tab.tutup();
    } catch { try { tab?.tutup(); } catch {} }
  }
  throw new Error('Tab SIRUP dengan role yang diminta tidak ditemukan. Buka halaman SIRUP di profil browser yang sudah login dengan persona tersebut.');
}
