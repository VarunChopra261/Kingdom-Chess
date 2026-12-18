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
// strength: 'hard' plays at about 1900 Elo, 'master' at full strength.
// ms: how long to think. The game works this out from the clock, so the engine never plays slowly.
export function best(fen, moves, { strength, ms = 1500 }) {
  const job = queue.then(async () => {
    const limit = strength === 'hard';
    const setup = `${limit}`;
    if (setup !== current) { say(`setoption name UCI_LimitStrength value ${limit}\nsetoption name UCI_Elo value 1900`); current = setup; }
    const done = hear(/^bestmove/);
    say(`position fen ${fen}${moves.length ? ' moves ' + moves.join(' ') : ''}`);
    say(`go movetime ${Math.max(50, Math.round(ms))}`);
    const line = await done;
    return line.split(/\s+/)[1];
  });
  queue = job.catch(() => {});
  return job;
}

// Ends a search early, for example when a new game starts while the engine is thinking.
export function stop() { if (sf) say('stop'); }
