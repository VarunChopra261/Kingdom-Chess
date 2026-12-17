import { choose } from './ai.js';
onmessage = e => postMessage({ id: e.data.id, move: choose(e.data.game, e.data.level) });
