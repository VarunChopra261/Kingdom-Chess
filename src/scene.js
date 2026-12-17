// The 3D board: four floating islands, pieces, markers and animation.
import * as THREE from 'three';
import MESHES from './meshes.js';
import { xywz, NAMES, sq } from './rules.js';

const still = matchMedia('(prefers-reduced-motion: reduce)');
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const lin = h => new THREE.Color(h); // hex in, linear out
// Colour slots set in the Sculta files: 1 body, 2 trim, 3 dark, 4 glow, 5 rim, 6 rock, 7 jewel
const PAINT = {
  coral: { 1: lin('#f4452c'), 2: lin('#ffc93c'), 3: lin('#4a0f12'), 4: lin('#ffffff'), 7: lin('#2f6bff') },
  ivory: { 1: lin('#fff1d6'), 2: lin('#6a45e0'), 3: lin('#2a1c57'), 4: lin('#c9b5ff'), 7: lin('#ff4f8b') },
};
export const BOARDS = [ // index = w + 2z
  { name: 'Day Land', a: '#c5e07c', b: '#82b548', rim: '#f2e2b4', rock: '#a0764c', prop: 'tree' },
  { name: 'Night Land', a: '#3f9a92', b: '#246a70', rim: '#16444f', rock: '#1f3347', prop: 'crystal' },
  { name: 'Day Sky', a: '#a9dcfb', b: '#5cabe3', rim: '#ffffff', rock: '#d5ecfb', prop: 'cloud' },
  { name: 'Night Sky', a: '#7d7be0', b: '#4c48ac', rim: '#2c2a78', rock: '#38338a', prop: 'star' },
];
// Kings are drawn larger so everyone can spot them.
const big = p => Math.abs(p) === 6 ? 1.22 : 1.12;
const CX = 2.42, CZ = 2.62, LIFT = 1.1;
export const place = s => { const [x, y, w, z] = xywz(s); return new THREE.Vector3((w ? CX : -CX) + x - 1.5, z * LIFT, (z ? -CZ : CZ) + 1.5 - y); };

function geometry(name, paint) {
  const m = MESHES[name], g = new THREE.BufferGeometry(), p = Float32Array.from(new Int16Array(bytes(m.p)), v => v / 8000), c = new Uint8Array(bytes(m.c)), col = new Float32Array(p.length);
  for (let i = 0; i < p.length / 3; i++) {
    const k = paint?.[c[i * 4 + 3]];
    for (let j = 0; j < 3; j++) col[i * 3 + j] = k ? [k.r, k.g, k.b][j] : (c[i * 4 + j] / 255) ** 2;
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(m.n)), 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(m.i)), 1));
  return g;
}

export function makeScene(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 1, 120);
  scene.add(new THREE.HemisphereLight('#ffffff', '#8f86c9', 1.75));
  const sun = new THREE.DirectionalLight('#fff2d8', 2.5); sun.position.set(-7, 13, 5); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 2, far: 32 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03; sun.shadow.radius = 4; scene.add(sun);

  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .02 }), flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, flatShading: true });
  const add = (g, m, v, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.position.copy(v); o.castShadow = cast; o.receiveShadow = recv; scene.add(o); return o; };

  // ---- islands and tiles ----
  const tiles = [], tileG = new THREE.BoxGeometry(.965, .07, .965), drift = [];
  BOARDS.forEach((b, i) => {
    const c = new THREE.Vector3(i & 1 ? CX : -CX, (i >> 1) * LIFT - .035, i >> 1 ? -CZ : CZ);
    add(geometry('island', { 5: lin(b.rim), 6: lin(b.rock) }), flat, c);
    const g = geometry(b.prop), spots = b.prop === 'cloud' ? [[-2.05, -2.2, .5], [2.1, -2.15, .42], [-1.9, 2.45, .5], [1.5, 2.5, .6]] : b.prop === 'star' ? [[-2.1, -2.2, .7], [-.4, -2.25, .5], [2.1, -2.2, .85]] : [[-2.12, -2.14, .85], [-1.72, -2.16, .6], [2.12, -2.14, .75], [1.6, -2.17, .5]];
    for (const [x, z, s] of spots) { const o = add(g, b.prop === 'star' ? new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#a86a00', roughness: .4 }) : b.prop === 'crystal' ? new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#0c7a70', roughness: .25 }) : b.prop === 'cloud' ? solid : flat, new THREE.Vector3(c.x + x, c.y + (b.prop === 'cloud' && z > 0 ? -.32 : 0), c.z + z)); o.scale.setScalar(s); if (b.prop === 'cloud') drift.push(o); }
  });
  for (let s = 0; s < 64; s++) {
    const [x, y, w, z] = xywz(s), b = BOARDS[w + 2 * z], v = place(s); v.y -= .03;
    const t = add(tileG, new THREE.MeshStandardMaterial({ color: (x + y) & 1 ? b.a : b.b, roughness: .75 }), v, false); t.userData.s = s; tiles.push(t);
  }

  // ---- markers ----
  const marks = new THREE.Group(); scene.add(marks);
  const M = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const G = { dot: new THREE.CylinderGeometry(.15, .15, .03, 24), ring: new THREE.TorusGeometry(.4, .05, 10, 40), thin: new THREE.TorusGeometry(.33, .035, 8, 36), square: new THREE.PlaneGeometry(.965, .965) };
  G.ring.rotateX(Math.PI / 2); G.thin.rotateX(Math.PI / 2); G.square.rotateX(-Math.PI / 2);
  const C = { move: M('#ffffff', .95), risky: M('#ff9d1f'), jump: M('#ffe14a'), take: M('#ff2350'), pick: M('#ffe14a', .62), last: M('#ffffff', .3), hint: M('#23e07b', .8), cursor: M('#111133'), throne1: M('#ffc01f', .85), 'throne-1': M('#b89bff', .9) };
  const spinners = [];
  function mark(s, kind, color, lift = .02) { const o = new THREE.Mesh(G[kind], C[color]); o.position.copy(place(s)); o.position.y += lift; o.renderOrder = 2; marks.add(o); return o; }
  // A glowing arc from a piece to the matching square next door.
  function arc(a, b, color) {
    const A = place(a), B = place(b), mid = A.clone().lerp(B, .5); mid.y += 1.9; A.y += .3; B.y += .1;
    const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(A, mid, B), 28, .035, 6), C[color]); o.renderOrder = 3; marks.add(o);
  }

  // ---- pieces ----
  const geo = {}, pieces = new Map();
  for (let p = 1; p < 7; p++) for (const side of ['coral', 'ivory']) geo[side + p] = geometry(NAMES[p].toLowerCase(), PAINT[side]);
  const spawn = (s, p) => {
    const o = add(geo[(p > 0 ? 'coral' : 'ivory') + Math.abs(p)], solid, place(s)); o.userData = { p, s };
    o.scale.setScalar(big(p)); o.rotation.y = Math.abs(p) === 2 ? (p > 0 ? .35 : Math.PI - .35) : 0; pieces.set(s, o); return o;
  };
  function setBoard(b) { for (const o of pieces.values()) scene.remove(o); pieces.clear(); b.forEach((p, s) => p && spawn(s, p)); dirty(); }

  // ---- animation ----
  const tweens = new Set(); let need = true, size = '';
  const dirty = () => { need = true; };
  const tween = (ms, fn, ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2) => new Promise(done => {
    if (still.matches) ms = Math.min(ms, 1);
    const t = { start: performance.now(), ms, fn: k => fn(ease(k), k), done }; tweens.add(t); dirty();
  });
  const bitG = new THREE.IcosahedronGeometry(.09, 0);
  function burst(v, color, n = 14) {
    if (still.matches) return;
    const bits = Array.from({ length: n }, (_, i) => { const o = new THREE.Mesh(bitG, new THREE.MeshBasicMaterial({ color: Array.isArray(color) ? color[i % color.length] : color, transparent: true })); o.userData.v = new THREE.Vector3((Math.random() - .5) * 2.6, 1.6 + Math.random() * 2.2, (Math.random() - .5) * 2.6); scene.add(o); return o; });
    tween(750, (_, t) => bits.forEach(o => { o.position.copy(v).addScaledVector(o.userData.v, t); o.position.y += .4 - 3.2 * t * t; o.material.opacity = 1 - t * t; o.rotation.x = t * 9; })).then(() => bits.forEach(o => { scene.remove(o); o.material.dispose(); dirty(); }));
  }
  async function move(from, to, onLand) {
    const o = pieces.get(from); if (!o) return;
    const hit = pieces.get(to), A = o.position.clone(), B = place(to), jump = ((from ^ to) & 48) !== 0, r0 = o.rotation.y;
    pieces.delete(from); pieces.set(to, o); o.userData.s = to;
    const portal = jump ? [A, B].map(v => { const r = new THREE.Mesh(G.ring, M('#ffe14a')); r.position.copy(v); r.position.y = v === A ? place(from).y + .05 : v.y + .05; scene.add(r); return r; }) : [];
    await tween(jump ? 620 : 340, (e, t) => {
      o.position.lerpVectors(A, B, e); o.position.y += Math.sin(Math.PI * t) * (jump ? 2.1 : .55);
      if (jump) o.rotation.y = r0 + Math.PI * 2 * e;
      portal.forEach((r, i) => { const q = i ? t : 1 - t; r.scale.setScalar(.4 + 1 * q); r.material.opacity = q; });
    });
    o.position.copy(B); o.rotation.y = r0; portal.forEach(r => { scene.remove(r); r.material.dispose(); });
    if (hit) { scene.remove(hit); burst(B, hit.userData.p > 0 ? '#f4452c' : '#fff1d6', Math.abs(hit.userData.p) === 6 ? 40 : 14); }
    onLand?.(!!hit, jump);
    if (!still.matches) await tween(130, (_, t) => { const k = Math.sin(Math.PI * t) * .12, z = big(o.userData.p); o.scale.set(z + k, z - k, z + k); });
    o.scale.setScalar(big(o.userData.p)); dirty();
  }
  let held = null;
  function lift(s) { if (held && held.userData.s !== undefined) held.position.copy(place(held.userData.s)); held = s == null ? null : pieces.get(s) || null; if (held) held.position.y += .22; dirty(); }

  // ---- picking ----
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), plane = new THREE.Plane();
  const aim = (x, y) => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(v2.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), cam); };
  // Pieces are tall, so a tap on a piece's body counts as a tap on its square.
  function pick(x, y, want) {
    aim(x, y);
    const t = ray.intersectObjects(tiles, false)[0]?.object.userData.s, p = ray.intersectObjects([...pieces.values()], false)[0]?.object.userData.s;
    if (want?.(t)) return t; if (want?.(p)) return p;
    return p ?? t ?? -1;
  }
  function drag(x, y) { if (!held) return; aim(x, y); plane.set(new THREE.Vector3(0, 1, 0), -(place(held.userData.s).y + .5)); const v = ray.ray.intersectPlane(plane, new THREE.Vector3()); if (v) { held.position.copy(v); held.position.y += .1; dirty(); } }

  // ---- camera: fit all four islands in the free part of the window ----
  const corners = []; for (const x of [-4.72, 4.72]) corners.push([x, -.5, CZ + 2.45], [x, 0, CZ + 2.3], [x, LIFT + .9, -CZ - 2.1]);
  function fit(box) {
    const w = innerWidth, h = innerHeight, key = [w, h, ...Object.values(box), devicePixelRatio].join(); if (key === size) return; size = key;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(w, h, false); cam.aspect = w / h; cam.clearViewOffset();
    const tilt = h > w * 1.25 ? 1.07 : 1.0, dir = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt)), bw = box.r - box.l, bh = box.b - box.t; let d = 30, q;
    for (let i = 0; i < 12; i++) {
      cam.position.copy(dir).multiplyScalar(d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      q = { l: 9e9, r: -9e9, t: 9e9, b: -9e9 };
      for (const c of corners) { const v = new THREE.Vector3(...c).project(cam), x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; q.l = Math.min(q.l, x); q.r = Math.max(q.r, x); q.t = Math.min(q.t, y); q.b = Math.max(q.b, y); }
      d *= Math.max((q.r - q.l) / bw, (q.b - q.t) / bh);
    }
    cam.setViewOffset(w, h, (q.l + q.r) / 2 - (box.l + box.r) / 2, (q.t + q.b) / 2 - (box.t + box.b) / 2, w, h); dirty();
  }
  const screen = s => { const v = place(s).project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };

  let pulse = 0;
  function frame(t) {
    for (const w of tweens) { const k = Math.max(0, Math.min(1, (t - w.start) / w.ms)); w.fn(k); need = true; if (k >= 1) { tweens.delete(w); w.done(); } }
    if (spinners.length && !still.matches && t - pulse > 30) { pulse = t; const k = 1 + Math.sin(t / 260) * .09; spinners.forEach(o => o.scale.set(k, 1, k)); need = true; }
    if (need) { need = false; gl.render(scene, cam); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  canvas.addEventListener('webglcontextrestored', dirty);

  function show({ picked = -1, targets = [], last = null, hint = null, danger = -1, cursor = -1 }) {
    for (const o of [...marks.children]) { marks.remove(o); if (o.geometry.type === 'TubeGeometry') o.geometry.dispose(); }
    spinners.length = 0;
    for (const [s, o] of pieces) if (Math.abs(o.userData.p) === 6) mark(s, 'square', 'throne' + Math.sign(o.userData.p), .01); // the king's square is always coloured
    if (last) for (const s of last) mark(s, 'square', 'last', .012);
    if (danger >= 0) spinners.push(mark(danger, 'ring', 'take', .06));
    if (hint) { for (const s of hint) mark(s, 'square', 'hint', .016); }
    if (picked >= 0) mark(picked, 'square', 'pick', .02);
    for (const t of targets) {
      if (t.jump) { arc(picked, t.s, t.take ? 'take' : 'jump'); spinners.push(mark(t.s, t.take ? 'ring' : 'thin', t.take ? 'take' : t.risky ? 'risky' : 'jump', .06)); if (t.risky && !t.take) mark(t.s, 'dot', 'risky', .04); }
      else if (t.take) spinners.push(mark(t.s, 'ring', 'take', .06));
      else mark(t.s, 'dot', t.risky ? 'risky' : 'move', .04);
    }
    if (cursor >= 0) { const o = mark(cursor, 'ring', 'cursor', .08); o.scale.setScalar(1.12); }
    dirty();
  }
  const cheer = side => [0, 1, 2, 3, 4].forEach(i => setTimeout(() => burst(new THREE.Vector3((i - 2) * 2.1, 1.5, (i % 2) * 3 - 1.5), side > 0 ? ['#f4452c', '#ffc93c', '#fff'] : side < 0 ? ['#fff1d6', '#6a45e0', '#c9b5ff'] : ['#fff', '#ffc93c'], 26), i * 220));
  return { setBoard, move, show, lift, drag, pick, fit, screen, cheer, dirty, held: () => held, info: () => gl.info.render };
}
