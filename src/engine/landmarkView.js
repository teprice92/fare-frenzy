// Models of the headline landmarks, made in code. Sizes, solids and icons are in landmarkKinds.js; a builder here has the same name as its kind.
// Looks only. Every shape and name is made up: these are nods to kinds of building, not copies of any one of them.
//
// A builder draws in its own frame: x to the right and z towards the crossing, metres, y from the ground, origin in the middle of the footprint.
// Each landmark ends up as one lit mesh, one glowing mesh and one of lettering, plus whatever moves. Nothing is allocated per frame.
import * as THREE from 'three';
import { box, merge, tint } from './geo.js';
import { colorOf, KINDS } from './landmarkKinds.js';
import { BAY } from './landmarkBay.js';
import { MORE } from './landmarkMore.js';
import { hash } from './look.js';
import { BULBS, PULSE, STEADY, SWEEP, Tubes, water } from './neon.js';
import { Screens } from './tokyo.js';

const C = (h) => new THREE.Color(h), hot = (c, k) => C(c).multiplyScalar(k), UP = new THREE.Vector3(0, 1, 0), TAU = Math.PI * 2;
const BULB = '#ffc069', WARM = '#ffcf8a', PINK = '#ff48ce', CYAN = '#4fd8ff', VIOLET = '#a06bff', GOLD = '#ffb84a', WHITE = '#f6f1e6';
/** Turned about the origin by quarter k. */
const spin = (k, x, z) => (k === 1 ? [z, -x] : k === 2 ? [-x, -z] : k === 3 ? [-z, x] : [x, z]);

/** Lettering of one map's landmarks, one texture. White, so each card's own colour tints it. */
class Words {
  constructor() { this.list = []; this.uses = []; }
  id(text) { let k = this.list.indexOf(text); if (k < 0) { k = this.list.length; this.list.push(text); } return k; }
  /** Once every landmark is built and all words are known. */
  texture() {
    const n = Math.max(1, this.list.length), H = Math.min(4096, 2 ** Math.ceil(Math.log2(n * 128))), row = H / n, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = 1024; cv.height = H; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff';
    this.list.forEach((t, k) => { let size = Math.min(150, row * 1.05); do g.font = `800 ${size -= 2}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`; while (g.measureText(t).width > 990); const w = g.measureText(t).width; g.save(); g.translate(512, (k + 0.54) * row); g.scale(Math.min(1.6, 990 / w), 1); g.fillText(t, 0, 0); g.restore(); });
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; for (const { uv, k } of this.uses) for (let i = 1; i < uv.length; i += 2) uv[i] = 1 - ((k[(i - 1) / 2] + 1 - uv[i]) * row) / H; return t;
  }
}

/** Collects the parts of one landmark. */
class Kit {
  constructor(ctx, h) { Object.assign(this, { ctx, h, night: ctx.night, name: h.name.toUpperCase(), solid: [], glow: new Tubes(), text: { p: [], uv: [], c: [], k: [] }, screens: null, extra: [], moving: [] }); this.color = colorOf(h.kind); }
  add(...g) { this.solid.push(...g); return this; }
  /** Boxes and round things stand ON y. */
  box(w, h, d, x, y, z, c, taper) { return this.add(box(w, h, d, x, y + h / 2, z, c, taper)); }
  cyl(top, foot, h, x, y, z, c, n = 14, open = false) { return this.add(tint(new THREE.CylinderGeometry(top, foot, h, n, 1, open).translate(x, y + h / 2, z), c)); }
  /** A pyramid roof over w by d. */
  roof(w, h, d, x, y, z, c) { return this.add(tint(new THREE.ConeGeometry(Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(w, h, d).translate(x, y + h / 2, z), c)); }
  /** A ridge roof, gable to the front. */
  gable(w, h, d, x, y, z, c) { const s = new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, h)]); return this.add(tint(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(x, y, z - d / 2), c)); }
  dome(r, x, y, z, c, sy = 1, n = 22) { return this.add(tint(new THREE.SphereGeometry(r, n, 10, 0, TAU, 0, Math.PI / 2).scale(1, sy, 1).translate(x, y, z), c)); }
  ball(r, x, y, z, c, n = 12) { return this.add(tint(new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)).translate(x, y, z), c)); }
  /** A round bar from a to b. */
  bar(a, b, t, c, n = 5) { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); return this.add(tint(new THREE.CylinderGeometry(t, t, L, n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), c)); }
  /** Rings [radius, height] stacked into one skin. */
  lathe(rings, x, z, c, n = 24) { return this.add(tint(new THREE.LatheGeometry(rings.map(([r, y]) => new THREE.Vector2(r, y)), n).translate(x, 0, z), c)); }
  line(a, b, t, c, mode = STEADY, k = 1.8) { this.glow.line(a, b, t, hot(c, this.night ? k : 1.05), mode); return this; }
  path(p, t, c, mode = STEADY, k = 1.8) { this.glow.path(p, t, hot(c, this.night ? k : 1.05), mode); return this; }
  circle(r, x, y, z, t, c, mode = STEADY, n = 36, k = 1.8) { return this.path(Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * TAU) * r, y, z + Math.sin((i / n) * TAU) * r]), t, c, mode, k); }
  rim(w, d, x, y, z, t, c, mode = STEADY, k = 1.8) { this.glow.rim({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2 }, y, t, hot(c, this.night ? k : 1.05), mode); return this; }
  /** A flat panel on side `k` of a box: 0 front, 1 right, 2 back, 3 left. s runs left to right for someone looking at it, `out` is the distance from the box's middle. */
  face(k, s, y, w, h, out, x = 0, z = 0) { return [[s - w / 2, y], [s + w / 2, y], [s + w / 2, y + h], [s - w / 2, y + h]].map(([a, b]) => { const [p, q] = spin(k, a, out); return [x + p, b, z + q]; }); }
  panel(k, s, y, w, h, out, c, x, z) { this.glow.quad(...this.face(k, s, y, w, h, out, x, z), C(c)); return this; }
  /** Rows of windows on some sides of a box w by d. Lit at night, dark glass by day. */
  windows(w, d, x, z, y0, y1, { sides = [0, 1, 2, 3], bay = 3.4, row = 3.8, fill = 0.55, tall = 0.52, tone = WARM, lit = 0.62, glass = '#2c4250' } = {}) {
    const rows = Math.max(1, Math.floor((y1 - y0) / row)), seed = `${this.h.kind}${x}${z}${y0}`; for (const k of sides) { const len = k % 2 ? d : w, out = (k % 2 ? w : d) / 2 + 0.08, n = Math.max(1, Math.floor((len - 1) / bay)), b = len / n; for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) { const v = hash(seed + k, r * 97 + i), on = this.night && v < lit, c = on ? hot(v < 0.08 ? '#bcd6ff' : tone, 0.5 + v * 0.7) : C(this.night ? '#1a1f33' : glass); this.glow.quad(...this.face(k, (i + 0.5) * b - len / 2, y0 + r * row + row * 0.2, b * fill, row * tall, out, x, z), c); } } return this;
  }
  /** Lettering on side `k`, centred at height y. A height of 0 fits it to the width. */
  word(text, y, w, h, out, c = '#ffffff', k = 0, s = 0, x = 0, z = 0) {
    const t = this.text, id = this.ctx.words.id(text), q = this.face(k, s, y - h / 2, w, h, out, x, z), u = [[0, 0], [1, 0], [1, 1], [0, 1]], col = hot(c, this.night ? 1.5 : 1);
    for (const i of [0, 1, 2, 0, 2, 3]) { t.p.push(...q[i]); t.uv.push(...u[i]); t.c.push(col.r, col.g, col.b); t.k.push(id); } return this;
  }
  /** A sign board on side k: dark panel, letters and a frame of bulbs. */
  sign(text, y, w, h, out, { k = 0, s = 0, x = 0, z = 0, c = '#ffffff', back = '#15131f', frame = BULB, mode = BULBS, t = 0.45 } = {}) {
    const [a, b] = spin(k, s, out - 0.35); this.box(k % 2 ? 0.6 : w + 0.8, h + 0.8, k % 2 ? w + 0.8 : 0.6, x + a, y - h / 2 - 0.4, z + b, back); this.word(text, y, w * 0.95, h * 0.86, out + 0.04, c, k, s, x, z);
    if (frame) { const q = this.face(k, s, y - h / 2 - 0.2, w + 0.4, h + 0.4, out + 0.1, x, z); this.path([...q, q[0]], t, frame, this.night ? mode : STEADY, 2.1); } return this;
  }
  /** A pane of moving light (tokyo.js). */
  screen(k, s, y, w, h, out, seed, one, two, x, z) { (this.screens ||= new Screens()).add(...this.face(k, s, y, w, h, out, x, z), w, h, seed, hot(one, 1.1), hot(two, 1.1)); return this; }
  /** Light thrown on the ground, in map metres. */
  shine(x, z, r, c, power = 0.8) { if (!this.ctx.light) return this; const [a, b] = this.at(x, z); this.ctx.light.add(a, b, r, C(c), power); this.ctx.light.mirror?.add(a, b, Math.min(5, r * 0.2), C(c), power * 1.4); return this; }
  at(x, z) { const [a, b] = spin(this.h.turn, x, z); return [this.h.x + a, this.h.z + b]; }
  /** Something that moves: a group of its own parts, and what to do with it at a time in seconds. */
  mover(x, y, z, draw, move) { const sub = new Kit(this.ctx, this.h); draw(sub); const g = sub.group(); g.position.set(x, y, z); this.extra.push(g); this.moving.push((t) => move(g, t)); return g; }

  /** Beam of light into the sky. */
  beam(x, y, z, r, len, c, power = 0.3) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 0.12, len, 18, 1, true).translate(0, len / 2, 0), this.ctx.beam(c, power)); m.position.set(x, y, z); m.renderOrder = 6; m.frustumCulled = false; this.extra.push(m); return m; }
  /** A tower whose half-width narrows with height as `half(t)`: legs, crosses and rings. */
  lattice(x, z, h, half, n, tone, thick = 0.4, ease = 0.85) {
    const at = (t, k) => { const r = half(t), [a, b] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][k % 4]; return [x + a * r, t * h, z + b * r]; };
    for (let i = 0; i < n; i++) { const a = (i / n) ** ease, b = ((i + 1) / n) ** ease, c = tone(i, a), w = thick * (1 - a * 0.6); for (let q = 0; q < 4; q++) { this.bar(at(a, q), at(b, q), w, c, 4); this.bar(at(a, q), at(b, q + 1), w * 0.42, c, 4); this.bar(at(a, q + 1), at(b, q), w * 0.42, c, 4); this.bar(at(b, q), at(b, q + 1), w * 0.5, c, 4); } } return at;
  }
  /** A big wheel that turns slowly, on two A-frames. */
  wheel({ R, H, cars = 16, cabin = '#e9e2f5', rim = '#cfc7e6', legs = '#a79fc6', tones, wide = 2.4, base, rate = 0.05 }) {
    const N = 48, pt = (k, r, e) => [Math.cos((k / N) * TAU) * r, Math.sin((k / N) * TAU) * r, e];
    this.mover(0, H, 0, (k) => { for (const e of [-wide, wide]) for (let i = 0; i < N; i++) { const c = tones[Math.floor((i / N) * tones.length * 2) % tones.length]; if (this.night) { k.line(pt(i, R, e), pt(i + 1, R, e), 0.9, c, SWEEP); if (i % 3 === 0) k.line(pt(i, 2.2, e), pt(i, R, e), 0.24, tones[(i / 3) % tones.length], PULSE, 1.2); } else { k.bar(pt(i, R, e), pt(i + 1, R, e), 0.34, c, 5); if (i % 3 === 0) k.bar(pt(i, 2, e), pt(i, R, e), 0.13, rim, 4); } if (i % 2 === 0) k.bar(pt(i, R - 2.2, e), pt(i + 2, R - 2.2, e), 0.16, rim, 4); }
      for (let i = 0; i < N; i += 4) k.bar(pt(i, R, -wide), pt(i, R, wide), 0.2, rim, 4); k.add(tint(new THREE.CylinderGeometry(2.2, 2.2, wide * 2 + 2.4, 16).rotateX(Math.PI / 2), rim)); }, (g, t) => { g.rotation.z = t * rate; });
    // Cabins hang level: they ride the rim without turning with it.
    const car = merge([box(2.9, 2.5, 2.9, 0, -2.2, 0, cabin), box(3.1, 0.5, 3.1, 0, -0.9, 0, tones[0]), box(2.95, 1, 2.95, 0, -1.8, 0, this.night ? '#ffe2a8' : '#36505f'), box(0.2, 1.2, 0.2, 0, -0.4, 0, rim)].map((g) => (g.index ? g.toNonIndexed() : g))), m = new THREE.InstancedMesh(car, this.ctx.solid(this.night ? 0.75 : 0), cars), M = new THREE.Matrix4(); m.position.y = H; m.castShadow = true; m.frustumCulled = false;
    const ride = (t) => { for (let i = 0; i < cars; i++) { const a = t * rate + (i / cars) * TAU; m.setMatrixAt(i, M.makeTranslation(Math.cos(a) * R, Math.sin(a) * R, 0)); } m.instanceMatrix.needsUpdate = true; }; ride(0); this.extra.push(m); this.moving.push(ride);
    for (const e of [-1, 1]) { for (const s of [-1, 1]) this.bar([s * R * 0.6, 0, e * (wide + 4.4)], [0, H, e * (wide + 1.2)], 0.75, legs, 8); this.bar([-R * 0.27, H * 0.55, e * (wide + 2.6)], [R * 0.27, H * 0.55, e * (wide + 2.6)], 0.4, legs, 6); if (this.night) for (const s of [-1, 1]) this.line([s * R * 0.6, 1, e * (wide + 5.2)], [0, H, e * (wide + 2)], 0.3, tones[0], SWEEP, 1.5); }
    if (base) this.box(...base);
  }
  /** A round fir, palm or shrub, for forecourts. */
  palm(x, z, s = 1) { this.cyl(0.18 * s, 0.32 * s, 7 * s, x, 0, z, '#9a7c58', 6); for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; this.add(tint(new THREE.BoxGeometry(0.6 * s, 0.08, 2.8 * s).translate(0, 0, 1.4 * s).rotateX(0.42).rotateY(a).translate(x, 7 * s, z), k % 2 ? '#4f9a45' : '#458c40')); } return this; }
  /** A clock face on side q of a tower, its middle at height y, `out` from the tower's axis. */
  clock(q, y, r, out, x = 0, z = 0) { clock(this, q, y, r, out, x, z); return this; }
  shrub(x, z, r = 1.2, c = '#4f8a4a') { return this.add(tint(new THREE.IcosahedronGeometry(r, 1).scale(1, 0.8, 1).translate(x, r * 0.5, z), c)); }

  group() {
    const g = new THREE.Group(), { ctx } = this;
    if (this.solid.length) { const m = new THREE.Mesh(merge(this.solid.map((s) => { const f = s.index ? s.toNonIndexed() : s; f.deleteAttribute('uv'); return f; })), ctx.solid(this.flood)); m.castShadow = m.receiveShadow = true; g.add(m); }
    if (this.glow.p.length) { const m = this.glow.mesh(ctx.time); m.material.dispose(); m.material = ctx.tubes ||= m.material; g.add(m); }
    if (this.screens) g.add(this.screens.mesh(ctx.time, ctx.haze)); if (this.text.p.length) { const { p, uv, c, k } = this.text, o = new THREE.BufferGeometry(), m = new THREE.Mesh(o, ctx.lettering); ctx.words.uses.push({ uv, k }); m.renderOrder = 1; ctx.late.push(() => { o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); o.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); o.computeBoundingSphere(); }); g.add(m); }
    if (this.extra.length) g.add(...this.extra); return g;
  }
}

const BUILD = {
  // ---- Las Vegas ----
  /** A white needle on three legs, a flying saucer of a restaurant near the top. */
  needle(k) {
    const z = 9, W = '#e9e4f2'; k.lathe([[7.2, 0], [5, 14], [3.8, 40], [3.2, 80], [3.4, 104], [6, 110]], 0, z, W, 18); for (let q = 0; q < 3; q++) { const a = (q / 3) * TAU + Math.PI / 6, p = (r, y) => [Math.cos(a) * r, y, z + Math.sin(a) * r]; for (let i = 0; i < 6; i++) { const f = (u) => 3 + 9.5 * (1 - u) ** 2.4; k.bar(p(f(i / 6), (i / 6) * 74), p(f((i + 1) / 6), ((i + 1) / 6) * 74), 1.05 - i * 0.09, '#d3cce4', 7); } k.line(p(4.6, 66), p(4.6, 104), 0.5, q ? PINK : CYAN, SWEEP); }
    k.lathe([[5, 107], [13.5, 112], [15.5, 115], [15.5, 117.5], [13, 119], [13, 122], [10.5, 124.5], [5, 127], [2.4, 131], [1.1, 138], [0.25, 152]], 0, z, W, 32); k.circle(15.7, 0, 116.2, z, 1.3, PINK, SWEEP); k.circle(13.2, 0, 120.6, z, 2, WARM, STEADY, 36, 1.3); k.circle(10.8, 0, 124.6, z, 0.6, CYAN, PULSE); k.circle(14.4, 0, 113, z, 0.7, VIOLET, SWEEP); k.line([0, 138, z], [0, 152, z], 0.9, '#ff3a2c', PULSE, 2.2);
    for (let y = 12; y < 100; y += 11) k.circle(3.6 + 3.6 * (1 - y / 100) ** 2, 0, y, z, 0.35, y % 2 ? PINK : CYAN, PULSE, 20, 1.4);
    k.box(52, 13, 20, 0, 0, -12, '#4b3b78').windows(52, 20, 0, -12, 1, 6, { sides: [0], bay: 3, row: 5, tall: 0.7, lit: 1 }).rim(52, 20, 0, 13.1, -12, 0.6, PINK, SWEEP).rim(52, 20, 0, 8, -12, 0.4, BULB, BULBS); k.sign(k.name, 17.4, 40, 6, 0, { z: -6, c: '#ffffff', frame: PINK, mode: SWEEP }); k.sign(k.name, 4.4, 24, 3.6, 21.4, { frame: PINK, mode: SWEEP }); k.shine(0, 14, 34, PINK, 1).shine(-20, 8, 24, CYAN).shine(20, 8, 24, VIOLET); for (const x of [-22, 22]) k.palm(x, 6, 1.2);
  },
  /** An iron tower with a casino behind it. */
  parisTower(k) {
    const z = 11, half = (t) => 12.6 * (1 - t) ** 2.1 + 0.9, IRON = '#b08a5c'; k.lattice(0, z, 98, half, 15, () => IRON, 0.85); for (const [t, w] of [[0.17, 2.6], [0.4, 2]]) { const r = half(t) + w; k.box(r * 2, 2.4, r * 2, 0, t * 98, z, '#8d6d49').rim(r * 2, r * 2, 0, t * 98 + 2.6, z, 0.55, GOLD, BULBS, 2.2).rim(r * 2, r * 2, 0, t * 98, z, 0.35, GOLD, STEADY); }
    k.box(5, 3.6, 5, 0, 92, z, '#8d6d49').rim(5.4, 5.4, 0, 94, z, 1.4, WARM, STEADY); k.cyl(0.2, 1.4, 10, 0, 97, z, IRON, 8).line([0, 105, z], [0, 107, z], 1.4, '#fff0c8', PULSE, 3);
    for (let q = 0; q < 4; q++) { const [cx, cz] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][q]; for (let i = 0; i < 12; i++) { const a = (i / 12) ** 0.85, b = ((i + 1) / 12) ** 0.85, o = 0.7, p = (t) => [cx * (half(t) + o), t * 98, z + cz * (half(t) + o)]; k.line(p(a), p(b), 0.42, GOLD, SWEEP, 1.7); } const arch = []; for (let i = 0; i <= 14; i++) { const u = (i / 14) * 2 - 1, [a, b] = spin(q, u * 10, half(0.09)); arch.push([a, 14.5 * Math.sqrt(1 - u * u * 0.92), z + b]); } for (let i = 1; i < arch.length; i++) k.bar(arch[i - 1], arch[i], 0.5, IRON, 5); k.path(arch, 0.3, GOLD, BULBS, 2); }
    k.box(70, 12, 20, 0, 0, -20, '#d9c7b4').box(72, 0.7, 22, 0, 12, -20, '#efe3d2'); k.add(tint(new THREE.CylinderGeometry(Math.SQRT1_2 * 0.84, Math.SQRT1_2, 1, 4, 1).rotateY(Math.PI / 4).scale(70, 7, 20).translate(0, 16.2, -20), '#51608a')); k.windows(70, 20, 0, -20, 1.5, 12, { sides: [0, 1, 3], row: 5, tall: 0.6, bay: 4, lit: 0.85 }).rim(72, 22, 0, 12.8, -20, 0.4, BULB, BULBS); for (const x of [-35, 35]) k.cyl(5, 5, 17, x * 0.93, 0, -11, '#d9c7b4', 14).add(tint(new THREE.ConeGeometry(5.8, 8, 14).translate(x * 0.93, 21, -11), '#51608a'));
    k.sign(k.name, 16.6, 36, 5.4, 0, { z: -9, frame: '#ff6f9c', back: '#2a1a34' }); k.sign(k.name, 4.4, 24, 3.6, 28, { frame: '#ff6f9c', back: '#2a1a34' }); k.shine(0, 14, 36, GOLD, 1.3).shine(-24, 2, 22, '#ff6f9c').shine(24, 2, 22, CYAN);
  },
  /** A curved hotel over a lake that dances. The lake is a real hole: see `pools`. */
  fountainLake(k) {
    const W = '#e8d6b4'; for (const [x, z, w, h] of [[0, -23, 34, 44], [-30, -22, 28, 36], [30, -22, 28, 36]]) { k.box(w, h, 13, x, 0, z, W).box(w + 1.4, 1.2, 14.4, x, h, z, '#c49a6c').windows(w, 13, x, z, 8, h - 2, { sides: [0, 1, 3], bay: 3.2, lit: 0.6 }).rim(w, 13, x, h + 1.4, z, 0.5, CYAN, SWEEP); }
    k.cyl(8, 8, 3.6, 0, 45, -23, W, 18).dome(8, 0, 48.6, -23, '#5fa7a0', 0.8).cyl(0.2, 0.5, 5, 0, 54.5, -23, '#e9c46a', 6); k.box(92, 5.4, 6, 0, 0, -14.5, '#d8c19a').windows(92, 6, 0, -14.5, 0.4, 5, { sides: [0], row: 4.6, bay: 4.4, tall: 0.72, lit: 1 }).rim(92, 6, 0, 5.6, -14.5, 0.4, BULB, BULBS); k.sign(k.name, 41, 28, 5, 0, { z: -16, back: '#1b2440', frame: CYAN, mode: SWEEP }); k.sign(k.name, 8.4, 30, 4.4, 0, { z: -11.2, back: '#1b2440', frame: BULB });
    for (const [w, d, z] of [[92, 32, 10]]) { for (const s of [-1, 1]) { for (let i = 0; i <= 30; i++) k.box(0.34, 1, 0.34, (i / 30 - 0.5) * w, 0, z + (s * d) / 2 + s * 0.8, '#efe6d6'); k.box(w + 2, 0.24, 0.6, 0, 1, z + (s * d) / 2 + s * 0.8, '#efe6d6'); k.line([-w / 2, 0.4, z + (s * d) / 2 + s * 0.5], [w / 2, 0.4, z + (s * d) / 2 + s * 0.5], 0.24, CYAN, SWEEP); } }
    const jets = []; for (let i = 0; i < 19; i++) { const x = (i - 9) * 4.6; jets.push([x, 12 + Math.sin(i * 0.9) * 4, 14 + (i % 3 ? 0 : 9) + (i === 9 ? 13 : 0), 1.7]); } for (let i = 0; i < 26; i++) { const a = (i / 26) * TAU; jets.push([Math.cos(a) * 17, 10 + Math.sin(a) * 9, 10, 1.2]); } k.extra.push(water(jets.map(([x, z, h, r]) => [x, -0.8, z, h, r]), [CYAN, '#ffffff', PINK, VIOLET].map(C), k.ctx.time)); for (let i = -4; i <= 4; i++) k.shine(i * 11, 10, 24, i % 2 ? CYAN : PINK, 0.9);
  },
  /** Black glass, bright edges, and a lamp that can be seen from anywhere. */
  pyramid(k) {
    const r = 41, h = 58, p = (t, q) => { const [a, b] = [[-1, 1], [1, 1], [1, -1], [-1, -1]][q % 4]; return [a * r * (1 - t), h * t, b * r * (1 - t)]; }; k.roof(r * 2, h, r * 2, 0, 0, 0, '#232038'); for (let q = 0; q < 4; q++) { k.line(p(0, q), p(1, q), 0.9, GOLD, SWEEP, 2.2); for (let i = 1; i < 14; i++) { const t = i / 15, a = p(t, q), b = p(t, q + 1), o = 1.012; k.line([a[0] * o, a[1], a[2] * o], [b[0] * o, b[1], b[2] * o], i % 3 ? 0.16 : 0.34, i % 3 ? '#8f7bd6' : GOLD, i % 3 ? PULSE : SWEEP, i % 3 ? 0.8 : 1.5); } }
    k.roof(8.6, 6.2, 8.6, 0, h - 5.8, 0, '#fff3cf').ball(1.6, 0, h, 0, '#fff7dd'); k.line([0, h - 5, 0], [0, h + 1, 0], 4, '#fff2c4', STEADY, 2.6); k.beam(0, h, 0, 16, 460, '#dfe6ff', 0.55);
    // A porch between two seated cats of nobody's design, and an obelisk.
    k.box(26, 11, 12, 0, 0, 36, '#b79a62').box(29, 1.8, 14, 0, 11, 36, '#d8bd82').windows(26, 12, 0, 36, 0.3, 8, { sides: [0], row: 7, bay: 5, tall: 0.8, lit: 1 }); k.sign(k.name, 16.2, 30, 5, 0, { z: 40, back: '#2a2015', frame: GOLD }); for (const s of [-1, 1]) { const x = s * 24; k.box(6, 3.6, 13, x, 0, 35, '#c9ab70').box(4.4, 8.4, 4.6, x, 3, 32, '#c9ab70').box(4.2, 4, 4.2, x, 10.6, 33, '#d8bd82').box(6, 4.6, 2.2, x, 9.6, 31.6, '#3d6fa8').box(1.4, 2.6, 5, x - 1.6, 3.2, 39, '#c9ab70').box(1.4, 2.6, 5, x + 1.6, 3.2, 39, '#c9ab70'); for (const e of [-0.9, 0.9]) k.panel(0, x + e, 12.6, 0.8, 0.5, 35.2, '#6ff3ff'); k.shine(x, 38, 18, GOLD, 1); }
    k.box(2.6, 22, 2.6, 36, 0, 38, '#c9ab70', 0.55).roof(1.5, 2.2, 1.5, 36, 22, 38, GOLD); k.shine(0, 44, 26, GOLD, 1.2);
  },
  vegasWheel(k) { k.wheel({ R: 38, H: 50, cars: 18, tones: [PINK, VIOLET, CYAN, '#ff8a5c'], base: [74, 1.6, 18, 0, 0, 0, '#3b3450'] }); k.rim(74, 18, 0, 1.8, 0, 0.5, BULB, BULBS); k.sign(k.name, 8, 30, 5, 0, { z: 8, frame: PINK, mode: BULBS }); for (const x of [-15, 15]) k.box(1, 6, 1, x, 0, 7.4, '#3b3450'); for (let i = -3; i <= 3; i++) k.shine(i * 11, 10, 22, i % 2 ? PINK : VIOLET, 0.8); },
  /** Storybook towers in every crayon colour. */
  castle(k) {
    const W = '#dfe3f4', caps = ['#d9415f', '#3f6fe0', '#e6a32e', '#7a4fd0']; const teeth = (w, d, x, y, z) => { for (let i = 0; i < Math.floor(w / 3); i++) for (const s of [-1, 1]) k.box(1.5, 1.6, 1, x + (i + 0.5) * 3 - w / 2, y, z + (s * d) / 2, W); }, tower = (r, h, x, z, n, cap = 13) => { const c = caps[n % 4]; k.cyl(r, r * 1.04, h, x, 0, z, W, 16).cyl(r * 1.16, r, 2, x, h - 0.4, z, '#c7cde6', 16).add(tint(new THREE.ConeGeometry(r * 1.3, cap, 16).translate(x, h + 1.6 + cap / 2, z), c)); k.circle(r * 1.22, x, h + 1.4, z, 0.4, ['#ff6f9c', CYAN, GOLD, VIOLET][n % 4], SWEEP, 22); k.bar([x, h + cap, z], [x, h + cap + 4.6, z], 0.12, '#cfd3e6'); k.add(tint(new THREE.BoxGeometry(2.4, 1.4, 0.1).translate(x + 1.2, h + cap + 3.7, z), c)); for (let y = 6; y < h - 4; y += 7) k.panel(0, 0, y, 1.1, 2.6, r * 1.05, WARM, x, z); };
    k.box(68, 20, 30, 0, 0, -15, W).windows(68, 30, 0, -15, 5, 19, { row: 5, bay: 4.4, fill: 0.34, tall: 0.6, lit: 0.8 }).rim(68, 30, 0, 20, -15, 0.4, CYAN, SWEEP); teeth(68, 30, 0, 20, -15); k.box(30, 30, 16, 0, 0, -18, '#cfd6ee').windows(30, 16, 0, -18, 21, 29, { sides: [0], row: 7, bay: 4, fill: 0.4, tall: 0.6, lit: 1 }); teeth(30, 16, 0, 30, -18);
    tower(6, 34, -36, 8, 0, 15); tower(6, 34, 36, 8, 1, 15); tower(5, 28, -12, 13, 2); tower(5, 28, 12, 13, 3); tower(4, 40, -12, -18, 1, 12); tower(4, 40, 12, -18, 0, 12); tower(5, 42, 0, -20, 2, 10); for (const s of [-1, 1]) k.box(20, 14, 3, s * 24, 0, 10, W).rim(20, 3, s * 24, 14.2, 10, 0.3, BULB, BULBS);
    k.box(15, 21, 4, 0, 0, 12.5, '#cfd6ee').panel(0, 0, 0.2, 9, 11, 14.6, '#ff9d4a').panel(0, 0, 0.2, 8, 10, 14.7, '#3a2230'); for (let i = -1; i <= 1; i++) k.box(0.3, 10, 0.3, i * 2.4, 0, 15, '#8a6a4a'); k.box(9, 0.5, 13, 0, 0.1, 21, '#7d5a3c'); k.sign(k.name, 24.6, 36, 5, 0, { z: 19, back: '#241c3e', frame: '#ff6f9c' }); k.shine(0, 20, 28, '#ff9d4a', 1.1).shine(-34, 14, 24, '#7aa2ff', 1).shine(34, 14, 24, PINK, 1);
  },
  /** Goes off every sixteen seconds. */
  volcano(k) {
    const N = 30, rows = [[33, 0], [27, 6], [21.5, 13], [15.5, 21], [10.5, 28], [8, 31], [6.4, 30], [5, 27]], geo = new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), N), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), f = 1 + 0.07 * Math.sin(a * 7) + 0.05 * Math.sin(a * 11 + p.getY(i) * 0.4); p.setX(i, x * f); p.setZ(i, z * f); } k.add(tint(geo, '#5a3f43')); k.flood = 0.35;
    k.add(tint(new THREE.CircleGeometry(6, 18).rotateX(-Math.PI / 2).translate(0, 28.2, 0), '#ff6a24')); k.circle(6.6, 0, 30.6, 0, 1, '#ff7a2c', PULSE, 24, 2.4); for (let q = 0; q < 7; q++) { const a = (q / 7) * TAU + 0.3, path = rows.slice(0, 6).reverse().map(([r, y], i) => { const b = a + Math.sin(i * 1.9 + q * 2) * 0.13, f = 1.035 + 0.07 * Math.sin(b * 7) + 0.05 * Math.sin(b * 11 + y * 0.4); return [Math.cos(b) * r * f, y + 0.35, Math.sin(b) * r * f]; }); k.path(path, 1.5 - (q % 3) * 0.35, q % 2 ? '#ff5a1c' : '#ff8a2c', SWEEP, 2); }
    k.extra.push(eruption(k.ctx.time)); k.sign(k.name, 7.4, 32, 5.4, 0, { z: 33, back: '#2a1414', frame: '#ff7a2c', mode: SWEEP }); for (const x of [-13, 13]) k.box(0.9, 5, 0.9, x, 0, 32.4, '#5a3f2c'); for (const [x, z] of [[-31, 28], [31, 28], [-34, 14], [34, 14], [-24, 32], [24, 32]]) k.palm(x, z, 1.1); for (let q = 0; q < 6; q++) k.shine(Math.cos(q * 1.05) * 24, Math.sin(q * 1.05) * 24, 24, '#ff6a24', 1);
  },
  /** The one everybody stops to photograph. */
  welcomeSign(k) {
    for (const s of [-1, 1]) { k.box(1.6, 27, 1.6, s * 10, 0, 0, '#e8e2f2').line([s * 10, 1, 1], [s * 10, 27, 1], 0.4, BULB, BULBS); k.box(4, 1, 4, s * 10, 0, 0, '#6d6486'); } const lozenge = (e, w, h, y) => Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * TAU, c = Math.cos(a), s = Math.sin(a), n = 2.4; return [Math.sign(c) * Math.abs(c) ** (2 / n) * w, y + Math.sign(s) * Math.abs(s) ** (2 / n) * h, e]; });
    const sh = new THREE.Shape(lozenge(0, 15.6, 7.6, 16).map(([x, y]) => new THREE.Vector2(x, y))); k.add(tint(new THREE.ExtrudeGeometry(sh, { depth: 1.6, bevelEnabled: false }).translate(0, 0, -0.8), '#fdf6ea')); k.flood = 0.85; for (const [f, e] of [[0, 1], [2, -1]]) { k.path(lozenge(e * 0.95, 15.6, 7.6, 16), 0.8, BULB, BULBS, 2.3); k.path(lozenge(e * 0.9, 14.6, 6.8, 16), 0.24, '#ff5d5d', STEADY); k.word('HOWDY!', 20, 17, 4.4, 0.98, '#d3203f', f).word('YOU MADE IT TO', 16.6, 13, 1.8, 0.98, '#2453b8', f).word('LAS VEGAS', 13.3, 22, 4.4, 0.98, '#d3203f', f).word('DRIVE FABULOUSLY', 10.3, 12, 1.4, 0.98, '#2453b8', f); }
    for (let q = 0; q < 8; q++) { const a = (q / 8) * TAU, r = q % 2 ? 2.2 : 4; k.line([0, 27.4, 0.3], [Math.cos(a) * r, 27.4 + Math.sin(a) * r, 0.3], 0.55, q % 2 ? '#ff5d5d' : '#ffe27a', PULSE, 2.3); } for (let i = -2; i <= 2; i++) k.shrub(i * 5.4, 4, 1.2, '#7f9f84'); k.shine(0, 6, 30, '#ffd9a0', 1.3).shine(0, -8, 24, '#ff5d5d', 0.8);
  },

  // ---- Tokyo ----
  /** A red and white radio tower. */
  redTower(k) {
    const h = 134, half = (t) => 16.4 * (1 - t) ** 2 + 1.2, at = k.lattice(0, 0, h, half, 17, (i) => (i % 5 < 3 ? '#e8492e' : '#f2ede6'), 0.95); k.flood = 0.62; for (const [t, w, y] of [[0.36, 2.8, 7], [0.62, 1.8, 5]]) { const r = half(t) + w; k.box(r * 2, y, r * 2, 0, t * h, 0, '#f2ede6').windows(r * 2, r * 2, 0, 0, t * h + 0.6, t * h + y, { row: y - 0.8, bay: 2, tall: 0.6, fill: 0.8, lit: 1 }).rim(r * 2, r * 2, 0, t * h + y + 0.2, 0, 0.6, '#ff7a4a', SWEEP); }
    k.cyl(0.25, 1.2, 16, 0, h, 0, '#f2ede6', 7).line([0, h + 14, 0], [0, h + 16, 0], 1.6, '#ff3a2c', PULSE, 2.4); for (let q = 0; q < 4; q++) for (let i = 0; i < 12; i++) k.line(at((i / 12) ** 0.85, q), at(((i + 1) / 12) ** 0.85, q), 0.5, i % 2 ? '#ffb27a' : '#ff6a3c', PULSE, 1.5);
    k.box(17, 11, 17, 0, 0, 0, '#5b4c5e').windows(17, 17, 0, 0, 0.6, 11, { row: 5, bay: 2.8, tall: 0.7, fill: 0.75, lit: 0.95 }).rim(17, 17, 0, 11.2, 0, 0.5, '#ff7a4a', SWEEP); k.sign(k.name, 14, 17, 3.6, 9, { frame: '#ff7a4a', mode: SWEEP }); for (const x of [-15, 15]) for (const z of [-15, 15]) k.box(5.6, 2.2, 5.6, x * 1.1, 0, z * 1.1, '#7b7488').shine(x, z, 24, '#ff7a4a', 1.2);
  },
  /** Pale lattice skin round a core, two lookouts, a mast into the cloud. */
  skySpire(k) {
    const R = (t) => 9.6 - 5.4 * t, h = 150, n = 15, N = 12, at = (i, q) => { const t = i / n, a = ((q + (i % 2) / 2) / N) * TAU; return [Math.cos(a) * R(t), t * h, Math.sin(a) * R(t)]; }; k.cyl(3.2, 7.2, h, 0, 0, 0, '#5d7896', 14); k.flood = 0.5;
    for (let i = 0; i < n; i++) for (let q = 0; q < N; q++) { k.bar(at(i, q), at(i + 1, q), 0.26, '#dfeefb', 4); k.bar(at(i, q), at(i + 1, q - (i % 2 ? -1 : 1)), 0.26, '#dfeefb', 4); } for (let i = 1; i < n; i++) k.circle(R(i / n) + 0.3, 0, (i / n) * h, 0, 0.42, i % 3 ? '#6fb8ff' : '#b48aff', i % 3 ? PULSE : SWEEP, 24, 1.6);
    k.lathe([[4.6, 112], [9.6, 118], [10.4, 124], [9.4, 126], [4.2, 128]], 0, 0, '#e8f1fa', 28).circle(10.4, 0, 121.6, 0, 2.2, '#cfe6ff', STEADY, 32, 1.2).circle(10.5, 0, 124.6, 0, 0.6, CYAN, SWEEP); k.lathe([[4, 144], [7.4, 149], [7.8, 153], [6.6, 155], [2.4, 158], [1.7, 176], [0.9, 178], [0.8, 196], [0.15, 205]], 0, 0, '#e8f1fa', 24).circle(7.9, 0, 151.6, 0, 1.7, '#cfe6ff', STEADY, 28, 1.2).circle(7.9, 0, 154, 0, 0.5, '#b48aff', SWEEP); for (const y of [164, 176, 190]) k.circle(2, 0, y, 0, 0.6, '#ff3a2c', PULSE, 10, 2);
    k.box(44, 13, 44, 0, 0, 0, '#3c4d66').windows(44, 44, 0, 0, 0.8, 12, { row: 5.4, bay: 3.4, tall: 0.72, fill: 0.86, lit: 0.9, tone: '#e6f1ff' }).rim(44.6, 44.6, 0, 13.2, 0, 0.6, CYAN, SWEEP); for (const q of [0, 1, 3]) k.sign(k.name, 16.4, 24, 4, 21.4, { k: q, frame: CYAN, mode: SWEEP }); for (const x of [-22, 22]) for (const z of [-22, 22]) k.shine(x, z, 26, '#6fb8ff', 1);
  },
  /** The crossing with all the screens. */
  scramble(k) {
    k.box(60, 46, 42, 0, 0, 0, '#27344e').windows(60, 42, 0, 0, 6, 44, { sides: [1, 2, 3], lit: 0.7, tone: '#dfeaff' }); for (const y of [5.2, 11.4, 46.2]) k.rim(60.4, 42.4, 0, y, 0, 0.5, y > 40 ? PINK : CYAN, SWEEP); k.windows(60, 42, 0, 0, 0.3, 5, { sides: [0, 1, 3], row: 4.6, bay: 4, tall: 0.78, fill: 0.88, lit: 1, tone: '#fff0d8' });
    k.screen(0, -14.5, 13.5, 27, 30, 21.6, 0.68, CYAN, PINK).screen(0, 15.5, 27, 25, 16.5, 21.6, 0.1, PINK, VIOLET).screen(0, 15.5, 13.5, 25, 11, 21.6, 0.9, '#5aa8ff', CYAN); for (const [q, s] of [[1, 0.3], [3, 0.5]]) k.screen(q, 0, 14, 32, 22, 30.6, s, VIOLET, CYAN); const q = k.face(0, 0, 13, 57, 31, 21.8); k.path([...q, q[0]], 0.7, '#cfe6ff', SWEEP, 1.4);
    k.sign(k.name, 9, 40, 4.6, 21.9, { frame: PINK }); k.cyl(5, 5, 7, -20, 46, 0, '#33456a', 16).circle(5.4, -20, 52, 0, 1.6, PINK, BULBS, 24); k.sign('CROSS ANY WAY', 50.4, 30, 4.4, 0, { x: 10, z: 12, frame: CYAN, mode: SWEEP }); for (const x of [-4, 24]) k.box(0.7, 5, 0.7, x, 46, 11, '#4a5670'); for (let i = -2; i <= 2; i++) k.shine(i * 13, 26, 28, i % 2 ? PINK : CYAN, 1.2);
  },
  /** A gate with a lantern as big as a van, a hall, and five roofs of pagoda. */
  temple(k) {
    const RED = '#c23f2c', TILE = '#2f4652', DARK = '#33222a', roof = (w, d, x, y, z, rise = 3.2) => { const q = 6, edge = (t) => 0.9 * (Math.abs(t - 0.5) * 2) ** 3; for (const [a, b, W, D] of [[0, 1, w, d], [1, 0, d, w]]) for (const s of [-1, 1]) for (let i = 0; i < q; i++) { const p = (t, inn) => { const u = (t - 0.5) * (inn ? W * 0.5 : W), v = (s * (inn ? D * 0.25 : D)) / 2; return [x + (a ? v : u), y + (inn ? rise : edge(t)), z + (a ? u : v)]; }, A = p(i / q), B = p((i + 1) / q), T = p((i + 1) / q, 1), S = p(i / q, 1), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...T, ...A, ...T, ...S], 3)); g.computeVertexNormals(); k.add(tint(g, i % 2 ? TILE : '#3a5563')); } k.box(w * 0.5, 0.5, d * 0.28, x, y + rise - 0.3, z, DARK); k.rim(w * 0.98, d * 0.98, x, y + 0.1, z, 0.2, WARM, STEADY, 1.3); }; k.flood = 0.45;
    for (let i = 0; i < 5; i++) { const w = 13 - i * 1.5, y = 2 + i * 7; k.box(w, 5.4, w, -24, y, -26, i % 2 ? '#e8dcc4' : RED).windows(w, w, -24, -26, y + 1, y + 5, { row: 3.8, bay: 3, fill: 0.5, lit: 1 }); roof(w + 8, w + 8, -24, y + 5.2, -26, 2.2); } k.box(17, 2, 17, -24, 0, -26, '#8b8f9c').cyl(0.16, 0.4, 12, -24, 38.6, -26, '#e0b04a', 7); for (let i = 0; i < 6; i++) k.cyl(1.1 - i * 0.12, 1.1 - i * 0.12, 0.25, -24, 41 + i * 1.3, -26, '#e0b04a', 10);
    k.box(37, 1.6, 24, 15, 0, -23, '#8b8f9c').box(30, 7.6, 17, 15, 1.6, -24, '#e8dcc4').windows(30, 17, 15, -24, 2, 8, { sides: [0, 1, 3], row: 5.4, bay: 4.2, tall: 0.78, fill: 0.7, lit: 1 }); for (let i = 0; i < 7; i++) k.cyl(0.5, 0.5, 7.6, 1.5 + i * 4.5, 1.6, -13.6, RED, 9); roof(42, 28, 15, 9.2, -23, 6); k.box(8, 0.5, 5, 15, 0, -8.6, '#8b8f9c');
    // The gate, wide enough for a cab.
    for (const s of [-1, 1]) { k.box(3.4, 1, 8, s * 9.5, 0, 30, '#8b8f9c'); for (const z of [27, 33]) k.cyl(0.8, 0.9, 11, s * 9.5, 0.6, z, RED, 11); k.box(2, 7, 4.6, s * 9.5, 1, 30, '#8f2c20'); k.box(1.4, 3.4, 0.4, s * 9.5, 2.6, 33.4, '#5b6c86'); } k.box(23, 1.4, 7, 0, 10.6, 30, RED).box(21, 2, 5, 0, 12, 30, '#e8dcc4'); roof(30, 13, 0, 13.8, 30, 4.4); k.sign(k.name, 12.9, 14, 1.9, 33.2, { frame: null, back: DARK, c: '#ffd98a' });
    k.add(tint(new THREE.SphereGeometry(2.5, 16, 12).scale(1, 1.3, 1).translate(0, 8, 30), '#e8452e')); for (const y of [4.9, 11]) k.cyl(1.7, 1.7, 0.6, 0, y - 0.3, 30, DARK, 14); k.circle(2.56, 0, 8, 30, 0.26, '#ffd98a', STEADY, 20).circle(2.2, 0, 9.6, 30, 0.2, '#ffd98a', STEADY, 20).circle(2.2, 0, 6.4, 30, 0.2, '#ffd98a', STEADY, 20);
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = s * 7, z = 21 - i * 6.4; k.cyl(0.26, 0.36, 1.6, x, 0, z, '#8b8f9c', 6).box(1, 0.9, 1, x, 1.6, z, '#ffd9a0').box(1.6, 0.3, 1.6, x, 2.5, z, '#6e7484').rim(1, 1, x, 2.05, z, 0.4, WARM, STEADY, 1.6).shine(x, z, 7, WARM, 0.9); } k.box(9, 0.12, 42, 0, 0, 8, '#8f94a3'); k.shine(0, 31, 22, '#ff7a4a', 1.4).shine(15, -8, 24, WARM, 0.8).shine(-24, -15, 22, '#ff7a4a', 1);
  },
  /** Somebody's idea of a good time. One arm up, hailing a cab; a roof light on its head in case none comes. */
  robot(k) {
    const W = '#e4e9ee', B = '#1c9a94', R = '#ff8a2c', Y = '#ffd75e', D = '#39405a', G = '#7d86a2'; k.flood = 0.7; k.box(28, 2.4, 20, 0, 0, 0, '#454d68').box(24, 0.6, 16, 0, 2.4, 0, '#59627f').rim(28.4, 20.4, 0, 2.2, 0, 0.5, PINK, SWEEP);
    for (const s of [-1, 1]) { k.box(5.4, 2.4, 8, s * 4, 3, 0.8, B).box(4.6, 7.4, 5, s * 4, 5.2, 0, W).box(5.2, 2.6, 5.8, s * 4, 11.6, 0.3, R).box(3.6, 6, 3.8, s * 3.6, 13.6, 0, G).box(1.4, 5.6, 0.6, s * 4, 6, 2.6, D); }
    k.box(9.6, 3.2, 5.4, 0, 18.6, 0, D).box(3, 3.6, 1, 0, 17.6, 2.9, R).box(3.4, 3, 1, -4.6, 17.4, 2.6, W).box(3.4, 3, 1, 4.6, 17.4, 2.6, W).box(8, 2.6, 5, 0, 21.4, 0, R).box(12.6, 6.6, 7.4, 0, 23.6, 0, B).box(5, 3.4, 1, 0, 25.6, 3.9, W); for (const s of [-1, 1]) { k.box(3.4, 2, 0.5, s * 3.8, 26.6, 3.9, Y); for (let i = 0; i < 3; i++) k.box(3, 0.24, 0.3, s * 3.8, 26.8 + i * 0.6, 4.2, D); k.box(2.2, 8, 2, s * 3, 24, -5, G); k.box(5.2, 5.4, 6.4, s * 9, 26, 0, W).box(5.4, 1, 6.6, s * 9, 26, 0, R); }
    // Left arm down with a shield; right arm up.
    k.box(3.2, 5, 3.4, -9.4, 21, 0, G).box(4, 6.4, 4.2, -9.6, 14.6, 0.6, W).box(3, 2.4, 3, -9.6, 12.4, 0.8, D).box(1, 13, 7.4, -12.4, 13, 0.8, R, 0.75).box(0.6, 9, 1.2, -13, 15, 0.8, Y); k.box(3.2, 5.6, 3.4, 9.6, 30.6, 0, G).box(4.2, 7.2, 4.4, 9.8, 35.4, 0.3, W).box(3.4, 2.8, 3.2, 9.8, 42.4, 0.3, D).box(1, 3.4, 1, 9.2, 44.8, 0.6, D);
    k.box(3.2, 1.6, 3, 0, 30, 0, D).box(5, 4.8, 5, 0, 31.4, 0.2, W).box(5.4, 1.6, 5.4, 0, 35, 0, B).box(3.2, 1.4, 1, 0, 31.4, 2.7, R).box(3.4, 1.5, 1.8, 0, 36.7, 0.2, Y); for (const s of [-1, 1]) { k.panel(0, s * 1.15, 33.3, 1.5, 0.75, 2.8, '#7dffe0').bar([s * 2.7, 34, 0.2], [s * 3.9, 37.4, 0.2], 0.28, D, 5).ball(0.5, s * 3.9, 37.7, 0.2, Y, 8); k.line([s * 0.5, 33.7, 2.9], [s * 1.8, 33.7, 2.9], 0.5, '#7dffe0', PULSE, 2.6); } k.add(tint(new THREE.CylinderGeometry(1.3, 1.3, 0.6, 16).rotateX(Math.PI / 2).translate(0, 27.3, 4.5), '#7dffe0')).line([-0.8, 27.3, 4.9], [0.8, 27.3, 4.9], 1.6, '#7dffe0', PULSE, 2.2);
    for (const s of [-1, 1]) k.line([s * 6.5, 24, 3.8], [s * 6.5, 30, 3.8], 0.3, CYAN, SWEEP); k.sign(k.name, 5.6, 24, 3.6, 10.4, { frame: PINK }); for (const x of [-12, 12]) k.shine(x, 12, 24, PINK, 1.1).shine(x, -8, 18, CYAN, 0.9);
  },
  bayWheel(k) { k.wheel({ R: 35, H: 47, cars: 16, tones: ['#7dffd0', CYAN, '#8aa0ff'], legs: '#b8c6dc', base: [68, 1.6, 18, 0, 0, 0, '#2f3c54'] }); k.rim(68, 18, 0, 1.8, 0, 0.5, '#7dffd0', SWEEP); k.sign(k.name, 8, 28, 4.6, 0, { z: 8, frame: '#7dffd0', mode: SWEEP }); for (const x of [-14, 14]) k.box(1, 6, 1, x, 0, 7.4, '#4a5670'); k.mover(0, 47, 4.6, (g) => { for (let q = 0; q < 3; q++) g.circle(3 + q * 2.4, 0, 0, 0, 0.5, ['#ffffff', CYAN, '#7dffd0'][q], PULSE, 24); }, (g) => { g.rotation.x = Math.PI / 2; }); for (let i = -3; i <= 3; i++) k.shine(i * 10, 10, 22, i % 2 ? '#7dffd0' : CYAN, 0.9); },
  /** Red brick and white stone, two domes, a clock tower. */
  station(k) {
    const B = '#a8503c', S = '#efe3cf', T = '#46606a'; k.flood = 0.5; k.box(96, 15, 22, 0, 0, -3, B); for (const y of [0, 5.4, 10.6, 14.6]) k.box(96.6, 0.7, 22.6, 0, y, -3, S); k.windows(96, 22, 0, -3, 0.6, 15, { row: 5.1, bay: 4, tall: 0.64, fill: 0.42, lit: 0.9 }); k.add(tint(new THREE.CylinderGeometry(Math.SQRT1_2 * 0.9, Math.SQRT1_2, 1, 4).rotateY(Math.PI / 4).scale(96, 4.4, 22).translate(0, 17.4, -3), T)); k.rim(97, 23, 0, 15.4, -3, 0.35, WARM, STEADY, 1.5);
    for (const s of [-1, 1]) { k.box(18, 19, 25, s * 36, 0, -2.6, B).box(18.8, 0.9, 25.8, s * 36, 18.6, -2.6, S).windows(18, 25, s * 36, -2.6, 0.6, 18, { sides: [0, 1, 2, 3], row: 5.6, bay: 4, tall: 0.62, fill: 0.46, lit: 0.9 }); k.cyl(8.4, 8.6, 3, s * 36, 19.4, -2.6, S, 20).dome(8.8, s * 36, 22.4, -2.6, T, 0.95).cyl(1.6, 1.6, 2.4, s * 36, 30.4, -2.6, S, 10).add(tint(new THREE.ConeGeometry(1.9, 3, 10).translate(s * 36, 34.2, -2.6), T)); k.circle(8.8, s * 36, 22.2, -2.6, 0.35, WARM, STEADY); }
    k.box(14, 40, 14, 0, 0, 4, B, 0.94); for (const y of [16, 27, 39]) k.box(14.6, 1, 14.6, 0, y, 4, S); k.windows(13.6, 13.6, 0, 4, 17, 27, { row: 4.8, bay: 3.2, fill: 0.42, lit: 1 }); for (let q = 0; q < 4; q++) clock(k, q, 33.2, 4.6, 7.2, 0, 4); k.roof(15.4, 11, 15.4, 0, 40, 4, T).cyl(0.14, 0.3, 5, 0, 50.4, 4, '#e0b04a', 6).rim(15, 15, 0, 40.2, 4, 0.5, WARM, SWEEP); k.sign(k.name, 12.4, 26, 3.6, 11.4, { frame: BULB, back: '#2a2030' }); k.box(18, 0.8, 6, 0, 5.8, 13, S).rim(18, 6, 0, 5.7, 13, 0.3, BULB, BULBS); for (const x of [-8, 8]) k.cyl(0.4, 0.45, 5.8, x, 0, 15.4, S, 9); for (let i = -4; i <= 4; i++) k.shine(i * 11, 14, 18, WARM, 0.9);
  },

  // ---- Florence ----
  courthouse(k) {
    const B = '#b0593f', S = '#efe2c8', T = '#6f6a68', z = -3; k.box(44, 1.4, 36, 0, 0, z, S).box(42, 14, 33, 0, 1.4, z, B); for (const y of [7.6, 15]) k.box(43.4, 0.9, 34.4, 0, y, z, S); k.windows(42, 33, 0, z, 2, 15, { row: 6.6, bay: 4.2, tall: 0.56, fill: 0.42 }); k.roof(46, 9, 37, 0, 15.8, z, T); k.gable(17, 5, 7, 0, 13.4, 14.6, S).box(17, 1.1, 7, 0, 12.4, 14.6, S).box(19, 1.2, 9, 0, 0, 15.6, S).box(15, 0.7, 11.5, 0, 0, 16, '#dccdb0'); for (const x of [-7, -2.4, 2.4, 7]) k.cyl(0.62, 0.74, 11.2, x, 1.2, 17, S, 12); k.box(4, 7, 0.5, 0, 1.4, 13.7, '#5b3a2a'); k.word(k.name, 12.95, 15.6, 1, 18.2, '#4a2f26');
    k.box(10, 12, 10, 0, 21, z, B).box(11, 1, 11, 0, 32.4, z, S).windows(10, 10, 0, z, 22, 26, { row: 4, bay: 3 }); for (let q = 0; q < 4; q++) clock(k, q, 29.4, 2.7, 5.1, 0, z); k.box(8, 4.4, 8, 0, 33.4, z, S); for (let q = 0; q < 4; q++) k.panel(q, 0, 34, 4, 3.4, 4.1, '#33404a', 0, z); k.add(tint(new THREE.CylinderGeometry(0.2, 5.6, 6, 8).translate(0, 40.8, z), '#4f8f86')).cyl(0.1, 0.16, 4, 0, 43.6, z, '#e0b04a', 6).ball(0.55, 0, 44.4, z, '#e0b04a'); for (const x of [-19, 19]) { k.palm(x, 18, 0.9).box(0.3, 9, 0.3, x * 0.7, 0, 20, '#c9ced1'); } k.box(3, 1.8, 0.1, 14.8, 7, 20, '#c0392b').box(3, 1.8, 0.1, -11.8, 7, 20, '#2b6ea8');
  },
  waterTower(k) {
    const P = '#e9e0cd', I = '#5e6469'; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) k.bar([a * 7.8, 0, b * 7.8], [a * 5, 24, b * 5], 0.5, I, 8).box(2.2, 0.8, 2.2, a * 7.8, 0, b * 7.8, '#b8a78e'); for (const [y, r, s] of [[7, 7, 5.8], [16, 5.9, 5]]) for (let q = 0; q < 4; q++) { const p = (u, v, h) => { const [a, b] = spin(q, u, v); return [a, h, b]; }; k.bar(p(-r, r, y), p(r, r, y), 0.2, I); k.bar(p(-r, r, y), p(s, s, y + 8.4), 0.1, I, 4); k.bar(p(r, r, y), p(-s, s, y + 8.4), 0.1, I, 4); }
    k.cyl(1.1, 1.1, 24, 0, 0, 0, '#8d9498', 12).lathe([[0.8, 21], [6, 23.6], [8.8, 26], [8.8, 34], [8.6, 34.4]], 0, 0, P, 30).cyl(8.95, 8.95, 1.1, 0, 26.4, 0, '#17a9ad', 30).cyl(8.95, 8.95, 0.7, 0, 33.2, 0, '#17a9ad', 30).add(tint(new THREE.ConeGeometry(9.4, 5, 30).translate(0, 36.9, 0), '#b5583f')).ball(0.7, 0, 39.8, 0, '#17a9ad').cyl(10.4, 10.4, 0.3, 0, 25.4, 0, I, 30); for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, b = ((i + 1) / 24) * TAU; k.bar([Math.cos(a) * 10.3, 26.9, Math.sin(a) * 10.3], [Math.cos(b) * 10.3, 26.9, Math.sin(b) * 10.3], 0.07, I, 3); k.bar([Math.cos(a) * 10.3, 25.6, Math.sin(a) * 10.3], [Math.cos(a) * 10.3, 26.9, Math.sin(a) * 10.3], 0.06, I, 3); }
    for (let q = 0; q < 4; q++) curve(k, 'FLORENCE', 9.1, 30.4, 4, (q + 0.5) * Math.PI / 2, 1.15, '#8a3b2a'); for (const s of [-0.5, 0.5]) k.bar([8.9, 0, s], [8.9, 26, s], 0.07, I, 4); for (let y = 1; y < 25; y += 1.2) k.bar([8.9, y, -0.5], [8.9, y, 0.5], 0.05, I, 3); k.box(12, 2.6, 0.4, 0, 1.2, 10.6, '#6d4b33').word(k.name, 2.5, 11, 1.9, 10.84, '#ffe9c0');
  },
  missionChurch(k) {
    const W = '#f4e7cf', T = '#a9553b', K = '#3b2d28', f = 18; k.box(32, 16, 45, 0, 0, -5, W).gable(35, 5, 46, 0, 16, -5.4, T); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.box(2, 11, 2.4, s * 16.6, 0, -23 + i * 8.6, '#e8d8ba').panel(s > 0 ? 1 : 3, 0, 8, 2, 4.4, 16.1, '#4a6a78', 0, -18.6 + i * 8.6);
    k.box(20, 21, 2.4, 0, 0, f - 1, W).box(13, 3.4, 2.4, 0, 21, f - 1, W).box(7, 2.6, 2.4, 0, 24.4, f - 1, W).box(20.8, 0.7, 3, 0, 15.6, f - 0.9, '#d9b98a'); k.add(tint(new THREE.CylinderGeometry(2.7, 2.7, 0.4, 24).rotateX(Math.PI / 2).translate(0, 18.7, f + 0.3), '#d9b98a'), tint(new THREE.CylinderGeometry(2.1, 2.1, 0.5, 24).rotateX(Math.PI / 2).translate(0, 18.7, f + 0.4), '#2f5f7a')); k.box(0.5, 4.4, 0.5, 0, 27, f - 1, K).box(2.6, 0.5, 0.5, 0, 29.4, f - 1, K);
    for (const s of [-1, 1]) { const x = s * 15.5, z = f; k.box(9, 21, 9, x, 0, z, W).box(10, 0.8, 10, x, 20.6, z, T).box(7.4, 6, 7.4, x, 21.4, z, W).box(8.4, 0.7, 8.4, x, 27.2, z, T).dome(3.7, x, 27.9, z, T, 1.05, 16).box(0.34, 3, 0.34, x, 31.6, z, K).box(1.6, 0.34, 0.34, x, 33.2, z, K); for (let q = 0; q < 4; q++) k.panel(q, 0, 22.2, 2.8, 4.2, 3.8, '#3b2d28', x, z); k.ball(1, x, 24, z, '#c9963e', 10); k.panel(0, 0, 9, 1.8, 4, 4.56, '#4a6a78', x, z); }
    k.box(5.6, 7.6, 0.6, 0, 0, f + 0.3, '#6d4b33').add(tint(new THREE.CylinderGeometry(2.8, 2.8, 0.6, 20).rotateX(Math.PI / 2).translate(0, 7.6, f + 0.3), '#6d4b33')); for (const s of [-1, 1]) k.cyl(0.6, 0.7, 11, s * 4.4, 0, f + 1, '#e8d8ba', 10); k.word(k.name, 13, 15, 2, f + 0.6 - 0.35, '#8a3b2a'); k.box(14, 0.5, 6, 0, 0, f + 4, '#dcc9a4'); for (const s of [-1, 1]) k.shrub(s * 8, f + 8, 1.4, '#7f9f64').palm(s * 20, f + 9, 0.85);
  },
  grainSilo(k) {
    const G = '#c4ccd0', g2 = '#aab4b9', R = '#b5442f'; for (const [x, z] of [[-20, 0], [-8, 0], [4, 0]]) { k.cyl(5.9, 5.9, 25, x, 0, z, G, 22); for (let y = 2.6; y < 25; y += 2.8) k.cyl(6.05, 6.05, 0.35, x, y, z, g2, 22, true); k.add(tint(new THREE.ConeGeometry(6.4, 4.6, 22).translate(x, 27.3, z), '#8f9a9f')).cyl(0.9, 0.9, 1.6, x, 29, z, R, 10); }
    k.box(11.4, 34, 17, 16, 0, 0, '#d8d2c2').box(12, 1, 17.6, 16, 34, 0, '#9d9686').box(8, 9, 11, 16, 34, 0, '#d8d2c2').gable(9.4, 3.4, 12, 16, 43, 0, R).windows(11.4, 17, 16, 0, 20, 33, { row: 6, bay: 4, fill: 0.36, tall: 0.42 }); k.bar([14, 42, 0], [-20, 31, 0], 1, '#8f9a9f', 7); for (const x of [-8, 4]) k.bar([x, 34.6 + (x + 8) * 0.32, 0], [x, 30, 0], 0.6, '#8f9a9f', 6);
    k.box(10, 6, 9, 16, 0, 12.6, '#cbbf9f').box(11.4, 0.6, 10.4, 16, 6, 12.6, R).panel(0, 0, 0.2, 5.4, 4.8, 17.2, '#33302c', 16, 0); curve(k, 'COTTON ROW', 6.15, 17, 4.4, 0, 2.05, '#2f5f52', -8); k.box(1, 1, 1, 16, 45, 0, R); k.word('FEED & SEED', 27.4, 10.4, 3, 8.66, R, 0, 16).sign(k.name, 9.8, 18, 3, 9.6, { x: -8, back: '#6d4b33', c: '#ffe9c0', frame: null }); for (const x of [-17, 1]) k.box(0.6, 8.4, 0.6, x, 0, 9.2, '#6d4b33'); for (let i = 0; i < 6; i++) k.box(2, 1.6, 1.5, -24 + (i % 3) * 2.3, i > 2 ? 1.6 : 0, 14.6, '#d9b65a');
  },
  mineHeadframe(k) {
    const W = '#8a6243', I = '#5e6469', x = 10, z = 4, at = k.lattice(x, z, 29, (t) => 7.4 - 3.6 * t, 5, (i) => (i % 2 ? W : '#7a5539'), 0.75, 1); void at; k.box(9.4, 1, 9.4, x, 29, z, W).box(1, 8, 8, x - 3.4, 30, z, W).box(1, 8, 8, x + 3.4, 30, z, W).gable(9.6, 3, 9.6, x, 38.4, z, '#a3553c'); for (const s of [-1, 1]) k.bar([x + s * 3.2, 29, z - 3], [x + s * 6.4, 0, z - 19], 0.7, W, 6); for (let i = 1; i < 5; i++) { const u = i / 5; k.bar([x - 3.2 - 3.2 * u, 29 * (1 - u), z - 3 - 16 * u], [x + 3.2 + 3.2 * u, 29 * (1 - u), z - 3 - 16 * u], 0.36, W, 4); }
    k.mover(x, 34, z, (g) => { for (let i = 0; i < 24; i++) { const p = (n) => [0, Math.cos((n / 24) * TAU) * 3.7, Math.sin((n / 24) * TAU) * 3.7]; g.bar(p(i), p(i + 1), 0.3, '#b5442f', 5); if (i % 4 === 0) g.bar([0, 0, 0], p(i), 0.18, '#b5442f', 4); } g.add(tint(new THREE.CylinderGeometry(0.6, 0.6, 5.4, 10).rotateZ(Math.PI / 2), I)); }, (g, t) => { g.rotation.x = t * 0.9; }); k.bar([x, 37.4, z - 1], [-10, 8, -11], 0.09, '#2c2622', 3).bar([x, 33, z], [x, 0, z], 0.09, '#2c2622', 3);
    k.box(20, 9, 15.6, -14, 0, -11, '#a08367').gable(22, 5, 17, -14, 9, -11, '#94533f').windows(20, 15.6, -14, -11, 2, 8, { row: 5, bay: 4, fill: 0.4, tall: 0.5 }).cyl(1, 1.2, 16, -21, 0, -14, '#8d9498', 10); k.sign(k.name, 11.4, 22, 3.4, 10.2, { x: -8, back: '#6d4b33', c: '#ffe9c0', frame: null }); for (const s of [-18.4, 2.4]) k.box(0.7, 9.8, 0.7, s, 0, 9.8, '#6d4b33'); for (const [a, b, r] of [[-20, 6, 3], [-15, 4, 2.2], [22, -12, 4.4], [18, -16, 3]]) k.add(tint(new THREE.IcosahedronGeometry(r, 1).scale(1.3, 0.75, 1).translate(a, r * 0.3, b), '#7b9a86'));
    for (const e of [-1, 1]) k.box(20, 0.2, 0.2, -4, 0.3, 14 + e * 0.9, I); for (const c of [-9, -4.6, -0.2]) k.box(3.2, 1.9, 2.2, c, 0.7, 14, '#7a5539').box(2.6, 0.7, 1.7, c, 2.4, 14, '#4f9e8c');
  },
  desertWindmill(k) {
    const T = '#8f8475', x = 10; k.lattice(x, 0, 26, (t) => 4.4 - 3.4 * t, 6, () => T, 0.34, 1); k.box(3.4, 0.4, 3.4, x, 25.4, 0, '#7a5539').bar([x, 28, -1.4], [x, 28, 3], 0.4, '#6d7478', 8);
    k.mover(x, 28, 3.2, (g) => { const N = 20; for (let i = 0; i < N; i++) { const a = (i / N) * TAU; g.add(tint(new THREE.BoxGeometry(1.7, 6.6, 0.12).rotateY(0.45).translate(0, 7, 0).rotateZ(a), i % 5 ? '#e6e1d4' : '#c8432f')); } for (const r of [3.8, 9]) for (let i = 0; i < 24; i++) { const p = (n) => [Math.cos((n / 24) * TAU) * r, Math.sin((n / 24) * TAU) * r, 0]; g.bar(p(i), p(i + 1), 0.13, '#6d7478', 4); } g.ball(1.1, 0, 0, 0.3, '#c8432f'); }, (g, t) => { g.rotation.z = -t * 0.8; });
    k.bar([x, 28, -1], [x, 28, -7.4], 0.2, T, 5).box(0.2, 5, 5.4, x, 25.6, -9.6, '#c8432f'); k.cyl(4.6, 4.8, 2.6, x, 0, 11, '#8d9a9c', 22).cyl(4.2, 4.2, 0.1, x, 2.3, 11, '#5fb0bd', 22);
    k.box(13.4, 7, 13.4, -13, 0, -1, '#a63d2c').gable(15, 5.4, 14.6, -13, 7, -1, '#7c7672').box(13.6, 0.6, 13.6, -13, 6.6, -1, WHITE); for (const s of [-1, 1]) k.bar([-13 + s * 2.6, 0.2, 5.9], [-13 - s * 2.6, 5.4, 5.9], 0.16, WHITE, 4); k.box(6, 5.8, 0.2, -13, 0, 5.75, '#8a2f22').box(3, 2.6, 0.3, -13, 7.6, 6.2, WHITE); k.sign(k.name, 6.6, 19, 2.8, 15, { x: -7, back: '#6d4b33', c: '#ffe9c0', frame: null }); for (const s of [-15.8, 1.8]) k.box(0.6, 5.2, 0.6, s, 0, 14.7, '#6d4b33'); for (let i = 0; i < 9; i++) k.box(1.4, 0.9, 1.4, -19 + (i % 3) * 1.7, Math.floor(i / 3) * 0.9, 9, '#d9b65a');
  },
  /** Two giants with an arch between them, and a garden of the rest of the family. */
  cactusGate(k) {
    const G = '#4f9d5b', g2 = '#3f8650', giant = (x, z, h, r) => { const arm = (s, y, out, up) => { k.bar([x, y, z], [x + s * out, y + 0.6, z], r * 0.62, G, 9); k.ball(r * 0.66, x + s * out, y + 0.6, z, G, 9).cyl(r * 0.6, r * 0.62, up, x + s * out, y + 0.6, z, g2, 9).dome(r * 0.6, x + s * out, y + 0.6 + up, z, G, 1, 9); }; k.cyl(r * 0.92, r, h, x, 0, z, G, 12).dome(r * 0.92, x, h, z, g2, 1.1, 12); arm(1, h * 0.42, r * 2.5, h * 0.36); arm(-1, h * 0.55, r * 2.3, h * 0.24); for (let q = 0; q < 6; q++) k.box(0.18, h, 0.18, x + Math.cos(q * 1.05) * r * 0.98, 0, z + Math.sin(q * 1.05) * r * 0.98, '#8fc48c'); for (let q = 0; q < 5; q++) k.ball(0.55, x + Math.cos(q * 1.26) * r * 0.6, h + r * 0.85, z + Math.sin(q * 1.26) * r * 0.6, '#f27ab0', 7); };
    giant(-17, 16, 22, 2.1); giant(17, 16, 22, 2.1); const arc = (y, r) => Array.from({ length: 17 }, (_, i) => { const a = Math.PI * (i / 16); return [Math.cos(a) * r, y + Math.sin(a) * 6.4, 16]; }); for (const [y, r] of [[13, 15.4], [16.6, 15.4]]) { const p = arc(y, r); for (let i = 1; i < p.length; i++) k.bar(p[i - 1], p[i], 0.42, '#8a5a3a', 6); } k.sign(k.name, 18.6, 21, 4, 16.9, { back: '#7a4a30', c: '#ffe9c0', frame: null });
    for (let i = 0; i < 26; i++) { const x = (hash('cx', i) - 0.5) * 46, z = 9 - hash('cz', i) * 28, r = hash('ck', i), s = 0.7 + hash('cs', i) * 0.7; if (Math.abs(x) < 4.5) continue; if (r < 0.34) { k.add(tint(new THREE.IcosahedronGeometry(1.5 * s, 1).translate(x, 1.1 * s, z), G)).ball(0.4 * s, x, 2.6 * s, z, '#ffc23d', 6); } else if (r < 0.62) giant(x, z, 5 + s * 5, 0.55 * s + 0.2); else if (r < 0.85) for (let q = 0; q < 4; q++) k.add(tint(new THREE.SphereGeometry(1.2 * s, 9, 7).scale(1, 1.3, 0.3).rotateY(q).translate(x + (q % 2) * s * 1.3, 1.4 * s + Math.floor(q / 2) * 1.9 * s, z), q % 2 ? G : g2)); else for (let q = 0; q < 8; q++) k.add(tint(new THREE.ConeGeometry(0.34 * s, 3 * s, 4).translate(0, 1.3 * s, 0).rotateX(0.75).rotateY((q * Math.PI) / 4).translate(x, 0, z), '#7f9f84')); }
    k.box(7, 0.14, 36, 0, 0, -1, '#e8c89a').cyl(5, 5.2, 0.9, 0, 0, -15, '#c98a5e', 20).cyl(4.5, 4.5, 0.1, 0, 0.75, -15, '#5fb0bd', 20).cyl(0.5, 0.8, 3.4, 0, 0, -15, '#c98a5e', 10).cyl(2, 0.6, 0.6, 0, 3.4, -15, '#c98a5e', 14);
  },

  // ---- Kite Bay ----
  lighthouse(k) {
    const W = '#fbf6ec', R = '#e2433a', r = (y) => 4.6 - (y / 36) * 1.9; k.cyl(6.6, 7.2, 1.6, 0, 0, 0, '#a99c86', 18); for (let i = 0; i < 6; i++) k.cyl(r(i * 6 + 6), r(i * 6), 6, 0, 1.6 + i * 6, 0, i % 2 ? W : R, 26); k.cyl(4.2, 3.2, 1, 0, 37.6, 0, '#39404c', 22).cyl(4.2, 4.2, 0.24, 0, 38.6, 0, '#39404c', 22); for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU, b = ((i + 1) / 14) * TAU; k.bar([Math.cos(a) * 4.1, 38.8, Math.sin(a) * 4.1], [Math.cos(a) * 4.1, 40, Math.sin(a) * 4.1], 0.06, '#39404c', 3).bar([Math.cos(a) * 4.1, 40, Math.sin(a) * 4.1], [Math.cos(b) * 4.1, 40, Math.sin(b) * 4.1], 0.07, '#39404c', 3); }
    k.cyl(2.3, 2.3, 4.4, 0, 38.8, 0, '#ffe9a8', 12); for (let i = 0; i < 6; i++) k.box(0.2, 4.4, 0.2, Math.cos(i * 1.047) * 2.4, 38.8, Math.sin(i * 1.047) * 2.4, '#39404c'); k.dome(3, 0, 43.2, 0, R, 0.9, 18).ball(0.5, 0, 46.2, 0, '#e9c46a', 8).bar([0, 46, 0], [0, 49.6, 0], 0.1, '#39404c'); for (let i = 0; i < 4; i++) k.panel(0, 0, 6 + i * 8, 1.1, 2, r(5 + i * 8) + 0.08, '#2c4250'); k.panel(0, 0, 1.6, 2, 3.4, 4.72, '#2f5f7a');
    for (const q of [0.35, 2.44, 4.54]) curve(k, 'KITE BAY', 4.1, 17, 2.6, q, 1.6, '#ffffff'); k.mover(0, 41, 0, (g) => { for (const s of [0, 1]) { const b = g.beam(0, 0, 0, 7, 130, '#fff2c0', 0.24); b.rotation.z = s ? Math.PI / 2 : -Math.PI / 2; } }, (g, t) => { g.rotation.y = t * 0.7; });
  },
  pierWheel(k) {
    k.wheel({ R: 25, H: 35, cars: 12, tones: ['#ff6f91', '#ffd166', '#4ecdc4', '#6a7fff'], rim: '#f6f1e6', legs: '#f6f1e6', wide: 1.8, cabin: '#fff8ea' }); k.box(58, 1.4, 13, 0, 0, 0, '#a87b52'); for (let i = 0; i < 20; i++) k.box(2.6, 0.12, 13.2, -27.6 + i * 2.9, 1.36, 0, i % 2 ? '#b98a5e' : '#9c7048'); for (const s of [-1, 1]) { k.box(58, 0.2, 0.2, 0, 2.5, s * 6.2, '#fff8ea'); for (let i = 0; i <= 14; i++) k.box(0.2, 1.2, 0.2, -28 + i * 4, 1.4, s * 6.2, '#fff8ea'); }
    k.sign(k.name, 7, 24, 3.8, 5.6, { back: '#e2566f', frame: '#ffd166', mode: STEADY, t: 0.4 }); for (const x of [-11, 11]) k.box(0.7, 4.2, 0.7, x, 1.4, 5, '#fff8ea'); for (const [x, c] of [[-24, '#4ecdc4'], [24, '#ffd166']]) { k.box(5, 3, 5, x, 1.4, -2, '#fff8ea'); k.add(tint(new THREE.ConeGeometry(4.2, 3, 8).translate(x, 5.9, -2), c)); }
  },
  /** On rails along the quay, with a stack of boxes at either end. */
  marinaCrane(k) {
    const Y = '#ffb52e', D = '#39404c'; for (const x of [-9, 9]) { for (const z of [-9, 9]) k.box(2.2, 34, 2.2, x, 0, z, Y).box(3.2, 1.6, 4.4, x, 0, z, D); k.box(1.8, 1.8, 20, x, 10, 0, Y).bar([x, 11, -9], [x, 33, 9], 0.5, Y, 5).bar([x, 11, 9], [x, 33, -9], 0.5, Y, 5); } for (const z of [-9, 9]) k.box(20, 2.2, 1.8, 0, 32, z, Y); k.box(20, 2.6, 20, 0, 34, 0, Y).box(8, 6, 9, -3, 36.6, 0, '#fff4d8').windows(8, 9, -3, 0, 37.6, 42, { row: 4, bay: 2.6 });
    for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) { const a = [-13 + i * 6, 37 + s * 0, s * 2.2], b = [-7 + i * 6, 37, s * 2.2]; k.bar(a, b, 0.46, Y, 5).bar([a[0], 40.6, s * 2.2], [b[0], 40.6, s * 2.2], 0.4, Y, 5).bar(a, [b[0], 40.6, s * 2.2], 0.22, Y, 4); } k.bar([2, 40, s * 2.2], [5, 55, 0], 0.6, Y, 6); } k.bar([5, 55, 0], [40, 41, 0], 0.18, D, 4).bar([5, 55, 0], [-13, 38, 0], 0.18, D, 4).bar([5, 55, 0], [22, 41, 0], 0.18, D, 4); k.box(6, 5, 6, -13, 34.6, 0, D);
    k.mover(30, 0, 0, (g) => { for (const z of [-2, 2]) g.bar([0, 37, z], [0, 24, z], 0.09, D, 3); g.box(6, 0.7, 5, 0, 23.6, 0, D).box(5.4, 5, 11, 0, 18.4, 0, '#d94f4f'); for (let i = -4; i <= 4; i++) g.box(5.6, 4.6, 0.2, 0, 18.6, i * 1.2, '#b83f3f'); }, (g, t) => { g.position.x = 25 + Math.sin(t * 0.22) * 9; });
    const tones = ['#2f7fb5', '#d94f4f', '#3aa57a', '#f0a63a', '#7a5fb0', '#e8e4da']; for (const [z, n] of [[-29, 3], [27, 2]]) for (let y = 0; y < n; y++) for (let i = 0; i < 4; i++) k.box(5.6, 2.6, z < 0 ? 11.6 : 7.6, -9 + i * 6, y * 2.66, z, tones[(i * 2 + y * 3 + n) % 6]); k.sign(k.name, 30, 17, 3.4, 10.6, { back: '#1f4f86', frame: null }).sign(k.name, 30, 17, 3.4, 10.6, { k: 3, back: '#1f4f86', frame: null });
  },
  /** A sea arch: two stacks of rock and the bit that hasn't fallen in yet. */
  cliffArch(k) {
    const N = 26, tones = ['#d9a273', '#c98a5e', '#e5b98c', '#b87a55'], M = 7; for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const p = (u, v) => { const a = Math.PI * u, wob = 1 + 0.07 * Math.sin(u * 23 + v * 1.7) + 0.05 * Math.sin(u * 41 + v * 3), inn = 1 - v / M, cos = Math.cos(a), sin = Math.sin(a); return { x: -cos * (21 + 15.5 * (v / M)) * (0.97 + 0.03 * wob), y: Math.max(0, sin * (15 + 17 * (v / M)) * wob), w: (13.4 - 3 * sin) * wob * (0.94 + 0.06 * inn) }; }, A = p(i / N, j), B = p((i + 1) / N, j), Cc = p((i + 1) / N, j + 1), D = p(i / N, j + 1), quad = (...q) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3]], 3)); g.computeVertexNormals(); k.add(tint(g, tones[(Math.floor((A.y + D.y) / 6) + (i % 7 === 0 ? 1 : 0)) % 4])); }; for (const s of [-1, 1]) quad([A.x, A.y, s * A.w], [B.x, B.y, s * B.w], [Cc.x, Cc.y, s * Cc.w], [D.x, D.y, s * D.w]); if (j === 0) quad([A.x, A.y, -A.w], [B.x, B.y, -B.w], [B.x, B.y, B.w], [A.x, A.y, A.w]); if (j === M - 1) quad([D.x, D.y, -D.w], [Cc.x, Cc.y, -Cc.w], [Cc.x, Cc.y, Cc.w], [D.x, D.y, D.w]); }
    for (let i = 0; i < 16; i++) { const x = (i / 15 - 0.5) * 44; k.shrub(x, (hash('arch', i) - 0.5) * 16, 1.4 + hash('ar', i) * 1.2, i % 2 ? '#6fae5c' : '#5a9a52'); const g = k.solid.at(-1); g.translate(0, 32.4 * Math.sqrt(Math.max(0, 1 - (x / 37) ** 2)), 0); } for (const [x, z, r] of [[-30, 14, 3], [31, 13, 3.6], [-16, 13, 2], [18, -14, 2.4]]) k.add(tint(new THREE.IcosahedronGeometry(r, 1).scale(1.2, 0.8, 1).translate(x, r * 0.35, z), tones[1])); k.sign(k.name, 5.6, 16, 3, 15.4, { x: -28, back: '#5a4030', c: '#ffe9c0', frame: null }); for (const x of [-34, -22]) k.box(0.5, 4.2, 0.5, x, 0, 15, '#5a4030');
  },
  boardwalkArch(k) {
    const P = '#ff8a5c', W = '#fff8ea'; for (const s of [-1, 1]) { k.box(5, 20, 5, s * 22.5, 0, 0, W); for (let y = 0; y < 5; y++) k.box(5.2, 2, 5.2, s * 22.5, y * 4 + 1, 0, y % 2 ? '#4ecdc4' : P); k.dome(3.6, s * 22.5, 20, 0, '#ffd166', 1.2, 16).bar([s * 22.5, 24, 0], [s * 22.5, 28, 0], 0.14, '#39404c').box(2.6, 1.4, 0.1, s * 22.5 + 1.3, 26.4, 0, '#e2566f'); }
    const p = (r, i) => { const a = Math.PI * (i / 20); return [Math.cos(a) * r * 1.02, 15.6 + Math.sin(a) * r * 0.5, 0]; }; for (const [r, c] of [[20.6, '#e2566f'], [23.2, '#ffd166']]) for (let i = 0; i < 20; i++) { k.bar(p(r, i), p(r, i + 1), 0.7, c, 7); } for (let i = 0; i < 20; i++) k.bar(p(20.6, i), p(23.2, i + (i % 2 ? 0 : 1)), 0.24, W, 4); for (let i = 1; i < 20; i++) k.ball(0.62, p(23.6, i)[0], p(23.6, i)[1] + 0.5, 0.6, '#fff1b8', 7);
    k.sign(k.name, 20.4, 28, 5, 1.6, { back: '#1f7a8c', c: '#fff4c8', frame: '#ffd166', mode: STEADY, t: 0.5 }).sign(k.name, 20.4, 28, 5, 1.6, { k: 2, back: '#1f7a8c', c: '#fff4c8', frame: '#ffd166', mode: STEADY, t: 0.5 }); for (let i = 0; i < 22; i++) k.box(2, 0.16, 16, -22 + i * 2.1, 0, 0, i % 2 ? '#c69a6a' : '#b48858');
    for (const [x, c] of [[-14, '#ff6f91'], [-8, '#ffd166'], [14, '#4ecdc4']]) { k.bar([x, 0, -6], [x, 4.6, -6], 0.1, W, 5); k.add(tint(new THREE.ConeGeometry(2.6, 1.3, 10).translate(x, 4.8, -6), c)); }
  },
  /** Glass over green water, with something large swimming past the name. */
  aquariumDome(k) {
    const z = -4, G = '#8fd3dc', S = '#eef4f2'; k.box(48, 11, 40, 0, 0, -6, S).box(49.4, 1.2, 41.4, 0, 11, -6, '#2f8f9d').windows(48, 40, 0, -6, 1, 10.6, { row: 9, bay: 5, tall: 0.7, fill: 0.84, glass: '#1c6f82' }); k.cyl(18, 18, 2.2, 0, 12.2, z, S, 32).add(tint(new THREE.SphereGeometry(17, 26, 9, 0, TAU, 0, Math.PI / 2).scale(1, 1.06, 1).translate(0, 14, z), G));
    for (let q = 0; q < 12; q++) { const a = (q / 12) * TAU, p = (t) => [Math.cos(a) * Math.cos(t) * 17.2, 14 + Math.sin(t) * 18.2, z + Math.sin(a) * Math.cos(t) * 17.2]; for (let i = 0; i < 7; i++) k.bar(p((i / 7) * 1.5), p(((i + 1) / 7) * 1.5), 0.24, S, 4); } for (const t of [0.35, 0.75, 1.12]) for (let i = 0; i < 24; i++) { const p = (n) => [Math.cos((n / 24) * TAU) * Math.cos(t) * 17.2, 14 + Math.sin(t) * 18.2, z + Math.sin((n / 24) * TAU) * Math.cos(t) * 17.2]; k.bar(p(i), p(i + 1), 0.18, S, 4); }
    // A whale over the door, tail up.
    const B = '#2f6fa8'; k.add(tint(new THREE.SphereGeometry(5, 18, 12).scale(1.7, 0.85, 0.7).translate(-2, 19.4, 15), B), tint(new THREE.SphereGeometry(4.6, 16, 10).scale(1.6, 0.6, 0.72).translate(-2.6, 18, 15.2), '#dcebf0')); k.bar([5, 20, 15], [10, 24, 15], 1.3, B, 8); for (const s of [-1, 1]) k.add(tint(new THREE.SphereGeometry(2.4, 10, 7).scale(1, 0.3, 0.55).rotateZ(s * 0.7).translate(10 + s * 1.6, 25.4, 15), B)); k.ball(0.5, -7.6, 20, 18.3, '#10202c', 8); k.box(2, 6.5, 2, -2, 12, 13, S);
    k.sign(k.name, 13.4, 30, 3.8, 14.8, { back: '#17566a', frame: '#9ff0ff', mode: STEADY, t: 0.35 }); k.box(16, 0.8, 7, 0, 6, 17, '#2f8f9d'); for (const x of [-7, 7]) k.cyl(0.4, 0.4, 6, x, 0, 19.6, S, 9); for (const s of [-1, 1]) k.cyl(4.4, 4.7, 1, s * 21, 0, 21, S, 20).cyl(4, 4, 0.1, s * 21, 0.9, 21, '#5fb8d0', 20).palm(s * 28, 18, 0.9);
  },
  /** A darning needle the height of a skyscraper, threaded in pink. */
  sewingNeedle(k) {
    const S = '#d5dde8', P = '#e0489c'; k.box(26, 8, 26, 0, 0, 0, '#f3e4ec').box(27, 1, 27, 0, 8, 0, P).windows(26, 26, 0, 0, 0.8, 7.8, { row: 6.6, bay: 4, tall: 0.76, fill: 0.84 }); k.add(tint(new THREE.CylinderGeometry(11, 12, 6, 28).translate(0, 12, 0), '#f7b8d6'), tint(new THREE.SphereGeometry(11.2, 28, 10, 0, TAU, 0, Math.PI / 2).scale(1, 0.45, 1).translate(0, 15, 0), '#f7b8d6')); for (let q = 0; q < 8; q++) k.bar([Math.cos(q * 0.785) * 11.6, 9, Math.sin(q * 0.785) * 11.6], [Math.cos(q * 0.785) * 7, 18.4, Math.sin(q * 0.785) * 7], 0.4, P, 5);
    k.lathe([[2.9, 17], [3, 60], [3, 104]], 0, 0, S, 20); for (const s of [-1, 1]) for (let i = 0; i < 10; i++) { const p = (u) => [s * (1.4 + 1.9 * Math.sin(u * Math.PI) ** 0.7), 103 + u * 24, 0]; k.bar(p(i / 10), p((i + 1) / 10), 1.4, S, 10); } k.cyl(1.4, 2.6, 5, 0, 126, 0, S, 14).dome(1.4, 0, 131, 0, S, 2.6, 14);
    // Thread: through the eye, then round and round on its way down.
    const thread = [[-9, 98, 5], [-6, 108, 3], [-2, 114, 1], [0, 116, 0], [3, 115, -2], [6, 108, -4]]; for (let i = 0; i <= 90; i++) { const a = 2.6 + i * 0.32, r = 3.7 + (i > 70 ? (i - 70) * 0.36 : 0); thread.push([Math.cos(a) * r, 101 - i * 0.94, Math.sin(a) * r]); } for (let i = 1; i < thread.length; i++) k.bar(thread[i - 1], thread[i], 0.5, P, 6);
    k.sign(k.name, 6.4, 20, 3.2, 13.5, { back: P, frame: '#fff8ea', mode: STEADY, t: 0.3 }); for (const [x, z, c] of [[-9, 9.6, '#f0a63a'], [9, 9.6, '#4ecdc4']]) k.cyl(2.2, 2.2, 4, x, 9, z, c, 16).cyl(2.7, 2.7, 0.5, x, 9, z, '#fff8ea', 16).cyl(2.7, 2.7, 0.5, x, 13, z, '#fff8ea', 16);
  },
  ...MORE,
  ...BAY,
};

/** A clock face on side q of a tower. */
function clock(k, q, y, r, out, x, z) { const ring = (rad, o, c) => { const g = new THREE.CircleGeometry(rad, 28).translate(0, 0, o); g.rotateY((q * Math.PI) / 2).translate(x, y, z); if (k.night && c === '#fffbe9') { const p = g.toNonIndexed().attributes.position.array; for (let i = 0; i < p.length; i += 9) k.glow.quad([p[i], p[i + 1], p[i + 2]], [p[i + 3], p[i + 4], p[i + 5]], [p[i + 6], p[i + 7], p[i + 8]], [p[i + 6], p[i + 7], p[i + 8]], hot('#fff0cf', 1.1)); } else k.add(tint(g, c)); }; ring(r, out, '#2a2622'); ring(r * 0.9, out + 0.05, '#fffbe9');
  for (let n = 0; n < 12; n++) { const a = (n / 12) * TAU, g = new THREE.BoxGeometry(0.09 * r, 0.2 * r, 0.04).translate(0, r * 0.75, out + 0.1).rotateZ(-a); k.add(tint(g.rotateY((q * Math.PI) / 2).translate(x, y, z), '#2a2622')); } for (const [len, w, a] of [[0.72, 0.09, 1.05], [0.48, 0.13, -1]]) k.add(tint(new THREE.BoxGeometry(w * r, len * r, 0.05).translate(0, (len * r) / 2, out + 0.14).rotateZ(-a).rotateY((q * Math.PI) / 2).translate(x, y, z), '#2a2622')); }
/** Lettering bent round a drum of radius r, `arc` radians wide, its middle at angle `mid` from the front. */
function curve(k, text, r, y, h, mid, arc, c, x = 0) { const t = k.text, id = k.ctx.words.id(text), n = 10, col = hot(c, k.night ? 1.5 : 1), p = (u, v) => { const a = mid + (u - 0.5) * arc; return [x + Math.sin(a) * r, y - h / 2 + v * h, Math.cos(a) * r]; }; for (let i = 0; i < n; i++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const s = (i + u) / n; t.p.push(...p(s, v)); t.uv.push(s, v); t.c.push(col.r, col.g, col.b); t.k.push(id); } }

/** Fire and rocks out of a crater: five seconds in every sixteen. One draw call, moved on the graphics card. */
function eruption(uTime) {
  const n = 90, g = new THREE.IcosahedronGeometry(1, 0), m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime }, vertexShader: `uniform float uTime; varying vec4 v; void main() { vec4 r = instanceMatrix[3]; float cycle = mod(uTime, 16.), t = cycle - 1. - r.x * 3.2, life = 2.6 + r.y; float on = step(0., t) * step(t, life), a = r.z * 6.283, out1 = (2. + r.y * 9.) * t; vec3 p = position * (.5 + r.x * 1.1) * on * (1. - .5 * t / life); p += vec3(cos(a) * out1, 29. + (22. + r.x * 12.) * t - 9.5 * t * t, sin(a) * out1); v = vec4(mix(vec3(1.9, .95, .3), vec3(1.6, .22, .05), t / life), (1. - t / life) * .9 * on); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`, fragmentShader: 'varying vec4 v; void main() { gl_FragColor = v; }' }), n), M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) m.setMatrixAt(i, M.makeTranslation(hash('ex', i), hash('ey', i), hash('ez', i))); m.frustumCulled = false; m.renderOrder = 6; return m;
}

/** Every landmark of a map. @returns what CityView adds, and `update(time)` for the parts that move. Call before the light map is baked. */
export function landmarkView(city, { light = null, time, haze, still = false }) {
  const group = new THREE.Group(), moving = [], beams = new Map(), solids = new Map(), night = !!light, words = new Words();
  const ctx = {
    light, night, time, haze, words, late: [], tubes: null, lettering: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    /** Lit by the street at its foot at night, and by floodlights of its own: `flood` is how bright its own colours glow. */
    solid(flood = night ? 0.3 : 0) {
      const f = night ? flood : 0; if (solids.has(f)) return solids.get(f); const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }); solids.set(f, m); if (!night) return m;
      light.light(m, 16); const base = m.onBeforeCompile; m.onBeforeCompile = (s) => { base(s); s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * ${f.toFixed(3)};`); }; m.customProgramCacheKey = () => `landmark ${f}`; return m;
    },
    beam(color, power) {
      const key = color + power; if (!beams.has(key)) beams.set(key, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: C(color) } }, vertexShader: 'varying float h; varying vec3 n, v; void main() { h = uv.y; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: `varying float h; varying vec3 n, v; uniform vec3 c; void main() { float f = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(c, ${power.toFixed(3)} * f * f * pow(1. - h, 1.6)); }` })); return beams.get(key);
    },
  };
  for (const h of city.heroes) {
    const k = new Kit(ctx, h), [w, l] = KINDS[h.kind].size, deep = h.y - h.low; BUILD[h.kind](k); if (deep > 0.25) k.box(w, deep + 1.5, l, 0, -deep - 1.5, 0, night ? '#4c4663' : city.sea ? '#b9ab94' : '#cbb294');
    const g = k.group(); g.position.set(h.x, h.y + 0.02, h.z); g.rotation.y = (h.turn * Math.PI) / 2; group.add(g); moving.push(...k.moving);
  }
  ctx.lettering.map = words.texture(); for (const f of ctx.late) f(); for (const f of moving) f(0);
  return { group, update(t) { if (!still) for (const f of moving) f(t); } };
}
export const canBuild = (kind) => Object.hasOwn(BUILD, kind);
