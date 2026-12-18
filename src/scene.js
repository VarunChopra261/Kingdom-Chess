// The 3D board: one floating island, the pieces, move markers and animation.
import * as THREE from 'three';
import MESHES from './meshes.js';
import { game as E, NAMES, K } from './rules.js';

const { W, H, S } = E, still = matchMedia('(prefers-reduced-motion: reduce)');
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const lin = h => new THREE.Color(h);
// Colour slots set in the Sculta files: 1 body, 2 trim, 3 dark, 4 glow, 5 rim, 6 rock, 7 jewel
const PAINT = {
  white: { 1: lin('#f6eedd'), 2: lin('#d4a12c'), 3: lin('#3a2a1a'), 4: lin('#e9b730'), 7: lin('#2f6bff') },
  black: { 1: lin('#2b2d46'), 2: lin('#c3cdea'), 3: lin('#0d0e1a'), 4: lin('#ffd23f'), 7: lin('#ff4f8b') },
};
export const place = s => new THREE.Vector3(s % W - (W - 1) / 2, 0, (H - 1) / 2 - ((s / W) | 0));
const size = p => Math.abs(p) === K ? 1.2 : 1.1; // kings are drawn larger so everyone can spot them
const facing = p => p > 0 ? Math.PI - .55 : -.55; // horse heads turn so their profile faces the camera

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
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, 1, 1, 160);
  scene.add(new THREE.HemisphereLight('#ffffff', '#9a8fd0', 1.8));
  const sun = new THREE.DirectionalLight('#fff2d8', 2.4); sun.position.set(-8, 15, 7); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 2, far: 40 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03; sun.shadow.radius = 4; scene.add(sun);

  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .02 }), flat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, flatShading: true });
  const add = (g, m, v, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.position.copy(v); o.castShadow = cast; o.receiveShadow = recv; scene.add(o); return o; };

  // ---- island, squares and scenery ----
  add(geometry('board', { 5: lin('#8a5a3c'), 6: lin('#a88464') }), flat, new THREE.Vector3(0, -.035, 0));
  const tiles = [], tileG = new THREE.BoxGeometry(.97, .07, .97), light = new THREE.MeshStandardMaterial({ color: '#eeeed2', roughness: .7 }), dark = new THREE.MeshStandardMaterial({ color: '#769656', roughness: .7 });
  for (let s = 0; s < S; s++) { const v = place(s); v.y -= .03; const t = add(tileG, (s % W + ((s / W) | 0)) & 1 ? light : dark, v, false); t.userData.s = s; tiles.push(t); }
  const cloud = geometry('cloud'), tree = geometry('tree');
  for (const [x, y, z, k] of [[-7.6, -.8, 2.5, 1.3], [7.8, -1.1, -1.2, 1.5], [-6.8, -1.6, -4.2, 1.1], [6.9, -.6, 4.4, 1]]) add(cloud, solid, new THREE.Vector3(x, y, z), false).scale.setScalar(k);
  for (const [x, z, k] of [[-5.3, -4.3, .75], [5.3, -4.3, .6], [5.3, 4.3, .5]]) add(tree, flat, new THREE.Vector3(x, 0, z)).scale.setScalar(k);

  // ---- markers ----
  const marks = new THREE.Group(); scene.add(marks);
  const M = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const G = { dot: new THREE.CylinderGeometry(.15, .15, .03, 24), ring: new THREE.TorusGeometry(.41, .05, 10, 40), square: new THREE.PlaneGeometry(.97, .97) };
  G.ring.rotateX(Math.PI / 2); G.square.rotateX(-Math.PI / 2);
  const C = { move: M('#1d1747', .55), risky: M('#ff7a00', .9), take: M('#ff2350'), pick: M('#ffe14a', .7), last: M('#f6e25a', .45), hint: M('#23c4e0', .75), check: M('#ff2350', .8), cursor: M('#1d1747') };
  const pulse = [];
  const mark = (s, kind, color, lift = .02) => { const o = new THREE.Mesh(G[kind], C[color]); o.position.copy(place(s)); o.position.y += lift; o.renderOrder = 2; marks.add(o); return o; };

  // ---- pieces ----
  const geo = {}, pieces = new Map();
  const shape = p => geo[(p > 0 ? 'w' : 'b') + Math.abs(p)] ??= geometry(NAMES[Math.abs(p)].toLowerCase(), PAINT[p > 0 ? 'white' : 'black']);
  const spawn = (s, p) => { const o = add(shape(p), solid, place(s)); o.userData = { p, s }; o.scale.setScalar(size(p)); o.rotation.y = facing(p); pieces.set(s, o); return o; };
  function setBoard(b) { for (const o of pieces.values()) scene.remove(o); pieces.clear(); b.forEach((p, s) => p && spawn(s, p)); dirty(); }

  // ---- animation ----
  const tweens = new Set(); let need = true, fitted = '';
  const dirty = () => { need = true; };
  const tween = (ms, fn, ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2) => new Promise(done => {
    if (still.matches) ms = 1;
    tweens.add({ start: performance.now(), ms, fn: k => fn(ease(k), k), done }); dirty();
  });
  const bitG = new THREE.IcosahedronGeometry(.09, 0);
  function burst(v, colors, n = 16) {
    if (still.matches) return;
    const bits = Array.from({ length: n }, (_, i) => { const o = new THREE.Mesh(bitG, new THREE.MeshBasicMaterial({ color: colors[i % colors.length], transparent: true })); o.userData.v = new THREE.Vector3((Math.random() - .5) * 2.6, 1.6 + Math.random() * 2.2, (Math.random() - .5) * 2.6); scene.add(o); return o; });
    tween(750, (_, t) => bits.forEach(o => { o.position.copy(v).addScaledVector(o.userData.v, t); o.position.y += .4 - 3.2 * t * t; o.material.opacity = 1 - t * t; o.rotation.x = t * 9; }))
      .then(() => bits.forEach(o => { scene.remove(o); o.material.dispose(); dirty(); }));
  }
  const colorsOf = p => p > 0 ? ['#f6eedd', '#d4a12c', '#ffffff'] : ['#2b2d46', '#c3cdea', '#6a6f9a'];
  // One move: the piece, the rook too when castling, a capture (which may sit off the target for en passant), a promotion.
  async function move({ f, t, rook, cap = -1, promote = 0 }, onLand) {
    const o = pieces.get(f); if (!o) return;
    const hit = cap >= 0 ? pieces.get(cap) : null, r = rook ? pieces.get(rook[0]) : null;
    const leap = [2, 7, 8].includes(Math.abs(o.userData.p)) && Math.abs(f % W - t % W) + Math.abs(((f / W) | 0) - ((t / W) | 0)) === 3;
    const A = o.position.clone(), B = place(t), RA = r?.position.clone(), RB = rook ? place(rook[1]) : null;
    if (hit) pieces.delete(cap);
    pieces.delete(f); pieces.set(t, o); o.userData.s = t;
    if (r) { pieces.delete(rook[0]); pieces.set(rook[1], r); r.userData.s = rook[1]; }
    const dist = A.distanceTo(B);
    await tween(240 + dist * 45, (e, k) => {
      o.position.lerpVectors(A, B, e); o.position.y += Math.sin(Math.PI * k) * (leap ? 1.3 : .25 + dist * .05);
      if (r) { r.position.lerpVectors(RA, RB, e); r.position.y += Math.sin(Math.PI * k) * 1.1; }
    });
    o.position.copy(B); if (r) r.position.copy(RB);
    if (hit) { scene.remove(hit); burst(place(cap), colorsOf(hit.userData.p), Math.abs(hit.userData.p) === K ? 40 : 16); }
    if (promote) { o.geometry = shape(promote); o.userData.p = promote; burst(B, ['#ffe14a', '#ffffff', '#23c4e0'], 24); }
    onLand?.(!!hit);
    if (!still.matches) await tween(130, (_, k) => { const q = Math.sin(Math.PI * k) * .12, z = size(o.userData.p); o.scale.set(z + q, z - q, z + q); });
    o.scale.setScalar(size(o.userData.p)); dirty();
  }
  let held = null;
  function lift(s) { if (held) held.position.copy(place(held.userData.s)); held = s == null ? null : pieces.get(s) || null; if (held) held.position.y += .22; dirty(); }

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
  function drag(x, y) { if (!held) return; aim(x, y); plane.set(new THREE.Vector3(0, 1, 0), -.5); const v = ray.ray.intersectPlane(plane, new THREE.Vector3()); if (v) { held.position.copy(v); held.position.y += .1; dirty(); } }

  // ---- camera: fit the island in the free part of the window ----
  // The squares plus a thin margin for the coordinates; the island's rim may go off screen on narrow phones.
  const corners = []; for (const x of [-5.35, 5.35]) corners.push([x, 0, 4.4], [x, 1.5, -4.0], [x, 0, -4.3]);
  function fit(box) {
    const w = innerWidth, h = innerHeight, key = [w, h, ...Object.values(box), devicePixelRatio].join(); if (key === fitted) return; fitted = key;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); gl.setSize(w, h, false); cam.aspect = w / h; cam.clearViewOffset();
    const tilt = h > w * 1.2 ? 1.24 : 1.0, dir = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt)), bw = box.r - box.l, bh = box.b - box.t;
    let d = 40, q;
    for (let i = 0; i < 12; i++) {
      cam.position.copy(dir).multiplyScalar(d); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
      q = { l: 9e9, r: -9e9, t: 9e9, b: -9e9 };
      for (const c of corners) { const v = new THREE.Vector3(...c).project(cam), x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; q.l = Math.min(q.l, x); q.r = Math.max(q.r, x); q.t = Math.min(q.t, y); q.b = Math.max(q.b, y); }
      d *= Math.max((q.r - q.l) / bw, (q.b - q.t) / bh);
    }
    cam.setViewOffset(w, h, (q.l + q.r) / 2 - (box.l + box.r) / 2, (q.t + q.b) / 2 - (box.t + box.b) / 2, w, h); dirty();
  }
  const project = v => { v.project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  const screen = s => project(place(s));
  const screenAt = (x, z) => project(new THREE.Vector3(x, 0, z));

  function frame(t) {
    for (const w of tweens) { const k = Math.max(0, Math.min(1, (t - w.start) / w.ms)); w.fn(k); need = true; if (k >= 1) { tweens.delete(w); w.done(); } }
    if (pulse.length && !still.matches) { const k = 1 + Math.sin(t / 260) * .08; pulse.forEach(o => o.scale.set(k, 1, k)); need = true; }
    if (need) { need = false; gl.render(scene, cam); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  canvas.addEventListener('webglcontextrestored', dirty);

  function show({ picked = -1, targets = [], last = null, hint = null, check = -1, cursor = -1 }) {
    marks.clear(); pulse.length = 0;
    if (last) for (const s of last) mark(s, 'square', 'last', .012);
    if (check >= 0) { mark(check, 'square', 'check', .014); pulse.push(mark(check, 'ring', 'take', .06)); }
    if (hint) for (const s of hint) mark(s, 'square', 'hint', .016);
    if (picked >= 0) mark(picked, 'square', 'pick', .02);
    for (const t of targets) {
      if (t.take) pulse.push(mark(t.s, 'ring', 'take', .06));
      else mark(t.s, 'dot', t.risky ? 'risky' : 'move', .04);
    }
    if (cursor >= 0) mark(cursor, 'ring', 'cursor', .08).scale.setScalar(1.1);
    dirty();
  }
  const cheer = side => [0, 1, 2, 3, 4].forEach(i => setTimeout(() => burst(new THREE.Vector3((i - 2) * 2.2, 1.5, (i % 2) * 3 - 1.5), side > 0 ? colorsOf(1) : side < 0 ? colorsOf(-1) : ['#ffffff', '#ffd23f'], 26), i * 220));
  return { setBoard, move, show, lift, drag, pick, fit, screen, screenAt, cheer, dirty };
}
