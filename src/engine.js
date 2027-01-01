// Fairy-Stockfish, a free and very strong chess engine that knows this 10 by 8 board (as "Capablanca chess"),
// running in WebAssembly. It needs the browser's shared memory, which a page only gets when its server sends
// cross-origin isolation headers: the desktop and Android apps do, a plain web page usually doesn't.
// When it can't start, start() resolves to false and the game uses its built-in engine instead.

let sf = null, ready = null, queue = Promise.resolve(), current = '';
const listeners = new Set();
const hear = re => new Promise(ok => { const f = l => { if (re.test(l)) { listeners.delete(f); ok(l); } }; listeners.add(f); });
const say = cmd => { for (const c of cmd.split('\n')) sf.postMessage(c); };

export function start() {
  return ready ??= new Promise(ok => {
    let shared = false;
    try { shared = typeof SharedArrayBuffer === 'function' && !!new WebAssembly.Memory({ initial: 1, maximum: 1, shared: true }); } catch { /* no shared memory here */ }
    if (!shared) return ok(false);
    const give = v => { clearTimeout(timer); ok(v); }, timer = setTimeout(() => give(false), 20000);
    const s = document.createElement('script');
    s.src = new URL('../vendor/fsf/stockfish.js', import.meta.url).href;
    s.onerror = () => give(false);
    s.onload = async () => {
      try {
        sf = await window.Stockfish();
        sf.addMessageListener(l => { for (const f of [...listeners]) f(l); });
        const ok1 = hear(/^uciok/); say('uci'); await ok1;
        const ok2 = hear(/^readyok/); say('setoption name UCI_Variant value capablanca\nisready'); await ok2;
        give(true);
      } catch { give(false); }
    };
    document.head.append(s);
  });
}

// Best move for a position, as UCI text such as "e2e4" or "c7c8a".
// elo: the rating to play at, or null for full strength.
// ms: how long to think. The game works this out from the clock, so the engine never plays slowly.
export const best = (fen, moves, { elo = null, ms = 1500 }) => search(fen, moves, elo, Math.max(50, ms)).then(r => r.move);
// The best move at full strength and the score for the side to move, for the Game Review: { move, score, mate }, with the score in
// hundredths of a pawn and mate in half moves, negative when the side to move is the one being mated.
export const look = (fen, moves, ms) => search(fen, moves, null, ms);
function search(fen, moves, elo, ms) {
  const job = queue.then(async () => {
    const setup = String(elo);
    if (setup !== current) { say(`setoption name UCI_LimitStrength value ${elo != null}${elo != null ? `\nsetoption name UCI_Elo value ${elo}` : ''}`); current = setup; }
    let info = ''; const note = l => { if (/^info .*\bscore (cp|mate) /.test(l) && !/(lower|upper)bound/.test(l)) info = l; }; listeners.add(note);
    const done = hear(/^bestmove/);
    say(`position fen ${fen}${moves.length ? ' moves ' + moves.join(' ') : ''}`);
    say(`go movetime ${Math.max(1, Math.round(ms))}`);
    const line = await done; listeners.delete(note);
    const [, kind, v] = /\bscore (cp|mate) (-?\d+)/.exec(info) || [null, 'cp', 0];
    return { move: line.split(/\s+/)[1], score: kind === 'cp' ? +v : 0, mate: kind === 'mate' ? (v > 0 ? 2 * v - 1 : 2 * v) : 0 };
  });
  queue = job.catch(() => {});
  return job;
}

// Ends a search early, for example when a new game starts while the engine is thinking.
export function stop() { if (sf) say('stop'); }
