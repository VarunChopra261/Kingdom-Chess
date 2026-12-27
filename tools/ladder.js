// Checks that the computer's levels get steadily harder, by playing each level against the next one up.
// node tools/ladder.js [games] [share of the normal thinking time] [first level] [last level]
// An 80% score for the higher level is about 240 Elo. Both sides play each opening, which starts with four random moves.
import { createRequire } from 'node:module';
import { game as E } from '../src/rules.js';
import { choose } from '../src/ai.js';
import { LEVELS, label, level, TOP_BUILT_IN, BEST } from '../src/levels.js';

const games = +process.argv[2] || 20, share = +process.argv[3] || .1, first = +process.argv[4] || 0, last = +process.argv[5] || Infinity;
const fetch = globalThis.fetch; delete globalThis.fetch; // the engine's loader expects no fetch in Node
const sf = await createRequire(import.meta.url)(new URL('../vendor/fsf/stockfish.js', import.meta.url).pathname)(); globalThis.fetch = fetch;
const waiting = new Set(); sf.addMessageListener(l => { for (const f of [...waiting]) f(l); });
const ask = (cmd, re) => new Promise(ok => { const f = l => { if (re.test(l)) { waiting.delete(f); ok(l); } }; waiting.add(f); for (const c of cmd.split('\n')) sf.postMessage(c); });
await ask('uci', /^uciok/); await ask('setoption name UCI_Variant value capablanca\nisready', /^readyok/);

async function move(l, g, start, uci) {
  if (l.elo === undefined) return choose(g, l.ai === BEST ? { ...BEST, ms: BEST.ms * share } : l.ai);
  const limit = l.elo === null ? 'setoption name UCI_LimitStrength value false' : `setoption name UCI_LimitStrength value true\nsetoption name UCI_Elo value ${l.elo}`;
  return E.fromUci(g, (await ask(`${limit}\nposition fen ${start} moves ${uci.join(' ')}\ngo movetime ${Math.round(l.ms * share)}`, /^bestmove/)).split(/\s+/)[1]);
}
const POINTS = [0, 1, 3, 3, 5, 9, 0, 8, 8], lead = g => g.b.reduce((v, p) => v + Math.sign(p) * POINTS[Math.abs(p)], 0);
function opening(shuffle) {
  let g = E.newGame({ shuffle });
  for (let k = 0; k < 4; k++) { const m = E.legal(g, g.turn); g = E.play(g, m[Math.floor(Math.random() * m.length)]); }
  return E.result(g) ? opening(shuffle) : g;
}
async function match(name, low, high) {
  let score = 0, open;
  for (let i = 0; i < games; i++) {
    if (i % 2 === 0) open = opening(i % 4 > 1);
    const side = i % 2 ? -1 : 1, start = E.toFEN(open), uci = []; let g = open, r, n = 0, ahead = 0;
    while (!(r = E.result(g)) && n++ < 200 && Math.abs(ahead) < 6) { // a big lead for six moves running counts as a win
      const m = await move(g.turn === side ? high : low, g, start, uci); uci.push(E.uci(m)); g = E.play(g, m);
      const v = lead(g), s = Math.abs(v) >= 13 ? Math.sign(v) : 0; ahead = s && Math.sign(ahead) !== -s ? ahead + s : s;
    }
    const w = r ? r.winner : Math.abs(lead(g)) >= 5 ? Math.sign(lead(g)) : 0; score += w === side ? 1 : w ? 0 : .5;
  }
  console.log(`${name}: ${score} of ${games} for the higher level (${Math.round(score / games * 100)}%)`);
}
const top = level(TOP_BUILT_IN), builtIn = { ...top, elo: undefined };
for (let i = 1; i < LEVELS.length; i++) {
  const a = LEVELS[i - 1], b = LEVELS[i]; if (b.id < first || b.id > last) continue;
  if (b.id === TOP_BUILT_IN) await match(`${label(a.id)} - ${label(b.id)} (built-in engine)`, a, builtIn);
  await match(`${label(a.id)} - ${label(b.id)}`, a, b);
}
process.exit();
