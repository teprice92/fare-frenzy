// Cab bodies worked out in code: seven shapes, open windows, wheel arches, and a sign and party piece on the roof or tail. Looks only.
// Metres, nose +z, left +x, tyres on y = 0. The seats in cabin.js are fixed, so every shape leaves room for them: roof above 1.42, screen base past z = 1.
import * as THREE from 'three';
import { box, merge, tint } from './geo.js';
import { emblem, flagArt, INK, light, sideArt, signArt } from './livery.js';
import { solo } from './motifs.js';
import { mirrorBall } from './pride.js';
import { camoCoat, lookout, readout } from './stealth.js';
import { clamp, lerp } from './util.js';

/** base: where the glasshouse meets the body, back and front. roof: where the roof starts and ends. axle: rear and front. lamps: shape of the headlamps. */
export const BODIES = {
  sedan: { L: 4.7, W: 0.94, base: [-1.5, 1.12], roof: [-1.02, 0.5], top: 1.5, belt: 0.93, nose: 0.8, tail: 0.9, axle: [-1.42, 1.44], r: 0.36, lamps: 'twin' },
  coupe: { L: 4.6, W: 0.96, base: [-1.98, 1.1], roof: [-0.8, 0.4], top: 1.46, belt: 0.94, nose: 0.7, tail: 0.86, axle: [-1.4, 1.46], r: 0.37, lamps: 'slim' },
  hatchback: { L: 4.05, W: 0.92, base: [-1.8, 1.12], roof: [-1.5, 0.5], top: 1.55, belt: 0.94, nose: 0.78, tail: 0.95, axle: [-1.24, 1.28], r: 0.35, lamps: 'round' },
  compact: { L: 3.7, W: 0.9, base: [-1.62, 1.2], roof: [-1.22, 0.55], top: 1.64, belt: 0.95, nose: 0.8, tail: 0.92, axle: [-1.14, 1.18], r: 0.34, lamps: 'round', bubble: 0.12 },
  wagon: { L: 4.85, W: 0.95, base: [-2.22, 1.12], roof: [-2.02, 0.48], top: 1.54, belt: 0.94, nose: 0.82, tail: 0.96, axle: [-1.46, 1.48], r: 0.36, lamps: 'twin', posts: [-1.25] },
  pickup: { L: 5.05, W: 0.97, base: [-1.47, 1.14], roof: [-1.26, 0.56], top: 1.74, belt: 1.02, nose: 0.98, tail: 1.0, axle: [-1.62, 1.52], r: 0.42, lamps: 'square', bed: true, lift: 0.1 },
  van: { L: 4.6, W: 0.96, base: [-2.2, 1.7], roof: [-2.14, 1.12], top: 2.0, belt: 1.02, nose: 0.9, tail: 1.02, axle: [-1.42, 1.46], r: 0.36, lamps: 'round', posts: [-1.05] },
};
export const bodyOf = (name) => (Object.hasOwn(BODIES, name ?? '') ? BODIES[name] : BODIES.sedan);

const smooth = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };
/** Outline of the body at `z`: half width, bottom and top. Ends are rounded off, and the bottom edge follows the wheel arches. */
function section(s, z) {
  const half = s.L / 2, end = clamp((Math.abs(z) - (half - 0.55)) / 0.55, 0, 1), lift = s.lift || 0, sill = 0.27 + lift, [zr, zf] = s.base;
  const w = s.W * (1 - 0.13 * end ** 2.6), round = 0.16 * end ** 7;
  let top = z > zf ? lerp(s.belt, s.nose, smooth((z - zf) / (half - zf)) * 0.75 + ((z - zf) / (half - zf)) * 0.25) : z < zr ? lerp(s.belt, s.tail, smooth((zr - z) / Math.max(0.3, half + zr))) : s.belt;
  top -= round; let low = sill + 0.1 * end ** 2; const arch = s.r + 0.075;
  for (const a of s.axle) { const d = Math.abs(z - a); if (d < arch) low = Math.max(low, s.r + Math.sqrt(arch * arch - d * d)); }
  return { w, low, top };
}
/** Where the body has its full width: a shallow curve from sill to shoulder. */
const bulge = (y, s) => 1 - 0.075 * ((y - (0.62 + (s.lift || 0))) / 0.38) ** 2;

function stations(s) {
  const half = s.L / 2, zs = new Set([...s.base, -half, half]), arch = s.r + 0.075;
  for (let z = -half; z < half; z += 0.09) zs.add(z); for (const e of [0.02, 0.05, 0.1]) { zs.add(half - e); zs.add(e - half); }
  for (const a of s.axle) for (let k = 0; k <= 14; k++) zs.add(a - Math.cos((k / 14) * Math.PI) * arch * 0.9999);
  return [...zs].sort((a, b) => a - b).filter((z, i, l) => !i || z - l[i - 1] > 1e-4);
}
class Sheet {
  constructor() { this.p = []; this.uv = []; this.ix = []; }
  row(points, uv) { const at = this.p.length / 3; points.forEach((q, i) => { this.p.push(...q); this.uv.push(...(uv ? uv[i] : [0, 0])); }); return at; }
  /** Joins two rows of `n` points. */
  join(a, b, n) { for (let i = 0; i < n - 1; i++) this.ix.push(a + i, b + i, a + i + 1, a + i + 1, b + i, b + i + 1); }
  get geometry() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setIndex(this.ix); g.computeVertexNormals(); return g; }
}
const SIDE = [0, 0.18, 0.38, 0.58, 0.78, 1];
/** Points up one side of the body at `z`. `out` stands them off the surface, for decals. */
function flank(s, z, side, out = 0) { const { w, low, top } = section(s, z), hi = Math.max(top - 0.07, low + 0.02); return SIDE.map((t) => { const y = lerp(low, hi, t); return [side * (w * bulge(y, s) + out), y, z]; }); }

/** Bonnet, boot, sides and ends in the driver's main colour. */
function shell(s) {
  const zs = stations(s), out = new Sheet(), [zr, zf] = s.base;
  for (const side of [-1, 1]) { let last = null; for (const z of zs) { const { w, top } = section(s, z), pts = [...flank(s, z, side), [side * (w - 0.015), top - 0.03, z], [side * (w - 0.05), top - 0.004, z], [side * (w - 0.1), top, z]], at = out.row(pts); if (last !== null) out.join(last, at, pts.length); last = at; } }
  const deck = (list) => { let last = null; for (const z of list) { const { w, top } = section(s, z), n = 9, at = out.row(Array.from({ length: n }, (_, i) => { const u = (i / (n - 1)) * 2 - 1; return [u * (w - 0.1), top + 0.035 * (1 - u * u) + (Math.abs(u) < 0.45 && z > zf ? 0.016 : 0), z]; })); if (last !== null) out.join(last, at, n); last = at; } };
  deck(zs.filter((z) => z >= zf)); if (!s.bed) deck(zs.filter((z) => z <= zr));
  for (const z of [zs[0], zs.at(-1)]) { const { w, low, top } = section(s, z), rows = [low, (low + top) / 2, top - 0.07, top, top + 0.03].map((y, i) => out.row([-1, -0.5, 0, 0.5, 1].map((u) => [u * w * (i > 2 ? 0.9 : bulge(y, s)), y - (i === 4 ? 0.034 * u * u : 0), z + Math.sign(z) * 0.02 * (1 - u * u)]))); for (let i = 1; i < rows.length; i++) out.join(rows[i - 1], rows[i], 5); }
  return out.geometry;
}
/** The flag over bonnet and boot, a few millimetres up. */
function runner(s) {
  const zs = stations(s), out = new Sheet(), [zr, zf] = s.base;
  for (const list of [zs.filter((z) => z >= zf), s.bed ? [] : zs.filter((z) => z <= zr)]) { let last = null; for (const z of list) { const { w, top } = section(s, z), n = 13, at = out.row(Array.from({ length: n }, (_, i) => { const u = ((i / (n - 1)) * 2 - 1) * 0.8; return [u * (w - 0.1), top + 0.035 * (1 - u * u) + (Math.abs(u) < 0.5 && z > zf ? 0.016 : 0) + 0.008, z]; }), Array.from({ length: n }, (_, i) => [i / (n - 1), 0.5])); if (last !== null) out.join(last, at, n); last = at; } }
  return out.geometry;
}
/** A copy of both flanks a few millimetres out, to carry the decals. The picture runs nose-first on both sides. */
function flanks(s, map) {
  const zs = stations(s), out = new Sheet();
  for (const side of [-1, 1]) { let last = null; for (const z of zs) { const pts = flank(s, z, side, 0.005), at = out.row(pts, pts.map(([, y]) => [(z - map.from) / (map.to - map.from), (y - map.low) / (map.high - map.low)])); if (last !== null) out.join(last, at, pts.length); last = at; } }
  return out.geometry;
}
const half = (s) => ({ foot: s.W - 0.07, head: s.W - 0.24 });
/** Height of the roof skin at (u across -1..1, k along 0..1). */
const crown = (s, u, k) => s.top + (0.035 + (s.bubble || 0) * 0.5) * (1 - u * u) - 0.05 * Math.abs(u) ** 6 - (0.035 + (s.bubble || 0) * 0.6) * (2 * k - 1) ** 4;
function roof(s, out = 0, span = 1, part = [0, 1]) {
  const [a, b] = s.roof, { head } = half(s), g = new Sheet(), n = 12, m = 10; let last = null;
  for (let j = 0; j <= m; j++) { const k = lerp(...part, j / m), at = g.row(Array.from({ length: n + 1 }, (_, i) => { const u = ((i / n) * 2 - 1) * span; return [u * (head + 0.02), crown(s, u, k) + out, lerp(a - 0.05, b + 0.05, k)]; }), Array.from({ length: n + 1 }, (_, i) => [1 - i / n, j / m])); if (last !== null) g.join(last, at, n + 1); last = at; }
  return g.geometry;
}
/** A square bar from one point to another. */
function bar(a, b, w, d, color) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.BoxGeometry(w, A.distanceTo(B), d), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize());
  return tint(g.applyQuaternion(q).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), color);
}
/** The six corners of the glasshouse on one side, and any posts between. */
function posts(s, side) {
  const { foot, head } = half(s), y0 = s.belt - 0.01, y1 = s.top - 0.03, [zr, zf] = s.base, [ra, rb] = s.roof, door = -0.24, on = (z) => [[side * foot, y0, z], [side * head, y1, clamp(z, ra, rb)]];
  return [[[side * (foot - 0.03), y0, zf], [side * head, y1, rb]], on(door), ...(s.posts || []).map(on), [[side * (foot - 0.03), y0, zr], [side * head, y1, ra]]];
}
function glass(s) {
  const p = [], quad = (a, b, c, d) => p.push(...a, ...b, ...c, ...a, ...c, ...d), L = posts(s, 1), R = posts(s, -1);
  for (const l of [L, R]) for (let i = 1; i < l.length; i++) quad(l[i - 1][0], l[i][0], l[i][1], l[i - 1][1]);
  quad(L[0][0], R[0][0], R[0][1], L[0][1]); quad(L.at(-1)[0], R.at(-1)[0], R.at(-1)[1], L.at(-1)[1]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
}

const disc = (r, z, x, y, color, squash = 1, deep = 0.05) => tint(new THREE.CylinderGeometry(r, r, deep, 20).rotateX(Math.PI / 2).scale(1, squash, 1).translate(x, y, z), color);
const rod = (r, h, x, y, z, color, turn = null) => { const g = new THREE.CylinderGeometry(r, r, h, 12); if (turn) g.rotateX(turn[0]).rotateZ(turn[1]); return tint(g.translate(x, y, z), color); };
/** Upright tail lamps, on the shapes that end in a hatch. */
const tall = (s) => s.tail > 0.94 && !s.bed;
const CHROME = '#d3d8de', DARK = '#15171c';

/** Everything that isn't body colour: roof, bumpers, grille, lamps, sills, mirrors, the dark underside and door linings. */
function trims(s, { secondary }) {
  const F = s.L / 2, low = 0.44 + (s.lift || 0), out = [], [zr, zf] = s.base, metal = s.lamps === 'slim' ? secondary : CHROME, face = section(s, F), W = s.W;
  for (const side of [-1, 1]) {
    posts(s, side).forEach(([a, b], i, l) => out.push(bar(a, b, 0.07, i && i < l.length - 1 ? 0.12 : 0.1, i && i < l.length - 1 ? DARK : secondary)));
    const { foot, head } = half(s); out.push(bar([side * head, s.top - 0.03, s.roof[0] - 0.02], [side * head, s.top - 0.03, s.roof[1] + 0.02], 0.07, 0.07, secondary), bar([side * (foot + 0.01), s.belt, zr], [side * (foot + 0.01), s.belt, zf], 0.05, 0.03, metal));
    out.push(box(0.05, s.belt - 0.34, zf - zr, side * (W - 0.15), (s.belt + 0.3) / 2, (zf + zr) / 2, '#24262d'));                       // door lining
    out.push(box(0.2, 0.13, 0.09, side * (W + 0.09), s.belt + 0.1, zf - 0.3, secondary), box(0.15, 0.09, 0.02, side * (W + 0.09), s.belt + 0.1, zf - 0.35, '#a9c4d2'));
    for (const z of [0.0, -1.0]) if (z > zr + 0.2) out.push(box(0.03, 0.035, 0.16, side * (W * 1.0), s.belt - 0.13, z, metal));       // handles
    for (const a of s.axle) out.push(tint(new THREE.CylinderGeometry(s.r + 0.07, s.r + 0.07, 0.4, 14, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).translate(side * (W - 0.27), s.r, a), '#0d0e11'));
    const x = side * W * 0.68, y = (s.nose + low) / 2 + 0.06, z = F + 0.03;
    if (s.lamps === 'round') out.push(disc(0.155, z, x, y, metal), disc(0.12, z + 0.02, x, y, '#fff7d8'));
    else if (s.lamps === 'twin') out.push(box(0.42, 0.2, 0.05, x, y, z, metal), disc(0.078, z + 0.02, x + 0.095, y, '#fff7d8'), disc(0.078, z + 0.02, x - 0.095, y, '#fff7d8'));
    else if (s.lamps === 'slim') out.push(box(0.46, 0.075, 0.05, x, y + 0.02, z, '#fff7d8'));
    else out.push(box(0.34, 0.27, 0.05, x, y, z, metal), box(0.26, 0.19, 0.05, x, y, z + 0.02, '#fff7d8'));
    const up = tall(s); out.push(up ? box(0.14, 0.34, 0.05, side * W * 0.78, s.tail - 0.27, -F - 0.03, '#d8232a') : box(0.42, 0.14, 0.05, side * W * 0.62, s.tail - 0.2, -F - 0.03, '#d8232a'), box(0.1, 0.07, 0.055, side * W * 0.62 * (up ? 1.26 : 0.58), s.tail - (up ? 0.49 : 0.2), -F - 0.03, '#ffb03a'));
  }
  const y = (s.nose + low) / 2 + 0.06, tail = -F - 0.03;
  if (s.lamps === 'slim') out.push(box(0.9, 0.1, 0.05, 0, low + 0.09, F + 0.03, DARK)); else { out.push(box(0.78, 0.24, 0.04, 0, y, F + 0.025, metal), box(0.7, 0.17, 0.05, 0, y, F + 0.03, DARK)); for (let k = -3; k <= 3; k++) out.push(box(0.02, 0.17, 0.05, k * 0.095, y, F + 0.036, metal)); }
  for (const z of [F + 0.05, -F - 0.05]) { out.push(box(face.w * 1.96, 0.13, 0.13, 0, low - 0.06, z, metal)); for (const x of [-1, 1]) out.push(box(0.1, 0.12, 0.34, x * face.w * 0.97, low - 0.06, z - Math.sign(z) * 0.14, metal)); }
  out.push(box(0.4, 0.14, 0.02, 0, low + 0.1 + (s.bed ? 0.06 : 0), tail - 0.005, '#f4f1e6'), box(1.3, 0.22, s.L - 0.35, 0, 0.32 + (s.lift || 0), 0, '#0d0e11'));
  if (s.base[0] < -1.6) out.push(box(1.62, 0.06, -1.0 - zr + 0.1, 0, 0.62, (zr - 1.0) / 2, '#24262d'));                                 // load floor
  if (s.bed) { const n = -F + 0.06, m = (n + zr) / 2, d = zr - n; out.push(box(2 * W - 0.2, 0.05, d, 0, 0.66, m, '#24262d'), box(2 * W - 0.18, 0.7, 0.06, 0, 0.7, zr - 0.02, secondary), box(2 * W - 0.26, 0.34, 0.05, 0, s.tail - 0.2, n + 0.04, '#24262d')); for (const x of [-1, 1]) out.push(box(0.05, 0.36, d, x * (W - 0.1), s.tail - 0.18, m, '#24262d'), bar([x * (W - 0.07), s.tail + 0.05, zr - 0.05], [x * (W - 0.07), s.tail + 0.05, n + 0.05], 0.06, 0.06, metal)); }
  return out;
}

/** An emblem cut out of a sheet, standing on y = 0. */
export function cutout(name, size, deep, color) {
  const parts = solo(name).map((draw) => { const sh = new THREE.Shape(); draw(sh); return tint(new THREE.ExtrudeGeometry(sh, { depth: deep / size, bevelEnabled: false, curveSegments: 6 }).translate(0, 0.5, -deep / size / 2).scale(size, size, size), color); });
  return merge(parts);
}
/** The lit sign: a box with the driver's word front and back, and the first motif standing at both ends. `y` is the roof under it; `deep` front to back. */
export function roofSign(cab, y, z, width = 1.0, deep = 0.16) {
  if (cab.camo) return lookout(cab, y, z);
  const g = new THREE.Group(), art = signArt(cab), tall = width * 0.3, lit = new THREE.MeshBasicMaterial({ map: art }), side = new THREE.Mesh(merge([
    box(width + 0.05, tall + 0.05, deep, 0, tall / 2 + 0.05, 0, cab.secondary), box(width + 0.2, 0.05, deep + 0.1, 0, 0.02, 0, INK),
    ...[-1, 1].map((x) => cutout(cab.decals[0], tall * 1.25, 0.06, cab.accent).scale(-x, 1, 1).translate(x * (width / 2 + 0.05 + tall * 0.62), 0.03, 0))]), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  side.castShadow = true; g.add(side); for (const back of [false, true]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(width, tall), lit); m.position.set(0, tall / 2 + 0.05, (back ? -1 : 1) * (deep / 2 + 0.003)); if (back) m.rotation.y = Math.PI; g.add(m); }
  if (cab.stripes) { const ball = mirrorBall(cab.stripes, width * 0.2); ball.position.y = tall + 0.07; g.add(ball); }
  g.position.set(0, y, z); return g;
}

/** One party piece per lead motif, so no two silhouettes match from behind. Each gets the shape and returns coloured geometry. */
const PIECES = {
  wave: (s, c) => { const y = s.top + 0.1, x = 0.3, g = new THREE.CapsuleGeometry(0.21, 1.25, 4, 14).rotateX(Math.PI / 2).scale(1, 0.13, 1).translate(x, y, -0.62); return [tint(g, c.accent), box(0.05, 0.02, 1.5, x, y + 0.028, -0.62, c.secondary), box(0.02, 0.09, 0.14, x, y + 0.06, -1.28, c.secondary), ...[-0.95, -0.3].map((z) => box(1.25, 0.03, 0.05, 0, y - 0.045, z, DARK)), ...[-1, 1].flatMap((k) => [-0.95, -0.3].map((z) => box(0.04, 0.12, 0.05, k * 0.6, y - 0.1, z, DARK)))]; },   // a board on the rack
  stripe: (s, c) => { const y = s.top + 0.13, rail = [-1, 1].flatMap((x) => [box(0.04, 0.04, 1.35, x * 0.56, y, -1.25, CHROME), ...[-0.65, -1.85].map((z) => box(0.04, 0.12, 0.04, x * 0.56, y - 0.06, z, CHROME))]); return [...rail, ...[-0.75, -1.25, -1.75].map((z) => box(1.12, 0.03, 0.04, 0, y, z, CHROME)), ...Array.from({ length: 8 }, (_, k) => tint(new THREE.TorusGeometry(0.3, 0.085, 8, 5, Math.PI / 4).rotateZ((k * Math.PI) / 4).rotateX(-Math.PI / 2).translate(0, y + 0.09, -1.25), k % 2 ? c.accent : c.secondary))]; },   // a life ring on the roof rack
  flame: (s, c) => [-1, 1].flatMap((x) => [rod(0.06, 1.25, x * (s.W - 0.2), s.belt + 0.5, s.base[0] - 0.12, CHROME), rod(0.085, 0.5, x * (s.W - 0.2), s.belt + 0.42, s.base[0] - 0.12, c.accent), rod(0.065, 0.18, x * (s.W - 0.2), s.belt + 1.17, s.base[0] - 0.17, CHROME, [0.5, 0])]),   // smoke stacks
  sun: (s, c) => { const z = -s.L / 2 - 0.05, y = 0.86; return [disc(0.31, z, 0, y, c.accent, 1, 0.12), disc(0.33, z + 0.01, 0, y, c.secondary, 1, 0.1), ...Array.from({ length: 12 }, (_, k) => { const a = (k / 12) * Math.PI * 2, n = k % 3 ? 0.03 : 0.055; return box(n * 0.6, n, 0.02, Math.sin(a) * 0.25, y + Math.cos(a) * 0.25, z - 0.065, INK); }), bar([0, y, z - 0.07], [0, y + 0.2, z - 0.07], 0.025, 0.015, INK), bar([0, y, z - 0.07], [-0.1, y + 0.1, z - 0.07], 0.035, 0.015, INK)]; },   // a clock for a spare wheel cover
  stars: (s, c) => [box(1.62, 0.045, 0.34, 0, s.tail + 0.2, -s.L / 2 + 0.22, c.secondary), ...[-1, 1].map((x) => box(0.05, 0.2, 0.22, x * 0.62, s.tail + 0.09, -s.L / 2 + 0.24, c.secondary)), box(0.5, 0.1, 0.55, 0, s.belt - 0.03, 1.55, c.secondary, 0.8), box(0.42, 0.05, 0.03, 0, s.belt - 0.03, 1.84, DARK)],   // wing and bonnet scoop
  hearts: (s, c) => { const z = -s.L / 2 - 0.1; return [cutout('hearts', 0.46, 0.06, c.accent).translate(0, 0.98, z + 0.03), ...[-0.5, -0.17, 0.2, 0.52].flatMap((x, k) => { const d = 0.2 + (k % 2) * 0.16; return [bar([x, 0.36, z + 0.05], [x * 1.1, 0.1, z - d], 0.012, 0.012, '#f4f1e6'), rod(0.06, 0.13, x * 1.1, 0.075, z - d - 0.05, k % 2 ? c.accent : CHROME, [0, 1.3 + k * 0.2]), rod(0.062, 0.03, x * 1.1, 0.075, z - d - 0.05, '#c9434f', [0, 1.3 + k * 0.2])]; })]; },   // just married: a heart on the door and tin cans on strings
  bolt: (s, c) => [box(1.72, 0.04, 0.36, 0, s.top + 0.07, s.roof[0] - 0.14, c.accent), box(1.72, 0.03, 0.08, 0, s.top + 0.1, s.roof[0] - 0.28, c.secondary), ...[-1, 1].flatMap((x) => [box(0.04, 0.12, 0.24, x * 0.5, s.top + 0.0, s.roof[0] - 0.06, c.secondary), box(0.04, 0.24, 0.42, x * 0.87, s.top + 0.07, s.roof[0] - 0.14, c.secondary)])],   // a big wing over the hatch
  wings: (s, c) => [-1, 1].flatMap((x) => { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(1.35, 0); sh.lineTo(1.5, 0.42); sh.bezierCurveTo(1.0, 0.36, 0.5, 0.1, 0, 0); return [tint(new THREE.ExtrudeGeometry(sh, { depth: 0.07, bevelEnabled: false }).rotateY(Math.PI / 2).translate(x * (s.W - 0.12) - 0.035, s.tail - 0.06, -s.L / 2 + 1.4), c.secondary), rod(0.075, 0.09, x * (s.W - 0.12), s.tail + 0.13, -s.L / 2 - 0.06, '#d8232a', [Math.PI / 2, 0])]; }),   // tail fins
};
const piece = (name, s, cab) => (Object.hasOwn(PIECES, name) ? PIECES[name](s, cab) : []);

/** The party piece by itself, for a cab that is a model. */
export function extras(cab, shape) { const list = piece(cab.decals[0], shape, cab); if (!list.length) return null; const m = new THREE.Mesh(merge(list), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); m.castShadow = true; return m; }

/** Rims in the driver's colours on fat tyres. */
export function wheels(group, s, { secondary, accent }) {
  const bright = light(accent) > light(secondary) ? accent : secondary, r = s.r, x0 = 0.15, spokes = 5;
  const geo = merge([tint(new THREE.CylinderGeometry(r, r, 0.27, 22).rotateZ(Math.PI / 2), '#101115'), ...[-1, 1].flatMap((k) => [
    tint(new THREE.TorusGeometry(r * 0.82, 0.035, 6, 22).rotateY(Math.PI / 2).translate(k * (x0 - 0.02), 0, 0), '#23252c'), tint(new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.02, 20).rotateZ(Math.PI / 2).translate(k * (x0 - 0.012), 0, 0), CHROME),
    ...Array.from({ length: spokes }, (_, i) => tint(new THREE.BoxGeometry(0.03, r * 0.52, r * 0.2).translate(0, r * 0.34, 0).rotateX((i / spokes) * Math.PI * 2).translate(k * (x0 + 0.004), 0, 0), bright)), tint(new THREE.CylinderGeometry(r * 0.17, r * 0.2, 0.05, 10).rotateZ(Math.PI / 2).translate(k * (x0 + 0.01), 0, 0), bright)])]);
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  return [[1, 1], [-1, 1], [1, 0], [-1, 0]].map(([side, front]) => { const hub = new THREE.Group(), w = new THREE.Mesh(geo, mat); w.castShadow = true; hub.position.set(side * (s.W - 0.13), r, s.axle[front]); hub.add(w); hub.spin = w; hub.radius = r; group.add(hub); return hub; });
}

/** Everything given up with the cab: shapes, paints and pictures. */
export const scrap = (group) => group.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [o.material].flat()) { m.map?.dispose(); m.dispose(); } });

/** A cab from the `cab` part of a driver. Same parts as any other cab (see cabs.js). */
export function builtCab(cab) {
  const s = bodyOf(cab.bodyStyle), group = new THREE.Group(), body = new THREE.Group(), F = s.L / 2; group.add(body);
  const add = (geo, mat, shadow = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; body.add(m); return m; }, gloss = { roughness: 0.4, metalness: 0, envMapIntensity: 0.6, side: THREE.DoubleSide };
  const coat = new THREE.MeshStandardMaterial({ ...gloss, color: cab.primary }); if (cab.camo) camoCoat(coat, cab.camo); add(shell(s), coat);
  add(merge([...trims(s, cab), ...(cab.camo ? [] : piece(cab.decals[0], s, cab))]), new THREE.MeshStandardMaterial({ ...gloss, vertexColors: true }));
  add(roof(s), new THREE.MeshStandardMaterial({ ...gloss, color: cab.secondary }));
  const lift = s.lift || 0, map = { from: -F, to: F, low: 0.25 + lift, high: 1.05 + lift, sill: 0.42 + lift, belt: s.belt - 0.05, doors: [Math.max(-0.95, s.axle[0] + s.r + 0.12), s.axle[1] - s.r - 0.14], tail: [-F + 0.1, s.axle[0] + 0.32] };
  if (s.axle[0] - s.r + F < 0.75) map.tail = [-F + 0.12, s.axle[0] + 0.3];
  const film = { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }; add(flanks(s, map), new THREE.MeshStandardMaterial({ ...gloss, ...film, map: sideArt(cab, map) }), false);
  if (cab.stripes) { const flag = flagArt(cab.stripes); add(runner(s), new THREE.MeshStandardMaterial({ ...gloss, ...film, map: flag }), false); }
  const long = s.roof[1] - s.roof[0], back = 0.62 / (long + 0.1); if (!cab.camo && !['wave', 'stripe'].includes(cab.decals[0])) add(roof(s, 0.006, 0.31 / (half(s).head + 0.02), [0.04, Math.min(0.6, 0.04 + back)]), new THREE.MeshStandardMaterial({ ...gloss, ...film, map: emblem(cab.decals[0], cab.accent, light(cab.secondary) > 0.4 ? INK : null) }), false);
  const pane = add(glass(s), new THREE.MeshStandardMaterial({ color: '#0c1216', transparent: true, opacity: 0.3, depthWrite: false, roughness: 0.28, metalness: 0, envMapIntensity: 1.1, side: THREE.DoubleSide }), false); pane.renderOrder = 1;
  body.add(roofSign(cab, crown(s, 0, 0.8) - 0.01, s.roof[1] - (cab.camo ? 0.6 : 0.24), 0.9));
  if (cab.camo && cab.tagline) { const m = readout(cab, 1, 0.17); m.position.set(0, s.tail - 0.14, -F - 0.05); body.add(m); }
  return { group, body, wheels: wheels(group, s, cab), tail: -F - 0.08, lamps: { tail: tall(s) ? [s.W * 0.78, s.tail - 0.27, 0.16, 0.36] : [s.W * 0.62, s.tail - 0.2], head: [s.W * 0.68, (s.nose + 0.44 + lift) / 2 + 0.06] }, windows: true, shelf: !s.bed, spray: (color) => coat.color.set(color || cab.primary), scrap: () => scrap(group) };
}
