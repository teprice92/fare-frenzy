// Draws what features.js laid out: holes and the water in them, roofs and decks to drive on, the building sites, the pier,
// and the chevrons, cones and banner that say "jump here". Looks only; the shapes you can touch are in city.js.
import * as THREE from 'three';
import { box, merge, Quads, tint } from './geo.js';
import { hash } from './look.js';
import { BULBS, STEADY, SWEEP, Tubes } from './neon.js';

const C = (h) => new THREE.Color(h), ORANGE = '#ff7a1a', WHITE = '#fff4e4', YELLOW = '#ffc021', STEEL = '#7d8791';
const EARTH = { earth: ['#9a6b43', '#7d5434'], stone: ['#a9a396', '#7f7b74'], sand: ['#d9a878', '#b98858'], pool: ['#d9cdb6', '#a99f8c'] };
const NIGHT = { earth: ['#6a5150', '#4a3a42'], stone: ['#6e6a86', '#4d4a64'], sand: ['#6a5560', '#4a3d4a'], pool: ['#8f86ac', '#5a5478'] };

/** Sides, floor and water of every pit. The ground mesh leaves the hole open (cityView.js). */
function pits(city, night) {
  const q = new Quads(), wet = new Quads(), blue = C('#ffffff');
  for (const p of city.pits) {
    const [side, floor] = (night ? NIGHT : EARTH)[p.look].map(C), dark = floor.clone().multiplyScalar(0.8), nx = Math.max(2, Math.ceil((p.x1 - p.x0) / 5)), nz = Math.max(2, Math.ceil((p.z1 - p.z0) / 5)), X = (i) => p.x0 + ((p.x1 - p.x0) * i) / nx, Z = (j) => p.z0 + ((p.z1 - p.z0) * j) / nz;
    const low = (x, z) => [x, city.height(x, z) - city.drop(p, x, z), z], top = (x, z) => [x, city.height(x, z), z], wall = (a, b, c, d, k) => q.add(top(a, b), top(c, d), low(c, d), low(a, b), k % 2 ? side : side.clone().multiplyScalar(0.94));
    for (let i = 0; i < nx; i++) { wall(X(i), p.z0, X(i + 1), p.z0, i); wall(X(i), p.z1, X(i + 1), p.z1, i); } for (let j = 0; j < nz; j++) { wall(p.x0, Z(j), p.x0, Z(j + 1), j); wall(p.x1, Z(j), p.x1, Z(j + 1), j); }
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { q.add(low(X(i), Z(j)), low(X(i), Z(j + 1)), low(X(i + 1), Z(j + 1)), low(X(i + 1), Z(j)), dark.clone().lerp(floor, hash('floor', i * 31 + j))); if (p.water) { const w = (x, z) => [x, city.height(x, z) - p.water, z]; wet.add(w(X(i), Z(j)), w(X(i), Z(j + 1)), w(X(i + 1), Z(j + 1)), w(X(i + 1), Z(j)), blue); } }
  }
  return { q, wet };
}

function waterMaterial(time, night, visual) {
  return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: time, deep: { value: C(night ? '#0b3c5c' : '#1f8f9c') }, sky: { value: night ? C('#2f6fc0') : C(visual.sky) } }, vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 v; uniform float uTime; uniform vec3 deep, sky;
      float r(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(r(i), r(i + vec2(1., 0.)), f.x), mix(r(i + vec2(0., 1.)), r(i + 1.), f.x), f.y); }
      void main() { vec2 p = v.xz * .5; float a = n(p + uTime * .5), b = n(p.yx * 1.7 - uTime * .4), f = pow(1. - abs(normalize(cameraPosition - v).y), 3.), s = smoothstep(.62, .8, a * .5 + b * .5); gl_FragColor = vec4(mix(deep * (.8 + .4 * a), sky, .12 + f * ${night ? '.4' : '.55'}) + s * ${night ? 'vec3(.1, .2, .3)' : '.28'}, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

/** Banner over a jump: one texture for every name on the map. */
function banners(list) {
  const names = [...new Set(list.map((j) => j.name))], n = Math.max(1, names.length), row = 128, H = 2 ** Math.ceil(Math.log2(n * row)), cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = 1024; cv.height = H; g.textAlign = 'center'; g.textBaseline = 'middle';
  names.forEach((t, k) => { const y = k * row; g.fillStyle = '#17191f'; g.fillRect(0, y, 1024, row); g.fillStyle = YELLOW; for (let i = -1; i < 9; i++) for (const [a, w] of [[0, 1], [840, 1]]) { g.save(); g.beginPath(); g.rect(a, y, 184 * w, row); g.clip(); g.beginPath(); g.moveTo(a + i * 52, y + row); g.lineTo(a + i * 52 + 26, y + row); g.lineTo(a + i * 52 + 26 + 64, y); g.lineTo(a + i * 52 + 64, y); g.fill(); g.restore(); } g.fillStyle = '#fff'; let size = 104; do g.font = `800 ${size -= 3}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`; while (g.measureText(t).width > 620); g.fillText(t, 512, y + row * 0.54); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, uv: (name) => { const k = names.indexOf(name); return [1 - ((k + 1) * row) / H, 1 - (k * row) / H]; } };
}

/** @returns {{group: THREE.Group}} Call before the light map is baked. */
export function featureView(city, visual, { light = null, time }) {
  const group = new THREE.Group(), night = !!light, solid = [], glow = new Tubes(), paint = new Quads(), cones = [], lit = (m) => (light ? light.light(m, 9, false) : m), hot = (c, k) => C(c).multiplyScalar(night ? k : 1.05);
  const block = (o, y0, y1, c, grow = 0) => solid.push(box(o.x1 - o.x0 + grow * 2, y1 - y0, o.z1 - o.z0 + grow * 2, (o.x0 + o.x1) / 2, (y0 + y1) / 2, (o.z0 + o.z1) / 2, c));
  const bar = (a, b, t, c) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); solid.push(tint(new THREE.CylinderGeometry(t, t, L, 5).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), c)); };

  // Floodlights over the ground a feature stands on, or at night it is a hole in the dark.
  if (light) for (const [k, o] of city.owned) if (o.kind === 'works') { const b = city.blockRect(...k.split(',').map(Number)); for (const u of [0.25, 0.75]) for (const v of [0.25, 0.75]) light.add(b.x0 + (b.x1 - b.x0) * u, b.z0 + (b.z1 - b.z0) * v, 62, C('#ffcf9a'), 0.42); }
  const { q, wet } = pits(city, night); if (city.pits.length) { const m = q.mesh(lit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))); m.receiveShadow = true; group.add(m); if (wet.p.length) group.add(wet.mesh(waterMaterial(time, night, visual))); }
  // Hazard edging round the dry pits; a low kerb round the wet ones.
  for (const p of city.pits) { if (p.look === 'pool' || p.look === 'sand') continue; const edge = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 2.5)); for (let k = 0; k < n; k++) { const f = (t, o) => { const x = ax + ((bx - ax) * t) / n + (az === bz ? 0 : o), z = az + ((bz - az) * t) / n + (az === bz ? o : 0); return [x, city.height(x, z) + 0.05, z]; }, s = az === bz ? (az === p.z0 ? -1 : 1) : ax === p.x0 ? -1 : 1, x = ax + ((bx - ax) * (k + 0.5)) / n, z = az + ((bz - az) * (k + 0.5)) / n; if (city.drop(p, clamp(x, p.x0 + 0.1, p.x1 - 0.1), clamp(z, p.z0 + 0.1, p.z1 - 0.1)) < 0.6) continue; paint.add(f(k, 0), f(k + 1, 0), f(k + 1, s * 1.1), f(k, s * 1.1), C(p.look === 'stone' ? (k % 2 ? '#d8d2c4' : '#bfb8aa') : k % 2 ? YELLOW : '#22252c')); } }; edge(p.x0, p.z0, p.x1, p.z0); edge(p.x0, p.z1, p.x1, p.z1); edge(p.x0, p.z0, p.x0, p.z1); edge(p.x1, p.z0, p.x1, p.z1); }

  for (const o of city.slabs) {
    if (o.look === 'bridge' || o.look === 'headland') continue;      // bayView.js
    const w = o.x1 - o.x0, d = o.z1 - o.z0, top = (x0, x1, z0, z1, c, up = 0.03) => paint.add([x0, o.y1 + up, z0], [x0, o.y1 + up, z1], [x1, o.y1 + up, z1], [x1, o.y1 + up, z0], C(c));
    if (o.look === 'garage') { block(o, o.y0, o.y1, night ? '#5d6078' : '#b9b7ae'); for (let y = o.y1 - 1.5; y > o.y0 + 1.6; y -= 4) block(o, y - 1.5, y, night ? '#1c2030' : '#4a4d55', 0.06); if (night) glow.rim(o, o.y1 - 0.3, 0.3, hot('#4fd8ff', 1.5), SWEEP); }
    else if (o.look === 'deck') { block(o, o.y0, o.y1, night ? '#6a6d86' : '#c3c0b6'); for (const [a, b, c, e] of w > d ? [[o.x0, o.x1, o.z0, o.z0 + 0.3], [o.x0, o.x1, o.z1 - 0.3, o.z1]] : [[o.x0, o.x0 + 0.3, o.z0, o.z1], [o.x1 - 0.3, o.x1, o.z0, o.z1]]) { block({ x0: a, x1: b, z0: c, z1: e }, o.y1, o.y1 + 0.35, ORANGE); glow.line([a, o.y0, c], [w > d ? b : a, o.y0, w > d ? c : e], 0.4, hot(ORANGE, 2), night ? SWEEP : STEADY); } }
    else if (o.look === 'wood') { block(o, o.y0, o.y1, '#8d6442'); const n = Math.round(Math.max(w, d) / 2.4); for (let k = 0; k < n; k++) w > d ? top(o.x0 + (w * k) / n, o.x0 + (w * (k + 0.94)) / n, o.z0, o.z1, k % 2 ? '#c39867' : '#b28757') : top(o.x0, o.x1, o.z0 + (d * k) / n, o.z0 + (d * (k + 0.94)) / n, k % 2 ? '#c39867' : '#b28757'); }
    else { block(o, o.y0, o.y1 - 0.9, '#8c3b32'); block(o, o.y1 - 0.9, o.y1, '#39404c', 0.3); for (let k = 0; k < 5; k++) top(o.x0 + 1, o.x1 - 1, o.z0 + 1 + (k * (d - 2)) / 5, o.z0 + 1 + ((k + 0.86) * (d - 2)) / 5, k % 2 ? '#8f979d' : '#a5adb2'); }
  }
  for (const s of city.spans) { const h = (x, z) => city.height(x, z), y = (x, z, up) => [x, h(x, z) + up, z], c = C(night ? '#77739a' : '#c9c2b2'), n = 6; for (let k = 0; k < n; k++) { const z0 = s.z0 + ((s.z1 - s.z0) * k) / n, z1 = s.z0 + ((s.z1 - s.z0) * (k + 1)) / n; paint.add(y(s.x0, z0, 0.06), y(s.x0, z1, 0.06), y(s.x1, z1, 0.06), y(s.x1, z0, 0.06), c); for (const x of [s.x0, s.x1]) paint.add(y(x, z0, 0.3), y(x, z1, 0.3), y(x, z1, -0.8), y(x, z0, -0.8), C(night ? '#4d4a64' : '#978f80')); } }
  for (const o of city.posts) if (o.x1 - o.x0 < 2) block(o, o.y0, o.y1, night ? '#6a6d86' : '#b4b1a7');

  for (const w of city.works) {
    if (w.kind === 'site') {
      const { x, z, pit } = w, y = city.height(x, z), H = 40, cx = (pit.x0 + pit.x1) / 2, cz = (pit.z0 + pit.z1) / 2, a = Math.atan2(cx - x, cz - z), at = (r, up, s = 0) => [x + Math.sin(a) * r + Math.cos(a) * s, y + up, z + Math.cos(a) * r - Math.sin(a) * s];
      for (let k = 0; k < 10; k++) { const p = (i, n) => { const [e, f] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4]; return [x + e * 1.2, y + n * 4, z + f * 1.2]; }; for (let i = 0; i < 4; i++) { bar(p(i, k), p(i, k + 1), 0.17, YELLOW); bar(p(i, k), p(i + 1, k + 1), 0.09, YELLOW); } }
      for (let k = -3; k < 9; k++) { for (const s of [-0.9, 0.9]) bar(at(k * 4, H, s), at(k * 4 + 4, H, s), 0.14, YELLOW); bar(at(k * 4, H + 1.7), at(k * 4 + 4, H + 1.7), 0.14, YELLOW); for (const s of [-0.9, 0.9]) bar(at(k * 4, H, s), at(k * 4 + 2, H + 1.7), 0.08, YELLOW), bar(at(k * 4 + 2, H + 1.7), at(k * 4 + 4, H, s), 0.08, YELLOW); } bar(at(0, H), at(0, H + 7), 0.3, YELLOW); bar(at(0, H + 7), at(28, H + 1.7), 0.08, '#2c3038'); bar(at(0, H + 7), at(-11, H + 1.7), 0.08, '#2c3038');
      const [hx, , hz] = at(-10, 0); solid.push(box(3, 3, 3, hx, y + H - 1.2, hz, '#8f959c'), box(2.4, 2.4, 2.4, ...at(2.6, H - 2), WHITE)); const [lx, , lz] = at(24, 0); bar([lx, y + H, lz], [lx, y + 18, lz], 0.07, '#2c3038'); solid.push(box(7, 0.6, 0.6, lx, y + 17.4, lz, '#b5442f'), box(7, 0.6, 0.6, lx, y + 16.6, lz, '#b5442f')); if (night) { glow.line([...at(-12, H + 2.2)], [...at(36, H + 2.2)], 0.4, hot(ORANGE, 2.1), SWEEP); light.add(cx, cz, 30, C(ORANGE), 0.9); }
      // Spoil, pipes and a hut on the free side.
      for (let k = 0; k < 5; k++) { const [px, , pz] = at(-7 - k * 1.4, 0, 8 - k * 4), r = 1.6 + hash('spoil', k) * 1.4; solid.push(tint(new THREE.IcosahedronGeometry(r, 1).scale(1.4, 0.7, 1.2).translate(px, city.height(px, pz) + r * 0.2, pz), night ? '#5a464a' : '#a4754c')); }
      const fence = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 3)); for (let k = 0; k < n; k++) { const m = [(ax + ((bx - ax) * (k + 0.5)) / n), (az + ((bz - az) * (k + 0.5)) / n)], h = city.height(...m); solid.push(box(ax === bx ? 0.14 : (L / n) * 0.9, 0.4, ax === bx ? (L / n) * 0.9 : 0.14, m[0], h + 0.9, m[1], k % 2 ? ORANGE : WHITE), box(0.12, 1.1, 0.12, m[0], h + 0.55, m[1], STEEL)); } }, o = 4; if (pit.exit.axis === 'x') { fence(pit.x0 - o, pit.z0 - o, pit.x0 - o, pit.z1 + o); } else fence(pit.x0, pit.z0 - o, pit.x1, pit.z0 - o);
    } else if (w.kind === 'pier') {
      for (let x = w.x0 + 18; x < w.x1; x += 9) for (const z of [w.z0 + 1, w.z1 - 1]) bar([x, -9, z], [x, w.y + 0.2, z], 0.55, '#6d4b33');
      for (const z of [w.z0 + 0.3, w.z1 - 0.3]) { for (let x = w.x0 + 16; x < w.x1; x += 4) { bar([x, w.y + 0.2, z], [x, w.y + 1.4, z], 0.09, WHITE); if (Math.round((x - w.x0) / 4) % 4 === 0) { bar([x, w.y + 0.2, z], [x, w.y + 5.6, z], 0.12, WHITE); solid.push(tint(new THREE.SphereGeometry(0.42, 8, 6).translate(x, w.y + 5.8, z), '#fff1b8')); } } bar([w.x0 + 16, w.y + 1.4, z], [w.x1, w.y + 1.4, z], 0.08, WHITE); }
    }
  }

  // Jumps: chevrons on the road up to them, cones down their sides, and a banner over the start.
  const named = city.jumps.filter((j) => j.name), cloth = { p: [], uv: [], c: [] }, sign = banners(named);
  for (const j of city.jumps) {
    const { x, z, dx, dz, width } = j, at = (u, v, up) => { const px = x + dx * u - dz * v, pz = z + dz * u + dx * v; return [px, city.support(px, pz, city.height(px, pz)) + up, pz]; }, W = width / 2;
    for (let k = 0; k < 3; k++) { const u = -4 - k * 4.5; for (const s of [-1, 1]) paint.add(at(u, 0, 0.07), at(u - 1.7, 0, 0.07), at(u - 1.7 - W * 0.55, s * W * 0.7, 0.07), at(u - W * 0.55, s * W * 0.7, 0.07), C(k % 2 ? WHITE : ORANGE)); }
    if (!j.hill) for (let k = 0; k < 4; k++) for (const s of [-1, 1]) cones.push([...at(-k * 4.5, s * (W + 0.9 + k * 0.45), 0)]);
    light?.add(x - dx * 6, z - dz * 6, 14, C(ORANGE), 1.1); if (!j.name) continue;
    const { u: gu, v: gv, half: w } = j.gate || { u: -2, v: 0, half: W + 2.2 }, y = Math.max(at(gu, gv - w, 0)[1], at(gu, gv + w, 0)[1]), foot = (s) => at(gu, gv + s * w, 0), hi = y + 9.4, lo = y + 6.9, p = (s, up) => { const f = at(gu, gv + s, 0); return [f[0], up, f[2]]; };
    for (const s of [-1, 1]) { const f = foot(s); bar([f[0], f[1] - 0.5, f[2]], [f[0], hi + 0.3, f[2]], 0.24, k2(s)); for (let n = 0; n < 4; n++) bar([f[0], y + 1 + n * 2, f[2]], [f[0], y + 1.8 + n * 2, f[2]], 0.28, WHITE); }
    // Front reads right for the driver; the back is the same board the other way round.
    const [v0, v1] = sign.uv(j.name), face = (a, b, off) => { const o = [-dx * off, 0, -dz * off], P = (s, up) => p(s, up).map((n, i) => n + o[i]); for (const [s, t, u, v] of [[a, lo, 0, v0], [b, lo, 1, v0], [b, hi, 1, v1], [a, lo, 0, v0], [b, hi, 1, v1], [a, hi, 0, v1]]) { cloth.p.push(...P(s, t)); cloth.uv.push(u, v); } }; face(-w, w, 0.12); face(w, -w, -0.12);
    const loop = [p(-w, lo - 0.1), p(w, lo - 0.1), p(w, hi + 0.1), p(-w, hi + 0.1), p(-w, lo - 0.1)]; glow.path(loop, 0.34, hot(YELLOW, 2.2), night ? BULBS : STEADY);
  }
  if (cloth.p.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(cloth.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(cloth.uv, 2)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: sign.t })); m.frustumCulled = false; group.add(m); } else sign.t.dispose();
  if (cones.length) {
    const g = merge([box(0.9, 0.12, 0.9, 0, 0.06, 0, '#2a2d35'), tint(new THREE.CylinderGeometry(0.08, 0.34, 1.1, 8).translate(0, 0.65, 0), ORANGE), tint(new THREE.CylinderGeometry(0.17, 0.24, 0.26, 8).translate(0, 0.7, 0), WHITE)]), m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true }), cones.length), M = new THREE.Matrix4(); if (light) light.light(m.material); cones.forEach((c, i) => m.setMatrixAt(i, M.makeTranslation(...c))); m.castShadow = true; m.frustumCulled = false; group.add(m);
  }
  if (solid.length) { const m = new THREE.Mesh(merge(solid), lit(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))); m.castShadow = m.receiveShadow = true; group.add(m); }
  if (paint.p.length) { const m = paint.mesh(lit(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))); m.receiveShadow = true; group.add(m); }
  if (glow.p.length) group.add(glow.mesh(time));
  return { group };
}
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), k2 = (s) => (s > 0 ? ORANGE : '#e8612a');
