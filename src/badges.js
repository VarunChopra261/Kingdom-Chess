// The badges of the Game Review: round wax seals, each with its own colour and sign, drawn as SVG.
// The signs are drawn as shapes, not text, so they look the same everywhere and need no font.
const bang = x => `<path d="M${x} 29V54" stroke-width="11"/><circle cx="${x}" cy="71" r="6.5" fill="currentColor" stroke="none"/>`;
const ask = x => `<path d="M${x - 11} 39C${x - 11} 25 ${x + 12} 25 ${x + 12} 39C${x + 12} 48 ${x} 48 ${x} 57" stroke-width="9.5"/><circle cx="${x}" cy="72" r="6" fill="currentColor" stroke="none"/>`;
const SEALS = { // colour, its edge, the sign's colour, the sign
  brilliant: ['#8a3ffc', '#5a1fb8', '#fff', bang(38) + bang(62)],
  great: ['#2b6ff2', '#1746a8', '#fff', bang(50)],
  best: ['#1f9150', '#0f6334', '#fff', '<path d="M27 66L23 36L38 48L50 27L62 48L77 36L73 66z" fill="currentColor" stroke-width="5"/>'], // a crown
  excellent: ['#4aa83c', '#2c7522', '#fff', '<path d="M34 31H66L78 46L50 74L22 46z" fill="currentColor" stroke-width="4"/><path d="M24 46H76M50 72L39 46L50 32L61 46z" stroke="#4aa83c" stroke-width="3.5"/>'], // a cut gem
  good: ['#3d8a94', '#22606a', '#fff', '<path d="M50 25C57 31 66 33 74 33C75 52 67 67 50 76C33 67 25 52 26 33C34 33 43 31 50 25z" fill="currentColor" stroke-width="3"/>'], // a shield
  inaccuracy: ['#f6c321', '#a97a00', '#3a2a00', ask(37) + bang(65)],
  mistake: ['#ef7d1a', '#a94e00', '#fff', ask(49)],
  miss: ['#d8478f', '#94235c', '#fff', '<circle cx="50" cy="50" r="21" stroke-width="7"/><path d="M28 72L72 28" stroke-width="8"/>'], // a target, struck out
  blunder: ['#d5202f', '#8c0d19', '#fff', ask(34) + ask(66)],
};
// The scalloped edge of a seal: fourteen soft bumps around a circle.
const edge = (() => {
  const n = 14, at = (r, a) => `${(50 + r * Math.sin(a)).toFixed(1)} ${(50 - r * Math.cos(a)).toFixed(1)}`, step = 2 * Math.PI / n;
  return `M${at(43, 0)}${Array.from({ length: n }, (_, i) => `Q${at(51, (i + .5) * step)} ${at(43, (i + 1) * step)}`).join('')}z`;
})();
const urls = {};
export const sealColor = kind => SEALS[kind][0];
export function sealURL(kind) {
  const [fill, dark, ink, sign] = SEALS[kind];
  return urls[kind] ??= 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 100 100"><path d="${edge}" fill="${fill}" stroke="#fff" stroke-width="8" stroke-linejoin="round"/><path d="${edge}" fill="${fill}" stroke="${dark}" stroke-width="3" stroke-linejoin="round"/><g color="${ink}" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${sign}</g></svg>`);
}
