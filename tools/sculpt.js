// A small sculpting kit for the chess pieces: turned (lathed) parts and smooth, clay-like parts.
// Y is up and a piece faces +x. Lengths are in board squares. models/pieces.js holds the pieces themselves.

// ---- turned parts ----
// round: shade every corner smoothly.
// profile: [radius, height, rounding] corners from the bottom up. Each corner is rounded by up to `rounding`.
export function lathe(profile, segs = 36, round = false) {
  const line = [];
  profile.forEach(([r, y, f = 0], i) => {
    const a = profile[i - 1], b = profile[i + 1];
    if (!f || !a || !b) return line.push([r, y]);
    const cut = q => { const d = Math.hypot(q[0] - r, q[1] - y), k = Math.min(f, d * .5) / d; return [r + (q[0] - r) * k, y + (q[1] - y) * k]; };
    const A = cut(a), B = cut(b), n = 4;
    for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t; line.push([u * u * A[0] + 2 * u * t * r + t * t * B[0], u * u * A[1] + 2 * u * t * y + t * t * B[1]]); }
  });
  const pts = line.filter((p, i) => !i || Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) > 1e-4);
  const pos = [], nor = [], idx = [];
  // A sharp corner gets its points twice, so its edge stays crisp; a rounded one is shaded smoothly.
  const dir = i => { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; }, rows = [];
  for (let i = 0; i < pts.length; i++) {
    const a = i ? dir(i - 1) : null, b = i < pts.length - 1 ? dir(i) : null;
    if (a && b && a[0] * b[0] + a[1] * b[1] > (round ? .5 : .8)) { const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y); rows.push([pts[i], [x / l, y / l], true]); }
    else { if (a) rows.push([pts[i], a, false]); if (b) rows.push([pts[i], b, true]); }
  }
  rows.forEach(([[r, y], [nr, ny], joined], k) => {
    for (let s = 0; s <= segs; s++) { const t = s / segs * 2 * Math.PI, c = Math.cos(t), d = Math.sin(t); pos.push(r * c, y, r * d); nor.push(nr * c, ny, nr * d); }
    if (k < rows.length - 1 && joined) for (let s = 0; s < segs; s++) { const p = k * (segs + 1) + s, q = p + segs + 1; if (rows[k + 1][0][0] > 1e-6) idx.push(p, q, q + 1); if (r > 1e-6) idx.push(p, q + 1, p + 1); }
  });
  return { pos, nor, idx };
}

// ---- clay parts: a function gives the distance from any point to the surface, negative inside ----
const { hypot, min, max, abs, sin, cos, sqrt, PI } = Math;
export const clamp = (x, a = 0, b = 1) => max(a, min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const ball = (c, r) => (x, y, z) => hypot(x - c[0], y - c[1], z - c[2]) - r;
export const egg = (c, r) => (x, y, z) => { const X = x - c[0], Y = y - c[1], Z = z - c[2], a = hypot(X / r[0], Y / r[1], Z / r[2]), b = hypot(X / r[0] ** 2, Y / r[1] ** 2, Z / r[2] ** 2); return b ? a * (a - 1) / b : -min(...r); };
// A tapering rod with round ends, from a (radius r) to b (radius s)
export const rod = (a, b, r, s = r) => { const d = b.map((v, i) => v - a[i]), l = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; return (x, y, z) => { const t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / l); return hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - mix(r, s, t); }; };
// A tapering tube along a curve through the points; radius(t) runs from t = 0 to 1
export const tube = (pts, radius, n = 14) => { const c = spline(pts, n, false), k = c.length - 1, rods = c.slice(1).map((p, i) => rod(c[i], p, radius(i / k), radius((i + 1) / k))); return (x, y, z) => { let d = 9; for (const f of rods) d = min(d, f(x, y, z)); return d; }; };
export const smooth = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k / 4; };
export const join = (k, ...f) => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smooth(d, f[i](x, y, z), k); return d; };
export const carve = (k, f, ...cuts) => (x, y, z) => { let d = f(x, y, z); for (const c of cuts) d = -smooth(-d, c(x, y, z), k); return d; };
export const both = f => (x, y, z) => f(x, y, abs(z)); // the same on the left and the right
export function spline(p, n = 8, closed = true) { // Catmull-Rom, through every point
  const out = [], m = p.length, at = i => closed ? p[(i + m) % m] : p[clamp(i, 0, m - 1)];
  for (let i = 0; i < (closed ? m : m - 1); i++) for (let j = 0; j < n; j++) { const t = j / n, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2); out.push(b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3))); }
  if (!closed) out.push(p[m - 1]); return out;
}
// Distance to a flat outline: negative inside
export function outline(poly) {
  return (x, y) => { let d = 9e9, inside = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [ax, ay] = poly[i], [bx, by] = poly[j], ex = bx - ax, ey = by - ay, t = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)); d = min(d, (x - ax - ex * t) ** 2 + (y - ay - ey * t) ** 2); if (ay > y !== by > y && x < ex * (y - ay) / ey + ax) inside = !inside; } return sqrt(d) * (inside ? -1 : 1); };
}
// An outline blown up like a pillow: thick(x, y) is half its thickness, and its edge rounds over the width w
export const pillow = (shape, thick, w) => (x, y, z) => { const d = shape(x, y), T = thick(x, y); if (d > w) return hypot(d, max(0, abs(z))); const k = clamp(1 + d / w), h = T * sqrt(max(0, 1 - k * k)); return d > 0 ? hypot(d, z) : max((abs(z) - h) * .7, d); };

// Turns a distance function into a smooth mesh (surface nets). box: [min corner, max corner], h: the grid step.
export function mesh(f, [lo, hi], h) {
  const N = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [nx, ny, nz] = N, at = (i, j, k) => i + nx * (j + ny * k), v = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  const cell = new Int32Array(nx * ny * nz).fill(-1), pos = [], nor = [], idx = [], grad = (x, y, z, e = h * .35) => { const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = hypot(...g) || 1; return g.map(q => q / l); };
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let c = [0, 0, 0], n = 0;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const A = [a & 1, a >> 1 & 1, a >> 2], B = [(a | b) & 1, (a | b) >> 1 & 1, (a | b) >> 2], p = v[at(i + A[0], j + A[1], k + A[2])], q = v[at(i + B[0], j + B[1], k + B[2])]; if (p < 0 !== q < 0) { const t = p / (p - q); for (let m = 0; m < 3; m++) c[m] += mix(A[m], B[m], t); n++; } }
    if (!n) continue;
    let P = [lo[0] + (i + c[0] / n) * h, lo[1] + (j + c[1] / n) * h, lo[2] + (k + c[2] / n) * h];
    for (let s = 0; s < 3; s++) { const g = grad(...P), d = clamp(f(...P), -h * .5, h * .5); P = P.map((q, m) => q - g[m] * d * .8); } // settle onto the surface
    cell[at(i, j, k)] = pos.length / 3; pos.push(...P); nor.push(...grad(...P));
  }
  const quad = (a, b, c, d, flip) => { if (flip) [b, d] = [d, b]; const P = q => pos.slice(q * 3, q * 3 + 3), dist = (p, q) => hypot(...P(p).map((x, m) => x - P(q)[m])); if (dist(a, c) < dist(b, d)) idx.push(a, b, c, a, c, d); else idx.push(b, c, d, b, d, a); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0, C = (a, b, c) => cell[at(i - a, j - b, k - c)];
    if (s !== v[at(i + 1, j, k)] < 0) quad(C(0, 1, 1), C(0, 0, 1), C(0, 0, 0), C(0, 1, 0), !s);
    if (s !== v[at(i, j + 1, k)] < 0) quad(C(1, 0, 1), C(1, 0, 0), C(0, 0, 0), C(0, 0, 1), !s);
    if (s !== v[at(i, j, k + 1)] < 0) quad(C(1, 1, 0), C(0, 1, 0), C(0, 0, 0), C(1, 0, 0), !s);
  }
  return { pos, nor, idx };
}
