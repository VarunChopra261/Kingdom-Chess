// Checks the rating rules of the Game Review (src/ratings.js), its sentences (src/remarks.js), and a review of a whole game by an engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { game as E, U, D, Q } from '../src/rules.js';
import { chance, byLoss, rate, bar, sacrifice, isRecapture, accuracy, wins, KINDS, BAD, BIG } from '../src/ratings.js';
import { remark, YOU, COMPUTER, person } from '../src/remarks.js';
import { analyse, tryOut, Stopped } from '../src/review.js';
import { sealURL } from '../src/badges.js';
import { judge } from '../src/ai.js';

const at = (fen, uci) => { const g = E.fromFEN(fen), m = E.fromUci(g, uci); assert.ok(m != null, uci); return [g, m]; };

test('a winning chance goes from 0 to 1, and is even when the score is', () => {
  assert.equal(chance({ score: 0 }), .5); assert.equal(chance({ mate: 3 }), 1); assert.equal(chance({ mate: -2 }), 0);
  assert.ok(Math.abs(chance({ score: 250 }) + chance({ score: -250 }) - 1) < 1e-12); assert.ok(chance({ score: 300 }) > .7 && chance({ score: 9000 }) < 1.0001);
});
test('the chance given away decides the rating, with each limit in the better one', () => {
  for (const [loss, kind] of [[0, 'best'], [.01, 'excellent'], [.02, 'excellent'], [.03, 'good'], [.05, 'good'], [.06, 'inaccuracy'], [.1, 'inaccuracy'], [.11, 'mistake'], [.2, 'mistake'], [.21, 'blunder'], [1, 'blunder']]) {
    assert.equal(byLoss(loss), kind, String(loss)); assert.equal(rate({ loss, after: .5 }), kind);
  }
  assert.equal(byLoss(.3 - .2), 'inaccuracy'); // .09999999999999998 and the like
});
test('Brilliant needs a sound sacrifice, from a player who ends up no worse and wasn’t winning easily', () => {
  const x = { loss: 0, after: .8, sac: D, second: .6 };
  assert.equal(rate(x), 'brilliant'); assert.equal(rate({ ...x, loss: .02 }), 'brilliant'); assert.equal(rate({ ...x, recapture: true }), 'brilliant');
  assert.notEqual(rate({ ...x, loss: .03 }), 'brilliant'); assert.notEqual(rate({ ...x, after: .45 }), 'brilliant');
  assert.equal(rate({ ...x, after: 1, second: .95 }), 'best'); // another move won easily too
  assert.equal(rate({ ...x, second: null }), 'best'); // nobody looked for a second-best move
  assert.equal(rate({ ...x, again: true }), 'best'); assert.equal(rate({ ...x, sac: 0, second: .75 }), 'best');
});
test('Great is the only good move, or one that turns the game around, but not a plain recapture', () => {
  const only = { loss: 0, after: .55, prev: .5, second: .3 };
  assert.equal(rate(only), 'great'); assert.equal(rate({ ...only, second: .45 }), 'best'); assert.equal(rate({ ...only, recapture: true }), 'best'); assert.equal(rate({ ...only, second: null }), 'best');
  assert.equal(rate({ ...only, choices: 1 }), 'best'); assert.equal(rate({ ...only, prize: true }), 'best'); assert.equal(rate({ ...only, after: .2, second: 0 }), 'best');
  const turn = { loss: .01, after: .75, prev: .4, second: .64, prize: true };
  assert.equal(rate(turn), 'great'); assert.equal(rate({ ...turn, second: .7 }), 'excellent'); assert.equal(rate({ ...turn, prev: .7 }), 'excellent');
});
test('the engine is asked for a second-best move only when it could matter', () => {
  assert.equal(bar({ loss: .03, after: .5 }), null); assert.equal(bar({ loss: 0, after: .5, choices: 1 }), null); assert.equal(bar({ loss: 0, after: .5, recapture: true }), null);
  assert.equal(bar({ loss: 0, after: .6, sac: Q }), .9); assert.ok(Math.abs(bar({ loss: 0, after: .6, prev: .6 }) - .45) < 1e-9);
});
test('a Miss lets the opponent’s slip go; losing more than that is the player’s own mistake', () => {
  assert.equal(rate({ loss: .25, after: .5, prev: .5, slip: .25 }), 'miss');
  assert.equal(rate({ loss: .25, after: .2, prev: .5, slip: .3 }), 'blunder'); assert.equal(rate({ loss: .25, after: .5, prev: .5, slip: .05 }), 'blunder');
  assert.equal(rate({ loss: .08, after: .7, prev: .5, slip: .3 }), 'inaccuracy');
});
test('a sacrifice is a piece left to be taken for less than it is worth, when it could have been kept', () => {
  assert.equal(sacrifice(...at('k9/10/2p7/1p8/10/10/10/K3D5 w - - 0 1', 'e1d3')), 0); // safe
  assert.equal(sacrifice(...at('k9/10/10/2p7/3p6/10/10/K3D5 w - - 0 1', 'e1e4')), 0); // beside the pawns, not under attack
  assert.equal(sacrifice(...at('k9/10/2p7/3p6/10/10/10/K2D6 w - - 0 1', 'd1d5')), D); // a Dragon for a pawn
  assert.equal(sacrifice(...at('3r1k4/10/10/3r6/10/10/10/K2D6 w - - 0 1', 'd1d5')), D); // for a Rook, which is still less
  assert.equal(sacrifice(...at('3q1k4/10/10/3q6/10/10/10/K2Q6 w - - 0 1', 'd1d5')), 0); // a fair trade
  assert.equal(sacrifice(...at('k9/10/10/10/10/2n7/10/Q3D4K b - - 0 1', 'c3a4')), 0);
  assert.equal(sacrifice(...at('k9/10/10/4p5/3N1N4/10/10/K9 w - - 0 1', 'a1a2')), 0); // forked: one Knight goes whatever is played
  assert.equal(sacrifice(...at('k9/10/10/1p8/2U7/10/10/K9 w - - 0 1', 'a1a2')), U); // left to be taken, though it could move
  assert.equal(sacrifice(...at('k9/10/10/2p7/1P8/10/10/K9 w - - 0 1', 'a1a2')), 0); // pawns don't count
  const was = E.fromFEN('1k8/10/10/1p8/2U7/10/10/K9 b - - 0 1'); assert.equal(sacrifice(...at('k9/10/10/1p8/2U7/10/10/K9 w - - 0 1', 'a1a2'), was), 0); // it was there to take a move ago
});
test('captures are counted to the end, and recaptures are recognised', () => {
  assert.equal(wins(...at('k9/10/2p7/3r6/10/10/10/K2D6 w - - 0 1', 'd1d5')), 500 - 850); assert.equal(wins(...at('k9/10/10/3r6/10/10/10/K2D6 w - - 0 1', 'd1d5')), 500);
  const [g, m] = at('k9/10/2p7/3R6/10/10/10/K9 b - - 0 1', 'c6d5');
  assert.ok(isRecapture(g, m, { to: 43, taken: -2 })); assert.ok(!isRecapture(g, m, { to: 43, taken: 0 })); assert.ok(!isRecapture(g, m, { to: 42, taken: -2 })); assert.ok(!isRecapture(g, m, null));
});
test('accuracy goes from 0 to 100, and bad moves lower it', () => {
  assert.equal(accuracy([]), null); assert.equal(accuracy([0, 0, 0]), 100); assert.ok(accuracy([1, 1, 1]) <= 1);
  assert.ok(accuracy([0, 0, .3]) < accuracy([0, 0, .1])); assert.ok(accuracy([0, 0, 0, 0, 0, 0, 0, 0, 0, .5]) > 30);
});
test('the sentences say what happens on the board', () => {
  const [g, m] = at('k9/10/10/7u2/10/10/10/K2Q6 w - - 0 1', 'd1f3'), n = E.play(g, m), line = (o = {}) => remark({ g, m, kind: 'blunder', who: YOU, foe: COMPUTER, best: E.fromUci(g, 'd1d8'), ...o });
  assert.equal(line({ reply: E.fromUci(n, 'h5f3') }), 'Blunder. The Unicorn can go to f3 and take your Queen.');
  const [g2, m2] = at('k9/10/10/7u2/10/10/3Q6/K9 w - - 0 1', 'd2f4'), n2 = E.play(g2, m2);
  assert.equal(remark({ g: g2, m: m2, kind: 'blunder', who: YOU, foe: COMPUTER, reply: E.fromUci(n2, 'h5f4') }), 'Blunder. The Unicorn can jump to f4 and take your Queen.');
  assert.equal(remark({ g: g2, m: m2, kind: 'blunder', who: person('White'), foe: person('Black'), reply: E.fromUci(n2, 'h5f4') }), 'Blunder. The Unicorn can jump to f4 and take White’s Queen.');
  assert.equal(line(), 'Blunder. Moving the Queen to d8 was better.'); assert.equal(line({ kind: 'miss' }), 'Miss. The computer slipped, and moving the Queen to d8 would have punished it.');
  assert.equal(line({ before: { mate: 3 } }), 'Blunder. You had a checkmate in 2 moves.'); assert.equal(line({ kind: 'miss', best: E.fromUci(g, 'd1h5') }), 'Miss. The computer slipped, and you could have taken the Unicorn on h5.');
  assert.equal(line({ kind: 'brilliant', sac: D, after: { mate: -4 } }), 'Brilliant! You gave up your Dragon and the attack wins.');
  for (const k of KINDS) { assert.ok(line({ kind: k.id, sac: D }).length < 90); assert.match(decodeURIComponent(sealURL(k.id)), /^data:image\/svg\+xml,<svg/); }
  for (const k of [...BAD, ...BIG]) assert.ok(KINDS.some(x => x.id === k));
});

// ---------- a whole review, by the Kingdom Engine ----------
const { instance: { exports: x } } = await WebAssembly.instantiate(readFileSync(new URL('../vendor/kingdom/kingdom.wasm', import.meta.url)), { env: { kingdom_now: () => performance.now() } });
x.__wasm_call_ctors?.(); const engine = x.kingdom_open(8), out = x.blood_alloc(256, 16) >>> 0;
const look = async (fen, moves, ms) => {
  const b = new TextEncoder().encode(`position fen ${fen} moves ${moves.join(' ')}`), a = x.blood_alloc(b.length, 16) >>> 0; new Uint8Array(x.memory.buffer).set(b, a);
  const n = x.kingdom_best(engine, a, b.length, Math.min(ms, 60), 0, out, 256); x.blood_free(a, b.length);
  const [move, v] = new TextDecoder().decode(new Uint8Array(x.memory.buffer, out, n)).split(' '), far = Math.abs(v); return { move, score: +v, mate: far > 30000 ? Math.sign(v) * (31000 - far) : 0 };
};
function game(fen, uci) {
  let g = Object.assign(fen ? E.fromFEN(fen) : E.newGame(), {}); g.start = E.toFEN(g); g.uci = []; const past = [];
  for (const t of uci) { const m = E.fromUci(g, t); assert.ok(m != null, t); const n = E.play(g, m); n.start = g.start; n.uci = [...g.uci, t]; past.push({ g, san: E.san(g, m), taken: g.b[E.takenAt(m, g.turn)] }); g = n; }
  return { past, g };
}
const who = { 1: YOU, '-1': COMPUTER };
test('the engine’s score is for the side to move, and a mate is counted in half moves', async () => {
  assert.ok((await look('rnab1kbcnr/pppppppppp/10/10/10/10/PPPPPPPPPP/RNABQKBCNR w KQkq - 0 1', [], 60)).score > 500); assert.ok((await look('rnab1kbcnr/pppppppppp/10/10/10/10/PPPPPPPPPP/RNABQKBCNR b KQkq - 0 1', [], 60)).score < -500);
  assert.equal((await look('k9/pp8/10/10/10/10/10/4C4K w - - 0 1', [], 60)).mate, 1); assert.equal((await look('k9/8R1/9R/10/10/10/10/K9 b - - 0 1', [], 60)).mate, -2);
});
test('a review finds a hung Queen and the checkmate that was missed', async () => {
  const steps = [], x1 = game(null, ['f2f3', 'a7a6', 'e1h4', 'i8h6', 'h4h6', 'g7h6', 'a2a3']), r = await analyse({ ...x1, who, judge: { look, quick: 5 }, progress: p => steps.push(p) });
  assert.equal(r.rows.length, 7); assert.equal(r.line.length, 8); assert.ok(r.line.every(v => v >= 0 && v <= 1)); assert.ok(steps.every((p, i) => !i || p >= steps[i - 1]) && steps.at(-1) === 1);
  assert.equal(r.rows[4].kind, 'blunder'); assert.match(r.rows[4].text, /^Blunder\. The .* can .* to h6 and take your Queen\.$/); assert.ok(r.rows[4].best); assert.ok(r.rows[5].loss < .05); assert.notEqual(r.rows[5].kind, 'great'); // a plain recapture
  assert.ok(r.accuracy[1] > r.accuracy[0]);
  const m = game('k9/pp5p2/10/10/10/10/10/4C4K w - - 0 1', ['e1e7', 'h7h6', 'e7e8']), s = await analyse({ ...m, who, judge: { look, quick: 5 } });
  assert.equal(s.line.at(-1), 1); assert.match(s.rows[2].text, /checkmate/);
});
test('a shuffled start and a game begun by Black can be reviewed', async () => {
  let seed = 5; const g = E.newGame({ shuffle: true, rnd: () => (seed = seed * 16807 % 2147483647) / 2147483647 }), m = E.legal(g, 1)[0];
  assert.equal((await analyse({ ...game(E.toFEN(g), [E.uci(m)]), who, judge: { look, quick: 5 } })).rows.length, 1);
  const b = await analyse({ ...game('4k5/pppp6/10/10/10/10/PPPP6/4K5 b - - 0 1', ['a7a6']), who, judge: { look, quick: 5 } }); assert.equal(b.accuracy[0], null); assert.ok(b.accuracy[1] >= 0);
});
test('leaving stops the work, and a broken engine is reported', async () => {
  let n = 0; await assert.rejects(analyse({ ...game(null, ['e2e4', 'e7e5']), who, judge: { look, quick: 5 }, going: () => ++n < 3 }), Stopped); assert.ok(n < 6);
  await assert.rejects(analyse({ ...game(null, ['e2e4']), who, judge: { look: async () => null, quick: 5 } }), /no answer/);
});
test('Try again accepts the best move and explains a bad one', async () => {
  const { g } = game(null, ['f2f3', 'a7a6', 'e1h4', 'i8h6']), row = { top: .55, best: 'h4g3' };
  const ok = await tryOut({ g, uci: g.uci, m: E.fromUci(g, 'h4g3'), row, who, judge: { look } }); assert.ok(ok.right && ok.kind === 'best');
  const no = await tryOut({ g, uci: g.uci, m: E.fromUci(g, 'h4h6'), row, who, judge: { look } }); assert.ok(!no.right && no.kind === 'blunder'); assert.match(no.text, /Queen/);
});
test('the built-in engine can review too', () => {
  assert.equal(judge(E.fromFEN('k9/pp8/10/10/10/10/10/4D4K w - - 0 1'), 200).mate, 1); assert.ok(judge(E.fromFEN('k9/8R1/9R/10/10/10/10/K9 b - - 0 1'), 200).mate < 0);
  const r = judge(E.fromFEN('rnub1kbdnr/pppppppppp/10/10/10/10/PPPPPPPPPP/RNUBQKBDNR w KQkq - 0 1'), 100); assert.ok(r.score > 500 && E.legal(E.newGame(), 1).includes(r.move));
});
