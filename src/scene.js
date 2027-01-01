// The board: one floating island, the pieces, move markers and animation, seen in 3D or flat from above (2D).
import * as THREE from 'three';
import MESHES from './meshes.js';
import { game as E, NAMES, N, K, U, D } from './rules.js';
import { theme as themeOf, MARKS2D, DOT, RING, ARROW, BETTER, EDGE, BADGE, arrow } from './themes.js';
import { pieceURL } from './pieces2d.js';
import { sealURL } from './badges.js';

const { W, H, S } = E, still = matchMedia('(prefers-reduced-motion: reduce)');
const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
const lin = h => new THREE.Color(h);
// Colour slots set in the models: 1 body, 2 trim, 3 dark, 4 glow, 5 rim, 6 rock, 7 jewel.
// Other colours (the Unicorn's pink, the Dragon's green) are the same for both sides.
const PAINT = {
  classic: {
    white: { 1: lin('#fbf5e8'), 2: lin('#d4a12c'), 3: lin('#2a1d12'), 4: lin('#e9b730'), 7: lin('#2f6bff') },
    black: { 1: lin('#383c62'), 2: lin('#c3cdea'), 3: lin('#0d0e1a'), 4: lin('#ffd23f'), 7: lin('#ff4f8b') },
  },
  sculpted: {
    white: { 1: lin('#f3e6cb'), 2: lin('#d4a12c'), 3: lin('#2a1d12'), 4: lin('#c8202f'), 7: lin('#2f6bff') },
    black: { 1: lin('#34385f'), 2: lin('#c3cdea'), 3: lin('#0d0e1a'), 4: lin('#ffd23f'), 7: lin('#ff4f8b') },
  },
};
// How each style lights and frames the board. hemi, sun: how bright the lights are. env, floor: how much the pieces and the
// squares reflect the studio. line: how thick the outlines are, on small boards and large ones, and back how far they sit behind the piece.
// stacked, wide: the view on tall and wide screens. tilt, fov: the camera. a, s, z: how far a piece tips back towards
// the camera (radians), its size, and how far forward on its square it stands, because from above only its top shows.
// side, near, top: how far the view reaches, to the sides, in front, and up to the head of the tallest far piece.
const LOOKS = {
  classic: {
    mesh: 'classic/', hemi: 1.9, ground: '#9a8fd0', sun: 2.4, blur: 4, shade: 1, rough: .42, metal: .02, env: 0, floor: 0, land: 0, line: [1.5, 1.5], back: 0,
    stacked: { a: 0, s: 1, z: 0, king: 1, tilt: 1.12, fov: 24, side: 5.35, near: 4.4, top: [1.5, -4] }, wide: { a: 0, s: 1, z: 0, king: 1, tilt: 1.04, fov: 24, side: 5.35, near: 4.4, top: [1.5, -4] },
  },
  sculpted: {
    mesh: '', hemi: .75, ground: '#8d86c4', sun: 1.9, blur: 5, shade: .8, rough: .36, metal: 0, env: .42, floor: .32, land: .6, line: [.7, 1], back: .1,
    stacked: { a: .8, s: .8, z: .3, king: .93, tilt: 1.22, fov: 10, side: 5.06, near: 4, top: [1.6, -3.5] }, wide: { a: .5, s: .88, z: .2, king: .93, tilt: 1.04, fov: 24, side: 5.35, near: 4.4, top: [1.6, -3.5] },
  },
};
// The board can be turned so that Black sits at the bottom. The camera stays put and the squares trade places.
let turned = false;
export const place = s => { const k = turned ? -1 : 1; return new THREE.Vector3(k * (s % W - (W - 1) / 2), 0, k * ((H - 1) / 2 - ((s / W) | 0))); };
const size = p => Math.abs(p) === K ? 1.24 : 1.18;
// Which way each piece faces. Horse and dragon heads turn their profile to the camera; the classic Dragon faces the opponent, wings spread.
const facing = (p, classic) => { const a = Math.abs(p), near = p > 0 !== turned; return classic && a === D ? (near ? Math.PI / 2 : -Math.PI / 2) : a === N || a === U || a === D ? (near ? Math.PI - .55 : -.55) : 0; };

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
    uniforms: { uColor: { value: lin(color) }, uWidth: { value: width }, uBack: { value: .1 }, uRes: { value: new THREE.Vector2(1, 1) } },
    vertexShader: `uniform float uWidth, uBack; uniform vec2 uRes;
      void main() {
        vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        vec4 n = projectionMatrix * vec4(normalize(normalMatrix * normal), 0.0);
        c.xy += normalize(n.xy + 1e-6) * uWidth / uRes * 2.0 * c.w;
        vec4 far = projectionMatrix * (modelViewMatrix * vec4(position, 1.0) - vec4(0.0, 0.0, uBack, 0.0)); // sits behind the piece, so it shows only around the edge
        c.z = far.z / far.w * c.w;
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
  let style = 'sculpted', L = LOOKS[style], lean = L.wide; // lean: L.stacked or L.wide, whichever fits the window
  const lights = () => { const s = new THREE.DirectionalLight('#fff2d8'); s.position.set(-8, 15, 7); return [new THREE.HemisphereLight('#ffffff'), s]; };
  const [hemi, sun] = lights(); scene.add(hemi, sun); sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 2, far: 40 }); sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03;

  // A soft studio for the pieces to reflect: a bright ceiling and two windows, so polished curves catch the light.
  function studio() {
    const room = new THREE.Scene(), box = (c, k, [x, y, z], [w, h, d], side = THREE.DoubleSide) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: lin(c).multiplyScalar(k), side })); o.position.set(x, y, z); room.add(o); };
    box('#8f8bb0', .55, [0, 0, 0], [20, 14, 20], THREE.BackSide); box('#ffffff', 1.5, [0, 6.8, 0], [13, .1, 13]);
    box('#fff1d6', 9, [-9.6, 3, 3], [.1, 6, 5]); box('#dfe9ff', 5, [9.6, 2, -2], [.1, 7, 3]); box('#ffffff', 4, [0, 4, 9.6], [6, 3, .1]);
    const make = new THREE.PMREMGenerator(gl), map = make.fromScene(room, .03).texture; make.dispose();
    room.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); return map;
  }
  const solid = new THREE.MeshPhysicalMaterial({ vertexColors: true, envMap: studio() }), rough = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, flatShading: true, envMap: solid.envMap });
  const lines = outline('#1c1836', 1);
  const add = (g, m, v, cast = true, recv = true, parent = scene) => { const o = new THREE.Mesh(g, m); o.position.copy(v); o.castShadow = cast; o.receiveShadow = recv; parent.add(o); return o; };

  // ---- island, squares and scenery ----
  const island = add(new THREE.BufferGeometry(), rough, new THREE.Vector3(0, -.035, 0));
  const tiles = [], tileG = new THREE.BoxGeometry(.97, .07, .97), [light, dark] = [0, 1].map(() => new THREE.MeshStandardMaterial({ roughness: .75, envMap: solid.envMap }));
  for (let s = 0; s < S; s++) { const v = place(s); v.y -= .03; const t = add(tileG, (s % W + ((s / W) | 0)) & 1 ? light : dark, v, false); t.userData.s = s; tiles.push(t); }
  const props = [], cloud = geometry('cloud'), tree = geometry('tree');
  for (const [x, y, z, k] of [[-7.6, -.8, 2.5, 1.3], [7.8, -1.1, -1.2, 1.5], [-6.8, -1.6, -4.2, 1.1], [6.9, -.6, 4.4, 1]]) { const o = add(cloud, solid, new THREE.Vector3(x, y, z), false); o.scale.setScalar(k); props.push(o); }
  for (const [x, z, k] of [[-5.3, -4.3, .75], [5.3, -4.3, .6], [5.3, 4.3, .5]]) { const o = add(tree, rough, new THREE.Vector3(x, 0, z)); o.scale.setScalar(k); props.push(o); }
  // The 2D board is one flat sheet of squares, coloured exactly like the theme, with no light or shadow on it.
  const cells = new Uint8Array(S * 4), sheetT = new THREE.DataTexture(cells, W, H); sheetT.colorSpace = THREE.SRGBColorSpace;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(W, H).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: sheetT })); sheet.visible = false; scene.add(sheet);
  function paintSquares(t) {
    for (let s = 0; s < S; s++) { const c = parseInt(((s % W + ((s / W) | 0)) & 1 ? t.light : t.dark).slice(1), 16); cells.set([c >> 16, c >> 8 & 255, c & 255, 255], s * 4); }
    sheetT.needsUpdate = true;
  }
  function setTheme(id) {
    const t = themeOf(id);
    light.color.set(t.light); dark.color.set(t.dark); paintSquares(t);
    island.geometry.dispose(); island.geometry = geometry('board', { 5: lin(t.rim), 6: lin(t.rock) });
    dirty();
  }

  // ---- markers ----
  const marks = new THREE.Group(); scene.add(marks);
  const M = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
  const G = { dot: new THREE.CylinderGeometry(.15, .15, .03, 24), ring: new THREE.TorusGeometry(.43, .05, 10, 40), square: new THREE.PlaneGeometry(.97, .97) };
  G.ring.rotateX(Math.PI / 2); G.square.rotateX(-Math.PI / 2);
  const C = { move: M('#1d1747', .55), risky: M('#ff7a00', .9), take: M('#ff2350'), pick: M('#ffe14a', .7), last: M('#f6e25a', .45), hint: M('#23c4e0', .75), check: M('#ff2350', .8), cursor: M('#1d1747'), pre: M('#e0479e', .6), predot: M('#e0479e', .9), spot: M('#ff9500', .75) };
  const G2 = { dot: new THREE.CircleGeometry(DOT, 32), ring: new THREE.RingGeometry(...RING, 48), square: new THREE.PlaneGeometry(1, 1) }, C2 = {}; // the 2D marks
  for (const g of Object.values(G2)) g.rotateX(-Math.PI / 2);
  for (const [k, [c, o]] of Object.entries(MARKS2D)) C2[k] = M(c, o);
  const pulse = [];
  const mark = (s, kind, color, lift = .02, into = marks) => { const o = new THREE.Mesh((flat ? G2 : G)[kind], (flat ? C2 : C)[color]); o.position.copy(place(s)); o.position.y += lift; o.renderOrder = 2; into.add(o); return o; };
  // The player's own arrows and marked squares. Arrows show over the pieces, so a tall piece never hides one.
  const inkG = new THREE.Group(), ink = M(...ARROW); ink.depthTest = false; scene.add(inkG); let arrows = [], spots = [];
  function plan(a = arrows, s = spots) {
    arrows = a; spots = s; for (const o of inkG.children) if (o.material === ink) o.geometry.dispose();
    inkG.clear();
    for (const q of spots) mark(q, 'square', 'spot', .022, inkG);
    for (const a of arrows) point(a, ink, inkG, 5);
    dirty();
  }
  function point([f, t], material, into, order, fat = 0) {
    const at = q => { const v = place(q); return [v.x, -v.z]; }, o = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(arrow(at(f), at(t), fat).map(p => new THREE.Vector2(...p)))).rotateX(-Math.PI / 2), material);
    o.position.y = .05; o.renderOrder = order; into.add(o);
  }
  // The Game Review: a badge on square s, and an arrow for the better move, [from, to]. Both show over the pieces. null takes them away.
  const rateG = new THREE.Group(), better = M(...BETTER), rim = M(EDGE), seals = {}; better.depthTest = rim.depthTest = false; scene.add(rateG); let rated = null;
  function seal(kind) {
    return seals[kind] ??= (() => {
      const cv = document.createElement('canvas'), map = new THREE.CanvasTexture(cv), im = new Image(); cv.width = cv.height = 192; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
      im.onload = () => { cv.getContext('2d').drawImage(im, 0, 0, 192, 192); map.needsUpdate = true; dirty(); }; im.src = sealURL(kind);
      return new THREE.SpriteMaterial({ map, depthTest: false, depthWrite: false, transparent: true });
    })();
  }
  function rate(what = rated) {
    rated = what; for (const o of rateG.children) if (!o.isSprite) o.geometry.dispose();
    rateG.clear();
    if (rated?.better) { point(rated.better, rim, rateG, 6, .035); point(rated.better, better, rateG, 7); }
    if (rated?.kind) { const o = new THREE.Sprite(seal(rated.kind)), v = place(rated.s); o.position.set(v.x + BADGE.x, .06, v.z + BADGE.z); o.scale.setScalar(BADGE.size); o.renderOrder = 8; rateG.add(o); }
    dirty();
  }

  // ---- piece pictures for the menus: each model drawn from the side ----
  const ICON = 384, iconScene = new THREE.Scene(), iconCam = new THREE.OrthographicCamera(-.76, .76, 1.5, -.02, -5, 5), iconLines = outline('#1c1836', 4.5);
  iconLines.uniforms.uRes.value.set(ICON, ICON); const iconLights = lights(); iconScene.add(...iconLights);
  let icon = null; const iconMesh = new THREE.Mesh(undefined, solid), iconEdge = new THREE.Mesh(undefined, iconLines); iconScene.add(iconMesh, iconEdge);
  let geo = {};
  const shape = p => geo[(p > 0 ? 'w' : 'b') + Math.abs(p)] ??= geometry(L.mesh + NAMES[Math.abs(p)].toLowerCase(), PAINT[style][p > 0 ? 'white' : 'black']);
  function drawIcon(p) {
    const rt = icon ??= new THREE.WebGLRenderTarget(ICON, ICON, { samples: 4 });
    rt.texture.colorSpace = THREE.SRGBColorSpace;
    const a = Math.abs(p), turn = a === D && style === 'classic' ? -Math.PI / 2 + .25 : a === N || a === U || a === D ? Math.PI - .35 : .35;
    for (const m of [iconMesh, iconEdge]) { m.geometry = shape(p); m.rotation.y = turn; }
    // Frame each piece to fill the picture's height; short pieces like the pawn stay a little smaller.
    const g = shape(p); g.computeBoundingBox(); const F = Math.max(g.boundingBox.max.y, 1.05) + .1;
    Object.assign(iconCam, { left: -F / 2, right: F / 2, bottom: -.05, top: F - .05 }); iconCam.updateProjectionMatrix();
    const clear = gl.getClearAlpha(); gl.setClearAlpha(0); gl.setRenderTarget(rt); gl.clear(); gl.render(iconScene, iconCam); gl.setRenderTarget(null); gl.setClearAlpha(clear);
    return rt;
  }
  // The picture as an image URL, for buttons and the rules. The 2D board has its own pictures.
  let urls = {};
  function iconURL(p) {
    if (flat) return pieceURL(p); if (urls[p]) return urls[p];
    const rt = drawIcon(p), px = new Uint8Array(ICON * ICON * 4);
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
  // The flat pictures are redrawn at the exact size of a square on this screen, so they stay sharp.
  const pics = {}; let picSize = 0;
  function picture(p) {
    if (pics[p]) return pics[p].map;
    const cv = document.createElement('canvas'), map = new THREE.CanvasTexture(cv), im = new Image(); map.colorSpace = THREE.SRGBColorSpace; map.premultiplyAlpha = true; map.generateMipmaps = false; map.minFilter = THREE.LinearFilter;
    const draw = () => { if (!picSize || !im.naturalWidth || cv.width === picSize) return; cv.width = cv.height = picSize; cv.getContext('2d').drawImage(im, 0, 0, picSize, picSize); map.dispose(); map.needsUpdate = true; dirty(); };
    im.onload = draw; im.src = pieceURL(p); pics[p] = { map, draw }; return map;
  }
  function dress(o, p) {
    o.userData.p = p;
    const [body, edge, pic] = o.children;
    body.geometry = edge.geometry = shape(p); tipBack(o);
    pic.material.map = picture(p); pic.material.needsUpdate = true;
    o.scale.setScalar(size(p)); pic.scale.setScalar(1 / size(p));
  }
  const tip = new THREE.Matrix4();
  function tipBack(o) {
    const k = lean.s * (Math.abs(o.userData.p) === K ? lean.king : 1);
    tip.makeRotationX(-lean.a).scale(new THREE.Vector3(k, k, k)).setPosition(0, .42 * k * Math.sin(lean.a), lean.z); // raised, so the base stays above the board
    for (const m of [o.children[0], o.children[1]]) { m.matrixAutoUpdate = false; m.matrix.makeRotationY(facing(o.userData.p, style === 'classic')).premultiply(tip); m.matrixWorldNeedsUpdate = true; }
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
    plan(); rate();
  }

  // ---- 2D or 3D ----
  function setView(v) {
    flat = v === '2d'; cam = flat ? cam2 : cam3;
    for (const o of pieces.values()) show3d(o);
    for (const o of [...props, ...tiles, island]) o.visible = !flat;
    sheet.visible = flat; sun.castShadow = !flat; fitted = ''; show(shown); plan(); rate();
  }

  // ---- the look of the 3D board: new or classic ----
  function setStyle(id) {
    if (!LOOKS[id]) id = 'sculpted';
    if (id !== style) { for (const g of Object.values(geo)) g.dispose(); geo = {}; urls = {}; }
    style = id; L = LOOKS[id]; lean = L.wide; fitted = ''; // fit() then picks the right view
    for (const [h, s] of [[hemi, sun], iconLights]) { h.groundColor.set(L.ground); h.intensity = L.hemi; s.intensity = L.sun; }
    lines.uniforms.uBack.value = iconLines.uniforms.uBack.value = L.back; sun.shadow.radius = L.blur; sun.shadow.intensity = L.shade;
    solid.roughness = L.rough; solid.metalness = L.metal; solid.envMapIntensity = L.env; rough.envMapIntensity = L.land; light.envMapIntensity = dark.envMapIntensity = L.floor;
    for (const o of pieces.values()) dress(o, o.userData.p);
    dirty();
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
    if (flat) { const r = canvas.getBoundingClientRect(), [l, t] = screenAt(-W / 2, -H / 2), [e, b] = screenAt(W / 2, H / 2), i = Math.floor((x - r.left - l) / (e - l) * W), j = Math.floor((y - r.top - t) / (b - t) * H); return i < 0 || j < 0 || i >= W || j >= H ? -1 : turned ? j * W + W - 1 - i : (H - 1 - j) * W + i; }
    aim(x, y);
    const hit = ray.intersectObjects(tiles, false)[0], t = hit?.object.userData.s;
    const p = ray.intersectObjects([...pieces.values()], true).find(h => h.object.visible)?.object.parent.userData.s;
    if (want?.(t)) return t; if (want?.(p)) return p;
    if (hit && Math.hypot(hit.point.x - hit.object.position.x, hit.point.z - hit.object.position.z) < .16) return t; // the very middle of a square is always that square, even behind a tall crown
    return p ?? t ?? -1;
  }
  function drag(x, y) { if (!held) return; aim(x, y); plane.set(new THREE.Vector3(0, 1, 0), -.5); const v = ray.ray.intersectPlane(plane, new THREE.Vector3()); if (v) { held.position.copy(v); held.position.y += .1; dirty(); } }

  // ---- camera: fit the board in the free part of the window ----
  const up = y => y * lean.s * Math.cos(lean.a), back = y => y * lean.s * Math.sin(lean.a) - (y ? lean.z : 0); // where a height on a tipped piece ends up
  const edge = (x, z) => [[-x, 0, z], [x, 0, z]];
  function fit(box) {
    lastBox = box;
    const w = innerWidth, h = innerHeight, key = [w, h, ...Object.values(box), devicePixelRatio, flat].join(); if (key === fitted) return; fitted = key;
    thin = L.line[box.r - box.l < 700 ? 0 : 1]; sharpen(tweens.size > 0);
    const bw = box.r - box.l, bh = box.b - box.t, cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2;
    if (flat) { // straight down, squares only, from edge to edge on a phone
      const k = Math.min(bw / W, bh / H); picSize = Math.round(k * Math.min(devicePixelRatio || 1, 3)); for (const p of Object.values(pics)) p.draw();
      Object.assign(cam2, { left: -cx / k, right: (w - cx) / k, top: cy / k, bottom: -(h - cy) / k, near: 1, far: 100 });
      cam2.position.set(0, 40, 0); cam2.up.set(0, 0, -1); cam2.lookAt(0, 0, 0); cam2.updateProjectionMatrix(); cam2.updateMatrixWorld();
      return dirty();
    }
    // Stacked layouts look from higher up, so the squares are as big as the screen allows.
    lean = bw > w * .8 ? L.stacked : L.wide; const dir = new THREE.Vector3(0, Math.sin(lean.tilt), Math.cos(lean.tilt));
    for (const o of pieces.values()) tipBack(o);
    const [top, far] = lean.top, corners = [...edge(lean.side, lean.near), [0, 0, 4.4], ...[-1, 1].map(x => [style === 'classic' ? x * lean.side : 0, up(top), far - back(top)]), ...edge(lean.side, -4.3)];
    cam3.fov = lean.fov; cam3.aspect = w / h; cam3.clearViewOffset();
    let d = 40, q;
    for (let i = 0; i < 12; i++) {
      cam3.position.copy(dir).multiplyScalar(d); cam3.lookAt(0, 0, 0); cam3.updateMatrixWorld(); cam3.updateProjectionMatrix();
      q = { l: 9e9, r: -9e9, t: 9e9, b: -9e9 };
      for (const c of corners) { const v = new THREE.Vector3(...c).project(cam3), x = (v.x + 1) / 2 * w, y = (1 - v.y) / 2 * h; q.l = Math.min(q.l, x); q.r = Math.max(q.r, x); q.t = Math.min(q.t, y); q.b = Math.max(q.b, y); }
      d *= Math.max((q.r - q.l) / bw, (q.b - q.t) / bh);
    }
    cam3.setViewOffset(w, h, (q.l + q.r) / 2 - cx, (q.t + q.b) / 2 - cy, w, h); dirty();
  }
  const project = v => { v.project(cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; };
  const screen = s => project(place(s));
  const screenAt = (x, z, y = 0) => project(new THREE.Vector3(x, up(y), z - back(y))); // y: a height on a piece
  const flatView = () => flat;

  // The picture is always drawn at the screen's full sharpness when nothing moves. On a weak graphics chip, where moves
  // play below about 25 frames a second, only the moving frames use fewer pixels; after that the shadows go too.
  let detail = 0, lastBox = null, before = 0, slow = 0, seen = 0, thin = 1, drawn = '';
  function sharpen(moving) {
    const ratio = Math.min(devicePixelRatio || 1, moving ? [3, 2, 1.25, 1.25][detail] : 3), key = [innerWidth, innerHeight, ratio, thin].join();
    if (key === drawn) return; drawn = key;
    gl.setPixelRatio(ratio); gl.setSize(innerWidth, innerHeight, false);
    gl.getDrawingBufferSize(lines.uniforms.uRes.value); lines.uniforms.uWidth.value = thin * ratio; // thinner lines on small boards
    dirty();
  }
  function pace(t) {
    const dt = t - before; before = t; if (!tweens.size || dt > 500) return; // still, or back from the background
    seen++; if (dt > 40) slow++;
    if (seen < 30) return;
    if (slow > 20 && detail < 3 && ++detail === 3) { gl.shadowMap.enabled = false; for (const m of [solid, rough, light, dark]) m.needsUpdate = true; }
    seen = slow = 0;
  }
  function frame(t) {
    pace(t);
    for (const w of tweens) { const k = Math.max(0, Math.min(1, (t - w.start) / w.ms)); w.fn(k); need = true; if (k >= 1) { tweens.delete(w); w.done(); } }
    if (pulse.length && !still.matches && !detail) { const k = 1 + Math.sin(t / 260) * .08; pulse.forEach(o => o.scale.set(k, 1, k)); need = true; }
    if (lastBox) sharpen(tweens.size > 0);
    if (need) { need = false; gl.render(scene, cam); }
    requestAnimationFrame(frame);
  }
  setStyle(style); requestAnimationFrame(frame);
  canvas.addEventListener('webglcontextrestored', () => { const map = studio(); for (const m of [solid, rough, light, dark]) m.envMap = map; dirty(); });

  let shown = {};
  function show(what) {
    const { picked = -1, targets = [], last = null, hint = null, check = -1, cursor = -1, pre = null, preTargets = [] } = shown = what;
    marks.clear(); pulse.length = 0;
    if (last) for (const s of last) mark(s, 'square', 'last', .012);
    if (pre) for (const s of pre) mark(s, 'square', 'pre', .018); // a premove, in pink
    for (const t of preTargets) mark(t.s, t.take ? 'ring' : 'dot', 'predot', .04);
    if (check >= 0) { mark(check, 'square', 'check', .014); if (!flat) pulse.push(mark(check, 'ring', 'take', .06)); }
    if (hint) for (const s of hint) mark(s, 'square', 'hint', .016);
    if (picked >= 0) mark(picked, 'square', 'pick', .02);
    for (const t of targets) {
      if (t.take) { const o = mark(t.s, 'ring', 'take', .06); if (!flat) pulse.push(o); }
      else mark(t.s, 'dot', t.risky ? 'risky' : 'move', .04);
    }
    if (cursor >= 0) mark(cursor, 'ring', 'cursor', .08).scale.setScalar(1.1);
    dirty();
  }
  const cheer = side => [0, 1, 2, 3, 4].forEach(i => setTimeout(() => burst(new THREE.Vector3((i - 2) * 2.2, 1.5, (i % 2) * 3 - 1.5), side > 0 ? colorsOf(1) : side < 0 ? colorsOf(-1) : ['#ffffff', '#ffd23f'], 26), i * 220));
  return { setBoard, move, show, plan, rate, lift, drag, pick, fit, screen, screenAt, flatView, cheer, dirty, setView, setStyle, setTheme, setTurned, iconURL };
}
