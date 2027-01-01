// What stands and who waits before the landmarks (plaza.js says where). Each thing is one instanced mesh for the whole map; the people are one more,
// lent to whichever plazas are nearest. Nothing here can be bumped into, and nobody can be run over: they skip aside.
import * as THREE from 'three';
import { extend } from './carView.js';
import { box, merge, tint } from './geo.js';
import { colorOf } from './landmarkKinds.js';
import { hash } from './look.js';
import { crowd } from './people.js';
import { roomAt } from './plaza.js';
import { SHIRTS } from './peds.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), S = new THREE.Vector3(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
const at = (x, y, z, yaw = 0, s = 1, pitch = 0, roll = 0) => M.compose(P.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll)), S.set(s, s, s));
/** Marks a shape: `dye` 1 takes the landmark's colour, `wind` how far it blows, growing along x. */
const part = (g, dye = 0, wind = 0) => { const f = g.index ? g.toNonIndexed() : g, p = f.attributes.position, a = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { a[i * 2] = dye; a[i * 2 + 1] = wind * Math.max(0, p.getX(i)); } f.deleteAttribute('uv'); f.setAttribute('aDye', new THREE.BufferAttribute(a, 2)); return f; };
const rod = (r, h, x, y, z, c, n = 6) => tint(new THREE.CylinderGeometry(r, r, h, n).translate(x, y + h / 2, z), c), ball = (r, x, y, z, c) => tint(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), c);
const W = '#ffffff', DARK = '#23262f', GOLD = '#e8b64a', RED = '#a3202c';

const flag = () => merge([part(rod(0.09, 9, 0, 0, 0, '#dfe3ea')), part(ball(0.24, 0, 9.1, 0, GOLD)), part(tint(new THREE.PlaneGeometry(2.7, 4.6, 5, 4).translate(1.42, 6.4, 0), W), 1, 0.16), part(tint(new THREE.PlaneGeometry(2.7, 0.7, 5, 1).translate(1.42, 6.4, 0.03), '#fff6e2'), 0, 0.16), part(tint(new THREE.PlaneGeometry(2.7, 0.7, 5, 1).translate(1.42, 6.4, -0.03), '#fff6e2'), 0, 0.16)]);
/** Legs reach well below the ground: some of these stand on a hill. */
const canopy = () => { const list = []; for (const x of [-2.9, 2.9]) for (const z of [-2.2, 2.2]) list.push(part(rod(0.1, 7, x, -3.6, z, GOLD, 7))); for (let i = 0; i < 8; i++) { const x = -3.06 + i * 0.875, dye = i % 2 ? 0 : 1, c = i % 2 ? '#fff6e2' : W; for (const s of [-1, 1]) list.push(part(tint(new THREE.BoxGeometry(0.875, 0.08, 2.8).rotateX(s * 0.42).translate(x, 3.86, s * 1.26), c), dye), part(box(0.875, 0.5, 0.06, x, 3.06, s * 2.54, c), dye)); } list.push(part(rod(0.12, 1, 0, 4.3, 0, GOLD)), part(ball(0.2, 0, 5.4, 0, GOLD)), part(box(3, 0.06, 9, 0, 0.09, 2.2, RED))); return merge(list); };
const rope = () => { const list = [], y = (u) => 0.95 - Math.sin(u * Math.PI) * 0.22; for (const z of [-1.05, 1.05]) list.push(part(rod(0.05, 1.05, 0, 0, z, GOLD)), part(rod(0.2, 0.06, 0, 0, z, GOLD, 9)), part(ball(0.09, 0, 1.08, z, GOLD))); for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6; list.push(part(tint(new THREE.BoxGeometry(0.07, 0.07, 0.38).rotateX(-Math.atan2(y(b) - y(a), 0.35)).translate(0, (y(a) + y(b)) / 2, -1.05 + ((a + b) / 2) * 2.1), RED))); } return merge(list); };
const stand = () => merge([part(box(1.5, 1.15, 0.8, 0, 0.57, 0, DARK)), part(box(1.7, 0.1, 1, 0, 1.18, 0, GOLD)), part(box(1.5, 0.4, 0.04, 0, 0.72, 0.42, W), 1), part(rod(0.05, 2.9, 0, 0, -0.5, GOLD)), part(tint(new THREE.ConeGeometry(1.7, 0.7, 10).translate(0, 3, -0.5), W), 1), ...[-0.45, -0.15, 0.15, 0.45].map((x) => part(ball(0.06, x, 1.3, 0.1, GOLD)))]);
const pot = () => merge([part(tint(new THREE.CylinderGeometry(0.62, 0.44, 0.9, 9).translate(0, 0.45, 0), W), 1), part(tint(new THREE.IcosahedronGeometry(0.75, 1).translate(0, 1.4, 0), '#4d8f47')), part(tint(new THREE.IcosahedronGeometry(0.5, 1).translate(0, 2.2, 0), '#5aa052'))]);

export function plazaView(city, { light = null, time, still = false }) {
  const group = new THREE.Group(), mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), c = new THREE.Color(); if (light) light.light(mat, 14);
  extend(mat, 'plaza', (s) => { s.uniforms.uWind = still ? { value: 0 } : time; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aDye; uniform float uWind;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += aDye.y * (sin(uWind * 5. + position.x * 1.9 + instanceMatrix[3].x) * 1.5 + sin(uWind * 3.1 + position.y)); ').replace('#include <color_vertex>', 'vColor = mix(color, color * instanceColor, aDye.x);'); if (light) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * .16;'); });
  const { plazas } = city, all = (geo, pick, place, shadow = true) => { const list = plazas.flatMap((p) => pick(p).map((o) => [o, p])); if (!list.length) { geo.dispose(); return; } const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach(([o, p], i) => { m.setMatrixAt(i, place(o, city.height(o.x, o.z))); m.setColorAt(i, o.tone ? c.set(light ? '#8f8b9c' : '#fff6e2').lerp(new THREE.Color(colorOf(p.h.kind)), 0.25) : c.set(colorOf(p.h.kind)).multiplyScalar(light ? 0.8 : 1)); }); m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); group.add(m); };
  all(flag(), (p) => p.flags, (o, y) => at(o.x, y, o.z, o.yaw)); all(canopy(), (p) => (p.door ? [p.door] : []), (o, y) => at(o.x, y, o.z, o.yaw)); all(rope(), (p) => p.ropes, (o, y) => at(o.x, y, o.z, o.yaw), false);
  all(stand(), (p) => (p.podium ? [p.podium] : []), (o, y) => at(o.x, y, o.z, o.yaw), false); all(pot(), (p) => p.pots, (o, y) => at(o.x, y, o.z), false); return group;
}

const REACH = 240, POOL = 44, CHEER = 3.2, SKIN = ['#f6d0b1', '#e5ab7d', '#c68850', '#94603a', '#633d27'], HAIR = ['#1f1a1a', '#4a2f22', '#8a5a30', '#d9b25f', '#b9b7b2'], LEG = ['#2b3040', '#4a3b32', '#5b6472', '#8a7a5c', '#33506b'];
/** The people before the nearest landmarks: a queue, a few watching the kerb, two on their way in or out. They cheer when a cab delivers someone. */
export class PlazaCrowd {
  constructor(sim, light) {
    this.sim = sim; this.crowd = crowd(POOL, light); this.mesh = this.crowd.mesh; this.near = []; this.wait = 0; const c = new THREE.Color();
    for (let i = 0; i < POOL; i++) { const r = (k) => hash(`plaza${i}`, k); this.mesh.setColorAt(i, c.set(SHIRTS[Math.floor(r(1) * SHIRTS.length)])); [SKIN, HAIR, LEG].forEach((l, k) => c.set(l[Math.floor(r(k + 2) * l.length)]).toArray(this.crowd.tones[k].array, i * 3)); this.crowd.kind.setXYZ(i, r(5) < 0.28 ? 1 : r(5) < 0.6 ? 2 : 0, r(6) < 0.55 ? 1 : 0, r(7) < 0.25 ? 1 : 0); }
    this.casts = sim.city.plazas.map((p) => { const o = p.podium || p.queue.at(-1), clear = (q) => q && roomAt(sim.city, q.x, q.z, 0.5); return { p, people: [...p.queue.map((q) => ({ ...q, kind: 0 })), ...p.fans.map((q) => ({ ...q, kind: 1 })), ...(p.door && clear(o) ? [{ kind: 2, from: p.door, to: o }, { kind: 2, from: o, to: p.door }] : [])] }; });
  }
  /** Someone was delivered at (x, z): whoever is near lets them know. */
  cheer(x, z, time) { const c = this.casts.find(({ p }) => Math.hypot(p.h.drop.x - x, p.h.drop.z - z) < 30); if (c) c.until = time + CHEER; return !!c; }
  update(dt, time) {
    const { car, shift, city } = this.sim, { mesh, walk } = this.crowd; this.wait -= dt;
    if (this.wait <= 0) { this.wait = 0.5; for (const c of this.casts) c.d = Math.hypot(c.p.h.drop.x - car.x, c.p.h.drop.z - car.z); this.near = this.casts.filter((c) => c.d < REACH).sort((a, b) => a.d - b.d); }
    let i = 0; for (const c of this.near) {
      const expected = shift.fare?.goal.id === c.p.h.id && c.d < 60;
      for (const [k, o] of c.people.entries()) {
        if (i >= POOL) break; const beat = hash(k, 21) * 9, glad = time < (c.until ?? 0) || (expected && o.kind === 1); let { x, z, yaw = 0 } = o, step = beat, arms = -1;
        if (o.kind === 2) { const u = (time * 0.075 + beat) % 1, L = Math.hypot(o.to.x - o.from.x, o.to.z - o.from.z); x = o.from.x + (o.to.x - o.from.x) * u; z = o.from.z + (o.to.z - o.from.z) * u; yaw = Math.atan2(o.to.x - o.from.x, o.to.z - o.from.z); step = u * L * 2.1; arms = 0; }
        else if (!glad) yaw += Math.sin(time * 0.6 + beat) * 0.3;
        const rx = x - car.x, rz = z - car.z, r = Math.hypot(rx, rz), room = 2.2 + Math.min(2, car.speed * 0.12); if (r < room && Math.abs(car.y - city.height(x, z)) < 2.5) { const s = r > 0.05 ? (room - r) / r : 0; x += rx * s; z += rz * s; }
        if (glad && o.kind !== 2) { yaw = Math.atan2(car.x - x, car.z - z); arms = 0.82 + Math.sin(time * 9 + beat) * 0.18; }
        const size = 0.95 + hash(k, 22) * 0.17; mesh.setMatrixAt(i, at(x, city.height(x, z) + (glad && o.kind !== 2 ? Math.abs(Math.sin(time * 7 + beat)) * 0.28 : 0), z, yaw, size, 0, arms < 0 ? Math.sin(time * 1.3 + beat) * 0.025 : 0)); walk.setXY(i, step, arms); i++;
      }
    }
    for (let k = i; k < POOL; k++) mesh.setMatrixAt(k, HIDE); mesh.visible = i > 0; mesh.instanceMatrix.needsUpdate = walk.needsUpdate = true;
  }
  dispose() { this.mesh.customDepthMaterial.dispose(); }
}
