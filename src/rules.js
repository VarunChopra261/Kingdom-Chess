// Rules of Kingdom Chess: normal chess on a 10 by 8 board, with two extra pieces each, the Unicorn and the Dragon.
// The board size comes from Capablanca chess (1920s). No drawing code here, so it runs in the page, a worker and tests.
//
// Squares are numbered x + W * y. x is the file (a = 0), y the rank (White's back rank = 0).
// Pieces are numbers, positive for White and negative for Black.

export const P = 1, N = 2, B = 3, R = 4, Q = 5, K = 6, U = 7, D = 8;
export const NAMES = ['', 'Pawn', 'Knight', 'Bishop', 'Rook', 'Queen', 'King', 'Unicorn', 'Dragon'];
export const HOW = ['',
  'steps forward one square, or two on its first move, and captures one square diagonally forward',
  'jumps in an L: two squares one way, then one to the side',
  'slides diagonally',
  'slides straight',
  'slides straight or diagonally',
  'steps one square any way',
  'slides diagonally like a bishop, or jumps like a knight',
  'slides straight like a rook, or jumps like a knight'];

// A move is one number: from | to << 7 | flag << 14 | promotion piece << 17
export const EP = 1, CASTLE = 2, DOUBLE = 3;
export const from = m => m & 127, to = m => (m >> 7) & 127, flag = m => (m >> 14) & 7, promo = m => m >> 17;
const mv = (f, t, fl = 0, pr = 0) => f | t << 7 | fl << 14 | pr << 17;

// Builds the rules for a board. engine(8, 8, false) is ordinary chess, which the tests use to check the move generator.
export function engine(W = 10, H = 8, extra = true) {
  const S = W * H, X = s => s % W, Y = s => (s / W) | 0, at = (x, y) => x + W * y, on = (x, y) => x >= 0 && x < W && y >= 0 && y < H;
  const KN = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]], OR = [[1, 0], [-1, 0], [0, 1], [0, -1]], DI = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  const jumps = dirs => Array.from({ length: S }, (_, s) => dirs.filter(([a, b]) => on(X(s) + a, Y(s) + b)).map(([a, b]) => at(X(s) + a, Y(s) + b)));
  const rays = dirs => Array.from({ length: S }, (_, s) => dirs.map(([a, b]) => { const r = []; for (let x = X(s) + a, y = Y(s) + b; on(x, y); x += a, y += b) r.push(at(x, y)); return r; }).filter(r => r.length));
  const NJ = jumps(KN), KJ = jumps([...OR, ...DI]), ORS = rays(OR), DIS = rays(DI);
  const leaps = p => p === N || p === U || p === D, straight = p => p === R || p === Q || p === D, diagonal = p => p === B || p === Q || p === U;
  const PROMOS = extra ? [Q, D, U, R, B, N] : [Q, R, B, N];
  const kingAt = (b, side) => b.indexOf(K * side);

  // Is square s attacked by side `by`?
  function attacked(b, s, by) {
    for (const t of NJ[s]) { const p = b[t] * by; if (p > 0 && leaps(p)) return true; }
    for (const t of KJ[s]) if (b[t] * by === K) return true;
    for (const r of ORS[s]) for (const t of r) { const p = b[t] * by; if (p) { if (p > 0 && straight(p)) return true; break; } }
    for (const r of DIS[s]) for (const t of r) { const p = b[t] * by; if (p) { if (p > 0 && diagonal(p)) return true; break; } }
    const x = X(s), y = Y(s) - by; // a pawn attacking s stands one rank behind it, as `by` sees the board
    if (y >= 0 && y < H) for (const dx of [-1, 1]) if (on(x + dx, y) && b[at(x + dx, y)] * by === P) return true;
    return false;
  }
  const inCheck = (b, side) => { const k = kingAt(b, side); return k >= 0 && attacked(b, k, -side); };

  // Moves that obey how pieces move, before checking whether they leave the king in check.
  function gen(st, side, capturesOnly = false) {
    const b = st.b, out = [], fwd = side * W, start = side > 0 ? 1 : H - 2, last = side > 0 ? H - 1 : 0;
    const add = (f, t) => { const q = b[t] * side; if (q < 0 || (!q && !capturesOnly)) out.push(mv(f, t)); };
    for (let s = 0; s < S; s++) {
      const p = b[s] * side;
      if (p <= 0) continue;
      if (p === P) {
        const x = X(s), y = Y(s), t = s + fwd, ty = y + side;
        const push = (f, t, fl) => { if (Y(t) === last) for (const q of PROMOS) out.push(mv(f, t, 0, q)); else out.push(mv(f, t, fl)); };
        if (!b[t] && (!capturesOnly || ty === last)) { push(s, t, 0); if (!capturesOnly && y === start && !b[t + fwd]) out.push(mv(s, t + fwd, DOUBLE)); }
        for (const dx of [-1, 1]) {
          if (!on(x + dx, ty)) continue;
          const c = t + dx;
          if (b[c] * side < 0) push(s, c, 0); else if (c === st.ep) out.push(mv(s, c, EP));
        }
        continue;
      }
      if (leaps(p)) for (const t of NJ[s]) add(s, t);
      if (p === K) for (const t of KJ[s]) add(s, t);
      if (straight(p)) for (const r of ORS[s]) for (const t of r) { add(s, t); if (b[t]) break; }
      if (diagonal(p)) for (const r of DIS[s]) for (const t of r) { add(s, t); if (b[t]) break; }
    }
    if (!capturesOnly) castles(st, side, out);
    return out;
  }

  // Castling: the king moves to the second file from the corner, and the rook jumps over to stand beside it.
  // On this board that is three squares for the king. The rooks start in the corners and the king on file st.kx.
  function castles(st, side, out) {
    const b = st.b, y = side > 0 ? 0 : H - 1, k = at(st.kx, y), [ks, qs] = side > 0 ? [1, 2] : [4, 8];
    if (b[k] !== K * side || !(st.castle & (ks | qs)) || attacked(b, k, -side)) return;
    const clear = (a, z) => { for (let x = a; x <= z; x++) if (b[at(x, y)]) return false; return true; };
    const safe = (a, z) => { for (let x = a; x <= z; x++) if (attacked(b, at(x, y), -side)) return false; return true; };
    if (st.castle & ks && b[at(W - 1, y)] === R * side && clear(st.kx + 1, W - 2) && safe(st.kx + 1, W - 2)) out.push(mv(k, at(W - 2, y), CASTLE));
    if (st.castle & qs && b[at(0, y)] === R * side && clear(1, st.kx - 1) && safe(2, st.kx - 1)) out.push(mv(k, at(2, y), CASTLE));
  }

  // The rook's part of a castling move: [from, to]
  const rookMove = m => { const f = from(m), t = to(m), y = Y(f), right = X(t) > X(f); return [at(right ? W - 1 : 0, y), at(right ? W - 3 : 3, y)]; };
  // Where the captured piece was: differs from the target only for en passant
  const takenAt = (m, side) => flag(m) === EP ? to(m) - side * W : to(m);

  function make(st, m, side) {
    const b = st.b.slice(), f = from(m), t = to(m), fl = flag(m), p = b[f], c = takenAt(m, side);
    let castle = st.castle;
    const taken = b[c];
    b[c] = 0; b[t] = promo(m) ? promo(m) * side : p; b[f] = 0;
    if (fl === CASTLE) { const [rf, rt] = rookMove(m); b[rt] = b[rf]; b[rf] = 0; }
    if (Math.abs(p) === K) castle &= side > 0 ? ~3 : ~12;
    for (const s of [f, t]) {
      if (s === at(W - 1, 0)) castle &= ~1; else if (s === 0) castle &= ~2;
      else if (s === at(W - 1, H - 1)) castle &= ~4; else if (s === at(0, H - 1)) castle &= ~8;
    }
    return { b, castle, ep: fl === DOUBLE ? f + side * W : -1, kx: st.kx, taken };
  }

  const legal = (st, side) => gen(st, side).filter(m => !inCheck(make(st, m, side).b, side));
  const key = (st, turn) => String.fromCharCode(...Array.from(st.b, v => v + 40)) + turn + ':' + st.castle + ':' + st.ep;

  // A full game: the board plus whose turn it is, the move counter for the 50-move rule, and every position so far.
  function play(g, m) {
    const n = make(g, m, g.turn), pawn = Math.abs(g.b[from(m)]) === P;
    const next = { ...n, turn: -g.turn, half: pawn || n.taken ? 0 : g.half + 1, keys: null };
    next.keys = [...g.keys, key(next, next.turn)];
    return next;
  }

  // null while the game goes on; otherwise { winner: 1, -1 or 0, why }
  function result(g) {
    if (!legal(g, g.turn).length) return inCheck(g.b, g.turn) ? { winner: -g.turn, why: 'mate' } : { winner: 0, why: 'stalemate' };
    const k = g.keys[g.keys.length - 1];
    if (g.keys.filter(x => x === k).length >= 3) return { winner: 0, why: 'repetition' };
    if (g.half >= 100) return { winner: 0, why: 'fifty' };
    let n = 0, minor = 0;
    for (const p of g.b) { const a = Math.abs(p); if (!a || a === K) continue; n++; if (a === N || a === B) minor++; }
    if (n === 0 || (n === 1 && minor === 1)) return { winner: 0, why: 'material' };
    return null;
  }

  // Classic setup: R N U B Q K B D N R. Shuffle keeps the rooks and king in place and mixes the other seven,
  // with the bishops on opposite colours, the same for both sides.
  function newGame({ shuffle = false, rnd = Math.random } = {}) {
    const b = new Int8Array(S), kx = extra ? 5 : 4;
    let row = extra ? [R, N, U, B, Q, K, B, D, N, R] : [R, N, B, Q, K, B, N, R];
    if (shuffle) {
      const free = [...Array(W).keys()].filter(x => x !== 0 && x !== W - 1 && x !== kx), pick = a => a.splice(Math.floor(rnd() * a.length), 1)[0];
      row = Array(W).fill(0); row[0] = row[W - 1] = R; row[kx] = K;
      const ev = free.filter(x => x % 2 === 0), od = free.filter(x => x % 2 === 1), b1 = pick(ev), b2 = pick(od);
      row[b1] = row[b2] = B;
      const rest = [...ev, ...od], pieces = extra ? [N, N, Q, U, D] : [N, N, Q];
      for (const p of pieces) row[pick(rest)] = p;
    }
    for (let x = 0; x < W; x++) { b[at(x, 0)] = row[x]; b[at(x, H - 1)] = -row[x]; b[at(x, 1)] = P; b[at(x, H - 2)] = -P; }
    const g = { b, turn: 1, castle: 15, ep: -1, kx, half: 0, keys: [] };
    g.keys = [key(g, 1)];
    return g;
  }

  // Positions written like chess FEN. A or U is a Unicorn, C or D a Dragon.
  function fromFEN(fen) {
    const [rows, side, cas = '-', ep = '-', half = '0'] = fen.trim().split(/\s+/), b = new Int8Array(S), map = { p: P, n: N, b: B, r: R, q: Q, k: K, u: U, a: U, d: D, c: D };
    rows.split('/').forEach((row, i) => { let x = 0; for (const m of row.matchAll(/(\d+)|([a-zA-Z])/g)) { if (m[1]) x += +m[1]; else { b[at(x, H - 1 - i)] = map[m[2].toLowerCase()] * (m[2] === m[2].toUpperCase() ? 1 : -1); x++; } } });
    const castle = (cas.includes('K') ? 1 : 0) | (cas.includes('Q') ? 2 : 0) | (cas.includes('k') ? 4 : 0) | (cas.includes('q') ? 8 : 0);
    const k = castle & 3 ? kingAt(b, 1) : castle & 12 ? kingAt(b, -1) : -1; // the king that may still castle
    const g = { b, turn: side === 'b' ? -1 : 1, castle, ep: ep === '-' ? -1 : at(ep.charCodeAt(0) - 97, +ep.slice(1) - 1), kx: k >= 0 ? X(k) : (extra ? 5 : 4), half: +half, keys: [] };
    g.keys = [key(g, g.turn)];
    return g;
  }

  // Where a piece could go next turn if the opponent cleared the way: for premoves.
  // Own pieces block, enemy pieces don't (they may move), and pawns may always aim diagonally.
  // retake: also squares held by an own piece, to take back there if the opponent captures it.
  function reach(st, s, side, retake = false) {
    const b = st.b, p = b[s] * side, out = new Set(), own = t => b[t] * side > 0, mine = t => own(t) && !(retake && b[t] !== K * side);
    if (p <= 0) return [];
    if (p === P) {
      const x = X(s), y = Y(s), t = s + side * W, start = side > 0 ? 1 : H - 2;
      if (on(x, y + side) && !own(t)) { out.add(t); if (y === start && !own(t + side * W)) out.add(t + side * W); }
      for (const dx of [-1, 1]) if (on(x + dx, y + side) && !mine(t + dx)) out.add(t + dx);
    }
    if (leaps(p)) for (const t of NJ[s]) if (!mine(t)) out.add(t);
    if (p === K) {
      for (const t of KJ[s]) if (!mine(t)) out.add(t);
      const y = side > 0 ? 0 : H - 1, [ks, qs] = side > 0 ? [1, 2] : [4, 8];
      const open = (a, z) => { for (let x = a; x <= z; x++) if (own(at(x, y))) return false; return true; };
      if (s === at(st.kx, y) && st.castle & ks && open(st.kx + 1, W - 2)) out.add(at(W - 2, y));
      if (s === at(st.kx, y) && st.castle & qs && open(1, st.kx - 1)) out.add(at(2, y));
    }
    for (const rs of [straight(p) ? ORS[s] : [], diagonal(p) ? DIS[s] : []]) for (const r of rs) for (const t of r) { if (mine(t)) break; out.add(t); if (own(t)) break; }
    return [...out];
  }
  // The position after a premove, as if the opponent had passed, so the next premove can start from there.
  function ahead(st, [f, t], side) {
    const p = st.b[f] * side; if (p <= 0) return st;
    return make(st, mv(f, t, p === K && Math.abs(X(t) - X(f)) > 1 ? CASTLE : 0, p === P && Y(t) === (side > 0 ? H - 1 : 0) ? Q : 0), side);
  }

  // Positions and moves in the notation chess engines use. The Unicorn is written a (archbishop) and the Dragon c (chancellor).
  const LETTER = ' pnbrqkac';
  function toFEN(g) {
    const rows = [];
    for (let y = H - 1; y >= 0; y--) {
      let row = '', gap = 0;
      for (let x = 0; x < W; x++) { const p = g.b[at(x, y)]; if (!p) { gap++; continue; } if (gap) row += gap; gap = 0; const l = LETTER[Math.abs(p)]; row += p > 0 ? l.toUpperCase() : l; }
      rows.push(row + (gap || ''));
    }
    const c = g.castle, cas = (c & 1 ? 'K' : '') + (c & 2 ? 'Q' : '') + (c & 4 ? 'k' : '') + (c & 8 ? 'q' : '') || '-';
    return `${rows.join('/')} ${g.turn > 0 ? 'w' : 'b'} ${cas} ${g.ep >= 0 ? name(g.ep) : '-'} ${g.half || 0} ${1 + Math.floor(((g.keys?.length || 1) - 1) / 2)}`;
  }
  const uci = m => name(from(m)) + name(to(m)) + (promo(m) ? LETTER[promo(m)] : '');
  const fromUci = (g, text) => legal(g, g.turn).find(m => uci(m) === text);

  // A move as chess players write it, such as Ue5, Dxh7+ or O-O. `m` must be legal in `g`.
  // letters: one per piece number. The default is the game's own; ' PNBRQKAC' suits other chess programs.
  function san(g, m, letters = ' PNBRQKUD') {
    const f = from(m), t = to(m), p = Math.abs(g.b[f]), n = play(g, m);
    const end = inCheck(n.b, n.turn) ? (legal(n, n.turn).length ? '+' : '#') : '';
    if (flag(m) === CASTLE) return (X(t) > X(f) ? 'O-O' : 'O-O-O') + end;
    const take = n.taken ? 'x' : '';
    if (p === P) return (take ? String.fromCharCode(97 + X(f)) + 'x' : '') + name(t) + (promo(m) ? '=' + letters[promo(m)] : '') + end;
    // When another piece of the same kind could go there too, say which one moved: by file, else by rank, else both.
    const twins = legal(g, g.turn).filter(o => to(o) === t && from(o) !== f && g.b[from(o)] === g.b[f]).map(from);
    const which = !twins.length ? '' : twins.every(s => X(s) !== X(f)) ? name(f)[0] : twins.every(s => Y(s) !== Y(f)) ? name(f).slice(1) : name(f);
    return letters[p] + which + take + name(t) + end;
  }

  const perft = (st, side, d) => d === 0 ? 1 : legal(st, side).reduce((n, m) => n + perft(make(st, m, side), -side, d - 1), 0);
  const name = s => String.fromCharCode(97 + X(s)) + (Y(s) + 1);

  return { W, H, S, X, Y, at, reach, ahead, toFEN, uci, fromUci, san, attacked, inCheck, kingAt, gen, make, legal, play, result, newGame, fromFEN, perft, key, rookMove, takenAt, name, PROMOS };
}

// The game itself
export const game = engine(10, 8, true);
