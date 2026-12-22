// The board: one floating island, the pieces, move markers and animation, seen in 3D or flat from above (2D).
import * as THREE from 'three';
import MESHES from './meshes.js';
import { game as E, NAMES, N, K, U, D } from './rules.js';
import { theme as themeOf } from './themes.js';

const { W, H, S } = E, still = matchMedia('(prefers-reduced-motion: reduce)');
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const lin = h => new THREE.Color(h);
// Colour slots set in the Sculta files: 1 body, 2 trim, 3 dark, 4 glow, 5 rim, 6 rock, 7 jewel.
// Other colours (the Unicorn's pink, the Dragon's green) are the same for both sides.
const PAINT = {
  white: { 1: lin('#fbf5e8'), 2: lin('#d4a12c'), 3: lin('#2a1d12'), 4: lin('#e9b730'), 7: lin('#2f6bff') },
  black: { 1: lin('#383c62'), 2: lin('#c3cdea'), 3: lin('#0d0e1a'), 4: lin('#ffd23f'), 7: lin('#ff4f8b') },
};
// The board can be turned so that Black sits at the bottom. The camera stays put and the squares trade places.
let turned = false;
export const place = s => { const k = turned ? -1 : 1; return new THREE.Vector3(k * (s % W - (W - 1) / 2), 0, k * ((H - 1) / 2 - ((s / W) | 0))); };
const size = p => Math.abs(p) === K ? 1.24 : 1.18;
// Which way each piece faces. Horse heads turn their profile to the camera; the Dragon faces the opponent, wings spread.
const facing = p => { const a = Math.abs(p), near = p > 0 !== turned; return a === D ? (near ? Math.PI / 2 : -Math.PI / 2) : a === N || a === U ? (near ? Math.PI - .55 : -.55) : 0; };

function geometry(name, paint) {
  const m = MESHES[name], g = new THREE.BufferGeometry(), p = Float32Array.from(new Int16Array(bytes(m.p)), v => v / m.s), c = new Uint8Array(bytes(m.c)), col = new Float32Array(p.length);
  for (let i = 0; i < p.length / 3; i++) {
    const k = paint?.[c[i * 4 + 3]];
    for (let j = 0; j < 3; j++) col[i * 3 + j] = k ? [k.r, k.g, k.b][j] : (c[i * 4 + j] / 255) ** 2;
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Int8Array(bytes(m.n)), 3, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(m.i)), 1));
  return g;
}

// A dark outline a fixed number of pixels wide, drawn behind each piece, so pieces stand out from any square.
function outline(color, width) {
  return new THREE.ShaderMaterial({
    uniforms: { uColor: { value: lin(color) }, uWidth: { value: width }, uRes: { value: new THREE.Vector2(1, 1) } },
    vertexShader: `uniform float uWidth; uniform vec2 uRes;
      void main() {
        vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec4 n = projectionMatrix * vec4(normalize(normalMatrix * normal), 0.0);
        c.xy += normalize(n.xy + 1e-6) * uWidth / uRes * 2.0 * c.w;
        gl_Position = c;
      }`,
    fragmentShader: 'uniform vec3 uColor; void main() { gl_FragColor = vec4(uColor, 1.0); }',
    side: THREE.BackSide,
  });
}

export function makeScene(canvas) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam3 = new THREE.PerspectiveCamera(24, 1, 1, 400), cam2 = new THREE.OrthographicCamera();
  let cam = cam3, flat = false;
  // Seen from above, a piece shows only its top. So each one leans away from the camera, its base still flat on the
  // square, which shows its side. k: how far the top moves back for each unit of height; y: how tall it is drawn;
  // s: how wide; z: how far forward on its square it stands. Taller pieces would cover the squares behind them.
  const LEAN = { stacked: { k: .56, y: .69, s: .88, z: .1 }, wide: { k: .26, y: .84, s: .92, z: .07 } };
  let lean = LEAN.wide;
  const lights = () => { const l = [new THREE.HemisphereLight('#ffffff', '#9a8fd0', 1.9)], s = new THREE.DirectionalLight('#fff2d8', 2.4); s.position.set(-8, 15, 7); l.push(s); return l; };
  const [hemi, sun] = lights(); scene.add(hemi, sun); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 2, far: 40 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03; sun.shadow.radius = 4;

  const solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .02 }), rough = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, flatShading: true });
  const lines = outline('#141126', 1.6);
  const add = (g, m, v, cast = true, recv = true, parent = scene) => { const o = new THREE.Mesh(g, m); o.position.copy(v); o.castShadow = cast; o.receiveShadow = recv; parent.add(o); return o; };

  // ---- island, squares and scenery ----
  const island = add(new THREE.BufferGeometry(), rough, new THREE.Vector3(0, -.035, 0));
  const tiles = [], tileG = new THREE.BoxGeometry(.97, .07, .97), light = new THREE.MeshStandardMaterial({ roughness: .7 }), dark = new THREE.MeshStandardMaterial({ roughness: .7 });
  for (let s = 0; s < S; s++) { const v = place(s); v.y -= .03; const t = add(tileG, (s % W + ((s / W) | 0)) & 1 ? light : dark, v, false); t.userData.s = s; tiles.push(t); }
  const props = [], cloud = geometry('cloud'), tree = geometry('tree');
  for (const [x, y, z, k] of [[-7.6, -.8, 2.5, 1.3], [7.8, -1.1, -1.2, 1.5], [-6.8, -1.6, -4.2, 1.1], [6.9, -.6, 4.4, 1]]) { const o = add(cloud, solid, new THREE.Vector3(x, y, z), false); o.scale.setScalar(k); props.push(o); }
  for (const [x, z, k] of [[-5.3, -4.3, .75], [5.3, -4.3, .6], [5.3, 4.3, .5]]) { const o = add(tree, rough, new THREE.Vector3(x, 0, z)); o.scale.setScalar(k); props.push(o); }
  function setTheme(id) {
    const t = themeOf(id);
    light.color.set(t.light); dark.color.set(t.dark);
    island.geometry.dispose(); island.geometry = geometry('board', { 5: lin(t.rim), 6: lin(t.rock) });
    dirty();
  }

  // ---- markers ----
  const marks = new THREE.Group(); scene.add(marks);
  const M = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const G = { dot: new THREE.CylinderGeometry(.15, .15, .03, 24), ring: new THREE.TorusGeometry(.43, .05, 10, 40), square: new THREE.PlaneGeometry(.97, .97) };
  G.ring.rotateX(Math.PI / 2); G.square.rotateX(-Math.PI / 2);
  const C = { move: M('#1d1747', .55), risky: M('#ff7a00', .9), take: M('#ff2350'), pick: M('#ffe14a', .7), last: M('#f6e25a', .45), hint: M('#23c4e0', .75), check: M('#ff2350', .8), cursor: M('#1d1747'), pre: M('#e0479e', .6), predot: M('#e0479e', .9) };
  const pulse = [];
  const mark = (s, kind, color, lift = .02) => { const o = new THREE.Mesh(G[kind], C[color]); o.position.copy(place(s)); o.position.y += lift; o.renderOrder = 2; marks.add(o); return o; };

  // ---- piece pictures for the 2D board and the menus: each Sculta model drawn from the side ----
  const ICON = 256, iconScene = new THREE.Scene(), iconCam = new THREE.OrthographicCamera(-.76, .76, 1.5, -.02, -5, 5), iconLines = outline('#141126', 5);
  iconLines.uniforms.uRes.value.set(ICON, ICON); iconScene.add(...lights());
  const icons = {}, iconMesh = new THREE.Mesh(undefined, solid), iconEdge = new THREE.Mesh(undefined, iconLines); iconScene.add(iconMesh, iconEdge);
  const geo = {};
  const shape = p => geo[(p > 0 ? 'w' : 'b') + Math.abs(p)] ??= geometry(NAMES[Math.abs(p)].toLowerCase(), PAINT[p > 0 ? 'white' : 'black']);
  function drawIcon(p) {
    const rt = icons[p] ??= new THREE.WebGLRenderTarget(ICON, ICON, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); // mipmaps keep small pictures smooth
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const a = Math.abs(p), turn = a === N || a === U ? Math.PI - .35 : a === D ? -Math.PI / 2 + .25 : .35;
    for (const m of [iconMesh, iconEdge]) { m.geometry = shape(p); m.rotation.y = turn; }
    // Frame each piece to fill the picture's height; short pieces like the pawn stay a little smaller.
    const g = shape(p); g.computeBoundingBox(); const F = Math.max(g.boundingBox.max.y, 1.05) + .1;
    Object.assign(iconCam, { left: -F / 2, right: F / 2, bottom: -.05, top: F - .05 }); iconCam.updateProjectionMatrix();
    const clear = gl.getClearAlpha(); gl.setClearAlpha(0); gl.setRenderTarget(rt); gl.clear(); gl.render(iconScene, iconCam); gl.setRenderTarget(null); gl.setClearAlpha(clear);
    return rt.texture;
  }
  const allIcons = () => { for (const p of [1, 2, 3, 4, 5, 6, 7, 8]) { drawIcon(p); drawIcon(-p); } };
  // The picture as an image URL, for buttons and the rules
  const urls = {};
  function iconURL(p) {
    if (urls[p]) return urls[p];
    const rt = icons[p] || (drawIcon(p), icons[p]), px = new Uint8Array(ICON * ICON * 4);
    gl.readRenderTargetPixels(rt, 0, 0, ICON, ICON, px);
    const cv = document.createElement('canvas'); cv.width = cv.height = ICON; const ctx = cv.getContext('2d'), img = ctx.createImageData(ICON, ICON);
    for (let y = 0; y < ICON; y++) for (let x = 0; x < ICON * 4; x += 4) {
      const i = (ICON - 1 - y) * ICON * 4 + x, o = y * ICON * 4 + x, a = px[i + 3] / 255 || 1;
      img.data[o] = px[i] / a; img.data[o + 1] = px[i + 1] / a; img.data[o + 2] = px[i + 2] / a; img.data[o + 3] = px[i + 3];
    }
    ctx.putImageData(img, 0, 0); return urls[p] = cv.toDataURL();
  }

  // ---- pieces: each is a group holding the 3D model, its outline, and a flat picture for the 2D board ----
  const pieces = new Map(), flatG = new THREE.PlaneGeometry(1, 1); flatG.rotateX(-Math.PI / 2);
  function dress(o, p) {
    o.userData.p = p;
    const [body, edge, pic] = o.children;
    body.geometry = edge.geometry = shape(p); slant(o);
    pic.material.map = icons[p]?.texture || drawIcon(p); pic.material.needsUpdate = true;
    o.scale.setScalar(size(p)); pic.scale.setScalar(.98 / size(p));
  }
  const skew = new THREE.Matrix4();
  function slant(o) {
    skew.set(lean.s, 0, 0, 0, 0, lean.y, 0, 0, 0, -lean.k * lean.y, lean.s, lean.z, 0, 0, 0, 1);
    for (const m of [o.children[0], o.children[1]]) { m.matrixAutoUpdate = false; m.matrix.makeRotationY(facing(o.userData.p)).premultiply(skew); m.matrixWorldNeedsUpdate = true; }
  }
  function spawn(s, p) {
    const o = new THREE.Group(); o.position.copy(place(s)); o.userData.s = s; scene.add(o);
    const body = add(undefined, solid, new THREE.Vector3(), true, true, o), edge = add(undefined, lines, new THREE.Vector3(), false, false, o);
    const pic = add(flatG, new THREE.MeshBasicMaterial({ transparent: true, premultipliedAlpha: true, depthWrite: false }), new THREE.Vector3(0, .03, 0), false, false, o);
    edge.raycast = () => {}; pic.renderOrder = 3;
    dress(o, p); show3d(o); pieces.set(s, o); return o;
  }
  const show3d = o => { o.children[0].visible = o.children[1].visible = !flat; o.children[2].visible = flat; };
  function setBoard(b) { for (const o of pieces.values()) scene.remove(o); pieces.clear(); b.forEach((p, s) => p && spawn(s, p)); dirty(); }

  // ---- which side sits at the bottom ----
  function setTurned(v) {
    if (v === turned) return;
    lift(null); turned = v;
    for (const t of tiles) { const y = t.position.y; t.position.copy(place(t.userData.s)); t.position.y = y; }
    for (const o of pieces.values()) { o.position.copy(place(o.userData.s)); dress(o, o.userData.p); }
    dirty();
  }

  // ---- 2D or 3D ----
  function setView(v) {
    flat = v === '2d'; cam = flat ? cam2 : cam3;
    for (const o of pieces.values()) show3d(o);
    for (const o of props) o.visible = !flat;
    sun.castShadow = !flat; fitted = ''; dirty();
  }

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
  const colorsOf = p => p > 0 ? ['#fbf5e8', '#d4a12c', '#ffffff'] : ['#383c62', '#c3cdea', '#6a6f9a'];
  // One move: the piece, the rook too when castling, a capture (which may sit off the target for en passant), a promotion.
  async function move({ f, t, rook, cap = -1, promote = 0 }, onLand) {
    const o = pieces.get(f); if (!o) return;
    const hit = cap >= 0 ? pieces.get(cap) : null, r = rook ? pieces.get(rook[0]) : null;
    const leap = [2, 7, 8].includes(Math.abs(o.userData.p)) && Math.abs(f % W - t % W) + Math.abs(((f / W) | 0) - ((t / W) | 0)) === 3;
    const A = o.position.clone(), B = place(t), RA = r?.position.clone(), RB = rook ? place(rook[1]) : null, z = size(o.userData.p);
    if (hit) pieces.delete(cap);
    pieces.delete(f); pieces.set(t, o); o.userData.s = t;
    if (r) { pieces.delete(rook[0]); pieces.set(rook[1], r); r.userData.s = rook[1]; }
    const dist = A.distanceTo(B);
    await tween(240 + dist * 45, (e, k) => {
      const hop = Math.sin(Math.PI * k);
      o.position.lerpVectors(A, B, e); o.position.y += hop * (leap ? 1.3 : .25 + dist * .05);
      if (flat) o.scale.setScalar(z * (1 + hop * (leap ? .35 : .18))); // in 2D a hop shows as the piece growing
      if (r) { r.position.lerpVectors(RA, RB, e); r.position.y += hop * 1.1; }
    });
    o.position.copy(B); if (r) r.position.copy(RB);
    if (hit) { scene.remove(hit); burst(place(cap), colorsOf(hit.userData.p), Math.abs(hit.userData.p) === K ? 40 : 16); }
    if (promote) { dress(o, promote); burst(B, ['#ffe14a', '#ffffff', '#23c4e0'], 24); }
    onLand?.(!!hit);
    const zz = size(o.userData.p);
    if (!still.matches) await tween(130, (_, k) => { const q = Math.sin(Math.PI * k) * .12; o.scale.set(zz + q, flat ? zz : zz - q, zz + q); });
    o.scale.setScalar(zz); dirty();
  }
  let held = null;
  function lift(s) {
    if (held) { held.position.copy(place(held.userData.s)); held.scale.setScalar(size(held.userData.p)); }
    held = s == null ? null : pieces.get(s) || null;
    if (held) { held.position.y += .22; if (flat) held.scale.setScalar(size(held.userData.p) * 1.12); }
    dirty();
  }

  // ---- picking ----
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), plane = new THREE.Plane();
  const aim = (x, y) => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(v2.set((x - r.left) / r.width * 2 - 1, 1 - (y - r.top) / r.height * 2), cam); };
  // Pieces are tall, so a tap on a piece's body counts as a tap on its square.
  function pick(x, y, want) {
    aim(x, y);
    const hit = ray.intersectObjects(tiles, false)[0], t = hit?.object.userData.s;
    const p = flat ? t : ray.intersectObjects([...pieces.values()], true).find(h => h.object.visible)?.object.parent.userData.s;
    if (want?.(t)) return t; if (want?.(p)) return p;
    if (hit && Math.hypot(hit.point.x - hit.object.position.x, hit.point.z - hit.object.position.z) < .16) return t; // the very middle of a square is always that square, even behind a tall crown
    return p ?? t ?? -1;
  }
  function drag(x, y) { if (!held) return; aim(x, y); plane.set(new THREE.Vector3(0, 1, 0), -.5); const v = ray.ray.intersectPlane(plane, new THREE.Vector3()); if (v) { held.position.copy(v); held.position.y += .1; dirty(); } }

  // ---- camera: fit the board in the free part of the window ----
  const edge = (x, z) => [[-x, 0, z], [x, 0, z]], TOP = 1.6; // TOP: how high the tallest piece reaches
  function fit(box) {
    lastBox = box;
    const w = innerWidth, h = innerHeight, key = [w, h, ...Object.values(box), devicePixelRatio, flat, detail].join(); if (key === fitted) return; fitted = key;
    gl.setPixelRatio(Math.min(devicePixelRatio || 1, [2, 1.5, 1][detail])); gl.setSize(w, h, false);
    const res = gl.getDrawingBufferSize(new THREE.Vector2()); lines.uniforms.uRes.value.copy(res); lines.uniforms.uWidth.value = 1.5 * gl.getPixelRatio();
    const bw = box.r - box.l, bh = box.b - box.t, cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
    if (flat) { // straight down, White at the bottom; the rim runs off the sides of a phone
      const k = Math.min(bw / (W + (bw > w * .8 ? .12 : .9)), bh / (H + .9));
      Object.assign(cam2, { left: -cx / k, right: (w - cx) / k, top: cy / k, bottom: -(h - cy) / k, near: 1, far: 100 });
      cam2.position.set(0, 40, 0); cam2.up.set(0, 0, -1); cam2.lookAt(0, 0, 0); cam2.updateProjectionMatrix(); cam2.updateMatrixWorld();
      return dirty();
    }
    // Stacked layouts look from higher up and further away, and let the rim run off the sides, so the squares are as big as the screen allows.
    const stacked = bw > w * .8, tilt = stacked ? 1.22 : 1.04, dir = new THREE.Vector3(0, Math.sin(tilt), Math.cos(tilt));
    if (lean !== (lean = stacked ? LEAN.stacked : LEAN.wide)) for (const o of pieces.values()) slant(o);
    const side = stacked ? 5.06 : 5.35, corners = [...edge(side, stacked ? 4 : 4.4), [0, 0, 4.4], [0, lean.y * TOP, -3.5 - lean.k * lean.y * TOP], ...edge(side, -4.3)];
    cam3.fov = stacked ? 10 : 24; cam3.aspect = w / h; cam3.clearViewOffset();
    let d = 40, q;
    for (let i = 0; i < 12; i++) {
      cam3.position.copy(dir).multiplyScalar(d); cam3.lookAt(0, 0, 0); cam3.updateMatrixWorld(); cam3.updateProjectionMatrix();
      q = { l: 9e9, r: -9e9, t: 9e9, b: -9e9 };
      for (const c of corners) { const v = new THREE.Vector3(...c).project(cam3), x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; q.l = Math.min(q.l, x); q.r = Math.max(q.r, x); q.t = Math.min(q.t, y); q.b = Math.max(q.b, y); }
      d *= Math.max((q.r - q.l) / bw, (q.b - q.t) / bh);
    }
    cam3.setViewOffset(w, h, (q.l + q.r) / 2 - cx, (q.t + q.b) / 2 - cy, w, h);
    // A tall phone has height to spare, so the squares are drawn a little taller than they would look.
    const tall = stacked ? Math.max(1, Math.min(1.15, bh / (q.b - q.t))) : 1;
    if (tall > 1) { // stretch about the middle of the free space
      const e = cam3.projectionMatrix.elements, mid = 1 - 2 * cy / h;
      for (let i = 1; i < 16; i += 4) e[i] = e[i] * tall + mid * (1 - tall) * e[i + 2];
      cam3.projectionMatrixInverse.copy(cam3.projectionMatrix).invert();
    }
    dirty();
  }
  const project = v => { v.project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  const screen = s => project(place(s));
  const screenAt = (x, z, y = 0) => project(new THREE.Vector3(x, y * lean.y, z - y * lean.y * lean.k)); // y: a height on a piece, which leans
  const flatView = () => flat;

  // Weak graphics chips: when moves play below about 25 frames a second, draw fewer pixels, then drop the shadows.
  let detail = 0, lastBox = null, before = 0, slow = 0, seen = 0;
  function pace(t) {
    const dt = t - before; before = t; if (!tweens.size || dt > 500) return; // still, or back from the background
    seen++; if (dt > 40) slow++;
    if (seen < 30) return;
    if (slow > 20 && detail < 2) {
      detail++;
      if (detail === 2) { gl.shadowMap.enabled = false; for (const m of [solid, rough, light, dark]) m.needsUpdate = true; }
      if (lastBox) fit(lastBox);
    }
    seen = slow = 0;
  }
  function frame(t) {
    pace(t);
    for (const w of tweens) { const k = Math.max(0, Math.min(1, (t - w.start) / w.ms)); w.fn(k); need = true; if (k >= 1) { tweens.delete(w); w.done(); } }
    if (pulse.length && !still.matches) { const k = 1 + Math.sin(t / 260) * .08; pulse.forEach(o => o.scale.set(k, 1, k)); need = true; }
    if (need) { need = false; gl.render(scene, cam); }
    requestAnimationFrame(frame);
  }
  allIcons(); requestAnimationFrame(frame);
  canvas.addEventListener('webglcontextrestored', () => { allIcons(); dirty(); });

  function show({ picked = -1, targets = [], last = null, hint = null, check = -1, cursor = -1, pre = null, preTargets = [] }) {
    marks.clear(); pulse.length = 0;
    if (last) for (const s of last) mark(s, 'square', 'last', .012);
    if (pre) for (const s of pre) mark(s, 'square', 'pre', .018); // a premove, in pink
    for (const s of preTargets) mark(s, 'dot', 'predot', .04);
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
  return { setBoard, move, show, lift, drag, pick, fit, screen, screenAt, flatView, cheer, dirty, setView, setTheme, setTurned, iconURL };
}
