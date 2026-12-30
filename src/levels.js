// The computer's levels, named by an approximate Elo rating.
// ai: settings for the built-in engine (src/ai.js), which plays every level up to 1400 on every device.
// elo and ms: from 1600 up, Fairy-Stockfish's own rating limit and thinking time. Where it can't run, the game
// offers levels only up to TOP_BUILT_IN, played by the built-in engine at its best.
// The ratings up to 1400 were set by playing the levels against each other and against Fairy-Stockfish
// (tools/ladder.js does it again). They have not been measured against people.
import { P, N, B, R, Q, U, D } from './rules.js';

export const FRIEND = 0, MAX = 9999, TOP_BUILT_IN = 1600;
export const BEST = { depth: 20, noise: 0, slip: 0, ms: 1600 }; // the built-in engine at its best

// depth 1 and 2 finish quickly even on slow phones, so these levels are equally strong everywhere.
const easy = (depth, noise, slip) => ({ depth, noise, slip, ms: 900 });
export const LEVELS = [
  { id: 250, name: 'New to chess', face: P, ai: easy(1, 600, .6) },
  { id: 400, name: 'Beginner', face: P, ai: easy(1, 440, .44) },
  { id: 600, name: 'Beginner', face: P, ai: easy(1, 330, .33) },
  { id: 800, name: 'Casual', face: N, ai: easy(1, 220, .18) },
  { id: 1000, name: 'Casual', face: N, ai: easy(1, 160, .1) },
  { id: 1200, name: 'Intermediate', face: B, ai: easy(1, 65, .02) },
  { id: 1400, name: 'Intermediate', face: B, ai: easy(2, 140, .01) },
  { id: 1600, name: 'Advanced', face: R, ai: BEST, elo: 1600, ms: 900 },
  { id: 1800, name: 'Advanced', face: R, ai: BEST, elo: 1800, ms: 900 },
  { id: 2000, name: 'Expert', face: U, ai: BEST, elo: 2000, ms: 900 },
  { id: 2200, name: 'Expert', face: U, ai: BEST, elo: 2200, ms: 900 },
  { id: 2400, name: 'Master', face: D, ai: BEST, elo: 2400, ms: 1200 },
  { id: 2600, name: 'Grandmaster', face: D, ai: BEST, elo: 2600, ms: 1500 },
  { id: 2800, name: 'Grandmaster', face: D, ai: BEST, elo: 2800, ms: 2000 },
  { id: MAX, name: 'Full strength', face: Q, ai: { ...BEST, ms: 3000 }, elo: null, ms: 2000 },
];
// The Kingdom Engine (src/kingdom.js), a separate opponent with one strength: its best. Its id only has to differ from every
// rating, because saves and records use it. ai: only its time limit is used, if the built-in engine has to step in.
export const KINGDOM = 10001, KINGDOM_LEVEL = { id: KINGDOM, name: 'Preview', face: U, ai: { ...BEST, ms: 3000 }, ms: 2000 };
export const level = id => id === KINGDOM ? KINGDOM_LEVEL : LEVELS.find(l => l.id === id) || LEVELS[2];
export const label = id => id === KINGDOM ? 'Kingdom Engine' : id === MAX ? 'Max' : String(id);

// Saves from before the ratings had four levels: 0 easy, 1 medium, 2 hard, 3 master, and 4 for a friend.
// Turns such a save into today's, with each level's record moved to the closest rating.
const OLD = [1000, 1400, 1800, MAX, FRIEND];
export function upgrade(saved) {
  const v = saved.opt?.v || 0; if (!saved.opt || v >= 3) return saved;
  const id = foe => OLD[foe] ?? 600, out = { ...saved, opt: { ...saved.opt, v: 3 } };
  if ('foe' in saved.opt) out.opt.foe = !v && saved.opt.foe === 3 ? FRIEND : id(saved.opt.foe); // before Master existed, 3 meant a friend
  if (saved.recent) out.recent = { ...saved.recent, foe: id(saved.recent.foe) };
  if (saved.stats) out.stats = Object.fromEntries(Object.entries(saved.stats).map(([k, r]) => [id(+k), r]));
  return out;
}
