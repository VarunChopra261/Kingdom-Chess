import { choose, judge } from './ai.js';
onmessage = e => { const { id, game, opt, look } = e.data; postMessage({ id, ...(look ? judge(game, look) : { move: choose(game, opt) }) }); };
