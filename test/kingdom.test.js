// Checks the Kingdom Engine (vendor/kingdom/) against the game's own rules, as test/engine.test.js does for Fairy-Stockfish,
// and that it always answers with a legal move, within its time, and refuses a position it can't read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game as E } from '../src/rules.js';
import { KINGDOM_LEVELS, LEVELS, KINGDOM, MAX, level, label, rating, isKingdom } from '../src/levels.js';

const { instance: { exports: x } } = await WebAssembly.instantiate(readFileSync(new URL('../vendor/kingdom/kingdom.wasm', import.meta.url)), { env: { kingdom_now: () => performance.now() } });
x.__wasm_call_ctors?.();
const engine = x.kingdom_open(4), OUT = 256, out = x.blood_alloc(OUT, 16) >>> 0;
const given = (text, f) => { const b = new TextEncoder().encode(text), at = x.blood_alloc(b.length, 16) >>> 0; new Uint8Array(x.memory.buffer).set(b, at); const v = f(at, b.length); x.blood_free(at, b.length); return v; };
const count = (fen, depth) => given(`position fen ${fen}`, (at, n) => x.kingdom_count(engine, at, n, depth));
const best = (position, ms, elo = 0) => given(position, (at, n) => {
  const size = x.kingdom_best(engine, at, n, ms, elo, out, OUT); // first: the engine's memory can move while it thinks
  return new TextDecoder().decode(new Uint8Array(x.memory.buffer, out, size));
});

let seed = 11; const R = n => (seed = seed * 16807 % 2147483647) % n;
const random = i => E.newGame({ shuffle: i % 2 === 1, rnd: () => R(1000) / 1000 });
test('rules agree with the Kingdom Engine', () => {
  for (let i = 0; i < 6; i++) {
    let g = random(i);
    for (let ply = 0; ply < 60 && !E.result(g); ply++) {
      if (ply % 5 === 0) { const fen = E.toFEN(g); assert.equal(count(fen, 2), E.perft(g, g.turn, 2), fen); }
      const ms = E.legal(g, g.turn); g = E.play(g, ms[R(ms.length)]);
    }
  }
});
test('the Kingdom Engine plays whole games of legal moves', () => {
  for (let i = 0; i < 4; i++) {
    let g = random(i); const start = E.toFEN(g), uci = [];
    x.kingdom_clear(engine);
    while (!E.result(g) && uci.length < 120) {
      const m = E.fromUci(g, best(`position fen ${start} moves ${uci.join(' ')}`, 4).split(' ')[0]); assert.ok(m != null, `${start} moves ${uci.join(' ')}`);
      uci.push(E.uci(m)); g = E.play(g, m);
    }
  }
});
test('the Kingdom Engine has every level, with its own id', () => {
  assert.deepEqual(KINGDOM_LEVELS.map(l => rating(l.id)), LEVELS.map(l => l.id));
  assert.equal(new Set([...LEVELS, ...KINGDOM_LEVELS].map(l => l.id)).size, 2 * LEVELS.length);
  for (const l of KINGDOM_LEVELS) { assert.ok(isKingdom(l.id) && level(l.id) === l && l.ms > 0, label(l.id)); assert.equal(l.elo, l.id === KINGDOM + MAX ? null : rating(l.id)); }
  for (const l of LEVELS) assert.ok(!isKingdom(l.id) && level(l.id) === l);
});
test('every Kingdom Engine level plays legal moves, quickly at the easy ones', () => {
  for (const l of KINGDOM_LEVELS.slice(0, -1)) {
    let g = random(l.id); const start = E.toFEN(g), uci = [], easy = l.elo <= 1600, t = performance.now();
    while (!E.result(g) && uci.length < (easy ? 60 : 6)) {
      const m = E.fromUci(g, best(`position fen ${start} moves ${uci.join(' ')}`, l.ms, l.elo).split(' ')[0]); assert.ok(m != null, `${l.elo}: ${start} moves ${uci.join(' ')}`);
      uci.push(E.uci(m)); g = E.play(g, m);
    }
    if (easy) assert.ok((performance.now() - t) / uci.length < 200, `${l.elo} took too long`);
  }
});
test('the easier Kingdom Engine levels vary their moves, and a mate in one is found from 1600 up', () => {
  assert.ok(new Set(Array.from({ length: 30 }, () => best('position startpos', 900, 250).split(' ')[0])).size > 5);
  for (const elo of [1600, 2200, 2800]) for (let i = 0; i < 5; i++) assert.equal(best('position fen k9/pp8/10/10/10/10/10/4C4K w - - 0 1', 900, elo).split(' ')[0], 'e1e8');
});
test('the Kingdom Engine keeps to its time, finds a mate and refuses nonsense', () => {
  best('position startpos', 50); const t = performance.now(); best('position startpos moves e2e4', 300); const spent = performance.now() - t;
  assert.ok(spent > 250 && spent < 1500, `${spent} ms`);
  assert.equal(best('position fen k9/pp8/10/10/10/10/10/4D4K w - - 0 1'.replace('D', 'C'), 100).split(' ')[0], 'e1e8');
  assert.equal(best('position fen k3C5/pp8/10/10/10/10/10/9K b - - 0 1', 50), ''); // checkmated: no move
  for (const bad of ['position fen nonsense', 'position startpos moves e2e5', 'position fen ' + 'k'.repeat(5000)]) assert.equal(best(bad, 50), '', bad.slice(0, 40));
  assert.ok(best('position startpos', 50)); // and it still works afterwards
});
