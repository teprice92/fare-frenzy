// Draws everything that moves except the player's cab: traffic, people, waiting fares, the drop-off zone.
import * as THREE from 'three';
import { box, merge, tint } from './geo.js';
import { hash, THEMES } from './look.js';
import { loadModel } from './models.js';
import { crowd, person } from './people.js';
import { clamp, wrap } from './util.js';
import { dollars } from './money.js';

const SKIN = ['#f6d0b1', '#e5ab7d', '#c68850', '#94603a', '#633d27'], HAIR = ['#1f1a1a', '#4a2f22', '#8a5a30', '#d9b25f', '#b9b7b2'], LEG = ['#2b3040', '#4a3b32', '#5b6472', '#8a7a5c', '#33506b'];
const BODY = new THREE.Matrix4(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const put = (mesh, i, x, y, z, pitch, yaw, roll) => mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll)), S));
const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false });

/** Traffic: `paint` takes the car's colour, `trim` (glass, tyres, lights) keeps its own. */
function carGeo(van) {
  const K = '#14161c', g = '#1d2a36', trim = [], wheel = (x, z) => [tint(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 12).rotateZ(Math.PI / 2).translate(x, 0.34, z), K), tint(new THREE.CylinderGeometry(0.19, 0.19, 0.26, 8).rotateZ(Math.PI / 2).translate(x, 0.34, z), '#b9bec6')];
  for (const s of [-1, 1]) {
    for (const z of [-1.36, 1.38]) trim.push(...wheel(s * 0.84, z));
    trim.push(box(0.4, 0.17, 0.08, s * 0.66, 0.76, 2.2, '#fff6dc'), box(0.4, 0.17, 0.08, s * 0.66, 0.8, -2.2, '#d5201c'), box(0.2, 0.13, 0.13, s * 1.02, 1.03, van ? 1.3 : 0.75, K));
  }
  trim.push(box(1.9, 0.2, 0.18, 0, 0.45, 2.16, '#8f959e'), box(1.9, 0.2, 0.18, 0, 0.45, -2.16, '#8f959e'), box(0.8, 0.15, 0.06, 0, 0.76, 2.2, K), box(0.5, 0.16, 0.05, 0, 0.62, -2.23, '#e9e6da'), box(1.7, 0.2, 4.1, 0, 0.36, 0, K));
  const paint = [box(1.88, 0.42, 4.34, 0, 0.62, 0, '#ffffff'), box(1.86, 0.16, 4.3, 0, 0.9, 0, '#ffffff', 0.95)];
  if (van) { paint.push(box(1.8, 1.05, 3.3, 0, 1.48, -0.42, '#ffffff', 0.95), box(1.74, 0.5, 0.7, 0, 1.1, 1.45, '#ffffff', 0.85)); trim.push(box(1.6, 0.52, 0.1, 0, 1.62, 1.2, g), ...[-1, 1].map((s) => box(0.05, 0.46, 0.9, s * 0.88, 1.62, 0.66, g)), box(1.4, 0.4, 0.06, 0, 1.62, -2.06, g)); }
  else { trim.push(box(1.66, 0.52, 2.3, 0, 1.22, -0.25, g, 0.8)); paint.push(box(1.35, 0.09, 1.72, 0, 1.5, -0.25, '#ffffff', 0.94), ...[-1, 1].map((s) => box(0.05, 0.5, 0.1, s * 0.76, 1.22, -0.2, '#ffffff'))); }
  return { paint: merge(paint), trim: merge(trim) };
}

/** What a moving car shows at night: head and tail lamps, and the pool of light ahead of it. Added on top of the picture. */
function lampGeo() {
  const p = [], c = [], quad = (pts, cols) => { for (const k of [0, 1, 2, 0, 2, 3]) { p.push(...pts[k]); c.push(...cols[k]); } }, W = [3, 2.7, 2.1], R = [2.6, 0.12, 0.08], O = [0, 0, 0], A = [0.3, 0.27, 0.2];
  for (const s of [-1, 1]) {
    quad([[s * 0.66 - 0.2, 0.67, 2.26], [s * 0.66 + 0.2, 0.67, 2.26], [s * 0.66 + 0.2, 0.86, 2.26], [s * 0.66 - 0.2, 0.86, 2.26]], [W, W, W, W]); quad([[s * 0.66 + 0.2, 0.71, -2.26], [s * 0.66 - 0.2, 0.71, -2.26], [s * 0.66 - 0.2, 0.9, -2.26], [s * 0.66 + 0.2, 0.9, -2.26]], [R, R, R, R]);
    quad([[0, 0.07, 3], [0, 0.07, 6], [s * 1.3, 0.07, 6], [s * 0.9, 0.07, 3]], [A, A, O, O]); quad([[0, 0.07, 6], [0, 0.07, 15], [s * 2.6, 0.07, 15], [s * 1.3, 0.07, 6]], [A, O, O, O]); quad([[0, 0.07, -2.4], [0, 0.07, -4.6], [s * 1.2, 0.07, -4.6], [s * 1, 0.07, -2.4]], [[0.16, 0.01, 0.01], O, O, O]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return g;
}

/** Price plate over a waiting fare, on the class colour. Groups add their headcount. Few different ones, so they are kept. */
const plates = new Map();
function plate(text, party, color) {
  const key = text + party + color; if (plates.has(key)) return plates.get(key);
  const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 512; c.height = 160;
  g.font = '800 128px "Barlow Condensed", "Arial Narrow", Impact, sans-serif'; g.textBaseline = 'middle';
  const extra = party > 1 ? 40 + party * 40 : 0, w = Math.min(500, g.measureText(text).width + 56 + extra), x = (512 - w) / 2;
  g.fillStyle = '#16181f'; g.fillRect(x, 4, w, 152); g.fillStyle = color; g.fillRect(x + 10, 14, w - 20, 132);
  g.fillStyle = '#16181f'; g.fillText(text, x + 28, 86, w - 56 - extra);
  for (let k = 0; k < (party > 1 ? party : 0); k++) { const px = x + w - 38 - k * 40; g.beginPath(); g.arc(px, 52, 15, 0, 7); g.fill(); g.beginPath(); g.roundRect(px - 16, 72, 32, 58, 14); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; plates.set(key, t); return t;
}
const PLATE_REACH = 420, NEAR = 300, REACH = 480;                      // past the first only the beams show; people and rings stop at the second

const BROLLY = ['#dfe9f5', '#7fd4ff', '#c59bff', '#ff9fd0', '#39435c', '#8fa4c8', '#f3f3ee'];
/** Open umbrella over a pedestrian's shoulder. */
const umbrella = () => merge([tint(new THREE.ConeGeometry(0.68, 0.34, 8, 1, true).translate(0.14, 2.2, 0.06), '#ffffff'), tint(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 4).translate(0.14, 1.75, 0.06), '#5a6070')]);

export class Actors {
  /** @param guide the map's arrow colour: arrow, card and drop-off zone share it  @param light the LightMap of a night map */
  constructor(scene, sim, guide = '#25e07a', light = null) {
    this.scene = scene; this.sim = sim; this.guide = guide; this.group = new THREE.Group(); scene.add(this.group); this.markers = new Map(); this.walkers = [];
    const cars = sim.traffic.cars, mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), shiny = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.35, metalness: 0.1, envMapIntensity: 0.6 }); if (light) light.light(shiny, 9);
    const inst = (g, n, m = mat) => { const o = new THREE.InstancedMesh(g, m, Math.max(1, n)); o.castShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    const [sedan, van] = [false, true].map((v) => { const g = carGeo(v); return [inst(g.paint, cars.length, shiny), inst(g.trim, cars.length, shiny)]; }); this.sedans = sedan; this.vans = van; this.beams = light && inst(lampGeo(), cars.length, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); if (this.beams) this.beams.castShadow = false;
    const c = new THREE.Color(); for (const m of [this.sedans[0], this.vans[0]]) m.setColorAt(0, c);
    const n = sim.peds.list.length, g = crowd(), smooth = new THREE.MeshLambertMaterial({ vertexColors: true }); if (light) light.light(smooth, 12);  this.crowd = { top: inst(g.top, n, smooth), skin: inst(g.skin, n, smooth), hair: inst(g.hair, n, smooth), legL: inst(g.leg, n, smooth), legR: inst(g.leg, n, smooth) };
    sim.peds.list.forEach((p, i) => { const r = (l, k) => c.set(l[Math.floor(hash(`ped${i}`, k) * l.length)]); this.crowd.top.setColorAt(i, c.set(p.shirt)); this.crowd.skin.setColorAt(i, r(SKIN, 1)); this.crowd.hair.setColorAt(i, r(HAIR, 2)); r(LEG, 3); this.crowd.legL.setColorAt(i, c); this.crowd.legR.setColorAt(i, c); });
    if (THEMES[sim.city.theme].rain) {                      // umbrellas, for most of them
      this.brollies = inst(umbrella(), n, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, emissive: '#26304a' })); if (light) light.light(this.brollies.material, 14); sim.peds.list.forEach((p, i) => this.brollies.setColorAt(i, c.set(BROLLY[Math.floor(hash(`ped${i}`, 9) * BROLLY.length)])));
    }
    this.gem = null; loadModel('fare-marker').then((m) => { let g = null; m.traverse((o) => { if (o.isMesh) g ||= o; }); m.updateMatrixWorld(true); this.gem = g.geometry.clone().applyMatrix4(g.matrixWorld); this.gem.userData.shared = true; for (const { g: mark } of this.markers.values()) mark.gem.geometry = this.gem; }).catch((e) => console.warn(`[fare-frenzy] fare marker not loaded, using the plain one: ${e.message}`));
    this.zone = this.makeZone(); this.group.add(this.zone);
  }
  dispose() { this.scene.remove(this.group); this.group.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => m?.dispose?.()); }); }

  corner(x, z) { const o = this.sim.city.X[0].width / 2 + 2, X = this.sim.city.X, px = x + (x >= X[X.length - 1].at - 1 ? -o : o), Z = this.sim.city.Z, pz = z + (z >= Z[Z.length - 1].at - 1 ? -o : o); return [px, this.sim.city.height(px, pz), pz]; }
  marker(w) {
    const g = new THREE.Group(), r = w.tier.radius, col = w.tier.color;
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.7, r, 48).rotateX(-Math.PI / 2), glow(col, 0.95)); ring.position.y = 0.12;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r - 0.7, 40).rotateX(-Math.PI / 2), glow(col, 0.2)); disc.position.y = 0.1;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.2, 48, 1, true).translate(0, 1.1, 0), glow(col, 0.28));
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 130, 10, 1, true).translate(0, 65, 0), glow(new THREE.Color(col).multiplyScalar(1.5), 0.3));
    const gem = new THREE.Mesh(this.gem || new THREE.OctahedronGeometry(0.6), new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.45 })); gem.position.y = 7.6; gem.scale.setScalar(2.5);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: plate(dollars(w.quote.baseCents), w.size, col), transparent: true, depthWrite: false, fog: false })); tag.center.set(0.5, 0); tag.renderOrder = 2;

    g.position.set(w.x, w.y, w.z); g.add(ring, disc, wall, beam, gem, tag); g.gem = gem; g.tag = tag; g.near = [ring, disc, wall];
    if (w.size > 1) { const outer = new THREE.Mesh(new THREE.RingGeometry(r + 0.6, r + 1.2, 48).rotateX(-Math.PI / 2), glow(col, 0.95)); outer.position.y = 0.12; g.add(outer); g.near.push(outer); }
    const [x, , z] = this.corner(w.x, w.z), yaw = Math.atan2(w.x - x, w.z - z);
    const who = w.stops.map(({ rider }, k) => {                    // side by side, facing the ring
      const p = person(rider), o = (k - (w.size - 1) / 2) * 1.3, px = x + Math.cos(yaw) * o, pz = z - Math.sin(yaw) * o;
      p.home = [px, this.sim.city.height(px, pz), pz]; p.position.set(...p.home); p.rotation.y = yaw; return p;
    });
    this.group.add(g, ...who); return { g, who };
  }
  makeZone() {
    const g = new THREE.Group(), col = this.guide;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 5, 48, 1, true).translate(0, 2.5, 0), glow(col, 0.38)), disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), glow(col, 0.32)); disc.position.y = 0.1;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 160, 12, 1, true).translate(0, 80, 0), glow(new THREE.Color(col).multiplyScalar(1.5), 0.5)); g.add(wall, disc, beam); g.wall = wall; g.visible = false; return g;
  }

  /** Someone gets out and runs for the corner. */
  dropOff(x, z, rider, n = 0) { const who = person(rider), y = this.sim.city.height(x, z); who.position.set(x, y, z); this.group.add(who); this.walkers.push({ who, x, z, to: this.corner(x, z), t: -n * 0.25 }); }

  update(a, dt, time) {
    const { traffic, peds, shift, car } = this.sim;
    const used = [0, 0]; let lit = 0;                                    // only what is near is drawn, packed at the front of each mesh
    for (const c of traffic.cars) {
      if (c.hidden || Math.abs(c.x - car.x) > REACH || Math.abs(c.z - car.z) > REACH) continue;
      const [mesh, trim] = c.van ? this.vans : this.sedans, i = used[+!!c.van]++;
      const px = c.px ?? c.x, pz = c.pz ?? c.z, yaw = (c.pyaw ?? c.yaw) + wrap(c.yaw - (c.pyaw ?? c.yaw)) * a, y = (c.py ?? c.y) + (c.y - (c.py ?? c.y)) * a;
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), city = this.sim.city, pitch = c.parked ? 0 : -Math.atan2(city.height(c.x + s * 1.4, c.z + k * 1.4) - city.height(c.x - s * 1.4, c.z - k * 1.4), 2.8);
      put(mesh, i, px + (c.x - px) * a, y, pz + (c.z - pz) * a, pitch, yaw, c.knocked ? Math.sin(c.knocked * 9) * 0.12 * c.knocked : 0); trim.setMatrixAt(i, M); if (this.beams && !c.parked) this.beams.setMatrixAt(lit++, M); mesh.setColorAt(i, (c.tone ||= new THREE.Color(c.paint)));
    }
    [this.sedans, this.vans].forEach((pair, v) => { for (const m of pair) m.count = used[v]; pair[0].instanceColor.needsUpdate = true; }); if (this.beams) { this.beams.count = lit; this.beams.instanceMatrix.needsUpdate = true; }
    peds.list.forEach((p, i) => {
      const { top, skin, hair, legL, legR } = this.crowd, all = [top, skin, hair, legL, legR]; if (p.state === 'gone') { for (const m of all) m.setMatrixAt(i, HIDE); this.brollies?.setMatrixAt(i, HIDE); return; }
      const dive = p.state === 'dive' ? Math.min(1, p.t / 0.25) * (p.t > 1.15 ? Math.max(0, 1 - (p.t - 1.15) / 0.35) : 1) : 0, hop = p.state === 'dive' ? Math.max(0, Math.sin(Math.min(1, p.t / 0.55) * Math.PI)) * 0.8 : Math.abs(Math.sin(time * 7 + i)) * 0.05;
      put(top, i, p.x, p.y + hop + dive * 0.25, p.z, dive * 1.45, p.yaw, 0); skin.setMatrixAt(i, M); hair.setMatrixAt(i, M); this.brollies?.setMatrixAt(i, hash(i, 7) < 0.72 ? M : HIDE);
      const step = Math.sin(time * 7 + i) * 0.55 * (1 - dive); BODY.copy(M);
      for (const [m, s] of [[legL, 1], [legR, -1]]) m.setMatrixAt(i, M.makeRotationX(step * s).setPosition(s * 0.12, 0.86, 0).premultiply(BODY));
    });
    for (const m of [...this.sedans, ...this.vans, ...Object.values(this.crowd), ...(this.brollies ? [this.brollies] : [])]) m.instanceMatrix.needsUpdate = true;

    const live = new Set(shift.waiting);
    for (const w of live) if (!this.markers.has(w)) this.markers.set(w, this.marker(w));
    for (const [w, m] of this.markers) {
      if (!live.has(w)) { this.group.remove(m.g); m.g.traverse((o) => { if (!o.geometry?.userData.shared) o.geometry?.dispose(); o.material?.dispose(); }); if (shift.boarding?.fare === w) { const k = 1 - Math.min(1, shift.boarding.t / shift.boarding.length); for (const p of m.who) { const [x, , z] = p.home; p.visible = true; p.position.set(car.x + (x - car.x) * k, w.y, car.z + (z - car.z) * k); p.rotation.y = Math.atan2(car.x - x, car.z - z); p.arm.rotation.z = -2.7; } } else { this.group.remove(...m.who); this.markers.delete(w); } continue; }
      m.g.visible = !shift.fare; m.g.gem.rotation.y = time * 2; m.g.gem.position.y = 7.6 + Math.sin(time * 3) * 0.5;
      // The plate grows with distance, so the price reads the same from the next crossing as from here.
      const d = Math.hypot(w.x - car.x, w.z - car.z), h = clamp(d * 0.055, 2.6, 13), close = d < NEAR; for (const o of m.g.near) o.visible = close; m.g.gem.visible = d < PLATE_REACH;
      m.who.forEach((p, k) => { p.visible = !shift.fare && close; p.arm.rotation.z = -0.25 + Math.sin(time * 9 + k) * 0.45; p.position.y = p.home[1] + Math.abs(Math.sin(time * 6 + k)) * 0.2; }); m.g.tag.visible = d < PLATE_REACH; m.g.tag.scale.set(h * 3.2, h, 1); m.g.tag.position.y = 10.5;
    }
    const g = shift.fare?.goal; this.zone.visible = !!g;
    if (g) { this.zone.position.set(g.x, this.sim.city.height(g.x, g.z), g.z); this.zone.scale.set(g.radius, 1, g.radius); this.zone.wall.material.opacity = 0.32 + Math.sin(time * 5) * 0.1; }
    this.walkers = this.walkers.filter((w) => { w.t += dt; const k = Math.min(1, Math.max(0, w.t) / 2.2); w.who.position.set(w.x + (w.to[0] - w.x) * k, this.sim.city.height(w.x, w.z) + Math.abs(Math.sin(w.t * 11)) * 0.3, w.z + (w.to[2] - w.z) * k); w.who.rotation.y = Math.atan2(w.to[0] - w.x, w.to[2] - w.z); if (k < 1) return true; this.group.remove(w.who); return false; });
  }
}
