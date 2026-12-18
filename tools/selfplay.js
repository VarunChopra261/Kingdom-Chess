// Plays the computer against itself to check that games finish and neither side is favoured too much.
// node tools/selfplay.js [games] [milliseconds per move]
import { game as E } from '../src/rules.js';
import { choose, LEVELS } from '../src/ai.js';
const games = +process.argv[2] || 20, ms = +process.argv[3] || 120;
for (const shuffle of [false, true]) {
  const out = { white: 0, black: 0, draw: 0 }, why = {}; let plies = 0;
  for (let i = 0; i < games; i++) {
    let g = E.newGame({ shuffle }), r, n = 0;
    while (!(r = E.result(g)) && n < 300) { g = E.play(g, choose(g, 1, { ...LEVELS[1], noise: 25, ms })); n++; }
    r ??= { winner: 0, why: 'cut off at 150 moves' };
    out[r.winner > 0 ? 'white' : r.winner < 0 ? 'black' : 'draw']++; why[r.why] = (why[r.why] || 0) + 1; plies += n;
  }
  console.log(shuffle ? 'shuffle' : 'classic', out, why, 'moves each', (plies / games / 2).toFixed(0));
}
