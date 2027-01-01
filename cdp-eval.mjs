#!/usr/bin/env node
// Evaluasi JS di tab SIRUP yang sedang terbuka via CDP mentah.
// Pakai: node cdp-eval.mjs "expression"   (boleh async, hasil di-JSON-kan)
import { config } from './lib/config.mjs';
const PORT = Number(config.cdpPort || 9222);
const expr = process.argv[2];
if (!expr) { console.error('pakai: node cdp-eval.mjs "<js>"'); process.exit(1); }
const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
const sub = process.argv[3] || '';
const t = list.find((x) => x.type === 'page' && /sirup\.inaproc\.id/.test(x.url) && (x.url.includes(sub) || x.id.startsWith(sub)));
if (!t) { console.error('tab SIRUP tidak ditemukan'); process.exit(1); }
const ws = new WebSocket(t.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
const hasil = await new Promise((resolve) => {
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id === 1) resolve(m.result);
  });
  ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: expr, awaitPromise: true, returnByValue: true } }));
});
ws.close();
if (hasil?.result?.value !== undefined) console.log(typeof hasil.result.value === 'string' ? hasil.result.value : JSON.stringify(hasil.result.value, null, 2));
else console.log(JSON.stringify(hasil, null, 2));
