// What the desert theme adds: open land and mesas instead of the sea, cacti and scrub, pitched roofs, telegraph poles, landmarks.
// Looks only. Everything solid here has its box in city.js; plants, poles and porches are drive-through.
import * as THREE from 'three';
import { box, merge, Quads, tint } from './geo.js';
import { hash } from './look.js';

const C = (h) => new THREE.Color(h), PLAIN = -3;
const pipe = (a, b, h, x, y, z, color, n = 7) => tint(new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), color);
const blob = (r, x, y, z, color, n = 0, sy = 0.7) => tint(new THREE.IcosahedronGeometry(r, n).scale(1, sy, 1).translate(x, y, z), color);
export const TIMBER = ['#8a6243', '#7a5539', '#946c4b', '#6d4b33'];

/** One mesh per kind of plant, copied about by `Street.many`. */
export const PLANTS = {
  saguaro() { const G = '#5d8a55', g = '#6d9a60', arm = (s, y, up) => [box(1.1, 0.42, 0.42, s * 0.7, y, 0, G), pipe(0.24, 0.26, up, s * 1.15, y + up / 2 - 0.2, 0, g, 7), blob(0.25, s * 1.15, y + up - 0.2, 0, g, 0, 1)]; return merge([pipe(0.34, 0.4, 5.2, 0, 2.6, 0, G, 8), blob(0.35, 0, 5.2, 0, g, 0, 1), ...arm(1, 2.3, 2), ...arm(-1, 2.9, 1.5)]); },
  mesquite() { return merge([pipe(0.1, 0.2, 1.9, 0.12, 0.95, 0, '#5c4534', 5), pipe(0.07, 0.12, 1.5, -0.5, 1.9, 0.2, '#5c4534', 5), blob(1.7, 0, 3.1, 0, '#8d9b4e', 1, 0.55), blob(1.2, 1.3, 2.7, 0.5, '#a0ab58', 0, 0.55), blob(1.2, -1.2, 2.9, -0.4, '#7c8b45', 0, 0.55)]); },
  brush() { return merge([blob(0.6, 0, 0.35, 0, '#9a9a62'), blob(0.45, 0.55, 0.28, 0.25, '#aaa56c'), blob(0.4, -0.4, 0.26, -0.35, '#858a55')]); },
  agave() { return merge([...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => tint(new THREE.ConeGeometry(0.13, 1.15, 4).translate(0, 0.5, 0).rotateX(0.75).rotateY(k * Math.PI / 4), k % 2 ? '#7f9f84' : '#6c8d74')), tint(new THREE.ConeGeometry(0.12, 1.2, 4).translate(0, 0.6, 0), '#8fae92')]); },
};

/** Land running out from the edge of the map to a plain that fades into the haze, a ranch fence, and scattered plants. */
export function outskirts(city, col, many) {
  const B = city.bounds, q = new Quads(), cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, rim = [];
  const run = (ax, az, bx, bz) => { const n = 40; for (let k = 0; k < n; k++) rim.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]); };
  run(B.x0, B.z0, B.x1, B.z0); run(B.x1, B.z0, B.x1, B.z1); run(B.x1, B.z1, B.x0, B.z1); run(B.x0, B.z1, B.x0, B.z0);
  const rings = [0, 0.02, 0.07, 0.16, 0.3, 0.55, 1.1, 3], at = (i, t) => {
    const [x, z] = rim[i % rim.length], k = Math.min(1, t / 0.55), ease = k * k * (3 - 2 * k), roll = Math.sin(x * 0.021 + t * 40) * Math.cos(z * 0.017 - t * 31) * 7 * Math.sin(Math.min(1, t / 0.6) * Math.PI);
    return [cx + (x - cx) * (1 + t), city.height(x, z) * (1 - ease) + PLAIN * ease + roll, cz + (z - cz) * (1 + t)];
  };
  for (let i = 0; i < rim.length; i++) for (let k = 0; k < rings.length - 1; k++) q.add(at(i, rings[k]), at(i, rings[k + 1]), at(i + 1, rings[k + 1]), at(i + 1, rings[k]), col.sand, 7);
  // Fence.
  const wood = TIMBER.map(C), F = new Quads(), posts = [];
  const fence = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 5); for (let k = 0; k < n; k++) { const p = (t) => { const x = ax + ((bx - ax) * t) / n, z = az + ((bz - az) * t) / n; return [x, city.height(x, z), z]; }, a = p(k), b = p(k + 1); posts.push(a); for (const h of [0.55, 1.05]) F.add([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], [b[0], b[1] + h - 0.17, b[2]], [a[0], a[1] + h - 0.17, a[2]], wood[(k + (h > 1 ? 2 : 0)) % 4]); } };
  fence(B.x0, B.z0, B.x1, B.z0); fence(B.x1, B.z0, B.x1, B.z1); fence(B.x1, B.z1, B.x0, B.z1); fence(B.x0, B.z1, B.x0, B.z0);
  many(box(0.2, 1.4, 0.2, 0, 0.65, 0, TIMBER[1]), posts, false);
  const spots = { saguaro: [], mesquite: [], brush: [] };
  for (let k = 0; k < 900; k++) { const i = Math.floor(hash('rim', k) * rim.length), t = 0.012 + hash('out', k) ** 2 * 0.3, r = hash('kind', k), [x, y, z] = at(i, t); spots[r < 0.24 ? 'saguaro' : r < 0.4 ? 'mesquite' : 'brush'].push([x, y - 0.35, z, r * 90, 0.8 + hash('size', k) * 0.7]); }
  for (const k in spots) many(PLANTS[k](), spots[k], false);
  return { land: q, fence: F };
}

/** Flat-topped mountains along the horizon. */
export function mesas(fog, sky, near, away) {
  const q = new Quads(), N = 220, far = near ? C(near) : C(fog).lerp(C('#a4604d'), 0.5), pale = away ? C(away) : C(fog).lerp(C(sky), 0.18).lerp(C('#b98a80'), 0.3);
  const step = (v) => { const s = v * 4, f = Math.floor(s), t = Math.min(1, Math.max(0, (s - f - 0.78) / 0.22)); return (f + t) / 4; };          // cliffs and ledges
  const ridge = (r, tall, seed, col) => { const y = (k) => { const a = ((k % N) / N) * Math.PI * 2; return PLAIN + tall * step(Math.max(0, Math.min(1, 0.3 + 0.42 * Math.sin(a * 5 + seed) + 0.3 * Math.sin(a * 11 + seed * 2.3)))) + tall * 0.04 * (1 + Math.sin(a * 41 + seed)); }, p = (k, up) => [Math.cos((k / N) * Math.PI * 2) * r, up, Math.sin((k / N) * Math.PI * 2) * r]; for (let k = 0; k < N; k++) q.add(p(k, PLAIN - 4), p(k + 1, PLAIN - 4), p(k + 1, y(k + 1)), p(k, y(k)), col); };
  ridge(3000, 330, 2, pale); ridge(2600, 210, 5.2, far); return q;
}

/** Pitched tin and shingle roofs for homes and barns. */
export function roofs(city, visual) {
  const list = city.boxes.filter((o) => o.kind === 'home' || o.kind === 'barn'); if (!list.length) return null;
  const s = new THREE.Shape([[-0.5, 0], [0.5, 0], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y))), geo = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ flatShading: true }), list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), tones = ['#a3553c', '#8b6f5c', '#b8a58c', '#7c8583', '#94533f'].map(C), P = new THREE.Vector3(), S = new THREE.Vector3();
  list.forEach((o, i) => { const w = o.x1 - o.x0, d = o.z1 - o.z0, turn = w > d, h = o.kind === 'barn' ? 4.2 : 1.7; M.compose(P.set((o.x0 + o.x1) / 2, o.y1 - 0.02, (o.z0 + o.z1) / 2), Q.setFromAxisAngle(UP, turn ? Math.PI / 2 : 0), S.set((turn ? d : w) + 1.2, h, (turn ? w : d) + 1.2)); mesh.setMatrixAt(i, M); mesh.setColorAt(i, o.kind === 'barn' ? c.set(visual.signPalette[0]).lerp(C('#ffffff'), 0.25) : c.copy(tones[Math.floor(o.tone * tones.length * 0.999)])); });
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}

/** Telegraph poles down the west side of each north-south street, with sagging wires. */
export function wires(city, many) {
  const poles = [], q = new Quads(), black = C('#2c2622'), z0 = city.Z[0].at, z1 = city.Z[city.Z.length - 1].at;
  city.X.forEach((r, i) => {
    if (i % 2 || i === city.strip) return; const x = r.at - r.width / 2 - 1.7, n = Math.round((z1 - z0) / 40), top = (k) => { const z = z0 + 20 + k * 40; return [x, city.height(x, z), z]; };
    if (x < city.bounds.x0 + 2) return;
    for (let k = 0; k < n; k++) { const a = top(k); poles.push(a); if (k === n - 1) continue; const b = top(k + 1); for (const o of [-0.85, 0.85]) { const p = (t, w) => [x + o, a[1] + (b[1] - a[1]) * t + 8.35 - 4 * 0.9 * t * (1 - t) + w, a[2] + (b[2] - a[2]) * t]; for (let s = 0; s < 4; s++) q.add(p(s / 4, 0), p((s + 1) / 4, 0), p((s + 1) / 4, 0.05), p(s / 4, 0.05), black); } }
  });
  many(merge([pipe(0.12, 0.17, 8.8, 0, 4.4, 0, TIMBER[3], 6), box(2.2, 0.16, 0.16, 0, 8.2, 0, TIMBER[1]), ...[-0.85, 0.85].map((x) => box(0.12, 0.2, 0.12, x, 8.36, 0, '#d8d3c4'))]), poles);
  return q;
}

/** Landmarks, each filling the footprint city.js keeps clear for it. Drawn facing the crossing. */
const BUILD = {
  water(w, d, o, add) { const s = 2.6; for (const x of [-s, s]) for (const z of [-s, s]) add(pipe(0.16, 0.22, 12.5, x, 6.2, z, '#5e6469', 6)); for (const y of [4, 8.5]) add(box(s * 2, 0.14, 0.14, 0, y, -s, '#5e6469'), box(s * 2, 0.14, 0.14, 0, y, s, '#5e6469'), box(0.14, 0.14, s * 2, -s, y, 0, '#5e6469'), box(0.14, 0.14, s * 2, s, y, 0, '#5e6469')); add(pipe(0.5, 0.5, 12, 0, 6, 0, '#8d9498', 8), pipe(4.2, 4.2, 5.6, 0, 15.2, 0, '#e9e0cd', 18), pipe(4.26, 4.26, 0.9, 0, 15.2, 0, o.accent, 18), pipe(0.2, 4.5, 2, 0, 19, 0, '#b5583f', 18), pipe(4.7, 4.7, 0.2, 0, 12.3, 0, '#5e6469', 18)); },
  mission(w, d, o, add) {
    const W = '#f4e7cf', T = '#a9553b', K = '#3b2d28', f = d / 2; add(box(w * 0.7, 9, d * 0.8, 0, 4.5, -d * 0.1, W), box(w * 0.72, 0.5, d * 0.8, 0, 9.2, -d * 0.1, T), box(w * 0.7, 3.4, 0.9, 0, 10.4, f - d * 0.1 - 0.45 + 0.02, W), box(w * 0.4, 2.2, 0.9, 0, 13, f - d * 0.1 - 0.43, W), box(1.6, 1.7, 1, 0, 12.6, f - d * 0.1 - 0.42, K));
    for (const s of [-1, 1]) { add(box(4, 13.5, 4, s * w * 0.35, 6.75, f - 4, W), box(4.6, 0.5, 4.6, s * w * 0.35, 13.5, f - 4, T), box(3, 2.6, 3, s * w * 0.35, 15, f - 4, W), box(1.2, 1.7, 3.1, s * w * 0.35, 15, f - 4, K), pipe(0.1, 2.3, 2, s * w * 0.35, 17.3, f - 4, T, 10)); }
    add(box(3, 4.4, 0.5, 0, 2.2, f - d * 0.1 + 0.05, '#6d4b33'), pipe(1.5, 1.5, 0.5, 0, 0, 0, '#6d4b33', 14).rotateX(Math.PI / 2).translate(0, 4.4, f - d * 0.1 + 0.05), box(0.22, 2.4, 0.22, 0, 15.2, f - d * 0.1 - 0.45, K), box(1.3, 0.22, 0.22, 0, 15.6, f - d * 0.1 - 0.45, K));
  },
  court(w, d, o, add) {
    const B = '#b0593f', S = '#efe2c8', G = '#39475a'; add(box(w * 0.92, 10, d * 0.8, 0, 5.4, -d * 0.06, B), box(w * 0.96, 0.9, d * 0.84, 0, 0.45, -d * 0.06, S), box(w * 0.98, 0.7, d * 0.86, 0, 10.7, -d * 0.06, S), tint(new THREE.ConeGeometry(w * 0.6, 4.5, 4).rotateY(Math.PI / 4).scale(1, 1, 0.88).translate(0, 13.2, -d * 0.06), '#6f6a68'));
    for (let k = -3; k <= 3; k++) for (const y of [3.4, 7.8]) if (k || y > 4) { add(box(1.3, 2.4, 0.2, k * 3, y, d * 0.34 + 0.05, G), box(1.7, 0.3, 0.3, k * 3, y + 1.4, d * 0.34 + 0.05, S)); add(box(0.2, 2.4, 1.3, w * 0.46 + 0.05, y, -d * 0.06 + k * 2.6, G), box(0.2, 2.4, 1.3, -w * 0.46 - 0.05, y, -d * 0.06 + k * 2.6, G)); }
    for (const x of [-3, -1.1, 1.1, 3]) add(pipe(0.3, 0.34, 5, x, 3, d * 0.34 + 2.4, S, 10)); add(box(8, 0.7, 3.2, 0, 5.8, d * 0.34 + 1.5, S), box(8, 0.6, 3.6, 0, 0.3, d * 0.34 + 1.7, S), box(2.2, 3.6, 0.2, 0, 2.6, d * 0.34 + 0.1, '#5b3a2a'));
    add(box(5, 9, 5, 0, 17, -d * 0.06, S), box(5.6, 0.6, 5.6, 0, 21.4, -d * 0.06, B), box(3.6, 2.6, 3.6, 0, 23, -d * 0.06, S), tint(new THREE.ConeGeometry(3.2, 4.6, 4).rotateY(Math.PI / 4).translate(0, 26.4, -d * 0.06), '#6f6a68'));
    for (let k = 0; k < 4; k++) { const face = [tint(new THREE.CircleGeometry(1.75, 24).translate(0, 0, 2.54), '#2a2622'), tint(new THREE.CircleGeometry(1.55, 24).translate(0, 0, 2.56), '#fffbe9'), box(0.16, 1.2, 0.03, 0, 0.5, 2.58, '#2a2622'), box(0.95, 0.16, 0.03, 0.4, 0, 2.58, '#2a2622')]; for (const g of face) add(g.rotateY((k * Math.PI) / 2).translate(0, 18.7, -d * 0.06)); }
  },
  windmill(w, d, o, add) {
    const T = '#857a6c', x = w * 0.3; for (const a of [-1, 1]) for (const b of [-1, 1]) add(tint(new THREE.CylinderGeometry(0.07, 0.1, 11.4, 5).rotateZ(a * 0.13).rotateX(-b * 0.13).translate(x + a * 0.85, 5.6, b * 0.85), T)); for (const y of [2.5, 5.5, 8.5]) { const s = 1.65 - y * 0.13; add(box(s * 2, 0.1, 0.1, x, y, s, T), box(s * 2, 0.1, 0.1, x, y, -s, T), box(0.1, 0.1, s * 2, x + s, y, 0, T), box(0.1, 0.1, s * 2, x - s, y, 0, T)); }
    for (let k = 0; k < 14; k++) add(tint(new THREE.BoxGeometry(0.52, 1.7, 0.05).rotateY(0.45).translate(0, 1.35, 0).rotateZ((k / 14) * Math.PI * 2).translate(x, 11.8, 0.75), k % 7 ? '#dcd8cd' : '#b5442f')); add(box(0.1, 0.1, 3.4, x, 11.8, -0.9, T), box(0.06, 1.3, 1.6, x, 11.8, -2.9, '#b5442f'));
    add(pipe(2.6, 2.6, 5, -w * 0.28, 2.5, 0, '#b9b3a6', 16), pipe(0.2, 2.8, 1.7, -w * 0.28, 5.8, 0, '#8d8a84', 16), pipe(1.5, 1.6, 0.7, x, 0.35, 3, '#7d8488', 14));
  },
  diner(w, d, o, add) {
    const S = '#d5dbdd', R = o.accent; add(box(w * 0.94, 3.8, d * 0.8, 0, 1.9, 0, S), box(w * 0.98, 0.35, d * 0.9, 0, 3.9, 0, '#fffaf0'), box(w * 0.95, 0.4, d * 0.81, 0, 1, 0, R), box(w * 0.95, 0.16, d * 0.81, 0, 3.4, 0, R), box(w * 0.8, 1.35, d * 0.82, 0, 2.3, 0, '#273846'), box(1.6, 2.8, d * 0.84, 0, 1.5, 0, '#8c2f28'), box(w * 0.97, 0.5, d * 0.83, 0, 0.25, 0, '#77797c'));
    for (let k = -4; k <= 4; k++) if (k) add(box(0.18, 1.4, d * 0.83, k * w * 0.088, 2.3, 0, S)); const x = w * 0.36; add(box(0.3, 9, 0.3, x, 4.5, d * 0.36, '#4b4f54'), box(5, 2.4, 0.5, x, 9, d * 0.36, R), box(4.6, 2, 0.56, x, 9, d * 0.36, '#fff4dc'), tint(new THREE.ConeGeometry(1.1, 2.2, 3).rotateZ(Math.PI).rotateY(0).scale(1, 1, 0.3).translate(x, 6.9, d * 0.36), '#c8372d')); for (const y of [9.4, 8.7]) add(box(y > 9 ? 3.4 : 2.4, 0.32, 0.62, x, y, d * 0.36, '#2a2622'));
  },
};
export function landmarks(city, visual) {
  const parts = [];
  for (const l of city.landmarks) {
    const x = (l.x0 + l.x1) / 2, z = (l.z0 + l.z1) / 2, y = Math.min(city.height(l.x0, l.z0), city.height(l.x1, l.z0), city.height(l.x0, l.z1), city.height(l.x1, l.z1)), own = [];
    BUILD[l.kind](l.x1 - l.x0, l.z1 - l.z0, visual, (...g) => own.push(...g)); own.push(box(l.x1 - l.x0, 2.4, l.z1 - l.z0, 0, -1.19, 0, '#cbb294'));
    const g = merge(own.map((p) => (p.index ? p.toNonIndexed() : p))); if (l.sz > 0) g.rotateY(Math.PI); parts.push(g.translate(x, y + 0.02, z));      // the front is +z; l.sz > 0 means the crossing is on the -z side
  }
  if (!parts.length) return null;
  const m = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })); m.castShadow = m.receiveShadow = true; return m;
}
