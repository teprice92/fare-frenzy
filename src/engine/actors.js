// Draws everything that moves except the player's cab: traffic, people, waiting fares, the drop-off zone.
import * as THREE from 'three';
import { box, merge } from './geo.js';
import { wrap } from './util.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const put = (mesh, i, x, y, z, pitch, yaw, roll) => mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll)), S));
const glow = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false });

function carGeo(van) {
  const K = '#14161c', g = '#1d2a36', w = [];
  for (const s of [-1, 1]) for (const z of [-1.35, 1.35]) w.push(box(0.26, 0.66, 0.66, s * 0.84, 0.33, z, K));
  return merge([...w, box(1.86, 0.55, 4.4, 0, 0.66, 0, '#ffffff'), box(0.34, 0.16, 0.06, 0.65, 0.76, 2.21, '#ffffff'), box(0.34, 0.16, 0.06, -0.65, 0.76, 2.21, '#ffffff'),
    ...(van ? [box(1.8, 1.1, 3.4, 0, 1.45, -0.45, '#ffffff', 0.96), box(1.7, 0.5, 0.06, 0, 1.55, 1.24, g)] : [box(1.66, 0.55, 2.2, 0, 1.2, -0.2, g, 0.8), box(1.34, 0.08, 1.6, 0, 1.5, -0.2, '#ffffff')])]);
}

export class Actors {
  constructor(scene, sim) {
    this.scene = scene; this.sim = sim; this.group = new THREE.Group(); scene.add(this.group); this.markers = new Map(); this.walkers = [];
    const cars = sim.traffic.cars, mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), inst = (g, n, m = mat) => { const o = new THREE.InstancedMesh(g, m, Math.max(1, n)); o.castShadow = true; o.frustumCulled = false; this.group.add(o); return o; };
    this.sedans = inst(carGeo(false), cars.length); this.vans = inst(carGeo(true), cars.length);
    const c = new THREE.Color(); cars.forEach((o, i) => { c.set(o.paint); this.sedans.setColorAt(i, c); this.vans.setColorAt(i, c); });
    const n = sim.peds.list.length, plain = new THREE.MeshLambertMaterial();
    this.bodies = inst(new THREE.CapsuleGeometry(0.27, 0.75, 3, 8).translate(0, 0.72, 0), n, plain); this.heads = inst(new THREE.SphereGeometry(0.2, 8, 6).translate(0, 1.58, 0), n, new THREE.MeshLambertMaterial({ color: '#d9a27a' }));
    sim.peds.list.forEach((p, i) => this.bodies.setColorAt(i, c.set(p.shirt)));
    this.zone = this.makeZone(); this.group.add(this.zone);
  }
  dispose() { this.scene.remove(this.group); this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); }

  person(color) {
    const g = new THREE.Group(), b = new THREE.Mesh(this.bodies.geometry, new THREE.MeshLambertMaterial({ color })), h = new THREE.Mesh(this.heads.geometry, this.heads.material);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.75, 0.13).translate(0, 0.35, 0), b.material); arm.position.set(0.32, 1.15, 0); b.castShadow = h.castShadow = true; g.add(b, h, arm); g.arm = arm; g.scale.setScalar(1.25); return g;
  }
  corner(x, z) { const o = this.sim.city.X[0].width / 2 + 2, X = this.sim.city.X, px = x + (x >= X[X.length - 1].at - 1 ? -o : o), Z = this.sim.city.Z, pz = z + (z >= Z[Z.length - 1].at - 1 ? -o : o); return [px, this.sim.city.height(px, pz), pz]; }
  marker(w) {
    const g = new THREE.Group(), r = w.tier.radius, col = w.tier.color;
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.7, r, 48).rotateX(-Math.PI / 2), glow(col, 0.95)); ring.position.y = 0.12;
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r - 0.7, 40).rotateX(-Math.PI / 2), glow(col, 0.2)); disc.position.y = 0.1;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 2.2, 48, 1, true).translate(0, 1.1, 0), glow(col, 0.28));
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 130, 10, 1, true).translate(0, 65, 0), glow(col, 0.3));
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(1.5), new THREE.MeshLambertMaterial({ color: col, emissive: col, emissiveIntensity: 0.5 })); gem.position.y = 8;
    g.position.set(w.x, w.y, w.z); g.add(ring, disc, wall, beam, gem); g.gem = gem; g.wall = wall;
    const who = this.person(col), [x, y, z] = this.corner(w.x, w.z); who.position.set(x, y, z); who.rotation.y = Math.atan2(w.x - x, w.z - z); this.group.add(g, who); return { g, who };
  }
  makeZone() {
    const g = new THREE.Group(), col = '#25e07a';
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 5, 48, 1, true).translate(0, 2.5, 0), glow(col, 0.38)), disc = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), glow(col, 0.32)); disc.position.y = 0.1;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 160, 12, 1, true).translate(0, 80, 0), glow(col, 0.5)); g.add(wall, disc, beam); g.wall = wall; g.visible = false; return g;
  }

  /** Someone gets out and runs for the corner. */
  dropOff(x, z, color) { const who = this.person(color), y = this.sim.city.height(x, z); who.position.set(x, y, z); this.group.add(who); this.walkers.push({ who, x, z, to: this.corner(x, z), t: 0 }); }

  update(a, dt, time) {
    const { traffic, peds, shift, car } = this.sim;
    traffic.cars.forEach((c, i) => {
      const mesh = c.van ? this.vans : this.sedans, other = c.van ? this.sedans : this.vans; other.setMatrixAt(i, HIDE);
      if (c.hidden || Math.abs(c.x - car.x) > 650 || Math.abs(c.z - car.z) > 650) { mesh.setMatrixAt(i, HIDE); return; }
      const px = c.px ?? c.x, pz = c.pz ?? c.z, yaw = (c.pyaw ?? c.yaw) + wrap(c.yaw - (c.pyaw ?? c.yaw)) * a, y = (c.py ?? c.y) + (c.y - (c.py ?? c.y)) * a;
      const s = Math.sin(c.yaw), k = Math.cos(c.yaw), city = this.sim.city, pitch = c.parked ? 0 : -Math.atan2(city.height(c.x + s * 1.4, c.z + k * 1.4) - city.height(c.x - s * 1.4, c.z - k * 1.4), 2.8);
      put(mesh, i, px + (c.x - px) * a, y, pz + (c.z - pz) * a, pitch, yaw, c.knocked ? Math.sin(c.knocked * 9) * 0.12 * c.knocked : 0);
    });
    peds.list.forEach((p, i) => {
      if (p.state === 'gone') { this.bodies.setMatrixAt(i, HIDE); this.heads.setMatrixAt(i, HIDE); return; }
      const dive = p.state === 'dive' ? Math.min(1, p.t / 0.25) * (p.t > 1.15 ? Math.max(0, 1 - (p.t - 1.15) / 0.35) : 1) : 0, hop = p.state === 'dive' ? Math.max(0, Math.sin(Math.min(1, p.t / 0.55) * Math.PI)) * 0.8 : Math.abs(Math.sin(time * 7 + i)) * 0.06;
      for (const m of [this.bodies, this.heads]) put(m, i, p.x, p.y + hop + dive * 0.25, p.z, dive * 1.45, p.yaw, 0);
    });
    for (const m of [this.sedans, this.vans, this.bodies, this.heads]) m.instanceMatrix.needsUpdate = true;

    const live = new Set(shift.waiting);
    for (const w of live) if (!this.markers.has(w)) this.markers.set(w, this.marker(w));
    for (const [w, m] of this.markers) {
      if (!live.has(w)) { this.group.remove(m.g); m.g.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); if (shift.boarding?.fare === w) { m.boarding = true; const t = Math.min(1, shift.boarding.t / shift.boarding.length), [x, , z] = this.corner(w.x, w.z), k = 1 - t; m.who.position.set(car.x + (x - car.x) * k, w.y, car.z + (z - car.z) * k); m.who.rotation.y = Math.atan2(car.x - x, car.z - z); m.who.arm.rotation.z = 0; } else { this.group.remove(m.who); this.markers.delete(w); } continue; }
      m.g.visible = m.who.visible = !shift.fare; m.g.gem.rotation.y = time * 2; m.g.gem.position.y = 8 + Math.sin(time * 3) * 0.6; m.who.arm.rotation.z = Math.sin(time * 9) * 0.5; m.who.position.y = this.corner(w.x, w.z)[1] + Math.abs(Math.sin(time * 6)) * 0.25;
    }
    const g = shift.fare?.goal; this.zone.visible = !!g;
    if (g) { this.zone.position.set(g.x, this.sim.city.height(g.x, g.z), g.z); this.zone.scale.set(g.radius, 1, g.radius); this.zone.wall.material.opacity = 0.32 + Math.sin(time * 5) * 0.1; }
    this.walkers = this.walkers.filter((w) => { w.t += dt; const k = Math.min(1, w.t / 2.2); w.who.position.set(w.x + (w.to[0] - w.x) * k, this.sim.city.height(w.x, w.z) + Math.abs(Math.sin(w.t * 11)) * 0.3, w.z + (w.to[2] - w.z) * k); w.who.rotation.y = Math.atan2(w.to[0] - w.x, w.to[2] - w.z); if (k < 1) return true; this.group.remove(w.who); return false; });
  }
}
