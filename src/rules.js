// Rules of Fourfold Chess. No drawing code here, so it runs in the page, in a worker and in tests.
//
// A normal chessboard's 64 squares, folded into four dimensions:
//   x: 0-3 column, y: 0-3 row, w: 0 day / 1 night, z: 0 land / 1 sky
// square = x + 4y + 16w + 32z

export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6;
export const NAMES = ['', 'Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King'];
export const QUIET_LIMIT = 40; // 20 turns each without a capture ends the game

export const sq = (x, y, w, z) => x + 4 * y + 16 * w + 32 * z;
export const xywz = s => [s & 3, (s >> 2) & 3, (s >> 4) & 1, s >> 5];
// Same square on a neighbouring board: flip day/night, or flip land/sky. Every piece can do it except the king.
export const jumps = s => [s ^ 16, s ^ 32];

const STRAIGHT = [[1, 0], [-1, 0], [0, 1], [0, -1]], DIAGONAL = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const LEAP = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];
const DIRS = { [P]: STRAIGHT, [N]: LEAP, [B]: DIAGONAL, [R]: STRAIGHT, [Q]: [...STRAIGHT, ...DIAGONAL], [K]: [...STRAIGHT, ...DIAGONAL] };
const SLIDES = { [B]: true, [R]: true, [Q]: true };

// RAYS[piece][square] = list of rays, each a list of squares in order.
const RAYS = {};
for (const p of [P, N, B, R, Q, K]) {
  RAYS[p] = Array.from({ length: 64 }, (_, s) => {
    const [x, y, w, z] = xywz(s), out = p === K ? [] : jumps(s).map(j => [j]);
    for (const [dx, dy] of DIRS[p]) {
      const ray = [];
      for (let i = 1; i <= (SLIDES[p] ? 3 : 1); i++) {
        const a = x + dx * i, b = y + dy * i;
        if (a < 0 || a > 3 || b < 0 || b > 3) break;
        ray.push(sq(a, b, w, z));
      }
      if (ray.length) out.push(ray);
    }
    return out;
  });
}

// Coral (side 1) starts on Land, Ivory (side -1) starts in the Sky.
// The back row is chess's own R N B Q K B N R, folded in half: Q-side in Day, K-side in Night.
export function newGame(full = false) {
  const b = new Int8Array(64), back = [[R, N, B, Q], [K, B, N, R]];
  for (let w = 0; w < 2; w++) for (let x = 0; x < 4; x++) {
    b[sq(x, 0, w, 0)] = back[w][x];
    b[sq(x, 3, w, 1)] = -back[w][x];
    if (full) { b[sq(x, 1, w, 0)] = P; b[sq(x, 2, w, 1)] = -P; }
  }
  return { b, turn: 1, quiet: 0 };
}

export function movesFrom(b, s) {
  const p = b[s], me = Math.sign(p), out = [];
  if (!p) return out;
  for (const ray of RAYS[Math.abs(p)][s]) for (const t of ray) {
    if (b[t] * me > 0) break;
    out.push(t);
    if (b[t]) break;
  }
  return out;
}

export function allMoves(b, side) {
  const out = [];
  for (let s = 0; s < 64; s++) if (b[s] * side > 0) for (const t of movesFrom(b, s)) out.push([s, t]);
  return out;
}

export const attackers = (b, s, by) => allMoves(b, by).filter(m => m[1] === s).map(m => m[0]);
export const kingAt = (b, side) => b.indexOf(K * side);
export const inDanger = (g, side) => { const k = kingAt(g.b, side); return k >= 0 && attackers(g.b, k, -side).length > 0; };
export const count = (b, side) => b.reduce((n, p) => n + (p * side > 0), 0);

export function play(g, [from, to]) {
  const b = g.b.slice(), taken = b[to];
  b[to] = b[from]; b[from] = 0;
  return { b, turn: -g.turn, quiet: taken ? 0 : g.quiet + 1, taken };
}

// null while the game goes on; otherwise { winner: 1, -1 or 0, why: 'king' | 'count' }
export function result(g) {
  if (kingAt(g.b, 1) < 0) return { winner: -1, why: 'king' };
  if (kingAt(g.b, -1) < 0) return { winner: 1, why: 'king' };
  if (g.quiet >= QUIET_LIMIT || !allMoves(g.b, g.turn).length) return { winner: Math.sign(count(g.b, 1) - count(g.b, -1)), why: 'count' };
  return null;
}
