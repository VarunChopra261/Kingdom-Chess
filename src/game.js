// Turns, controls, tutorial and menus.
import { game as E, NAMES, HOW, P, N, B, R, Q, K, U, D, from, to, flag, promo, CASTLE } from './rules.js';
import { choose } from './ai.js';
import { makeScene } from './scene.js';
import { sound, setSound } from './sound.js';
import { THEMES, theme } from './themes.js';

const $ = id => document.getElementById(id), KEY = 'kingdom-chess-v1', { W, H, S } = E;
const SIDE = { 1: 'White', '-1': 'Black' };
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window */ } } };
const saved = store.get();
const opt = { foe: 0, shuffle: false, sound: true, coach: true, view: '3d', theme: 'meadow', ...saved.opt }; // foe: 0-2 computer level, 3 a friend on this device

const view = makeScene($('board'));
// Board look: 3D or 2D, and the colour theme. Both apply at once and are remembered.
function look() { view.setTheme(opt.theme); view.setView(opt.view); $('sky').style.background = theme(opt.theme).sky; document.body.dataset.view = opt.view; layout(); }
let g = E.newGame(), past = [], picked = -1, targets = [], last = null, hint = null, cursor = -1, busy = false, over = null, lesson = -1, epoch = 0;
const human = () => lesson >= 0 || opt.foe === 3 || g.turn === 1;
const pieceName = p => NAMES[Math.abs(p)];
const plain = x => ({ b: Array.from(x.b), turn: x.turn, castle: x.castle, ep: x.ep, kx: x.kx, half: x.half, keys: x.keys });

// ---------- computer player: a worker, so the page never freezes ----------
let worker = null, job = 0; const jobs = new Map();
try {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = e => { jobs.get(e.data.id)?.ok(e.data.move); jobs.delete(e.data.id); };
  worker.onerror = () => { worker = null; for (const j of jobs.values()) j.ok(choose(j.game, j.level)); jobs.clear(); };
} catch { worker = null; }
const think = (game, level) => new Promise(ok => {
  if (!worker) return setTimeout(() => ok(choose(game, level)), 30);
  const id = ++job; jobs.set(id, { ok, game, level }); worker.postMessage({ id, game: plain(game), level });
});

// ---------- tutorial ----------
const LESSONS = [
  { fen: '9k/10/p9/10/10/10/10/R8K w - - 0 1', say: 'Pieces move just as in normal chess. Tap your rook, then tap the pawn to capture it.', done: 'That’s a capture!' },
  { fen: '9k/10/10/10/10/3p6/10/2U6K w - - 0 1', say: 'Meet the Unicorn. It slides like a bishop, or jumps like a knight. Jump it onto the pawn.', done: 'The Unicorn jumped like a knight!' },
  { fen: '9k/10/10/10/10/6p3/10/7D1K w - - 0 1', say: 'Meet the Dragon. It slides like a rook, or jumps like a knight. Catch the pawn.', done: 'The Dragon jumped like a knight!' },
  { fen: 'k9/pp8/10/10/10/10/10/4D4K w - - 0 1', say: 'To win, checkmate: attack the king so it can’t escape. Find the move!', done: 'Checkmate! You’re ready to play.' },
];
function startLesson(i) {
  epoch++; lesson = i; busy = false; over = null; past = []; last = null; hint = null; clear();
  g = E.fromFEN(LESSONS[i].fen); view.setBoard(g.b); $('end').hidden = true; refresh(); layout();
}

// ---------- state on screen ----------
function clear() { picked = -1; targets = []; view.lift(null); }
function refresh(msg, warn = false) {
  const check = !over && E.inCheck(g.b, g.turn) ? E.kingAt(g.b, g.turn) : -1, mine = human();
  view.show({ picked, targets, last, hint, check, cursor });
  let t, s = '';
  if (lesson >= 0) { t = `Lesson ${lesson + 1} of ${LESSONS.length}`; s = LESSONS[lesson].say; }
  else if (over) t = over.winner ? `${SIDE[over.winner]} wins` : 'It’s a draw';
  else {
    t = opt.foe === 3 ? `${SIDE[g.turn]} to move` : mine ? 'Your move' : 'Computer is thinking…';
    if (picked >= 0) {
      const p = g.b[picked];
      s = `${pieceName(p)}: ${HOW[Math.abs(p)]}.`;
      if (!targets.length) s = `${pieceName(p)}: it can’t move right now.`;
      else if (opt.coach && targets.some(x => x.risky)) s += ' Orange dots could be captured.';
    } else if (check >= 0 && mine) s = 'Check! Move your king, block the attack, or capture the attacker.';
    else if (g.half >= 80) s = `No capture or pawn move for a while. ${Math.ceil((100 - g.half) / 2)} more moves each like that is a draw.`;
    else if (mine) s = 'Tap a piece to see where it can go.';
  }
  $('turn').textContent = t; $('say').textContent = msg || s;
  $('say').classList.toggle('alert', warn || (!msg && picked < 0 && check >= 0 && mine));
  $('turn').dataset.side = lesson >= 0 ? 1 : over ? over.winner : g.turn;
  $('nW').textContent = g.b.filter(p => p > 0).length; $('nB').textContent = g.b.filter(p => p < 0).length;
  $('score').hidden = lesson >= 0; $('undo').disabled = !past.length || busy || lesson >= 0; $('tip').disabled = busy || !!over || !mine || lesson >= 0;
  $('tools').hidden = lesson >= 0 || !$('end').hidden; $('lessonbar').hidden = lesson < 0;
}
const save = () => store.set({ opt, game: lesson < 0 && !over ? plain(g) : null });

function select(s) {
  clear(); hint = null; picked = s;
  const seen = new Set(), side = g.turn;
  targets = E.legal(g, side).filter(m => from(m) === s && !seen.has(to(m)) && seen.add(to(m))).map(m => {
    const t = to(m), n = E.make(g, m, side);
    return { s: t, take: !!n.taken, risky: lesson < 0 && Math.abs(g.b[s]) !== K && E.attacked(n.b, t, -side) };
  });
  view.lift(s); sound('pick'); refresh();
}
function tap(s) {
  if (busy || over || !human() || s < 0) return;
  if (picked >= 0 && targets.some(t => t.s === s)) return attempt(picked, s);
  if (g.b[s] * g.turn > 0) { if (s === picked) { clear(); return refresh(); } return select(s); }
  const had = picked >= 0; clear();
  refresh(had || !g.b[s] ? '' : `${SIDE[g.turn]} moves now. Tap one of ${opt.foe === 3 || lesson >= 0 ? 'those' : 'your'} pieces.`);
}

// A pawn reaching the far side asks which piece it becomes.
const promoDialog = $('promo');
function askPromotion(side) {
  for (const b of promoDialog.querySelectorAll('button[value]')) b.querySelector('img').src = view.iconURL(+b.value * side);
  return new Promise(done => {
    const close = () => { promoDialog.removeEventListener('close', close); done(+promoDialog.returnValue || 0); };
    promoDialog.returnValue = ''; promoDialog.addEventListener('close', close); promoDialog.showModal();
  });
}
async function attempt(f, t) {
  const options = E.legal(g, g.turn).filter(m => from(m) === f && to(m) === t);
  let m = options[0];
  if (options.length > 1) {
    busy = true; const p = await askPromotion(g.turn); busy = false;
    m = options.find(x => promo(x) === p);
    if (!m) { view.lift(f); return refresh('The pawn stays put. Tap a square to try again.'); }
  }
  commit(m);
}
async function commit(m) {
  const my = epoch, side = g.turn, p = g.b[from(m)], cap = E.takenAt(m, side), taken = g.b[cap], castle = flag(m) === CASTLE;
  busy = true; past.push({ g, last }); g = E.play(g, m); last = [from(m), to(m)]; picked = -1; targets = []; hint = null;
  over = lesson < 0 ? E.result(g) : null; save();
  view.lift(null); view.show({ last });
  const check = E.inCheck(g.b, g.turn);
  const live = castle ? `${SIDE[side]} castles.` : `${SIDE[side]} ${pieceName(p)} to ${E.name(to(m))}${taken ? `, capturing the ${pieceName(taken)}` : ''}${promo(m) ? `, becoming a ${NAMES[promo(m)]}` : ''}.`;
  await view.move({ f: from(m), t: to(m), rook: castle ? E.rookMove(m) : null, cap: taken ? cap : -1, promote: promo(m) ? promo(m) * side : 0 }, hit => sound(hit ? 'take' : 'move'));
  if (my !== epoch) return;
  $('live').textContent = live + (check ? ' Check!' : ''); busy = false;
  if (lesson >= 0) return afterLesson(taken);
  refresh();
  if (over) return finish();
  if (check) sound('danger');
  if (!human()) computer();
}
async function computer() {
  const my = epoch; busy = true; refresh();
  const [m] = await Promise.all([think(g, opt.foe), new Promise(r => setTimeout(r, 450))]);
  if (my === epoch && m != null) commit(m);
}
function afterLesson(taken) {
  const mate = E.result(g)?.why === 'mate', good = lesson === 3 ? mate : !!taken;
  if (!good) {
    g = { ...g, turn: 1, ep: -1 }; // Black doesn't move in lessons
    return refresh(lesson === 3 ? 'Not checkmate yet. Press Reset and look for a move that attacks the king along the top row.' : 'Not quite. Keep going, or press Reset.');
  }
  busy = true; sound('win'); view.cheer(1); refresh(LESSONS[lesson].done); $('next').classList.add('go'); $('next').focus({ preventScroll: true });
}
const WHY = {
  mate: w => `The ${SIDE[-w]} king is in check and can’t escape.`,
  stalemate: () => 'The player to move isn’t in check but has no legal move. That’s stalemate.',
  repetition: () => 'The same position came up three times.',
  fifty: () => '50 moves each went by with no capture and no pawn move.',
  material: () => 'Neither side has enough pieces left to checkmate.',
};
function finish() {
  const w = over.winner, solo = opt.foe !== 3;
  $('endT').textContent = !w ? 'It’s a draw' : solo ? (w === 1 ? 'Checkmate! You win' : 'Checkmate. The computer wins') : `Checkmate! ${SIDE[w]} wins`;
  $('endS').textContent = WHY[over.why](w);
  sound(w === 1 || !solo ? 'win' : 'lose'); if (w === 1 || !solo) view.cheer(w || 0);
  setTimeout(() => { if (over) { $('end').hidden = false; $('tools').hidden = true; $('again').focus({ preventScroll: true }); layout(); } }, 900);
}

// ---------- menus ----------
function start() {
  epoch++; lesson = -1; busy = false; resumable = false; over = null; past = []; last = null; hint = null; cursor = -1; clear();
  g = E.newGame({ shuffle: opt.shuffle }); view.setBoard(g.b); $('end').hidden = true; $('tools').hidden = false; store.set({ opt, game: null }); refresh(); layout();
}
function undo() {
  if (!past.length || busy) return;
  let e; do { e = past.pop(); } while (opt.foe !== 3 && e.g.turn !== 1 && past.length);
  epoch++; g = e.g; last = e.last; over = null; hint = null; clear(); view.setBoard(g.b); $('end').hidden = true; refresh(); save();
}
async function help() {
  if (busy || over || !human()) return;
  const my = epoch; busy = true; clear(); refresh('Looking for a good move…');
  const m = await think(g, 2); if (my !== epoch || m == null) return;
  busy = false; hint = [from(m), to(m)]; refresh(`Try your ${pieceName(g.b[from(m)]).toLowerCase()}: move it to the other blue square.`);
}
const sync = () => {
  for (const r of document.querySelectorAll('[name=foe]')) r.checked = +r.value === opt.foe;
  for (const r of document.querySelectorAll('[name=setup]')) r.checked = !!+r.value === opt.shuffle;
  for (const r of document.querySelectorAll('[name=view]')) r.checked = r.value === opt.view;
  for (const r of document.querySelectorAll('[name=theme]')) r.checked = r.value === opt.theme;
  $('sfx').checked = opt.sound; $('coach').checked = opt.coach; setSound(opt.sound);
};
let resumable = false;
const menu = $('menu'), openMenu = () => { sync(); $('resume').hidden = lesson < 0 && !!over; menu.showModal(); };
$('menuB').onclick = openMenu;
$('themes').innerHTML = THEMES.map(t => `<label title="${t.name}"><input type="radio" name="theme" value="${t.id}"><span><i style="background:linear-gradient(135deg,${t.light} 50%,${t.dark} 50%)"></i>${t.name}</span></label>`).join('');
menu.addEventListener('change', e => { if (e.target.name === 'view' || e.target.name === 'theme') { opt[e.target.name] = e.target.value; look(); store.set({ ...store.get(), opt }); } });
menu.addEventListener('close', () => { opt.sound = $('sfx').checked; opt.coach = $('coach').checked; setSound(opt.sound); store.set({ ...store.get(), opt }); if (lesson < 0) refresh(); });
$('play').onclick = () => { opt.foe = +document.querySelector('[name=foe]:checked').value; opt.shuffle = !!+document.querySelector('[name=setup]:checked').value; opt.sound = $('sfx').checked; opt.coach = $('coach').checked; menu.close(); start(); };
$('resume').onclick = () => menu.close();
$('learn').onclick = () => { menu.close(); startLesson(0); };
$('rulesB').onclick = showRules; $('rulesM').onclick = showRules; $('rulesX').onclick = () => $('rules').close();
$('undo').onclick = undo; $('tip').onclick = help; $('again').onclick = () => { start(); }; $('back').onclick = undo;
$('reset').onclick = () => { $('next').classList.remove('go'); startLesson(lesson); };
$('next').onclick = () => { $('next').classList.remove('go'); if (lesson + 1 < LESSONS.length) startLesson(lesson + 1); else { start(); openMenu(); } };
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { if (e.target === d && d !== promoDialog) d.close(); });
for (const b of promoDialog.querySelectorAll('button[value]')) b.onclick = () => promoDialog.close(b.value);

// The piece guide in the rules: each piece's picture, then a small board showing where it can go.
const LOOK = ['', 'The smallest piece.', 'A plain horse head.', 'A tall pointed hat with a slit.', 'A castle tower.', 'A crown ringed with pearls.', 'The biggest piece, with a cross on its crown.',
  'A horse with a gold horn and a pink mane.', 'A tower with green wings and horns.'];
function guide() {
  const C = 7, c = 3, Z = 16;
  const card = (p, dots, rings, xs) => {
    const cells = Array.from({ length: C * C }, (_, i) => `<rect x="${(i % C) * Z}" y="${((i / C) | 0) * Z}" width="${Z}" height="${Z}" fill="${(i % C + ((i / C) | 0)) % 2 ? theme(opt.theme).dark : theme(opt.theme).light}"/>`).join('');
    const at = ([x, y], s) => s.replace(/X/g, x * Z + Z / 2).replace(/Y/g, y * Z + Z / 2);
    return `<figure><img src="${view.iconURL(p)}" alt=""><svg viewBox="0 0 ${C * Z} ${C * Z}" role="img" aria-label="Where the ${NAMES[p]} can go">${cells}`
      + dots.map(d => at(d, '<circle cx="X" cy="Y" r="4" fill="#1d1747"/>')).join('')
      + rings.map(d => at(d, '<circle cx="X" cy="Y" r="4.5" fill="none" stroke="#0b6fa3" stroke-width="2.5"/>')).join('')
      + xs.map(d => at(d, '<path d="M X Y m-4 -4l8 8m0 -8l-8 8" stroke="#d11a3c" stroke-width="2.5"/>')).join('')
      + `<image href="${view.iconURL(p)}" x="${c * Z - 4}" y="${c * Z - 6}" width="${Z + 8}" height="${Z + 8}"/></svg><figcaption><b>${NAMES[p]}</b> ${LOOK[p]} It ${HOW[p]}.</figcaption></figure>`;
  };
  const ray = dirs => dirs.flatMap(([a, b]) => Array.from({ length: c }, (_, i) => [c + a * (i + 1), c - b * (i + 1)]));
  const OR = [[1, 0], [-1, 0], [0, 1], [0, -1]], DI = [[1, 1], [1, -1], [-1, 1], [-1, -1]], KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]].map(([a, b]) => [c + a, c - b]);
  $('guide').innerHTML = [
    card(U, ray(DI), KN, []), card(D, ray(OR), KN, []),
    card(K, [...OR, ...DI].map(([a, b]) => [c + a, c - b]), [], []), card(Q, ray([...OR, ...DI]), [], []), card(R, ray(OR), [], []), card(B, ray(DI), [], []),
    card(N, [], KN, []), card(P, [[c, c - 1], [c, c - 2]], [], [[c - 1, c - 1], [c + 1, c - 1]]),
  ].join('');
}
function showRules() { guide(); $('rules').showModal(); }

// ---------- touch, mouse, keyboard ----------
const cv = $('board'); let down = null;
const wants = s => picked >= 0 && targets.some(t => t.s === s);
cv.addEventListener('pointerdown', e => {
  if (e.button || down) return; const s = view.pick(e.clientX, e.clientY, wants);
  cursor = -1; down = { id: e.pointerId, x: e.clientX, y: e.clientY, s, drag: false }; cv.setPointerCapture(e.pointerId);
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
  if (d.drag) { const h = picked; view.lift(h); const t = targetAt(e.clientX, e.clientY); if (t >= 0) attempt(h, t); else refresh(); }
  else if (!d.fresh) tap(d.s);
});
cv.addEventListener('pointercancel', () => { down = null; if (picked >= 0) view.lift(picked); });
const cell = () => { const a = view.screen(0), b = view.screen(1); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
// When dropping a dragged piece, take the nearest allowed square.
function targetAt(x, y) { let best = -1, near = cell() * .75; for (const t of targets) { const [a, b] = view.screen(t.s), d = Math.hypot(a - x, b - y); if (d < near) { near = d; best = t.s; } } return best; }
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (step) {
    e.preventDefault(); cv.focus();
    const x = cursor < 0 ? 4 : E.X(cursor) + step[0], y = cursor < 0 ? 1 : E.Y(cursor) + step[1];
    cursor = E.at(Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y))); const p = g.b[cursor];
    refresh($('say').classList.contains('alert') ? $('say').textContent : '');
    $('live').textContent = `${E.name(cursor)}, ${p ? SIDE[Math.sign(p)] + ' ' + pieceName(p) : 'empty'}${wants(cursor) ? ', you can move here' : ''}`;
  } else if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === cv) { e.preventDefault(); tap(cursor); }
  else if (e.key === 'Escape') { clear(); refresh(); } else if (e.key === 'u') undo(); else if (e.key === 'h') help();
});

// ---------- layout ----------
$('coords').innerHTML = [...'abcdefghij'].map(c => `<span>${c}</span>`).join('') + [...'12345678'].map(c => `<span>${c}</span>`).join('');
function layout() {
  const top = $('top').getBoundingClientRect(), wide = innerWidth > innerHeight * 1.15 && innerWidth > 720;
  document.body.classList.toggle('wide', wide);
  view.fit(wide ? { l: 30, r: top.left - 24, t: 30, b: innerHeight - 30 } : { l: 6, r: innerWidth - 6, t: top.bottom + 8, b: $('bar').getBoundingClientRect().top - 8 });
  const c = cell(), labels = $('coords').children, fs = Math.max(11, Math.min(15, c * .3));
  for (let i = 0; i < labels.length; i++) {
    const [x, y] = i < W ? view.screenAt(i - (W - 1) / 2, H / 2 + .32) : view.screenAt(-W / 2 - .3, (H - 1) / 2 - (i - W));
    labels[i].style.fontSize = fs + 'px'; labels[i].style.transform = `translate(${Math.round(x - labels[i].offsetWidth / 2)}px,${Math.round(y - labels[i].offsetHeight / 2)}px)`;
  }
}
addEventListener('resize', layout); new ResizeObserver(layout).observe($('top')); new ResizeObserver(layout).observe($('bar')); document.fonts?.ready.then(layout);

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
    if (i >= 0 && x[i] > y[i]) { const el = $('upd'); el.href = latest.html_url; el.textContent = `Get version ${v}`; el.hidden = false; layout(); }
  } catch { /* offline, or the repo is private */ }
}
updates();

// ---------- boot: pick up where this player left off ----------
sync(); look();
if (saved.game?.b?.length === S) {
  resumable = true; g = { ...saved.game, b: Int8Array.from(saved.game.b) }; view.setBoard(g.b);
  refresh('Welcome back. Your game is still here.'); layout(); if (!human()) computer();
} else { view.setBoard(g.b); refresh(); layout(); openMenu(); }
window.FF = { view, tap, E, state: () => ({ g, lesson, over, busy, picked, past: past.length, targets }), set: (fen) => { start(); g = E.fromFEN(fen); view.setBoard(g.b); refresh(); } };
