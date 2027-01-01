// One short, friendly sentence about a move, for the Game Review. Every claim in it is checked on the board or comes from the engine.
import { game as E, NAMES, N, K, U, D, P, from, to, flag, promo, CASTLE } from './rules.js';
import { wins, REAL } from './ratings.js';

const named = p => NAMES[Math.abs(p)], PIECE = REAL; // capturing this much or more, after any recapture, is winning a piece
const jumps = (g, m) => [N, U, D].includes(Math.abs(g.b[from(m)])) && Math.abs(E.X(from(m)) - E.X(to(m))) * Math.abs(E.Y(from(m)) - E.Y(to(m))) === 2;
const way = (g, m) => jumps(g, m) ? 'jump' : Math.abs(g.b[from(m)]) === K ? 'step' : 'go';
// Who a sentence is about. own: their pieces when they are the subject. of: their pieces when they aren't.
export const YOU = { name: 'You', own: 'your', of: 'your', you: true }, COMPUTER = { name: 'The computer', own: 'its', of: 'the computer’s' };
export const person = name => ({ name, own: 'their', of: `${name}’s` });
const low = w => w.you ? 'you' : w.name.replace(/^The/, 'the');
const mates = (g, m) => E.result(E.play(g, m))?.why === 'mate';
const moving = (g, m) => flag(m) === CASTLE ? 'castling' : g.b[to(m)] ? `taking the ${named(g.b[to(m)])} on ${E.name(to(m))}` : `moving the ${named(g.b[from(m)])} to ${E.name(to(m))}`;
const inMoves = mate => { const k = Math.ceil(mate / 2); return k === 1 ? 'one move' : `${k} moves`; };
const cap = s => s[0].toUpperCase() + s.slice(1);

// g: the position before move m. kind: its rating. who, foe: the player and the opponent, as above.
// best: the engine's move here. reply: its answer to m, or null. before, after: its scores for the side to move, before m and after it.
// chance: the player's winning chance after m. sac: the piece given up. turned: the move turned the game around.
export function remark({ g, m, kind, who, foe, best = null, reply = null, before = {}, after = {}, chance = .5, sac = 0, turned = false }) {
  const n = E.play(g, m), taken = g.b[E.takenAt(m, g.turn)], won = taken && wins(g, m) >= PIECE;
  if (kind === 'brilliant') return `Brilliant! ${who.name} gave up ${who.own} ${NAMES[sac]} and ${after.mate < 0 ? 'the attack wins' : chance >= .7 ? `${who.you ? 'you’re' : 'is'} winning` : 'it works'}.`;
  if (mates(g, m)) return `${kind === 'great' ? 'Great!' : 'Best.'} That’s checkmate!`;
  if (kind === 'great') return turned ? `Great! This turns the game around${won ? ` and wins the ${named(taken)}` : ''}.` : 'Great! This was the only good move.';
  if (kind === 'best') {
    if (promo(m)) return `Best. The Pawn becomes a ${NAMES[promo(m)]}.`;
    if (won) return `Best. ${who.name} won the ${named(taken)}.`;
    if (after.mate < 0 && before.mate > 0 && before.mate <= -after.mate) return `Best. Still winning, though there was checkmate in ${inMoves(before.mate)}.`;
    if (after.mate < 0) return `Best. ${who.name} can force checkmate.`;
    if (flag(m) === CASTLE) return 'Best. Castling tucks the King away and wakes up the Rook.';
    if (E.inCheck(n.b, n.turn)) return 'Best. A strong check.';
    return `Best. ${['Nothing was stronger here', 'Just what the position needed', `${who.name} found the top move`][(from(m) + to(m)) % 3]}.`;
  }
  if (kind === 'excellent') return 'Excellent. Just about as good as the best move.';
  if (kind === 'good') return 'Good. A solid move, though there was a slightly better one.';

  const word = { inaccuracy: 'Inaccuracy.', mistake: 'Mistake.', miss: 'Miss.', blunder: 'Blunder.' }[kind];
  // What the opponent can do now, unless the best move allowed it too.
  const rest = best != null && best !== m && reply != null ? E.play(g, best) : null, same = rest && E.fromUci(rest, E.uci(reply));
  const anyway = same != null && rest.b[from(reply)] === n.b[from(reply)] && rest.b[to(reply)] === n.b[to(reply)] && (mates(n, reply) ? mates(rest, same) : wins(rest, same) >= PIECE);
  if (reply != null && kind !== 'miss' && !anyway) {
    const p = named(n.b[from(reply)]), t = n.b[to(reply)], mover = `The ${p} can ${way(n, reply)} to ${E.name(to(reply))}`;
    if (mates(n, reply)) return `${word} ${mover}, and that’s checkmate.`;
    if (after.mate > 0 && !(before.mate < 0)) return `${word} ${foe.name} can now force checkmate.`;
    if (t && Math.abs(t) !== P && wins(n, reply) >= PIECE) return `${word} ${mover} and take ${who.of} ${named(t)}.`;
  }
  const slip = kind === 'miss' ? `${word} ${foe.name} slipped, and ${low(who)}` : `${word} ${who.name}`;
  if (before.mate > 0) return `${slip} had a checkmate in ${inMoves(before.mate)}.`;
  if (best == null) return `${word} There was something better.`;
  const prize = g.b[to(best)];
  if (prize && Math.abs(prize) !== P && wins(g, best) >= PIECE) return `${slip} could have taken the ${named(prize)} on ${E.name(to(best))}.`;
  return kind === 'miss' ? `${word} ${foe.name} slipped, and ${moving(g, best)} would have punished it.` : `${word} ${cap(moving(g, best))} was better.`;
}
