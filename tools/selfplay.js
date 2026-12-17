// Plays the computer against itself to check balance and game length.
// node tools/selfplay.js [games] [depth]
import { newGame, play, result, allMoves } from '../src/rules.js';
import { choose } from '../src/ai.js';
const games = +process.argv[2] || 60, depth = +process.argv[3] || 3;
for (const full of [false, true]) {
  const win = { '1': 0, '-1': 0, '0': 0 }, why = {}; let plies = 0, jump = 0, branch = 0;
  for (let i = 0; i < games; i++) {
    let g = newGame(full), r, n = 0;
    while (!(r = result(g))) {
      branch += allMoves(g.b, g.turn).length;
      const m = choose(g, 1, { depth, noise: 30, ms: 250 });
      if (((m[0] ^ m[1]) & 48)) jump++;
      g = play(g, m); n++;
    }
    win[r.winner]++; why[r.why] = (why[r.why] || 0) + 1; plies += n;
  }
  console.log(full ? 'full ' : 'quick', 'first wins', win[1], 'second wins', win[-1], 'draws', win[0], why, 'turns each', (plies / games / 2).toFixed(1), 'jumps', (100 * jump / plies | 0) + '%', 'choices', (branch / plies).toFixed(0));
}
