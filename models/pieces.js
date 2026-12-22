// The chess pieces, sculpted with tools/sculpt.js. Run `npm run models` after a change.
// Each piece is a list of [colour slot, part]. Slots: body, trim, dark, jewel follow the side; a '#hex' is the same for both.
import { lathe, ball, egg, rod, tube, join, carve, both, spline, outline, pillow, mesh, ease, mix } from '../tools/sculpt.js';

const PINK = '#f0569b', GREEN = '#1f9d5b', LEAF = '#27b56b', GOLD = '#e2a92b';
const H = .026; // grid step for clay parts
// The same turned foot under every piece, scaled by k; the ring sits in the groove of the foot.
const foot = (k = 1) => [[0, 0], [.34 * k, 0, .015], [.36 * k, .025, .02], [.36 * k, .075, .03], [.325 * k, .105, .015], [.315 * k, .125, .01], [.315 * k, .15, .02], [.27 * k, .175, .03]];
const ring = (r, y, t = .022) => lathe([[r - t, y - t, 0], [r + t * .4, y - t, t], [r + t, y, t], [r + t * .4, y + t, t], [r - t, y + t, 0]]);
const bead = ([x, y, z], r, n = r > .1 ? 16 : r > .03 ? 7 : 5) => { // a ball
  const m = lathe(Array.from({ length: n + 1 }, (_, i) => [Math.sin(i / n * Math.PI) * r, -Math.cos(i / n * Math.PI) * r]), n * 2, true);
  return { ...m, pos: m.pos.map((v, i) => v + [x, y, z][i % 3]) };
};

const pawn = [
  ['body', lathe([...foot(.9), [.15, .26, .12], [.105, .44, .04], [.18, .465, .015], [.18, .50, .02], [.10, .515, .01]])],
  ['body', bead([0, .635, 0], .165)],
];
const rook = (() => {
  const wall = [[.20, .77, .02], [.265, .80, .02], [.275, .83, .01], [.275, .985, .012], [.205, .985, .012], [.205, .86, .01], [0, .86]];
  const body = lathe([...foot(1), [.195, .25, .10], [.175, .74, .06], ...wall.slice(0, 3), [.275, .885, .004], [.205, .885, .004], [.205, .86, .004], [0, .86]]);
  const teeth = Array.from({ length: 6 }, (_, i) => tooth(i * Math.PI / 3, .30));
  return [['body', body], ...teeth.map(t => ['body', t])];
})();
// One block of a battlement: a rounded piece of the ring between two radii
function tooth(a, half, r0 = .207, r1 = .273, y0 = .87, y1 = .985) {
  const f = (x, y, z) => { const r = Math.hypot(x, z), t = Math.abs(Math.atan2(Math.sin(Math.atan2(z, x) - a), Math.cos(Math.atan2(z, x) - a))) * r, e = .014, q = [Math.abs(r - (r0 + r1) / 2) - (r1 - r0) / 2 + e, Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + e, t - half * .25 + e]; return Math.hypot(...q.map(v => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - e; };
  const c = [Math.cos(a) * .24, .93, Math.sin(a) * .24]; return mesh(f, [c.map((v, i) => v - (i === 1 ? .09 : .13)), c.map((v, i) => v + (i === 1 ? .09 : .13))], .022);
}
const bishop = [
  ['body', lathe([...foot(.97), [.16, .27, .12], [.105, .60, .05], [.19, .635, .012], [.19, .655, .012], [.13, .675, .01], [.12, .74, .03], [0, .76]])],
  ['trim', ring(.165, .665, .02)],
  ['body', mesh(carve(.012, join(.05, egg([0, .85, 0], [.158, .20, .158]), rod([0, .9, 0], [0, 1.03, 0], .06, .03)), slab([.10, .955, 0], [-.62, .78], .02, .015)), [[-.2, .62, -.2], [.2, 1.1, .2]], .017)],
  ['trim', bead([0, 1.085, 0], .048)],
];
// A flat cut: a thin sheet through c, tilted, that reaches in from +x
function slab(c, [nx, ny], t, back) { const l = Math.hypot(nx, ny); return (x, y, z) => Math.max(Math.abs((x - c[0]) * nx / l + (y - c[1]) * ny / l) - t, -(x - back)); }
const queen = [
  ['body', lathe([...foot(1), [.17, .28, .13], [.11, .70, .06], [.205, .74, .012], [.205, .765, .012], [.13, .785, .02], [.135, .84, .05], [.225, 1.04, .02], [.20, 1.045, .01], [.14, .99, .03], [0, .99]])],
  ['trim', ring(.178, .752, .021)],
  ...Array.from({ length: 9 }, (_, i) => ['trim', bead([Math.cos(i * Math.PI * 2 / 9) * .212, 1.07, Math.sin(i * Math.PI * 2 / 9) * .212], .044)]),
  ['body', mesh(egg([0, 1.0, 0], [.135, .10, .135]), [[-.18, .88, -.18], [.18, 1.14, .18]], .025)],
  ['trim', bead([0, 1.13, 0], .05)],
];
const king = [
  ['body', lathe([...foot(1.03), [.18, .29, .13], [.125, .74, .06], [.215, .78, .012], [.215, .805, .012], [.14, .825, .02], [.15, .87, .05], [.225, 1.07, .03], [.215, 1.105, .02], [.10, 1.165, .05], [.05, 1.19, .02], [0, 1.19]])],
  ['trim', ring(.188, .792, .022)], ['trim', ring(.212, 1.085, .018)],
  ...Array.from({ length: 6 }, (_, i) => ['jewel', bead([Math.cos((i + .5) * Math.PI / 3) * .193, .975, Math.sin((i + .5) * Math.PI / 3) * .193], .027)]),
  ['trim', mesh(both(join(.012, bar([0, 1.31, 0], [.036, .115, .03]), bar([0, 1.335, 0], [.092, .035, .03]))), [[-.14, 1.15, -.08], [.14, 1.47, .08]], .016)],
];
function bar(c, h, e = .016) { return (x, y, z) => { const q = [Math.abs(x - c[0]) - h[0] + e, Math.abs(y - c[1]) - h[1] + e, Math.abs(z - c[2]) - h[2] + e]; return Math.hypot(...q.map(v => Math.max(v, 0))) + Math.min(Math.max(...q), 0) - e; }; }

// ---- the horse, shared by the Knight and the Unicorn ----
const HORSE = outline(spline([[.21, .17], [.225, .29], [.17, .42], [.125, .52], [.135, .60], [.205, .60], [.285, .565], [.355, .565], [.395, .60], [.40, .655], [.365, .72], [.285, .80], [.215, .885], [.155, .965], [.075, 1.0], [-.03, .985], [-.13, .92], [-.205, .81], [-.24, .67], [-.24, .50], [-.225, .33], [-.22, .17]], 8));
const horse = () => {
  const thick = (x, y) => mix(mix(.215, .135, ease(.2, .55, y)), mix(.145, .085, ease(.14, .36, x)), ease(.55, .72, y + x * .35));
  const head = join(.06, pillow(HORSE, thick, .15), egg([-.005, .185, 0], [.265, .085, .25]), both(egg([.135, .705, .062], [.118, .118, .088])), both(rod([.35, .635, .035], [.36, .64, .035], .055)));
  const brow = both(rod([.155, .872, .085], [.235, .815, .078], .024, .016)), ears = both(rod([.07, .96, .06], [.10, 1.13, .078], .06, .010));
  return carve(.014, join(.03, head, brow, ears), both(ball([.385, .665, .078], .019)), both(rod([.40, .605, .075], [.285, .618, .10], .009)), both(rod([.125, 1.03, .10], [.125, 1.09, .098], .020, .006)), both(ball([.192, .812, .128], .028)));
};
const eyes = [1, -1].map(s => ['dark', bead([.19, .812, s * .108], .025)]);
// The mane: locks of hair that start on the crest of the neck and sweep back and down
const mane = (out, n = 7, from = 0) => join(.022, ...Array.from({ length: n }, (_, i) => {
  const t = from + i / (n - 1) * (1 - from), p = CREST(t), q = CREST(Math.min(1, t + .22)), dx = -out * (1 - t * .25);
  return both(tube([[p[0] + .05, p[1] - .0, .018], [p[0] + dx * .55, p[1] - .012, .045], [q[0] + dx, q[1] - .02, .03]], k => mix(.052, .014, k * k), 5));
}));
const crest = spline([[.10, 1.0], [-.02, .985], [-.12, .92], [-.195, .81], [-.232, .67], [-.236, .50], [-.228, .36]], 10, false), CREST = t => crest[Math.round(t * (crest.length - 1))];
const plinth = k => lathe([...foot(k), [.255, .195, .02], [0, .205]]);
const box = [[-.36, .1, -.29], [.48, 1.19, .29]];
const knight = [['body', plinth(1)], ['body', mesh(horse(), box, H)], ['body', mesh(mane(.06, 7, .12), [[-.4, .2, -.16], [.24, 1.12, .16]], .021)], ...eyes];
const horn = (() => { const a = [.225, .885, 0], b = [.40, 1.27, 0], d = [b[0] - a[0], b[1] - a[1]], L = Math.hypot(...d), u = d.map(v => v / L); return (x, y, z) => { const X = x - a[0], Y = y - a[1], s = X * u[0] + Y * u[1], p = X * -u[1] + Y * u[0], t = s / L, r = Math.hypot(p, z), R = mix(.05, .006, Math.max(0, Math.min(1, t))) * (1 + .15 * Math.cos(Math.atan2(z, p) - t * 26)); return Math.max((r - R) * .7, s - L, -s - .03); }; })();
const unicorn = [['body', plinth(1)], [PINK, ring(.318, .137, .021)], ['body', mesh(horse(), box, H)], [PINK, mesh(join(.02, mane(.085), both(tube([[.08, 1.0, .03], [.17, .985, .05], [.20, .90, .07]], k => mix(.045, .014, k), 5))), [[-.45, .2, -.17], [.3, 1.12, .17]], .021)], [GOLD, mesh(horn, [[.14, .82, -.08], [.46, 1.31, .08]], .0135)], ...eyes];

// ---- the Dragon: a neck and head rising out of a castle tower, with raised wings ----
const dragon = (() => {
  const tower = lathe([...foot(1), [.215, .24, .08], [.20, .40, .04], [.265, .43, .015], [.275, .455, .01], [.275, .505, .004], [.205, .505, .004], [.205, .48, .004], [0, .48]]);
  const teeth = Array.from({ length: 6 }, (_, i) => ['body', shift(tooth((i + .5) * Math.PI / 3, .28), -.395)]);
  const neck = tube([[-.07, .42, 0], [-.10, .60, 0], [-.045, .77, 0], [.055, .89, 0], [.12, .925, 0]], k => mix(.145, .088, k), 6);
  const skull = join(.05, neck, both(egg([.12, .945, .03], [.115, .088, .072])), both(rod([.20, .925, .02], [.355, .885, .022], .062, .043)), both(rod([.14, 1.0, .055], [.24, .965, .05], .026, .016)), both(ball([.355, .918, .032], .026)));
  const jaw = rod([.13, .87, 0], [.315, .815, 0], .05, .026);
  const head = carve(.012, join(.016, skull, jaw), both(ball([.385, .925, .04], .013)), both(ball([.205, .972, .088], .022)));
  const horns = both(tube([[.07, .99, .05], [-.03, 1.07, .075], [-.10, 1.18, .07]], k => mix(.034, .007, k), 6));
  const spikes = join(.004, ...[[-.02, .995], [-.095, .90], [-.155, .79], [-.205, .665]].map(([x, y], i) => rod([x + .035, y - .03, 0], [x - .055, y + .035, 0], .032, .006)));
  // Wings: a scalloped sheet between bony fingers, seen best from the side like the head
  const tips = [[-.10, 1.17], [-.33, 1.12], [-.47, .93], [-.46, .72]], root = [-.10, .60], sheet = outline([root, ...tips.flatMap((p, i) => i < 3 ? [p, ...[.25, .5, .75].map(t => { const q = tips[i + 1], m = [mix(p[0], q[0], t), mix(p[1], q[1], t)], s = .34 * 4 * t * (1 - t) * .5; return [mix(m[0], root[0], s), mix(m[1], root[1], s)]; })] : [p]), [-.24, .56]]);
  const out = (x, y) => .10 + .55 * Math.max(0, Math.hypot(x - root[0], y - root[1]) - .05) * .55;
  const wing = both((x, y, z) => { const d = sheet(x, y), e = Math.abs(z - out(x, y)) - .015; return (Math.hypot(Math.max(d, 0), Math.max(e, 0)) + Math.min(Math.max(d, e), 0) - .006) * .85; });
  const at = ([x, y]) => [x, y, out(x, y)], bones = both(join(.008, ...tips.map(p => rod(at(root), at(p), .025, .010))));
  return [['body', tower], ...teeth, [GREEN, ring(.318, .137, .021)], ['body', mesh(head, [[-.3, .38, -.2], [.44, 1.1, .2]], .022)], ['trim', mesh(horns, [[-.16, .93, -.13], [.13, 1.24, .13]], .017)],
    [LEAF, mesh(spikes, [[-.32, .56, -.06], [.08, 1.1, .06]], .018)], [LEAF, mesh(wing, [[-.53, .5, -.4], [-.03, 1.24, .4]], .02)], [GREEN, mesh(bones, [[-.53, .52, -.4], [-.03, 1.24, .4]], .0175)],
    ...[1, -1].map(s => ['glow', bead([.202, .972, s * .072], .02)])];
})();
function shift(m, y) { return { ...m, pos: m.pos.map((v, i) => i % 3 === 1 ? v + y : v) }; }

export default { pawn, rook, bishop, queen, king, knight, unicorn, dragon };
