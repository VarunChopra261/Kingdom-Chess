// A plain 2D board for phones whose graphics chip can't run WebGL 2. It offers the same functions as scene.js,
// seen from above, and draws with the canvas.
import { game as E } from './rules.js';
import { theme as themeOf, MARKS2D, DOT, RING, ARROW, BETTER, EDGE, BADGE, arrow } from './themes.js';
import { pieceURL as iconURL } from './pieces2d.js';
import { sealURL } from './badges.js';

const { W, H, S } = E;

export function makeFlat(canvas) {
  const ctx = canvas.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)');
  const pics = {};
  for (let p = 1; p <= 8; p++) for (const q of [p, -p]) { const im = pics[q] = new Image(); im.onload = () => dirty(); im.src = iconURL(q); }
  const pieces = new Map(); // square: { p, x, z, k }, where k is how much bigger than normal it is drawn
  let turned = false, colors = themeOf(), marks = [], arrows = [], spots = [], rated = null, held = null, k = 1, cx = 0, cy = 0, queued = false;
  const place = s => { const t = turned ? -1 : 1; return [t * (s % W - (W - 1) / 2), t * ((H - 1) / 2 - ((s / W) | 0))]; };
  const screenAt = (x, z) => [cx + x * k, cy + z * k], screen = s => screenAt(...place(s));
  const piece = (s, p) => { const [x, z] = place(s); return { p, x, z, k: 1 }; };
  const dirty = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };

  function draw() {
    queued = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
    const r = canvas.width / innerWidth; ctx.setTransform(k * r, 0, 0, k * r, Math.round(cx * r), Math.round(cy * r));
    // Squares end on whole pixels, so no line shows between them.
    const px = k * r, snap = v => Math.round(v * px) / px, square = (x, z) => { const a = snap(x - .5), b = snap(z - .5); ctx.fillRect(a, b, snap(x + .5) - a, snap(z + .5) - b); };
    for (let s = 0; s < S; s++) { const [x, z] = place(s); ctx.fillStyle = (s % W + ((s / W) | 0)) & 1 ? colors.light : colors.dark; square(x, z); }
    for (const [s, kind, color] of [...marks, ...spots.map(s => [s, 'square', 'spot'])]) {
      const [x, z] = place(s); [ctx.fillStyle, ctx.globalAlpha] = MARKS2D[color];
      if (kind === 'square') { square(x, z); continue; }
      ctx.beginPath(); ctx.arc(x, z, kind === 'dot' ? DOT : RING[1], 0, 7); if (kind === 'ring') ctx.arc(x, z, RING[0], 7, 0, true); ctx.fill('evenodd');
    }
    ctx.globalAlpha = 1;
    const all = [...pieces.values()].filter(o => o !== held); if (held) all.push(held);
    for (const o of all) { const im = pics[o.p], z = o.k; if (im.complete && im.naturalWidth) ctx.drawImage(im, o.x - z / 2, o.z - z / 2, z, z); }
    [ctx.fillStyle, ctx.globalAlpha] = ARROW;
    for (const [f, t] of arrows) { ctx.beginPath(); for (const p of arrow(place(f), place(t))) ctx.lineTo(...p); ctx.fill(); }
    ctx.globalAlpha = 1;
    if (rated?.better) for (const [fat, c] of [[.035, EDGE], [0, BETTER[0]]]) { ctx.fillStyle = c; ctx.beginPath(); for (const p of arrow(...rated.better.map(place), fat)) ctx.lineTo(...p); ctx.fill(); }
    if (rated?.kind) { const [x, z] = place(rated.s), im = seal(rated.kind), q = BADGE.size; if (im.complete && im.naturalWidth) ctx.drawImage(im, x + BADGE.x - q / 2, z + BADGE.z - q / 2, q, q); }
  }
  const seals = {}, seal = k => { if (!seals[k]) { const im = seals[k] = new Image(); im.onload = () => dirty(); im.src = sealURL(k); } return seals[k]; };
  const tween = (ms, fn) => new Promise(done => {
    if (still.matches) ms = 1; const start = performance.now();
    const go = () => { const t = Math.min(1, (performance.now() - start) / ms); fn(t); dirty(); if (t < 1) requestAnimationFrame(go); else done(); }; go();
  });

  function setBoard(b) { held = null; pieces.clear(); b.forEach((p, s) => p && pieces.set(s, piece(s, p))); dirty(); }
  function setTurned(v) { if (v === turned) return; lift(null); turned = v; for (const [s, o] of pieces) Object.assign(o, piece(s, o.p)); dirty(); }
  function setTheme(id) { colors = themeOf(id); dirty(); }
  async function move({ f, t, rook, cap = -1, promote = 0 }, onLand) {
    const o = pieces.get(f); if (!o) return;
    const hit = cap >= 0 && pieces.has(cap), r = rook ? pieces.get(rook[0]) : null, A = place(f), B = place(t), RA = rook && place(rook[0]), RB = rook && place(rook[1]);
    if (hit && cap !== t) pieces.delete(cap);
    pieces.delete(f); if (r) pieces.delete(rook[0]);
    pieces.set(t, o); if (r) pieces.set(rook[1], r);
    await tween(240 + Math.hypot(A[0] - B[0], A[1] - B[1]) * 45, n => {
      const e = n < .5 ? 2 * n * n : 1 - (2 - 2 * n) ** 2 / 2, slide = (q, a, b) => { q.x = a[0] + (b[0] - a[0]) * e; q.z = a[1] + (b[1] - a[1]) * e; };
      slide(o, A, B); o.k = 1 + Math.sin(Math.PI * n) * .18; if (r) slide(r, RA, RB);
    });
    o.k = 1; if (promote) o.p = promote; onLand?.(hit); dirty();
  }
  function lift(s) {
    if (held) for (const [q, o] of pieces) if (o === held) Object.assign(o, piece(q, o.p));
    held = s == null ? null : pieces.get(s) || null; if (held) held.k = 1.12; dirty();
  }
  function pick(x, y) {
    let i = Math.floor((x - cx) / k + W / 2), j = Math.floor(H / 2 - (y - cy) / k); if (i < 0 || j < 0 || i >= W || j >= H) return -1;
    if (turned) { i = W - 1 - i; j = H - 1 - j; } return j * W + i;
  }
  function drag(x, y) { if (held) { held.x = (x - cx) / k; held.z = (y - cy) / k; dirty(); } }
  function fit(box) {
    const r = Math.min(devicePixelRatio || 1, 3), w = Math.round(innerWidth * r), h = Math.round(innerHeight * r);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    k = Math.min((box.r - box.l) / W, (box.b - box.t) / H); cx = (box.l + box.r) / 2; cy = (box.t + box.b) / 2; dirty();
  }
  function show({ picked = -1, targets = [], last, hint, check = -1, cursor = -1, pre, preTargets = [] }) {
    marks = [...(last || []).map(s => [s, 'square', 'last']), ...(pre || []).map(s => [s, 'square', 'pre']), ...preTargets.map(t => [t.s, t.take ? 'ring' : 'dot', 'predot'])];
    if (check >= 0) marks.push([check, 'square', 'check']);
    for (const s of hint || []) marks.push([s, 'square', 'hint']);
    if (picked >= 0) marks.push([picked, 'square', 'pick']);
    for (const t of targets) marks.push(t.take ? [t.s, 'ring', 'take'] : [t.s, 'dot', t.risky ? 'risky' : 'move']);
    if (cursor >= 0) marks.push([cursor, 'ring', 'cursor']);
    dirty();
  }
  function plan(a, s) { arrows = a; spots = s; dirty(); }
  // The Game Review: a badge on square s, and an arrow for the better move, [from, to]. null takes both away.
  function rate(what) { rated = what; dirty(); }
  return { only2d: true, plan, rate, setBoard, move, show, lift, drag, pick, fit, screen, screenAt, flatView: () => true, cheer() {}, dirty, setView() {}, setStyle() {}, setTheme, setTurned, iconURL };
}
