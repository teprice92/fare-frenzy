// What the bay theme adds to a coast: fronts for the rows of houses, the great bridge, the street of hairpins, rails in the road,
// and out on the water the rock, the piers, the boats, fog and gulls. Looks only; the shapes you can touch are in city.js and features.js.
import * as THREE from 'three';
import { ZIG } from './features.js';
import { box, merge, Quads, tint } from './geo.js';
import { hash } from './look.js';

const C = (h) => new THREE.Color(h), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), TAU = Math.PI * 2;
const ORANGE = '#e2532e', DEEP = '#b93f22', TRIM = '#fff6e6', GLASS = '#2f4552', GOLD = '#e8b23e', both = (f) => [-1, 1].flatMap(f);
/** Which way each side of a block looks, as a turn about y from +z. */
const LOOKS = { s: 0, e: Math.PI / 2, n: Math.PI, w: -Math.PI / 2 };

/** One shape in many places and colours, split into patches of the map so that what is behind the camera costs nothing. Items: { x, y, z, yaw, sx, sy, sz, c }. */
function scatter(group, geo, mat, list, { patch = 400, cast = false } = {}) {
  const near = new Map(); for (const o of list) { const k = `${Math.floor(o.x / patch)},${Math.floor(o.z / patch)}`; if (!near.has(k)) near.set(k, []); near.get(k).push(o); } if (!list.length) geo.dispose();
  for (const l of near.values()) { const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((o, i) => { m.setMatrixAt(i, M.compose(P.set(o.x, o.y, o.z), Q.setFromAxisAngle(UP, o.yaw || 0), S.set(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1))); m.setColorAt(i, o.c); }); m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); group.add(m); }
}

/** Fronts hang from the roof line, which is level; doors stand on the street, which is not. Walls are white here and take the colour of the house. */
const FRONTS = {
  /** A square bay, two floors of it, under a bracketed cornice. */
  square: () => merge([box(4.6, 6.4, 1.1, -1.9, -4.1, 0.55, '#ffffff'), ...[-2.4, -5.6].flatMap((y) => [box(1.55, 2, 0.1, -2.85, y, 1.12, GLASS), box(1.55, 2, 0.1, -0.95, y, 1.12, GLASS), box(4.9, 0.22, 1.35, -1.9, y - 1.25, 0.6, TRIM), box(1.5, 2, 0.1, 2.7, y, 0.05, GLASS), box(1.9, 0.2, 0.3, 2.7, y + 1.1, 0.1, TRIM)]), box(9.5, 0.5, 1.6, 0, -0.1, 0.5, TRIM), ...[-4, -2, 0, 2, 4].map((x) => box(0.3, 0.6, 0.9, x, -0.6, 0.4, TRIM))]),
  /** A bay with slanted cheeks, and a gable with a round window over it. */
  gabled: () => { const g = (pts, d, x, y, z) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: d, bevelEnabled: false }).translate(x, y, z); return merge([tint(g([[-4.75, 0], [4.75, 0], [0, 4.2]], 14, 0, 0, -14), '#ffffff'), tint(g([[-2.5, 0], [2.5, 0], [1.5, 1.3], [-1.5, 1.3]], 6.2, 0, 0, 0).rotateX(Math.PI / 2).translate(-1.7, -0.9, 0), '#ffffff'), ...both((s) => [box(0.34, 6.1, 0.34, s * 2.3, 2.1, 0.14, TRIM).rotateZ(0)].map((b) => b.translate(-s * 2.3, -2.1, 0).rotateZ(s * 0.849).translate(s * 2.38, 2.15, 0))), box(9.5, 0.34, 0.5, 0, -0.1, 0.15, TRIM), tint(new THREE.CircleGeometry(0.75, 14).translate(0, 1.6, 0.06), GLASS), ...[-2.6, -5.7].flatMap((y) => [box(2.5, 1.9, 0.1, -1.7, y, 1.3, GLASS), box(0.16, 1.9, 0.14, -1.7, y, 1.33, TRIM), box(3.4, 0.2, 1.5, -1.7, y - 1.2, 0.72, TRIM), box(1.5, 1.9, 0.1, 2.7, y, 0.05, GLASS)])]); },
  /** A flat front with a stepped top and a balcony. */
  stepped: () => merge([box(5.4, 1.9, 0.6, 0, 0.9, -0.2, '#ffffff'), box(5.8, 0.26, 0.9, 0, 1.9, -0.1, TRIM), box(9.5, 0.4, 0.9, 0, -0.1, 0.1, TRIM), ...[-2.6, 2.6].flatMap((x) => [-2.4, -5.6].flatMap((y) => [box(1.7, 2, 0.1, x, y, 0.05, GLASS), box(2.1, 0.22, 0.34, x, y + 1.1, 0.12, TRIM)])), box(4, 0.2, 1.2, 0, -3.9, 0.6, TRIM), box(4, 0.9, 0.1, 0, -3.4, 1.16, '#2f3a42'), box(1.5, 2.4, 0.1, 0, -2.6, 0.05, GLASS)]),
};
/** Garage, steps and front door. They reach below the ground: most of these stand on a slope. */
const porch = () => merge([box(3.1, 5, 0.16, -2.3, 0, 0.05, '#efe6d6'), ...[0.5, 1.1, 1.7].map((y) => box(2.7, 0.08, 0.04, -2.3, y, 0.15, '#b9ae9c')), box(3.5, 0.3, 0.4, -2.3, 2.6, 0.12, TRIM), box(1.3, 5.4, 0.14, 2.4, 0.9, 0.06, '#ffffff'), box(0.8, 0.8, 0.06, 2.4, 2.8, 0.16, '#ffdf9a'), box(1.9, 0.26, 0.9, 2.4, 3.75, 0.4, TRIM), ...[0, 1, 2].map((k) => box(1.9, 4 + k * 0.32, 0.5, 2.4, -2 + k * 0.16, 1.5 - k * 0.48, '#c9bda8'))]);

function houses(city, visual, group, mat) {
  const walls = visual.buildingPalette.map(C), doors = ['#b5473a', '#2f6f73', '#3d5c94', '#7a4b86', '#c98a2e', '#4d7f55'].map(C), sets = { square: [], gabled: [], stepped: [] }, steps = [], names = Object.keys(sets);
  for (const o of city.boxes) {
    if (!o.row) continue; const yaw = LOOKS[o.row], along = o.row === 'n' || o.row === 's', w = along ? o.x1 - o.x0 : o.z1 - o.z0, x = along ? (o.x0 + o.x1) / 2 : o.row === 'e' ? o.x1 : o.x0, z = along ? (o.row === 's' ? o.z1 : o.z0) : (o.z0 + o.z1) / 2, r = hash('house', Math.round(x * 3 + z * 7)), y = city.height(x + Math.sin(yaw) * 0.8, z + Math.cos(yaw) * 0.8);
    const c = walls[Math.floor(o.tone * walls.length * 0.999)].clone().multiplyScalar(0.9 + ((o.tone * 37) % 1) * 0.16), k = w / 9.6; sets[names[Math.floor(r * 2.999)]].push({ x, y: o.y1, z, yaw, sx: k, c }); steps.push({ x, y, z, yaw, sx: k, c: doors[Math.floor(r * 97) % doors.length] });
  }
  for (const k of names) scatter(group, FRONTS[k](), mat, sets[k]); scatter(group, porch(), mat, steps);
}

/** Two towers, two cables, and a headland at the far end. */
function bridge(w, city, solid, flat) {
  const { F, W, y, g, land, END, h, rails, towers } = w, at = (u, v, up) => { const [x, z] = F.at(u, v); return [x, up, z]; }, [dx] = F.way, slab = (u0, u1, v0, v1, y0, y1, c) => { const r = F.rect(u0, u1, v0, v1); solid.push(box(r.x1 - r.x0, y1 - y0, r.z1 - r.z0, (r.x0 + r.x1) / 2, (y0 + y1) / 2, (r.z0 + r.z1) / 2, c)); };
  const bar = (a, b, t, c, n = 6) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); solid.push(tint(new THREE.CylinderGeometry(t, t, L, n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), c)); };
  const TOP = y + 52, lane = (u0, u1, v0, v1, c, up = 0.05) => flat.add(at(u0, v0, h(u0) + up), at(u0, v1, h(u0) + up), at(u1, v1, h(u1) + up), at(u1, v0, h(u1) + up), C(c), 1);
  // The deck and its truss, the road on it, and its lines.
  slab(78, 270, -W - 0.6, W + 0.6, y - 1.8, y, DEEP); for (let u = 78; u < 270; u += 8) for (const s of [-1, 1]) { bar(at(u, s * W, y - 1.6), at(u + 4, s * W, y - 5), 0.25, ORANGE, 4); bar(at(u + 4, s * W, y - 5), at(u + 8, s * W, y - 1.6), 0.25, ORANGE, 4); bar(at(u, s * W, y - 5), at(u + 8, s * W, y - 5), 0.3, ORANGE, 4); }
  for (let u = 0; u < END; u += 6) { const b = Math.min(END, u + 6); lane(u, b, -W, W, '#3b4150'); if (u % 12 === 0) { lane(u, b, -0.34, -0.14, '#ffc021', 0.09); lane(u, b, 0.14, 0.34, '#ffc021', 0.09); } for (const s of [-1, 1]) lane(u, b, s * (W - 0.7) - 0.09, s * (W - 0.7) + 0.09, TRIM, 0.09); if (u % 18 === 0) for (const s of [-1, 1]) lane(u, b, s * 5 - 0.1, s * 5 + 0.1, TRIM, 0.09); }
  for (const r of rails) { const long = Math.max(r.x1 - r.x0, r.z1 - r.z0); solid.push(box(r.x1 - r.x0, 0.3, r.z1 - r.z0, (r.x0 + r.x1) / 2, r.y1 - 0.15, (r.z0 + r.z1) / 2, ORANGE), box(r.x1 - r.x0, 0.2, r.z1 - r.z0, (r.x0 + r.x1) / 2, r.y1 - 0.75, (r.z0 + r.z1) / 2, DEEP)); for (let k = 0; k < long; k += 3) solid.push(box(0.3, 1.3, 0.3, r.x1 - r.x0 > 1 ? r.x0 + k : (r.x0 + r.x1) / 2, r.y1 - 0.65, r.z1 - r.z0 > 1 ? r.z0 + k : (r.z0 + r.z1) / 2, DEEP)); }
  // Towers stand clear of the road: two legs that step in as they climb, tied by five beams.
  for (const u of towers) { slab(u - 7, u + 7, -W - 6, W + 6, -9, -1, '#d9c8ad'); for (const s of [-1, 1]) for (const [a, b, t] of [[-4, y + 18, 3.4], [y + 18, y + 36, 2.9], [y + 36, TOP, 2.4]]) slab(u - t / 1.6, u + t / 1.6, s * (W + 2.6) - t / 2, s * (W + 2.6) + t / 2, a, b, ORANGE); for (const [q, t] of [[y - 4, 3], [y + 13, 3], [y + 27, 2.6], [y + 39, 2.2], [TOP - 1.5, 2.4]]) { slab(u - 1.4, u + 1.4, -W - 2.6, W + 2.6, q - t / 2, q + t / 2, ORANGE); slab(u - 1.6, u + 1.6, -W - 1, W + 1, q - 0.3, q + 0.3, DEEP); } for (const s of [-1, 1]) solid.push(tint(new THREE.SphereGeometry(0.9, 10, 7).translate(...at(u, s * (W + 2.6), TOP + 0.6)), '#ff9a6a')); }
  const [a, b] = towers, line = (u) => (u < a ? g + 3 + (TOP - g - 3) * (Math.max(0, u - 20) / (a - 20)) ** 1.5 : u > b ? land + 3 + (TOP - land - 3) * (Math.max(0, END + 8 - u) / (END + 8 - b)) ** 1.5 : y + 5 + (TOP - y - 5) * ((2 * (u - a)) / (b - a) - 1) ** 2);
  for (const s of [-1, 1]) { const v = s * (W + 1.4), step = 6; for (let u = 20; u < END + 8; u += step) { const e = Math.min(END + 8, u + step); bar(at(u, v, line(u)), at(e, v, line(e)), 0.5, ORANGE, 7); const foot = u > 78 && u < 270 ? y : u < END ? h(u) : land; if (u > 32 && u < END && line(u) - foot > 1.5 && !towers.some((t) => Math.abs(t - u) < 2)) bar(at(u, v, foot), at(u, v, line(u)), 0.09, '#f2a27f', 4); } }
  // The headland: rock to the water, grass, and a loop to turn round in.
  const r = F.rect(END, 432, -58, 58), cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2; solid.push(box(r.x1 - r.x0, land + 9, r.z1 - r.z0, cx, (land - 9) / 2 - 0.02, cz, '#a78f6e')); flat.add([r.x0, land, r.z0], [r.x0, land, r.z1], [r.x1, land, r.z1], [r.x1, land, r.z0], C('#87a95f'), 5);
  const disc = (r0, r1, c, up, a0 = 0, a1 = TAU) => { const n = 40; for (let k = 0; k < n; k++) { const p = (i, q) => { const t = a0 + ((a1 - a0) * i) / n; return at(END + 51 + Math.cos(t) * q, Math.sin(t) * q, land + up); }; flat.add(p(k, r0), p(k, r1), p(k + 1, r1), p(k + 1, r0), C(c), 1); } };
  flat.add(at(END, -W, land + 0.04), at(END, W, land + 0.04), at(END + 30, W, land + 0.04), at(END + 30, -W, land + 0.04), C('#3b4150'), 1); disc(14, 40, '#3b4150', 0.05); disc(26.8, 27.2, '#ffc021', 0.09); disc(0, 14, '#f0d9a6', 0.06); disc(13.4, 14, TRIM, 0.09);
  solid.push(tint(new THREE.CylinderGeometry(3, 3.6, 1.2, 18).translate(...at(END + 51, 0, land + 0.6)), '#d9c8ad'), tint(new THREE.ConeGeometry(1.1, 7, 4).translate(...at(END + 51, 0, land + 4.6)), TRIM));
  for (let k = 0; k < 46; k++) { const t = hash('rock', k) * TAU, q = 50 + hash('rock', k + 90) * 14, p = at(END + 51 + Math.cos(t) * q * 0.94, Math.sin(t) * q, 0), s = 3 + hash('rock', k + 50) * 5; solid.push(tint(new THREE.IcosahedronGeometry(s, 0).scale(1, 0.8, 1).translate(p[0], -5, p[2]), k % 2 ? '#8f7a5f' : '#9d876a')); }
  for (let k = 0; k < 26; k++) { const t = (k / 26) * TAU, q = 46 + hash('tree', k) * 7, u = END + 51 + Math.cos(t) * q, v = Math.sin(t) * q; if (u > 428 || u < END + 4 || Math.abs(v) > 55 || (Math.abs(v) < 16 && u < END + 40)) continue; const p = at(u, v, land), s = 0.8 + hash('tree', k + 40) * 0.6; solid.push(tint(new THREE.CylinderGeometry(0.2, 0.34, 3 * s, 6).translate(p[0], land + 1.5 * s, p[2]), '#6d5138'), tint(new THREE.IcosahedronGeometry(2.4 * s, 1).scale(1.5, 0.62, 1.2).translate(p[0] + 0.8, land + 3.8 * s, p[2]), k % 2 ? '#4d7d4a' : '#5a8c4f')); }
}

/** Brick underfoot between the beds, and flowers on top of every hedge. */
function lombard(w, city, flat, flowers) {
  const { F, end } = w, { side } = ZIG, q = (u0, u1, v0, v1, c, up, kind) => { const p = (u, v) => { const [x, z] = F.at(u, v); return [x, city.height(x, z) + up, z]; }; flat.add(p(u0, v0), p(u0, v1), p(u1, v1), p(u1, v0), C(c), kind); };
  for (let u = 0, k = 0; u < F.L - 0.01; u += 3.5, k++) { const e = Math.min(F.L, u + 3.5), on = u >= ZIG.start - 2 && u < end, s = on ? side : 16; for (let v = -s, n = 0; v < s - 0.01; v += s / 8, n++) q(u, e, v, v + s / 8, (k + n) % 2 ? '#b9604a' : '#c56d53', 0.07, 2); }
  for (const b of city.beds) { const wide = b.x1 - b.x0, deep = b.z1 - b.z0, n = Math.round(wide * deep * 0.16); for (let k = 0; k < n; k++) { const x = b.x0 + hash('fx', k + Math.round(b.x0 * 7 + b.z0)) * wide, z = b.z0 + hash('fz', k + Math.round(b.z0 * 5 + b.x0)) * deep, r = hash('fc', k); flowers.push({ x, y: b.y1 + 0.12, z, sx: 0.8 + r * 0.7, sy: 0.8 + r * 0.5, sz: 0.8 + r * 0.7, c: C(['#ff7fb4', '#ffffff', '#c47be8', '#ff9a5a', '#ffd95a', '#f2557f'][Math.floor(r * 5.99)]) }); } }
}

/** Rails, and the slot the cable runs in. */
function rails(city, flat) {
  for (const t of city.tracks) {
    const L = Math.hypot(t.to.x - t.from.x, t.to.z - t.from.z), ux = (t.to.x - t.from.x) / L, uz = (t.to.z - t.from.z) / L, out = t.kind === 'cable' ? 1.6 : 2.2, p = (s, o) => { const x = t.from.x + ux * s - uz * o, z = t.from.z + uz * s + ux * o; return [x, city.height(x, z) + 0.085, z]; }, strip = (s, e, o, w, c) => flat.add(p(s, o - w), p(s, o + w), p(e, o + w), p(e, o - w), C(c), 3);
    for (let s = 0; s < L; s += 7) { const e = Math.min(L, s + 7); for (const d of [-1, 1]) { strip(s, e, d * out, 1, '#4a4f5c'); for (const g of [-0.62, 0.62]) strip(s, e, d * out + g, 0.07, '#c3c9d2'); if (t.kind === 'cable') strip(s, e, d * out, 0.06, '#191b22'); } }
  }
}

/** Sheds on piers along the east shore, the rock and its old prison to the north, and sails between. Nothing here can be reached. */
function water(city, solid) {
  const B = city.bounds, put = (...a) => solid.push(box(...a));
  for (let k = 0; k < 6; k++) { const z = -560 + k * 190, x = B.x1 + 50, c = ['#e9dcc2', '#dfe6e3', '#f0d3bd'][k % 3]; put(92, 1.6, 34, x, -0.9, z, '#8c8375'); for (let n = 0; n < 7; n++) for (const s of [-15, 15]) put(1.2, 9, 1.2, x - 40 + n * 13, -5, z + s, '#6b5c48'); put(78, 8, 24, x + 3, 4, z, c); solid.push(tint(new THREE.CylinderGeometry(12.4, 12.4, 78, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(0).scale(1, 0.34, 1).translate(x + 3, 8, z), '#7d8d8c')); put(3, 13, 27, x - 37, 6.5, z, c); put(3.4, 1, 28, x - 37, 13.2, z, TRIM); put(0.5, 7, 9, x - 38.7, 3.5, z, '#3f5660'); put(0.5, 2.4, 12, x - 38.8, 9.6, z, ['#8c2f24', '#1f5a5e', '#274b7d'][k % 3]); }
  const X = 430, Z = -1390, rock = (x, z, r, h, c) => solid.push(tint(new THREE.IcosahedronGeometry(1, 2).scale(r, h, r * 0.62).translate(X + x, -6, Z + z), c)); rock(0, 0, 130, 30, '#94805f'); rock(-56, 8, 74, 26, '#a08b69'); rock(66, -4, 76, 21, '#8a7657'); rock(0, -6, 104, 32, '#7f9560');
  put(96, 15, 20, X + 6, 29, Z, '#e6dcc4'); put(98, 1.4, 22, X + 6, 37, Z, '#b9ab8e'); for (let n = 0; n < 15; n++) for (const y of [25, 31]) put(3, 3.4, 0.6, X - 36 + n * 6, y, Z + 10.2, '#4c5a5c'); put(20, 8, 16, X - 34, 40, Z, '#d8ccb0'); put(46, 9, 15, X - 70, 20, Z + 14, '#ded2b8'); put(30, 8, 13, X + 78, 15, Z + 8, '#d5c7aa');
  solid.push(tint(new THREE.CylinderGeometry(2.6, 3.8, 34, 12).translate(X - 52, 36, Z + 4), '#fff6e6'), tint(new THREE.CylinderGeometry(3, 3, 3.4, 12).translate(X - 52, 54, Z + 4), '#ffdf8a'), tint(new THREE.ConeGeometry(3.8, 3.4, 12).translate(X - 52, 57.4, Z + 4), ORANGE), tint(new THREE.CylinderGeometry(4.4, 3, 6, 10).translate(X + 88, 36, Z), '#9fb0ae')); for (const s of [-1, 1]) for (const e of [-1, 1]) put(0.7, 20, 0.7, X + 88 + s * 3, 24, Z + e * 3, '#7f8e8c');
}
const boat = () => merge([tint(new THREE.CapsuleGeometry(1.5, 7, 3, 8).rotateX(Math.PI / 2).scale(1, 0.6, 1).translate(0, 0.2, 0), '#ffffff'), tint(new THREE.CylinderGeometry(0.12, 0.12, 14, 5).translate(0, 7.4, 0.6), '#8a6a44'), tint(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(5, 0), new THREE.Vector2(0, 12)]), { depth: 0.08, bevelEnabled: false }).rotateY(Math.PI / 2).translate(0, 2, 0.3), '#fffaf0'), tint(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-3.4, 0), new THREE.Vector2(0, 9.5)]), { depth: 0.08, bevelEnabled: false }).rotateY(Math.PI / 2).translate(0, 2, 1), '#ffe2c4')]);

/** Banks of fog: a few big soft cards that always face the camera and thin out before it gets inside one. One draw call, no depth written. */
export const BANKS = 20;
function fog(city, time, haze, sun) {
  const B = city.bounds, geo = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(1, 1); geo.index = plane.index; for (const k of ['position', 'uv']) geo.setAttribute(k, plane.attributes[k]); geo.instanceCount = BANKS;
  const at = new Float32Array(BANKS * 3), size = new Float32Array(BANKS * 3); for (let i = 0; i < BANKS; i++) { const r = (k) => hash('fog', i * 7 + k), zone = i % 4, [x, y, z, w, h] = zone === 0 ? [-395 + (r(1) - 0.5) * 340, 6 + r(2) * 10, B.z0 - 120 - r(3) * 260, 330 + r(4) * 120, 42 + r(5) * 16] : zone === 1 ? [B.x0 - 40 - r(1) * 260, 24 + r(2) * 26, (r(3) - 0.5) * 1500, 420 + r(4) * 160, 84 + r(5) * 40] : zone === 2 ? [(r(1) - 0.3) * 1500, 2 + r(2) * 8, B.z0 - 260 - r(3) * 420, 460 + r(4) * 200, 50 + r(5) * 26] : [B.x0 + 60 + r(1) * 520, 30 + r(2) * 24, -260 + r(3) * 980, 260 + r(4) * 120, 34 + r(5) * 16]; at.set([x, y, z], i * 3); size.set([w, h, r(6) * 40], i * 3); }
  geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 3)); geo.setAttribute('aSize', new THREE.InstancedBufferAttribute(size, 3));
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: time, uHaze: haze, uSun: { value: C(sun) } },
    vertexShader: `attribute vec3 aAt, aSize; uniform float uTime; varying vec2 vUv; varying float vFade, vSeed; void main() { vUv = uv; vSeed = aSize.z; vec3 c = aAt; c.x += sin(uTime * .021 + aSize.z) * 70.; c.z += cos(uTime * .017 + aSize.z * 1.7) * 40.; vec3 to = cameraPosition - c; float d = length(to); vec3 right = normalize(vec3(to.z, 0., -to.x)); vFade = smoothstep(70., 260., d) * (1. - smoothstep(1500., 2300., d)); vec3 p = c + right * position.x * aSize.x + vec3(0., position.y * aSize.y, 0.); gl_Position = vFade < .01 ? vec4(2., 2., 2., 1.) : projectionMatrix * viewMatrix * vec4(p, 1.); }`,
    fragmentShader: `varying vec2 vUv; varying float vFade, vSeed; uniform float uTime; uniform vec3 uHaze, uSun; float r(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(r(i), r(i + vec2(1., 0.)), f.x), mix(r(i + vec2(0., 1.)), r(i + 1.), f.x), f.y); }
      void main() { vec2 q = vUv * 2. - 1.; float edge = (1. - smoothstep(.45, 1., abs(q.x))) * smoothstep(-1., -.5, q.y); vec2 p = vec2(vUv.x * 7. + vSeed - uTime * .035, vUv.y * 2.2 + vSeed); float w = n(p) * .62 + n(p * 2.6 + uTime * .03) * .38, top = smoothstep(.0, .55, w * 1.25 + .25 - vUv.y); float a = edge * top * (.45 + .55 * w) * vFade * .62; if (a < .01) discard; gl_FragColor = vec4(mix(uHaze * .96, vec3(1.02, .99, .95) * mix(vec3(1.), uSun, .25), smoothstep(.1, .9, vUv.y + w * .3)), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); m.frustumCulled = false; m.renderOrder = 7; return m;
}

/** Gulls that circle the shore, moved and flapped on the graphics card. */
function gulls(city, time) {
  const n = 44, B = city.bounds, p = [], c = [], tri = (a, b, d, col) => { for (const v of [a, b, d]) { p.push(...v); c.push(...C(col).toArray()); } };
  for (const s of [-1, 1]) { tri([0, 0, 0.35], [0, 0, -0.35], [s * 1.1, 0, 0.1], '#ffffff'); tri([s * 1.1, 0, 0.1], [0, 0, -0.35], [s * 2.1, 0, -0.35], '#aab4bd'); tri([0, 0.12, 0.9], [s * 0.2, 0, 0], [0, -0.1, -0.9], '#ffffff'); } tri([-0.08, 0.1, 0.88], [0.08, 0.1, 0.88], [0, 0.04, 1.2], '#f2a23a');
  const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); geo.instanceCount = n;
  const a = new Float32Array(n * 4), b = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const r = (k) => hash('gull', i * 5 + k), [x, z] = i % 3 === 0 ? [-395 + (r(1) - 0.5) * 160, B.z0 - 60 - r(2) * 200] : i % 3 === 1 ? [(r(1) - 0.3) * 1300, B.z0 + 20 - r(2) * 70] : [B.x1 + 20 - r(2) * 40, (r(1) - 0.5) * 1500]; a.set([x, 13 + r(3) * 26, z, 10 + r(4) * 26], i * 4); b.set([r(5) * TAU, (r(6) < 0.5 ? -1 : 1) * (0.25 + r(7) * 0.25), 5 + r(8) * 3], i * 3); }
  geo.setAttribute('aAt', new THREE.InstancedBufferAttribute(a, 4)); geo.setAttribute('aFly', new THREE.InstancedBufferAttribute(b, 3));
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: time }, vertexShader: `attribute vec4 aAt; attribute vec3 aFly, color; uniform float uTime; varying vec3 vC; void main() { vC = color; float t = uTime * aFly.y + aFly.x, s = sign(aFly.y), glide = smoothstep(-.2, .5, sin(uTime * .6 + aFly.x * 3.)); vec3 p = position; p.y += abs(p.x) * (.18 + .55 * sin(uTime * aFly.z + aFly.x) * glide); p.y += p.x * .35 * s; float y = -t - (s > 0. ? 0. : 3.14159); vec3 w = vec3(cos(t) * aAt.w, sin(t * 1.7) * 2.5, sin(t) * aAt.w) + aAt.xyz; vec2 f = vec2(-sin(t), cos(t)) * s; w += vec3(f.y * p.x + f.x * p.z, p.y, -f.x * p.x + f.y * p.z); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, fragmentShader: 'varying vec3 vC; void main() { gl_FragColor = vec4(vC, 1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); m.frustumCulled = false; return m;
}

/** @param ground makes the material of cityView's streets, for what lies flat on them */
export function bayView(city, visual, { time, haze, ground }) {
  const group = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), solid = [], flat = new Quads(), flowers = [];
  houses(city, visual, group, mat); rails(city, flat); water(city, solid);
  for (const w of city.works) { if (w.kind === 'bridge') bridge(w, city, solid, flat); else if (w.kind === 'lombard') lombard(w, city, flat, flowers); }
  if (city.beds.length) { scatter(group, tint(new THREE.BoxGeometry(1, 1, 1), '#ffffff'), mat, city.beds.map((b, i) => ({ x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2, z: (b.z0 + b.z1) / 2, sx: b.x1 - b.x0, sy: b.y1 - b.y0, sz: b.z1 - b.z0, c: C(i % 2 ? '#4f8a47' : '#5a9650') })), { cast: true }); scatter(group, tint(new THREE.IcosahedronGeometry(0.42, 0), '#ffffff'), mat, flowers); }
  const sails = []; for (let i = 0; i < 15; i++) { const r = (k) => hash('sail', i * 3 + k), east = i % 3 === 0; sails.push({ x: east ? city.bounds.x1 + 170 + r(1) * 380 : -180 + r(1) * 950, y: -4.6, z: east ? -700 + r(2) * 1300 : city.bounds.z0 - 90 - r(2) * 330, yaw: r(1) * 40, c: C(['#ffffff', '#ffe9d2', '#e3f0f2'][i % 3]) }); } scatter(group, boat(), mat, sails, { patch: 900 });
  const body = new THREE.Mesh(merge(solid), mat); body.castShadow = body.receiveShadow = true; group.add(body);
  const top = flat.mesh(ground({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); top.receiveShadow = true; group.add(top, fog(city, time, haze, visual.sun), gulls(city, time)); return group;
}
