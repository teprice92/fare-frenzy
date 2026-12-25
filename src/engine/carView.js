// Traffic to look at: eight made-up body shapes, one draw call each, with wheels that turn and lamps that work. traffic.js decides where they go.
import * as THREE from 'three';
import { box, merge, tint } from './geo.js';
import { STYLES } from './traffic.js';
import { clamp, wrap } from './util.js';

/** What a triangle belongs to, for the shader. PAINT takes the car's own colour. */
const TRIM = 0, PAINT = 1, WHEEL = 2, BRAKE = 3, LEFT = 4, RIGHT = 5;
const HUB = 0.34;
/** Metres. `base` and `roof` are where the glasshouse starts and ends, back then front. `belt` is the height of the window sills. */
const SHAPE = {
  sedan: { L: 4.4, base: [-1.6, 1.02], roof: [-1.02, 0.36], top: 1.45, belt: 0.94, nose: 0.8, tail: 0.88 },
  coupe: { L: 4.3, base: [-1.8, 0.8], roof: [-0.78, 0.12], top: 1.32, belt: 0.9, nose: 0.74, tail: 0.84 },
  hatchback: { L: 3.95, base: [-1.92, 0.98], roof: [-1.45, 0.34], top: 1.5, belt: 0.94, nose: 0.78, tail: 0.92 },
  compact: { L: 3.5, base: [-1.7, 1.15], roof: [-1.5, 0.55], top: 1.62, belt: 0.96, nose: 0.82, tail: 0.95 },
  wagon: { L: 4.6, base: [-2.22, 1], roof: [-2, 0.34], top: 1.5, belt: 0.94, nose: 0.8, tail: 0.92 },
  pickup: { L: 4.9, base: [-0.5, 1.12], roof: [-0.36, 0.55], top: 1.72, belt: 1.08, nose: 0.98, tail: 1.02, bed: true },
  van: { L: 4.7, base: [-2.28, 1.95], roof: [-2.24, 1.25], top: 2.1, belt: 1.12, nose: 0.98, tail: 1.1, panels: true },
  truck: { L: 4.9, base: [0.35, 2.1], roof: [0.4, 1.75], top: 2.05, belt: 1.12, nose: 1.08, tail: 0.8, cargo: true },
};

/** Side view [z, y] pulled out to `width`. */
function slab(outline, width, color, x = 0) {
  const p = [], w = width / 2, n = outline.length, v = (i, s) => [x + s * w, outline[i][1], outline[i][0]];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; p.push(...v(i, -1), ...v(i, 1), ...v(j, 1), ...v(i, -1), ...v(j, 1), ...v(j, -1)); }
  for (let i = 1; i < n - 1; i++) p.push(...v(0, 1), ...v(i + 1, 1), ...v(i, 1), ...v(0, -1), ...v(i, -1), ...v(i + 1, -1));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return tint(g, color);
}

function carGeo(style) {
  const { L, base, roof, top, belt, nose, tail, bed, panels, cargo } = SHAPE[style], h = L / 2, K = '#14161c', G = '#1d2a36', C = '#9aa0a9', W = '#ffffff', parts = [];
  const add = (kind, hub, ...list) => { for (const g of list) { const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = kind; a[i * 2 + 1] = hub; } g.setAttribute('aux', new THREE.BufferAttribute(a, 2)); parts.push(g); } };
  /** The glasshouse leans in towards the roof. */
  const lean = (g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (1 - clamp((p.getY(i) - belt) / (top - belt), 0, 1.2) * (panels ? 0.07 : 0.16))); return g; };
  const back = bed ? belt - 0.05 : cargo ? 0.72 : tail;
  add(PAINT, 0, slab([[-h, 0.4], [h, 0.4], [h, nose - 0.12], [h - 0.16, nose], [base[1], belt], [base[0], cargo || bed ? back : belt], [-h + 0.1, back], [-h, back - 0.1]], 1.84, W), ...[-1, 1].map((s) => box(0.05, 0.1, h * 1.26 - 0.86, s * 0.93, 0.6, h * 0.01, W)));
  add(TRIM, 0, lean(slab([[base[0], belt - 0.02], [base[1], belt - 0.02], [roof[1], top], [roof[0], top]], 1.68, G)));
  add(PAINT, 0, lean(slab([[roof[0] - 0.04, top - 0.02], [roof[1] + 0.05, top - 0.02], [roof[1] - 0.03, top + 0.06], [roof[0] + 0.05, top + 0.06]], 1.72, W)));
  const post = (z0, z1, w = 0.09) => { for (const s of [-1, 1]) add(PAINT, 0, lean(slab([[z0 - w, belt - 0.02], [z0 + w, belt - 0.02], [z1 + w, top], [z1 - w, top]], 0.05, W, s * 0.84))); }, mid = (base[0] + base[1]) / 2 - 0.08;
  post(base[1] - 0.05, roof[1] - 0.02, 0.05); post(base[0] + 0.08, roof[0] + 0.05); if (!bed && !cargo && style !== 'coupe') post(mid, mid + 0.02, 0.045); if (style === 'wagon') post(-1.25, -1.2, 0.05);
  if (panels) for (const s of [-1, 1]) add(PAINT, 0, lean(slab([[base[0] + 0.05, belt - 0.02], [0.35, belt - 0.02], [0.35, top], [roof[0] + 0.02, top]], 0.05, W, s * 0.84)));
  if (bed) add(TRIM, 0, box(1.56, 0.04, h - 0.75, 0, belt - 0.03, -h / 2 - 0.35, '#2a2c33')); if (bed) add(PAINT, 0, ...[-1, 1].map((s) => box(0.14, 0.16, h - 0.6, s * 0.84, belt + 0.02, -h / 2 - 0.27, W)), box(1.8, 0.16, 0.1, 0, belt + 0.02, -h + 0.07, W));
  if (cargo) { add(TRIM, 0, box(1.98, 1.75, 2.78, 0, 1.66, -1.04, '#e9e7e0'), box(1.7, 1.5, 0.04, 0, 1.66, -2.45, '#c9c7c0')); add(PAINT, 0, ...[-1, 1].map((s) => box(0.03, 0.42, 2.5, s * 1, 1.72, -1.04, W))); }
  const y = nose - 0.16, yb = cargo ? 0.62 : Math.min(tail, 0.95) - 0.17;
  for (const s of [-1, 1]) {
    add(TRIM, 0, box(0.42, 0.17, 0.08, s * 0.64, y, h, '#fff6dc'), box(0.2, 0.14, 0.12, s * 1, belt + 0.08, base[1] - 0.18, K));
    add(BRAKE, 0, box(0.34, 0.18, 0.08, s * 0.56, yb, -h, '#c41d19')); add(s > 0 ? LEFT : RIGHT, 0, box(0.16, 0.18, 0.09, s * 0.82, yb, -h, '#d8842a'), box(0.13, 0.13, 0.09, s * 0.85, y - 0.17, h, '#d8842a'));
    for (const z of [-h * 0.62, h * 0.64]) {
      add(WHEEL, z, tint(new THREE.CylinderGeometry(HUB, HUB, 0.24, 14).rotateZ(Math.PI / 2).translate(s * 0.82, HUB, z), K), tint(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 8).rotateZ(Math.PI / 2).translate(s * 0.82, HUB, z), '#b9bec6'), box(0.27, 0.36, 0.07, s * 0.82, HUB, z, '#6c717a'));
      add(TRIM, 0, tint(new THREE.CylinderGeometry(HUB + 0.07, HUB + 0.07, 0.1, 12, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).translate(s * 0.88, HUB, z), '#0c0d11'));
    }
  }
  add(TRIM, 0, box(1.9, 0.18, 0.16, 0, 0.44, h - 0.02, C), box(1.9, 0.18, 0.16, 0, 0.44, -h + 0.02, C), box(0.76, 0.15, 0.06, 0, y, h, K), box(0.46, 0.15, 0.05, 0, yb - 0.16, -h - 0.02, '#e9e6da'), box(1.6, 0.2, L * 0.9, 0, 0.34, 0, K));
  return merge(parts);
}

/** Head and tail lamps and the pool of light ahead, at night. Added on top of the picture. */
function beamGeo() {
  const p = [], c = [], quad = (pts, cols) => { for (const k of [0, 1, 2, 0, 2, 3]) { p.push(...pts[k]); c.push(...cols[k]); } }, W = [3, 2.7, 2.1], R = [1.5, 0.08, 0.05], O = [0, 0, 0], A = [0.3, 0.27, 0.2];
  for (const s of [-1, 1]) {
    quad([[s * 0.66 - 0.2, 0.6, 2.36], [s * 0.66 + 0.2, 0.6, 2.36], [s * 0.66 + 0.2, 0.79, 2.36], [s * 0.66 - 0.2, 0.79, 2.36]], [W, W, W, W]); quad([[s * 0.6 + 0.2, 0.67, -2.36], [s * 0.6 - 0.2, 0.67, -2.36], [s * 0.6 - 0.2, 0.84, -2.36], [s * 0.6 + 0.2, 0.84, -2.36]], [R, R, R, R]);
    quad([[0, 0.07, 3], [0, 0.07, 6], [s * 1.3, 0.07, 6], [s * 0.9, 0.07, 3]], [A, A, O, O]); quad([[0, 0.07, 6], [0, 0.07, 15], [s * 2.6, 0.07, 15], [s * 1.3, 0.07, 6]], [A, O, O, O]); quad([[0, 0.07, -2.4], [0, 0.07, -4.6], [s * 1.2, 0.07, -4.6], [s * 1, 0.07, -2.4]], [[0.16, 0.01, 0.01], O, O, O]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}

/** Runs after whatever the material already does to its shader. */
export function extend(material, key, change) {
  const before = material.onBeforeCompile, was = material.customProgramCacheKey; material.onBeforeCompile = (s, r) => { before.call(material, s, r); change(s); };
  material.customProgramCacheKey = () => `${was.call(material)} ${key}`; return material;
}
const works = (material) => extend(material, 'car', (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aux; attribute vec4 aCar; varying vec3 vLamp;')
    .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nif (aux.x > 1.5 && aux.x < 2.5) { float c = cos(aCar.x), s = sin(aCar.x); objectNormal.yz = mat2(c, s, -s, c) * objectNormal.yz; }`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      if (aux.x > 1.5 && aux.x < 2.5) { float c = cos(aCar.x), s = sin(aCar.x); vec2 hub = vec2(${HUB}, aux.y); transformed.yz = hub + mat2(c, s, -s, c) * (transformed.yz - hub); }
      vLamp = aux.x < 2.5 ? vec3(0.) : aux.x < 3.5 ? vec3(3.2, .16, .08) * aCar.y : vec3(3., 1.25, .1) * (aux.x < 4.5 ? aCar.z : aCar.w);`)
    .replace('#include <color_vertex>', 'vColor = aux.x > .5 && aux.x < 1.5 ? color * instanceColor : color;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLamp;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLamp;');
});

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
const geos = new Map();                                    // the same eight on every map, built when first seen

export class Cars {
  /** @param light the LightMap of a night map */
  constructor(group, sim, light, reach) {
    this.sim = sim; this.reach = reach; const { cars } = sim.traffic, mat = this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.35, metalness: 0.1, envMapIntensity: 0.6 }); if (light) light.light(mat, 9); works(mat);
    const mesh = (g, m, n, shadow) => { const o = new THREE.InstancedMesh(g, m, n); o.castShadow = shadow; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.count = 0; group.add(o); return o; };
    this.kinds = new Map(); const white = new THREE.Color();
    for (const style of STYLES) {
      const n = cars.reduce((k, c) => k + (c.style === style), 0); if (!n) continue; if (!geos.has(style)) geos.set(style, carGeo(style));
      const g = geos.get(style).clone(), state = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aCar', state);
      const o = mesh(g, mat, n, true); o.setColorAt(0, white); o.instanceColor.setUsage(THREE.DynamicDrawUsage); this.kinds.set(style, { o, state, used: 0 });
    }
    this.beams = light ? mesh(beamGeo(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), Math.max(1, sim.traffic.movers.length), false) : null;
  }
  /** Only what is near and could be in the picture is drawn, packed at the front of each mesh.
   *  @param cam the camera: cars well off to its sides or behind it are left out, with 35 m to spare for shadows and quick turns */
  update(a, dt, time, cam) {
    const e = cam?.matrixWorld.elements, flat = e ? Math.hypot(e[8], e[10]) : 0, fx = flat > 0.3 ? -e[8] / flat : 0, fz = flat > 0.3 ? -e[10] / flat : 0;
    const { traffic, car, city } = this.sim, { reach } = this, blink = time * 1.5 % 1 < 0.5 ? 1 : 0; let lit = 0; for (const k of this.kinds.values()) k.used = 0;
    for (const c of traffic.cars) {
      if (c.hidden || c.x - car.x > reach || car.x - c.x > reach || c.z - car.z > reach || car.z - c.z > reach) continue;
      if (fx || fz) { const dx = c.x - e[12], dz = c.z - e[14]; if (dx * fx + dz * fz < Math.abs(dx * fz - dz * fx) * 0.4 - 35) continue; }
      const kind = this.kinds.get(c.style); if (!kind) continue; const i = kind.used++, px = c.px ?? c.x, pz = c.pz ?? c.z, py = c.py ?? c.y, pyaw = c.pyaw ?? c.yaw;
      let pitch = 0, roll = 0;
      if (!c.parked || c.knocked) {
        const s = Math.sin(c.yaw), k = Math.cos(c.yaw); pitch = -Math.atan2(city.height(c.x + s * 1.4, c.z + k * 1.4) - city.height(c.x - s * 1.4, c.z - k * 1.4), 2.8);
        // Noses dip under braking and lift pulling away; everything rocks after a bump.
        const v = c.speed || 0, push = dt ? clamp((v - (c.wasSpeed ?? v)) / dt, -14, 6) : c.push || 0; if (dt) c.wasSpeed = v; c.push = (c.push || 0) + (push - (c.push || 0)) * Math.min(1, dt * 6); pitch -= c.push * 0.004;
        if (c.knocked) roll = Math.sin(c.knocked * 9) * 0.12 * c.knocked;
      }
      P.set(px + (c.x - px) * a, py + (c.y - py) * a, pz + (c.z - pz) * a); M.compose(P, Q.setFromEuler(E.set(pitch, pyaw + wrap(c.yaw - pyaw) * a, roll)), S); kind.o.setMatrixAt(i, M);
      const both = c.knocked ? blink : 0; kind.state.setXYZW(i, (c.roll || 0) / HUB, c.braking || c.knocked ? 1 : 0, both || (c.signal < 0 ? blink : 0), both || (c.signal > 0 ? blink : 0));
      kind.o.setColorAt(i, (c.tone ||= new THREE.Color(c.paint))); if (this.beams && !c.parked) this.beams.setMatrixAt(lit++, M);
    }
    for (const { o, state, used } of this.kinds.values()) { o.count = used; o.visible = used > 0; if (used) o.instanceMatrix.needsUpdate = o.instanceColor.needsUpdate = state.needsUpdate = true; }
    if (this.beams) { this.beams.count = lit; this.beams.instanceMatrix.needsUpdate = true; }
  }
}
