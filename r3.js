import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ================= LAZER 2 — 3D renderer (three.js) =================
   Game logic stays in the classic script (2D pixel coordinates, y down).
   World units = CSS pixels, world y = -screen y, gameplay plane at z = 0. */

const Color = THREE.Color, TAU = Math.PI * 2, SRGB = THREE.SRGBColorSpace, ADD = THREE.AdditiveBlending;
const V2 = (x, y) => new THREE.Vector2(x, y);
const SHARED = new Set(); const sh = o => (SHARED.add(o), o);
const rand = (a, b) => a + Math.random() * (b - a);

/* ---------- renderers ---------- */
const glc = document.createElement('canvas'); glc.className = 'full'; glc.id = 'gl';
const renderer = new THREE.WebGLRenderer({ canvas: glc, antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
renderer.setClearColor('#0b0630', 1);

const sc = document.createElement('canvas'); sc.width = sc.height = 1024;
const sr = new THREE.WebGLRenderer({ canvas: sc, antialias: true, alpha: true, preserveDrawingBuffer: true });
sr.setPixelRatio(1); sr.setSize(1024, 1024, false); sr.toneMapping = THREE.NeutralToneMapping; sr.toneMappingExposure = 1.05;
sr.setClearColor(0x000000, 0); sr.setScissorTest(true);

function envFor(r) { const pm = new THREE.PMREMGenerator(r); const t = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); return t; }
function addLights(scene) {
  scene.add(new THREE.HemisphereLight('#cfe8ff', '#3a1d6e', 1.1));
  const key = new THREE.DirectionalLight('#ffffff', 2.7); key.position.set(-0.6, 1, 1.25); scene.add(key);
  const rim = new THREE.DirectionalLight('#ff8ae0', 1.7); rim.position.set(0.9, 0.7, -1); scene.add(rim);
  const fill = new THREE.DirectionalLight('#7cc8ff', 0.9); fill.position.set(1, -0.7, 0.7); scene.add(fill);
}

const scene = new THREE.Scene(); scene.environment = envFor(renderer); scene.environmentIntensity = 0.75; addLights(scene);
const studio = new THREE.Scene(); studio.environment = envFor(sr); studio.environmentIntensity = 0.85; addLights(studio);
const scam = new THREE.PerspectiveCamera(30, 1, 10, 3000); scam.position.set(0, 0, 70 / Math.tan(15 * Math.PI / 180));

const camera = new THREE.PerspectiveCamera(40, 1, 10, 10000);
const TAN = Math.tan(20 * Math.PI / 180);
let D = 1000;
const bgGroup = new THREE.Group(), world = new THREE.Group(); scene.add(bgGroup, world);

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.4, 0.92); composer.addPass(bloom);
composer.addPass(new OutputPass());

/* ---------- helpers ---------- */
function canvasTex(w, h, draw, srgb = true) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const c = cv.getContext('2d'); draw(c, w, h);
  const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = SRGB; t.anisotropy = 4; return t;
}
function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0 || 1; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const col3 = c => new Color(c);
function rgbaParts(s) { const m = String(s).match(/[\d.]+/g) || [255, 255, 255, 1]; return { c: new Color(`rgb(${m[0] | 0},${m[1] | 0},${m[2] | 0})`), a: m[3] !== undefined ? +m[3] : 1 }; }

const plastic = (c, o) => new THREE.MeshPhysicalMaterial(Object.assign({ color: col3(c), roughness: 0.36, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.14 }, o || {}));
const matte = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: col3(c), roughness: 0.85, metalness: 0 }, o || {}));
const metal = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: col3(c), roughness: 0.28, metalness: 0.9 }, o || {}));
const glowM = (c, k = 1) => { const m = new THREE.MeshBasicMaterial({ color: col3(c) }); m.color.multiplyScalar(k); return m; };
const addM = (c, op = 1) => new THREE.MeshBasicMaterial({ color: col3(c), transparent: true, opacity: op, blending: ADD, depthWrite: false });
const glassM = () => new THREE.MeshPhysicalMaterial({ color: '#8fe3ff', roughness: 0.05, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, transparent: true, opacity: 0.72, emissive: col3('#0d5a8c'), emissiveIntensity: 0.55, envMapIntensity: 2 });

const sphG = sh(new THREE.SphereGeometry(1, 32, 20));
const sphG64 = sh(new THREE.SphereGeometry(1, 64, 48));
const headG = sh(new THREE.SphereGeometry(1, 48, 32, -Math.PI / 2));
const sphLo = sh(new THREE.IcosahedronGeometry(1, 1));
const capG = sh(new THREE.CapsuleGeometry(0.5, 1, 4, 12));
const ringG = sh(new THREE.RingGeometry(0.8, 1, 64));
const INK = sh(plastic('#1b1340', { roughness: 0.3 }));
const WHITE = sh(plastic('#ffffff', { roughness: 0.25 }));
const SHINE = sh(new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.85 }));
const GREY = sh(metal('#a7afc6', { roughness: 0.32, metalness: 0.75 }));
const GOLD = sh(metal('#ffc83d', { roughness: 0.25, metalness: 1, emissive: col3('#5a3a00'), emissiveIntensity: 0.4 }));

function M(geo, mat, parent, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); if (parent) parent.add(m); return m; }
function ell(mat, parent, x, y, z, sx, sy, sz) { const m = M(sphG, mat, parent, x, y, z); m.scale.set(sx, sy ?? sx, sz ?? sx); return m; }
function lathe(pts, seg = 48, smooth = 0) {
  let v = pts.map(p => V2(Math.max(p[0], 0.0001), p[1]));
  if (smooth) v = new THREE.SplineCurve(v).getSpacedPoints(smooth).map(p => V2(Math.max(p.x, 0.0001), p.y));
  return new THREE.LatheGeometry(v, seg, Math.PI, TAU);
}
const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 16);
function shapeOf(pts) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return s; }
function starShape(r, n = 5, inner = 0.5) { const p = []; for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * inner : r; p.push([Math.cos(a) * q, Math.sin(a) * q]); } return shapeOf(p); }
function heartShape(s) {
  const P = (x, y) => [x * s, -(y - 0.48) * s], sp = new THREE.Shape(); sp.moveTo(...P(0, 0.3));
  sp.bezierCurveTo(...P(0, 0), ...P(-0.5, 0), ...P(-0.5, 0.32)); sp.bezierCurveTo(...P(-0.5, 0.62), ...P(-0.1, 0.76), ...P(0, 0.95));
  sp.bezierCurveTo(...P(0.1, 0.76), ...P(0.5, 0.62), ...P(0.5, 0.32)); sp.bezierCurveTo(...P(0.5, 0), ...P(0, 0), ...P(0, 0.3)); return sp;
}
const boltShape = s => shapeOf([[0.15, -1], [-0.55, 0.15], [-0.02, 0.12], [-0.2, 1], [0.6, -0.2], [0.05, -0.17]].map(([x, y]) => [x * s, -y * s]));
function ext(shape, depth, bev = 1.5, center = true) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 3, curveSegments: 14 });
  if (center) g.center(); else g.translate(0, 0, -depth / 2); return g;
}
// shape drawn in (Y,Z) → fin standing on the ship's back, thickness along X
function finGeo(pts, thick) { const g = ext(shapeOf(pts), thick, 1, false); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))); return g; }
const starG = sh(ext(starShape(1), 0.38, 0.12)), heartG = sh(ext(heartShape(1), 0.3, 0.1)), boltG = sh(ext(boltShape(1), 0.3, 0.1));

const glowTex = sh(canvasTex(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.22, 'rgba(255,255,255,.5)'); g.addColorStop(0.55, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }));
function sprite(c, size, op = 1) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col3(c), blending: ADD, transparent: true, depthWrite: false, opacity: op })); s.scale.set(size, size, 1); return s; }
function dispose(o) { o.traverse(m => { if (m.geometry && !SHARED.has(m.geometry)) m.geometry.dispose(); if (m.material) for (const mt of [].concat(m.material)) { if (SHARED.has(mt)) continue; for (const k of ['map', 'emissiveMap']) if (mt[k] && !SHARED.has(mt[k])) mt[k].dispose(); mt.dispose(); } }); }

/* ---------- eyes ---------- */
const pupilG = sh(new THREE.SphereGeometry(1, 24, 16));
function makeEye(parent, x, y, z, r, iris) {
  const eye = M(sphG, WHITE, parent, x, y, z); eye.scale.setScalar(r);
  const pupil = M(pupilG, iris ? plastic(iris, { roughness: 0.15 }) : INK, eye); pupil.scale.set(0.52, 0.52, 0.34);
  if (iris) { const pp = M(pupilG, INK, pupil, 0, 0, 0.55); pp.scale.set(0.5, 0.5, 0.6); }
  const shine = M(sphG, SHINE, eye, -0.28, 0.32, 0.93); shine.scale.set(0.17, 0.14, 0.08);
  return { eye, pupil, r };
}
function lookEyes(list, lx, ly, closed) {
  const a = Math.atan2(ly, lx), d = Math.min(0.36, Math.hypot(lx, ly)), dx = Math.cos(a) * d, dy = -Math.sin(a) * d;
  for (const e of list) { e.eye.scale.set(e.r, closed ? e.r * 0.16 : e.r, e.r); e.pupil.visible = !closed; e.pupil.position.set(dx, dy, Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy)) * 0.8); }
}
const smileG = sh(new THREE.TorusGeometry(1, 0.24, 8, 24, Math.PI));
function smile(parent, x, y, z, r) { const m = M(smileG, INK, parent, x, y, z); m.rotation.z = Math.PI; m.scale.setScalar(r); return m; }
const halfDiscG = sh(new THREE.CircleGeometry(1, 32, Math.PI, Math.PI));

/* ---------- SHIPS ---------- */
const flameTexC = {};
function flameTex(a, b) { const k = a + b; return flameTexC[k] || (flameTexC[k] = sh(canvasTex(32, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.3, b); g.addColorStop(0.7, a); g.addColorStop(1, '#ffffff'); c.fillStyle = g; c.fillRect(0, 0, w, h); }))); }
const coneG = sh((() => { const g = new THREE.ConeGeometry(1, 1, 20, 1, true); g.rotateX(Math.PI); g.translate(0, -0.5, 0); return g; })());
function makeFlame(parent, x, y, w, h, fc) {
  const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g);
  const fm = (t) => new THREE.MeshBasicMaterial({ map: t, transparent: true, blending: ADD, depthWrite: false, side: THREE.DoubleSide });
  const outer = M(coneG, fm(flameTex(fc[0], fc[1])), g); outer.scale.set(w * 0.95, h * 1.6, w * 0.95);
  const inner = M(coneG, fm(flameTex('#ffffff', fc[0])), g); inner.scale.set(w * 0.45, h * 0.9, w * 0.45);
  const glow = sprite(fc[1], w * 5, 0.85); g.add(glow); glow.position.y = -h * 0.2;
  return { g, outer, inner, x, h };
}
function nozzle(parent, x, y, r) { const m = M(lathe([[0.01, 2], [r * 0.8, 2], [r * 1.05, -2.5], [r * 1.18, -6], [r * 0.82, -6.3], [0.01, -3.5]], 24), GREY, parent, x, y, 0); return m; }
function paintTex(col, paint, acc) {
  return canvasTex(512, 256, (c, w, h) => {
    c.fillStyle = col; c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(255,255,255,.10)'; c.fillRect(0, 0, w, h * 0.22);
    c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = 3; for (const y of [h * 0.34, h * 0.64]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    if (paint === 1) { c.fillStyle = acc; c.fillRect(w * 0.5 - 40, 0, 20, h); c.fillRect(w * 0.5 + 20, 0, 20, h); c.fillRect(0, h * 0.02, w, 10); }
    else if (paint === 2) { c.fillStyle = 'rgba(255,255,255,.75)'; for (let y = 12; y < h; y += 28) for (let x = ((y / 28) & 1) * 14; x < w; x += 28) { c.beginPath(); c.arc(x, y, 6.5, 0, 7); c.fill(); } }
    else if (paint === 6) { for (const [fc, hh] of [['#ff6b1a', 0.62], ['#ff9f1c', 0.48], ['#ffd60a', 0.3]]) { c.fillStyle = fc; c.beginPath(); c.moveTo(0, h); for (let i = 0; i <= 24; i++) { const x = i / 24 * w; c.quadraticCurveTo(x - w / 48, h - h * hh * (i % 2 ? 1 : 0.4), x, h - h * hh * (i % 2 ? 0.4 : 1) * 0.6); } c.lineTo(w, h); c.fill(); } }
  });
}
function makeShip(s) {
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const col = PAL[s.color], dk = shade(col, -0.42), las = LASER[s.laser], fc = FLAMES[s.flame];
  const acc = s.color === 2 ? '#ff4d8d' : s.color === 9 ? '#3a86ff' : '#ffd60a';
  const body = plastic('#ffffff', { map: paintTex(col, s.paint, acc) }), dark = plastic(dk), accM = plastic(acc), glass = glassM();
  const lasOn = glowM(las, 1.6), lasOff = glowM('#ffffff', 1.3), blink = [], flames = [];
  const info = SHIP_INFO[s.shape]; for (const f of info.flames) flames.push(makeFlame(g, f[0], -f[1], f[2], f[3], fc));
  let emb = null, ufoGlow = null;
  const wing = (pts, depth, z = 0) => { const m = M(ext(shapeOf(pts), depth, 1.4, false), dark, g); m.position.z = z; return m; };
  if (s.shape === 0) {
    M(lathe([[0.01, -30], [12, -29], [17, -22], [19.5, -6], [19, 10], [16.2, 24], [12.4, 33]], 48, 40), body, g);
    M(lathe([[12.4, 33], [8, 42], [3.5, 48.5], [0.01, 50.5]], 48, 16), accM, g);
    const band = M(new THREE.TorusGeometry(12.4, 1.3, 10, 48), dark, g, 0, 33, 0); band.rotation.x = Math.PI / 2;
    for (const m of [-1, 1]) { const sp = new THREE.Shape(); sp.moveTo(14 * m, -2); sp.quadraticCurveTo(31 * m, -14, 29 * m, -30); sp.lineTo(15 * m, -26); sp.closePath(); M(ext(sp, 5, 1.6, false), dark, g); }
    nozzle(g, 0, -31, 9); ell(glass, g, 0, 13, 11, 9.5, 12.5, 9.5); ell(SHINE, g, -3.5, 18, 20, 2.2, 3, 1);
    emb = [0, -8, 20, 0, 0, 1, 10];
  } else if (s.shape === 1) {
    const u = new THREE.Group(); u.rotation.x = 1.0; u.position.y = 4; g.add(u);
    M(lathe([[0.01, -7.5], [22, -8.5], [40, -4.5], [46.5, 0], [40, 4.5], [22, 7.5], [0.01, 8]], 64, 40), body, u);
    ell(dark, u, 0, -7, 0, 24, 4, 24);
    M(new THREE.SphereGeometry(19, 40, 20, 0, TAU, 0, Math.PI / 2), glass, u, 0, 6, 0);
    ell(SHINE, u, -7, 19, 8, 3, 2, 2);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = M(sphG, lasOn, u, Math.cos(a) * 43.5, 0.6, Math.sin(a) * 43.5); b.scale.setScalar(3.3); blink.push(b); }
    ufoGlow = sprite(fc[1], 110, 0.7); ufoGlow.position.set(0, -12, 0); u.add(ufoGlow);
    const em = new THREE.Group(); u.add(em); emb = [0, 0, 0, 0, 0, 1, 7, em]; em.position.set(0, 1, 45);
  } else if (s.shape === 2) {
    M(lathe([[0.01, -30], [7, -29], [10.5, -18], [10.5, 0], [8.5, 20], [5, 36], [1.5, 48], [0.01, 52]], 40, 40), body, g);
    wing([[0, 14], [26, -16], [27, -26], [8, -24], [0, -22], [-8, -24], [-27, -26], [-26, -16]], 4, -1);
    M(finGeo([[-10, 8], [-28, 8], [-33, 24], [-25, 24]], 2.6), dark, g);
    for (const m of [-1, 1]) nozzle(g, 8 * m, -30, 5.5);
    ell(glass, g, 0, 16, 6.5, 6.5, 13, 6.2); ell(SHINE, g, -2, 21, 12.5, 1.5, 3, 0.8);
    emb = [0, -10, 4, 0, 0, 1, 8];
  } else if (s.shape === 3) {
    const b = M(lathe([[0.01, -31], [15, -30.5], [22, -26], [24, -12], [23.5, 8], [21, 24], [15, 35], [7, 40.5], [0.01, 42]], 48, 44), body, g); b.scale.z = 0.8;
    for (const m of [-1, 1]) { const sp = new THREE.Shape(); sp.moveTo(22 * m, 2); sp.quadraticCurveTo(35 * m, -10, 31 * m, -23); sp.lineTo(23 * m, -25); sp.closePath(); M(ext(sp, 6, 1.6, false), dark, g); nozzle(g, 10 * m, -32, 6.5); }
    ell(glass, g, 0, 24, 13, 14, 9, 7); ell(SHINE, g, -6, 27, 19, 3, 1.6, 1);
    M(new RoundedBoxGeometry(32, 4, 4, 2, 1.5), plastic('#ffffff', { transparent: true, opacity: 0.55 }), g, 0, 6, 18.4);
    emb = [0, -8, 19.6, 0, 0, 1, 10];
  } else if (s.shape === 4) {
    const pts = []; for (let i = 0; i <= 32; i++) { const a = -Math.PI / 2 + i / 32 * Math.PI; pts.push([Math.cos(a) * 31, Math.sin(a) * 31]); }
    M(lathe(pts, 48), body, g);
    ell(glass, g, 0, 5, 15, 19, 19, 16); ell(SHINE, g, -7, 13, 29, 3.5, 2.5, 1);
    M(new THREE.CylinderGeometry(1.2, 1.2, 14, 8), INK, g, 0, 36, 0);
    const tip = M(sphG, lasOn, g, 0, 44, 0); tip.scale.setScalar(4.6); blink.push(tip);
    for (const m of [-1, 1]) { const t = M(capsule(5, 6), GREY, g, 20 * m, -24, 0); t.rotation.z = 0.5 * m; }
    nozzle(g, 0, -29, 8);
    emb = [0, -18, 25.4, 0, -18 / 31, 25.4 / 31, 10];
  } else {
    for (const m of [-1, 1]) {
      M(lathe([[0.01, -28], [6, -27], [9, -20], [9, 26], [7, 33], [3, 36], [0.01, 36.5]], 32, 30), body, g).position.x = 19 * m;
      ell(glass, g, 19 * m, 20, 6.5, 5.5, 9, 4.5);
      const l = M(sphG, lasOn, g, 19 * m, 37.5, 0); l.scale.setScalar(3.2); blink.push(l);
      nozzle(g, 19 * m, -29, 5.5);
    }
    M(new RoundedBoxGeometry(26, 20, 12, 3, 4), dark, g, 0, -2, 0);
    ell(glass, g, 0, 1, 6, 8, 6, 4);
    emb = [0, -9.5, 6.8, 0, 0, 1, 6];
  }
  if (s.paint >= 3 && s.paint <= 5 && emb) {
    const [x, y, z, nx, ny, nz, st, parent] = emb;
    const geo = s.paint === 3 ? starG : s.paint === 4 ? heartG : boltG, mc = s.paint === 3 ? acc : s.paint === 4 ? '#ff4d8d' : '#ffe600';
    const m = M(geo, plastic(mc, { emissive: col3(mc), emissiveIntensity: 0.15 }), parent || g, x, y, z);
    m.scale.setScalar(s.paint === 4 ? st * 1.9 : st); if (!parent) m.lookAt(x + nx, y + ny, z + nz);
  }
  root.userData.tick = (time, noFlame) => {
    for (const f of flames) { f.g.visible = !noFlame; const k = 1 + 0.22 * Math.sin(time * 38 + f.x) + 0.1 * Math.sin(time * 21); f.outer.scale.y = f.h * 1.6 * k; f.inner.scale.y = f.h * 0.9 * k; }
    if (ufoGlow) { ufoGlow.visible = !noFlame; ufoGlow.material.opacity = 0.55 + 0.25 * Math.sin(time * 6); }
    const ph = Math.floor(time * 6); blink.forEach((b, i) => b.material = (i + ph) % 2 ? lasOn : lasOff);
  };
  return root;
}

/* ---------- PILOTS ---------- */
function faceTex(p, base, extra) {
  return canvasTex(512, 256, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); c.translate(256, 128); c.scale(4.07, 4.07); c.lineJoin = 'round'; c.lineCap = 'round'; if (extra) extra(c); drawFace(c, p, p.type >= 4 ? -2 : 0, OUT); });
}
function makePilot(p) {
  const root = new THREE.Group(), pivot = new THREE.Group(), g = new THREE.Group(); root.add(pivot); pivot.position.y = -52; pivot.add(g);
  const col = PAL[p.color], suit = plastic(col, { roughness: 0.5, clearcoat: 0.5 }), white = plastic('#eef1fa', { roughness: 0.4 });
  for (const m of [-1, 1]) { M(capsule(5.2, 6), suit, g, 8.5 * m, -41, 0); ell(white, g, 9 * m, -49, 2, 8, 4.8, 9.5); }
  M(new RoundedBoxGeometry(42, 36, 30, 4, 12), suit, g, 0, -24, 0);
  M(new RoundedBoxGeometry(24, 14, 4, 2, 1.8), white, g, 0, -19, 14.6);
  for (const [c, x, r] of [['#ff4d6d', -5, 2.6], ['#2ec4b6', 2, 2.6], ['#ffd60a', 8, 1.9]]) ell(plastic(c, { emissive: col3(c), emissiveIntensity: 0.5 }), g, x, -19, 16.8, r, r, r * 0.7);
  M(new RoundedBoxGeometry(43, 4.5, 31, 2, 1.8), INK, g, 0, -33, 0);
  const arm = (m) => { const a = new THREE.Group(); a.position.set(19 * m, -14, 0); g.add(a); M(capsule(5, 14), suit, a, 0, -10, 0); ell(white, a, 0, -22, 0, 5.8); a.rotation.z = 0.35 * m; return a; };
  const armL = arm(-1), armR = arm(1);
  const hd = new THREE.Group(); hd.position.y = 16; g.add(hd);
  const tp = p.type, topY = 16 + [27, 27, 20, 21, 20, 20][tp];
  let ears = null;
  if (tp <= 1) {
    const skin = SKIN[tp], hair = tp ? '#22140c' : '#8a5223';
    M(headG, matte('#ffffff', { map: faceTex(p, skin, c => { c.fillStyle = hair; c.fillRect(-64, -32, 128, 14); c.fillRect(-64, -32, 22, 42); c.fillRect(42, -32, 22, 42); c.beginPath(); c.moveTo(-17, -4); c.quadraticCurveTo(-10, -24, 4, -16); c.quadraticCurveTo(12, -24, 18, -4); c.quadraticCurveTo(4, -13, -17, -4); c.fill(); blush(c, 0); }), roughness: 0.6 }), hd).scale.setScalar(20);
    for (const m of [-1, 1]) { const b = M(new THREE.CylinderGeometry(5, 5, 5, 20), suit, hd, 26 * m, 0, 0); b.rotation.z = Math.PI / 2; }
    const hel = ell(new THREE.MeshPhysicalMaterial({ color: '#dff6ff', roughness: 0.03, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false, envMapIntensity: 2.2 }), hd, 0, 0, 0, 27); hel.renderOrder = 2;
    ell(SHINE, hd, -10, 13, 20, 4, 2.4, 1.5).rotation.z = 0.6;
    const neck = M(new THREE.TorusGeometry(17, 3.2, 12, 40), suit, hd, 0, -20, 0); neck.rotation.x = Math.PI / 2;
  } else if (tp === 2) {
    M(new RoundedBoxGeometry(46, 40, 34, 4, 9), metal('#d3dcec', { roughness: 0.35, metalness: 0.55 }), hd);
    M(new RoundedBoxGeometry(35, 25, 4, 2, 3), plastic('#2a3350', { roughness: 0.15 }), hd, 0, -1, 16.4);
    const ft = canvasTex(256, 180, (c) => { c.translate(128, 96); c.scale(7, 7); c.lineJoin = 'round'; c.lineCap = 'round'; drawFace(c, p, 0, '#7ff6ff'); });
    M(new THREE.PlaneGeometry(35, 24.6), new THREE.MeshBasicMaterial({ map: ft, transparent: true, color: new Color(1.6, 1.6, 1.6) }), hd, 0, -1, 18.5);
    for (const m of [-1, 1]) M(new RoundedBoxGeometry(6, 14, 12, 2, 2), GREY, hd, 26 * m, 0, 0);
  } else if (tp === 3) {
    const gm = plastic('#7ae582', { roughness: 0.45 });
    M(headG, plastic('#ffffff', { map: faceTex(p, '#7ae582', c => { c.fillStyle = 'rgba(40,140,60,.35)'; c.beginPath(); c.arc(-14, -8, 3, 0, 7); c.arc(12, -12, 2.4, 0, 7); c.arc(-30, 4, 4, 0, 7); c.fill(); }), roughness: 0.45 }), hd).scale.set(23, 21, 21);
    for (const m of [-1, 1]) { const h = M(new THREE.ConeGeometry(5, 24, 20), gm, hd, 19 * m, 21, 0); h.rotation.z = -0.8 * m; }
  } else if (tp === 4) {
    const fur = '#ffa94d', fm = plastic(fur, { roughness: 0.6, clearcoat: 0.2 });
    M(headG, plastic('#ffffff', { map: faceTex(p, fur, c => { c.strokeStyle = '#e8590c'; c.lineWidth = 3; c.beginPath(); c.moveTo(-5, -19); c.lineTo(-4, -12); c.moveTo(5, -19); c.lineTo(4, -12); c.moveTo(-36, -6); c.lineTo(-28, -4); c.moveTo(36, -6); c.lineTo(28, -4); c.stroke(); c.fillStyle = '#fff4e6'; c.beginPath(); c.ellipse(0, 9, 11, 8, 0, 0, 7); c.fill(); blush(c, 0); }), roughness: 0.6, clearcoat: 0.2 }), hd).scale.set(23, 20, 20);
    for (const m of [-1, 1]) { const e = M(new THREE.ConeGeometry(7.5, 17, 20), fm, hd, 15 * m, 19, -1); e.rotation.z = -0.42 * m; const i = M(new THREE.ConeGeometry(4.2, 11, 16), plastic('#ffb3c6'), e, 0, -1.5, 3.6); i.rotation.x = 0.1;
      for (const k of [0, 1]) { const w = M(new THREE.CylinderGeometry(0.45, 0.45, 15, 6), INK, hd, 17 * m, -8 - k * 3.5, 16); w.rotation.z = Math.PI / 2 + (k ? -0.12 : 0.12) * m; } }
    ell(plastic('#ff8fab'), hd, 0, -4.5, 20.3, 3.4, 2.4, 2);
  } else {
    const fur = '#d9a066';
    M(headG, plastic('#ffffff', { map: faceTex(p, fur, c => { c.fillStyle = '#8b5a2b'; c.beginPath(); c.ellipse(10, -6, 7, 6, 0, 0, 7); c.fill(); c.fillStyle = '#f5deb3'; c.beginPath(); c.ellipse(0, 9, 11, 8, 0, 0, 7); c.fill(); blush(c, 0); }), roughness: 0.6, clearcoat: 0.2 }), hd).scale.set(22, 21, 20);
    ears = []; for (const m of [-1, 1]) { const e = new THREE.Group(); e.position.set(20 * m, 4, -2); hd.add(e); ell(plastic('#8b5a2b', { roughness: 0.6 }), e, 0, -9, 0, 7, 15, 4.5); e.rotation.z = -0.35 * m; e.userData.m = m; ears.push(e); }
    ell(INK, hd, 0, -4.5, 20.6, 3.4, 2.6, 2);
  }
  let spin = null, sway = null;
  const hat = p.hat;
  if (hat === 1) { sway = new THREE.Group(); sway.position.y = topY - 1; g.add(sway); M(new THREE.CylinderGeometry(1.3, 1.3, 16, 8), INK, sway, 0, 8, 0); ell(plastic('#ff4d8d', { emissive: col3('#ff4d8d'), emissiveIntensity: 0.25 }), sway, 0, 18, 0, 5.8); }
  else if (hat === 2) { const cr = new THREE.Group(); cr.position.y = topY - 4; g.add(cr); M(new THREE.CylinderGeometry(14.5, 13.5, 9, 32, 1, true), GOLD, cr).material.side = THREE.DoubleSide;
    for (let i = 0; i < 7; i++) { const a = i / 7 * TAU; M(new THREE.ConeGeometry(3.4, 9, 12), GOLD, cr, Math.sin(a) * 14, 8.5, Math.cos(a) * 14); }
    ell(plastic('#ff4d6d', { emissive: col3('#ff2e63'), emissiveIntensity: 0.4 }), cr, 0, 0, 14.6, 2.8, 2.8, 1.6); for (const m of [-1, 1]) ell(plastic('#4cc9f0', { emissive: col3('#4cc9f0'), emissiveIntensity: 0.4 }), cr, 10 * m, 0, 10.4, 2, 2, 1.2); }
  else if (hat === 3) { const cap = new THREE.Group(); cap.position.y = topY - 6; g.add(cap); M(new THREE.SphereGeometry(15, 32, 16, 0, TAU, 0, Math.PI / 2), plastic('#ff4d6d'), cap); M(new THREE.CylinderGeometry(1.3, 1.3, 8, 8), INK, cap, 0, 18, 0);
    spin = new THREE.Group(); spin.position.y = 22; cap.add(spin); ell(plastic('#ffd60a'), spin, 0, 0, 0, 17, 1.3, 3.5); ell(INK, spin, 0, 0, 0, 2.2); }
  else if (hat === 4) { const w = new THREE.Group(); w.position.y = topY - 3; w.rotation.z = -0.1; g.add(w); const pm = plastic('#5a189a', { roughness: 0.55 }); M(new THREE.CylinderGeometry(22, 22, 2.5, 40), pm, w); M(new THREE.ConeGeometry(15.5, 38, 40), pm, w, 0, 20, 0);
    const sm = plastic('#ffd60a', { emissive: col3('#ffb703'), emissiveIntensity: 0.4 }); M(starG, sm, w, -2, 12, 12.2).scale.setScalar(4); M(starG, sm, w, 4, 24, 6.4).scale.setScalar(3); }
  else if (hat === 5) { const b = new THREE.Group(); b.position.set(13, topY - 5, 9); b.rotation.z = -0.3; g.add(b); const pm = plastic('#ff70c6'); for (const m of [-1, 1]) { const c = M(new THREE.ConeGeometry(8, 12, 20), pm, b, 6 * m, 0, 0); c.rotation.z = Math.PI / 2 * m; } ell(pm, b, 0, 0, 0, 4.2); }
  else if (hat === 6) { const band = M(new THREE.TorusGeometry(29, 2.5, 12, 40, Math.PI), plastic('#2a3350'), g, 0, 16, 0); for (const m of [-1, 1]) { const c = M(new THREE.CylinderGeometry(7, 7, 9, 28), plastic('#ff4d6d'), g, 30 * m, 16, 0); c.rotation.z = Math.PI / 2; } }
  root.userData.tick = (time, o) => {
    g.position.y = 52 + Math.sin(time * 3) * 1.5;
    armR.rotation.z = o.wave ? 2.4 - Math.sin(time * 9) * 0.45 : 0.35;
    armL.rotation.z = -0.35;
    if (spin) spin.rotation.y = time * 20;
    if (sway) sway.rotation.z = -Math.sin(time * 4) * 0.18;
    if (ears) for (const e of ears) e.rotation.z = -(0.35 + Math.sin(time * 4) * 0.08) * e.userData.m;
    const j = o.squish || 0; pivot.scale.set(1 + j, 1 - j, 1 + j);
  };
  return root;
}

/* ---------- PLANETS ---------- */
const ringTex = sh(canvasTex(256, 256, (c) => { const R = rng(7); for (let r = 92; r < 128; r += 1.5) { c.strokeStyle = `rgba(255,240,200,${0.25 + R() * 0.6})`; c.lineWidth = 2; c.beginPath(); c.arc(128, 128, r, 0, 7); c.stroke(); } }));
const pRingG = sh(new THREE.RingGeometry(1.3, 1.75, 96));
function planetTex(p) {
  const R = rng(hash(p.c1 + p.c2 + (p.lava ? 'l' : '') + (p.craters ? 'c' : '')));
  const map = canvasTex(1024, 512, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, p.c1); g.addColorStop(1, p.c2); c.fillStyle = g; c.fillRect(0, 0, w, h);
    if (p.lava) { c.fillStyle = 'rgba(45,8,4,.72)'; c.fillRect(0, 0, w, h); for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(0,0,0,${R() * 0.25})`; c.beginPath(); c.ellipse(R() * w, R() * h, 10 + R() * 40, 6 + R() * 20, 0, 0, 7); c.fill(); } }
    else if (p.craters) { for (let i = 0; i < 80; i++) { const x = R() * w, y = h * 0.1 + R() * h * 0.8, r = 5 + R() ** 2 * 46; c.fillStyle = 'rgba(0,0,0,.15)'; c.beginPath(); c.ellipse(x, y, r * 1.15, r, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.ellipse(x - r * 0.2, y - r * 0.22, r * 0.9, r * 0.75, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.13)'; c.beginPath(); c.ellipse(x + r * 0.08, y + r * 0.08, r * 0.72, r * 0.58, 0, 0, 7); c.fill(); } }
    else { for (let i = 0; i < 30; i++) { const y = R() * h, bh = 8 + R() * 46, tint = R() < 0.5 ? '255,255,255' : '0,0,0', a = 0.05 + R() * 0.17, gg = c.createLinearGradient(0, y - bh, 0, y + bh); gg.addColorStop(0, `rgba(${tint},0)`); gg.addColorStop(0.5, `rgba(${tint},${a})`); gg.addColorStop(1, `rgba(${tint},0)`); c.fillStyle = gg; c.fillRect(0, y - bh, w, bh * 2); }
      c.fillStyle = 'rgba(255,255,255,.22)'; c.beginPath(); c.ellipse(w * 0.62, h * 0.6, 44, 17, 0, 0, 7); c.fill(); }
  });
  let emi = null;
  if (p.lava) emi = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.lineCap = 'round'; c.lineJoin = 'round'; for (let i = 0; i < 40; i++) { let x = R() * w, y = R() * h; c.strokeStyle = R() < 0.5 ? '#ffb703' : '#ff5400'; c.lineWidth = 2 + R() * 6; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) { x += (R() - 0.5) * 90; y += (R() - 0.5) * 44; c.lineTo(x, y); } c.stroke(); } });
  return { map, emi };
}
function makePlanet(p, inStudio) {
  const g = new THREE.Group(), { map, emi } = planetTex(p);
  const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.85, metalness: 0, emissiveMap: emi, emissive: col3(emi ? '#ffffff' : '#000000'), emissiveIntensity: emi ? 1.8 : 0, envMapIntensity: 0.4 });
  const s = M(sphG64, mat, g); s.rotation.z = 0.3;
  const atmo = sprite(p.c1, 3.2, inStudio ? 0.5 : 0.38); g.add(atmo);
  if (p.ring) { const rg = new THREE.Group(); rg.rotation.z = -0.3; g.add(rg); const r = M(pRingG, new THREE.MeshStandardMaterial({ map: ringTex, color: '#ffe3a6', transparent: true, side: THREE.DoubleSide, roughness: 0.7, depthWrite: false }), rg); r.rotation.x = -1.2; }
  g.userData.spin = s; return g;
}

/* ---------- pools ---------- */
class BindPool {
  constructor(make) { this.make = make; this.free = []; this.map = new Map(); this.seen = new Set(); }
  get(o) { let it = this.map.get(o); if (!it) { it = this.free.pop() || this.make(); if (!it.g.parent) world.add(it.g); it.g.visible = true; it.fresh = true; this.map.set(o, it); } else it.fresh = false; this.seen.add(o); return it; }
  end() { for (const [o, it] of this.map) if (!this.seen.has(o)) { it.g.visible = false; this.map.delete(o); this.free.push(it); } this.seen.clear(); }
}
const pools = {}; const pool = (k, make) => pools[k] || (pools[k] = new BindPool(make));
function flashMats(list, on, k = 0.9) { for (const m of list) { if (!m.userData.e0) { m.userData.e0 = m.emissive.clone(); m.userData.i0 = m.emissiveIntensity; } if (on) { m.emissive.set('#ffffff'); m.emissiveIntensity = k; } else { m.emissive.copy(m.userData.e0); m.emissiveIntensity = m.userData.i0; } } }

/* ---------- ENEMIES ---------- */
function eBase(pivotY) { const g = new THREE.Group(), pv = new THREE.Group(), b = new THREE.Group(); g.add(pv); pv.add(b); b.position.y = -pivotY; return { g, pv, b, py: pivotY }; }
function ePlace(it, x, y, r, unit, j) { const s = r / unit; it.g.position.set(x, -y, 0); it.pv.position.y = it.py * s; it.pv.scale.set(s * (1 + j), s * (1 - j), s * (1 + j)); }
const blobGeo = sh((() => { const g = lathe([[0.01, -9], [12, -11], [19.5, -9], [21, 0], [19, 10], [13, 18], [6, 21.5], [0.01, 22.5]], 64, 40); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -6) p.setY(i, y + Math.sin(Math.atan2(p.getX(i), p.getZ(i)) * 7) * 2.6 * Math.min(1, (-6 - y) / 3)); } g.computeVertexNormals(); return g; })());
function rockGeo(seed, detail = 1) { const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); const k = 1 + 0.13 * Math.sin(x * 4.1 + seed) * Math.cos(y * 3.7 + seed * 2) + 0.09 * Math.sin(z * 5.3 + x * 2 + seed * 3); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; }
const rockGeos = [0, 1, 2].map(i => sh(rockGeo(i * 1.7 + 0.4)));
const fireTex = sh(canvasTex(16, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fff3a0'); g.addColorStop(0.35, '#ffd60a'); g.addColorStop(0.65, '#ff8c1a'); g.addColorStop(1, '#e63946'); c.fillStyle = g; c.fillRect(0, 0, w, h); }));
const fireGeo = sh(lathe([[0.01, -18], [12, -16.5], [19, -7], [19.5, 3], [14, 13], [7, 21], [0.01, 29]], 40, 36));
let rockN = 0;
const ENEMY = {
  blob() {
    const it = eBase(-12), mat = plastic('#9ef01a', { roughness: 0.2, sheen: 1, sheenColor: col3('#ffffff'), sheenRoughness: 0.35, emissiveIntensity: 0.14 });
    M(blobGeo, mat, it.b); const eyes = [makeEye(it.b, -7, 3, 16.5, 5.5), makeEye(it.b, 7, 3, 16.5, 5.5)];
    const mouth = smile(it.b, 0, -4, 19.6, 3.8); const o = ell(INK, it.b, 0, -5, 19.8, 3, 3.5, 1.2);
    ell(SHINE, it.b, -9, 13, 14.5, 4, 2.2, 1.6).rotation.z = 0.5;
    it.update = (e, time, lx, ly) => { const hit = e.flash > 0; ePlace(it, e.x, e.y, e.r, 20, (e.jx || 0) + Math.sin(time * 6 + e.seed) * 0.07);
      mat.color.set(e.col); if (hit) { mat.emissive.set('#ffffff'); mat.emissiveIntensity = 0.7; } else { mat.emissive.set(e.col); mat.emissiveIntensity = 0.14; }
      lookEyes(eyes, lx, ly, hit); mouth.visible = !hit; o.visible = hit; it.g.rotation.y = Math.sin(time * 2 + e.seed) * 0.3; };
    return it;
  },
  ufo() {
    const it = eBase(0), u = new THREE.Group(); u.rotation.x = 0.55; it.b.add(u); const mat = plastic('#ff70c6'), on = glowM('#fff36b', 1.8), off = glowM('#ffffff', 1.2);
    M(lathe([[0.01, -4], [12, -5], [20, -2.5], [22.5, 0], [20, 2.5], [12, 4], [0.01, 4.5]], 48, 30), mat, u);
    ell(plastic('#9ef01a'), u, 0, 5, 0, 7); const eyes = [makeEye(u, 0, 7, 5.2, 3.4)];
    M(new THREE.SphereGeometry(10.5, 32, 16, 0, TAU, 0, Math.PI / 2), glassM(), u, 0, 3, 0);
    const lights = []; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, l = M(sphG, on, u, Math.cos(a) * 21, 0.5, Math.sin(a) * 21); l.scale.setScalar(2); lights.push(l); }
    const beam = sprite('#7cf5ff', 34, 0.45); beam.position.set(0, -6, 0); u.add(beam);
    it.update = (e, time, lx, ly) => { const hit = e.flash > 0; ePlace(it, e.x, e.y, e.r, 20, (e.jx || 0) + Math.sin(time * 6 + e.seed) * 0.05);
      mat.color.set(e.col); flashMats([mat], hit); lookEyes(eyes, lx, ly, hit); const ph = Math.floor(time * 8); lights.forEach((l, i) => l.material = (i + ph) & 1 ? on : off); u.rotation.y = time * 1.5; };
    return it;
  },
  rock() {
    const it = eBase(0), sp = new THREE.Group(); it.b.add(sp); const mat = matte('#a5754f', { flatShading: true, roughness: 0.95 });
    const r = M(rockGeos[rockN++ % 3], mat, sp); r.scale.setScalar(19);
    const face = new THREE.Group(); it.b.add(face); const eyes = [makeEye(face, -6, 1, 16.5, 4.5), makeEye(face, 6, 1, 16.5, 4.5)];
    const m = M(capsule(0.9, 7), INK, face, 0, -8, 18.8); m.rotation.z = Math.PI / 2;
    it.update = (e, time, lx, ly) => { const hit = e.flash > 0; ePlace(it, e.x, e.y, e.r, 20, (e.jx || 0)); flashMats([mat], hit, 0.6);
      sp.rotation.set(time * 0.7 + e.seed, time * 0.5, time * e.spin * 0.4); lookEyes(eyes, lx, ly, hit); };
    return it;
  },
  ice() {
    const it = eBase(0), cr = new THREE.Group(); it.b.add(cr);
    const mat = plastic('#bdf3ff', { roughness: 0.08, flatShading: true, emissive: col3('#2b8fbf'), emissiveIntensity: 0.35, transparent: true, opacity: 0.92 });
    const c = M(new THREE.CylinderGeometry(20, 20, 13, 6, 1), mat, cr); c.rotation.x = Math.PI / 2;
    M(new THREE.CylinderGeometry(12, 20, 5, 6, 1), mat, cr, 0, 0, 0).rotation.x = Math.PI / 2;
    const cap = M(new THREE.CylinderGeometry(13, 20, 4, 6, 1), mat, cr, 0, 0, 8); cap.rotation.x = Math.PI / 2;
    const glow = sprite('#7cf5ff', 60, 0.35); cr.add(glow);
    const eyes = [makeEye(cr, -6, 2, 10.5, 5), makeEye(cr, 6, 2, 10.5, 5)]; smile(cr, 0, -5.5, 10.4, 3);
    for (const m of [-1, 1]) ell(plastic('#ff8fab', { transparent: true, opacity: 0.7 }), cr, 11 * m, -5, 10.2, 2.6, 2.2, 0.6);
    it.update = (e, time, lx, ly) => { const hit = e.flash > 0; ePlace(it, e.x, e.y, e.r, 20, (e.jx || 0) + Math.sin(time * 6 + e.seed) * 0.05); flashMats([mat], hit);
      cr.rotation.z = Math.sin(time * 2 + e.seed) * 0.2; cr.rotation.y = Math.sin(time * 1.3 + e.seed) * 0.35; lookEyes(eyes, lx, ly, hit); };
    return it;
  },
  fire() {
    const it = eBase(-12), mat = new THREE.MeshStandardMaterial({ map: fireTex, emissiveMap: fireTex, emissive: col3('#ffffff'), emissiveIntensity: 0.85, roughness: 0.5 });
    const body = M(fireGeo, mat, it.b); ell(glowM('#fff3b0', 1.4), it.b, 0, -8, 13.5, 9, 7, 4);
    const glow = sprite('#ff6a00', 95, 0.65); it.b.add(glow);
    const eyes = [makeEye(it.b, -6, 1, 15.5, 5), makeEye(it.b, 6, 1, 15.5, 5)]; smile(it.b, 0, -7, 17.4, 3.2);
    it.update = (e, time, lx, ly) => { const hit = e.flash > 0; ePlace(it, e.x, e.y, e.r, 20, (e.jx || 0) + Math.sin(time * 6 + e.seed) * 0.07);
      body.scale.set(1, 1 + Math.sin(time * 14 + e.seed) * 0.07, 1); mat.emissiveIntensity = hit ? 2 : 0.85 + Math.sin(time * 9 + e.seed) * 0.15; glow.material.opacity = 0.55 + Math.sin(time * 11) * 0.12; lookEyes(eyes, lx, ly, hit); };
    return it;
  },
};

/* ---------- BOSSES ---------- */
function bBase() { const g = new THREE.Group(), pv = new THREE.Group(), b = new THREE.Group(); g.add(pv); pv.add(b); b.position.y = 40; return { g, pv, b }; }
function bPlace(it, bs, time) { const s = bs.r / 60, j = (bs.jx || 0) + Math.sin(time * 3) * 0.03; it.g.position.set(bs.x, -bs.y, 0); it.pv.position.y = -40 * s; it.pv.scale.set(s * (1 + j), s * (1 - j), s * (1 + j)); it.g.rotation.y = Math.sin(time * 0.7) * 0.18; }
function brows(parent, x, y, z, ang, w = 26, t = 5) { return [-1, 1].map(m => { const b = M(new RoundedBoxGeometry(w, t, t, 2, t / 2.2), INK, parent, x * m, y, z); b.rotation.z = ang * m; return b; }); }
function halfMouth(parent, x, y, z, sx, sy, colr = '#3a0a1a') { const m = M(halfDiscG, plastic(colr, { side: THREE.DoubleSide }), parent, x, y, z); m.scale.set(sx, sy, 1); return m; }
const BOSS = {
  jelly() {
    const it = bBase(), b = it.b;
    const body = plastic('#5ccf3a', { roughness: 0.18, sheen: 1, sheenColor: col3('#ffffff'), sheenRoughness: 0.3, emissive: col3('#2a7a10'), emissiveIntensity: 0.22 });
    const geo = lathe([[0.01, -24], [48, -30], [61, -14], [63, 6], [55, 28], [36, 42], [0.01, 47]], 72, 50); const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < -18) p.setY(i, y + Math.sin(Math.atan2(p.getX(i), p.getZ(i)) * 8) * 6 * Math.min(1, (-18 - y) / 6)); } geo.computeVertexNormals();
    M(geo, body, b);
    const cr = M(ext(shapeOf([[-26, 38], [-26, 64], [-13, 50], [0, 70], [13, 50], [26, 64], [26, 38]]), 9, 2.2), GOLD, b, 0, 52, 12); cr.rotation.x = -0.28;
    ell(plastic('#ff2e63', { emissive: col3('#ff2e63'), emissiveIntensity: 0.5 }), b, 0, 48, 20, 4.5, 4.5, 3);
    const eyes = [makeEye(b, -22, 10, 52, 13), makeEye(b, 22, 10, 52, 13)];
    const br = brows(b, 24, 30, 54, -0.24);
    const mouth = halfMouth(b, 0, -8, 61, 16, 16); const tongue = ell(plastic('#ff5d8f'), b, 0, -17, 61.2, 6, 3.5, 1.5);
    ell(SHINE, b, -30, 30, 45, 11, 6, 3).lookAt(-60, 60, 90); ell(SHINE, b, -42, 14, 43, 4, 3, 2);
    for (const [x, y, r] of [[18, 8, 4], [32, -14, 3], [-10, 22, 2.5]]) ell(new THREE.MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.45, roughness: 0.1 }), b, x, y, Math.sqrt(Math.max(0, 3600 - x * x - y * y)) + 1, r);
    it.update = (bs, time, lx, ly) => { bPlace(it, bs, time); const angry = bs.hp < bs.max * 0.5, hit = bs.flash > 0;
      body.color.set(angry ? '#ff4d6d' : '#5ccf3a'); if (!hit) { body.emissive.set(angry ? '#8a1030' : '#2a7a10'); body.emissiveIntensity = 0.22; } else { body.emissive.set('#ffffff'); body.emissiveIntensity = 0.8; }
      lookEyes(eyes, lx, ly, hit); br.forEach(x => x.visible = angry); mouth.scale.y = 16 * (1 + Math.sin(time * 5) * 0.15 + bs.mouth); tongue.position.y = -17 - bs.mouth * 6; };
    return it;
  },
  rock() {
    const it = bBase(), b = it.b, mat = matte('#8a5a3a', { flatShading: true, roughness: 0.95 });
    const r = M(rockGeo(3.3, 2), mat, b); r.scale.set(60, 51, 48);
    const orb = []; for (let i = 0; i < 3; i++) { const o = M(rockGeos[i], matte('#9c6644', { flatShading: true }), b); o.scale.setScalar(12); orb.push(o); }
    const em = new THREE.MeshStandardMaterial({ color: '#ffb703', emissive: col3('#ffb703'), emissiveIntensity: 1.6 }), core = glowM('#fff6b0', 2.2);
    const eyes = [-1, 1].map(m => { const e = ell(em, b, 20 * m, 12, 42, 11, 9, 6); const c = ell(core, b, 20 * m, 12, 47.5, 4, 4, 1.5); return { e, c, m }; });
    brows(b, 21, 28, 46, -0.3, 30, 7);
    M(new RoundedBoxGeometry(46, 11, 8, 2, 3), plastic('#2b1a10'), b, 0, -22, 44);
    for (let i = 0; i < 5; i++) { const t = M(new THREE.ConeGeometry(3.2, 6, 10), WHITE, b, -16 + i * 8, -19.5, 48.5); t.rotation.z = Math.PI; }
    it.update = (bs, time, lx, ly) => { bPlace(it, bs, time); const angry = bs.hp < bs.max * 0.5, hit = bs.flash > 0; flashMats([mat], hit, 0.5);
      em.color.set(angry ? '#ff2e63' : '#ffb703'); em.emissive.set(angry ? '#ff2e63' : '#ffb703');
      for (const e of eyes) { e.e.scale.y = hit ? 2 : 9; e.c.visible = !hit; e.c.position.set(20 * e.m + lx * 2, 12 - ly * 2, 47.5); }
      orb.forEach((o, i) => { const a = time * 1.4 + i * 2.1; o.position.set(Math.cos(a) * 84, -5 + Math.sin(a * 2) * 6, Math.sin(a) * 56); o.rotation.set(a, a * 1.3, 0); }); };
    return it;
  },
  crab() {
    const it = bBase(), b = it.b, body = plastic('#48cae4', { roughness: 0.25, emissiveIntensity: 0.1 }), limb = plastic('#0077b6', { roughness: 0.35 }), pale = plastic('#e0fbff');
    ell(body, b, 0, 0, 0, 54, 36, 32);
    for (let i = 0; i < 5; i++) { const d = Math.abs(i - 2); const c = M(new THREE.ConeGeometry(7, 17, 16), pale, b, -32 + i * 16, 30 - d * 3, 6); c.rotation.x = -0.35; }
    const legs = []; for (const m of [-1, 1]) for (let i = 0; i < 3; i++) { const lg = new THREE.Group(); lg.position.set(34 * m, -8 - i * 8, -4); b.add(lg); const l = M(capsule(3.6, 30), limb, lg, 0, -17, 0); lg.userData = { m, i }; legs.push(lg); }
    const claws = [];
    for (const m of [-1, 1]) {
      const arm = M(capsule(5.5, 36), limb, b, 56 * m, 20, 0); arm.rotation.z = -0.95 * m;
      const cl = new THREE.Group(); cl.position.set(74 * m, 44, 6); cl.scale.set(1, 1, 0.75); b.add(cl);
      const top = new THREE.Group(), bot = new THREE.Group(); top.position.x = bot.position.x = -16 * m; cl.add(top, bot);
      const hemi = new THREE.SphereGeometry(20, 28, 14, 0, TAU, 0, Math.PI / 2);
      M(hemi, body, top, 16 * m, 0, 0); const bj = M(hemi, body, bot, 16 * m, 0, 0); bj.rotation.z = Math.PI;
      claws.push({ top, bot, m });
      const st = M(new THREE.CylinderGeometry(2.6, 2.6, 26, 10), limb, b, 17 * m, 44, 2); st.rotation.z = -0.15 * m;
    }
    const eyes = [makeEye(b, -19, 60, 4, 11), makeEye(b, 19, 60, 4, 11)];
    const br = brows(b, 20, 6, 29, 0.35, 18, 5);
    const mouth = halfMouth(b, 0, -10, 30.5, 10, 9, '#03045e'); const oh = ell(INK, b, 0, -12, 30, 8, 8, 2);
    ell(SHINE, b, -26, 14, 26, 10, 5, 3).rotation.z = 0.3;
    it.update = (bs, time, lx, ly) => { bPlace(it, bs, time); const angry = bs.hp < bs.max * 0.5, hit = bs.flash > 0;
      body.color.set(angry ? '#1e8fd0' : '#48cae4'); flashMats([body], hit); lookEyes(eyes, lx, ly, hit); br.forEach(x => x.visible = angry); mouth.visible = !hit; oh.visible = hit;
      const open = 0.35 + 0.3 * Math.sin(time * 5); for (const c of claws) { c.top.rotation.z = open * c.m; c.bot.rotation.z = -open * c.m; }
      for (const l of legs) l.rotation.z = (0.9 + l.userData.i * 0.25 + Math.sin(time * 8 + l.userData.i) * 0.15) * l.userData.m; };
    return it;
  },
  dragon() {
    const it = bBase(), b = it.b, body = plastic('#d00000', { roughness: 0.3, emissiveIntensity: 0.1 }), wingM = plastic('#9d0208', { roughness: 0.45, side: THREE.DoubleSide }), horn = plastic('#ffd166');
    ell(body, b, 0, 5, 0, 44, 48, 36);
    const wings = [-1, 1].map(m => { const w = new THREE.Group(); w.position.set(38 * m, 12, -8); b.add(w);
      M(ext(shapeOf([[0, 0], [60, 40], [56, 10], [72, 0], [52, -10], [60, -30]].map(([x, y]) => [x * m, y])), 3, 1, false), wingM, w); return { w, m }; });
    for (const m of [-1, 1]) { const h = M(new THREE.ConeGeometry(7, 32, 16), horn, b, 27 * m, 58, -2); h.rotation.z = -0.5 * m; }
    for (let i = -1; i <= 1; i++) M(new THREE.ConeGeometry(5, 13, 12), plastic('#ffba08'), b, i * 12, 53, 10).rotation.x = -0.3;
    ell(plastic('#ffd6a5'), b, 0, -22, 22, 27, 19, 17);
    for (const m of [-1, 1]) ell(INK, b, 8 * m, -16, 37.5, 3, 4, 2);
    const mouthM = new THREE.MeshStandardMaterial({ color: '#5a0000', emissive: col3('#ff7a00'), emissiveIntensity: 0 }); const mouth = ell(mouthM, b, 0, -31, 35.5, 14, 4, 6);
    const eyes = [makeEye(b, -20, 18, 25, 12, '#ffd60a'), makeEye(b, 20, 18, 25, 12, '#ffd60a')];
    brows(b, 22, 35, 30, -0.3, 26, 5);
    it.update = (bs, time, lx, ly) => { bPlace(it, bs, time); const angry = bs.hp < bs.max * 0.5, hit = bs.flash > 0;
      body.color.set(angry ? '#8a0010' : '#d00000'); flashMats([body], hit); lookEyes(eyes, lx, ly, hit);
      const flap = Math.sin(time * 5) * 0.45; for (const w of wings) { w.w.rotation.y = -flap * w.m; w.w.rotation.z = flap * 0.35 * w.m; }
      const mo = bs.mouth > 0 ? 1 : 0.3; mouth.scale.y = 4 + 8 * mo; mouthM.emissiveIntensity = mo > 0.5 ? 2.5 : 0; };
    return it;
  },
  octo() {
    const it = bBase(), b = it.b, body = plastic('#7b2ff7', { roughness: 0.25, sheen: 0.6, sheenColor: col3('#ffffff'), emissiveIntensity: 0.12 }), dark = plastic('#4a1ea8', { roughness: 0.35 });
    ell(body, b, 0, 10, 0, 56, 44, 44);
    const ring = new THREE.Group(); ring.position.y = -16; ring.rotation.x = 0.45; b.add(ring);
    M(lathe([[0.01, -8], [60, -9], [74, -2], [74, 2], [60, 8], [0.01, 9]], 72, 30), metal('#c9cfe0', { roughness: 0.25, metalness: 0.8 }), ring);
    const on = glowM('#ff2e63', 2), off = glowM('#fff36b', 1.6), lights = [];
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, l = M(sphG, on, ring, Math.sin(a) * 73, 0, Math.cos(a) * 73); l.scale.setScalar(4); lights.push(l); }
    const tent = []; for (let i = 0; i < 6; i++) { const segs = []; for (let k = 0; k < 7; k++) { const s = ell(k % 2 ? body : dark, b, 0, 0, 0, 9 - k * 0.8); segs.push(s); } tent.push(segs); }
    for (const m of [-1, 1]) { const h = M(new THREE.ConeGeometry(8, 40, 16), plastic('#ffd60a'), b, 46 * m, 48, 0); h.rotation.z = -0.51 * m; }
    const eyes = [makeEye(b, -24, 18, 35, 12), makeEye(b, 24, 18, 35, 12), makeEye(b, 0, 33, 37, 9)];
    const br = brows(b, 25, 33, 40, -0.3, 24, 5);
    halfMouth(b, 0, -4, 41.5, 26, 15, '#2a0a3a');
    for (let i = 0; i < 4; i++) { const t = M(new THREE.ConeGeometry(3, 7, 10), WHITE, b, -16 + i * 11, -6.5, 42); t.rotation.z = Math.PI; }
    ell(SHINE, b, -28, 36, 30, 11, 6, 3).rotation.z = 0.5;
    it.update = (bs, time, lx, ly) => { bPlace(it, bs, time); const angry = bs.hp < bs.max * 0.5, hit = bs.flash > 0;
      body.color.set(angry ? '#c2185b' : '#7b2ff7'); dark.color.set(angry ? '#7a0e3a' : '#4a1ea8'); flashMats([body, dark], hit); lookEyes(eyes, lx, ly, hit); br.forEach(x => x.visible = angry);
      const ph = Math.floor(time * 5); lights.forEach((l, i) => l.material = (i + ph) % 3 === 0 ? on : off);
      tent.forEach((segs, i) => { const x0 = -40 + i * 16; segs.forEach((s, k) => { const kk = k + 1; s.position.set(x0 + Math.sin(time * 3 + i + k * 0.6) * kk * 1.8, -24 - kk * 8.5, 6 + Math.cos(time * 2.4 + i + k * 0.5) * kk * 1.6); }); }); };
    return it;
  },
};

/* ---------- SHOTS / PICKUPS / FX ---------- */
const SHOT = [
  () => { const g = new THREE.Group(), outer = new THREE.Mesh(capG, addM('#ffffff', 0.4)), core = new THREE.Mesh(capG, glowM('#ffffff', 1)); g.add(outer, core); const cc = new Color();
    return { g, update(b) { const s = U, len = s * 4.5, dx = b.vy ? -b.vx / b.vy * len : 0; g.position.set(b.x + dx / 2, -(b.y + len / 2), 6); g.rotation.z = Math.atan2(dx, len);
      core.scale.set(s * 0.6, len / 2, s * 0.6); outer.scale.set(s * 2.3, len / 2 * 1.15, s * 2.3); outer.material.color.set(b.col); core.material.color.copy(cc.set(b.col).lerp(new Color('#ffffff'), 0.55)).multiplyScalar(3.2); } }; },
  () => { const g = new THREE.Group(), m = new THREE.Mesh(starG, glowM('#ffffff', 1)), h = sprite('#ffffff', 1, 0.6); g.add(m, h);
    return { g, update(b, time) { const s = U; g.position.set(b.x, -b.y, 6); m.scale.setScalar(s * 2); m.rotation.set(0, time * 5 + b.spin, time * 8 + b.spin); m.material.color.set(b.col).multiplyScalar(2.2); h.material.color.set(b.col); h.scale.setScalar(s * 6.5); } }; },
  () => { const g = new THREE.Group(), m = new THREE.Mesh(heartG, glowM('#ffffff', 1)), h = sprite('#ffffff', 1, 0.6); g.add(m, h);
    return { g, update(b, time) { const s = U, p = 1 + Math.sin(time * 10 + b.spin) * 0.12; g.position.set(b.x, -b.y, 6); m.scale.set(s * 3 * p, s * 3 * (2 - p), s * 3); m.rotation.y = Math.sin(time * 6 + b.spin) * 0.6; m.material.color.set(b.col).multiplyScalar(2.2); h.material.color.set(b.col); h.scale.setScalar(s * 6.5); } }; },
  () => { const g = new THREE.Group(), m = new THREE.Mesh(sphG, glowM('#ffffff', 1)), h = sprite('#ffffff', 1, 0.65); g.add(m, h);
    return { g, update(b, time) { const s = U, p = 1 + Math.sin(time * 12 + b.spin) * 0.15; g.position.set(b.x, -b.y, 6); m.scale.set(s * 1.4 * p, s * 1.4 * (2 - p), s * 1.4); m.material.color.set(b.col).lerp(new Color('#ffffff'), 0.3).multiplyScalar(2.4); h.material.color.set(b.col); h.scale.setScalar(s * 6.5); } }; },
];
const dodecaG = sh(new THREE.DodecahedronGeometry(1, 0)), icoG = sh(new THREE.IcosahedronGeometry(1, 0));
const ESHOT = {
  orb: () => { const g = new THREE.Group(), core = M(sphG, glowM('#fff3c4', 2.4), g); const s1 = sprite('#ffb703', 1, 0.9), s2 = sprite('#ff4d6d', 1, 0.85); g.add(s1, s2);
    return { g, update(b) { const p = 1 + Math.sin(b.rot * 3) * 0.1; g.position.set(b.x, -b.y, 4); core.scale.set(b.r * 0.55 * p, b.r * 0.55 * (2 - p), b.r * 0.55); s1.scale.setScalar(b.r * 2.2); s2.scale.setScalar(b.r * 3.6); } }; },
  fire: () => { const g = new THREE.Group(), core = M(sphG, glowM('#fff6c0', 2.6), g); const s1 = sprite('#ffd60a', 1, 0.9), s2 = sprite('#ff5400', 1, 0.9); g.add(s1, s2);
    return { g, update(b, time) { const p = 1 + Math.sin(b.rot * 3) * 0.1; g.position.set(b.x, -b.y, 4); core.scale.set(b.r * 0.6 * p, b.r * 0.6 * (2 - p), b.r * 0.6); s1.scale.setScalar(b.r * 2.4); s2.scale.setScalar(b.r * (3.8 + Math.sin(time * 20) * 0.3)); } }; },
  snow: () => { const g = new THREE.Group(), core = M(icoG, plastic('#ffffff', { flatShading: true, emissive: col3('#7fdcff'), emissiveIntensity: 0.9 }), g); const s1 = sprite('#4cc9f0', 1, 0.8); g.add(s1);
    return { g, update(b) { g.position.set(b.x, -b.y, 4); core.scale.setScalar(b.r * 0.85); core.rotation.set(b.rot, b.rot * 1.3, b.rot * 0.7); s1.scale.setScalar(b.r * 3.4); } }; },
  rock: () => { const g = new THREE.Group(), core = M(dodecaG, matte('#b07d56', { flatShading: true }), g);
    return { g, update(b) { g.position.set(b.x, -b.y, 4); core.scale.setScalar(b.r * 1.05); core.rotation.set(b.rot, b.rot * 0.8, b.rot * 1.2); } }; },
};
const fresnelMat = (c) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: ADD, uniforms: { uCol: { value: col3(c) }, uA: { value: 1 } },
  vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }',
  fragmentShader: 'uniform vec3 uCol; uniform float uA; varying vec3 vN; varying vec3 vV; void main(){ float f=pow(1.-abs(dot(normalize(vN),normalize(vV))),2.2); gl_FragColor=vec4(uCol*(f*1.7+.07)*uA,1.); }',
});
const PICK = {
  star: () => { const g = new THREE.Group(), m = M(starG, plastic('#ffd60a', { metalness: 0.3, emissive: col3('#ffb703'), emissiveIntensity: 0.55 }), g), h = sprite('#ffe66d', 1, 0.55); g.add(h);
    return { g, update(p) { const s = U * 3.4, bo = Math.sin(p.t * 6); g.position.set(p.x, -p.y, 10); m.scale.set(s * (1 + bo * 0.12), s * (1 - bo * 0.12), s); m.rotation.y = p.t * 2.5; h.scale.setScalar(s * 4.4); } }; },
  heart: () => { const g = new THREE.Group(), m = M(heartG, plastic('#ff4d6d', { emissive: col3('#ff2e63'), emissiveIntensity: 0.35 }), g), h = sprite('#ff6b9a', 1, 0.55); g.add(h);
    return { g, update(p) { const s = U * 3.4, bo = Math.sin(p.t * 6); g.position.set(p.x, -p.y, 10); m.scale.set(s * 1.8 * (1 + bo * 0.12), s * 1.8 * (1 - bo * 0.12), s * 1.8); m.rotation.y = Math.sin(p.t * 3) * 0.7; h.scale.setScalar(s * 4.4); } }; },
  shield: () => { const g = new THREE.Group(), m = M(sphG, fresnelMat('#7cf5ff'), g), sh2 = ell(SHINE, g, -0.4, 0.45, 0.8, 0.28, 0.16, 0.05), h = sprite('#7cf5ff', 1, 0.45); g.add(h);
    return { g, update(p) { const s = U * 3.4, bo = Math.sin(p.t * 6); g.position.set(p.x, -p.y, 10); g.scale.set(1 + bo * 0.12, 1 - bo * 0.12, 1); m.scale.setScalar(s); sh2.position.set(-0.4 * s, 0.45 * s, 0.8 * s); sh2.scale.set(0.28 * s, 0.16 * s, 0.05 * s); h.scale.setScalar(s * 4.4); } }; },
};
const coinG = sh(new THREE.CylinderGeometry(0.62, 0.62, 0.22, 36));
const coinStarM = sh(plastic('#fff3a8', { metalness: 0.5, emissive: col3('#ffb703'), emissiveIntensity: 0.45 }));
function bubble(col, inner) {
  return () => { const g = new THREE.Group(), b = M(sphG, fresnelMat(col), g), h = sprite(col, 1, 0.5), ic = new THREE.Group(); g.add(h, ic); inner(ic);
    const sh2 = ell(SHINE, g, 0, 0, 0, 1);
    return { g, update(p) { const s = U * 3.4, bo = Math.sin(p.t * 6); g.position.set(p.x, -p.y, 10); g.scale.set(1 + bo * 0.1, 1 - bo * 0.1, 1); b.scale.setScalar(s * 1.08);
      ic.scale.setScalar(s); ic.rotation.y = Math.sin(p.t * 2.5) * 0.7; h.scale.setScalar(s * 4.4); sh2.position.set(-0.42 * s, 0.48 * s, 0.85 * s); sh2.scale.set(0.26 * s, 0.14 * s, 0.05 * s); } }; };
}
Object.assign(PICK, {
  magnet: bubble('#ff6b6b', ic => { const m = plastic('#e63946'), t = metal('#e8ecf5', { roughness: 0.2 });
    M(new THREE.TorusGeometry(0.36, 0.14, 14, 28, Math.PI), m, ic, 0, -0.05, 0).rotation.z = Math.PI;
    for (const x of [-0.36, 0.36]) { M(new THREE.CylinderGeometry(0.14, 0.14, 0.32, 16), m, ic, x, 0.11, 0); M(new THREE.CylinderGeometry(0.145, 0.145, 0.16, 16), t, ic, x, 0.35, 0); } }),
  mega: bubble('#7cf5ff', ic => { const b = M(boltG, plastic('#bff8ff', { emissive: col3('#00c8ff'), emissiveIntensity: 0.9 }), ic); b.scale.setScalar(0.72); }),
  drones: bubble('#4cc9f0', ic => { const m = plastic('#3a86ff'), f = glowM('#ffb703', 2);
    for (const [x, y, k] of [[-0.36, -0.12, 0.8], [0.36, -0.12, 0.8], [0, 0.2, 1]]) { M(new THREE.ConeGeometry(0.15 * k, 0.42 * k, 16), m, ic, x, y, 0); ell(f, ic, x, y - 0.26 * k, 0, 0.06 * k, 0.09 * k, 0.06 * k); } }),
  slow: bubble('#c77dff', ic => { const f = M(new THREE.CylinderGeometry(0.48, 0.48, 0.12, 36), WHITE, ic); f.rotation.x = Math.PI / 2;
    M(new THREE.TorusGeometry(0.48, 0.07, 10, 36), plastic('#9b5de5'), ic);
    M(capsule(0.045, 0.26), INK, ic, 0, 0.15, 0.08); const h2 = M(capsule(0.045, 0.18), INK, ic, 0.12, 0, 0.08); h2.rotation.z = Math.PI / 2; }),
  bomb: bubble('#ff9f1c', ic => { ell(plastic('#2b2350', { roughness: 0.3 }), ic, 0, -0.08, 0, 0.44); const c = M(new THREE.CylinderGeometry(0.11, 0.11, 0.14, 14), metal('#c9cfe0'), ic, 0.2, 0.3, 0); c.rotation.z = -0.6;
    const sp = sprite('#ffd60a', 0.55, 1); sp.position.set(0.3, 0.46, 0); ic.add(sp); }),
  coin: () => { const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const c = M(coinG, GOLD, body); c.rotation.x = Math.PI / 2;
    const a = M(starG, coinStarM, body, 0, 0, 0.13); a.scale.setScalar(0.42); const b = M(starG, coinStarM, body, 0, 0, -0.13); b.scale.setScalar(0.42); b.rotation.y = Math.PI;
    const h = sprite('#ffd60a', 1, 0.4); g.add(h);
    return { g, update(p) { const s = U * 2.3; g.position.set(p.x, -p.y, 10); body.scale.setScalar(s); body.rotation.y = p.t * 4.5; h.scale.setScalar(s * 3.4); } }; },
});
function makeRing() { const mat = addM('#ffffff', 1), g = new THREE.Mesh(ringG, mat); return { g, update(p, a) { g.position.set(p.x, -p.y, 12); g.scale.setScalar(Math.max(1, p.r)); mat.color.set(p.col).multiplyScalar(1.6); mat.opacity = a; } }; }
const MAXP = 900;
const gooIM = new THREE.InstancedMesh(sphLo, plastic('#ffffff', { roughness: 0.22 }), MAXP);
const sparkIM = new THREE.InstancedMesh(sphLo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), MAXP);
const starIM = new THREE.InstancedMesh(starG, new THREE.MeshBasicMaterial({ color: '#ffffff' }), 400);
const confIM = new THREE.InstancedMesh(new THREE.PlaneGeometry(12, 6), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.45, metalness: 0.25 }), 700);
const confIM2 = new THREE.InstancedMesh(new THREE.CircleGeometry(5, 18), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.45, metalness: 0.25 }), 500);
for (const im of [gooIM, sparkIM, starIM, confIM, confIM2]) { im.frustumCulled = false; im.count = 0; im.setColorAt(0, new Color()); }
world.add(gooIM, sparkIM, starIM); scene.add(confIM, confIM2);
const flash = new THREE.PointLight('#ffffff', 0, 0, 0); scene.add(flash); let flashI = 0;

/* ---------- player extras ---------- */
let ship = null, shipKey = '', droneShips = [], droneKey = '';
const shieldM = new THREE.Mesh(sphG, fresnelMat('#9ff8ff')); world.add(shieldM);
const shieldShine = ell(SHINE, world, 0, 0, 0, 1);
const aura = sprite('#ffe66d', 1, 0.3); world.add(aura);

/* ---------- background ---------- */
const bgMat = new THREE.MeshBasicMaterial({ depthWrite: false }); const bgPlane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), bgMat); bgPlane.renderOrder = -10; bgGroup.add(bgPlane);
let bgTex = null, curTheme = null, curBaked = null, curPlanets = null, plist = [];
const cloudTex = sh(canvasTex(256, 256, (c) => { const R = rng(11); for (let i = 0; i < 46; i++) { const x = 128 + (R() - 0.5) * 140, y = 128 + (R() - 0.5) * 140, r = 30 + R() * 70, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,.13)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); } }));
const nebs = []; for (let i = 0; i < 7; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, blending: ADD, transparent: true, depthWrite: false, opacity: 0.5 })); s.userData = { sx: Math.random(), sy: Math.random(), z: -1400 - Math.random() * 1400, k: 1600 + Math.random() * 1800, rot: Math.random() * 6 }; s.material.rotation = s.userData.rot; bgGroup.add(s); nebs.push(s); }
const starMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: ADD, uniforms: { uTime: { value: 0 }, uStretch: { value: 0 }, uPR: { value: 1 } },
  vertexShader: 'attribute float aSize; attribute float aPh; attribute vec3 aCol; uniform float uTime; uniform float uStretch; uniform float uPR; varying float vA; varying float vS; varying vec3 vC; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; vA=.5+.5*abs(sin(uTime*1.5+aPh)); vS=uStretch*clamp((aSize-1.)/2.5,0.,1.); vC=aCol; gl_PointSize=aSize*uPR*(1.+vS*3.5); }',
  fragmentShader: 'varying float vA; varying float vS; varying vec3 vC; void main(){ vec2 c=gl_PointCoord-.5; c.x*=1.+vS*7.; float d=length(c)*2.; float a=smoothstep(1.,0.,d); a=a*a; gl_FragColor=vec4(vC*a*vA*1.5,1.); }' });
let starPts = null, starData = [];
function buildStars() {
  if (starPts) { bgGroup.remove(starPts); starPts.geometry.dispose(); }
  const n = Math.min(1500, Math.round(W * H / 2200)), pos = new Float32Array(n * 3), sz = new Float32Array(n), ph = new Float32Array(n), cl = new Float32Array(n * 3); starData = [];
  for (let i = 0; i < n; i++) { const z = Math.random() * 0.9 + 0.1; starData.push({ x: Math.random() * W, y: Math.random() * H, z }); sz[i] = (z * 2.8 + 0.7) * (Math.random() < 0.05 ? 2 : 1); ph[i] = Math.random() * 6;
    const t = Math.random(), c = new Color().setHSL(t < 0.25 ? 0.6 : t < 0.4 ? 0.12 : t < 0.5 ? 0.85 : 0, t < 0.5 ? 0.7 : 0, 0.88); cl.set([c.r, c.g, c.b], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSize', new THREE.BufferAttribute(sz, 1)); g.setAttribute('aPh', new THREE.BufferAttribute(ph, 1)); g.setAttribute('aCol', new THREE.BufferAttribute(cl, 3));
  starPts = new THREE.Points(g, starMat); starPts.frustumCulled = false; bgGroup.add(starPts);
}
function applyTheme() {
  if (theme !== curTheme || baked !== curBaked) {
    if (bgTex) bgTex.dispose(); bgTex = new THREE.CanvasTexture(baked); bgTex.colorSpace = SRGB; bgMat.map = bgTex; bgMat.needsUpdate = true;
    const neb = theme.neb.map(rgbaParts); nebs.forEach((s, i) => { const n = neb[i % neb.length]; s.material.color.copy(n.c); s.material.opacity = Math.min(0.4, n.a * 0.8); });
  }
  if (planets !== curPlanets || theme !== curTheme) { for (const q of plist) { bgGroup.remove(q.m); dispose(q.m); } plist = planets.map((p, i) => { const m = makePlanet(p); bgGroup.add(m); return { p, m, z: -(700 + i * 900) }; }); }
  curTheme = theme; curBaked = baked; curPlanets = planets;
}
let lastW = 0, lastH = 0, PR = 1, stretch = 0;
function checkSize() {
  if (W === lastW && H === lastH) return; lastW = W; lastH = H;
  PR = Math.min(devicePixelRatio || 1, W * H > 1.3e6 ? 1.5 : 2);
  renderer.setPixelRatio(PR); renderer.setSize(W, H, false); composer.setPixelRatio(PR); composer.setSize(W, H);
  D = (H / 2) / TAN; camera.aspect = W / H; camera.near = 10; camera.far = D + 6000; camera.position.set(W / 2, -H / 2, D); camera.updateProjectionMatrix();
  const z = -4200, hh = 2 * (D - z) * TAN * 1.08; bgPlane.position.set(W / 2, -H / 2, z); bgPlane.scale.set(hh * W / H, hh, 1);
  starMat.uniforms.uPR.value = PR; buildStars();
}
const toWorld = (sx, sy, z, out) => { const k = D / (D - z); out.x = W / 2 + (sx - W / 2) / k; out.y = -(H / 2 + (sy - H / 2) / k); out.z = z; return 1 / k; };
const tmpV = new THREE.Vector3();
function updateBg(dt, time, moving) {
  const speed = moving ? H * 0.32 : H * 0.03, m = Math.min(W, H);
  stretch += ((moving ? 1 : 0) - stretch) * Math.min(1, dt * 4); starMat.uniforms.uStretch.value = stretch; starMat.uniforms.uTime.value = time;
  const pos = starPts.geometry.attributes.position;
  for (let i = 0; i < starData.length; i++) { const s = starData[i]; s.y += speed * s.z * dt; if (s.y > H + 10) { s.y = -10; s.x = Math.random() * W; } toWorld(s.x, s.y, -120 - (1 - s.z) * 3200, tmpV); pos.setXYZ(i, tmpV.x, tmpV.y, tmpV.z); }
  pos.needsUpdate = true;
  for (const q of plist) { const p = q.p, r = Math.max(p.r * Math.max(W, H) * 0.9, m * 0.04);
    p.py += speed * 0.05 * dt; if (p.py - r * 2 > H) { p.py = -r * 2 - rand(0, H * 0.6); p.px = rand(W * 0.08, W * 0.92); }
    const s = toWorld(p.px, p.py, q.z, tmpV); q.m.position.copy(tmpV); q.m.scale.setScalar(r * s); q.m.userData.spin.rotation.y = time * 0.08; }
  for (const n of nebs) { const u = n.userData; u.sy += (speed * 0.012 * dt) / H; if (u.sy > 1.3) { u.sy = -0.3; u.sx = Math.random(); } const s = toWorld(u.sx * W, u.sy * H, u.z, tmpV); n.position.copy(tmpV); n.scale.setScalar(u.k); n.material.rotation = u.rot + time * 0.01; }
}

function hued(make, h) { if (!h) return make; return () => { const it = make(); it.g.traverse(m => { if (!m.material) return; for (const mt of [].concat(m.material)) { if (SHARED.has(mt) || mt.userData.hued) continue; mt.userData.hued = 1; for (const c of [mt.color, mt.emissive]) { if (!c) continue; c.offsetHSL(h, 0, 0); const o = c.set.bind(c); c.set = (...q) => { o(...q); c.offsetHSL(h, 0, 0); return c; }; } if (mt.sheenColor) mt.sheenColor.offsetHSL(h, 0, 0); } }); it.hue = h; return it; }; }
/* ---------- frame ---------- */
const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3(), cc = new Color();
const mateObjs = new Map();
function syncWorld(time, dt, live) {
  const px = P.x, py = P.y;
  const key = JSON.stringify(S.ship); if (key !== shipKey) { if (ship) { world.remove(ship); dispose(ship); } ship = makeShip(S.ship); world.add(ship); shipKey = key; }
  const showShip = !P.dead && !(P.inv > 0 && Math.floor(time * 12) % 2);
  ship.visible = showShip; ship.position.set(px, -py, 0);
  const sc = P.r / 50, j = (P.jx || 0) + Math.sin(time * 4) * 0.02; ship.scale.set(sc * (1 + j), sc * (1 - j), sc * (1 + j));
  ship.rotation.set(-0.5, P.tilt * 2.4, -P.tilt * 0.5); ship.userData.tick(time, false);
  const sOn = showShip && P.shield > 0 && (P.shield > 2 || Math.floor(time * 8) % 2), w = Math.sin(time * 5) * 0.05;
  shieldM.visible = shieldShine.visible = sOn; shieldM.position.set(px, -py, 0); shieldM.scale.set(P.r * 1.35 * (1 + w), P.r * 1.35 * (1 - w), P.r * 1.35);
  shieldShine.position.set(px - P.r * 0.62, -py + P.r * 0.72, P.r * 0.9); shieldShine.scale.set(P.r * 0.17, P.r * 0.08, P.r * 0.03); shieldShine.rotation.z = 0.7;
  aura.visible = showShip && P.triple > 0; aura.position.set(px, -py, -10); aura.scale.setScalar(P.r * 3.4); aura.material.opacity = 0.3 + 0.15 * Math.sin(time * 10);
  const dOn = showShip && P.drones > 0 && P.dr;
  if (dOn && key !== droneKey) { for (const d of droneShips) { world.remove(d); dispose(d); } droneShips = [0, 1].map(() => { const d = makeShip(S.ship); world.add(d); return d; }); droneKey = key; }
  droneShips.forEach((d, i) => { d.visible = !!dOn; if (dOn) { const q = P.dr[i], s2 = sc * 0.5; d.position.set(q.x, -q.y, 0); d.scale.set(s2, s2, s2); d.rotation.set(-0.5, Math.sin(time * 3 + i * 2) * 0.35, 0); d.userData.tick(time, false); } });
  // co-op friends: each one flies their own ship design
  const seen = new Set();
  for (const m of (typeof mates !== 'undefined' ? mates : [])) {
    const ds = m.design || S.ship, k = JSON.stringify(ds); let it = mateObjs.get(m.id);
    if (!it || it.key !== k) { if (it) { world.remove(it.g); dispose(it.g); for (const d of it.dr) { world.remove(d); dispose(d); } } it = { g: makeShip(ds), key: k, dr: [makeShip(ds), makeShip(ds)] }; world.add(it.g); it.dr.forEach(d => world.add(d)); mateObjs.set(m.id, it); }
    seen.add(m.id);
    const vis = !m.dead && !(m.inv > 0 && Math.floor(time * 12) % 2) && !(m.down && Math.floor(time * 4) % 2);
    const g = it.g, msc = m.r / 50, mj = (m.jx || 0) + Math.sin(time * 4 + 1) * 0.02, tl = m.tilt || 0;
    g.visible = vis; g.position.set(m.x, -m.y, 0); g.scale.set(msc * (1 + mj), msc * (1 - mj), msc * (1 + mj)); g.rotation.set(-0.5, tl * 2.4, -tl * 0.5); g.userData.tick(time, false);
    it.dr.forEach((d, i) => { const on = vis && m.drones > 0 && m.dr; d.visible = !!on; if (on) { const q = m.dr[i], s2 = msc * 0.5; d.position.set(q.x, -q.y, 0); d.scale.set(s2, s2, s2); d.rotation.set(-0.5, Math.sin(time * 3 + i * 2) * 0.35, 0); d.userData.tick(time, false); } });
  }
  for (const [id, it] of mateObjs) if (!seen.has(id)) { world.remove(it.g); dispose(it.g); for (const d of it.dr) { world.remove(d); dispose(d); } mateObjs.delete(id); }

  for (const e of enemies) pool('e_' + e.kind, ENEMY[e.kind] || ENEMY.blob).get(e).update(e, time, (px - e.x) / 50, (py - e.y) / 50);
  if (boss) pool('b_' + boss.type + (boss.hue || ''), hued(BOSS[boss.type] || BOSS.jelly, boss.hue)).get(boss).update(boss, time, (px - boss.x) / 30, (py - boss.y) / 30);
  for (const b of bullets) pool('s' + b.kind, SHOT[b.kind] || SHOT[3]).get(b).update(b, time);
  for (const b of ebul) pool('es_' + b.kind, ESHOT[b.kind] || ESHOT.orb).get(b).update(b, time);
  for (const p of pickups) pool('pk_' + p.kind, PICK[p.kind] || PICK.star).get(p).update(p, time);
  let ng = 0, ns = 0, nst = 0;
  for (const p of parts) {
    if (p.txt) continue; const a = Math.max(0, p.life / p.max);
    if (p.ring) { const it = pool('ring', makeRing).get(p); it.update(p, a); if (it.fresh) { flash.position.set(p.x, -p.y, 140); flash.color.set(p.col); flashI = Math.min(5, flashI + 2.2); } continue; }
    if (p.z === undefined) { p.z = 0; p.vz = (Math.random() * 2 - 1) * Math.hypot(p.vx || 0, p.vy || 0) * 0.9; p.rx = Math.random() * 6; }
    if (live) { p.z += p.vz * dt; p.vz *= 0.96; }
    v3.set(p.x, -p.y, p.z);
    if (p.star) { if (nst >= 400) continue; const r = p.r * 1.4; e3.set(p.rx + time * 3, p.rx * 2 + time * 4, p.rx); q4.setFromEuler(e3); s3.set(r, r, r); m4.compose(v3, q4, s3); starIM.setMatrixAt(nst, m4); cc.set(p.col).multiplyScalar(2.2); starIM.setColorAt(nst++, cc); }
    else if (p.goo) { if (ng >= MAXP) continue; const r = p.r * (0.6 + a * 0.6); q4.identity(); s3.set(r, r, r); m4.compose(v3, q4, s3); gooIM.setMatrixAt(ng, m4); gooIM.setColorAt(ng++, cc.set(p.col)); }
    else { if (ns >= MAXP) continue; const r = p.r * (0.35 + a * 0.65); q4.identity(); s3.set(r, r, r); m4.compose(v3, q4, s3); sparkIM.setMatrixAt(ns, m4); cc.set(p.col).multiplyScalar(2.4); sparkIM.setColorAt(ns++, cc); }
  }
  for (const [im, n] of [[gooIM, ng], [sparkIM, ns], [starIM, nst]]) { im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
  for (const k in pools) pools[k].end();
}
function syncConfetti() {
  let a = 0, b = 0;
  for (const f of confetti) { const im = f.round ? confIM2 : confIM, i = f.round ? b : a; if (i >= im.instanceMatrix.count) continue;
    v3.set(f.x, -f.y, 60); e3.set(f.a * 0.7, f.a * 1.3, f.a); q4.setFromEuler(e3); s3.set(1, 1, 1); m4.compose(v3, q4, s3); im.setMatrixAt(i, m4); im.setColorAt(i, cc.set(f.col)); if (f.round) b++; else a++; }
  confIM.count = a; confIM2.count = b; for (const im of [confIM, confIM2]) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }
}
function frame(time, dt) {
  checkSize(); applyTheme();
  const live = G.mode === 'play' && !G.paused;
  updateBg(dt, time, live);
  const playing = !!P && (G.mode === 'play' || G.mode === 'done' || G.mode === 'lose');
  world.visible = playing; if (playing) syncWorld(time, dt, live);
  syncConfetti();
  flashI *= Math.exp(-dt * 7); flash.intensity = flashI;
  camera.position.set(W / 2, -H / 2, D);
  if (shake > 0 && live) { camera.position.x += rand(-1, 1) * shake * U * 4; camera.position.y += rand(-1, 1) * shake * U * 4; }
  composer.render(dt);
}

/* ---------- studio (3D renders into the 2D preview canvases) ---------- */
const cache = new Map();
function cached(key, make) { let m = cache.get(key); if (m) { cache.delete(key); cache.set(key, m); return m; } m = make(); cache.set(key, m); if (cache.size > 48) { const [k0, m0] = cache.entries().next().value; cache.delete(k0); dispose(m0); } return m; }
function snap(c, model, x, y, size) {
  const tr = c.getTransform(), px = Math.max(16, Math.min(1024, Math.round(size * Math.hypot(tr.a, tr.b))));
  studio.add(model); sr.setScissor(0, 0, Math.min(1024, px + 4), Math.min(1024, px + 4)); sr.clear(); sr.setViewport(0, 0, px, px); sr.setScissor(0, 0, px, px); sr.render(studio, scam); studio.remove(model);
  c.drawImage(sc, 0, 1024 - px, px, px, x - size / 2, y - size / 2, size, size);
}
function ship2d(c, x, y, r, s, time = 0, o = {}) {
  const m = cached('s' + JSON.stringify(s), () => makeShip(s)); const j = o.squish || 0, tilt = o.tilt || 0;
  m.scale.set(1 + j, 1 - j, 1 + j); m.rotation.set(-0.62, tilt * 2.4 + 0.18, -tilt * 0.5); m.position.set(0, 4, 0); m.userData.tick(time, !!o.noFlame);
  snap(c, m, x, y, r * 2.8);
}
function pilot2d(c, x, y, r, p, time = 0, o = {}) {
  const m = cached('p' + JSON.stringify(p), () => makePilot(p)); m.rotation.set(0.08, Math.sin(time * 0.9) * 0.3 + 0.12, 0); m.userData.tick(time, o);
  snap(c, m, x, y, r * 2.8);
}
function planet2d(c, w, h, i, time) {
  const ep = EPS[i]; if (!ep) return; const p = Object.assign({}, ep.theme.planets[0], { c1: ep.theme.node[0], c2: ep.theme.node[1], ring: ep.theme.node[3] });
  const m = cached('pl' + i, () => makePlanet(p, true)); m.scale.setScalar(41); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.userData.spin.rotation.y = time * 0.25;
  snap(c, m, w / 2, h / 2, Math.min(w, h));
}

/* ---------- go live ---------- */
document.body.insertBefore(glc, document.getElementById('game'));
const bgc2 = document.getElementById('bg'); if (bgc2) bgc2.style.display = 'none';
window.R3 = { frame, ship2d, pilot2d, planet2d, disable() { window.R3 = null; glc.remove(); if (bgc2) bgc2.style.display = ''; } };
if (typeof designStep !== 'undefined' && designStep) renderDesigner();
if (G.mode === 'map') buildMap();
