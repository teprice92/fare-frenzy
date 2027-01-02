// Low-poly people with joints. A rider is one skinned mesh, so one draw call however much it moves; the crowd on the sidewalks is one instanced mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { extend } from './carView.js';
import { box, tint } from './geo.js';
import { lookOf } from './look.js';
import { loadPerson, slotOf } from './models.js';
import { newPose } from './poses.js';

const at = (g, x, y, z, color) => tint(g.translate(x, y, z), color);
const ball = (r, x, y, z, color, sy = 1, sz = 1) => at(new THREE.SphereGeometry(r, 12, 9).scale(1, sy, sz), x, y, z, color);
const tube = (a, b, h, x, y, z, color, flat = 1) => at(new THREE.CylinderGeometry(a, b, h, 12).scale(1, 1, flat), x, y, z, color);
/** A bar with round ends from y1 down to y0. */
const rod = (r, y1, y0, x, z, color, thin = 1) => at(new THREE.CapsuleGeometry(r, y1 - y0, 3, 8).scale(1, 1, thin), x, (y1 + y0) / 2, z, color);
/** A closed shape stacked from rings, bottom up: [height, half width, half depth, z, x]. `square` 2 is an oval and more is boxier. `color` may be a function of a ring's height. One smooth skin, so limbs and clothes have no joints to see. */
export function loft(rows, color, segs = 12, square = 2.3) {
  const pos = [], ix = [], n = segs, e = 2 / square, bow = (v) => Math.sign(v) * Math.abs(v) ** e;
  for (const [y, rx, rz = rx, z = 0, x = 0] of rows) for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2; pos.push(x + rx * bow(Math.sin(a)), y, z + rz * bow(Math.cos(a))); }
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); ix.push(a, b, a + n, b, b + n, a + n); }
  const lid = (r, up) => { const [y, , , z = 0, x = 0] = rows[r], c = pos.length / 3; pos.push(x, y, z); for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); ix.push(...(up ? [a, b, c] : [b, a, c])); } }; lid(0, false); lid(rows.length - 1, true);
  return skinOf(pos, ix, color);
}
function skinOf(pos, ix, color) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); if (typeof color !== 'function') return tint(g, color);
  const f = tint(g, '#ffffff'), p = f.attributes.position, c = new THREE.Color(); for (let i = 0; i < p.count; i += 3) { c.set(color((p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3)); for (let k = 0; k < 3; k++) f.attributes.color.setXYZ(i + k, c.r, c.g, c.b); } return f;
}
/** A patch lying on the front of a loft, from y0 up to y1: shirt fronts, lapels, pockets, mouths. `edge(k)` gives its left and right x, k from 0 at the bottom to 1. */
function patch(rows, square, y0, y1, edge, color, lift = 0.006, down = 6, across = 4) {
  const pos = [], ix = [], w = across + 1;
  for (let j = 0; j <= down; j++) {
    const k = j / down, y = y0 + (y1 - y0) * k, r = Math.max(1, rows.findIndex((o) => o[0] >= y)), a = rows[r - 1], b = rows[r], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))), mid = (i) => (a[i] ?? 0) + ((b[i] ?? 0) - (a[i] ?? 0)) * t, [x0, x1] = edge(k);
    for (let i = 0; i <= across; i++) { const x = x0 + ((x1 - x0) * i) / across; pos.push(x, y, mid(3) + mid(2) * Math.max(0, 1 - Math.abs(x / mid(1)) ** square) ** (1 / square) + lift); }
  }
  for (let j = 0; j < down; j++) for (let i = 0; i < across; i++) { const a = j * w + i; ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); } return skinOf(pos, ix, color);
}
const dark = (c, k) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;

/** Bones and where they turn, in metres on someone 1.95 m tall facing +z, feet on y = 0. Their left is +x. */
const HAUNCH = 0.88, KNEE = 0.48, SHOULDER = 1.35, ELBOW = 1.07, WIDE = 0.25, STANCE = 0.112;
const BONES = [['hips', -1, 0, 0.92], ['chest', 0, 0, 1.0], ['head', 1, 0, 1.47], ['armL', 1, WIDE, SHOULDER], ['foreL', 3, WIDE, ELBOW], ['armR', 1, -WIDE, SHOULDER], ['foreR', 5, -WIDE, ELBOW], ['legL', 0, STANCE, HAUNCH], ['shinL', 7, STANCE, KNEE], ['legR', 0, -STANCE, HAUNCH], ['shinR', 9, -STANCE, KNEE], ['skirt', 0, 0, 0.94], ['hat', 2, 0, 1.836]];
const HIPS = 0, CHEST = 1, HEAD = 2, ARM = [3, 5], FORE = [4, 6], LEG = [7, 9], SHIN = [8, 10], SKIRT = 11, HAT = 12;

/** Rings of the body, bottom up. Clothes are the body: a jacket has the thickness of a jacket. The crowd wears the same ones with fewer corners. */
const TRUNK = {
  jacket: [[0.785, 0.215, 0.165], [0.8, 0.238, 0.18], [0.85, 0.239, 0.18], [0.9, 0.236, 0.178], [1.0, 0.222, 0.166], [1.1, 0.234, 0.172], [1.22, 0.263, 0.184], [1.31, 0.282, 0.178], [1.38, 0.272, 0.156, -0.004], [1.425, 0.205, 0.128, -0.008], [1.455, 0.13, 0.1, -0.01], [1.47, 0.085, 0.08, -0.01]],
  dress: [[0.86, 0.13, 0.095], [0.92, 0.15, 0.112], [1.0, 0.172, 0.132], [1.1, 0.196, 0.15], [1.22, 0.232, 0.176, 0.008], [1.31, 0.258, 0.162], [1.38, 0.248, 0.14, -0.004], [1.42, 0.18, 0.115, -0.008], [1.445, 0.12, 0.095, -0.01], [1.46, 0.08, 0.075, -0.01]],
};
const SEAT = [[0.79, 0.12, 0.1], [0.82, 0.2, 0.15], [0.9, 0.222, 0.166], [1.0, 0.2, 0.15]], SQUARE = 2.6;
const TROUSER = [[0.095, 0.075, 0.08], [0.1, 0.098, 0.108], [0.2, 0.092, 0.1, -0.006], [0.34, 0.09, 0.098, -0.01], [0.43, 0.09, 0.096], [KNEE, 0.092, 0.1, 0.004], [0.54, 0.096, 0.104], [0.7, 0.106, 0.12], [HAUNCH, 0.112, 0.13], [0.93, 0.1, 0.11], [0.965, 0.06, 0.07]];
const BARE_LEG = [[0.09, 0.044, 0.048, -0.008], [0.2, 0.05, 0.056, -0.014], [0.32, 0.066, 0.075, -0.018], [0.42, 0.06, 0.066], [KNEE, 0.066, 0.072, 0.006], [0.55, 0.072, 0.08], [0.7, 0.088, 0.1], [HAUNCH, 0.1, 0.115], [0.95, 0.06, 0.07]];
const SHOE = [[0, 0.074, 0.143, 0.052], [0.012, 0.081, 0.154, 0.054], [0.036, 0.081, 0.154, 0.054], [0.037, 0.075, 0.147, 0.053], [0.072, 0.074, 0.135, 0.047], [0.1, 0.06, 0.092, 0.012], [0.14, 0.052, 0.06, -0.01], [0.17, 0.048, 0.055, -0.01]];
const SLEEVE = [[0.858, 0.045, 0.05], [0.862, 0.071, 0.077], [0.895, 0.071, 0.077], [0.93, 0.07, 0.076], [1.01, 0.074, 0.08, -0.004], [ELBOW, 0.079, 0.086, -0.006], [1.13, 0.082, 0.088], [1.24, 0.087, 0.096], [1.33, 0.09, 0.103], [1.38, 0.076, 0.09], [1.41, 0.045, 0.055]];
const BARE_ARM = [[0.84, 0.036, 0.042], [0.93, 0.046, 0.05], [1.02, 0.05, 0.054], [ELBOW, 0.049, 0.055], [1.13, 0.054, 0.06], [1.25, 0.064, 0.07], [1.34, 0.068, 0.076], [1.395, 0.04, 0.045]];
const CAP_SLEEVE = [[1.2, 0.05, 0.06], [1.205, 0.086, 0.096], [1.32, 0.087, 0.1], [1.375, 0.072, 0.086], [1.405, 0.04, 0.05]];
const SKULL = [[1.478, 0.035, 0.045, 0.03], [1.492, 0.078, 0.085, 0.024], [1.525, 0.116, 0.122, 0.012], [1.575, 0.143, 0.144, 0.004], [1.635, 0.156, 0.158], [1.7, 0.158, 0.163, -0.004], [1.76, 0.143, 0.152, -0.008], [1.8, 0.112, 0.122, -0.01], [1.828, 0.064, 0.072, -0.01], [1.84, 0.01, 0.01, -0.01]];
/** Heads are drawn a fifth over life size, props and all, to read from a moving cab. */
const BIG = 1.2, big = (g) => g.translate(0, -1.655, 0).scale(BIG, BIG, BIG).translate(0, 1.71, 0), aside = (rows, x) => rows.map(([y, rx, rz = rx, z = 0]) => [y, rx, rz, z, x]);
const ramp = (y, from, to) => Math.min(1, Math.max(0, (y - from) / (to - from)));

function rigged(l) {
  const { coat, skin, hair, hat, legs } = l, trim = l.trim || dark(coat, 0.55), bare = l.body === 'dress', jacket = l.body === 'jacket', parts = [], shoe = l.trim ? dark(l.trim, 0.62) : '#2b2932', sole = l.trim ? '#f1ede2' : '#15151a';
  /** Hang shapes on one bone, or on two: `low` below `from`, `high` above `to`, sharing what is between, so the skin bends there. */
  const on = (bone, ...list) => bend(bone, bone, 0, 1, ...list), bend = (low, high, from, to, ...list) => { for (const g of list) { const p = g.attributes.position, n = p.count, i = new Uint8Array(n * 4), w = new Float32Array(n * 4); for (let k = 0; k < n; k++) { const u = ramp(p.getY(k), from, to); i[k * 4] = low; i[k * 4 + 1] = high; w[k * 4] = 1 - u; w[k * 4 + 1] = u; } g.setAttribute('skinIndex', new THREE.BufferAttribute(i, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); parts.push(g); } };
  const head = (...list) => on(HEAD, ...list.map(big)), lid = (...list) => on(HAT, ...list.map(big)), trunk = (...list) => bend(HIPS, CHEST, 0.92, 1.08, ...list), body = TRUNK[bare ? 'dress' : 'jacket'], front = (y0, y1, edge, color, lift, down) => patch(body, SQUARE, y0, y1, edge, color, lift, down), pair = (make) => [-1, 1].map(make);
  // Trunk: one skin from hem to collar. The hem moves with the hips, the shoulders with the back.
  on(HIPS, loft(bare ? SEAT.map(([y, w, d]) => [y, w * 0.78, d * 0.78]) : SEAT, bare ? dark(coat, 0.7) : legs, 14, SQUARE)); trunk(loft(body, (y) => (jacket && y < 0.85 ? trim : coat), 18, SQUARE)); on(CHEST, rod(0.072, 1.54, 1.42, 0, -0.008, skin));
  if (jacket) {
    trunk(front(0.8, 1.43, (k) => [-0.062 - k * 0.03, 0.062 + k * 0.03], '#f1ede2', 0.005, 9));      // shirt
    trunk(...pair((s) => front(1.1, 1.425, (k) => (s < 0 ? [-0.07 - Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.62) * 0.095, -0.05 - k * 0.018] : [0.05 + k * 0.018, 0.07 + Math.sin(Math.min(1, k * 1.25) * Math.PI * 0.62) * 0.095]), trim, 0.016, 7)));      // lapels
    trunk(...pair((s) => front(0.9, 0.925, () => (s < 0 ? [-0.2, -0.105] : [0.105, 0.2]), dark(coat, 0.6), 0.006, 1)), ...[0.93, 1.03, 1.13].map((y) => ball(0.011, 0, y, 0.184 + (y > 1.1 ? 0.004 : y > 1 ? -0.008 : 0), dark(trim, 0.8), 1, 0.5)));      // pockets and buttons
    on(CHEST, loft([[1.39, 0.165, 0.135, -0.018], [1.42, 0.168, 0.142, -0.02], [1.475, 0.118, 0.108, -0.024], [1.48, 0.085, 0.08, -0.02]], trim, 14));      // collar
  }
  if (l.body === 'long') {
    on(SKIRT, loft([[0.5, 0.25, 0.22], [0.503, 0.292, 0.256], [0.75, 0.262, 0.216], [0.9, 0.242, 0.186], [0.98, 0.22, 0.165]], (y) => (y < 0.51 ? dark(coat, 0.6) : coat), 18, SQUARE)); trunk(loft([[0.965, 0.22, 0.165], [0.968, 0.236, 0.18], [1.03, 0.236, 0.18], [1.033, 0.22, 0.165]], trim, 18, SQUARE), front(0.972, 1.026, () => [-0.032, 0.032], '#e8c65a', 0.018, 1));      // belt and buckle
    trunk(...pair((s) => front(1.16, 1.425, (k) => (s < 0 ? [-0.03 - k * 0.12, -0.012 - k * 0.03] : [0.012 + k * 0.03, 0.03 + k * 0.12]), dark(coat, 0.78), 0.012, 5)), ...[1.08, 1.17].flatMap((y) => pair((s) => ball(0.013, s * 0.052, y, 0.176 + (y - 1.08) * 0.06, trim, 1, 0.5)))); on(CHEST, loft([[1.395, 0.155, 0.13, -0.022], [1.43, 0.158, 0.134, -0.026], [1.49, 0.12, 0.11, -0.024], [1.495, 0.085, 0.08, -0.02]], dark(coat, 0.78), 14));
  }
  if (bare) {
    on(SKIRT, loft([[0.5, 0.25, 0.22], [0.503, 0.318, 0.285], [0.545, 0.312, 0.278], [0.72, 0.268, 0.23], [0.86, 0.226, 0.184], [0.97, 0.186, 0.146]], (y) => (y < 0.545 ? trim : coat), 18, 2.1)); trunk(loft([[0.94, 0.17, 0.13], [0.943, 0.212, 0.172], [1.035, 0.203, 0.163], [1.038, 0.17, 0.13]], trim, 16, SQUARE), front(1.37, 1.45, (k) => [-0.03 - k * 0.07, 0.03 + k * 0.07], skin, 0.005, 3));      // hem, sash and neckline
  }
  // Head: a face that reads from across the street. Drawn life-size; `big` does the rest.
  const face = (y0, y1, edge, color, lift, down) => patch(SKULL, 2.2, y0, y1, edge, color, lift, down), crop = l.wear.includes('mohawk') ? dark(skin, 0.72) : hair;
  head(loft(SKULL, skin, 16, 2.2), ball(0.029, 0, 1.628, 0.163, dark(skin, 0.86), 1.05), ...pair((s) => ball(0.036, s * 0.157, 1.648, -0.008, dark(skin, 0.92), 1.3, 0.7)));
  if (l.wear.includes('grin')) head(face(1.546, 1.602, (k) => { const w = 0.062 * Math.sqrt(k); return [-w, w]; }, '#6e2430', 0.003), face(1.583, 1.602, (k) => { const w = 0.041 + k * 0.012; return [-w, w]; }, '#fbfaf6', 0.006, 1)); else head(face(1.562, 1.578, (k) => { const w = 0.024 + k * 0.018; return [-w, w]; }, '#7c3a34', 0.004, 2));
  head(...pair((s) => ball(0.031, s * 0.06, 1.686, 0.143, '#fbfaf6', 1.25, 0.55)), ...pair((s) => ball(0.018, s * 0.056, 1.683, 0.1575, '#17161c', 1.35, 0.45)), ...pair((s) => ball(0.006, s * 0.056 + 0.006, 1.693, 0.165, '#ffffff', 1, 0.5)), ...pair((s) => at(new THREE.CapsuleGeometry(0.0095, 0.048, 2, 6).rotateZ(Math.PI / 2 - s * 0.1), s * 0.061, 1.738, 0.151, dark(crop === hair ? hair : skin, 0.62))));
  // Hair sits back off the forehead.
  head(at(new THREE.SphereGeometry(hat ? 0.177 : 0.184, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1, 1.06, 1.02).rotateX(-0.46), 0, 1.668, -0.002, crop), ball(0.146, 0, 1.645, -0.045, crop, 1.08));
  if (!hat && l.cut === 'short' && crop === hair) head(ball(0.085, 0.03, 1.822, 0.066, hair, 0.55, 0.95), ball(0.07, -0.05, 1.815, 0.062, hair, 0.55, 0.9)); if (!hat && l.cut !== 'short') head(ball(0.075, 0.062, 1.785, 0.105, hair, 0.55, 0.6), ball(0.07, -0.07, 1.785, 0.1, hair, 0.55, 0.6));      // quiff or fringe
  if (l.cut === 'bob') head(loft([[1.5, 0.15, 0.09, -0.07], [1.515, 0.19, 0.125, -0.06], [1.6, 0.192, 0.135, -0.05], [1.7, 0.178, 0.14, -0.04], [1.75, 0.15, 0.12, -0.04]], hair, 14)); if (l.cut === 'bun' && !hat) head(ball(0.085, 0, 1.885, -0.06, hair)); if (l.cut === 'long') head(loft([[1.3, 0.05, 0.03, -0.135], [1.33, 0.12, 0.05, -0.135], [1.45, 0.155, 0.062, -0.13], [1.58, 0.176, 0.105, -0.075], [1.7, 0.172, 0.12, -0.05], [1.75, 0.14, 0.11, -0.045]], hair, 14));
  if (hat) {
    const band = dark(hat, 0.5);
    if (l.hatShape === 'cap') head(at(new THREE.SphereGeometry(0.187, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.86, 1.02), 0, 1.735, -0.01, hat), at(new THREE.CylinderGeometry(0.13, 0.135, 0.022, 14, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.15).rotateX(0.12), 0, 1.742, 0.135, band), ball(0.018, 0, 1.9, -0.01, band), tube(0.193, 0.194, 0.035, 0, 1.75, -0.01, band));
    if (l.hatShape === 'brim') lid(tube(0.32, 0.33, 0.022, 0, 1.765, 0, hat), tube(0.142, 0.187, 0.17, 0, 1.85, 0, hat), tube(0.19, 0.193, 0.05, 0, 1.795, 0, band));
    if (l.hatShape === 'beanie') head(at(new THREE.SphereGeometry(0.19, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.05, 1), 0, 1.74, -0.01, hat), tube(0.197, 0.2, 0.07, 0, 1.765, -0.01, band), ball(0.052, 0, 1.955, -0.01, band));
    if (l.hatShape === 'topper') lid(tube(0.27, 0.27, 0.025, 0, 1.77, 0, hat), tube(0.18, 0.166, 0.25, 0, 1.9, 0, hat), tube(0.172, 0.172, 0.05, 0, 1.81, 0, band));
  }
  const has = (k) => l.wear.includes(k), ring = (r, t, color, x, y, z) => at(new THREE.TorusGeometry(r, t, 6, 16), x, y, z, color);
  if (has('goggles')) head(tube(0.181, 0.181, 0.035, 0, 1.79, -0.012, '#1b2a33'), ...pair((s) => at(new THREE.CylinderGeometry(0.052, 0.052, 0.05, 14).rotateX(Math.PI / 2 - 0.2), s * 0.062, 1.795, 0.16, '#1b2a33')), ...pair((s) => at(new THREE.CylinderGeometry(0.04, 0.04, 0.06, 14).rotateX(Math.PI / 2 - 0.2), s * 0.062, 1.795, 0.163, '#8af4ff')));
  if (has('shades')) head(...pair((s) => box(0.1, 0.062, 0.025, s * 0.056, 1.684, 0.17, '#14141a', 0.9)), ...pair((s) => box(0.015, 0.018, 0.17, s * 0.156, 1.695, 0.08, '#14141a')), box(0.05, 0.015, 0.025, 0, 1.7, 0.174, '#14141a'));
  if (has('glasses')) head(...pair((s) => ring(0.046, 0.009, '#2a2420', s * 0.06, 1.683, 0.172)), box(0.032, 0.011, 0.012, 0, 1.688, 0.178, '#2a2420'), ...pair((s) => box(0.01, 0.012, 0.16, s * 0.15, 1.69, 0.085, '#2a2420')));
  if (has('beard')) head(loft([[1.4, 0.035, 0.035, 0.09], [1.42, 0.085, 0.07, 0.075], [1.49, 0.135, 0.12, 0.045], [1.56, 0.158, 0.146, 0.018], [1.6, 0.161, 0.15, 0.008], [1.605, 0.15, 0.14, 0.008]], hair, 14), at(new THREE.CapsuleGeometry(0.02, 0.095, 3, 8).rotateZ(Math.PI / 2), 0, 1.604, 0.162, dark(hair, 0.93)), ball(0.034, 0, 1.573, 0.157, '#7c3a34', 0.45, 0.5));
  if (has('curls')) head(...Array.from({ length: 30 }, (_, k) => { const a = k * 2.4, up = 0.18 + 0.8 * (k / 29), r = 0.178 * Math.sqrt(1 - up * up), z = Math.cos(a) * r - 0.02; return ball(0.046, Math.sin(a) * r, 1.668 + up * 0.17 + (z > 0.06 ? 0.035 : 0), z, k % 3 ? hair : dark(hair, 0.84)); }));
  if (has('goatee')) head(...pair((s) => at(new THREE.CapsuleGeometry(0.011, 0.05, 3, 8).rotateZ(Math.PI / 2 - s * 0.25), s * 0.034, 1.613, 0.16, '#8f6a48')), ball(0.04, 0, 1.522, 0.126, '#8f6a48', 0.7, 0.6));
  if (has('moustache')) head(...pair((s) => at(new THREE.CapsuleGeometry(0.018, 0.06, 3, 8).rotateZ(Math.PI / 2 - s * 0.35), s * 0.044, 1.602, 0.162, hair)));
  if (has('bowtie')) on(CHEST, ...pair((s) => at(new THREE.ConeGeometry(0.052, 0.095, 8).rotateZ(s * Math.PI / 2), s * 0.046, 1.437, 0.142, trim)), ball(0.024, 0, 1.437, 0.15, dark(trim, 0.7)));
  if (has('scarf')) on(CHEST, at(new THREE.TorusGeometry(0.115, 0.05, 8, 18).rotateX(Math.PI / 2 + 0.12), 0, 1.462, 0.008, trim), box(0.095, 0.25, 0.035, 0.085, 1.33, 0.194, trim, 0.85), box(0.095, 0.02, 0.037, 0.085, 1.215, 0.194, dark(trim, 0.6)));
  if (has('headset')) head(at(new THREE.TorusGeometry(0.196, 0.019, 6, 18, Math.PI), 0, 1.68, -0.01, '#f4f4f0'), ...pair((s) => at(new THREE.CylinderGeometry(0.066, 0.066, 0.055, 14).rotateZ(Math.PI / 2), s * 0.188, 1.66, -0.005, trim)), at(new THREE.CapsuleGeometry(0.009, 0.15, 3, 6).rotateX(Math.PI / 2 - 0.35), 0.165, 1.6, 0.075, '#23252c'), ball(0.022, 0.15, 1.572, 0.152, '#23252c'));
  if (has('mohawk')) head(...[-0.13, -0.075, -0.015, 0.045, 0.1].map((z, k) => at(new THREE.ConeGeometry(0.075, 0.26, 7).scale(0.5, 1, 1).rotateX(z * 4), 0, 1.79 + [0.05, 0.1, 0.12, 0.1, 0.05][k], z * 1.25, hair)));
  [1, -1].forEach((s, i) => {
    const x = s * WIDE, h = s * STANCE, arm = (...list) => bend(FORE[i], ARM[i], ELBOW - 0.055, ELBOW + 0.055, ...list), leg = (...list) => bend(SHIN[i], LEG[i], KNEE - 0.06, KNEE + 0.06, ...list);
    if (bare) { arm(loft(aside(BARE_ARM, x), skin, 10)); on(ARM[i], loft(aside(CAP_SLEEVE, x), coat, 12)); } else arm(loft(aside(SLEEVE, x), (y) => (y < 0.895 ? trim : coat), 12));
    on(FORE[i], rod(0.036, 0.88, 0.8, x, 0, skin), loft([[0.683, 0.018, 0.03, 0.012, x], [0.695, 0.03, 0.05, 0.01, x], [0.745, 0.036, 0.058, 0.005, x], [0.8, 0.038, 0.058, 0.002, x], [0.835, 0.034, 0.042, 0, x]], skin, 9), at(new THREE.CapsuleGeometry(0.019, 0.045, 3, 7).rotateX(-0.5), x - s * 0.012, 0.785, 0.06, skin));      // palm, fingers together, thumb forward
    leg(loft(aside(bare ? BARE_LEG : TROUSER, h), bare ? skin : legs, 12)); on(SHIN[i], loft(aside(SHOE, h), (y) => (y < 0.036 ? sole : shoe), 12, 2.4));
  });
  if (l.bag) on(FORE[1], box(0.1, 0.24, 0.34, -0.26, 0.53, 0.01, trim), box(0.03, 0.09, 0.05, -0.26, 0.685, 0.01, dark(trim, 0.7)));
  return mergeGeometries(parts);
}

const cache = new Map(), MAT = new THREE.MeshLambertMaterial({ vertexColors: true }), AROUND = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 1.5);
/** What a street person is drawn at: a touch larger than life, to read from a moving cab. In the cab they are life-size. */
export const STREET = 1.22, SEATED = 0.82;

/** Someone with joints. `set(pose)` moves them; see poses.js. */
export class Person {
  /** @param slot a model to wear (models.js). They start out in the built-in shape and change into it when it arrives, in whatever pose they are in. */
  constructor(who, slot = null) {
    const key = who?.id || 'rider'; if (!cache.has(key)) { const l = lookOf(who); cache.set(key, { l, geo: rigged(l) }); }
    const { l, geo } = cache.get(key), bones = BONES.map(([name, up, x, y]) => { const b = new THREE.Bone(); b.name = name; const p = up < 0 ? [0, 0, 0] : BONES[up]; b.position.set(x - (up < 0 ? 0 : p[2]), y - (up < 0 ? 0 : p[3]), 0); return b; });
    BONES.forEach(([, up], i) => { if (up >= 0) bones[up].add(bones[i]); });
    this.who = who; this.size = l.size; this.bones = bones; this.pose = newPose(); this.phase = 0; this.group = new THREE.Group();
    const m = this.mesh = new THREE.SkinnedMesh(geo, MAT); m.castShadow = true; m.boundingSphere = AROUND.clone(); m.add(bones[HIPS]); this.group.add(m); this.group.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones), m.matrixWorld); this.hip = BONES[HIPS][3]; this.over = 1.955 - this.hip; this.scale(STREET);
    if (slot) loadPerson(slot).then((model) => { if (model && !this.gone) this.wear(model); });
  }
  /** Same person, same place, someone else's body. */
  wear(model) {
    const old = this.mesh, was = this.hip, m = model.mesh(); m.mesh.castShadow = old.castShadow; m.mesh.boundingSphere = AROUND.clone(); this.model = m; this.mesh = m.mesh; this.group.add(m.mesh); old.removeFromParent(); old.skeleton.dispose();
    this.hip = model.hip; this.over = model.over; if (this.sat !== undefined && this.group.position.y === this.sat - was * this.group.scale.x) this.group.position.y = this.sat - this.hip * this.group.scale.x; this.set();
  }
  shadow(on) { this.mesh.castShadow = on; }
  scale(k) { this.group.scale.setScalar(k * this.size); return this; }
  set(p = this.pose) {
    if (this.model) { this.model.set(p); return this; }
    const b = this.bones; b[HIPS].position.y = BONES[HIPS][3] + p.y; b[HIPS].rotation.set(p.pitch, 0, -p.roll); b[CHEST].rotation.set(p.bend, p.twist, -p.side); b[HEAD].rotation.set(p.nod, p.look, -p.tilt, 'YXZ');
    b[ARM[0]].rotation.set(-p.armL, 0, p.outL); b[ARM[1]].rotation.set(-p.armR, 0, -p.outR); b[FORE[0]].rotation.x = -p.elbowL; b[FORE[1]].rotation.x = -p.elbowR;
    b[LEG[0]].rotation.x = -p.hipL; b[LEG[1]].rotation.x = -p.hipR; b[SHIN[0]].rotation.x = p.kneeL; b[SHIN[1]].rotation.x = p.kneeR;
    b[SKIRT].rotation.x = -(p.hipL + p.hipR) * 0.45; b[SKIRT].scale.z = 1 + Math.abs(p.hipL - p.hipR) * 0.4; return this;
  }
  /** Tall hats come off in the cab. */
  hat(on) { if (!this.model) this.bones[HAT].scale.setScalar(on ? 1 : 0.001); }
  dispose() { this.gone = true; this.group.removeFromParent(); this.mesh.skeleton.dispose(); }
}

/** A cabbie, as cabbie() in roster.js describes them: in the model the content names for them, once it is in; else, and until then, in the built-in shape. */
export const driverPerson = (who) => new Person(who, slotOf('driver', who.model));

/** Sidewalk crowd: one shape, one draw call. Legs, knees and arms swing on the graphics card; colours, sleeves, hats, hair and skirts come per person.
 *  aux.x is the part (0 body, 1 left leg, 2 right leg, 3 left arm, 4 right arm, 5 a cap, 6 long hair, 7 a skirt), aux.y whose colour it takes (0 shirt, 1 skin, 2 hair, 3 legs, 4 its own, 5 forearm: skin or sleeve). */
function crowdGeo() {
  const parts = [], W = '#ffffff', some = (rows, ...k) => k.map((i) => rows.at(i)), add = (part, tone, ...list) => { for (const g of list) { const p = g.attributes.position, n = p.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const k = i - (i % 3); a[i * 2] = part; a[i * 2 + 1] = typeof tone === 'function' ? tone((p.getY(k) + p.getY(k + 1) + p.getY(k + 2)) / 3) : tone; } g.setAttribute('aux', new THREE.BufferAttribute(a, 2)); parts.push(g); } };
  add(0, 0, loft(some(TRUNK.jacket, 1, 4, 6, 7, 8, 11), W, 10, SQUARE)); add(0, 1, tube(0.07, 0.075, 0.1, 0, 1.5, -0.008, W), big(loft(some(SKULL, 0, 2, 3, 5, 7, 9), W, 8, 2.2)));
  add(0, 2, big(at(new THREE.SphereGeometry(0.186, 9, 4, 0, Math.PI * 2, 0, Math.PI * 0.54).scale(1, 1.06, 1.02).rotateX(-0.44), 0, 1.668, -0.002, W)));
  add(0, 4, ...[-1, 1].map((s) => big(box(0.028, 0.046, 0.016, s * 0.054, 1.685, 0.147, '#1b1a20'))));
  add(5, 0, big(at(new THREE.SphereGeometry(0.202, 9, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.92, 1.02), 0, 1.735, -0.01, W)), big(box(0.24, 0.024, 0.17, 0, 1.745, 0.22, '#9a9aa2')));
  add(6, 2, big(loft([[1.33, 0.1, 0.045, -0.13], [1.45, 0.155, 0.062, -0.13], [1.62, 0.178, 0.12, -0.065], [1.74, 0.14, 0.11, -0.045]], W, 7))); add(7, 0, loft([[0.52, 0.29, 0.26], [0.78, 0.258, 0.21], [1.02, 0.216, 0.16]], W, 10, SQUARE));
  [1, -1].forEach((s, i) => {
    add(1 + i, 3, loft(aside([...some(TROUSER, 1, 3, 5, 7), [HAUNCH, 0.098, 0.115], [0.95, 0.06, 0.07]], s * STANCE), W, 7)); add(1 + i, 4, loft(aside(some(SHOE, 1, 2, 4, 7), s * STANCE), '#2b2932', 7, 2.4));
    add(3 + i, (y) => (y < ELBOW ? 5 : 0), loft(aside(some(SLEEVE, 1, 5, 7, 8, 9, 10), s * WIDE), W, 7)); add(3 + i, 1, loft([[0.69, 0.028, 0.045, 0.01, s * WIDE], [0.76, 0.04, 0.062, 0.004, s * WIDE], [0.87, 0.036, 0.042, 0, s * WIDE]], W, 6));
  });
  return mergeGeometries(parts);
}
const SWING = `
  attribute vec2 aux; attribute vec2 aWalk; attribute vec3 aSkin, aHair, aLegs, aKind;
  vec3 turn(vec3 p, float y, float a) { float c = cos(a), s = sin(a); p.y -= y; p.yz = mat2(c, s, -s, c) * p.yz; p.y += y; return p; }
  /* aWalk: how far through a stride, and how far into a dive, or -1 to stand still. aKind: 1 a cap or 2 long hair, 1 for long sleeves, 1 for a skirt; what someone doesn't wear is folded away inside them */
  vec3 stride(vec3 p, float lever) {
    if (aux.x > 4.5) return (aux.x > 6.5 ? aKind.z > .5 : abs(aKind.x - (aux.x - 4.)) < .5) ? p : vec3(0., aux.x > 6.5 ? 1. : 1.7, 0.) * lever;
    if (aux.x < .5) return p; bool right = mod(aux.x, 2.) < .5; float f = aWalk.x + (right ? 3.14159 : 0.), s = sin(f), calm = 1. - abs(aWalk.y);
    if (aux.x < 2.5) { if (position.y < ${KNEE - 0.001}) p = turn(p, ${KNEE} * lever, max(0., cos(f)) * .8 * calm); return turn(p, ${HAUNCH} * lever, -s * .5 * calm); }
    if (position.y < ${ELBOW - 0.001}) p = turn(p, ${ELBOW} * lever, -.4); return turn(p, ${SHOULDER} * lever, s * .45 * calm - max(aWalk.y, 0.) * 2.8);
  }`;
export function crowd(count, light) {
  const strides = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${SWING}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = stride(objectNormal, 0.);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = stride(transformed, 1.);').replace('#include <color_vertex>', 'vColor = color * (aux.y < .5 ? instanceColor : aux.y < 1.5 ? aSkin : aux.y < 2.5 ? aHair : aux.y < 3.5 ? aLegs : aux.y < 4.5 ? vec3(1.) : mix(aSkin, instanceColor, aKind.y));'); };
  const geo = crowdGeo(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), per = (k, n, use = THREE.StaticDrawUsage) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * n), n).setUsage(use); geo.setAttribute(k, a); return a; };
  const walk = per('aWalk', 2, THREE.DynamicDrawUsage), tones = [per('aSkin', 3), per('aHair', 3), per('aLegs', 3)], kind = per('aKind', 3); if (light) light.light(mat, 12); extend(mat, 'crowd', strides);
  const mesh = new THREE.InstancedMesh(geo, mat, count); mesh.castShadow = true; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.customDepthMaterial = extend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'crowd', strides);
  return { mesh, walk, tones, kind };
}
