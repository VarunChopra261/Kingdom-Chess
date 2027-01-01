// Computer player: alpha-beta search with captures followed to the end, deepening until its time is up.
import { game as E, P, N, B, R, Q, K, U, D, from, to, promo } from './rules.js';

const { W, H, S } = E;
export const VALUE = [0, 100, 300, 320, 500, 900, 0, 800, 850], MATE = 100000;
const near = Array.from({ length: S }, (_, s) => { const x = s % W, y = (s / W) | 0; return 7 - Math.abs(x - (W - 1) / 2) - Math.abs(y - (H - 1) / 2); });

// Material, plus small bonuses: pieces near the middle, pawns that have advanced, a king that stays home early on.
function evaluate(b, side) {
  let v = 0, heavy = 0;
  for (let s = 0; s < S; s++) { const a = Math.abs(b[s]); if (a === Q || a === U || a === D || a === R) heavy++; }
  for (let s = 0; s < S; s++) {
    const p = b[s]; if (!p) continue;
    const a = p > 0 ? p : -p, c = p > 0 ? 1 : -1, y = (s / W) | 0, ahead = c > 0 ? y - 1 : H - 2 - y;
    let w = VALUE[a];
    if (a === P) w += ahead * ahead * 3 + (near[s] > 4 ? 6 : 0);
    else if (a === K) w -= heavy > 4 ? near[s] * 6 : -near[s] * 3;
    else if (a === N || a === U || a === D) w += near[s] * 4;
    else w += near[s] * 2;
    v += c * w;
  }
  return v * side;
}

// Captures of valuable pieces by cheap ones first, then promotions, then the move that worked here last time.
function order(b, moves, killer) {
  return moves.map(m => {
    const t = b[to(m)], k = t ? VALUE[Math.abs(t)] * 10 - VALUE[Math.abs(b[from(m)])] : promo(m) ? VALUE[promo(m)] : m === killer ? 50 : 0;
    return [k, m];
  }).sort((x, y) => y[0] - x[0]).map(x => x[1]);
}

function quiesce(st, side, a, beta, ctx, depth) {
  if ((++ctx.n & 2047) === 0 && performance.now() > ctx.end) throw ctx;
  const stand = evaluate(st.b, side);
  if (stand >= beta || depth > 6) return stand;
  if (stand > a) a = stand;
  for (const m of order(st.b, E.gen(st, side, true), 0)) {
    const n = E.make(st, m, side);
    if (E.inCheck(n.b, side)) continue;
    const v = -quiesce(n, -side, -beta, -a, ctx, depth + 1);
    if (v >= beta) return v;
    if (v > a) a = v;
  }
  return a;
}

function search(st, side, depth, a, beta, ply, ctx) {
  if ((++ctx.n & 2047) === 0 && performance.now() > ctx.end) throw ctx;
  const check = E.inCheck(st.b, side);
  if (depth <= 0 && (!check || depth < -2)) return quiesce(st, side, a, beta, ctx, 0);
  let best = -Infinity, any = false;
  for (const m of order(st.b, E.gen(st, side), ctx.killer[ply])) {
    const n = E.make(st, m, side);
    if (E.inCheck(n.b, side)) continue;
    any = true;
    const v = -search(n, -side, depth - 1, -beta, -a, ply + 1, ctx);
    if (v > best) best = v;
    if (v > a) a = v;
    if (a >= beta) { if (!n.taken) ctx.killer[ply] = m; break; }
  }
  if (!any) return check ? -MATE + ply : 0;
  return best;
}

// opt says how well to play (src/levels.js has the settings for each level). depth: moves to look ahead. noise: how
// far it can misjudge a move, in hundredths of a pawn. slip: how often it plays any safe-looking move. ms: time limit.
export function choose(g, opt, rnd = Math.random) {
  const side = g.turn, root = { b: Int8Array.from(g.b), castle: g.castle, ep: g.ep, kx: g.kx };
  const moves = E.legal(root, side);
  if (moves.length < 2) return moves[0];
  // The easier levels sometimes play any move that doesn't simply lose a piece, so young players can win.
  if (opt.slip && rnd() < opt.slip) {
    const calm = moves.filter(m => { const n = E.make(root, m, side); return !E.attacked(n.b, to(m), -side); });
    if (calm.length) return calm[Math.floor(rnd() * calm.length)];
  }
  return deepen(g, root, moves, opt, rnd)[1];
}
// The best move at full strength and its score for the side to move, for the Game Review: { move, score, mate }, with mate
// in half moves, negative when the side to move is the one being mated.
export function judge(g, ms) {
  const root = { b: Int8Array.from(g.b), castle: g.castle, ep: g.ep, kx: g.kx }, [v, move] = deepen(g, root, E.legal(root, g.turn), { depth: 20, noise: 0, ms }, () => .5);
  return { move, score: v, mate: Math.abs(v) > MATE - 200 ? Math.sign(v) * (MATE - Math.abs(v)) : 0 };
}
// Looks one move further ahead at a time until the time is up. Gives [score, move].
function deepen(g, root, moves, opt, rnd) {
  const side = g.turn, seen = new Set(g.keys || []), ahead = evaluate(root.b, side) > 50;
  const ctx = { n: 0, end: performance.now() + opt.ms, killer: [] };
  let best = [evaluate(root.b, side), moves[0]];
  for (let d = 1; d <= opt.depth; d++) {
    const scored = [];
    let a = -Infinity;
    try {
      for (const m of moves) {
        const n = E.make(root, m, side);
        let v = -search(n, -side, d - 1, -Infinity, opt.noise ? Infinity : -a, 1, ctx);
        if (ahead && seen.has(E.key(n, -side))) v -= 60; // don't repeat positions when winning
        v += (rnd() - .5) * opt.noise;
        if (v > a) a = v;
        scored.push([v, m]);
      }
    } catch (e) { if (e !== ctx) throw e; if (d > 1) break; }
    scored.sort((x, y) => y[0] - x[0]);
    if (scored.length) { best = scored[0]; moves = [...scored.map(x => x[1]), ...moves.filter(m => !scored.some(x => x[1] === m))]; }
    if (scored.length && Math.abs(scored[0][0]) > MATE - 200) break;
  }
  return best;
}
