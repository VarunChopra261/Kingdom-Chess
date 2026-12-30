// Checks the Kingdom Engine (vendor/kingdom/) against the game's own rules, as test/engine.test.js does for Fairy-Stockfish,
// and that it always answers with a legal move, within its time, and refuses a position it can't read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game as E } from '../src/rules.js';

const { instance: { exports: x } } = await WebAssembly.instantiate(readFileSync(new URL('../vendor/kingdom/kingdom.wasm', import.meta.url)), { env: { kingdom_now: () => performance.now() } });
x.__wasm_call_ctors?.();
const engine = x.kingdom_open(4), OUT = 256, out = x.blood_alloc(OUT, 16) >>> 0;
const given = (text, f) => { const b = new TextEncoder().encode(text), at = x.blood_alloc(b.length, 16) >>> 0; new Uint8Array(x.memory.buffer).set(b, at); const v = f(at, b.length); x.blood_free(at, b.length); return v; };
const count = (fen, depth) => given(`position fen ${fen}`, (at, n) => x.kingdom_count(engine, at, n, depth));
const best = (position, ms) => given(position, (at, n) => {
  const size = x.kingdom_best(engine, at, n, ms, out, OUT); // first: the engine's memory can move while it thinks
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
test('the Kingdom Engine keeps to its time, finds a mate and refuses nonsense', () => {
  best('position startpos', 50); const t = performance.now(); best('position startpos moves e2e4', 300); const spent = performance.now() - t;
  assert.ok(spent > 250 && spent < 1500, `${spent} ms`);
  assert.equal(best('position fen k9/pp8/10/10/10/10/10/4D4K w - - 0 1'.replace('D', 'C'), 100).split(' ')[0], 'e1e8');
  assert.equal(best('position fen k3C5/pp8/10/10/10/10/10/9K b - - 0 1', 50), ''); // checkmated: no move
  for (const bad of ['position fen nonsense', 'position startpos moves e2e5', 'position fen ' + 'k'.repeat(5000)]) assert.equal(best(bad, 50), '', bad.slice(0, 40));
  assert.ok(best('position startpos', 50)); // and it still works afterwards
});
