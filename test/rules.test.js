import test from 'node:test';
import assert from 'node:assert/strict';
import { engine, game as E, P, N, B, R, Q, K, U, D, from, to, promo, flag, CASTLE, EP } from '../src/rules.js';
import { choose } from '../src/ai.js';
import { LEVELS, BEST, FRIEND, MAX, level, upgrade } from '../src/levels.js';

const chess = engine(8, 8, false), sq = n => E.at(n.charCodeAt(0) - 97, +n.slice(1) - 1);
const count = (e, fen, d) => { const g = fen ? e.fromFEN(fen) : e.newGame(); return e.perft(g, g.turn, d); };

// Perft counts every legal move sequence. Matching published counts proves castling, en passant, promotion and pins.
test('ordinary chess: published perft counts', () => {
  assert.equal(count(chess, null, 3), 8902);
  assert.equal(count(chess, 'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq -', 3), 97862);
  assert.equal(count(chess, '8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - -', 4), 43238);
  assert.equal(count(chess, 'r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3), 9467);
  assert.equal(count(chess, 'rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3), 62379);
});
test('10 by 8 board: perft counts published for Capablanca chess', () => {
  assert.deepEqual([1, 2, 3].map(d => count(E, null, d)), [28, 784, 25228]);
});
test('classic setup: R N U B Q K B D N R and 20 pieces each', () => {
  const g = E.newGame();
  assert.deepEqual(Array.from(g.b.slice(0, 10)), [R, N, U, B, Q, K, B, D, N, R]);
  assert.deepEqual(Array.from(g.b.slice(70, 80)), [R, N, U, B, Q, K, B, D, N, R].map(p => -p));
  assert.equal(g.b.filter(p => p > 0).length, 20); assert.equal(g.b.filter(p => p < 0).length, 20);
});
test('shuffle: mirrored back rows, rooks and king fixed, bishops on both colours', () => {
  for (let i = 0; i < 200; i++) {
    const g = E.newGame({ shuffle: true }), row = Array.from(g.b.slice(0, 10));
    assert.deepEqual(Array.from(g.b.slice(70, 80)), row.map(p => -p));
    assert.equal(row[0], R); assert.equal(row[9], R); assert.equal(row[5], K);
    assert.deepEqual([...row].sort(), [R, N, U, B, Q, K, B, D, N, R].sort());
    const bs = row.flatMap((p, x) => p === B ? [x % 2] : []); assert.notEqual(bs[0], bs[1]);
    assert.ok(E.legal(g, 1).length > 20);
  }
});
test('unicorn moves like a bishop plus a knight; dragon like a rook plus a knight', () => {
  const only = (p, s) => { const g = E.fromFEN('9k/10/10/10/10/10/10/9K w - - 0 1'); g.b[s] = p; return E.legal(g, 1).filter(m => from(m) === s).length; };
  const s = sq('e4');
  assert.equal(only(U, s), only(B, s) + only(N, s));
  assert.equal(only(D, s), only(R, s) + only(N, s));
});
test('castling: king moves three squares and the rook jumps beside it', () => {
  const g = E.fromFEN('r4k3r/10/10/10/10/10/10/R4K3R w KQkq - 0 1');
  const ms = E.legal(g, 1).filter(m => flag(m) === CASTLE).map(to).sort((a, b) => a - b);
  assert.deepEqual(ms, [sq('c1'), sq('i1')]);
  const n = E.play(g, E.legal(g, 1).find(m => to(m) === sq('i1') && flag(m) === CASTLE));
  assert.equal(n.b[sq('i1')], K); assert.equal(n.b[sq('h1')], R); assert.equal(n.b[sq('j1')], 0); assert.equal(n.castle & 3, 0);
});
test('no castling out of, through or into check', () => {
  const through = E.fromFEN('6r2k/10/10/10/10/10/10/R4K3R w KQ - 0 1'); // rook on g8 covers g1
  assert.ok(!E.legal(through, 1).some(m => flag(m) === CASTLE && to(m) === sq('i1')));
  assert.ok(E.legal(through, 1).some(m => flag(m) === CASTLE && to(m) === sq('c1')));
  const inCheck = E.fromFEN('5r3k/10/10/10/10/10/10/R4K3R w KQ - 0 1');
  assert.ok(!E.legal(inCheck, 1).some(m => flag(m) === CASTLE));
});
test('en passant only right after the two-square move', () => {
  let g = E.fromFEN('9k/3p6/10/4P5/10/10/10/K9 b - - 0 1');
  g = E.play(g, E.legal(g, -1).find(m => from(m) === sq('d7') && to(m) === sq('d5')));
  const ep = E.legal(g, 1).find(m => flag(m) === EP);
  assert.equal(to(ep), sq('d6'));
  const n = E.play(g, ep); assert.equal(n.b[sq('d5')], 0); assert.equal(n.b[sq('d6')], P);
});
test('promotion offers queen, dragon, unicorn, rook, bishop and knight', () => {
  const g = E.fromFEN('9k/2P7/10/10/10/10/10/K9 w - - 0 1');
  assert.deepEqual(E.legal(g, 1).filter(m => from(m) === sq('c7')).map(promo).sort(), [Q, D, U, R, B, N].sort());
});
test('checkmate, stalemate, repetition, 50 moves and too few pieces', () => {
  const mate = E.fromFEN('k9/pp8/10/10/10/10/10/K3D5 w - - 0 1');
  assert.deepEqual(E.result(E.play(mate, E.legal(mate, 1).find(m => to(m) === sq('e8')))), { winner: 1, why: 'mate' });
  assert.equal(E.result(E.fromFEN('k9/2Q7/1K8/10/10/10/10/10 b - - 0 1')).why, 'stalemate');
  assert.equal(E.result(E.fromFEN('k9/10/10/10/10/10/10/K1N7 w - - 0 1')).why, 'material');
  assert.equal(E.result(E.fromFEN('k9/10/10/10/10/10/10/K1U7 w - - 0 1')), null); // a unicorn can still mate
  assert.equal(E.result({ ...E.fromFEN('k9/10/10/10/10/10/10/K1R7 w - - 100 1') }).why, 'fifty');
  let g = E.fromFEN('k9/10/10/10/10/10/10/K1R7 w - - 0 1');
  const shuffle = [['a1', 'b1'], ['a8', 'b8'], ['b1', 'a1'], ['b8', 'a8'], ['a1', 'b1'], ['a8', 'b8'], ['b1', 'a1'], ['b8', 'a8']];
  for (const [f, t] of shuffle) g = E.play(g, E.legal(g, g.turn).find(m => from(m) === sq(f) && to(m) === sq(t)));
  assert.equal(E.result(g).why, 'repetition');
});
test('play never changes the old position', () => {
  const g = E.newGame(), copy = Array.from(g.b); E.play(g, E.legal(g, 1)[0]); assert.deepEqual(Array.from(g.b), copy);
});
test('computer finds mate in one and only plays legal moves', () => {
  const mate = E.fromFEN('k9/pp8/10/10/10/10/10/K3D5 w - - 0 1');
  // Level 1400 makes a random move one time in a hundred on purpose; the fixed .5 keeps that out of this check.
  for (const opt of [level(1400).ai, BEST]) assert.equal(E.result(E.play(mate, choose(mate, opt, () => .5))).why, 'mate');
  for (const n0 of [0, 1]) {
    let g = E.newGame({ shuffle: n0 === 1 }), n = 0;
    while (!E.result(g) && n++ < 40) { const m = choose(g, { depth: n0 + 1, noise: 30, ms: 100, slip: .2 }); assert.ok(E.legal(g, g.turn).includes(m)); g = E.play(g, m); }
  }
});

test('premove targets include every move that could become legal', () => {
  const g0 = E.newGame();
  const sorted = a => [...a].sort((x, y) => x - y);
  assert.deepEqual(sorted(E.reach(g0, E.at(1, 0), 1)), [E.at(0, 2), E.at(2, 2)], 'knight b1 can aim at a3 and c3');
  assert.deepEqual(sorted(E.reach(g0, E.at(4, 1), 1)), [E.at(3, 2), E.at(4, 2), E.at(5, 2), E.at(4, 3)], 'pawn e2 may aim straight or diagonally');
  assert.deepEqual(E.reach(g0, E.at(0, 0), 1), [], 'rook a1 is boxed in by its own pieces');
  assert.deepEqual(E.reach(g0, E.at(1, 7), 1), [], 'no premoves for the other side\'s pieces');
  // Over random games, every legal move must be a premove target, because premoves are chosen before the opponent moves.
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 6; n++) {
    let g = E.newGame({ shuffle: n % 2 === 1 });
    for (let ply = 0; ply < 60 && !E.result(g); ply++) {
      for (const m of E.legal(g, g.turn)) assert.ok(E.reach(g, from(m), g.turn).includes(to(m)), `${E.name(from(m))}-${E.name(to(m))} missing from premove targets`);
      const ms = E.legal(g, g.turn); g = E.play(g, ms[Math.floor(rnd() * ms.length)]);
    }
  }
});

test('moves are written the way chess players write them', () => {
  const write = (fen, uci) => { const g = E.fromFEN(fen); return E.san(g, E.fromUci(g, uci)); };
  assert.equal(write('4k5/10/10/10/10/10/10/R4K3R w KQ - 0 1', 'f1i1'), 'O-O');
  assert.equal(write('4k5/10/10/10/10/10/10/R4K3R w KQ - 0 1', 'f1c1'), 'O-O-O');
  assert.equal(write('8k1/10/10/10/10/3p6/10/2U6K w - - 0 1', 'c1d3'), 'Uxd3+');
  assert.equal(write('k9/pp8/10/10/10/10/10/4D4K w - - 0 1', 'e1e8'), 'De8#');
  assert.equal(write('10/2P1k5/10/10/10/10/10/K9 w - - 0 1', 'c7c8a'), 'c8=U+');
  assert.equal(write('10/2P1k5/10/10/10/10/10/K9 w - - 0 1', 'c7c8r'), 'c8=R');
  assert.equal(write('9k/10/10/3pP5/10/10/10/K9 w - d6 0 1', 'e5d6'), 'exd6');
  assert.equal(write('9k/10/10/10/10/10/10/K1N3N3 w - - 0 1', 'c1e2'), 'Nce2');
  assert.equal(write('9k/10/2N7/10/2N7/10/10/K9 w - - 0 1', 'c4e5'), 'N4e5');
  assert.equal(write('9k/10/2N3N3/10/2N7/10/10/K9 w - - 0 1', 'c6e5'), 'Nc6e5');
  const g = E.fromFEN('9k/10/10/10/10/10/10/K1U7 w - - 0 1');
  assert.equal(E.san(g, E.fromUci(g, 'c1d3'), ' PNBRQKAC'), 'Ad3');
});

test('saves from the four old levels move to the closest rating', () => {
  const foe = (foe, v) => upgrade({ opt: { foe, v } }).opt.foe;
  assert.deepEqual([0, 1, 2, 3, 4].map(f => foe(f, 2)), [1000, 1400, 1800, MAX, FRIEND]);
  assert.equal(foe(3, undefined), FRIEND); // the oldest saves used 3 for a friend
  const s = upgrade({ opt: { foe: 3, v: 2, theme: 'wood' }, recent: { foe: 1, me: -1 }, stats: { 0: [3, 1, 2], 3: [0, 0, 4] } });
  assert.deepEqual(s, { opt: { foe: MAX, v: 3, theme: 'wood' }, recent: { foe: 1400, me: -1 }, stats: { 1000: [3, 1, 2], [MAX]: [0, 0, 4] } });
  assert.equal(upgrade(s), s); // and only once
  assert.deepEqual(upgrade({}), {});
  const played = upgrade({ opt: { foe: 0, v: 2 }, stats: {} }).opt.foe; assert.ok(LEVELS.some(l => l.id === played));
});

test('premoves can be queued: each starts where the one before ends', () => {
  const g = E.newGame(), at = E.at;
  const a = E.ahead(g, [at(1, 0), at(2, 2)], 1), b = E.ahead(a, [at(2, 2), at(3, 4)], 1);
  assert.equal(b.b[at(3, 4)], 2, 'the knight has jumped twice'); assert.equal(b.b[at(1, 0)], 0); assert.equal(g.b[at(1, 0)], 2, 'the game itself is untouched');
  assert.ok(E.reach(a, at(2, 2), 1).includes(at(3, 4)));
  const c = E.fromFEN('rnubqkbdnr/pppppppppp/10/10/10/10/PPPPPPPPPP/R4K3R w KQkq - 0 1');
  assert.deepEqual([...E.ahead(c, [at(5, 0), at(8, 0)], 1).b.slice(5, 10)], [0, 0, 4, 6, 0], 'castling brings the rook along');
  assert.equal(E.ahead(E.fromFEN('9k/2P7/10/10/10/10/10/K9 w - - 0 1'), [at(2, 6), at(2, 7)], 1).b[at(2, 7)], 5, 'a pawn becomes a queen');
  assert.deepEqual(E.reach(g, at(5, 0), 1), [], 'the king can\'t aim to castle through its own pieces');
});

test('a premove may take back on an own piece\'s square, but never on the king\'s', () => {
  const g = E.newGame(), at = E.at;
  assert.ok(!E.reach(g, at(1, 0), 1).includes(at(3, 1))); assert.ok(E.reach(g, at(1, 0), 1, true).includes(at(3, 1)));
  assert.deepEqual(E.reach(g, at(0, 0), 1, true).sort((a, b) => a - b), [at(1, 0), at(0, 1)], 'and it stops there');
  assert.ok(!E.reach(g, at(4, 0), 1, true).includes(at(5, 0)));
});
