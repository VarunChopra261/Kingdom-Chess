import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/rules.js';
import { choose } from '../src/ai.js';
const board = (...ps) => { const b = new Int8Array(64); for (const [x, y, w, z, p] of ps) b[R.sq(x, y, w, z)] = p; return b; };
const at = (...a) => R.sq(...a), sorted = a => [...a].sort((x, y) => x - y);

test('64 squares map to four coordinates and back', () => { for (let s = 0; s < 64; s++) assert.equal(R.sq(...R.xywz(s)), s); });
test('a jump keeps the square and changes exactly one of Day/Night or Land/Sky', () => {
  assert.deepEqual(sorted(R.jumps(at(2, 1, 0, 0))), sorted([at(2, 1, 1, 0), at(2, 1, 0, 1)]));
  for (let s = 0; s < 64; s++) for (const j of R.jumps(s)) assert.ok(R.jumps(j).includes(s));
});
test('small game has the 8 back-row pieces, full game has all 32', () => {
  const s = R.newGame(), f = R.newGame(true);
  assert.deepEqual([R.count(s.b, 1), R.count(s.b, -1), R.count(f.b, 1), R.count(f.b, -1)], [8, 8, 16, 16]);
});
test('nothing can be captured on the first move', () => { for (const full of [false, true]) { const g = R.newGame(full); for (const side of [1, -1]) assert.ok(R.allMoves(g.b, side).every(([, t]) => !g.b[t])); } });
test('rook slides straight and jumps', () => { const b = board([0, 0, 0, 0, R.R]); assert.equal(R.movesFrom(b, 0).length, 3 + 3 + 2); });
test('sliders stop at friends and capture the first enemy', () => {
  const b = board([0, 0, 0, 0, R.R], [0, 2, 0, 0, -R.P], [1, 0, 0, 0, R.N]), m = R.movesFrom(b, 0);
  assert.deepEqual(sorted(m), sorted([at(0, 1, 0, 0), at(0, 2, 0, 0), at(0, 0, 1, 0), at(0, 0, 0, 1)]));
});
test('bishop, knight, queen, pawn and king counts from a centre square', () => {
  const n = p => R.movesFrom(board([1, 1, 0, 0, p]), at(1, 1, 0, 0)).length;
  assert.deepEqual([n(R.B), n(R.N), n(R.Q), n(R.P), n(R.K)], [5 + 2, 4 + 2, 11 + 2, 4 + 2, 8]);
});
test('a king never leaves its board', () => { for (let s = 0; s < 64; s++) { const b = new Int8Array(64); b[s] = R.K; assert.ok(R.movesFrom(b, s).every(t => (t & 48) === (s & 48))); } });
test('a piece next door puts the king in danger, but not from a corner board', () => {
  const g = (w, z) => ({ b: board([1, 1, 0, 0, R.K], [1, 1, w, z, -R.P]), turn: 1, quiet: 0 });
  assert.ok(R.inDanger(g(1, 0), 1)); assert.ok(R.inDanger(g(0, 1), 1)); assert.ok(!R.inDanger(g(1, 1), 1));
});
test('capturing the king wins and play does not change the old position', () => {
  const g = { b: board([0, 0, 0, 0, R.R], [3, 3, 1, 0, R.K], [0, 3, 0, 0, -R.K]), turn: 1, quiet: 5 }, n = R.play(g, [0, at(0, 3, 0, 0)]);
  assert.deepEqual(R.result(n), { winner: 1, why: 'king' }); assert.equal(n.quiet, 0); assert.equal(R.result(g), null);
});
test('40 quiet moves: more pieces wins, equal is a draw', () => {
  const ks = [[0, 0, 0, 0, R.K], [3, 3, 1, 1, -R.K]];
  assert.deepEqual(R.result({ b: board(...ks, [1, 1, 0, 0, -R.P]), turn: 1, quiet: 40 }), { winner: -1, why: 'count' });
  assert.equal(R.result({ b: board(...ks), turn: 1, quiet: 40 }).winner, 0); assert.equal(R.result({ b: board(...ks), turn: 1, quiet: 39 }), null);
});
test('computer takes the king when it can, and rescues its own', () => {
  const win = { b: board([0, 0, 0, 0, R.R], [3, 3, 1, 0, R.K], [0, 3, 0, 0, -R.K]), turn: 1, quiet: 0 };
  for (const level of [1, 2]) assert.deepEqual(choose(win, level), [0, at(0, 3, 0, 0)]);
  const save = { b: board([0, 0, 0, 0, R.K], [0, 3, 0, 0, -R.R], [3, 3, 1, 1, -R.K]), turn: 1, quiet: 0 };
  assert.ok(!R.inDanger(R.play(save, choose(save, 1)), 1));
});
test('computer only makes legal moves, at every level', () => {
  for (const level of [0, 1]) for (let i = 0; i < 4; i++) { let g = R.newGame(i % 2 === 1), n = 0; while (!R.result(g) && n++ < 60) { const m = choose(g, level); assert.ok(R.movesFrom(g.b, m[0]).includes(m[1]) && g.b[m[0]] * g.turn > 0); g = R.play(g, m); } }
});
