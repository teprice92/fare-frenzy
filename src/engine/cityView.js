// Draws the city from city.js: streets, blocks, buildings, ramps, water and sky. Colours come from content `city.visual` (look.js).
import * as THREE from 'three';
import { bayView } from './bayView.js';
import { landmarks, mesas, outskirts, roofs, wires } from './desert.js';
import { featureView } from './featureView.js';
import { Quads } from './geo.js';
import { colorOf } from './landmarkKinds.js';
import { loopOf } from './plaza.js';
import { plazaView } from './plazaView.js';
import { landmarkView } from './landmarkView.js';
import { LightMap, neonDress, SMEAR, SPILL, tubesOf } from './neon.js';
import { THEMES, visualOf } from './look.js';
import { Street } from './street.js';
import { Rain, tokyoDress, WET } from './tokyo.js';

const C = (h) => new THREE.Color(h);
const mixed = (a, b, t) => C(a).lerp(C(b), t);
/** Surface numbers for the ground shader. */
const ROAD = 1, WALK = 2, KERB = 3, FILL = 4, GRASS = 5, PAINT = 6, SAND = 7, FIELD = 8;
const NOISE = `float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(rnd(i), rnd(i + vec2(1., 0.)), f.x), mix(rnd(i + vec2(0., 1.)), rnd(i + 1.), f.x), f.y); }`;

/** Night ground: lamps and neon lie on it, and asphalt mirrors a smear of whatever is lit beyond. */
const GLOSS = `
          vec3 sp = spill(p); totalEmissiveRadiance += (diffuseColor.rgb + .012) * sp;
          if (k == ${ROAD} || k == ${PAINT}) { vec3 e = normalize(vW - cameraPosition); float f = pow(1. - abs(e.y), 5.); vec2 to = normalize(e.xz); vec3 r = spill(p + to * 7.) * .4 + spill(p + to * 15.) * .3 + spill(p + to * 27.) * .2 + spill(p + to * 42.) * .1; totalEmissiveRadiance += r * f * (.24 + .14 * (noise(p * 1.7) - .5)); }`;
/** Moon, its halo, the glow of the city low down, and stars above that. */
const STARS = `c += uHaze * .75 * exp(-max(d.y, 0.) * 9.); c += uTint * (smoothstep(.99955, .9997, s) * 1.6 + pow(s, 260.) * .16 + pow(s, 14.) * .04);
        if (d.y > .05) { vec3 q = d * 170., i = floor(q); float r = rnd(i.xy + i.z * 17.3), z = length(fract(q) - .5); c += vec3(.8, .88, 1.) * step(.985, r) * smoothstep(.42, .05, z) * (.4 + 60. * (r - .985)) * smoothstep(.05, .3, d.y) * (.8 + .2 * sin(uTime * 2. + r * 9e3)); }`;

/** Rain: no moon and no stars, only low cloud lit from below by the city. */
const CLOUDED = 'c += uHaze * (.85 * exp(-max(d.y, 0.) * 5.) + .12);';
/** Rented floor by floor: some dark, some lit from end to end in one colour, brighter near the street. */
const FLOORS = `
            { float story = rnd(vec2(floor(p.y), floor(seed * 83.))), shop = smoothstep(30., 8., h) * step(.5, street), on = step(mix(.62, .3, shop), story); vec3 tube = story > .9 ? vShop * 2.6 : story > .72 ? vec3(.72, .88, 1.) : vec3(1., .8, .56);
              glow = mix(glow * step(.12, story), glass * tube * (.42 + .5 * tone) * mix(.55, 1.05, shop) * smoothstep(1100., 300., distance(cameraPosition, vW)), on * step(.16, rnd(floor(p) * 2.3 + seed * 19.)) * sharp); }`;

export class CityView {
  constructor(city) {
    this.city = city; this.group = new THREE.Group(); this.desert = !city.sea; this.night = !!THEMES[city.theme].night; this.wet = !!THEMES[city.theme].rain; this.dense = city.theme === 'tokyo'; this.wave = { value: 0 }; this.still = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches; const v = this.visual = visualOf(city.def);
    this.sky = { value: C(v.sky) }; this.haze = { value: C(v.fog) }; this.sunDir = { value: new THREE.Vector3(...(THEMES[city.theme].glow || [95, 150, 70])).normalize() };
    const road = C(v.road), walk = C(v.sidewalk);
    this.col = { road, cross: road.clone().multiplyScalar(1.07), walk, kerb: mixed(v.sidewalk, '#ffffff', 0.35), fill: walk.clone().multiplyScalar(0.8), park: C('#7fae5c'), plaza: mixed(v.sidewalk, '#f0c890', 0.4), lot: road.clone().multiplyScalar(1.25), shore: C('#ecd59c'), line: C('#f1ecdd'), yellow: C('#ffc021'), cut: mixed(v.road, '#a07850', 0.45), cliff: C('#a08a70') };
    if (this.desert) { const sand = mixed(v.sidewalk, '#c07f4c', 0.42), dirt = sand.clone().multiplyScalar(0.86); Object.assign(this.col, { sand, shore: sand, park: sand, fill: dirt, homes: sand.clone().multiplyScalar(0.94), farm: mixed(v.sidewalk, '#7d5233', 0.7) }); }
    if (this.night) { this.sunDir.value.set(0.36, 0.27, 0.9).normalize(); this.light = new LightMap(city.bounds); if (this.wet) this.light.mirror = new LightMap(city.bounds); const sand = mixed(v.sidewalk, '#6b5a6e', 0.5); Object.assign(this.col, { sand, shore: sand, park: sand, fill: walk.clone().multiplyScalar(0.7), homes: sand.clone().multiplyScalar(0.85), plaza: walk, resort: walk.clone().multiplyScalar(0.9), garden: mixed(v.sidewalk, '#3f6b58', 0.5), motel: road.clone().multiplyScalar(2.6), lot: road.clone().multiplyScalar(2.6), road: road.clone().multiplyScalar(2.2), cross: road.clone().multiplyScalar(2.35), line: C('#d9d6e6'), yellow: C('#e0a530') }); }
    if (this.dense) { const lane = road.clone().multiplyScalar(1.7), earth = mixed(v.sidewalk, '#2c5044', 0.6); Object.assign(this.col, { road: road.clone().multiplyScalar(1.45), cross: road.clone().multiplyScalar(1.55), lot: lane, fill: lane, garden: earth, shore: walk, kerb: mixed(v.sidewalk, '#ffffff', 0.25), line: C('#cfd9ea') }); }
    Object.assign(this.col, { hero: this.dense ? walk : this.night ? this.col.resort : this.desert ? mixed(v.sidewalk, '#c07f4c', 0.2) : this.col.plaza, works: this.night ? this.col.lot : this.desert ? this.col.sand : mixed(v.sidewalk, '#a8835c', 0.5) });
    this.col.rows = mixed(v.sidewalk, '#6f9a52', 0.72); this.ground(); this.markings(); this.buildings(); this.rampMeshes(); this.surround();
    this.street = new Street(city, v, this.light); this.group.add(this.street.group);
    if (this.desert && !this.dense) this.open();
    this.heroes = landmarkView(city, { light: this.light, time: this.wave, haze: this.haze, still: this.still }); this.group.add(this.heroes.group, plazaView(city, { light: this.light, time: this.wave, still: this.still }), featureView(city, v, { light: this.light, time: this.wave }).group);
    if (city.theme === 'bay') this.group.add(bayView(city, v, { time: this.wave, haze: this.haze, ground: (o) => this.groundMaterial(o) }));
    if (this.night) {
      const many = (geo, list, material = this.street.flat, shadow = true) => this.street.many(geo, list, material, shadow);
      this.dress = this.dense ? tokyoDress(city, v, this.light, this.wave, this.still, this.haze, many) : neonDress(city, v, this.light, this.wave, this.still); this.group.add(this.dress.group); this.light.bake(); this.light.mirror?.bake(true);
    }
    if (this.dense) this.apron();
    if (this.wet) for (const o of this.group.children) if (o.material?.customProgramCacheKey?.().startsWith('ground')) o.renderOrder = 1;   // wet asphalt is the dearest surface here: after the buildings, so only what shows is shaded
    if (this.wet && !this.still) { this.rain = new Rain(this.light); this.group.add(this.rain.mesh); }
  }
  update(sim, camera) { this.dome.position.copy(camera.position); if (!this.still || !this.night) this.wave.value = sim.time; this.street.update(sim); this.dress?.update(sim.time); this.heroes.update(sim.time); this.rain?.update(sim.time, camera); }

  /** Asphalt grain, paving joints and mown grass, from world position. No textures to download. */
  groundMaterial(options = {}) {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...options });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kind; varying float vK; varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position; vK = kind;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vK; varying vec3 vW; ${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 p = vW.xz; float px = max(fwidth(p.x), fwidth(p.y)), near = 1. - smoothstep(.15, .7, px), wide = noise(p * .09) * .6 + noise(p * .31) * .4; int k = int(vK + .5); float t = 1.;
          if (k == ${ROAD}) t = .88 + wide * .22 + (noise(p * 17.) - .5) * .2 * near;
          else if (k == ${PAINT}) t = .8 + .2 * smoothstep(.25, .5, noise(p * 2.7)) * near + .2 * (1. - near);
          else if (k == ${WALK} || k == ${FILL}) { float cell = k == ${WALK} ? 2.5 : 4.; vec2 q = p / cell, f = abs(fract(q) - .5), w = fwidth(q); float joint = max(smoothstep(.5 - w.x * 1.4 - .008, .5, f.x), smoothstep(.5 - w.y * 1.4 - .008, .5, f.y)); t = (.92 + rnd(floor(q)) * .12 + wide * .06) * (1. - .3 * joint * (1. - smoothstep(.1, .45, max(w.x, w.y)))); }
          else if (k == ${GRASS}) t = .78 + wide * .35 + (noise(p * 9.) - .5) * .22 * near;
          else if (k == ${SAND}) t = .8 + wide * .34 + (noise(p * 5.) - .5) * .12 * near - .22 * smoothstep(.8, .9, noise(p * 3.1)) * near;
          else if (k == ${FIELD}) { float row = abs(fract(p.x / 2.6) - .5) * 2., w = clamp(fwidth(p.x) * .8, 0., 1.), leaf = mix(smoothstep(.45, .7, row + (noise(p * 2.3) - .5) * .5), .42, smoothstep(.25, .8, w)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27, .36, .11), leaf * .85); t = .85 + wide * .3; }
          diffuseColor.rgb *= t;${this.wet ? WET(ROAD, PAINT) : this.night ? GLOSS : ''} }`);
      if (this.night) { Object.assign(s.uniforms, this.light.uniforms()); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${SPILL}`); }
      if (this.wet) { s.uniforms.uTime = this.wave; s.uniforms.uHaze = this.haze; s.fragmentShader = s.fragmentShader.replace(SPILL, `${SPILL} ${SMEAR} uniform float uTime; uniform vec3 uHaze;`); }
    };
    m.customProgramCacheKey = () => `ground ${this.night} ${this.wet}`;
    return m;
  }

  ground() {
    const { city, col: COL } = this, B = city.bounds, q = new Quads();
    // Cut lines along each axis: road edges, sidewalk edges, and slices through the blocks so slopes stay smooth.
    const cuts = (roads, lo, hi) => {
      const out = [[lo, 'shore', -1]];
      roads.forEach((r, i) => {
        const a = r.at - r.width / 2, b = r.at + r.width / 2; out.push([a, 'road', i], [b, i < roads.length - 1 ? 'walk' : 'shore', i]);
        if (i === roads.length - 1) return;
        const end = roads[i + 1].at - roads[i + 1].width / 2, n = 8, s = b + 5, w = end - 5 - s;
        out[out.length - 1][1] = 'kerb'; out.push([b + 0.4, 'walk', i]);
        for (let k = 0; k < n; k++) out.push([s + (w * k) / n, 'fill', i]);
        out.push([end - 5, 'walk', i], [end - 0.4, 'kerb', i]);
      });
      out.push([hi, 'end', 0]); return out;
    };
    const X = cuts(city.X, B.x0, B.x1), Z = cuts(city.Z, B.z0, B.z1), holed = (l, a, b) => { for (const p of city.pits) for (const at of [p[a], p[b]]) { const k = l.findIndex((c, n) => at > c[0] + 0.01 && at < (l[n + 1]?.[0] ?? -Infinity) - 0.01); if (k >= 0) l.splice(k + 1, 0, [at, l[k][1], l[k][2]]); } }, kinds = new Map(city.kinds.map((k) => [`${k.i},${k.j}`, k.kind]));
    holed(X, 'x0', 'x1'); holed(Z, 'z0', 'z1');          // cut along the edges of every pit, then leave the pit out: featureView.js draws its inside
    for (let a = 0; a < X.length - 1; a++) for (let b = 0; b < Z.length - 1; b++) {
      const [x0, kx, i] = X[a], [z0, kz, j] = Z[b], x1 = X[a + 1][0], z1 = Z[b + 1][0], mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; if (city.pits.some((p) => mx > p.x0 && mx < p.x1 && mz > p.z0 && mz < p.z1)) continue;
      const kind = kinds.get(`${i},${j}`);
      const col = kx === 'shore' || kz === 'shore' ? COL.shore : kx === 'road' && kz === 'road' ? COL.cross : kx === 'road' || kz === 'road' ? COL.road : kx === 'kerb' || kz === 'kerb' ? COL.kerb : kx === 'walk' || kz === 'walk' ? COL.walk : COL[kind] || COL.fill;
      const surface = this.dense && col === COL.garden ? GRASS : col === COL.shore ? (this.dense ? FILL : this.desert ? SAND : 0) : col === COL.cross || col === COL.road || col === COL.lot || col === COL.motel ? ROAD : col === COL.kerb ? KERB : col === COL.walk ? WALK : col === COL.farm ? FIELD : this.night && (kind === 'garden' || kind === 'homes') ? GRASS : this.desert && !(this.night && col !== COL.sand) ? SAND : col === COL.park || col === COL.rows ? GRASS : FILL;
      const v = (x, z) => [x, city.height(x, z), z];
      q.add(v(x0, z0), v(x0, z1), v(x1, z1), v(x1, z0), col, surface);
    }
    // Cliffs down to the water all round. In the desert the land simply carries on (open()).
    const edge = (ax, az, bx, bz) => { const n = 60; for (let k = 0; k < n; k++) { const x0 = ax + ((bx - ax) * k) / n, z0 = az + ((bz - az) * k) / n, x1 = ax + ((bx - ax) * (k + 1)) / n, z1 = az + ((bz - az) * (k + 1)) / n; q.add([x0, city.height(x0, z0), z0], [x1, city.height(x1, z1), z1], [x1, -8, z1], [x0, -8, z0], COL.cliff); } };
    if (!this.desert) { edge(B.x0, B.z0, B.x1, B.z0); edge(B.x1, B.z0, B.x1, B.z1); edge(B.x1, B.z1, B.x0, B.z1); edge(B.x0, B.z1, B.x0, B.z0); }
    const m = q.mesh(this.groundMaterial()); m.receiveShadow = true; this.group.add(m);
  }

  markings() {
    const { city, col: COL } = this, q = new Quads(), h = (x, z, up) => [x, city.height(x, z) + up, z];
    const strip = (x0, x1, z0, z1, col, up = 0.035) => q.add(h(x0, z0, up), h(x0, z1, up), h(x1, z1, up), h(x1, z0, up), col, PAINT);
    const lane = city.X[0].width / city.lanes, half = city.X[0].width / 2;
    for (const n of city.nodes) for (const l of n.links) {
      if (l.to.id < n.id) continue;
      const alongX = l.to.x !== n.x, a = (alongX ? n.x : n.z) + half, b = (alongX ? l.to.x : l.to.z) - half, mid = alongX ? n.z : n.x;
      const put = (s0, s1, o, w, col) => (alongX ? strip(s0, s1, mid + o - w, mid + o + w, col) : strip(mid + o - w, mid + o + w, s0, s1, col));
      for (const o of [-0.28, 0.28]) for (let s = a + 6; s < b - 6; s += 13) put(s, Math.min(b - 6, s + 13), o, 0.11, COL.yellow);
      for (let k = 1; k < city.lanes / 2; k++) for (const side of [-1, 1]) for (let s = a + 8; s < b - 9; s += 11) put(s, s + 4.5, side * k * lane, 0.12, COL.line);
      for (const s of [a + 1, b - 4]) for (let o = -half + 1.4; o < half - 1; o += 2.4) put(s, s + 3, o + 0.6, 0.6, COL.line);
      for (const o of [-half + 1, half - 1]) for (let s = a + 7; s < b - 7; s += 14) put(s, Math.min(b - 7, s + 14), o, 0.07, COL.line);
      // Stop lines and lane arrows, on the right-hand side of each direction.
      for (const d of [1, -1]) {
        const side = (alongX ? 1 : -1) * d, line = d > 0 ? b - 5.6 : a + 5.6, tip = d > 0 ? b - 13 : a + 13; put(line - 0.3, line + 0.3, side * half / 2, half / 2 - 0.9, COL.line);
        for (let k = 0; k < city.lanes / 2; k++) {
          const o = side * (k + 0.5) * lane, at = (s, w) => (alongX ? h(tip - d * s, mid + o + w, 0.035) : h(mid + o + w, tip - d * s, 0.035)); put(Math.min(tip - d * 1.6, tip - d * 5), Math.max(tip - d * 1.6, tip - d * 5), o, 0.13, COL.line);
          q.add(at(0, 0), at(1.8, 0.55), at(1.8, 0.55), at(1.8, -0.55), COL.line, PAINT);
          if (k === city.lanes / 2 - 1) q.add(at(4, 0), at(3.4, 0), at(2.2, side * 1.2), at(2.8, side * 1.2), COL.line, PAINT);
        }
      }
    }
    if (this.dense) this.scramble(q, h);
    // Where to stop at a landmark: a ring in its colour and a path to its door.
    for (const o of city.heroes) { const c = C(colorOf(o.kind)).lerp(C('#ffffff'), 0.15).multiplyScalar(this.night ? 0.8 : 1), N = 28, p = (k, r) => h(o.drop.x + Math.cos((k / N) * Math.PI * 2) * r, o.drop.z + Math.sin((k / N) * Math.PI * 2) * r, 0.05); for (let k = 0; k < N; k++) { q.add(p(k, 8), p(k, 9.2), p(k + 1, 9.2), p(k + 1, 8), c, PAINT); if (k % 2) q.add(p(k, 5.4), p(k, 6.2), p(k + 1, 6.2), p(k + 1, 5.4), c, PAINT); } this.light?.add(o.drop.x, o.drop.z, 20, C(colorOf(o.kind)), 0.9); }
    // The slip loop round it, with chevrons that lead in and out.
    for (const o of city.plazas) { const pts = loopOf(city, o), c = this.desert && !this.night ? C('#8d7a6c') : COL.lot, up = (p, y) => h(p.x, p.z, y), mix = (p, u) => ({ x: p[0].x + (p[1].x - p[0].x) * u, z: p[0].z + (p[1].z - p[0].z) * u }), turnIn = o.h.sx * o.h.sz > 0;
      for (let i = 1; i < pts.length; i++) { const a = pts[turnIn ? i : i - 1], b = pts[turnIn ? i - 1 : i]; if (!a || !b) continue; q.add(up(a[0], 0.04), up(a[1], 0.04), up(b[1], 0.04), up(b[0], 0.04), c, PAINT); for (const [u, v] of [[0, 0.05], [0.95, 1]]) q.add(up(mix(a, u), 0.055), up(mix(a, v), 0.055), up(mix(b, v), 0.055), up(mix(b, u), 0.055), COL.line, PAINT);
        if (i % 3 === 1) for (const [u, v] of [[0.25, 0.5], [0.75, 0.5]]) { const p = (w, t) => { const m = mix(a, w), n = mix(b, w); return { x: m.x + (n.x - m.x) * t, z: m.z + (n.z - m.z) * t }; }, k = u < v ? [p(u, 0), p(v, 0.6), p(v, 1), p(u, 0.4)] : [p(v, 0.6), p(u, 0), p(u, 0.4), p(v, 1)]; q.add(...k.map((e) => up(e, 0.06)), C(colorOf(o.h.kind)).lerp(C('#ffffff'), 0.3), PAINT); } } }
    // Shortcut lanes: worn dirt between chevrons, so they read as drivable.
    for (const s of city.shortcuts) {
      const len = Math.hypot(s.to.x - s.from.x, s.to.z - s.from.z), ux = (s.to.x - s.from.x) / len, uz = (s.to.z - s.from.z) / len, w = s.width / 2;
      const at = (t, o, up) => h(s.from.x + ux * t - uz * o, s.from.z + uz * t + ux * o, up);
      for (let t = 24; t < len - 24; t += 5) for (let o = -w; o < w; o += w / 2) q.add(at(t, o, 0.06), at(t, o + w / 2, 0.06), at(t + 5, o + w / 2, 0.06), at(t + 5, o, 0.06), COL.cut, ROAD);
      for (let t = 30; t < len - 30; t += 18) for (const d of [-1, 1]) q.add(at(t, 0, 0.14), at(t + 1.6, 0, 0.14), at(t - 1.4, d * 3, 0.14), at(t - 3, d * 3, 0.14), COL.yellow);
    }
    // Avenues: asphalt straight across the blocks, between kerbs of its own. On the crossing streets only the asphalt goes on.
    for (const a of city.avenues) for (let n = 1, far = 0; n < a.points.length; n++) {
      const s = a.points[n - 1], e = a.points[n], len = Math.hypot(e.x - s.x, e.z - s.z), ux = (e.x - s.x) / len, uz = (e.z - s.z) / len, w = a.width / 2, N = Math.max(1, Math.round(len / 4)), d = len / N, at = (t, o, up) => h(s.x + ux * t - uz * o, s.z + uz * t + ux * o, up), street = (t) => { const x = s.x + ux * t, z = s.z + uz * t; return city.X.some((r) => Math.abs(x - r.at) < half + 3) || city.Z.some((r) => Math.abs(z - r.at) < half + 3); };
      for (let k = 0; k < N; k++) { const t = k * d, u = t + d, bare = street(t) || street(u), put = (o0, o1, c, up, kind) => q.add(at(t, o0, up), at(t, o1, up), at(u, o1, up), at(u, o0, up), c, kind), m = Math.floor((far + t) / 4); for (let o = -w; o < w - 0.01; o += w / 4) put(o, o + w / 4, COL.road, 0.06, ROAD);
        if (bare) continue; for (const i of [-1, 1]) { put(i * w, i * (w + 0.5), COL.kerb, 0.09, KERB); put(i * (w + 0.5), i * (w + 3), COL.walk, 0.07, WALK); put(i * (w - 0.9) - 0.08, i * (w - 0.9) + 0.08, COL.line, 0.075, PAINT); if (m % 3 === 0) put(i * (w / 2) - 0.1, i * (w / 2) + 0.1, COL.line, 0.075, PAINT); } if (!city.tracks.length || a.points.length > 2) for (const o of [-0.28, 0.28]) put(o - 0.1, o + 0.1, COL.yellow, 0.075, PAINT); }
      far += len;
    }
    const m = q.mesh(this.groundMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; this.group.add(m);
  }

  /** Diagonal crossings where the boulevard meets a destination. */
  scramble(q, h) {
    const { city, col: COL } = this, r = city.X[0].width / 2 - 2, u = Math.SQRT1_2;
    for (const d of city.def.destinations || []) if (d.x === city.X[city.strip].at) for (const s of [-1, 1]) for (let t = -r * 1.3; t <= r * 1.3; t += 1.5) {
      if (s < 0 && Math.abs(t) < 3) continue; const at = (a, b) => h(d.x + (a - s * b) * u, d.z + (a * s + b) * u, 0.036); q.add(at(t - 0.36, -1.9), at(t - 0.36, 1.9), at(t + 0.36, 1.9), at(t + 0.36, -1.9), COL.line, PAINT);
    }
  }

  /** One draw call for every building. The facade is worked out per pixel: shop front, windows in one of four styles, roof. */
  buildings() {
    const { city, visual: v } = this, list = city.boxes.filter((o) => o.kind !== 'landmark'), mat = new THREE.MeshLambertMaterial(), uniforms = { uSky: this.sky, uHaze: this.haze, uSun: this.sunDir, ...(this.night ? this.light.uniforms() : {}) }, { night } = this;
    mat.customProgramCacheKey = () => `facade ${night} ${this.dense}`; mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 aBox, aGround, aStreet, aInfo; attribute vec3 aShop; varying vec3 vW, vN, vShop; varying vec4 vBox, vGround; flat varying vec4 vStreet, vInfo;`).replace('#include <begin_vertex>', `#include <begin_vertex>
        vW = (instanceMatrix * vec4(position, 1.)).xyz; vN = normal; vBox = aBox; vGround = aGround; vStreet = aStreet; vInfo = aInfo; vShop = aShop;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vW, vN, vShop; varying vec4 vBox, vGround; flat varying vec4 vStreet, vInfo; uniform vec3 uSky, uHaze, uSun; ${NOISE} ${night ? SPILL : ''}
        float band(float v, float a, float b, float w) { return smoothstep(a - w, a + w, v) * (1. - smoothstep(b - w, b + w, v)); }`).replace('#include <color_fragment>', `#include <color_fragment>
        if (vN.y > .5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .41, .4), .55) * (.85 + noise(vW.xz * .5) * .2);
        else if (vN.y > -.5) {
          vec2 q = (vW.xz - vBox.xy) / (vBox.zw - vBox.xy); float h = vW.y - mix(mix(vGround.x, vGround.y, q.x), mix(vGround.z, vGround.w, q.x), q.y), top = vInfo.y - vW.y, seed = vInfo.x; int kind = int(vInfo.z + .5);
          bool xFace = abs(vN.x) > .5; float len = xFace ? vBox.w - vBox.y : vBox.z - vBox.x, s = xFace ? vW.z - vBox.y : vW.x - vBox.x, street = xFace ? (vN.x < 0. ? vStreet.x : vStreet.y) : (vN.z < 0. ? vStreet.z : vStreet.w);
          vec3 eye = normalize(cameraPosition - vW), up = reflect(-eye, vN), wall = diffuseColor.rgb, mirror = mix(uHaze, uSky, smoothstep(0., .6, up.y)); float sheen = .25 + .6 * pow(1. - abs(dot(eye, vN)), 2.);${night ? ' vec3 glow = vec3(0.);' : ''}
          vec2 px = vec2(fwidth(s), fwidth(vW.y)); float glint = 0.;
          if (kind == 0) {
            int style = ${night ? 'vInfo.w > 3.5 ? 2 - 2 * int(step(.5, fract(seed * 7.13))) : vInfo.w > 2.5 ? int(fract(seed * 7.13) * 3.99) :' : ''} vInfo.w > 1.5 ? (fract(seed * 7.13) < .6 ? 3 : 0) : vInfo.w > .5 ? 2 : int(fract(seed * 7.13) * 3.);
            float cell = style == 0 ? 3.2 : style == 1 ? 6. : style == 2 ? 2.2 : 2.6, n = max(1., floor(len / cell + .5)), rows = 3.7;
            vec2 p = vec2(s / len * n, (top - 1.1) / rows), f = fract(p), w = px / vec2(len / n, rows) + 1e-4; f.y = 1. - f.y;
            vec4 r = style == 0 ? vec4(.24, .76, .22, .78) : style == 1 ? vec4(.04, .96, .32, .8) : style == 2 ? vec4(.05, .95, .1, .94) : vec4(.3, .7, .12, .86);
            float open = step(1.1, top) * step(street > .5 ? 5. : 2.4, h), glass = band(f.x, r.x, r.y, w.x) * band(f.y, r.z, r.w, w.y), frame = band(f.x, r.x - .05, r.y + .05, w.x) * band(f.y, r.z - .04, r.w + .03, w.y) - glass;
            float sharp = 1. - smoothstep(.3, .8, max(w.x, w.y)), cover = (r.y - r.x) * (r.w - r.z), id = rnd(floor(p) + seed * 91.); glass = mix(cover, glass, sharp) * open; frame *= sharp * open;
            if (style != 2) wall *= 1. - .1 * band(f.y, .0, .035, w.y) * sharp;
            if (style == 0) wall *= 1. - .07 * step(.5, fract(vW.y * 2.2)) * (1. - smoothstep(.1, .5, px.y * 2.2));
            vec3 pane = mix(vec3(.035, .06, .09), mirror, sheen * .8); pane = mix(pane, vec3(.75, .7, .6), step(.72, id) * step(f.y, .55 + id * .3) * .55 * sharp * (style == 2 ? .3 : 1.));
            pane *= .72 + .28 * smoothstep(r.z, r.w, 1. - f.y * .6);
            diffuseColor.rgb = mix(wall, wall * .55 + .35, frame * .7); diffuseColor.rgb = mix(diffuseColor.rgb, pane, glass);
            ${night ? `float lit = step(style == 2 ? .5 : .58, rnd(floor(p) * 1.7 + seed * 37.)), tone = rnd(floor(p) * 3.1 + seed * 13.); vec3 lamp = mix(vec3(1., .66, .34), vec3(.62, .76, 1.), step(.86, tone)) * (.35 + .75 * tone) * lit * (.65 + .35 * f.y);
            glow += glass * mix(vec3(.3, .22, .15), lamp, sharp) * smoothstep(1100., 300., distance(cameraPosition, vW));${this.dense ? FLOORS : ''}` : ''}
            glint = glass * pow(max(dot(reflect(-eye, vN), uSun), 0.), 60.);
            if (street > .5 && h < 4.5) {                       // shop front
              float bays = max(1., floor(len / 5.2 + .5)), b = s / len * bays, x = fract(b), wx = px.x / (len / bays) + 1e-4, door = step(.62, rnd(vec2(floor(b), seed * 53.)));
              float show = band(x, .07, .93, wx) * band(h, mix(.55, .08, door * step(.36, x) * step(x, .64)), 3., px.y); vec3 inside = mix(vec3(.05, .06, .08), vec3(.95, .74, .45) * (.35 + .5 * rnd(vec2(floor(b * 3.), seed))), smoothstep(3., .4, h) * .75);
              inside = mix(inside, mirror, sheen * .55); show *= 1. - .8 * max(band(x, .345, .36, wx), band(x, .64, .655, wx)) * door;
              diffuseColor.rgb = mix(vShop * .55, inside, show); diffuseColor.rgb = mix(diffuseColor.rgb, vShop, smoothstep(3.2 - px.y, 3.2 + px.y, h)); diffuseColor.rgb *= 1. - .45 * band(h, 4.32, 4.5, px.y);${night ? ' glow += diffuseColor.rgb * mix(.9 * show, 1.1, step(3.2, h));' : ''}
            }
          } else if (kind == 1) { float gap = band(h, 1.3, 3.6, px.y) * band(fract(s / 6.), .06, .94, px.x / 6.); diffuseColor.rgb = mix(wall, vec3(.09, .1, .12), gap);${night ? ' glow += gap * vec3(.75, .85, .7) * .3; diffuseColor.rgb *= .5;' : ''} }
          else if (kind == 4) {                                 // home: a door, and shuttered windows
            float n = max(2., floor(len / 3.4)), c = s / len * n, x = fract(c), wx = px.x / (len / n) + 1e-4, door = step(.5, 1. - abs(floor(c) - floor(fract(seed * 5.) * n))); float pane = band(x, .33, .67, wx) * band(h, 1., 2.2, px.y) * (1. - door), shut = band(x, .18, .82, wx) * band(h, .95, 2.25, px.y) * (1. - door) - pane;
            diffuseColor.rgb = mix(wall, vShop, max(shut, 0.) * .85); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.05, .07, .09), mirror, sheen * .8), pane); ${night ? 'glow += pane * vec3(1., .68, .36) * step(.3, rnd(vec2(floor(c), seed * 71.))) * .9; ' : ''}diffuseColor.rgb = mix(diffuseColor.rgb, vShop * .8, door * band(x, .34, .66, wx) * band(h, -1., 2.15, px.y));
          } else if (kind == 5) { float near = 1. - smoothstep(.15, .5, px.x); diffuseColor.rgb = wall * (1. - .28 * step(.9, fract(s * 2.2)) * near); float b = abs(s - len * .5); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .88, .78), (1. - smoothstep(2.4, 2.4 + px.x, b)) * (1. - smoothstep(4., 4. + px.y, h)) * max(step(2.05, b), step(3.65, h))); }
          else if (kind == 2) diffuseColor.rgb = mix(wall, mix(vec3(.05, .08, .11), mirror, sheen), band(fract(vW.y / 3.), .2, .85, px.y / 3.) * band(fract(s / 2.5), .05, .95, px.x / 2.5));
          ${night ? `else if (kind == 6) {                               // casino hall: a wall of lit doors, then panels
            float bay = fract(s / 3.5), wx = px.x / 3.5, door = band(bay, .08, .92, wx) * band(h, .1, 5.2, px.y); diffuseColor.rgb = wall * .5; glow += mix(vec3(1., .62, .28), vec3(1., .84, .6), smoothstep(0., 5., h)) * door * (.55 + .4 * rnd(vec2(floor(s / 3.5), seed))) + vShop * .22 * band(fract(s / 7.), .1, .9, px.x / 7.) * smoothstep(6.5, 12., h);
          } else if (kind == 7) {                             // motel: two rows of doors and windows under a gallery
            float row = floor(h / 3.2), y = h - row * 3.2, c = s / 4.6, x = fract(c), wx = px.x / 4.6, id = rnd(vec2(floor(c), row + seed * 9.)); float door = band(x, .12, .34, wx) * band(y, 0., 2.2, px.y), pane = band(x, .48, .88, wx) * band(y, .9, 2.2, px.y); diffuseColor.rgb = mix(wall, vShop, door); diffuseColor.rgb *= 1. - .6 * band(y, 2.75, 3.2, px.y); glow += pane * step(.45, id) * vec3(1., .7, .4) * .8 + wall * .35 * band(y, 1.6, 2.7, .5);
          }
          vec3 near = spill(vW.xz + vN.xz * 2.5); glow += diffuseColor.rgb * near * exp(-max(h, 0.) * .1) * 1.1;
          if (vInfo.w > 3.5 && kind == 0) glow += vShop * (wall + .12) * (exp(-max(h - 12., 0.) * .035) * .55 + exp(-top * .13) * .5);
          totalEmissiveRadiance += glow;` : ''}
          diffuseColor.rgb *= mix(.68, 1., smoothstep(0., 6., h)); totalEmissiveRadiance += vec3(1., .85, .6) * glint * 2.5;
        }`);
    };
    const n = list.length, geo = new THREE.BoxGeometry(1, 1, 1), mesh = new THREE.InstancedMesh(geo, mat, n), M = new THREE.Matrix4(), c = new THREE.Color(), att = (k, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); geo.setAttribute(k, a); return a; };
    geo.deleteAttribute('uv'); const aBox = att('aBox', 4), aGround = att('aGround', 4), aStreet = att('aStreet', 4), aInfo = att('aInfo', 4), aShop = att('aShop', 3), walls = v.buildingPalette.map(C), shops = v.signPalette.map(C), tubes = night ? tubesOf(v) : [];
    list.forEach((o, i) => {
      M.makeScale(o.x1 - o.x0, o.y1 - o.y0, o.z1 - o.z0).setPosition((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, (o.z0 + o.z1) / 2); mesh.setMatrixAt(i, M);
      const kind = { building: 0, deck: 1, bridge: 2, home: 4, barn: 5, hotel: 0, hall: 6, motel: 7 }[o.kind] ?? 3, tall = o.y1 - o.y0 > 34, f = o.fronts || city.faces(o);
      c.copy(o.kind === 'deck' ? C('#b4b8bd') : o.kind === 'monument' ? C('#fff3d6') : o.kind === 'barn' ? C(v.signPalette[0]).lerp(C('#ffffff'), 0.12) : walls[Math.floor(o.tone * walls.length * 0.999)]).multiplyScalar(0.88 + ((o.tone * 37) % 1) * 0.16); mesh.setColorAt(i, c);
      aBox.setXYZW(i, o.x0, o.z0, o.x1, o.z1); aGround.setXYZW(i, city.height(o.x0, o.z0), city.height(o.x1, o.z0), city.height(o.x0, o.z1), city.height(o.x1, o.z1)); aStreet.setXYZW(i, ...f);
      aInfo.setXYZW(i, (o.tone * 61) % 1, o.y1, kind, night ? (o.kind === 'hotel' ? 4 : 3) : this.desert ? 2 : tall && (o.tone * 13) % 1 < 0.6 ? 1 : 0); c.copy(shops[Math.floor(((o.tone * 101) % 1) * shops.length)]); if (o.kind === 'hotel' || o.kind === 'hall') c.copy(tubes[Math.floor(o.tone * 97) % tubes.length]); aShop.setXYZ(i, c.r, c.g, c.b);
    });
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.group.add(mesh);
  }

  rampMeshes() {
    const q = new Quads(), a = C('#ff7a1a'), b = C('#ffe9d2'), side = C('#c9551a'), { city } = this;
    for (const r of city.ramps) {
      if (r.plain) continue;                              // a piece of road: bayView.js draws it
      const L = r.dx ? r.x1 - r.x0 : r.z1 - r.z0, W = r.dx ? r.z1 - r.z0 : r.x1 - r.x0, n = Math.max(3, Math.round(L / 3));
      const at = (t, o, top) => { const x = r.dx ? (r.dx > 0 ? r.x0 + t * L : r.x1 - t * L) : r.x0 + (o + 0.5) * W, z = r.dx ? r.z0 + (o + 0.5) * W : r.dz > 0 ? r.z0 + t * L : r.z1 - t * L; return [x, top ? city.rampHeight(r, x, z) + 0.02 : (r.base ?? city.height(x, z)) - (r.base === undefined ? 1 : 0), z]; };
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n; q.add(at(t0, -0.5, 1), at(t0, 0.5, 1), at(t1, 0.5, 1), at(t1, -0.5, 1), k % 2 ? a : b);
        for (const s of [-0.5, 0.5]) q.add(at(t0, s, 1), at(t1, s, 1), at(t1, s, 0), at(t0, s, 0), side);
      }
      q.add(at(1, -0.5, 1), at(1, 0.5, 1), at(1, 0.5, 0), at(1, -0.5, 0), side);
    }
    if (!q.p.length) return;
    const m = q.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); if (this.night) this.light.light(m.material, 7, false); m.castShadow = m.receiveShadow = true; this.group.add(m);
  }

  surround() {
    const B = this.city.bounds, { sky: uSky, haze: uHaze, sunDir: uSun } = this, uTime = this.wave, uTint = { value: C(this.visual.sun) };
    const vary = 'varying vec3 v; void main() { vec4 w = modelMatrix * vec4(position, 1.); v = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
    const water = this.desert ? null : new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { uSky, uHaze, uSun, uTime, uTint }, vertexShader: vary, fragmentShader: `varying vec3 v; uniform vec3 uSky, uHaze, uSun, uTint; uniform float uTime; ${NOISE}
      void main() {
        vec3 to = cameraPosition - v; float d = length(to), calm = 1. / (1. + d * .006); vec3 eye = to / d; vec2 p = v.xz * .12;
        vec2 slope = vec2(noise(p + uTime * .35) - noise(p.yx * 1.7 - uTime * .28), noise(p * 1.3 - uTime * .3) - noise(p.yx + 9. + uTime * .33)); vec3 n = normalize(vec3(slope.x * calm, 2.2, slope.y * calm)), r = reflect(-eye, n);
        float f = .06 + .94 * pow(1. - max(dot(eye, n), 0.), 4.); vec3 c = mix(uSky * vec3(.16, .52, .55) + vec3(0., .03, .04), mix(uHaze, uSky, smoothstep(0., .5, abs(r.y))), f * .8);
        c += uTint * pow(max(dot(r, uSun), 0.), 220.) * 3.; gl_FragColor = vec4(mix(c, uHaze, smoothstep(500., 2600., d)), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); if (water) { water.position.y = -5; this.group.add(water); this.shoreline(B); }
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(3400, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uSky, uHaze, uSun, uTint, uTime, uCloud: { value: THEMES[this.city.theme].clouds } },
      vertexShader: 'varying vec3 v; void main() { v = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 v; uniform vec3 uSky, uHaze, uSun, uTint; uniform float uTime, uCloud; ${NOISE}
      void main() {
        vec3 d = normalize(v); vec3 c = mix(uHaze, uSky, pow(smoothstep(-.02, .5, d.y), .75)); c = mix(c, uSky * .72, smoothstep(.45, 1., d.y));
        if (d.y > .015) { vec2 p = d.xz / (d.y + .12) * 1.6 + uTime * .004; float n = noise(p) * .5 + noise(p * 2.1 + 3.) * .27 + noise(p * 4.3 + 7.) * .15 + noise(p * 9.) * .08, k = smoothstep(.52, .78, n) * smoothstep(.015, .16, d.y); c = mix(c, ${this.night ? 'uHaze * mix(.7, 1.5, smoothstep(.5, .85, n))' : 'mix(uHaze * .82, vec3(1.02), smoothstep(.5, .85, n + d.y * .15))'}, k * .82 * uCloud); }
        float s = max(dot(d, uSun), 0.); ${this.wet ? CLOUDED : this.night ? STARS : 'c += uTint * (pow(s, 900.) * 6. + pow(s, 12.) * .16);'} gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); this.dome.renderOrder = 5; /* after the city, so only open sky is shaded */ this.dome.frustumCulled = false; this.group.add(this.dome);
  }
  shoreline(B) {
    // Rail along the edge of the world.
    const q = new Quads(), red = C('#e8483c'), white = C('#fff8ea');
    const rail = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 5); for (let k = 0; k < n; k++) { const p = (t) => [ax + ((bx - ax) * t) / n, az + ((bz - az) * t) / n], [x0, z0] = p(k), [x1, z1] = p(k + 1), y0 = this.city.height(x0, z0), y1 = this.city.height(x1, z1); q.add([x0, y0 + 1.2, z0], [x1, y1 + 1.2, z1], [x1, y1 + 0.35, z1], [x0, y0 + 0.35, z0], k % 2 ? red : white); } };
    const gate = this.city.works.find((w) => w.kind === 'bridge'); if (gate) { rail(B.x0, B.z0, gate.x - gate.W, B.z0); rail(gate.x + gate.W, B.z0, B.x1, B.z0); } else rail(B.x0, B.z0, B.x1, B.z0); const deck = this.city.works.find((w) => w.kind === 'pier'); if (deck) { rail(B.x1, B.z0, B.x1, deck.z0); rail(B.x1, deck.z1, B.x1, B.z1); } else rail(B.x1, B.z0, B.x1, B.z1); rail(B.x1, B.z1, B.x0, B.z1); rail(B.x0, B.z1, B.x0, B.z0);
    this.group.add(q.mesh(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
    // Hills across the water, already the colour of the air between.
    const hills = new Quads(), far = C(this.visual.fog).lerp(C(this.visual.sky), 0.4).multiply(C('#a9c9c0')), pale = far.clone().lerp(C(this.visual.fog), 0.6), N = 96;
    const ridge = (r, tall, seed, col) => { const y = (k) => { const a = (k % N) / N * Math.PI * 2; return -5 + tall * Math.max(0, 0.35 + 0.4 * Math.sin(a * 3 + seed) + 0.25 * Math.sin(a * 7 + seed * 2) + 0.12 * Math.sin(a * 17 + seed * 3)); }; for (let k = 0; k < N; k++) { const p = (i, up) => [Math.cos(i / N * Math.PI * 2) * r, up, Math.sin(i / N * Math.PI * 2) * r]; hills.add(p(k, -6), p(k + 1, -6), p(k + 1, y(k + 1)), p(k, y(k)), col); } };
    ridge(2800, 230, 1, pale); ridge(2400, 130, 4, far); this.group.add(hills.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })));
  }

  /** A big city goes on past the edge of the map: paved ground, and a wall to stop at. The towers are in tokyo.js. */
  apron() {
    const B = this.city.bounds, q = new Quads(), W = new Quads(), far = 700, { city, col } = this, wall = C('#4a566c'), cap = C('#7f8ea8');
    const run = (ax, az, bx, bz, ox, oz) => { const n = 40; for (let k = 0; k < n; k++) { const p = (t, e, up) => { const x = ax + ((bx - ax) * t) / n, z = az + ((bz - az) * t) / n; return [x + ox * e, city.height(x, z) + up, z + oz * e]; }; q.add(p(k, 0, 0), p(k, far, 0), p(k + 1, far, 0), p(k + 1, 0, 0), col.fill, FILL); W.add(p(k, 0, -0.5), p(k + 1, 0, -0.5), p(k + 1, 0, 1.15), p(k, 0, 1.15), wall); W.add(p(k, 0, 1.15), p(k + 1, 0, 1.15), p(k + 1, 0.5, 1.15), p(k, 0.5, 1.15), cap); } };
    run(B.x0, B.z0, B.x1, B.z0, 0, -1); run(B.x0, B.z1, B.x1, B.z1, 0, 1); run(B.x0, B.z0, B.x0, B.z1, -1, 0); run(B.x1, B.z0, B.x1, B.z1, 1, 0);
    this.group.add(q.mesh(this.groundMaterial()), W.mesh(this.street.lit));
  }

  /** Desert: land to the horizon, homes' roofs, poles and wires, landmarks. */
  open() {
    const { city, col, visual: v, group } = this, st = this.street, many = (geo, list, shadow) => st.many(geo, list, st.flat, shadow), { land, fence } = outskirts(city, col, many);
    const ground = land.mesh(this.groundMaterial()); ground.receiveShadow = true; group.add(ground, fence.mesh(st.lit), wires(city, many).mesh(st.lit));
    group.add((this.night ? mesas(v.fog, v.sky, '#0d0b22', '#15112e') : mesas(v.fog, v.sky)).mesh(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false })));
    for (const m of [roofs(city, v), this.night ? null : landmarks(city, v)]) if (m) { if (this.night) m.material.color.set('#8a80a8'); group.add(m); }
  }
  /** Give the graphics card its memory back. */
  dispose() { this.light?.dispose(); this.group.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material].flat()) { m?.map?.dispose(); m?.dispose(); } }); }

  /** Name boards on the corner of each destination. */
  signs(destinations) {
    const { city } = this, o = city.X[0].width / 2 + 3, pole = new THREE.MeshLambertMaterial({ color: '#3a3f4a' }), poles = [];
    for (const d of destinations) {
      const hero = city.heroes.find((k) => k.id === d.id), x = d.x + (hero ? -hero.sx * o : d.x > 0 ? -o : o), z = d.z + (hero ? -hero.sz * o : d.z > 0 ? -o : o), y = city.height(x, z);
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128; const g = cv.getContext('2d');
      g.fillStyle = '#16181f'; g.fillRect(0, 0, 512, 128); g.fillStyle = hero ? colorOf(hero.kind) : this.visual.accent; for (let k = 0; k < 32; k++) g.fillRect(k * 16, k % 2 ? 0 : 8, 16, 8);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let size = 64; do g.font = `800 ${size -= 3}px "Barlow Condensed", "Arial Narrow", sans-serif`; while (g.measureText(d.name.toUpperCase()).width > 480); g.fillText(d.name.toUpperCase(), 256, 74);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(13, 3.25, 1); s.position.set(x, y + 9, z); this.group.add(s);
      poles.push([x, y, z]);
    }
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 8, 0.4), pole, poles.length), M = new THREE.Matrix4(); poles.forEach((p, i) => m.setMatrixAt(i, M.makeTranslation(p[0], p[1] + 4, p[2]))); m.frustumCulled = false; this.group.add(m);
  }
}
