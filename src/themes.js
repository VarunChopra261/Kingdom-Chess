// Board themes: square colours, the island under the board, and the sky behind it.
export const THEMES = [
  { id: 'meadow', name: 'Meadow', light: '#eeeed2', dark: '#769656', rim: '#8a5a3c', rock: '#a88464', sky: 'linear-gradient(#5fb6f0,#a9dcfb 55%,#fde3c7)' },
  { id: 'wood', name: 'Wood', light: '#f0d9b5', dark: '#b58863', rim: '#5e3a22', rock: '#7c5a40', sky: 'linear-gradient(#ea9a5b,#f5c992 55%,#fbe8d0)' },
  { id: 'ocean', name: 'Ocean', light: '#dee3e6', dark: '#8ca2ad', rim: '#3c5664', rock: '#5d7b8b', sky: 'linear-gradient(#0d5c85,#3f9cc4 55%,#a6dbe9)' },
  { id: 'night', name: 'Night', light: '#d4d1f2', dark: '#8a83cf', rim: '#27235f', rock: '#38327e', sky: 'radial-gradient(circle at 50% 35%,#3d3696,#16133f 75%)' },
  { id: 'candy', name: 'Candy', light: '#fde8f1', dark: '#e991b9', rim: '#a3477b', rock: '#cf79a6', sky: 'linear-gradient(#b99af2,#f3c3e5 55%,#ffeaf4)' },
];
// The two looks of the 3D board, and the one look of the 2D board.
export const STYLES = [{ id: 'sculpted', name: 'New', note: 'Smooth and detailed' }, { id: 'classic', name: 'Classic', note: 'Bold and playful' }];
export const STYLE2D = { id: 'flat', name: 'Classic', note: 'Flat pieces, clear at a glance' };
// Marks on the 2D board, the same in scene.js and flat.js: a colour and how solid it is.
export const MARKS2D = { move: ['#000000', .24], risky: ['#ff7a00', .92], take: ['#000000', .26], pick: ['#ffff33', .5], last: ['#ffff33', .5], hint: ['#23b4e0', .7], check: ['#f0322a', .8], cursor: ['#1d1747', 1], pre: ['#e0479e', .6], predot: ['#e0479e', .9], spot: ['#ff9500', .7] };
export const DOT = .165, RING = [.4, .49]; // sizes of the dot, and of the ring's inner and outer edge, in squares
// Planning arrows, on every board. arrow() gives the outline of one from point a to point b, in squares. Like a knight's jump,
// an arrow two squares one way and one to the side turns a corner.
export const ARROW = ['#ff9500', .85];
// fat: how much wider to draw it all round, for the light edge of the review's arrow.
export const BETTER = ['#0f8fc4', 1], EDGE = '#ffffff'; // the better move, in the Game Review
export const BADGE = { size: .52, x: .27, z: -.27 }; // a review badge on its square, in squares: near the top right corner, and inside the board
export function arrow([ax, ay], [bx, by], fat = 0) {
  const dx = bx - ax, dy = by - ay, L = Math.abs(dx * dy) === 2, w = .1 + fat, wide = .27 + fat * 2, head = .42 + fat, start = .3 - fat;
  const turn = L ? (Math.abs(dx) > Math.abs(dy) ? [bx, ay] : [ax, by]) : null;
  const dir = ([x, y], [X, Y]) => { const d = Math.hypot(X - x, Y - y); return [(X - x) / d, (Y - y) / d]; };
  const u = dir([ax, ay], turn || [bx, by]), v = turn ? dir(turn, [bx, by]) : u, nx = bx - v[0] * head, ny = by - v[1] * head;
  const side = k => [[ax + u[0] * start - u[1] * k * w, ay + u[1] * start + u[0] * k * w], ...(turn ? [[turn[0] - (u[1] + v[1]) * k * w, turn[1] + (u[0] + v[0]) * k * w]] : []),
    [nx - v[1] * k * w, ny + v[0] * k * w], [nx - v[1] * k * wide, ny + v[0] * k * wide]];
  return [...side(1), [bx + v[0] * fat * 1.6, by + v[1] * fat * 1.6], ...side(-1).reverse()];
}
export const theme = id => THEMES.find(t => t.id === id) || THEMES[0];
