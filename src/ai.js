// Computer player: alpha-beta search with captures followed to the end.
import { allMoves, QUIET_LIMIT, K } from './rules.js';

const VALUE = [0, 100, 260, 330, 430, 800, 100000], WIN = 90000;
const CENTRE = Array.from({ length: 64 }, (_, s) => { const x = s & 3, y = (s >> 2) & 3; return 6 * ((x === 1 || x === 2) + (y === 1 || y === 2)); });

function evaluate(b, side) {
  let v = 0;
  for (let s = 0; s < 64; s++) if (b[s]) { const p = Math.abs(b[s]); v += Math.sign(b[s]) * (VALUE[p] + (p === K ? 0 : CENTRE[s])); }
  return v * side;
}

const gain = (b, m) => b[m[1]] ? VALUE[Math.abs(b[m[1]])] * 10 - VALUE[Math.abs(b[m[0]])] : -1;
const sorted = (b, ms) => ms.map(m => [gain(b, m), m]).sort((a, c) => c[0] - a[0]).map(a => a[1]);

function search(b, side, depth, alpha, beta, ply, clock) {
  if ((++clock.n & 511) === 0 && performance.now() > clock.end) throw clock;
  let best = -Infinity;
  if (depth <= 0) { best = evaluate(b, side); if (best >= beta || depth < -5) return best; alpha = Math.max(alpha, best); }
  let moves = allMoves(b, side);
  if (depth <= 0) moves = moves.filter(m => b[m[1]]);
  if (!moves.length) return best === -Infinity ? evaluate(b, side) : best;
  for (const [f, t] of sorted(b, moves)) {
    if (Math.abs(b[t]) === K) return WIN - ply;
    const taken = b[t]; b[t] = b[f]; b[f] = 0;
    let v;
    try { v = -search(b, -side, depth - 1, -beta, -alpha, ply + 1, clock); } finally { b[f] = b[t]; b[t] = taken; }
    if (v > best) best = v;
    if (v > alpha) alpha = v;
    if (alpha >= beta) break;
  }
  return best;
}

// level: 0 easy, 1 medium, 2 hard
export const LEVELS = [{ depth: 1, noise: 260, ms: 300 }, { depth: 2, noise: 35, ms: 600 }, { depth: 9, noise: 4, ms: 1100 }];
export function choose(g, level, opt = LEVELS[level], rnd = Math.random) {
  const b = g.b.slice(), side = g.turn, clock = { n: 0, end: performance.now() + opt.ms };
  let moves = sorted(b, allMoves(b, side)), best = moves[0];
  // Taking the king always ends it. Easy sometimes misses, so young players get away with slips.
  const win = moves.find(m => Math.abs(b[m[1]]) === K);
  if (win && !(level === 0 && rnd() < .35)) return win;
  if (win) { moves = moves.filter(m => Math.abs(b[m[1]]) !== K); best = moves[0] || win; }
  const lead = evaluate(b, side);
  for (let d = 1; d <= opt.depth; d++) {
    const scored = []; let a = -Infinity;
    try {
      for (const [f, t] of moves) {
        const taken = b[t]; b[t] = b[f]; b[f] = 0;
        let v;
        try { v = -search(b, -side, d - 1, -Infinity, opt.noise > 10 ? Infinity : -a + 10, 1, clock); } finally { b[f] = b[t]; b[t] = taken; }
        // When ahead, prefer captures as the no-capture limit nears.
        if (!taken && g.quiet > QUIET_LIMIT / 2 && lead < 0) v += g.quiet;
        v += (rnd() - .5) * opt.noise;
        a = Math.max(a, v); scored.push([v, [f, t]]);
      }
    } catch (e) { if (e !== clock) throw e; if (d > 1) break; }
    scored.sort((x, y) => y[0] - x[0]);
    if (scored.length) { best = scored[0][1]; moves = [...scored.map(s => s[1]), ...moves.filter(m => !scored.some(s => s[1] === m))]; }
    if (scored.length && Math.abs(scored[0][0]) > WIN - 100) break;
  }
  return best;
}
