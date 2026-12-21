// Small sounds made in code, so there are no audio files to load.
let ctx, on = true;
export const setSound = v => { on = v; };
function tone(f, at, len, vol = .12, type = 'triangle', to = f) {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0006, t + len);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len + .02);
}
const SOUNDS = {
  pick: () => tone(520, 0, .07, .06),
  move: () => { tone(210, 0, .09, .2); tone(420, 0, .04, .06); },
  jump: () => { tone(330, 0, .22, .09, 'sine', 990); tone(210, .2, .09, .16); },
  take: () => { tone(160, 0, .16, .24, 'triangle', 70); tone(660, .03, .12, .08); },
  danger: () => { tone(440, 0, .13, .1); tone(370, .14, .2, .1); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * .12, .34, .12)),
  draw: () => [440, 440].forEach((f, i) => tone(f, i * .18, .3, .1)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, i * .17, .34, .1)),
};
export function sound(name) {
  if (!on) return;
  try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume(); SOUNDS[name](); } catch { /* no audio here */ }
}
