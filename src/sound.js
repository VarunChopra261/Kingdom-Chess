// The game's sounds: soft wooden pieces on a board, and quiet piano notes for check, promotion and the end of a game.
// The files in src/sounds/ were generated with ElevenLabs. If one can't load, a simple tone made in code plays instead.
const FILES = { move: ['move-1', 'move-2', 'move-3'], take: ['take'], castle: ['castle'], promote: ['promote'], check: ['check'], win: ['win'], draw: ['draw'], lose: ['lose'] };
// Players can turn each kind off by itself in Settings.
const KIND = { move: 'piece', take: 'piece', castle: 'piece', promote: 'piece', check: 'check', win: 'end', draw: 'end', lose: 'end' };
let ctx, out, set = { sound: true, volume: 100, piece: true, check: true, end: true }, turn = 0;
const clips = {}; // name: the decoded sound, once it has loaded

const loud = () => (set.volume / 100) ** 2; // squared, because ears hear loudness on a curve
export function setSound(v) { set = { ...set, ...v }; if (out) out.gain.value = loud(); }

// Loads and decodes every file early, so the first move is not late. An offline context may do this before the first tap.
export async function loadSounds() {
  let dec; try { dec = new OfflineAudioContext(1, 1, 44100); } catch { return; }
  await Promise.all(Object.values(FILES).flat().map(async n => {
    try { const r = await fetch(new URL(`./sounds/${n}.mp3`, import.meta.url)); if (r.ok) clips[n] = await dec.decodeAudioData(await r.arrayBuffer()); } catch { /* the tone plays instead */ }
  }));
}

function tone(f, at, len, vol = .12, type = 'triangle', to = f) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * .4, t + .008); g.gain.exponentialRampToValueAtTime(.0006, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .02);
}
const knock = at => { tone(210, at, .09, .2); tone(420, at, .04, .06); };
const TONES = {
  move: () => knock(0),
  castle: () => { knock(0); knock(.14); },
  take: () => { tone(160, 0, .16, .24, 'triangle', 70); tone(660, .03, .12, .08); },
  promote: () => [784, 1047, 1319].forEach((f, i) => tone(f, i * .07, .25, .08)),
  check: () => { tone(440, 0, .13, .1); tone(370, .14, .2, .1); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .12, .34, .12)),
  draw: () => [440, 440].forEach((f, i) => tone(f, i * .18, .3, .1)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, i * .17, .34, .1)),
};
export function sound(name) {
  if (!set.sound || !set[KIND[name]] || !set.volume) return;
  try {
    if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = loud(); out.connect(ctx.destination); }
    if (ctx.state !== 'running') ctx.resume();
    const takes = FILES[name], clip = clips[takes[turn++ % takes.length]];
    if (!clip) return TONES[name]();
    const s = ctx.createBufferSource(); s.buffer = clip;
    if (KIND[name] === 'piece') s.playbackRate.value = .96 + Math.random() * .08; // no two knocks sound quite the same
    s.connect(out); s.start(ctx.currentTime + (KIND[name] === 'end' ? .25 : 0)); // a result waits for the last knock to fade
  } catch { /* no audio here */ }
}
