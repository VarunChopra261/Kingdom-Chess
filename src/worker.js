import { choose, LEVELS } from './ai.js';
// ms, when given, replaces the level's thinking time (used with a chess clock).
onmessage = e => { const { id, game, level, ms } = e.data; postMessage({ id, move: choose(game, level, ms ? { ...LEVELS[level], ms } : LEVELS[level]) }); };
