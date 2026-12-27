import { choose } from './ai.js';
onmessage = e => { const { id, game, opt } = e.data; postMessage({ id, move: choose(game, opt) }); };
