// Looks over a finished game for the Game Review: asks an engine about every position, then rates every move.
// It asks through judge.look(start, moves, ms), which answers { move, score, mate } for the side to move, so any engine can do it.
import { game as E, to } from './rules.js';
import { chance, rate, bar, byLoss, sacrifice, isRecapture, wins, turns, REAL, accuracy } from './ratings.js';
import { remark } from './remarks.js';

export const VERSION = 1; // of what is saved with a game. Older reviews are made again.
export class Stopped extends Error {}
const DRAW = { score: 0, mate: 0, move: null }, LOST = { score: 0, mate: -1, move: null };

// past: as in game.js, { g, san } for every move, and g the final position. who: the players, { 1: White, '-1': Black }, as in remarks.js.
// judge: { look, quick }, quick being the shortest useful search in ms. going: false once the player has left. progress: told how far it is, 0 to 1.
// Gives { v, line: White's chance in every position, rows: one for each move, [White's, Black's accuracy] }.
export async function analyse({ past, g, who, judge, going = () => true, progress = () => {} }) {
  const at = [...past.map(e => e.g), g], n = past.length, { start, uci } = g, played = uci.map((t, i) => E.fromUci(at[i], t));
  const each = Math.max(100, Math.min(250, 15000 / (n + 1)));
  const look = async (moves, ms) => {
    if (!going()) throw new Stopped(); const r = await judge.look(start, moves, ms); if (!going()) throw new Stopped();
    if (!r) throw new Error('the engine gave no answer'); return r;
  };
  // The position after one more move, for the player who made it.
  const then = async (i, m, ms) => { const p = E.play(at[i], m), r = ended(p) || await look([...uci.slice(0, i), E.uci(m)], ms); return 1 - chance(r); };

  // First every position, from the last to the first: what the engine learns about a position helps it judge the one before.
  const seen = [];
  for (let i = n; i >= 0; i--) { seen[i] = ended(at[i]) || await look(uci.slice(0, i), each); progress((n - i + 1) / (n + 1) * .6); }

  const rows = [];
  for (let i = 0; i < n; i++) {
    const p = at[i], m = played[i], moves = E.legal(p, p.turn), best = E.fromUci(p, seen[i].move || '') ?? m, after = 1 - chance(seen[i + 1]);
    let loss = best === m ? 0 : Math.max(0, chance(seen[i]) - after);
    // Check what looks like a worse move again, comparing it with the best one from the same distance.
    if (loss > .02) loss = Math.max(0, Math.min(loss, await then(i, best, each) - after));
    if (byLoss(loss) === 'best') loss = 0;
    const x = { loss, after, prev: i ? 1 - chance(seen[i - 1]) : null, slip: i ? rows[i - 1].loss : 0, choices: moves.length, again: p.keys.includes(at[i + 1].keys.at(-1)), prize: wins(p, m) >= REAL, recapture: i > 0 && isRecapture(p, m, { to: to(played[i - 1]), taken: past[i - 1].taken }) };
    if (loss <= .02 && after >= .5) x.sac = sacrifice(p, m, i ? at[i - 1] : null);
    const floor = bar(x); if (floor != null && floor > 0) x.second = await runnerUp(i, m, floor, moves);
    const kind = rate(x), reply = seen[i + 1].move ? E.fromUci(at[i + 1], seen[i + 1].move) : null;
    const text = remark({ g: p, m, kind, who: who[p.turn], foe: who[-p.turn], best, reply, before: seen[i], after: seen[i + 1], chance: after, sac: x.sac, turned: turns(x.prev, after) });
    rows.push({ kind, loss: +loss.toFixed(4), top: +(after + loss).toFixed(4), best: loss ? E.uci(best) : null, text });
    progress(.6 + (i + 1) / n * .4);
  }
  // The chance after the second-best move. Any other move that reaches floor settles it, so most searches end early.
  async function runnerUp(i, m, floor, moves) {
    let most = 0; const tried = [];
    for (const o of moves) {
      if (o === m) continue;
      const v = await then(i, o, judge.quick); if (v < floor) { tried.push([v, o]); continue; }
      const sure = await then(i, o, each * .5); if (sure >= floor) return sure; most = Math.max(most, sure);
    }
    // None did at a glance, so give the three best a proper look.
    for (const [, o] of tried.sort((a, b) => b[0] - a[0]).slice(0, 3)) { most = Math.max(most, await then(i, o, each * .5)); if (most >= floor) break; }
    return most;
  }
  const white = at.map((p, i) => +(p.turn > 0 ? chance(seen[i]) : 1 - chance(seen[i])).toFixed(3));
  return { v: VERSION, line: white, rows, accuracy: [1, -1].map(side => accuracy(rows.filter((_, i) => at[i].turn === side).map(r => r.loss))) };
}
// What a finished position is worth to the side to move, or null if the game goes on from it.
const ended = p => { const r = E.result(p); return !r ? null : r.winner ? LOST : DRAW; };

// Rates a move the player tries instead. row: the rating of the move they played there.
export async function tryOut({ g, uci, m, row, who, judge, ms = 300 }) {
  const n = E.play(g, m), best = E.fromUci(g, row.best || ''), right = m === best;
  const r = ended(n) || await judge.look(g.start, [...uci, E.uci(m)], ms); if (!r) throw new Error('the engine gave no answer');
  const after = 1 - chance(r), loss = right ? 0 : Math.max(0, row.top - after), kind = byLoss(loss);
  return { kind, loss, right, text: remark({ g, m, kind, who: who[g.turn], foe: who[-g.turn], best, reply: r.move ? E.fromUci(n, r.move) : null, after: r, chance: after }) };
}
