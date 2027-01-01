// Turns, controls, tutorial and menus.
import { game as E, NAMES, HOW, P, N, B, R, Q, K, U, D, from, to, flag, promo, CASTLE } from './rules.js';
import { choose, judge as judgeHere } from './ai.js';
import { makeScene } from './scene.js';
import { makeFlat } from './flat.js';
import { sound, setSound, loadSounds } from './sound.js';
import { THEMES, STYLES, STYLE2D, theme } from './themes.js';
import * as engine from './engine.js';
import * as kingdom from './kingdom.js';
import { analyse, tryOut, Stopped, VERSION } from './review.js';
import { KINDS as RATINGS, BAD, BIG } from './ratings.js';
import { YOU, COMPUTER, person } from './remarks.js';
import { sealURL, sealColor } from './badges.js';
import { updates } from './updates.js';
import { LEVELS, KINGDOM_LEVELS, FRIEND, KINGDOM, MAX, TOP_BUILT_IN, isKingdom, rating, level, label, upgrade } from './levels.js';

const $ = id => document.getElementById(id), KEY = 'kingdom-chess-v1', { W, H, S } = E;
const SIDE = { 1: 'White', '-1': 'Black' };
const store = { get() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* private window */ } } };
const saved = upgrade(store.get());
// foe: the computer's rating (a level in levels.js), that and KINGDOM more for the Kingdom Engine, or FRIEND for a friend on this device.
// level: the rating last played. engine: 'standard' or 'kingdom', the engine picked in the menu. tc: the time control.
// side: 'w', 'b' or 'r' (surprise me). spin: turn the board for each player when two friends play.
const opt = { foe: 600, level: 600, engine: 'standard', shuffle: false, sound: true, volume: 100, sfx: {}, coach: true, view: '3d', style: 'sculpted', theme: 'meadow', tc: 'none', side: 'w', spin: false, ...saved.opt };
opt.v = 3; opt.seen ??= !!saved.opt; // seen: has played or learned before, so the menu doesn't offer the lessons first

let recent = saved.recent || null; // the last finished game, for the Moves page: { game, over, clock, me, foe, on: when it ended }
const stats = saved.stats || {}; // finished games against each level: { rating: [won, drawn, lost] }

// Phones whose graphics chip can't run WebGL 2 get a plain 2D board instead.
const view = (() => { try { return makeScene($('board')); } catch (e) { console.warn(e); return makeFlat($('board')); } })();
// Board look: 3D or 2D, the style of the 3D pieces, and the colour theme. All apply at once and are remembered.
function look() { view.setStyle(opt.style); view.setTheme(opt.theme); view.setView(opt.view); for (const im of document.querySelectorAll('[data-pic]')) im.src = view.iconURL(+im.dataset.pic); $('sky').style.background = theme(opt.theme).sky; document.body.dataset.view = opt.view; document.body.dataset.theme = opt.theme; const to = opt.view === '2d' ? '3D' : '2D'; $('viewB').setAttribute('aria-label', `Switch to the ${to} board`); $('viewB').hidden = !!view.only2d; layout(); }
let g = E.newGame(), past = [], picked = -1, targets = [], last = null, hint = null, cursor = -1, busy = false, over = null, lesson = -1, epoch = 0;
// me: the side you play against the computer. swapped: you pressed Turn. looking: how many moves in, while looking back (-1: at the game itself).
let me = 1, swapped = false, upside = false, looking = -1, counted = false, stash = null;
const solo = () => opt.foe !== FRIEND;
const human = () => lesson >= 0 || !solo() || g.turn === me;
const pieceName = p => NAMES[Math.abs(p)];
const plain = x => ({ b: Array.from(x.b), turn: x.turn, castle: x.castle, ep: x.ep, kx: x.kx, half: x.half, keys: x.keys, start: x.start, uci: x.uci });
// Every game remembers its starting position and moves, so the strong engine can see repetitions.
const begin = x => Object.assign(x, { start: E.toFEN(x), uci: [] });
// Plays a move: the position after it, and what the move list and Undo need to know about it.
function step(g, m, last) {
  const n = E.play(g, m); n.start = g.start; n.uci = [...(g.uci || []), E.uci(m)];
  return { n, past: { g, last, san: E.san(g, m), taken: g.b[E.takenAt(m, g.turn)] } };
}
// A saved game holds only its moves. Playing them again brings back Undo and the move list.
function retrace(x) {
  let p = begin(E.fromFEN(x.start)), last = null; const past = [];
  for (const t of x.uci) { const m = E.fromUci(p, t); if (m == null) return null; const s = step(p, m, last); past.push(s.past); p = s.n; last = [from(m), to(m)]; }
  return p.turn === x.turn && p.b.every((v, i) => v === x.b[i]) ? { past, last } : null;
}

// ---------- computer player: a worker, so the page never freezes ----------
let worker = null, job = 0; const jobs = new Map();
try {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = e => { jobs.get(e.data.id)?.ok(e.data); jobs.delete(e.data.id); };
  worker.onerror = () => { worker = null; for (const j of jobs.values()) j.ok(j.look ? judgeHere(j.game, j.look) : { move: choose(j.game, j.opt) }); jobs.clear(); };
} catch { worker = null; }
const think = (game, opt) => new Promise(ok => {
  if (!worker) return setTimeout(() => ok({ move: choose(game, opt) }), 30);
  const id = ++job; jobs.set(id, { ok, game, opt }); worker.postMessage({ id, game: plain(game), opt });
}).then(r => r.move);
// The built-in engine's best move and score, for the Game Review.
const lookSimply = (game, look) => new Promise(ok => {
  if (!worker) return setTimeout(() => ok(judgeHere(game, look)), 0);
  const id = ++job; jobs.set(id, { ok, game, look }); worker.postMessage({ id, game: plain(game), look });
}).then(r => ({ ...r, move: r.move ? E.uci(r.move) : null }));
// From 1600 up, Fairy-Stockfish plays where it can run; elsewhere the built-in engine plays its best.
let strong = null; // null while Fairy-Stockfish is still starting
engine.start().then(ok => { strong = ok; showLevel(); });
// The Kingdom Engine plays when it is the opponent. If it can't, the standard engine takes over the game.
let ownRuns = null, standIn = 0, news = false; // ownRuns: whether it can start here, null until it has tried. standIn: the level the standard engine took over from it in this game, or 0. news: the player hasn't been told yet
const wakeKingdom = () => kingdom.start().then(ok => { ownRuns = ok; if (menu.open) menuNotes(); });
const stopEngines = () => { engine.stop(); kingdom.stop(); };
async function bestMove(id, ms) {
  if (isKingdom(id)) {
    const my = epoch, l = level(id);
    try {
      const t = await kingdom.best(g.start, g.uci, { elo: l.elo, ms: clock ? Math.min(l.ms, timeLeft(g.turn) / 40 + clock.inc * .8) : l.ms }); ownRuns = true;
      if (my !== epoch) return null; // the game moved on while it was thinking
      const m = E.fromUci(g, t || ''); if (m != null) return m;
    } catch (e) { console.warn(e); ownRuns = false; }
    if (my !== epoch) return null;
    const standard = id => strong ? rating(id) : Math.min(rating(id), TOP_BUILT_IN);
    id = standard(id); if (isKingdom(opt.foe)) { standIn = opt.foe; news = true; opt.foe = standard(opt.foe); save(); } // so that the names and the record say who really plays
  }
  const l = level(id);
  if (l.elo !== undefined && strong) {
    try {
      const t = await engine.best(g.start, g.uci, { elo: l.elo, ms: clock ? Math.min(l.ms, timeLeft(g.turn) / 40 + clock.inc * .8) : l.ms }); // it searches about 16 moves deep in 2 seconds
      const m = E.fromUci(g, t); if (m != null) return m;
    } catch { /* fall back to the built-in engine */ }
  }
  return think(g, ms ? { ...l.ai, ms } : l.ai);
}

// ---------- chess clocks ----------
const TCS = [
  { id: 'none' },
  { id: '1+0', group: 'Bullet', base: 1, inc: 0 }, { id: '2+1', group: 'Bullet', base: 2, inc: 1 },
  { id: '3+0', group: 'Blitz', base: 3, inc: 0 }, { id: '3+2', group: 'Blitz', base: 3, inc: 2 }, { id: '5+0', group: 'Blitz', base: 5, inc: 0 },
  { id: '10+0', group: 'Rapid', base: 10, inc: 0 }, { id: '15+10', group: 'Rapid', base: 15, inc: 10 },
  { id: '30+0', group: 'Classical', base: 30, inc: 0 }, { id: '30+20', group: 'Classical', base: 30, inc: 20 },
];
// clock.left holds each side's time in ms; clock.run is the side whose clock is running (0 before White's first move).
let clock = null;
function newClock() {
  const t = TCS.find(x => x.id === opt.tc);
  clock = t?.base && lesson < 0 ? { inc: t.inc * 1000, left: { 1: t.base * 60000, '-1': t.base * 60000 }, run: 0, since: 0 } : null;
}
const timeLeft = side => clock.left[side] - (clock.run === side ? performance.now() - clock.since : 0);
function punch(side) { // `side` has just moved: stop its clock, add the increment, start the other one
  if (!clock || over) return;
  const now = performance.now();
  if (clock.run === side) clock.left[side] += clock.inc - (now - clock.since);
  clock.run = -side; clock.since = now;
}
function stopClock() { if (clock?.run) { clock.left[clock.run] = Math.max(0, timeLeft(clock.run)); clock.run = 0; } }
const fmt = ms => { ms = Math.max(0, ms); const s = ms / 1000; return s < 20 ? s.toFixed(1) : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; };
function drawClocks() {
  for (const [el, side] of [[$('plTop'), upside ? 1 : -1], [$('plBot'), upside ? -1 : 1]]) {
    const c = el.querySelector('.clk'); c.hidden = !clock;
    el.classList.toggle('on', !over && g.turn === side);
    if (!clock) continue;
    const t = timeLeft(side); c.textContent = fmt(t); c.classList.toggle('low', t < 20000);
    if (clock.run === side && t <= 0) return outOfTime(side);
  }
}
function outOfTime(side) {
  stopClock(); clock.left[side] = 0; epoch++; stopEngines(); busy = false; dropPre(); clear();
  for (const d of [promoDialog, $('ask')]) if (d.open) d.close('');
  if (looking >= 0) live();
  view.setBoard(g.b); const lone = !g.b.some(p => p * -side > 0 && Math.abs(p) !== K); // the other side can't checkmate with a lone king
  over = { winner: lone ? 0 : -side, why: 'time', side }; refresh(); finish();
}
setInterval(() => { if (clock && !over && lesson < 0) drawClocks(); }, 100);

// ---------- premoves: during the computer's turn, line up your next moves ----------
// pre: the queue, each [from, to]. Until the last one has played, the board shows the pieces where the queue would take them,
// with the squares in pink. landing: the computer's move is on its way to its square; premoves can still be added then.
// real: the board shows the real position after all, so the next premove slides to its square like any other move.
let pre = [], prePick = -1, preTargets = [], landing = false, real = false;
const canPremove = () => lesson < 0 && looking < 0 && solo() && !over && (g.turn === -me || landing);
const pink = () => [...new Set([...pre.flat(), ...(prePick >= 0 ? [prePick] : [])])];
const planned = () => pre.reduce((x, m) => E.ahead(x, m, me), g); // the position once the whole queue has played
function dropPre() { prePick = -1; preTargets = []; if (pre.length) { pre = []; view.setBoard(g.b); } }
function pickPre(s) {
  const x = planned(); prePick = s >= 0 && x.b[s] * me > 0 ? s : -1;
  preTargets = prePick < 0 ? [] : E.reach(x, s, me).map(t => ({ s: t, take: !!x.b[t] }));
  view.lift(prePick < 0 ? null : s);
}
function addPremove(f, t) {
  if (landing && !pre.length) real = true;
  pre.push([f, t]); pickPre(-1); if (!landing) view.setBoard(planned().b); refresh();
}
function premoveTap(s) {
  if (prePick >= 0 && preTargets.some(t => t.s === s)) return addPremove(prePick, s);
  if (planned().b[s] * me > 0 && s !== prePick) { pickPre(s); return refresh(`Premove: tap where your ${pieceName(planned().b[s]).toLowerCase()} should go next.`); }
  if (prePick >= 0) { pickPre(-1); return refresh(); }
  if (pre.length) return cancelPre();
  refresh();
}
function cancelPre() { const n = pre.length; dropPre(); view.lift(null); refresh(n > 1 ? 'Premoves cancelled.' : 'Premove cancelled.'); }
function firePremove() {
  const [f, t] = pre[0], ms = E.legal(g, g.turn).filter(m => from(m) === f && to(m) === t);
  if (ms.length) { pre.shift(); return commit(ms.find(m => promo(m) === Q) ?? ms[0], true); }
  const n = pre.length; dropPre(); refresh(n > 1 ? 'Your next premove isn’t legal now, so your premoves were cancelled.' : 'Your premove isn’t a legal move now, so it was cancelled.');
}

// ---------- planning: arrows and marked squares, drawn with the right mouse button, or with any finger after pressing Draw ----------
let sketch = [], drawing = false; // sketch: what is drawn, oldest first. [from, to] is an arrow, and [square, square] marks a square.
const arrows = () => sketch.filter(([f, t]) => f !== t), spots = () => sketch.filter(([f, t]) => f === t).map(m => m[0]);
function setSketch(list) { sketch = list; view.plan(arrows(), spots()); buttons(human()); }
function wipe() { if (sketch.length) setSketch([]); }
// Drawing something twice takes it away again.
function draw(f, t) { const rest = sketch.filter(m => m[0] !== f || m[1] !== t); setSketch(rest.length < sketch.length ? rest : [...sketch, [f, t]]); }

// ---------- tutorial ----------
const LESSONS = [
  { fen: '9k/10/p9/10/10/10/10/R8K w - - 0 1', say: 'Pieces move just as in normal chess. Tap your rook, then tap the pawn to capture it.', done: 'That’s a capture!' },
  { fen: '9k/10/10/10/10/3p6/10/2U6K w - - 0 1', say: 'Meet the Unicorn. It slides like a bishop, or jumps like a knight. Jump it onto the pawn.', done: 'The Unicorn jumped like a knight!' },
  { fen: '9k/10/10/10/10/6p3/10/7D1K w - - 0 1', say: 'Meet the Dragon. It slides like a rook, or jumps like a knight. Catch the pawn.', done: 'The Dragon jumped like a knight!' },
  { fen: 'k9/pp8/10/10/10/10/10/4D4K w - - 0 1', say: 'To win, checkmate: attack the king so it can’t escape. Find the move!', done: 'Checkmate! You’re ready to play.' },
];
function startLesson(i) {
  if (lesson < 0) { if (looking >= 0) live(); stopEngines(); stash = { g, past, last, over, clock: packClock(), me, swapped, counted }; } // the game waits while you learn
  epoch++; lesson = i; busy = false; over = null; past = []; last = null; hint = null; cursor = -1; clear(); wipe();
  g = begin(E.fromFEN(LESSONS[i].fen)); clock = null; dropPre(); $('next').classList.remove('go'); $('next').textContent = i + 1 < LESSONS.length ? 'Next' : 'Finish'; face(); view.setBoard(g.b); showEnd(false); refresh(); layout();
}
function leaveLesson() {
  epoch++; lesson = -1; busy = false; hint = null; cursor = -1; clear(); wipe(); $('next').classList.remove('go');
  ({ g, past, last, over, me, swapped, counted } = stash); clock = stash.clock && { ...stash.clock, since: performance.now() }; stash = null;
  face(); view.setBoard(g.b); showEnd(!!over); refresh(); layout(); if (!over && !human()) computer();
}

// ---------- looking back over the game ----------
const numbered = i => { const n = i + (past[0].g.turn < 0 ? 1 : 0); return `${(n >> 1) + 1}${n % 2 ? '…' : '.'}`; };
const boardAt = i => i < past.length ? past[i].g : g;
function lookAt(i) {
  if (lesson >= 0 || !past.length) return;
  if (rv) return rv.data ? void reviewAt(i) : undefined;
  if (i >= past.length) return looking >= 0 ? live() : undefined;
  looking = Math.max(0, i); hint = null; dropPre(); clear(); wipe(); view.setBoard(boardAt(looking).b); refresh();
}
// The game the Moves page lists: the one on the board, or the last finished one if no move has been played yet.
function listed() {
  if (past.length || !recent) return { g, past, last, over, me, foe: opt.foe };
  const back = retrace(recent.game); return back && { ...recent, ...back, g: { ...recent.game, b: Int8Array.from(recent.game.b) } };
}
// Puts the last finished game back on the board, as it was when it ended.
function reopen(x) {
  closeReview(); looking = -1; epoch++; stopEngines(); ({ g, past, last, over, me, clock } = x); opt.foe = x.foe; busy = false; swapped = false; counted = true; hint = null; dropPre();
  clear(); wipe(); face(); endText(); showEnd(true); layout(); save();
}
function live(keep = null) { if (rv !== keep) closeReview(); looking = -1; clear(); wipe(); view.setBoard(g.b); refresh(); }
const now = () => looking >= 0 ? looking : past.length;
// The game in the format chess programs read. They call this board Capablanca chess, the Unicorn A and the Dragon C.
function pgn({ g, past, over, me, foe, on } = listed()) {
  const d = on ? new Date(on) : new Date(), names = foe !== FRIEND ? { [me]: 'You', [-me]: `${isKingdom(foe) ? 'Kingdom Engine' : 'Computer'} (${label(foe)})` } : { 1: 'White', '-1': 'Black' };
  const end = !over ? '*' : !over.winner ? '1/2-1/2' : over.winner > 0 ? '1-0' : '0-1', start = past[0]?.g || g, first = start.turn < 0 ? 1 : 0;
  const tags = { Event: 'Kingdom Chess', Site: '?', Date: [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(x => String(x).padStart(2, '0')).join('.'), Round: '-', White: names[1], Black: names[-1], Result: end, Variant: 'Capablanca', SetUp: '1', FEN: E.toFEN(start) };
  const moves = past.map((e, i) => { const n = i + first, m = E.fromUci(e.g, g.uci[i]); return (n % 2 ? (i ? '' : `${(n >> 1) + 1}... `) : `${(n >> 1) + 1}. `) + E.san(e.g, m, ' PNBRQKAC'); });
  return Object.entries(tags).map(([k, v]) => `[${k} "${v}"]`).join('\n') + `\n\n${[...moves, end].join(' ')}\n`;
}
async function copyMoves(e) {
  const btn = e.currentTarget;
  let ok = false;
  try { await navigator.clipboard.writeText(pgn()); ok = true; } catch {
    const t = document.createElement('textarea'); t.value = pgn(); (btn.closest('dialog') || document.body).append(t); t.select(); try { ok = document.execCommand('copy'); } catch { /* not allowed here */ } t.remove();
  }
  btn.textContent = ok ? 'Copied' : 'Couldn’t copy'; setTimeout(() => { btn.textContent = 'Copy moves'; }, 1800);
}

// ---------- Game Review: how good each move was, only after a game has ended ----------
// The engine that the player faced looks over the game: Fairy-Stockfish after a game against Standard, the Kingdom Engine after one
// against itself or between two friends, always at full strength. If it can't, the next one in line does. look() answers { move, score, mate }.
const JUDGES = {
  kingdom: { name: 'the Kingdom Engine', quick: 6, look: kingdom.look },
  standard: { name: 'Fairy-Stockfish', quick: 15, ok: () => engine.start(), look: engine.look },
  simple: { name: 'the built-in engine', quick: 30, look: async (start, uci, ms) => lookSimply(uci.reduce((p, t) => E.play(p, E.fromUci(p, t)), E.fromFEN(start)), ms) },
};
// Asks the judges in turn until one of them gets through fn. going: false once nobody waits for the answer.
async function judged(fn, going) {
  const own = JUDGES.kingdom, fsf = JUDGES.standard;
  for (const j of [...(!solo() || isKingdom(opt.foe) ? [own, fsf] : [fsf, own]), JUDGES.simple]) {
    try { if (j.ok && !await j.ok()) continue; if (!going()) return null; return await fn(j); } catch (e) { if (e instanceof Stopped || !going()) return null; console.warn(e); }
  }
  return null;
}
const people = () => solo() ? { [me]: YOU, [-me]: COMPUTER } : { 1: person('White'), '-1': person('Black') };
// rv: the review that is open, or null. data: what analyse() found, null while it works. to: the move to show once the page closes, or -1. trial: a move being tried again,
// { i, g, note, kind, at, busy, right }: the number of the move, the position before it, what to say, and the badge on the board.
let rv = null, trial = null; const reviewPage = $('review'), cur = () => trial ? trial.g : g, lastAt = i => i < past.length ? past[i].last : last;
const gameKey = x => `${x.start} ${x.uci.join(' ')}`;
async function openReview() {
  if (!over || !past.length || lesson >= 0 || busy) return;
  if (!rv) {
    const mine = rv = { data: null, to: -1 }, key = gameKey(g), known = recent && gameKey(recent.game) === key ? recent.review : null;
    if (looking >= 0) live(mine); dropPre();
    if (known?.v === VERSION && known.rows.length === past.length) mine.data = known;
    else {
      showReviewPage(0);
      const going = () => rv === mine, x = { past, g, who: people(), going, progress: p => { if (going()) setBar(p); } };
      const data = await judged(async judge => { setBar(0); return { ...await analyse({ ...x, judge }), by: judge.name }; }, going);
      if (!going()) return;
      if (!data) { $('revWait').textContent = 'The review couldn’t finish on this device. Close this page and try again.'; return; }
      mine.data = data; if (recent && gameKey(recent.game) === key) { recent.review = data; save(); }
    }
  }
  showReviewPage();
}
function setBar(p) { $('revBar').style.transform = `scaleX(${p})`; $('revMeter').setAttribute('aria-valuenow', Math.round(p * 100)); }
// The page with the progress bar, then the summary.
function showReviewPage() {
  const d = rv.data; $('revWork').hidden = !!d; $('revCard').hidden = !d; $('revWait').textContent = 'Looking over your game…'; if (!d) setBar(0); else drawSummary(d);
  if (!reviewPage.open) reviewPage.showModal(); reviewPage.scrollTop = 0;
}
const GW = 320, GH = 110; // the size of the graph's drawing
function drawSummary(d) {
  const names = solo() ? { [me]: 'You', [-me]: 'Computer' } : { 1: '', '-1': '' }, x = i => (i / (d.line.length - 1) * GW).toFixed(1), y = v => ((1 - v) * GH).toFixed(1);
  const end = WHO_WON(); $('revS').textContent = `${end} Reviewed by ${d.by || 'the computer'}.`;
  const area = d.line.map((v, i) => `L${x(i)} ${y(v)}`).join('');
  $('revGraph').innerHTML = `<svg viewBox="0 0 ${GW} ${GH}" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ${GH}${area}L${GW} ${GH}z" fill="#f6eedd"/><path d="M0 ${GH / 2}H${GW}" stroke="#8d87b5" stroke-width="1" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/><path d="M${area.slice(1)}" fill="none" stroke="#7a62f0" stroke-width="2.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>`
    + d.rows.map((r, i) => BIG.includes(r.kind) ? `<i style="left:${(i + 1) / d.rows.length * 100}%;top:${(1 - d.line[i + 1]) * 100}%;background:${sealColor(r.kind)}"></i>` : '').join('');
  for (const [el, side, n] of [['accW', 1, 0], ['accB', -1, 1]]) { $(el).querySelector('b').textContent = d.accuracy[n] ?? '–'; $(el).querySelector('small').textContent = [SIDE[side], names[side]].filter(Boolean).join(' · '); }
  const count = (kind, side) => d.rows.filter((r, i) => r.kind === kind && past[i].g.turn === side).length;
  $('revRows').innerHTML = RATINGS.map(k => `<tr><td>${count(k.id, 1)}</td><th scope="row"><img src="${sealURL(k.id)}" alt="">${k.name}</th><td>${count(k.id, -1)}</td></tr>`).join('');
}
const WHO_WON = () => !over.winner ? 'It was a draw.' : solo() ? (over.winner === me ? 'You won.' : 'The computer won.') : `${SIDE[over.winner]} won.`;
// Shows the position after i moves with its rating. One step forward plays the move on the board.
async function reviewAt(i) {
  i = Math.max(0, Math.min(past.length, i)); const play = i === looking + 1 && i > 0;
  trial = null; looking = i; cursor = -1; clear(); wipe(); document.body.classList.add('reviewing');
  if (!play) { view.setBoard(boardAt(i).b); return refresh(); }
  const e = past[i - 1], m = E.fromUci(e.g, g.uci[i - 1]), mine = rv; view.setBoard(e.g.b); view.rate(null); refresh(); view.rate(null);
  await slide(e.g, m); if (rv === mine && looking === i && !trial) refresh();
}
function slide(p, m) {
  const side = p.turn, c = E.takenAt(m, side), castle = flag(m) === CASTLE;
  return view.move({ f: from(m), t: to(m), rook: castle ? E.rookMove(m) : null, cap: p.b[c] ? c : -1, promote: promo(m) ? promo(m) * side : 0 }, hit => sound(castle ? 'castle' : hit ? 'take' : 'move'));
}
const nextBig = () => { const i = rv.data.rows.findIndex((r, i) => i >= looking && BIG.includes(r.kind)); return i < 0 ? -1 : i + 1; };
function showReview() {
  const x = trial ? trial.g : boardAt(looking), row = looking ? rv.data.rows[looking - 1] : null, check = E.inCheck(x.b, x.turn) ? E.kingAt(x.b, x.turn) : -1, turn = $('turn'), say = $('say');
  const moved = looking && E.fromUci(past[looking - 1].g, g.uci[looking - 1]), arrow = (g, t) => { const m = E.fromUci(g, t || ''); return m == null ? null : [from(m), to(m)]; };
  say.classList.remove('alert'); turn.dataset.side = x.turn;
  if (trial) {
    view.show({ picked, targets, last: trial.last || past[looking - 1].last, check: trial.at >= 0 ? -1 : check, cursor });
    view.rate({ s: trial.at, kind: trial.kind, better: trial.shown ? arrow(trial.g, row.best) : null });
    turn.textContent = trial.right ? 'You found it!' : `${SIDE[x.turn]} to move`; say.textContent = trial.note;
  } else {
    view.show({ last: lastAt(looking), check }); view.rate(row && { s: to(moved), kind: row.kind, better: row.best && arrow(past[looking - 1].g, row.best) });
    turn.textContent = looking ? `${numbered(looking - 1)} ${past[looking - 1].san}` : 'The start'; say.textContent = row ? row.text : 'Step forward to see how good each move was.';
  }
  const seal = trial ? trial.kind : row?.kind; turn.classList.toggle('rated', !!seal); turn.style.setProperty('--seal', seal ? `url("${sealURL(seal)}")` : '');
  drawPlayers(); drawClocks(); buttons(false);
}
function startTrial() {
  const row = rv?.data?.rows[looking - 1]; if (trial || !row || !BAD.includes(row.kind)) return;
  trial = { i: looking, g: past[looking - 1].g, note: `Can you find a better move than ${past[looking - 1].san}?` }; clear(); view.setBoard(trial.g.b); refresh();
}
async function tryMove(m) {
  const t = trial, row = rv.data.rows[t.i - 1], going = () => trial === t; clear(); Object.assign(t, { busy: true, note: 'Let’s see…', last: [from(m), to(m)], shown: false, kind: null, at: -1 }); refresh();
  await slide(t.g, m); if (!going()) return;
  const r = await judged(judge => tryOut({ g: { ...t.g, start: g.start }, uci: g.uci.slice(0, t.i - 1), m, row, who: people(), judge }), going); if (!going()) return;
  if (!r) { Object.assign(t, { busy: false, last: null, note: 'That move couldn’t be checked on this device.' }); view.setBoard(t.g.b); return refresh(); }
  const good = !BAD.includes(r.kind); Object.assign(t, { kind: r.kind, at: to(m) });
  if (good) { Object.assign(t, { right: true, note: r.right ? 'Yes! That’s the best move.' : 'Yes! That works well too.' }); sound('promote'); return refresh(); }
  t.note = `Not quite. ${r.text.replace(/^\S+ /, '')}`; refresh();
  await new Promise(ok => setTimeout(ok, 1900)); if (!going()) return;
  Object.assign(t, { busy: false, kind: null, at: -1, last: null }); view.setBoard(t.g.b); refresh(t.note);
}
function showBest() { if (!trial || trial.busy || trial.right) return; const m = E.fromUci(trial.g, rv.data.rows[trial.i - 1].best || ''); if (m == null) return; clear(); trial.shown = true; trial.note = `The best move was ${E.san(trial.g, m)}. Play it to see.`; refresh(); }
function endTrial() { const i = trial.i; trial = null; clear(); looking = i; view.setBoard(boardAt(i).b); refresh(); }
// Ends the review and stops its work. The board goes back to the end of the game.
function closeReview() {
  if (!rv) return; const working = !rv.data; rv = trial = null; if (reviewPage.open) reviewPage.close();
  if (working) stopEngines(); if (!isKingdom(opt.foe)) kingdom.rest();
  view.rate(null); document.body.classList.remove('reviewing'); $('turn').classList.remove('rated');
}
function leaveReview() { closeReview(); live(); layout(); }

// ---------- state on screen ----------
function clear() { picked = -1; targets = []; view.lift(null); }
// Your own side sits at the bottom, unless you press Turn.
function face() {
  const v = lesson < 0 && (solo() ? me < 0 : opt.spin && g.turn < 0) !== swapped;
  if (v !== upside) { upside = v; view.setTurned(v); layout(); }
}
const POINTS = [0, 1, 3, 3, 5, 9, 0, 8, 8];
let drawn = '';
function drawPlayers() {
  const n = now(), key = [n, past.length, upside, me, opt.foe, opt.view, opt.style, past[n - 1]?.san, past[0]?.g.start, lesson].join();
  if (key === drawn) return; drawn = key;
  const b = boardAt(n).b; let lead = 0; for (const p of b) lead += Math.sign(p) * POINTS[Math.abs(p)];
  for (const [el, side] of [[$('plTop'), upside ? 1 : -1], [$('plBot'), upside ? -1 : 1]]) {
    const you = side === me;
    el.firstElementChild.src = view.iconURL(side * (solo() && !you ? level(opt.foe).face : K));
    el.querySelector('.who').textContent = !solo() ? SIDE[side] : you ? 'You' : `${isKingdom(opt.foe) ? 'Kingdom' : 'Computer'} ${label(opt.foe)}`;
    const won = past.slice(0, n).map(e => e.taken).filter(t => t * side < 0).sort((x, y) => POINTS[Math.abs(x)] - POINTS[Math.abs(y)] || Math.abs(x) - Math.abs(y));
    const box = el.querySelector('.won'); box.replaceChildren(...won.map((t, i) => { const im = new Image(); im.src = view.iconURL(t); im.alt = pieceName(t); if (i && won[i - 1] !== t) im.className = 'gap'; return im; }));
    box.classList.toggle('many', won.length > 10);
    if (lead * side > 0) { const x = document.createElement('b'); x.textContent = '+' + lead * side; x.title = 'Ahead by this many points of pieces'; box.append(x); }
  }
  $('prev').disabled = !n; $('fwd').disabled = looking < 0; $('revPrev').disabled = !n; $('revFwd').disabled = n >= past.length;
}
function refresh(msg, warn = false) {
  if (rv && looking >= 0) { if (trial && msg) trial.note = msg; return showReview(); }
  if (looking >= 0) { // an earlier position
    const x = boardAt(looking); view.show({ last: past[looking].last, check: E.inCheck(x.b, x.turn) ? E.kingAt(x.b, x.turn) : -1 });
    $('turn').textContent = looking ? `After ${numbered(looking - 1)} ${past[looking - 1].san}` : 'The start'; $('turn').dataset.side = x.turn;
    $('say').textContent = 'You’re looking back. Tap the board to return to the game.'; $('say').classList.remove('alert');
    drawPlayers(); drawClocks(); return buttons(false);
  }
  const check = !over && E.inCheck(g.b, g.turn) ? E.kingAt(g.b, g.turn) : -1, mine = human();
  view.show({ picked, targets, last, hint, check, cursor, pre: pink(), preTargets });
  let t, s = '';
  if (lesson >= 0) { t = `Lesson ${lesson + 1} of ${LESSONS.length}`; s = LESSONS[lesson].say; }
  else if (over) { t = over.winner ? `${SIDE[over.winner]} wins` : 'It’s a draw'; s = 'Press Review to see how good each move was.'; }
  else {
    t = opt.foe === FRIEND ? `${SIDE[g.turn]} to move` : mine ? 'Your move' : 'Computer is thinking…';
    if (drawing && !(check >= 0 && mine)) s = 'Drag an arrow or tap a square. Press Draw to stop.';
    else if (picked >= 0) {
      const p = g.b[picked];
      s = `${pieceName(p)}: ${Math.abs(p) === P ? 'steps forward one, or two at first, and captures diagonally' : HOW[Math.abs(p)]}.`; // at most two lines on a phone
      if (!targets.length) s = `${pieceName(p)}: it can’t move right now.`;
      else if (opt.coach && targets.some(x => x.risky)) s += ' Orange dots are risky.';
    } else if (check >= 0 && mine) s = 'Check! Move your king, block the attack, or capture the attacker.';
    else if (g.half >= 80) s = `It’s a draw after ${Math.ceil((100 - g.half) / 2)} more moves each without a capture or a pawn move.`;
    else if (mine) s = 'Tap a piece to see where it can go.';
    else if (canPremove()) s = pre.length ? `${pre.length === 1 ? 'Premove' : `${pre.length} premoves`} set. Tap an empty square to cancel.` : 'You can line up your next moves now: tap a piece, then a square.';
  }
  $('turn').textContent = t; $('say').textContent = msg || s;
  $('say').classList.toggle('alert', warn || (!msg && picked < 0 && check >= 0 && mine));
  $('turn').dataset.side = lesson >= 0 ? 1 : over ? over.winner : g.turn;
  drawPlayers(); buttons(mine); drawClocks();
}
function buttons(mine) {
  $('undo').disabled = !sketch.length && (busy || !!clock || !(solo() ? past.some(e => e.g.turn === me) : past.length));
  $('tip').disabled = busy || !!over || !mine || !!clock;
  for (const b of [$('undo'), $('tip')]) b.title = clock && !(sketch.length && b.id === 'undo') ? 'Not in timed games' : '';
  $('quit').disabled = !!over || !past.length;
  const learning = lesson >= 0; $('tools').hidden = learning || looking >= 0 || !$('end').hidden; if (over || $('tools').hidden) drawing = false; $('drawB').setAttribute('aria-pressed', drawing); $('lessonbar').hidden = !learning;
  for (const id of ['plTop', 'plBot']) $(id).hidden = learning;
  const going = !!rv && looking >= 0; $('revbar').hidden = !going || !!trial; $('trybar').hidden = !trial; $('lookbar').hidden = looking < 0 || going;
  if (going) { $('revNext').disabled = nextBig() < 0; $('revTry').disabled = !looking || !BAD.includes(rv.data.rows[looking - 1].kind); $('tryShow').disabled = !!trial && (trial.busy || trial.right || trial.shown); $('tryEnd').textContent = trial?.right ? 'Keep going' : 'Stop trying'; $('tryEnd').classList.toggle('go', !!trial?.right); }
  document.body.classList.toggle('looking', looking >= 0);
  document.body.classList.toggle('plain', learning);
}
const packClock = () => clock && { inc: clock.inc, left: { 1: timeLeft(1), '-1': timeLeft(-1) }, run: clock.run };
function save() { // during a lesson, the game that is waiting is the one to keep
  const x = lesson < 0 ? { g, over, clock: packClock(), me, swapped, counted, moved: past.length } : { ...stash, moved: stash.past.length };
  const on = !x.over && x.moved;
  store.set({ opt, stats, recent, game: on ? plain(x.g) : null, clock: on ? x.clock : null, me: x.me, swapped: x.swapped, counted: x.counted });
}

function select(s) {
  clear(); hint = null; picked = s;
  const g = cur(), seen = new Set(), side = g.turn;
  targets = E.legal(g, side).filter(m => from(m) === s && !seen.has(to(m)) && seen.add(to(m))).map(m => {
    const t = to(m), n = E.make(g, m, side);
    return { s: t, take: !!n.taken, risky: lesson < 0 && Math.abs(g.b[s]) !== K && E.attacked(n.b, t, -side) };
  });
  view.lift(s); refresh();
}
function tap(s) {
  if (trial) { if (trial.busy || trial.right || s < 0) return; return picked >= 0 && targets.some(t => t.s === s) ? attempt(picked, s) : s !== picked && trial.g.b[s] * trial.g.turn > 0 ? select(s) : (clear(), refresh()); }
  if (rv) return; // a stray tap doesn't end the review
  if (looking >= 0) return live();
  if (over || s < 0) return;
  if (canPremove()) return premoveTap(s);
  if (busy || !human()) return;
  if (picked >= 0 && targets.some(t => t.s === s)) return attempt(picked, s);
  if (g.b[s] * g.turn > 0) { if (s === picked) { clear(); return refresh(); } return select(s); }
  const had = picked >= 0; clear();
  refresh(had || !g.b[s] ? '' : `${SIDE[g.turn]} moves now. Tap one of ${opt.foe === FRIEND || lesson >= 0 ? 'those' : 'your'} pieces.`);
}

// A pawn reaching the far side asks which piece it becomes.
const promoDialog = $('promo'); let asked = 0; // when the question opened
function askPromotion(side) {
  for (const b of promoDialog.querySelectorAll('button[value]')) b.querySelector('img').src = view.iconURL(+b.value * side);
  return new Promise(done => {
    const close = () => { promoDialog.removeEventListener('close', close); done(+promoDialog.returnValue || 0); };
    promoDialog.returnValue = ''; promoDialog.addEventListener('close', close); promoDialog.showModal(); asked = performance.now();
  });
}
async function attempt(f, t) {
  const my = epoch, g = cur();
  const options = E.legal(g, g.turn).filter(m => from(m) === f && to(m) === t);
  let m = options[0];
  if (options.length > 1) {
    busy = true; const p = await askPromotion(g.turn); if (my !== epoch) return; busy = false;
    m = options.find(x => promo(x) === p);
    if (!m) { view.lift(f); return refresh('The pawn stays put. Tap a square to try again.'); }
  }
  if (trial) return tryMove(m);
  wipe();
  commit(m);
}
async function commit(m, premoved = false) {
  if (looking >= 0) live();
  const my = epoch, side = g.turn, p = g.b[from(m)], cap = E.takenAt(m, side), taken = g.b[cap], castle = flag(m) === CASTLE;
  // The computer's move plays on the board with the premoves shown, unless it touches a square they change.
  if (side !== me) { const x = planned().b; real = [from(m), to(m), cap, ...(castle ? E.rookMove(m) : [])].some(s => x[s] !== g.b[s]); if (real) view.setBoard(g.b); }
  busy = true; landing = lesson < 0 && solo() && side !== me; const s = step(g, m, last); past.push(s.past); g = s.n; last = [from(m), to(m)]; picked = -1; targets = []; hint = null;
  punch(side); over = lesson < 0 ? E.result(g) : null; if (over) stopClock(); save();
  view.lift(null); view.show({ last, pre: pink() }); if (lesson < 0) { drawPlayers(); drawClocks(); }
  const check = E.inCheck(g.b, g.turn);
  const live = castle ? `${SIDE[side]} castles.` : `${SIDE[side]} ${pieceName(p)} to ${E.name(to(m))}${taken ? `, capturing the ${pieceName(taken)}` : ''}${promo(m) ? `, becoming a ${NAMES[promo(m)]}` : ''}.`;
  const landed = hit => { sound(castle ? 'castle' : hit ? 'take' : 'move'); if (promo(m) && !over) sound('promote'); };
  // A premoved piece already stands on its square, so it stays there. The short wait keeps its sound apart from the computer's.
  if (premoved && !real) { view.setBoard(planned().b); await new Promise(r => setTimeout(r, 120)); if (my === epoch) landed(!!taken); }
  else await view.move({ f: from(m), t: to(m), rook: castle ? E.rookMove(m) : null, cap: taken ? cap : -1, promote: promo(m) ? promo(m) * side : 0 }, landed);
  landing = false;
  if (my !== epoch) return;
  $('live').textContent = live + (check ? ' Check!' : ''); busy = false; if (over) dropPre();
  if (lesson >= 0) return afterLesson(taken);
  if (looking < 0) face();
  refresh();
  if (over) return finish();
  if (check) sound('check');
  if (!human()) return computer();
  if (pre.length) return firePremove();
  if (prePick >= 0) { const s = prePick; pickPre(-1); if (g.b[s] * me > 0) select(s); } // a piece picked for a premove stays picked for the real move
}
async function computer() {
  const my = epoch; busy = true; if (pre.length) view.setBoard(planned().b); if (prePick >= 0) pickPre(prePick); refresh();
  // With a clock, the built-in engine spends a share of its remaining time.
  const ms = clock ? Math.max(150, Math.min(timeLeft(g.turn) / 30 + clock.inc * .7, level(opt.foe).ai.ms)) : 0;
  const [m] = await Promise.all([bestMove(opt.foe, ms), new Promise(r => setTimeout(r, clock ? 100 : 450))]);
  if (my !== epoch || over || m == null) return;
  await commit(m);
  if (news && my === epoch) { news = false; if (!over) refresh('The Kingdom Engine couldn’t run here, so the standard engine took over.'); }
}
function afterLesson(taken) {
  const mate = E.result(g)?.why === 'mate', good = lesson === 3 ? mate : !!taken;
  if (!good) {
    g = { ...g, turn: 1, ep: -1 }; // Black doesn't move in lessons
    return refresh(lesson === 3 ? 'Not checkmate yet. Press Try again and look for a move that attacks the king along the top row.' : 'Not quite. Keep going, or press Try again.');
  }
  busy = true; sound('win'); view.cheer(1); refresh(LESSONS[lesson].done); $('next').classList.add('go'); $('next').focus({ preventScroll: true });
}
const doer = s => !solo() ? SIDE[s] : s === me ? 'You' : 'The computer';
const WHY = {
  mate: w => `The ${SIDE[-w]} king is in check and can’t escape.`,
  stalemate: () => 'The player to move isn’t in check but has no legal move. That’s stalemate.',
  repetition: () => 'The same position came up three times.',
  fifty: () => '50 moves each went by with no capture and no pawn move.',
  resign: w => `${doer(-w)} resigned.`,
  agreed: () => 'You agreed to call it a draw.',
  material: () => 'Neither side has enough pieces left to checkmate.',
  time: w => w ? `${doer(-w)} ran out of time.` : `${doer(over.side)} ran out of time, but the other side has only its king, so it’s a draw.`,
};
function showEnd(v) { $('end').hidden = !v; document.body.classList.toggle('ended', v); }
function endText() {
  const w = over.winner, vs = solo(), won = vs ? w === me : !!w, who = vs ? (won ? 'You win' : 'The computer wins') : `${SIDE[w]} wins`;
  $('endT').textContent = !w ? 'It’s a draw' : over.why === 'mate' ? (won ? `Checkmate! ${who}` : `Checkmate. ${who}`) : over.why === 'time' ? `${who} on time` : who;
  $('endS').textContent = WHY[over.why](w);
  $('back').hidden = !!clock;
  const r = stats[opt.foe]; $('endR').textContent = vs && r ? `Against ${isKingdom(opt.foe) ? 'the Kingdom Engine, ' : ''}level ${label(opt.foe)}: ${r[0]} won, ${r[1]} drawn, ${r[2]} lost` : '';
}
function finish() {
  const w = over.winner, vs = solo(), won = vs ? w === me : !!w;
  if (vs && !counted) { counted = true; (stats[opt.foe] ||= [0, 0, 0])[won ? 0 : w ? 2 : 1]++; } // taking back a finished game doesn't count it twice
  if (past.length) recent = { game: plain(g), over, clock: packClock(), me, foe: opt.foe, on: Date.now() };
  endText(); save();
  sound(!w ? 'draw' : won ? 'win' : 'lose'); if (won) view.cheer(w);
  const my = epoch; setTimeout(() => { if (over && my === epoch && lesson < 0) { showEnd(true); $('tools').hidden = true; $('again').focus({ preventScroll: true }); layout(); } }, 900);
}
function giveUp(winner, why) {
  if (over || lesson >= 0) return;
  epoch++; stopEngines(); busy = false; dropPre(); hint = null; if (looking >= 0) live(); clear(); view.setBoard(g.b);
  over = { winner, why }; stopClock(); refresh(); finish();
}

// ---------- menus ----------
function start() {
  if (solo() && standIn) opt.foe = standIn; // Play again gives the Kingdom Engine another try
  else if (strong === false && opt.foe > TOP_BUILT_IN && !isKingdom(opt.foe)) opt.foe = TOP_BUILT_IN; // Play again, after a save from a stronger setup
  closeReview(); epoch++; stopEngines(); standIn = 0; news = false; if (isKingdom(opt.foe)) wakeKingdom(); else kingdom.rest(); lesson = -1; stash = null; looking = -1; busy = false; over = null; past = []; last = null; hint = null; cursor = -1; dropPre(); clear(); wipe();
  me = !solo() || opt.side === 'w' ? 1 : opt.side === 'b' ? -1 : Math.random() < .5 ? 1 : -1; swapped = false; counted = false;
  g = begin(E.newGame({ shuffle: opt.shuffle })); newClock(); face(); view.setBoard(g.b); showEnd(false); save(); refresh(); layout();
  if (!human()) computer();
}
function undo() {
  if (sketch.length && looking < 0 && lesson < 0 && !over) return setSketch(sketch.slice(0, -1)); // first, whatever you drew last
  if (busy || clock || lesson >= 0 || !(solo() ? past.some(e => e.g.turn === me) : past.length)) return;
  closeReview(); looking = -1; let e; do { e = past.pop(); } while (solo() && e.g.turn !== me);
  epoch++; g = e.g; last = e.last; over = null; hint = null; clear(); wipe(); face(); view.setBoard(g.b); showEnd(false); refresh(); layout(); save();
}
async function help() {
  if (busy || over || clock || lesson >= 0 || !human()) return;
  if (looking >= 0) live();
  const my = epoch; busy = true; clear(); refresh('Looking for a good move…');
  const m = await bestMove(isKingdom(opt.foe) ? KINGDOM + MAX : MAX, 1500); if (my !== epoch) return;
  busy = false; if (m == null) return refresh(); hint = [from(m), to(m)]; refresh(`Try your ${pieceName(g.b[from(m)]).toLowerCase()}: move it to the other blue square.`);
}
const choose1 = (name, v) => { for (const r of document.querySelectorAll(`[name=${name}]`)) r.checked = r.value === String(v); };
const chosen = name => document.querySelector(`[name=${name}]:checked`)?.value;
const menu = $('menu'), settings = $('settings');
// The rating slider: one stop for each level. Without Fairy-Stockfish, Standard's ends at what the built-in engine can reach.
const levels = () => strong === false && chosen('engine') !== 'kingdom' ? LEVELS.filter(l => l.id <= TOP_BUILT_IN) : LEVELS;
const setLevel = id => { const i = levels().findIndex(l => l.id === id); $('elo').max = levels().length - 1; $('elo').value = i < 0 ? levels().length - 1 : i; showLevel(); };
function showLevel() {
  $('elo').max = levels().length - 1; const i = +$('elo').value, l = levels()[i]; // a lower max also pulls the slider back
  $('eloN').textContent = label(l.id); $('eloT').textContent = l.name; $('eloP').src = view.iconURL(-l.face);
  $('elo').setAttribute('aria-valuetext', `${label(l.id)}, ${l.name}`); $('elo').style.setProperty('--at', i / (levels().length - 1));
  $('eloLo').disabled = !i; $('eloHi').disabled = i === levels().length - 1; $('eloEnd').textContent = label(levels().at(-1).id);
  $('engineNote').hidden = strong !== false || chosen('engine') === 'kingdom'; $('engineNote').textContent = `Here the computer goes up to ${TOP_BUILT_IN}. The desktop and Android apps have a stronger engine that goes higher.`;
}
function menuNotes() {
  const friend = +chosen('foe') === FRIEND, own = chosen('engine') === 'kingdom'; $('engineF').hidden = friend; $('level').hidden = friend; $('kingdomNote').hidden = !own; showLevel();
  $('kingdomNote').textContent = ownRuns === false ? 'The Kingdom Engine couldn’t start on this device. If it still can’t, the standard engine plays instead.' : 'New, and still being tested. Each level plays about as well as Standard’s, and Max is stronger.';
  $('sideF').hidden = friend;
  const t = TCS.find(x => x.id === chosen('tc')); $('tcNote').textContent = t?.base ? `${t.group}: ${t.base} min each${t.inc ? `, plus ${t.inc} sec a move` : ''}` : '';
  $('moreN').textContent = [friend ? '' : { w: 'You play White', b: 'You play Black', r: 'White or Black by surprise' }[chosen('side')], t?.base ? `${t.base} min clock` : 'no clock', +chosen('setup') ? 'shuffled setup' : 'classic setup'].filter(Boolean).join(', ').replace(/^./, c => c.toUpperCase());
}
// A game that would be lost: moves have been played and it isn't over.
const inPlay = () => { const x = lesson < 0 ? { past, over } : stash; return x.past.length > 0 && !x.over; };
function openMenu() {
  choose1('foe', solo() ? 1 : FRIEND); choose1('engine', opt.engine); setLevel(solo() ? rating(opt.foe) : opt.level); choose1('setup', +opt.shuffle); choose1('tc', opt.tc); choose1('side', opt.side); menuNotes();
  // The gold button is the likeliest next step: the lessons for a newcomer, then the game in progress, then a new game.
  const going = inPlay(), fresh = !opt.seen && !going;
  $('hello').hidden = !fresh; $('menuX').hidden = fresh; $('newT').hidden = fresh; $('more').open = false;
  $('resume').hidden = lesson < 0 && !going; $('play').textContent = going ? 'Start a new game' : fresh ? 'Skip and play' : 'Play'; $('play').classList.toggle('go', !fresh && !going);
  $('logB').hidden = !past.length && !recent; $('logN').textContent = past.length ? (over ? 'The game you just finished' : 'This game so far, in chess notation') : 'Your last game, in chess notation';
  menu.showModal(); menu.scrollTop = 0;
}
function openLog() {
  const x = listed(), { past, over, foe } = x || { past: [] }, off = past[0]?.g.turn < 0 ? 1 : 0, at = now() - 1, w = over?.winner;
  const who = foe === FRIEND ? 'Two players' : `Against the ${isKingdom(foe) ? 'Kingdom Engine' : 'computer'}, level ${label(foe)}`;
  $('logS').textContent = !past.length ? 'No moves yet.' : `${who}. ${!over ? 'Still playing.' : !w ? 'It was a draw.' : foe === FRIEND ? `${SIDE[w]} won.` : w === x.me ? 'You won.' : 'The computer won.'}`;
  const list = $('list'); let li; list.replaceChildren();
  past.forEach((e, i) => {
    const n = i + off;
    if (!i || n % 2 === 0) { li = document.createElement('li'); const s = document.createElement('span'); s.textContent = `${(n >> 1) + 1}.`; li.append(s); if (n % 2) li.append(document.createElement('span')); list.append(li); }
    const b = document.createElement('button'); b.textContent = e.san; if (i === at) b.setAttribute('aria-current', 'true');
    b.onclick = () => { $('log').close(); menu.close(); if (x.g !== g) reopen(x); lookAt(i + 1); refresh(); };
    li.append(b);
  });
  $('logKey').hidden = $('logCopy').hidden = !past.length; $('logRev').hidden = !past.length || !over;
  $('logRev').onclick = () => { $('log').close(); menu.close(); if (x.g !== g) reopen(x); openReview(); };
  $('log').showModal(); $('log').scrollTop = 0; list.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' });
}
// The 2D board has one look, so there only Classic is offered. The 3D choice is kept for when the player goes back.
function showStyles() {
  const flat = view.only2d || opt.view === '2d', list = flat ? [STYLE2D] : STYLES;
  $('styleT').textContent = `${flat ? '2D' : '3D'} pieces and board`;
  $('styles').innerHTML = list.map(t => `<label${flat ? ' class="full"' : ''}><input type="radio" name="style" value="${t.id}"><span>${t.name}<small>${t.note}</small></span></label>`).join('');
  choose1('style', flat ? STYLE2D.id : opt.style);
}
// Sound: one switch for everything (also at the top of the menu), the volume, and a switch for each kind of sound.
const KINDS = ['piece', 'check', 'end'], SAMPLE = { piece: 'move', check: 'check', end: 'win' };
function showSound() {
  $('sfx').checked = opt.sound; $('sfxMore').hidden = !opt.sound; $('vol').value = opt.volume; $('volN').textContent = `${opt.volume}%`;
  for (const k of KINDS) $('sfx-' + k).checked = opt.sfx[k] !== false;
  $('muteB').setAttribute('aria-pressed', opt.sound); $('muteB').title = opt.sound ? 'Turn sound off' : 'Turn sound on';
  setSound({ sound: opt.sound, volume: opt.volume, ...Object.fromEntries(KINDS.map(k => [k, opt.sfx[k] !== false])) });
}
$('muteB').onclick = () => { opt.sound = !opt.sound; showSound(); sound('move'); save(); };
$('vol').oninput = () => { opt.volume = +$('vol').value; showSound(); };
$('vol').onchange = () => { sound('move'); save(); };
function openSettings() {
  document.querySelector('[name=view][value="3d"]').disabled = !!view.only2d;
  choose1('view', view.only2d ? '2d' : opt.view); showStyles(); choose1('theme', opt.theme); showSound(); $('coach').checked = opt.coach; $('spin').checked = opt.spin;
const played = [...LEVELS, ...KINGDOM_LEVELS].filter(l => stats[l.id]); $('recordT').hidden = !played.length; $('record0').hidden = !!played.length;
  $('record').innerHTML = played.map(l => `<tr><th scope="row">${isKingdom(l.id) ? 'Kingdom ' : ''}${label(l.id)}</th>${stats[l.id].map(x => `<td>${+x}</td>`).join('')}</tr>`).join('');
  settings.showModal(); settings.scrollTop = 0;
}
$('tcs').innerHTML = TCS.map(t => `<label><input type="radio" name="tc" value="${t.id}"><span>${t.base ? (t.inc ? `${t.base} | ${t.inc}` : `${t.base} min`) : 'None'}</span></label>`).join('');
$('themes').innerHTML = THEMES.map(t => `<label><input type="radio" name="theme" value="${t.id}"><span><i style="background:conic-gradient(${t.dark} 25%,${t.light} 0 50%,${t.dark} 0 75%,${t.light} 0)"></i>${t.name}</span></label>`).join('');
menu.addEventListener('change', e => { if (e.target.name === 'engine' && e.target.value === 'kingdom') wakeKingdom(); menuNotes(); });
$('elo').oninput = showLevel;
for (const [id, by] of [['eloLo', -1], ['eloHi', 1]]) $(id).onclick = () => { $('elo').value = +$('elo').value + by; showLevel(); };
settings.addEventListener('change', e => { // settings apply at once
  if (e.target === $('vol')) return;
  opt.sound = $('sfx').checked; for (const k of KINDS) opt.sfx[k] = $('sfx-' + k).checked;
  opt.coach = $('coach').checked; opt.spin = $('spin').checked; if (!view.only2d) opt.view = chosen('view'); if (e.target.name === 'style' && e.target.value !== STYLE2D.id) opt.style = e.target.value; opt.theme = chosen('theme');
  if (e.target.name === 'view') showStyles();
  showSound(); if (e.target.checked && e.target.id.startsWith('sfx')) sound(SAMPLE[e.target.id.slice(4)] || 'move');
  look(); face(); if (picked >= 0) select(picked); else refresh(); save();
});
$('menuB').onclick = $('endMenu').onclick = openMenu; $('setB').onclick = openSettings; $('setX').onclick = $('setBack').onclick = () => settings.close();
// The dialog that asks before something can't be taken back. yes: what its button does.
let yes = null;
function ask(title, text, button, then, draw = false) {
  $('aT').textContent = title; $('aS').textContent = text; $('askYes').textContent = button; $('askDraw').hidden = !draw; yes = then; $('ask').showModal();
}
$('play').onclick = () => (inPlay() ? ask('Start a new game?', 'This ends the game you’re playing now, and you can’t get it back.', 'Start new game', newGame) : newGame());
const newGame = () => { opt.seen = true; standIn = 0; opt.level = levels()[+$('elo').value].id; opt.engine = chosen('engine') || 'standard'; opt.foe = +chosen('foe') === FRIEND ? FRIEND : opt.engine === 'kingdom' ? KINGDOM + opt.level : opt.level; opt.tc = chosen('tc') || 'none'; opt.side = chosen('side') || 'w'; opt.shuffle = !!+chosen('setup'); menu.close(); start(); };
$('resume').onclick = $('menuX').onclick = () => menu.close();
$('learn').onclick = $('helloB').onclick = () => { menu.close(); startLesson(0); };
$('rulesM').onclick = showRules; $('rulesX').onclick = $('rulesBack').onclick = () => $('rules').close();
$('undo').onclick = undo; $('back').onclick = undo; $('tip').onclick = help; $('again').onclick = start; $('copy').onclick = $('logCopy').onclick = copyMoves; $('live1').onclick = () => live();
$('logB').onclick = openLog; $('logBack').onclick = () => $('log').close();
$('viewB').onclick = () => { opt.view = opt.view === '2d' ? '3d' : '2d'; look(); drawPlayers(); if (picked >= 0) view.lift(picked); save(); };
$('drawB').onclick = () => { drawing = !drawing; clear(); pickPre(-1); refresh(); };
$('turnB').onclick = () => { swapped = !swapped; clear(); face(); refresh(); save(); };
$('prev').onclick = () => lookAt(now() - 1); $('fwd').onclick = () => lookAt(now() + 1);
$('revB').onclick = openReview; $('revBack').onclick = $('revStop').onclick = () => reviewPage.close(); $('revGo').onclick = () => { rv.to = looking < 0 ? 1 : looking; reviewPage.close(); };
// Closing the page leaves the review, unless the player goes on to the moves.
reviewPage.addEventListener('close', () => { if (!rv) return; if (rv.to >= 0) { const i = rv.to; rv.to = -1; return reviewAt(i); } leaveReview(); showEnd(true); layout(); });
$('revGraph').onclick = e => { const r = $('revGraph').getBoundingClientRect(); rv.to = e.detail ? Math.max(0, Math.min(past.length, Math.round((e.clientX - r.left) / r.width * past.length))) : 1; reviewPage.close(); }; // from the keyboard: the first move
$('revPrev').onclick = () => reviewAt(looking - 1); $('revFwd').onclick = () => reviewAt(looking + 1); $('revNext').onclick = () => { const i = nextBig(); if (i > 0) reviewAt(i); }; $('revSum').onclick = openReview;
$('revTry').onclick = startTrial; $('tryShow').onclick = showBest; $('tryEnd').onclick = endTrial;
$('quit').onclick = () => {
  if (over || !past.length) return;
  const resign = () => giveUp(solo() ? -me : -g.turn, 'resign');
  if (solo()) ask('Resign this game?', 'The computer wins, and it goes on your record.', 'Resign', resign);
  else ask('End this game?', `If ${SIDE[g.turn]} resigns, ${SIDE[-g.turn]} wins.`, `${SIDE[g.turn]} resigns`, resign, true);
};
$('askNo').onclick = () => { $('ask').close(); if (menu.open) menu.close(); };
$('askYes').onclick = () => { $('ask').close(); yes(); };
$('askDraw').onclick = () => { $('ask').close(); giveUp(0, 'agreed'); };
$('leave').onclick = () => { leaveLesson(); if (!opt.seen) openMenu(); }; $('reset').onclick = () => startLesson(lesson);
$('next').onclick = () => { if (lesson + 1 < LESSONS.length) return startLesson(lesson + 1); opt.seen = true; leaveLesson(); save(); openMenu(); };
for (const d of document.querySelectorAll('dialog')) d.addEventListener('click', e => { // a tap outside closes it
  const r = d.getBoundingClientRect(), out = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  if (e.target === d && out && d !== promoDialog) d.close();
});
for (const b of promoDialog.querySelectorAll('button[value]')) b.onclick = e => {
  e.preventDefault(); // the tap that moved the pawn can also click the button that has just opened under the finger
  if (performance.now() - asked > 350) promoDialog.close(b.value);
};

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
// The piece in hand and where it may go: for the move being played, or for a premove.
const inHand = () => trial ? (trial.busy || trial.right ? -1 : picked) : canPremove() ? prePick : busy || looking >= 0 ? -1 : picked;
const wants = s => (canPremove() ? preTargets : targets).some(t => t.s === s);
const mayPick = s => trial ? s >= 0 && !trial.busy && !trial.right && trial.g.b[s] * trial.g.turn > 0 : s >= 0 && looking < 0 && !over && (canPremove() ? planned().b[s] * me > 0 : !busy && human() && g.b[s] * g.turn > 0);
cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  const ink = !rv && (e.button === 2 || (drawing && !e.button));
  if ((e.button && !ink) || down) return; const s = view.pick(e.clientX, e.clientY, ink ? undefined : wants);
  cursor = -1; down = { id: e.pointerId, x: e.clientX, y: e.clientY, s, to: s, drag: false, ink, right: e.button === 2 }; cv.setPointerCapture(e.pointerId);
  if (!ink) wipe(); // any plain click or tap on the board clears the drawing
  if (!ink && mayPick(s) && s !== inHand() && !wants(s)) { if (canPremove()) premoveTap(s); else select(s); down.fresh = true; }
});
cv.addEventListener('pointermove', e => {
  if (!down) { if (e.pointerType === 'mouse') { const s = view.pick(e.clientX, e.clientY, wants); cv.style.cursor = drawing ? 'crosshair' : s >= 0 && (mayPick(s) || (inHand() >= 0 && wants(s))) ? 'pointer' : ''; } return; }
  if (e.pointerId !== down.id) return;
  if (down.ink) { // the arrow follows the finger
    const t = view.pick(e.clientX, e.clientY); if (t === down.to || down.s < 0) return; down.to = t;
    return view.plan(t >= 0 && t !== down.s ? [...arrows(), [down.s, t]] : arrows(), spots());
  }
  const h = inHand(); if (h < 0 || down.s !== h) return;
  if (!down.drag && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 10) down.drag = true;
  if (down.drag) view.drag(e.clientX, e.clientY);
});
cv.addEventListener('pointerup', e => {
  if (!down || e.pointerId !== down.id) return; const d = down; down = null;
  if (d.ink) {
    const t = view.pick(e.clientX, e.clientY);
    if (d.s < 0 || t < 0) return view.plan(arrows(), spots());
    return d.right && t === d.s && pre.length ? cancelPre() : draw(d.s, t); // a right click cancels premoves first
  }
  if (!d.drag) { if (!d.fresh) tap(d.s); return; }
  const h = inHand(); if (h < 0 || h !== d.s) return;
  view.lift(h);
  if (!canPremove()) { const t = nearest(targets.map(t => t.s), e); return t >= 0 ? attempt(h, t) : refresh(); }
  // Dropping a premove on one of your own pieces means: take back there if it gets captured.
  const t = nearest([h, ...E.reach(planned(), h, me, true)], e); if (t >= 0 && t !== h) addPremove(h, t); else refresh();
});
cv.addEventListener('pointercancel', () => { const d = down; down = null; if (d?.ink) view.plan(arrows(), spots()); else if (inHand() >= 0) view.lift(inHand()); });
const cell = () => { const a = view.screen(0), b = view.screen(1); return Math.hypot(a[0] - b[0], a[1] - b[1]); };
// When dropping a dragged piece, take the nearest allowed square.
function nearest(list, { clientX: x, clientY: y }) { let best = -1, near = cell() * .75; for (const s of list) { const [a, b] = view.screen(s), d = Math.hypot(a - x, b - y); if (d < near) { near = d; best = s; } } return best; }
addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
  if (rv && !trial && (step || e.key === 'Escape')) { // in the review, the arrow keys go through the moves
    e.preventDefault(); return step ? void reviewAt(e.key === 'ArrowUp' ? 0 : e.key === 'ArrowDown' ? past.length : looking + step[0]) : openReview();
  }
  if (trial && e.key === 'Escape') return endTrial();
  if (step) {
    e.preventDefault(); cv.focus();
    const k = upside ? -1 : 1, x = cursor < 0 ? 4 : E.X(cursor) + k * step[0], y = cursor < 0 ? (upside ? 6 : 1) : E.Y(cursor) + k * step[1];
    cursor = E.at(Math.max(0, Math.min(W - 1, x)), Math.max(0, Math.min(H - 1, y))); const p = (canPremove() ? planned() : cur()).b[cursor];
    refresh($('say').classList.contains('alert') ? $('say').textContent : '');
    $('live').textContent = `${E.name(cursor)}, ${p ? SIDE[Math.sign(p)] + ' ' + pieceName(p) : 'empty'}${wants(cursor) ? ', you can move here' : ''}`;
  } else if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === cv) { e.preventDefault(); tap(cursor); }
  else if (e.key === 'Escape') { if (looking >= 0) return live(); clear(); dropPre(); wipe(); refresh(); } else if (e.key === 'u') undo(); else if (e.key === 'h') help(); else if (e.key === 'f' && lesson < 0) $('turnB').click(); else if (e.key === '[') lookAt(now() - 1); else if (e.key === ']') lookAt(now() + 1);
});

// ---------- layout ----------
$('coords').innerHTML = [...'abcdefghij'].map(c => `<span>${c}</span>`).join('') + [...'12345678'].map(c => `<span>${c}</span>`).join('');
// How far the board reaches on screen, from the heads of the far pieces to the near rim.
const edges = () => view.flatView() ? [view.screenAt(0, -H / 2)[1], view.screenAt(0, H / 2)[1]] : [Math.min(view.screenAt(0, -H / 2 - .4)[1], view.screenAt(0, .5 - H / 2, 1.75)[1]), view.screenAt(0, H / 2 + .5)[1]];
function layout() {
  // Side by side when the window is wide (small phones on their side count too), stacked when it is tall. An open
  // foldable is nearly square: the two sums are the size of a square each way, and the bigger board wins.
  const w = innerWidth, h = innerHeight, wide = w > h * 1.15 && (h <= 480 ? w > 480 : w > 720 && (w - 394) / 10.9 > (h - 170) / 9.3 * .9), short = h <= 480, ended = document.body.classList.contains('ended'), compact = !wide && h < w * .83 + (ended ? 340 : 270);
  const plTop = $('plTop'), plBot = $('plBot'), on = (name, v) => document.body.classList.toggle(name, v);
  on('wide', wide); on('short', wide && short); on('slim', wide && w <= 720); on('compact', compact); on('tiny', compact && h < 380); on('timed', !!clock); on('tight', false); on('roomy', !wide && h > w * 1.9);
  if (wide) on('tight', $('side').scrollHeight > $('side').clientHeight + 1);
  const top = $('top').getBoundingClientRect().bottom, bar = $('bar').getBoundingClientRect().top;
  if (wide) {
    const m = short ? 10 : 24;
    plTop.style.top = plBot.style.top = '';
    view.fit({ l: short ? 24 : 30, r: $('side').getBoundingClientRect().left - (short ? 10 : 24), t: m, b: h - m });
  } else if (lesson >= 0) view.fit({ l: 0, r: w, t: top + 8, b: bar - 8 });
  else if (compact) {
    const strip = plTop.offsetHeight; plTop.style.top = plBot.style.top = Math.round(top + 5) + 'px';
    view.fit({ l: 0, r: w, t: top + (strip ? strip + 5 : 0) + 6, b: bar - 6 });
  } else {
    const strip = plTop.offsetHeight || 42, gap = 8;
    view.fit({ l: 0, r: w, t: top + gap + strip + 6, b: bar - gap - strip - 6 }); const [a, z] = edges();
    plTop.style.top = Math.round(Math.max(top + gap, a - 6 - strip)) + 'px'; plBot.style.top = Math.round(z + 6) + 'px';
  }
  const c = cell(), k = upside ? -1 : 1, labels = $('coords').children, flat = view.flatView(), t = theme(opt.theme), rim = wide || opt.style === 'classic', fs = Math.max(wide && !flat ? 11 : 10, Math.min(flat ? 18 : 15, c * (flat ? .22 : .3)));
  on('inner', !rim && !flat); // where the numbers go in 3D: on the rim, or inside the squares when a phone cuts the rim off
  for (let i = 0; i < labels.length; i++) {
    const st = labels[i].style; st.color = flat ? ((i < W ? i + (upside ? H - 1 : 0) : i - W + (upside ? W - 1 : 0)) & 1 ? t.dark : t.light) : ''; st.textShadow = flat ? 'none' : ''; st.opacity = flat ? 1 : '';
    if (flat) { // on the 2D board: letters in the bottom right corner of the squares, numbers in the top left, each in the colour of the other squares
      st.fontSize = fs + 'px'; const pad = c * .05, [x, y] = i < W ? view.screenAt(k * (i - (W - 1) / 2) + .5, H / 2) : view.screenAt(-W / 2, k * ((H - 1) / 2 - (i - W)) - .5);
      st.transform = i < W ? `translate(${Math.round(x - pad - labels[i].offsetWidth)}px,${Math.round(y - pad * .6 - labels[i].offsetHeight)}px)` : `translate(${Math.round(x + pad)}px,${Math.round(y + pad)}px)`;
      continue;
    }
    const [x, y] = i < W ? view.screenAt(k * (i - (W - 1) / 2), H / 2 + .32) : rim ? view.screenAt(-W / 2 - .3, k * ((H - 1) / 2 - (i - W))) : view.screenAt(-W / 2 + .13, k * ((H - 1) / 2 - (i - W)) - .34);
    labels[i].style.fontSize = fs + 'px'; labels[i].style.transform = `translate(${Math.round(x - labels[i].offsetWidth / 2)}px,${Math.round(y - labels[i].offsetHeight / 2)}px)`;
  }
}
addEventListener('resize', layout); new ResizeObserver(layout).observe($('top')); new ResizeObserver(layout).observe($('bar')); document.fonts?.ready.then(layout); document.fonts?.addEventListener?.('loadingdone', layout);

updates($('upd'), layout);

// ---------- boot: pick up where this player left off ----------
showSound(); loadSounds(); look();
if (saved.game?.b?.length === S) {
  g = { ...saved.game, b: Int8Array.from(saved.game.b) }; me = solo() && saved.me === -1 ? -1 : 1; swapped = !!saved.swapped; counted = !!saved.counted;
  const back = g.start && g.uci ? retrace(g) : null; if (back) ({ past, last } = back); else begin(g);
  face(); view.setBoard(g.b);
  if (saved.clock) clock = { ...saved.clock, since: performance.now() }; // the clock pauses while the game is closed
  refresh('Welcome back. Your game is still here.'); layout(); if (!human()) computer();
} else { view.setBoard(g.b); refresh(); layout(); openMenu(); }
window.FF = { view, review: openReview, rev: () => rv && { ...rv, looking, trial }, tap, E, state: () => ({ g, lesson, over, busy, picked, past: past.length, targets }), set: fen => { opt.side = 'w'; start(); g = begin(E.fromFEN(fen)); drawn = ''; view.setBoard(g.b); refresh(); }, pgn, look: lookAt, me: () => me, upside: () => upside, clock: () => clock && { left: { 1: timeLeft(1), '-1': timeLeft(-1) }, run: clock.run }, pre: () => pre, plan: () => ({ arrows: arrows(), spots: spots(), drawing }), strong: () => strong, setTime: (side, ms) => { clock.left[side] = ms + (clock.run === side ? performance.now() - clock.since : 0); } };
