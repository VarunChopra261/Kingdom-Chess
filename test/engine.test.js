// Checks the built-in rules against Fairy-Stockfish, the engine the game uses for its strongest levels.
// They must agree on the number of legal move sequences from many positions, so that every move one allows the other accepts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { game as E } from '../src/rules.js';

const path = new URL('../vendor/fsf/stockfish.js', import.meta.url).pathname;
test('rules agree with Fairy-Stockfish', { skip: !existsSync(path) && 'engine not bundled', timeout: 120000 }, async () => {
  const fetch = globalThis.fetch; delete globalThis.fetch; // the engine's loader expects no fetch in Node
  const sf = await createRequire(import.meta.url)(path)(); globalThis.fetch = fetch;
  const lines = []; sf.addMessageListener(l => lines.push(l));
  const ask = (cmd, re) => { lines.length = 0; for (const c of cmd.split('\n')) sf.postMessage(c); return new Promise((r, no) => { const t0 = Date.now(), t = setInterval(() => { const l = lines.find(x => re.test(x)); if (l || Date.now() - t0 > 10000) { clearInterval(t); l ? r(l) : no(new Error('no answer to ' + cmd)); } }, 5); }); };
  await ask('uci', /uciok/); sf.postMessage('setoption name UCI_Variant value capablanca'); await ask('isready', /readyok/);
  // Play random games and compare perft(2) at each step: castling, en passant and promotion all come up.
  let rnd = 7; const R = n => (rnd = rnd * 16807 % 2147483647) % n;
  for (let game = 0; game < 6; game++) {
    let g = E.newGame({ shuffle: game % 2 === 1, rnd: () => R(1000) / 1000 });
    for (let ply = 0; ply < 40 && !E.result(g); ply++) {
      if (ply % 4 === 0) {
        const fen = E.toFEN(g); assert.deepEqual(E.fromFEN(fen).b, g.b);
        const out = await ask(`position fen ${fen}\ngo perft 2`, /^Nodes searched/);
        assert.equal(+out.split(':')[1], E.perft(g, g.turn, 2), fen);
      }
      const ms = E.legal(g, g.turn); g = E.play(g, ms[R(ms.length)]);
    }
  }
  sf.postMessage('quit');
});
