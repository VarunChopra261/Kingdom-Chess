// Turns, controls, tutorial and menus.
import * as R from './rules.js';
import { choose } from './ai.js';
import { makeScene, BOARDS } from './scene.js';
import { sound, setSound } from './sound.js';

const $ = id => document.getElementById(id), KEY = 'fourfold-chess-v1';
const SIDE = { 1: 'Coral', '-1': 'Ivory' }, LEVEL = ['Easy', 'Medium', 'Hard'];
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window */ } } };
const saved = store.get();
const opt = { foe: 0, full: false, sound: true, coach: true, ...saved.opt }; // foe: 0-2 computer level, 3 two players

const view = makeScene($('board'));
let g = R.newGame(opt.full), past = [], picked = -1, targets = [], last = null, hint = null, cursor = -1, busy = false, over = null, warned = '', lesson = -1, epoch = 0;
const human = () => lesson >= 0 || opt.foe === 3 || g.turn === 1;
const where = s => { const [x, y, w, z] = R.xywz(s); return `${BOARDS[w + 2 * z].name} ${'ABCD'[x]}${y + 1}`; };

// ---------- computer player: a worker, so the page never freezes ----------
let worker = null, job = 0; const jobs = new Map();
try {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = e => { jobs.get(e.data.id)?.ok(e.data.move); jobs.delete(e.data.id); };
  worker.onerror = () => { worker = null; for (const j of jobs.values()) j.ok(choose(j.game, j.level)); jobs.clear(); };
} catch { worker = null; }
const think = (game, level) => new Promise(ok => {
  if (!worker) return setTimeout(() => ok(choose(game, level)), 30);
  const id = ++job; jobs.set(id, { ok, game, level }); worker.postMessage({ id, game: { b: game.b, turn: game.turn, quiet: game.quiet }, level });
});

// ---------- tutorial ----------
const at = (x, y, w, z) => R.sq(x, y, w, z);
const LESSONS = [
  { say: 'On its own board, a piece moves just like in chess. Tap your rook, then take the pawn.', set: [[at(0, 0, 0, 0), R.R], [at(0, 3, 0, 0), -R.P]], done: 'That’s a move!' },
  { say: 'Here’s the new part. A piece can jump to the same square on the board next door. Jump your knight onto the pawn.', set: [[at(1, 1, 0, 0), R.N], [at(1, 1, 0, 1), -R.P]], done: 'That’s a jump!' },
  { say: 'You can jump sideways, or up and down, but not corner to corner. Take the pawn in two jumps.', set: [[at(2, 2, 0, 0), R.B], [at(2, 2, 1, 1), -R.P]], done: 'Two jumps, two new dimensions!' },
  { say: 'Kings can’t jump. Capture the king and you win! Can you find the move?', set: [[at(3, 1, 1, 0), R.Q], [at(1, 0, 0, 0), R.K], [at(3, 1, 1, 1), -R.K], [at(0, 3, 1, 1), -R.P]], done: 'You’re ready to play!' },
];
function startLesson(i) {
  epoch++; lesson = i; busy = false; over = null; past = []; clear(); last = null; hint = null;
  const b = new Int8Array(64); for (const [s, p] of LESSONS[i].set) b[s] = p;
  g = { b, turn: 1, quiet: 0 }; view.setBoard(b); $('end').hidden = true; refresh();
}

// ---------- state on screen ----------
function clear() { picked = -1; targets = []; warned = ''; view.lift(null); }
function refresh(msg, warn = false) {
  const danger = lesson < 0 && !over && R.inDanger(g, g.turn) ? R.kingAt(g.b, g.turn) : -1;
  view.show({ picked, targets, last, hint, danger, cursor });
  const mine = human(), left = R.QUIET_LIMIT - g.quiet;
  let t, s = '';
  if (lesson >= 0) { t = `Lesson ${lesson + 1} of ${LESSONS.length}`; s = LESSONS[lesson].say; }
  else if (over) { t = over.winner ? `${SIDE[over.winner]} wins` : 'It’s a draw'; }
  else {
    t = opt.foe === 3 ? `${SIDE[g.turn]}’s turn` : mine ? 'Your turn' : 'Computer is thinking…';
    if (danger >= 0 && mine && picked < 0) s = 'Your king is in danger!';
    else if (picked >= 0) s = R.NAMES[Math.abs(g.b[picked])] + ': ' + (targets.some(x => x.risky) && opt.coach ? 'orange squares are risky, you could be captured there.' : Math.abs(g.b[picked]) === R.K ? 'keep it safe! It moves one step and can’t jump.' : 'white dot to move, yellow ring to jump, red ring to capture.');
    else if (left <= 16) s = `No captures lately. In ${Math.ceil(left / 2)} turns, most pieces wins.`;
    else if (mine) s = 'Move on this board, or jump to the same square next door.';
  }
  $('turn').textContent = t; $('say').textContent = msg || s;
  $('say').classList.toggle('alert', warn || (!msg && picked < 0 && danger >= 0 && mine));
  $('turn').dataset.side = lesson >= 0 ? 1 : over ? over.winner : g.turn;
  $('nC').textContent = R.count(g.b, 1); $('nI').textContent = R.count(g.b, -1);
  $('score').hidden = lesson >= 0; $('undo').disabled = !past.length || busy || lesson >= 0; $('tip').disabled = busy || !!over || !mine || lesson >= 0;
  $('tools').hidden = lesson >= 0 || !$('end').hidden; $('lessonbar').hidden = lesson < 0;
}
const save = () => store.set({ opt, game: lesson < 0 && !over ? { b: [...g.b], turn: g.turn, quiet: g.quiet } : lesson >= 0 ? store.get().game : null });

const risky = (s, t) => lesson < 0 && opt.coach && R.attackers(R.play(g, [s, t]).b, t, -g.turn).length > 0;
function select(s) {
  clear(); hint = null; picked = s;
  targets = R.movesFrom(g.b, s).map(t => ({ s: t, jump: ((s ^ t) & 48) !== 0, take: g.b[t] !== 0, risky: risky(s, t) }));
  view.lift(s); sound('pick'); refresh(targets.length ? '' : `${R.NAMES[Math.abs(g.b[s])]}: boxed in for now. Try another piece.`);
}
function tap(s) {
  if (busy || over || !human() || s < 0) return;
  if (picked >= 0 && targets.some(t => t.s === s)) return attempt(picked, s);
  if (g.b[s] * g.turn > 0) { if (s === picked) { clear(); return refresh(); } return select(s); }
  const had = picked >= 0; clear(); refresh(had || !g.b[s] ? '' : lesson >= 0 ? 'Start with your coral piece.' : `${SIDE[g.turn]} moves now. Tap one of those pieces.`);
}
function attempt(from, to) {
  const next = R.play(g, [from, to]), key = from + '>' + to;
  // A gentle stop before giving the king away. A second tap goes ahead.
  if (lesson < 0 && !R.result(next) && R.inDanger(next, g.turn) && warned !== key) {
    const keep = targets; view.lift(from); warned = key; targets = keep; sound('danger');
    return refresh('Careful, that lets your king be captured. Tap again to do it anyway.', true);
  }
  commit([from, to]);
}
async function commit(m) {
  const my = epoch, p = g.b[m[0]], taken = g.b[m[1]], name = R.NAMES[Math.abs(p)], jump = ((m[0] ^ m[1]) & 48) !== 0;
  busy = true; past.push({ g, last }); g = R.play(g, m); last = m; picked = -1; targets = []; hint = null; warned = '';
  over = lesson < 0 ? R.result(g) : null; save();
  view.show({ last });
  if (Math.abs(p) === R.K) view.show({ last });
  const live = `${SIDE[Math.sign(p)]} ${name} ${jump ? 'jumps' : 'moves'} to ${where(m[1])}${taken ? `, capturing the ${R.NAMES[Math.abs(taken)]}` : ''}.`;
  await view.move(m[0], m[1], (hit, j) => sound(hit ? 'take' : j ? 'jump' : 'move'));
  if (my !== epoch) return;
  $('live').textContent = live; busy = false;
  if (lesson >= 0) return afterLesson(taken);
  refresh();
  if (over) return finish();
  if (R.inDanger(g, g.turn) && human()) sound('danger');
  if (!human()) computer();
}
async function computer() {
  const my = epoch; busy = true; refresh();
  const [m] = await Promise.all([think(g, opt.foe), new Promise(r => setTimeout(r, 450))]);
  if (my === epoch) commit(m);
}
function afterLesson(taken) {
  const L = LESSONS[lesson];
  if (!taken) { g = { ...g, turn: 1 }; return refresh(lesson === 2 ? 'Good jump! One more.' : 'Not quite there. Keep going, or press Reset.'); }
  if (lesson === 3 && Math.abs(taken) !== R.K) { g = { ...g, turn: 1 }; return refresh('Nice capture, but go for the king! Press Reset to try again.'); }
  busy = true; sound('win'); view.cheer(1); refresh(L.done); $('next').classList.add('go'); $('next').focus({ preventScroll: true });
}
function finish() {
  const w = over.winner, solo = opt.foe !== 3;
  $('endT').textContent = !w ? 'It’s a draw' : solo ? (w === 1 ? 'You win!' : 'The computer wins') : `${SIDE[w]} wins!`;
  $('endS').textContent = over.why === 'king' ? `The ${SIDE[-w]} king was captured.` : w ? `20 turns each without a capture, and ${SIDE[w]} has more pieces.` : '20 turns each without a capture, and both sides have the same number of pieces.';
  sound(w === 1 || !solo ? 'win' : 'lose'); if (w === 1 || !solo) view.cheer(w);
  setTimeout(() => { if (over) { $('end').hidden = false; $('tools').hidden = true; $('again').focus({ preventScroll: true }); layout(); } }, 900);
}

// ---------- menus ----------
function start() {
  epoch++; lesson = -1; busy = false; resumable = false; over = null; past = []; last = null; hint = null; cursor = -1; clear();
  g = R.newGame(opt.full); view.setBoard(g.b); $('end').hidden = $('tools').hidden = true; $('tools').hidden = false; store.set({ opt, game: null }); refresh(); layout();
}
function undo() {
  if (!past.length || busy) return;
  let e; do { e = past.pop(); } while (opt.foe !== 3 && e.g.turn !== 1 && past.length);
  epoch++; g = e.g; last = e.last; over = null; hint = null; clear(); view.setBoard(g.b); $('end').hidden = true; refresh(); save();
}
async function help() {
  if (busy || over || !human()) return;
  const my = epoch; busy = true; clear(); refresh('Looking for a good move…');
  const m = await think(g, 2); if (my !== epoch) return;
  busy = false; hint = m; refresh(`Try the ${R.NAMES[Math.abs(g.b[m[0]])].toLowerCase()}: ${((m[0] ^ m[1]) & 48) ? 'jump' : 'move'} it to the other green square.`);
}
const sync = () => {
  for (const r of document.querySelectorAll('[name=foe]')) r.checked = +r.value === opt.foe;
  for (const r of document.querySelectorAll('[name=size]')) r.checked = !!+r.value === opt.full;
  $('sfx').checked = opt.sound; $('coach').checked = opt.coach; setSound(opt.sound);
};
const menu = $('menu'), openMenu = () => { sync(); $('resume').hidden = lesson < 0 && !resumable && (!past.length || !!over); menu.showModal(); };
$('menuB').onclick = openMenu;
menu.addEventListener('close', () => { opt.sound = $('sfx').checked; opt.coach = $('coach').checked; setSound(opt.sound); store.set({ ...store.get(), opt }); });
$('play').onclick = () => { opt.foe = +document.querySelector('[name=foe]:checked').value; opt.full = !!+document.querySelector('[name=size]:checked').value; menu.close(); opt.sound = $('sfx').checked; opt.coach = $('coach').checked; start(); };
$('resume').onclick = () => menu.close();
$('learn').onclick = () => { menu.close(); startLesson(0); layout(); };
$('rulesB').onclick = () => $('rules').showModal(); $('rulesM').onclick = () => $('rules').showModal(); $('rulesX').onclick = () => $('rules').close();
$('undo').onclick = undo; $('tip').onclick = help; $('again').onclick = start; $('back').onclick = undo;
$('reset').onclick = () => { $('next').classList.remove('go'); startLesson(lesson); };
$('next').onclick = () => { $('next').classList.remove('go'); if (lesson + 1 < LESSONS.length) startLesson(lesson + 1); else { start(); openMenu(); } };
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d) d.close(); });

// ---------- touch, mouse, keyboard ----------
const cv = $('board'); let down = null;
const wants = s => picked >= 0 && targets.some(t => t.s === s);
cv.addEventListener('pointerdown', e => {
  if (e.button || down) return; const s = view.pick(e.clientX, e.clientY, wants);
  cursor = -1; down = { id: e.pointerId, x: e.clientX, y: e.clientY, s, was: picked, drag: false }; cv.setPointerCapture(e.pointerId);
  if (!busy && !over && human() && s >= 0 && g.b[s] * g.turn > 0 && s !== picked) { select(s); down.fresh = true; }
});
cv.addEventListener('pointermove', e => {
  if (!down) { if (e.pointerType === 'mouse') { const s = view.pick(e.clientX, e.clientY, wants); cv.style.cursor = !busy && !over && human() && s >= 0 && (g.b[s] * g.turn > 0 || wants(s)) ? 'pointer' : ''; } return; }
  if (e.pointerId !== down.id || busy || picked < 0 || down.s !== picked) return;
  if (!down.drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) down.drag = true;
  if (down.drag) view.drag(e.clientX, e.clientY);
});
cv.addEventListener('pointerup', e => {
  if (!down || e.pointerId !== down.id) return; const d = down; down = null;
  if (d.drag) { view.lift(picked); const h = picked; picked = h; const t = targetAt(e.clientX, e.clientY); if (t >= 0) attempt(h, t); else refresh(); }
  else if (!d.fresh) tap(d.s);
});
cv.addEventListener('pointercancel', () => { down = null; if (picked >= 0) view.lift(picked); });
// When dropping a dragged piece, take the nearest allowed square.
function targetAt(x, y) { let best = -1, near = cell() * .75; for (const t of targets) { const [a, b] = view.screen(t.s), d = Math.hypot(a - x, b - y); if (d < near) { near = d; best = t.s; } } return best; }
const cell = () => { const a = view.screen(0), b = view.screen(1); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (step) { // the four boards read as one 8 by 8 grid
    e.preventDefault(); cv.focus();
    const [x, y, w, z] = cursor < 0 ? [1, 0, 1, 0] : R.xywz(cursor), c = Math.max(0, Math.min(7, x + 4 * w + step[0])), r = Math.max(0, Math.min(7, y + 4 * z + step[1]));
    cursor = R.sq(c & 3, r & 3, c >> 2, r >> 2); const p = g.b[cursor]; refresh($('say').classList.contains('alert') ? $('say').textContent : '');
    $('live').textContent = `${where(cursor)}, ${p ? SIDE[Math.sign(p)] + ' ' + R.NAMES[Math.abs(p)] : 'empty'}${wants(cursor) ? ', you can go here' : ''}`;
  } else if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === cv) { e.preventDefault(); tap(cursor); }
  else if (e.key === 'Escape') { clear(); refresh(); } else if (e.key === 'u') undo(); else if (e.key === 'h') help();
});

// ---------- layout ----------
function layout() {
  const top = $('top').getBoundingClientRect(), bar = $('bar').getBoundingClientRect(), wide = innerWidth > innerHeight * 1.15 && innerWidth > 720;
  document.body.classList.toggle('wide', wide);
  const b = wide ? { l: 30, r: $('top').getBoundingClientRect().left - 24, t: 30, b: innerHeight - 40 } : { l: 8, r: innerWidth - 8, t: top.bottom + 10, b: $('bar').getBoundingClientRect().top - 8 };
  view.fit(b); $('sky').style.setProperty('--mid', (b.l + b.r) / 2 + 'px');
  for (const [i, s] of [[0, 0], [1, 0], [0, 1], [1, 1]].entries()) {
    const el = $('tag' + i), A = view.screen(R.sq(1, 0, ...s)), B = view.screen(R.sq(2, 0, ...s)), c = cell(), x = (A[0] + B[0]) / 2, y = A[1]; el.style.fontSize = Math.max(13, Math.min(17, c * .34)) + 'px';
    el.style.transform = `translate(${Math.round(x - el.offsetWidth / 2)}px,${Math.round(y + c * .98 - el.offsetHeight * .2)}px)`;
  }
}
addEventListener('resize', layout); new ResizeObserver(layout).observe($('top')); new ResizeObserver(layout).observe($('bar')); document.fonts?.ready.then(layout);

// ---------- boot: pick up where this player left off ----------
let resumable = false; sync();
if (saved.game?.b?.length === 64) { resumable = true; g = { b: Int8Array.from(saved.game.b), turn: saved.game.turn, quiet: saved.game.quiet }; view.setBoard(g.b); refresh('Welcome back. Your game is still here.'); layout(); if (!human()) computer(); }
else { view.setBoard(g.b); refresh(); layout(); openMenu(); }
// ---------- app updates ----------
// The desktop apps on Windows and Linux update themselves. On a Mac and on Android the app shows a button
// that opens the newest release, read from version.json, which the app build writes.
async function updates() {
  const self = new URLSearchParams(location.search).get('shell') === 'auto';
  if (self || !(window.Capacitor || location.protocol === 'app:')) return;
  try {
    const me = await (await fetch('./version.json')).json();
    const r = await fetch(`https://api.github.com/repos/${me.repo}/releases/latest`); if (!r.ok) return;
    const latest = await r.json(), v = String(latest.tag_name).replace(/^v/, '');
    const [x, y] = [v, me.version].map(s => s.split('.').map(Number)), i = x.findIndex((k, j) => k !== y[j]);
    if (i >= 0 && x[i] > y[i]) {
      const el = $('upd'); el.href = latest.html_url; el.textContent = `Get version ${v}`; el.hidden = false; layout();
    }
  } catch { /* offline, or the repo is private */ }
}
updates();
window.FF = { view, tap, state: () => ({ g, lesson, over, busy, picked, past: past.length }), set: (b, turn = 1) => { start(); g = { b: Int8Array.from(b), turn, quiet: 0 }; view.setBoard(g.b); refresh(); }, R };
