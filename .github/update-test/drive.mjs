// Presses the update button through the debugging port, logging what it says. node drive.mjs <port> <done text regex> [shots dir]
import { writeFileSync, mkdirSync } from 'node:fs';
const [port, done, dir] = process.argv.slice(2), nap = ms => new Promise(r => setTimeout(r, ms)), t0 = Date.now();
if (dir) mkdirSync(dir, { recursive: true });
let ws, id = 0; const wait = new Map();
const cmd = (method, params = {}) => new Promise((r, no) => { const k = ++id; wait.set(k, r); ws.send(JSON.stringify({ id: k, method, params })); setTimeout(() => no(new Error('timeout ' + method)), 20000); });
const js = async e => (await cmd('Runtime.evaluate', { expression: e, awaitPromise: true, userGesture: true })).result?.value;
for (let i = 0; i < 90 && !ws; i++) { try { const p = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x => x.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); await new Promise((r, no) => { ws.onopen = r; ws.onerror = no; }); } else await nap(1000); } catch { ws = null; await nap(1000); } }
let closed = false; ws.onclose = () => { closed = true; }; ws.onmessage = m => { const d = JSON.parse(m.data); wait.get(d.id)?.(d.result || d); };
const shot = async n => { if (dir) { const s = await cmd('Page.captureScreenshot', { format: 'jpeg', quality: 80 }).catch(() => null); if (s?.data) writeFileSync(`${dir}/${n}.jpg`, Buffer.from(s.data, 'base64')); } };
console.log('version', await js("fetch('./version.json').then(r=>r.text())"), 'isolated', await js('crossOriginIsolated'));
if (done === '^Install') { await js("document.getElementById('play').click()"); await nap(4000); await js('FF.tap(64)'); await nap(1500); await js('FF.tap(44)'); await nap(9000); console.log('moves played', await js('FF.state().past')); }
else await js("document.getElementById('menu')?.close?.()");
let was = '', clicks = 0;
while (Date.now() - t0 < 900000 && !closed) {
  const t = await js("(u=>u.hidden?'':u.textContent)(document.getElementById('upd'))").catch(() => null);
  if (t !== was) { console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', JSON.stringify(t)); was = t; if (/Update|Restart|work/.test(t)) await shot(`${clicks}-${t.replace(/\W+/g, '-')}`); }
  if (t && new RegExp(done).test(t)) { console.log('done'); process.exit(0); }
  if (/^Restart to|^Update to/.test(t || '') && clicks < 3) { clicks++; await js("document.getElementById('upd').click()").catch(() => {}); }
  if (/work/.test(t || '')) { console.log('FAILED'); process.exit(1); }
  await nap(200);
}
console.log(closed ? 'app closed itself' : 'gave up'); process.exit(closed ? 0 : 1);
