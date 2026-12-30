// What the neon theme adds: street light and neon spill, tubes, bulbs and lit lettering, resort fronts, searchlights, fountains, a wheel.
// Looks only. Everything solid here has its box in city.js; signs over the road, palms and bulbs are drive-through. All names and shapes are made up.
import * as THREE from 'three';
import { box, merge, tint } from './geo.js';
import { hash } from './look.js';

const C = (h) => new THREE.Color(h), BULB = C('#ffc069'), PALE = C('#ffe9c8');

/** Tube colours, from the hues of the map's sign palette. Hues near the fare rings (red to green) are left out so nothing on a wall looks like a fare. */
export function tubesOf(visual) {
  const out = [], o = {}; for (const c of [visual.accent, ...visual.signPalette]) { C(c).getHSL(o); if (o.s > 0.2 && o.h > 0.47 && o.h < 0.95 && !out.some((h) => Math.abs(h - o.h) < 0.035)) out.push(o.h); }
  return (out.length < 3 ? [0.88, 0.52, 0.75] : out).map((h) => new THREE.Color().setHSL(h, 1, 0.6));
}

/** Coloured light lying on the city: a picture of the map from above, one texel to about two metres. Lamps and signs are painted in once,
 *  and every surface near the ground looks itself up, so a thousand lights cost one texture read. */
export class LightMap {
  constructor(bounds, size = 1024) {
    const m = 60, x = bounds.x0 - m, z = bounds.z0 - m, w = Math.max(bounds.x1 - bounds.x0, bounds.z1 - bounds.z0) + 2 * m;
    this.size = size; this.x = x; this.z = z; this.k = size / w; this.px = new Float32Array(size * size * 3); this.area = { value: new THREE.Vector4(x, z, 1 / w, 1 / w) }; this.map = { value: null };
  }
  /** @param r reach in metres  @param power brightness at the middle */
  add(x, z, r, color, power = 1) {
    const { size: n, k, px } = this, cx = (x - this.x) * k - 0.5, cz = (z - this.z) * k - 0.5, R = r * k;
    for (let j = Math.max(0, Math.ceil(cz - R)); j <= Math.min(n - 1, cz + R); j++) for (let i = Math.max(0, Math.ceil(cx - R)); i <= Math.min(n - 1, cx + R); i++) {
      const q = 1 - ((i - cx) ** 2 + (j - cz) ** 2) / (R * R); if (q <= 0) continue; const f = q * q * power, o = (j * n + i) * 3; px[o] += color.r * f; px[o + 1] += color.g * f; px[o + 2] += color.b * f;
    }
  }
  /** @param soft also keep blurrier copies, for `smear` */
  bake(soft = false) {
    const n = this.size, d = new Uint16Array(n * n * 4), half = THREE.DataUtils.toHalfFloat, one = half(1); for (let i = 0; i < n * n; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = half(Math.min(8, this.px[i * 3 + c])); d[i * 4 + 3] = one; }
    const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; if (soft) { t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; } t.needsUpdate = true; this.map.value = t;
  }
  /** The light at a point, for things lit by a lamp of their own. */
  read(x, z, out) { const n = this.size, i = Math.floor((x - this.x) * this.k), j = Math.floor((z - this.z) * this.k), o = (j * n + i) * 3; return i < 0 || j < 0 || i >= n || j >= n ? out.setRGB(0, 0, 0) : out.setRGB(this.px[o], this.px[o + 1], this.px[o + 2]); }
  uniforms() { return { uSpill: this.map, uArea: this.area, ...(this.mirror ? { uMirror: this.mirror.map } : {}) }; }
  /** Teach a material to take this light. It fades with height above the thing's own foot.
   *  @param tall metres over which it fades  @param rooted false for merged meshes, whose vertices are already in the world */
  light(material, tall = 7, rooted = true) {
    material.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms());
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp;').replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec4 sw = vec4(transformed, 1.);
          #ifdef USE_INSTANCING
            sw = instanceMatrix * sw;
          #endif
          sw = modelMatrix * sw; vSp = vec3(sw.x, ${rooted ? 'position.y' : '2.'}, sw.z); }`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vSp; ${SPILL}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * spill(vSp.xz) * exp(-max(vSp.y, 0.) / ${tall.toFixed(1)});`);
    };
    material.customProgramCacheKey = () => `spill ${tall} ${rooted}`; return material;
  }
  dispose() { this.map.value?.dispose(); this.mirror?.dispose(); }
}
/** `smear` reads the map of bright things that wet ground mirrors (`light.mirror`, baked soft), the blurrier the larger `blur`. */
export const SMEAR = 'uniform sampler2D uMirror; vec3 smear(vec2 p, float blur) { return textureLod(uMirror, (p - uArea.xy) * uArea.zw, blur).rgb; }';
export const SPILL = 'uniform sampler2D uSpill; uniform vec4 uArea; vec3 spill(vec2 p) { return texture2D(uSpill, (p - uArea.xy) * uArea.zw).rgb; }';

/** STEADY; BULBS chase along the strip; SWEEP is a glow running along it; PULSE breathes, `run` being its phase. */
export const STEADY = 0, BULBS = 1, SWEEP = 2, PULSE = 3;
/** Collects lit strips and panels into one mesh. Colours may be brighter than 1. */
export class Tubes {
  constructor() { this.p = []; this.c = []; this.r = []; }
  quad(a, b, c, d, color, mode = STEADY, len = 1, from = 0) { const u = [[from, -1], [from + len, -1], [from + len, 1], [from, 1]], v = [a, b, c, d]; for (const k of [0, 1, 2, 0, 2, 3]) { this.p.push(...v[k]); this.c.push(color.r, color.g, color.b); this.r.push(u[k][0], u[k][1], mode); } }
  /** A tube from a to b: two crossed strips, so it has width from every side. */
  line(a, b, t, color, mode = STEADY, from = 0) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(), u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) > L * 0.8 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).setLength(t / 2), v = new THREE.Vector3().crossVectors(d, u).setLength(t / 2);
    for (const s of [u, v]) this.quad([a[0] - s.x, a[1] - s.y, a[2] - s.z], [b[0] - s.x, b[1] - s.y, b[2] - s.z], [b[0] + s.x, b[1] + s.y, b[2] + s.z], [a[0] + s.x, a[1] + s.y, a[2] + s.z], color, mode, L, from);
    return from + L;
  }
  path(points, t, color, mode, from = 0) { for (let k = 1; k < points.length; k++) from = this.line(points[k - 1], points[k], t, color, mode, from); return from; }
  /** Round the edge of a box at height y, just outside the wall. */
  rim(o, y, t, color, mode, out = 0.15) { const a = o.x0 - out, b = o.x1 + out, c = o.z0 - out, d = o.z1 + out; this.path([[a, y, c], [b, y, c], [b, y, d], [a, y, d], [a, y, c]], t, color, mode); }
  mesh(time) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('run', new THREE.Float32BufferAttribute(this.r, 3));
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'tubes';
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 run; varying vec2 vRun; flat varying float vMode;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = run.xy; vMode = run.z;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRun; flat varying float vMode; uniform float uTime;').replace('#include <color_fragment>', `#include <color_fragment>
        { float w = fwidth(vRun.x), k = 1.;
          if (vMode > 2.5) k = .72 + .28 * sin(uTime * 1.9 + vRun.x);
          else if (vMode > 1.5) { float f = fract(vRun.x / 34. - uTime * .42); k = .55 + .75 * smoothstep(.45, .95, f) * (1. - smoothstep(.95, 1., f)); }
          else if (vMode > .5) { float c = vRun.x / .8, n = floor(c), on = .4 + .9 * step(.6, fract(n / 3. - uTime * .9)), dot = 1. - smoothstep(.55, .85, length(vec2((fract(c) - .5) * 2., vRun.y))); k = mix(.12 + dot * on * 1.25, .55, smoothstep(.25, .8, w / .8)); }
          diffuseColor.rgb *= k; }`);
    };
    return new THREE.Mesh(g, m);
  }
}

/** Lettering for the big signs, one texture. White, so each card's own colour tints it. */
const WORDS = ['CASINO', 'SLOTS', 'JACKPOT', 'SHOW TONIGHT', 'BUFFET', 'LOUNGE', 'CABARET', 'COCKTAILS', 'HOTEL', 'MOTEL', 'VACANCY', 'ALL NITE', 'POOL', 'DANCING', 'LUCKY 7S', 'WEDDINGS'];
const CASINO = 0, HOTEL = 8, MOTEL = 9, VACANCY = 10, WEDDINGS = 15, PITCH = [1, 2, 3, 4, 5, 6, 7, 11, 13, 14];
class Lettering {
  constructor(names) {
    const W = 1024, rows = Math.ceil((WORDS.length + names.length) / 2), H = 2048, cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = W; cv.height = H; this.h = Math.min(128, Math.floor(H / rows)); this.H = H; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    [...WORDS, ...names].forEach((t, k) => {
      const x = 256 + (k % 2) * 512, y = (Math.floor(k / 2) + 0.5) * this.h; let size = 112; do g.font = `800 ${size -= 2}px "Barlow Condensed", "Arial Narrow", Impact, sans-serif`; while (g.measureText(t).width > 460);
      g.save(); g.shadowColor = '#fff'; g.shadowBlur = 16; g.globalAlpha = 0.5; g.fillStyle = '#fff'; g.fillText(t, x, y); g.restore(); g.fillStyle = '#fff'; g.fillText(t, x, y);
    });
    this.t = new THREE.CanvasTexture(cv); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 8; this.names = names; this.p = []; this.uv = []; this.c = [];
  }
  at(k) { return [(k % 2) * 0.5, 1 - ((Math.floor(k / 2) + 1) * this.h) / this.H, 0.5, this.h / this.H]; }
  /** Bottom left, bottom right, top right, top left, as read. */
  card(a, b, c, d, k, color) { const [u, v, w, h] = this.at(k), t = [[u, v], [u + w, v], [u + w, v + h], [u, v + h]], q = [a, b, c, d]; for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...q[i]); this.uv.push(...t[i]); this.c.push(color.r, color.g, color.b); } }
  mesh() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.t, vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.renderOrder = 1; return m;
  }
}

/** Resorts, motels, fountains, the wheel and the chapel. @returns what CityView adds, and `update(time)` for the parts that move. */
export function neonDress(city, visual, light, time, still) {
  const group = new THREE.Group(), glow = new Tubes(), solid = [], cols = tubesOf(visual), hot = (c, k) => c.clone().multiplyScalar(k), white = hot(PALE, 1.5), bulb = hot(BULB, 2.3), dests = city.def.destinations || [], moving = [];
  const text = new Lettering(dests.map((d) => d.name.toUpperCase())), nameAt = (x, z) => { let best = -1, near = 75; dests.forEach((d, k) => { const s = Math.hypot(d.x - x, d.z - z); if (s < near) { near = s; best = k; } }); return best < 0 ? CASINO : WORDS.length + best; };
  /** A two-sided sign across the z axis, read by traffic coming either way along the boulevard. */
  const sign = (x, y, z, w, h, k, color, deep = 0.75) => { for (const s of [1, -1]) { const f = z + s * deep; text.card([x - s * w / 2, y - h / 2, f], [x + s * w / 2, y - h / 2, f], [x + s * w / 2, y + h / 2, f], [x - s * w / 2, y + h / 2, f], k, color); } };
  const frame = (x, y, z, w, h, t, color, mode, deep = 0.8) => { for (const s of [1, -1]) { const f = z + s * deep, a = x - w / 2, b = x + w / 2, c = y - h / 2, d = y + h / 2; glow.path([[a, c, f], [b, c, f], [b, d, f], [a, d, f], [a, c, f]], t, color, mode); } };

  city.resorts.forEach((r, n) => {
    const a = cols[Math.floor(r.tone * 97) % cols.length], b = cols[(Math.floor(r.tone * 97) + 1 + (n % (cols.length - 1))) % cols.length], out = r.west ? 1 : -1, { hall: h, canopy: k } = r, X = r.front + out * 0.2, y0 = city.height(r.front, r.z);
    // The hall: a bulb-lined marquee along the front, fins, and its name in lights.
    glow.rim(h, h.y1 + 0.2, 0.45, hot(a, 1.9), SWEEP); glow.quad([X, y0 + 6.3, h.z0], [X, y0 + 6.3, h.z1], [X, y0 + 7.1, h.z1], [X, y0 + 7.1, h.z0], bulb, BULBS, h.z1 - h.z0);
    for (let z = h.z0 + 4; z < h.z1 - 2; z += 7) if (Math.abs(z - r.z) > 21) glow.line([X, y0 + 7.4, z], [X, h.y1 - 0.4, z], 0.26, hot(b, 1.7), PULSE, z * 0.13);
    const word = [CASINO, PITCH[Math.floor(hash(r.z, 3) * PITCH.length)]]; [-1, 1].forEach((s, q) => { const z = r.z + s * 36, w = 26, up = h.y1 + 2.4; solid.push(box(0.6, 5, w + 2, X, up, z, '#15131f')); const e = X + out * 0.36, g = out * w / 2; text.card([e, up - 2.6, z + g], [e, up - 2.6, z - g], [e, up + 2.6, z - g], [e, up + 2.6, z + g], word[q], hot(q ? b : a, 1.7)); glow.path([[e, up - 2.6, z - w / 2 - 1], [e, up - 2.6, z + w / 2 + 1], [e, up + 2.6, z + w / 2 + 1], [e, up + 2.6, z - w / 2 - 1], [e, up - 2.6, z - w / 2 - 1]], 0.4, bulb, BULBS); });
    // The canopy: bulbs all round the edge and a bright ceiling you drive under.
    glow.rim(k, k.y1 - 0.3, 0.4, hot(b, 2), SWEEP); for (const e of [k.x0 - 0.1, k.x1 + 0.1]) glow.quad([e, k.y0 + 0.15, k.z0], [e, k.y0 + 0.15, k.z1], [e, k.y0 + 0.9, k.z1], [e, k.y0 + 0.9, k.z0], bulb, BULBS, k.z1 - k.z0); for (const e of [k.z0 - 0.1, k.z1 + 0.1]) glow.quad([k.x0, k.y0 + 0.15, e], [k.x1, k.y0 + 0.15, e], [k.x1, k.y0 + 0.9, e], [k.x0, k.y0 + 0.9, e], bulb, BULBS, k.x1 - k.x0);
    for (let x = k.x0 + 1.5; x < k.x1; x += 3) glow.quad([x - 0.4, k.y0 - 0.05, k.z0 + 1], [x - 0.4, k.y0 - 0.05, k.z1 - 1], [x + 0.4, k.y0 - 0.05, k.z1 - 1], [x + 0.4, k.y0 - 0.05, k.z0 + 1], bulb, BULBS, k.z1 - k.z0 - 2);
    for (const z of [k.z0 + 1.5, k.z1 - 1.5]) solid.push(tint(new THREE.CylinderGeometry(0.45, 0.45, k.y0 - y0, 10).translate(r.west ? k.x1 - 1.2 : k.x0 + 1.2, (k.y0 + y0) / 2, z), '#c9b48a'));
    for (let z = k.z0 + 6; z < k.z1; z += 8) light.add((k.x0 + k.x1) / 2, z, 17, BULB, 0.9); for (let z = h.z0; z <= h.z1; z += 12) light.add(X + out * 5, z, 17, z % 24 < 12 ? a : b, 0.8);
    // Towers: edges and crown.
    r.towers.forEach((o, q) => { const c = q % 2 ? b : a, face = r.west ? o.x1 + 0.15 : o.x0 - 0.15; glow.rim(o, o.y1 + 0.4, 0.8, hot(c, 2), SWEEP, 0.4); if (r.style !== 1) glow.rim(o, o.y1 - 3.2, 0.35, hot(c, 1.5), STEADY, 0.3); for (const z of [o.z0 - 0.15, o.z1 + 0.15]) glow.line([face, h.y1 + 0.5, z], [face, o.y1, z], 0.5, hot(c, 1.8), SWEEP); if (r.style === 1) for (let y = h.y1 + 9; y < o.y1 - 5; y += 11) glow.line([face, y, o.z0], [face, y, o.z1], 0.3, hot(c, 1.4), PULSE, y * 0.09); });
    const top = r.towers.reduce((p, o) => (o.y1 > p.y1 ? o : p)), face = r.west ? top.x1 + 0.35 : top.x0 - 0.35, W = Math.min(top.z1 - top.z0 - 3, 30), y = top.y1 - 5.4, mz = (top.z0 + top.z1) / 2, g = out * W / 2, hh = W * 0.12; text.card([face, y - hh, mz + g], [face, y - hh, mz - g], [face, y + hh, mz - g], [face, y + hh, mz + g], HOTEL, hot(b, 2));
    // The pylon by the road, with the name of the place at this crossing, a pitch below it, and a star on top.
    const s = r.sign, sy = city.height(s.x, s.z), at = r.west ? s.x - 1.5 : s.x + 1.5, name = nameAt(city.X[city.strip].at, s.z), c = hot(a, 1.9); solid.push(box(1.5, 24, 1.4, s.x, sy + 12, s.z, '#2a2536'), box(13, 5, 1.4, at, sy + 17.4, s.z, '#120f1c'), box(9, 3.4, 1.4, at, sy + 12.6, s.z, '#120f1c'), box(7, 2.2, 1.4, at, sy + 9.4, s.z, '#120f1c'));
    sign(at, sy + 17.4, s.z, 12.2, 3.05, name, white); frame(at, sy + 17.4, s.z, 13, 5, 0.5, bulb, BULBS); sign(at, sy + 12.6, s.z, 8.4, 2.1, name === CASINO ? HOTEL : CASINO, c); frame(at, sy + 12.6, s.z, 9, 3.4, 0.28, hot(b, 1.8), SWEEP); sign(at, sy + 9.4, s.z, 6.4, 1.6, word[1], hot(BULB, 1.7)); frame(at, sy + 9.4, s.z, 7, 2.2, 0.2, c, STEADY);
    for (let q = 0; q < 12; q++) { const t = (q / 12) * Math.PI * 2, R = q % 2 ? 2 : 3.4; for (const f of [0.1, -0.1]) glow.line([s.x + Math.cos(t) * 0.6, sy + 24.4 + Math.sin(t) * 0.6, s.z + f], [s.x + Math.cos(t) * R, sy + 24.4 + Math.sin(t) * R, s.z + f], 0.32, q % 2 ? c : bulb, PULSE, q % 2 ? 0 : 2.4); }
    light.add(s.x, s.z, 24, a, 0.9); light.add(s.x + out * 10, s.z, 26, b, 0.6);
  });

  for (const r of city.motels) {                          // a tall roadside sign, its arrow pointing into the court
    const c = cols[Math.floor(r.tone * 89) % cols.length], b = cols[(Math.floor(r.tone * 89) + 1) % cols.length], y = city.height(r.x, r.z), x = r.x; solid.push(box(0.5, 15, 0.5, x - 3.4, y + 7.5, r.z, '#3a3448'), box(9, 3, 1.4, x, y + 12.6, r.z, '#120f1c'), box(6.4, 1.8, 1.4, x + 0.6, y + 9.7, r.z, '#120f1c'));
    sign(x, y + 12.6, r.z, 9, 2.25, MOTEL, hot(c, 1.9)); frame(x, y + 12.6, r.z, 9, 3, 0.26, hot(b, 1.7), STEADY); sign(x + 0.6, y + 9.7, r.z, 5.6, 1.4, VACANCY, hot(b, 1.8));
    glow.path([[x - 5.4, y + 14.6, r.z], [x + 6, y + 14.9, r.z], [x + 7.6, y + 12.4, r.z], [x + 6.6, y + 8, r.z], [x + 3.4, y + 6.4, r.z]], 0.55, bulb, BULBS); glow.path([[x + 5.2, y + 7.9, r.z], [x + 3.2, y + 6.3, r.z], [x + 5.8, y + 5.5, r.z]], 0.45, bulb, BULBS); light.add(x, r.z, 24, c, 1); light.add(x, r.z - 45, 42, BULB, 0.55);
    for (const o of r.wings) { glow.rim(o, o.y1 + 0.1, 0.24, hot(c, 1.6), STEADY); light.add((o.x0 + o.x1) / 2, (o.z0 + o.z1) / 2, 24, BULB, 0.35); }
  }

  for (const l of city.landmarks) {
    const x = (l.x0 + l.x1) / 2, z = (l.z0 + l.z1) / 2, y = city.height(x, z), w = l.x1 - l.x0;
    if (l.kind === 'wheel') {                             // turns slowly; its lit rim is the tallest round thing in town
      const R = 40, H = R + 9, wheel = new THREE.Group(), T = new Tubes(), N = 48, pt = (k, r, e) => [Math.cos((k / N) * Math.PI * 2) * r, Math.sin((k / N) * Math.PI * 2) * r, e], cars = []; solid.push(box(w, l.h + 1, l.z1 - l.z0, x, y + l.h / 2 - 0.5, z, '#3b3450'));
      for (const e of [-2.6, 2.6]) { let run = 0; for (let k = 0; k < N; k++) { run = T.line(pt(k, R, e), pt(k + 1, R, e), 0.9, hot(cols[Math.floor(k / (N / cols.length)) % cols.length], 1.9), SWEEP, run); T.line(pt(k, R - 2.6, e), pt(k + 1, R - 2.6, e), 0.4, bulb, BULBS, run); if (k % 4 === 0) T.line(pt(k, 2, e), pt(k, R - 2.6, e), 0.28, hot(cols[(k / 4) % cols.length], 1.3), PULSE, k * 0.52); } }
      const m = T.mesh(time); m.frustumCulled = false; wheel.add(m); for (let k = 0; k < N; k += 3) { const [a, b] = pt(k, R + 1.6, 0); cars.push(tint(new THREE.SphereGeometry(1.5, 10, 7).translate(a, b, 0), '#d8d2ec')); }
      wheel.add(new THREE.Mesh(merge(cars.concat(tint(new THREE.CylinderGeometry(2.2, 2.2, 7, 14).rotateX(Math.PI / 2), '#cfc7e6'))), light.light(new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#5a5080' }), 60)));
      wheel.position.set(x, y + H, z); group.add(wheel); moving.push((t) => { wheel.rotation.z = t * 0.05; }); const leg = (e, s) => { const a = [x + s * 24, y + l.h, z + e * 7.5], b = [x, y + H, z + e * 3.6]; const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), g = new THREE.CylinderGeometry(0.55, 0.9, d.length(), 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); solid.push(tint(g, '#a79fc6')); }; for (const e of [-1, 1]) for (const s of [-1, 1]) leg(e, s);
      glow.rim(l, y + l.h + 0.2, 0.5, bulb, BULBS); for (let k = -3; k <= 3; k++) for (const s of [-1, 1]) light.add(x + k * 11, z + s * 14, 24, cols[(k + 3) % cols.length], 0.8);
    } else if (l.kind === 'fountain') {
      const s = l.sz < 0 ? 1 : -1; for (const [r, h, c] of [[21, 0.7, '#6b6386'], [6, 1.6, '#7d7599']]) solid.push(tint(new THREE.CylinderGeometry(r, r, h, 40, 1, true).translate(x, y + h / 2, z), c), tint(new THREE.RingGeometry(r - 0.9, r, 40).rotateX(-Math.PI / 2).translate(x, y + h, z), c), tint(new THREE.CircleGeometry(r - 0.5, 40).rotateX(-Math.PI / 2).translate(x, y + h - 0.12, z), '#1d4b78'));
      const jets = [[0, 0, 24, 3]]; for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; jets.push([Math.cos(a) * 16, Math.sin(a) * 16, 11, 1.5]); if (k % 3 === 0) jets.push([Math.cos(a) * 9, Math.sin(a) * 9, 17, 2]); }
      group.add(water(jets.map(([a, b, h, r]) => [x + a, y + 0.5, z + b, h, r]), cols, time)); const ring = []; for (let k = 0; k <= 40; k++) ring.push([x + Math.cos((k / 40) * Math.PI * 2) * 21, y + 0.85, z + Math.sin((k / 40) * Math.PI * 2) * 21]); glow.path(ring, 0.35, hot(cols[1 % cols.length], 1.9), SWEEP); for (let k = 0; k < 6; k++) light.add(x + Math.cos(k * 1.047) * 18, z + Math.sin(k * 1.047) * 18 * s, 26, cols[k % cols.length], 0.9);
    } else if (l.kind === 'chapel') {                     // white, small, a steeple edged in neon
      const f = l.sz < 0 ? 1 : -1, d = l.z1 - l.z0, W = '#e8dcec', c = hot(cols[0], 1.9), F = z + (f * d) / 2; solid.push(box(w * 0.8, 6, d * 0.86, x, y + 3, z, W), tint(new THREE.CylinderGeometry(w * 0.56, w * 0.56, d * 0.9, 3).rotateX(Math.PI / 2).rotateZ(Math.PI).scale(1, 0.62, 1).translate(x, y + 7.9, z), '#5b3f78'), box(3.4, 11, 3.4, x, y + 5.5, F - f * 2.4, W), tint(new THREE.ConeGeometry(2.6, 6, 4).rotateY(Math.PI / 4).translate(x, y + 14, F - f * 2.4), '#5b3f78'), box(1.8, 3.2, 0.3, x, y + 1.6, F - f * 0.6, '#4a2f3e'));
      const e = F - f * 0.45, heart = []; for (let k = 0; k <= 24; k++) { const t = (k / 24) * Math.PI * 2; heart.push([x + 0.085 * 16 * Math.sin(t) ** 3, y + 8.2 + 0.085 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)), e]); } glow.path(heart, 0.24, c, PULSE); glow.path([[x - 1.3, y, e], [x - 1.3, y + 3.6, e], [x, y + 4.6, e], [x + 1.3, y + 3.6, e], [x + 1.3, y, e]], 0.2, white, STEADY); for (const s of [-1, 1]) glow.line([x + s * 1.8, y + 11, F - f * 0.6], [x, y + 17, F - f * 2.4], 0.24, c, STEADY);
      const q = x + (l.sx > 0 ? 1 : -1) * 5; solid.push(box(0.3, 7, 0.3, q, y + 3.5, F, '#3a3448'), box(6, 1.8, 1.2, q, y + 6.6, F, '#120f1c')); sign(q, y + 6.6, F, 5.8, 1.45, WEDDINGS, white, 0.62); frame(q, y + 6.6, F, 6, 1.8, 0.2, c, STEADY, 0.64); light.add(x, F + f * 5, 22, cols[0], 1.1);
    } else if (l.kind === 'diner') {                      // a chrome car with neon belts
      const d = l.z1 - l.z0, o = { x0: x - w * 0.47, x1: x + w * 0.47, z0: z - d * 0.4, z1: z + d * 0.4 }, c = hot(cols[1 % cols.length], 1.9); solid.push(box(w * 0.94, 4.2, d * 0.8, x, y + 2.1, z, '#b9b6cc'), box(w, 0.4, d * 0.92, x, y + 4.4, z, '#e6e1f2')); glow.rim(o, y + 4, 0.26, c, STEADY, 0.7); glow.rim(o, y + 1, 0.2, hot(cols[0], 1.8), STEADY); for (const s of [-1, 1]) { const f = z + s * (d * 0.4 + 0.06); glow.quad([o.x0 + 1, y + 1.4, f], [o.x1 - 1, y + 1.4, f], [o.x1 - 1, y + 3.3, f], [o.x0 + 1, y + 3.3, f], C('#ffcf8a')); for (let k = 1; k < 8; k++) solid.push(box(0.2, 2, 0.24, o.x0 + (k * w * 0.94) / 8, y + 2.35, f, '#8f8ca6')); }
      solid.push(box(10, 2.8, 1.2, x, y + 7.2, z, '#120f1c'), box(0.4, 2, 0.4, x - 3, y + 5.2, z, '#3a3448'), box(0.4, 2, 0.4, x + 3, y + 5.2, z, '#3a3448')); sign(x, y + 7.2, z, 9.6, 2.4, nameAt(l.sx > 0 ? l.x0 - 26 : l.x1 + 26, l.sz > 0 ? l.z0 - 26 : l.z1 + 26), white, 0.62); frame(x, y + 7.2, z, 10, 2.8, 0.24, hot(cols[0], 1.8), SWEEP, 0.64); light.add(x, z, 26, BULB, 1);
    }
  }

  // Beams off three of the tallest roofs, sweeping slowly.
  const tall = city.resorts.map((r) => r.towers.reduce((p, o) => (o.y1 > p.y1 ? o : p))).sort((a, b) => b.y1 - a.y1).slice(0, 3); if (tall.length) {
    const g = new THREE.CylinderGeometry(15, 0.9, 420, 14, 1, true).translate(0, 210, 0), m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: C('#8f9cff') } }, vertexShader: 'varying float h; varying vec3 n, v; void main() { h = uv.y; n = normalize(normalMatrix * normal); vec4 p = modelViewMatrix * vec4(position, 1.); v = -p.xyz; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float h; varying vec3 n, v; uniform vec3 c; void main() { float f = abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(c, .2 * f * f * pow(1. - h, 1.6)); }' });
    tall.forEach((o, k) => { const b = new THREE.Mesh(g, m); b.position.set((o.x0 + o.x1) / 2, o.y1, (o.z0 + o.z1) / 2); b.renderOrder = 6; group.add(b); moving.push((t) => b.rotation.set(Math.sin(t * 0.17 + k * 2) * 0.42, 0, Math.cos(t * 0.13 + k * 1.3) * 0.42)); });
  }
  group.add(sprinkle(city, visual)); const tubes = glow.mesh(time); group.add(tubes, text.mesh());
  if (solid.length) { const m = new THREE.Mesh(merge(solid.map((g) => { const f = g.index ? g.toNonIndexed() : g; f.deleteAttribute('uv'); return f; })), light.light(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), 7, false)); m.castShadow = true; group.add(m); }
  return { group, update(t) { if (!still) for (const f of moving) f(t); } };
}

/** Fountain jets: open cones that rise and fall in turn, brightest at the foot where the lamps are. */
export function water(jets, cols, uTime) {
  const g = new THREE.CylinderGeometry(1, 0.25, 1, 9, 6, true).translate(0, 0.5, 0), m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime }, vertexShader: `uniform float uTime; varying float h, k; varying vec3 c; void main() { vec3 o = instanceMatrix[3].xyz, p = position; float a = .55 + .45 * sin(uTime * 1.3 + length(o.xz) * .4 + atan(o.x, o.z) * 3.); h = p.y; k = uv.x; c = instanceColor; p.xz *= .3 + h * .9; p.y *= a; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.); }`,
    fragmentShader: 'uniform float uTime; varying float h, k; varying vec3 c; void main() { float s = .6 + .4 * sin(k * 44. + h * 16. - uTime * 14.); gl_FragColor = vec4(mix(c, vec3(1.), .35) * 1.3, .62 * s * pow(1. - h, .9)); }' }), jets.length), M = new THREE.Matrix4();
  jets.forEach(([x, y, z, h, r], i) => { m.setMatrixAt(i, M.makeScale(r, h, r).setPosition(x, y, z)); m.setColorAt(i, cols[i % cols.length]); }); m.frustumCulled = false; m.renderOrder = 6; return m;
}

/** The rest of the valley: thousands of far-off house and street lights on the plain. */
function sprinkle(city) {
  const B = city.bounds, p = [], c = [], w = (B.x1 - B.x0) / 2, cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, tones = ['#ffb45e', '#ffd9a0', '#ffc27a', '#a9c4ff', '#ff8fc4'].map(C); for (let k = 0; k < 2600; k++) { const a = hash('far', k) * Math.PI * 2, r = w * 1.6 + hash('out', k) ** 1.5 * 1500, s = 28; p.push(cx + Math.round((Math.cos(a) * r) / s) * s, 1 + hash('up', k) * 5, cz + Math.round((Math.sin(a) * r) / s) * s); tones[Math.floor(hash('hue', k) * tones.length)].clone().multiplyScalar(0.7 + hash('lum', k)).toArray(c, k * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, opacity: 0.85, depthWrite: false }));
}
