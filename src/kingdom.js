// The Kingdom Engine: a chess engine made for this board, written in Blood and running in WebAssembly. It is a
// separate opponent that players choose in the menu, and is still in preview.
// Unlike Fairy-Stockfish it needs no shared memory, so it also runs on a plain web page. It does need a browser
// with WebAssembly SIMD (Chrome 91, Firefox 89, Safari 16.4 or later). Where it can't start, start() resolves to
// false and the game goes on with the standard engine.

const PATIENCE = 20000; // how long to wait for it to load, and past its thinking time for a move, before giving up
let worker = null, ready = null, up = false, turn = 0, job = null; // up: loaded and waiting. job: the search under way, { id, ok, no, timer }

function close(e) { // the engine is gone: whoever waits for a move hears it, and the next start() loads it again
  worker?.terminate(); worker = ready = null; up = false; const j = job; job = null; if (!j) return;
  clearTimeout(j.timer); if (e) j.no(e); else j.ok(null);
}
export function start() {
  return ready ??= new Promise(ok => {
    let w; const lost = e => { clearTimeout(timer); ok(false); if (w && w === worker) close(new Error(e)); }, timer = setTimeout(() => lost('took too long to load'), PATIENCE);
    try { w = worker = new Worker(new URL('./kingdom-worker.js', import.meta.url), { type: 'module' }); } catch (e) { return lost(String(e)); }
    w.onerror = e => lost(e.message || 'the worker failed');
    w.onmessage = ({ data }) => {
      if (w !== worker) return;
      if (data.failed) { console.warn('Kingdom Engine:', data.failed); return lost(data.failed); }
      if (data.ready) { clearTimeout(timer); up = true; return ok(true); }
      if (data.id === job?.id) { const j = job; job = null; clearTimeout(j.timer); j.ok(data); }
    };
  });
}

// The best move for a position, as UCI text such as "e2e4" or "c7c8a", or null if stop() ended the search.
// elo: the rating to play at, or null for full strength. ms: how long it may think. The lower ratings need far less.
// Rejects when the engine can't run or doesn't answer.
export const best = async (fen, moves, { elo = null, ms }) => (await ask(fen, moves, elo ?? 0, Math.max(50, ms)))?.move ?? null;
// The best move at full strength and the score for the side to move, for the Game Review: { move, score, mate }, with mate in
// half moves, negative when the side to move is the one being mated. null if stop() ended the search.
export async function look(fen, moves, ms) {
  const r = await ask(fen, moves, 0, ms), far = r && Math.abs(r.score); if (!r) return null; if (!r.move) throw new Error('the engine can’t read this position');
  return { move: r.move, score: r.score, mate: far > MATE - 1000 ? Math.sign(r.score) * (MATE - far) : 0 };
}
const MATE = 31000; // the engine scores a checkmate n half moves away as this less n
async function ask(fen, moves, elo, ms) {
  if (job) stop();
  if (!await start()) throw new Error('the Kingdom Engine can’t run here');
  return new Promise((ok, no) => {
    const id = ++turn; ms = Math.max(1, Math.round(ms));
    job = { id, ok, no, timer: setTimeout(() => close(new Error('no answer')), ms + PATIENCE) };
    worker.postMessage({ id, start: fen, moves, elo, ms });
  });
}

// Ends a search early. A search can't be interrupted from outside, so this drops the engine and loads a fresh one.
export function stop() { if (job) { close(); start(); } }

// Lets go of its memory while another opponent plays. The next start() loads it again.
export function rest() { if (up && !job) close(); }
