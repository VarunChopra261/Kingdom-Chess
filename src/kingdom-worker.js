// Runs the Kingdom Engine (vendor/kingdom/) away from the page, so that the board never freezes while it thinks.
// It answers { id, start, moves, elo, ms } with { id, move, score }. elo 0 is full strength. score is for the side to move, in hundredths of a pawn. An empty move means the engine found none.
let ex, handle, out, last = null;
const enc = new TextEncoder(), dec = new TextDecoder(), OUT = 256;

async function open() {
  const res = await fetch(new URL('../vendor/kingdom/kingdom.wasm', import.meta.url)); if (!res.ok) throw new Error(`kingdom.wasm: ${res.status}`);
  // Not instantiateStreaming: that needs the server to call the file application/wasm, and some phones' app servers don't.
  ({ instance: { exports: ex } } = await WebAssembly.instantiate(await res.arrayBuffer(), { env: { kingdom_now: () => performance.now() } }));
  ex.__wasm_call_ctors?.();
  handle = ex.kingdom_open(32); out = ex.blood_alloc(OUT, 16) >>> 0; // 32 MB for positions it has already looked at
  if (!handle || !out) throw new Error('no memory for the engine');
}
function best(start, moves, elo, ms) {
  if (start !== last || moves.length < 2) { ex.kingdom_clear(handle); last = start; } // a new game
  const text = enc.encode(`position fen ${start}${moves.length ? ' moves ' + moves.join(' ') : ''}`), at = ex.blood_alloc(text.length, 16) >>> 0;
  if (!at) throw new Error('no memory for the position');
  new Uint8Array(ex.memory.buffer).set(text, at); // the engine's memory can move when it grows, so look it up every time
  const n = ex.kingdom_best(handle, at, text.length, ms, elo, out, OUT); ex.blood_free(at, text.length);
  const [move, score] = dec.decode(new Uint8Array(ex.memory.buffer, out, n)).split(' '); return { move, score: +score || 0 };
}
onmessage = ({ data: { id, start, moves, elo, ms } }) => {
  try { postMessage({ id, ...best(start, moves, elo, ms) }); } catch (e) { postMessage({ failed: String(e) }); }
};
open().then(() => postMessage({ ready: true }), e => postMessage({ failed: String(e) }));
