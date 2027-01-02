// Draws everything that moves except the player's cab: traffic, people, waiting fares, the drop-off zone.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CableView } from './cableView.js';
import { Cars } from './carView.js';
import { merge, tint } from './geo.js';
import { colorOf, isKind } from './landmarkKinds.js';
import { hash, THEMES } from './look.js';
import { loadModel } from './models.js';
import { dollars } from './money.js';
import { crowd } from './people.js';
import { PlazaCrowd } from './plazaView.js';
import { Riders } from './riders.js';
import { clamp } from './util.js';

const SKIN = ['#f6d0b1', '#e5ab7d', '#c68850', '#94603a', '#633d27'], HAIR = ['#1f1a1a', '#4a2f22', '#8a5a30', '#d9b25f', '#b9b7b2'], LEG = ['#2b3040', '#4a3b32', '#5b6472', '#8a7a5c', '#33506b'];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
/** Everyone on the sidewalk has a height and a build of their own. */
const tall = Array.from({ length: 64 }, (_, i) => 0.95 + hash(`tall${i}`) * 0.17), stout = Array.from({ length: 64 }, (_, i) => 0.94 + hash(`stout${i}`) * 0.2);
const put = (mesh, i, x, y, z, pitch, yaw, roll) => { const t = tall[i % 64], w = t * stout[i % 64]; mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll)), S.set(w, t, w))); };
const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false });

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
const HOOPS = 4, WHITE = new THREE.Color('#ffffff');
const PLATE_REACH = 420, NEAR = 300, REACH = 480;                      // past the first only the beams show; people and rings stop at the second

const BROLLY = ['#dfe9f5', '#7fd4ff', '#c59bff', '#ff9fd0', '#39435c', '#8fa4c8', '#f3f3ee'];
/** Open umbrella over a pedestrian's shoulder. */
const umbrella = () => merge([tint(new THREE.ConeGeometry(0.68, 0.34, 8, 1, true).translate(0.14, 2.2, 0.06), '#ffffff'), tint(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 4).translate(0.14, 1.75, 0.06), '#5a6070')]);

/** Ring, disc and low wall of a waiting fare as one shape; a second ring for groups. Few different ones, so they are kept. */
const rings = new Map(), keep = (g) => { g.userData.shared = true; return g; }, BEAM = keep(new THREE.CylinderGeometry(1.1, 1.1, 130, 10, 1, true).translate(0, 65, 0)), PLAIN = keep(new THREE.OctahedronGeometry(0.6));
function ringGeo(r, group) {
  const key = `${r}${group}`; if (rings.has(key)) return rings.get(key);
  const flat = (a, b, y) => new THREE.RingGeometry(a, b, 48).rotateX(-Math.PI / 2).translate(0, y, 0), list = [[new THREE.CircleGeometry(r - 0.7, 40).rotateX(-Math.PI / 2).translate(0, 0.1, 0), 0.2], [flat(r - 0.7, r, 0.12), 0.95], [new THREE.CylinderGeometry(r, r, 2.2, 48, 1, true).translate(0, 1.1, 0), 0.28]]; if (group) list.push([flat(r + 0.6, r + 1.2, 0.12), 0.95]);
  const g = keep(mergeGeometries(list.map(([o, a]) => { const f = o.toNonIndexed(), n = f.attributes.position.count, c = new Float32Array(n * 4); for (let i = 0; i < n; i++) c.set([1, 1, 1, a], i * 4); f.setAttribute('color', new THREE.BufferAttribute(c, 4)); f.deleteAttribute('uv'); return f; }))); rings.set(key, g); return g;
}

export class Actors {
  /** @param guide the map's arrow colour: arrow, card and drop-off zone share it  @param light the LightMap of a night map  @param cabin the inside of the cab, where riders go */
  constructor(scene, sim, guide = '#25e07a', light = null, cabin = null) {
    this.scene = scene; this.sim = sim; this.guide = guide; this.group = new THREE.Group(); scene.add(this.group); this.markers = new Map(); this.live = new Set();
    this.cars = new Cars(this.group, sim, light, REACH); this.cables = sim.cables ? new CableView(this.group, sim.cables) : null; this.riders = new Riders(this.group, sim, cabin, (x, z) => this.corner(x, z));
    const c = new THREE.Color(), n = sim.peds.list.length, inst = (g, m) => { const o = new THREE.InstancedMesh(g, m, Math.max(1, n)); o.castShadow = true; o.frustumCulled = false; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o; };
    this.crowd = crowd(n, light); this.group.add(this.crowd.mesh); sim.peds.list.forEach((p, i) => { this.crowd.mesh.setColorAt(i, c.set(p.shirt)); [SKIN, HAIR, LEG].forEach((l, k) => c.set(l[Math.floor(hash(`ped${i}`, k + 1) * l.length)]).toArray(this.crowd.tones[k].array, i * 3)); const r = (k) => hash(`ped${i}`, k); this.crowd.kind.setXYZ(i, r(4) < 0.28 ? 1 : r(4) < 0.6 ? 2 : 0, r(5) < 0.55 ? 1 : 0, r(6) < 0.25 ? 1 : 0); });
    if (THEMES[sim.city.theme].rain) {                      // umbrellas, for most of them
      this.brollies = inst(umbrella(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide, emissive: '#26304a' })); if (light) light.light(this.brollies.material, 14); sim.peds.list.forEach((p, i) => this.brollies.setColorAt(i, c.set(BROLLY[Math.floor(hash(`ped${i}`, 9) * BROLLY.length)])));
    }
    this.gem = null; loadModel('fare-marker').then((m) => { let g = null; m.traverse((o) => { if (o.isMesh) g ||= o; }); m.updateMatrixWorld(true); this.gem = g.geometry.clone().applyMatrix4(g.matrixWorld); this.gem.userData.shared = true; for (const { g: mark } of this.markers.values()) mark.gem.geometry = this.gem; }).catch((e) => console.warn(`[fare-frenzy] fare marker not loaded, using the plain one: ${e.message}`));
    this.plaza = new PlazaCrowd(sim, light); this.group.add(this.plaza.mesh); this.zone = this.makeZone(); this.group.add(this.zone);
  }
  dispose() { this.riders.dispose(); this.plaza.dispose(); for (const { who } of this.markers.values()) for (const p of who) p.dispose(); this.crowd.mesh.customDepthMaterial.dispose(); this.scene.remove(this.group); this.group.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => m?.dispose?.()); }); }

  /** Where people stand for a stop at (x, z): the sidewalk corner, or at a landmark the canopy before it. */
  corner(x, z) { const p = this.sim.city.plazas.find((q) => q.door && Math.hypot(q.h.drop.x - x, q.h.drop.z - z) < 17); if (p) return [p.door.x, this.sim.city.height(p.door.x, p.door.z), p.door.z]; const hero = this.sim.city.heroes.find((q) => q.node.x === x && q.node.z === z); if (hero) { const e = this.sim.city.X[0].width / 2 + 2, hx = x + hero.sx * e, hz = z + hero.sz * e; return [hx, this.sim.city.height(hx, hz), hz]; } const o = this.sim.city.X[0].width / 2 + 2, X = this.sim.city.X, px = x + (x >= X[X.length - 1].at - 1 ? -o : o), Z = this.sim.city.Z, pz = z + (z >= Z[Z.length - 1].at - 1 ? -o : o); return [px, this.sim.city.height(px, pz), pz]; }
  marker(w) {
    const g = new THREE.Group(), r = w.tier.radius, col = w.tier.color;
    // One draw call for everything on the ground and the beam above it: strength is kept per corner.
    const base = new THREE.Mesh(ringGeo(r, w.size > 1), new THREE.MeshBasicMaterial({ color: col, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    const beam = new THREE.Mesh(BEAM, glow(new THREE.Color(col).multiplyScalar(1.5), 0.3));
    const gem = new THREE.Mesh(this.gem || PLAIN, new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.45 })); gem.position.y = 7.6; gem.scale.setScalar(2.5);
    const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: plate(dollars(w.quote.baseCents), w.size, col), transparent: true, depthWrite: false, fog: false })); tag.center.set(0.5, 0); tag.renderOrder = 2;
    g.position.set(w.x, w.y, w.z); g.add(base, beam, gem, tag); g.gem = gem; g.tag = tag; g.base = base;
    this.group.add(g); return { g, who: this.riders.wait(w) };
  }
  makeZone() {
    const g = new THREE.Group(), col = this.guide;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 5, 48, 1, true).translate(0, 2.5, 0), glow(col, 0.38)), disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), glow(col, 0.32)); disc.position.y = 0.1;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 160, 12, 1, true).translate(0, 80, 0), glow(new THREE.Color(col).multiplyScalar(1.5), 0.5)); g.add(wall, disc, beam); g.wall = wall; g.visible = false;
    // At a landmark there is more to see from far off, in its own colour: hoops climbing the beam, and an arrow over the spot that grows with distance.
    const mat = glow('#ffffff', 0.85), hoop = new THREE.TorusGeometry(1, 0.045, 5, 40).rotateX(Math.PI / 2); g.hoops = new THREE.InstancedMesh(hoop, mat, HOOPS); g.hoops.frustumCulled = false; g.pin = new THREE.Mesh(mergeGeometries([new THREE.ConeGeometry(1.5, 2, 4).rotateX(Math.PI).translate(0, 1, 0), new THREE.CylinderGeometry(0.62, 0.62, 1.7, 4).translate(0, 2.7, 0)]), new THREE.MeshBasicMaterial({ fog: false })); g.add(g.hoops, g.pin); return g;
  }

  /** Paper in the air and a crowd that means it. @returns whether there was a landmark to do it at */
  welcome(x, z, time) { return this.plaza.cheer(x, z, time); }
  /** Someone gets out. @param n how many got out before them at this stop */
  dropOff(rider, happy, n) { this.riders.dropOff(rider, happy, n); }

  update(a, dt, time, cam) {
    const { peds, shift, car } = this.sim, { crowd: folk, live, brollies } = this; this.cars.update(a, dt, time, cam); this.cables?.update(a, time);
    for (let i = 0; i < peds.list.length; i++) {
      const p = peds.list[i]; if (p.state === 'gone') { folk.mesh.setMatrixAt(i, HIDE); brollies?.setMatrixAt(i, HIDE); continue; }
      const dive = p.state === 'dive' ? Math.min(1, p.t / 0.25) * (p.t > 1.15 ? Math.max(0, 1 - (p.t - 1.15) / 0.35) : 1) : 0, hop = p.state === 'dive' ? Math.max(0, Math.sin(Math.min(1, p.t / 0.55) * Math.PI)) * 0.8 : Math.abs(Math.cos(time * 7 + i)) * 0.04;
      put(folk.mesh, i, p.x, p.y + hop + dive * 0.25, p.z, dive * 1.45, p.yaw, 0); folk.walk.setXY(i, time * 7 + i, dive); brollies?.setMatrixAt(i, (p.dry ??= hash(i, 7) < 0.72) ? M : HIDE);
    }
    folk.mesh.instanceMatrix.needsUpdate = folk.walk.needsUpdate = true; if (brollies) brollies.instanceMatrix.needsUpdate = true;

    live.clear(); for (const w of shift.waiting) { live.add(w); if (!this.markers.has(w)) this.markers.set(w, this.marker(w)); }
    for (const [w, m] of this.markers) {
      if (!live.has(w)) {
        if (m.g.parent) { this.group.remove(m.g); m.g.traverse((o) => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); o.material?.dispose(); }); }
        if (shift.boarding?.fare === w) { this.riders.climb(m.who, shift.boarding.t, shift.boarding.length, time); continue; }
        if (shift.fare === w && w.leg === 0) this.riders.aboard(m.who); else for (const p of m.who) p.dispose(); this.markers.delete(w); continue;
      }
      // The plate grows with distance, so the price reads the same from the next crossing as from here.
      const d = Math.hypot(w.x - car.x, w.z - car.z), h = clamp(d * 0.055, 2.6, 13), { g } = m; this.riders.hail(w, m.who, dt, time, d);
      g.visible = !shift.fare; if (!g.visible) continue; g.base.visible = d < NEAR; g.gem.visible = g.tag.visible = d < PLATE_REACH; if (!g.tag.visible) continue;
      g.gem.rotation.y = time * 2; g.gem.position.y = 7.6 + Math.sin(time * 3) * 0.5; g.tag.scale.set(h * 3.2, h, 1); g.tag.position.y = 10.5;
    }
    const g = shift.fare?.goal; this.zone.visible = !!g;
    if (g) { this.zone.position.set(g.x, this.sim.city.height(g.x, g.z), g.z); this.zone.scale.set(g.radius, 1, g.radius); this.zone.wall.material.opacity = 0.32 + Math.sin(time * 5) * 0.1;
      const mark = isKind(g.landmark), { hoops, pin } = this.zone; hoops.visible = pin.visible = mark; if (mark) {
        const d = Math.hypot(g.x - car.x, g.z - car.z), k = clamp(d / 42, 1.1, 7); if (this.toward !== g.landmark) { this.toward = g.landmark; hoops.material.color.set(colorOf(g.landmark)).lerp(WHITE, 0.25); pin.material.color.copy(hoops.material.color); }
        for (let i = 0; i < HOOPS; i++) { const u = (time * 0.45 + i / HOOPS) % 1, r = 0.96 - u * 0.5; hoops.setMatrixAt(i, M.makeScale(r, 14 * (1 - u), r).setPosition(0, 1 + u * u * 46, 0)); } hoops.instanceMatrix.needsUpdate = true;
        pin.scale.set(k / g.radius, k, k / g.radius); pin.position.y = 9 + k * 2.4 + Math.abs(Math.sin(time * 3.4)) * k * 0.7; pin.rotation.y = time * 1.6;
      } }
    this.plaza.update(dt, time); this.riders.update(dt, time);
  }
}
