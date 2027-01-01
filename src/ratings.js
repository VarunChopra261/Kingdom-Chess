// How good each move was, for the Game Review. Only the rules are here: no engine and no drawing, so the tests can check them.
// A move is rated by how much winning chance it gave away. A winning chance goes from 0 (lost) to 1 (won), and .5 is level.
import { game as E, P, K, from, to, promo } from './rules.js';
import { VALUE } from './ai.js';

export const KINDS = [
  { id: 'brilliant', name: 'Brilliant' }, { id: 'great', name: 'Great' }, { id: 'best', name: 'Best' }, { id: 'excellent', name: 'Excellent' }, { id: 'good', name: 'Good' },
  { id: 'inaccuracy', name: 'Inaccuracy' }, { id: 'mistake', name: 'Mistake' }, { id: 'miss', name: 'Miss' }, { id: 'blunder', name: 'Blunder' },
];
export const BAD = ['inaccuracy', 'mistake', 'miss', 'blunder']; // the player may try these again
export const BIG = ['brilliant', 'great', 'mistake', 'miss', 'blunder']; // the moments that Next stops at
export const ONLY = .15, TURN = .10; // how much worse every other move must be for a Great one: as the only good move, or when it turns the game around
export const EASY = .9; // with another move this good, the player was winning easily anyway

// The winning chance of the side to move, from an engine's score: hundredths of a pawn, or mate, the number of half moves
// to checkmate (negative when the side to move is the one being mated).
export const chance = ({ score = 0, mate = 0 }) => mate ? (mate > 0 ? 1 : 0) : 1 / (1 + Math.exp(-.00368 * score));

// The rating from the chance given away alone.
const near = 1e-9; // so that .30 - .20 counts as .10
export const byLoss = loss => loss < .0005 ? 'best' : loss <= .02 + near ? 'excellent' : loss <= .05 + near ? 'good' : loss <= .1 + near ? 'inaccuracy' : loss <= .2 + near ? 'mistake' : 'blunder';

// Could this move be Brilliant or Great? If so, the chance that another move must reach to rule it out, which is how far the engine has to
// look for a second-best move. Otherwise null. All chances are the player's own.
// loss: given away by this move. after: once it is played. prev: before the opponent's last move, or null. sac: gives up a piece.
// recapture: takes back where the opponent has just captured. prize: simply wins a piece that was there to take, which is Great only when it turns
// the game around. again: goes back to an earlier position, as when both sides repeat moves. choices: how many legal moves there were.
export function bar({ loss, after, prev = null, sac = 0, recapture = false, prize = false, again = false, choices = 2 }) {
  if (loss > .02 + near || choices < 2 || again) return null;
  if (sac && after >= .5) return EASY;
  const turned = turns(prev, after); if (recapture || after < .35 || (prize && !turned)) return null;
  return after - (turned ? TURN : ONLY);
}
export const turns = (prev, after) => prev != null && prev <= .5 && after >= .6 && after - prev >= .15; // from level or worse to clearly better
// slip: what the opponent's last move gave away. second: the chance after the second-best move, or null if nobody looked.
export function rate(x) {
  const { loss, after, prev = null, slip = 0, sac = 0, second = null } = x;
  if (second != null && bar(x) != null) {
    if (sac && after >= .5 && second < EASY) return 'brilliant';
    const b = bar({ ...x, sac: 0 }); if (b != null && second <= b + near) return 'great';
  }
  // A miss: the opponent slipped, this move gives the chance back, and the player is about where they were before.
  if (slip > .1 + near && loss > .1 + near && prev != null && after >= prev - .05 - near) return 'miss';
  return byLoss(loss);
}

// ---------- sacrifices ----------
const worth = p => VALUE[Math.abs(p)], cost = (b, m) => Math.abs(b[from(m)]) === K ? 9999 : worth(b[from(m)]);
const takes = (st, side, s) => E.gen(st, side, true).filter(m => (s == null ? st.b[to(m)] : to(m) === s) && !E.inCheck(E.make(st, m, side).b, side));
// What a side wins by capturing on square s, when both sides go on taking there, cheapest piece first, for as long as it pays.
function gain(st, side, s) {
  const ms = takes(st, side, s); if (!ms.length || !st.b[s]) return 0;
  const m = ms.reduce((x, y) => cost(st.b, y) < cost(st.b, x) ? y : x);
  return Math.max(0, worth(st.b[s]) - gain(E.make(st, m, side), -side, s));
}
// What a capture wins once the other side has taken back. 0 for a move that captures nothing.
export const wins = (g, m, side = g.turn) => { const t = g.b[E.takenAt(m, side)]; return t ? worth(t) - gain(E.make(g, m, side), -side, to(m)) : 0; };
// The biggest piece the opponent can win after move m, less what m itself captured. Pawns don't count as pieces.
function risk(g, m) {
  const n = E.make(g, m, g.turn); let most = 0, piece = 0, at = -1;
  for (const x of takes(n, -g.turn)) {
    const t = n.b[to(x)], v = Math.abs(t) === P || (promo(m) && to(x) === to(m)) ? 0 : wins(n, x, -g.turn);
    if (v > most) { most = v; piece = Math.abs(t); at = to(x); }
  }
  return { net: most - (n.taken ? worth(n.taken) : 0), piece, at };
}
export const REAL = 150; // less than this is a fair trade
// The piece that move m gives up, or 0. A piece that no move could save wasn't given up, and one that the opponent could already
// have taken a move ago isn't given up again. before: the position before the opponent's last move, or null.
export function sacrifice(g, m, before = null) {
  const r = risk(g, m); if (r.net < REAL) return 0;
  if (before && from(m) !== r.at && before.b[r.at] === g.b[r.at] && takes(before, before.turn, r.at).some(x => wins(before, x) >= REAL)) return 0;
  return E.legal(g, g.turn).some(x => x !== m && risk(g, x).net <= r.net - REAL) ? r.piece : 0;
}
// Takes back on the square where the opponent's last move captured.
export const isRecapture = (g, m, before) => !!before && !!before.taken && to(m) === before.to && !!g.b[to(m)];

// ---------- the score for a whole game ----------
// From 0 to 100, for one side's moves: each move's score falls quickly with the chance it gave away. The harmonic mean
// makes one terrible move count, and the plain mean keeps it from deciding everything. null when the side never moved.
export function accuracy(losses) {
  if (!losses.length) return null;
  const each = losses.map(l => Math.max(1, Math.min(100, 103.1668 * Math.exp(-4.354 * l) - 3.1669)));
  const mean = each.reduce((a, b) => a + b) / each.length, harmonic = each.length / each.reduce((a, b) => a + 1 / b, 0);
  return Math.round((mean + harmonic) / 2);
}
