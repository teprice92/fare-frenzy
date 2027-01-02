// What the cars on rails look like (cablecars.js moves them): the cable car, and the streetcar. Nose along +z, wheels on y = 0.
import * as THREE from 'three';
import { box, merge, tint } from './geo.js';
import { wrap } from './util.js';

const RED = '#a5302a', CREAM = '#f6e7c4', WOOD = '#9c6637', DARK = '#2b2622', GOLD = '#e2ae3f', GLASS = '#33505c', GREEN = '#2f7d6b', both = (f) => [-1, 1].flatMap(f);
const rod = (r, h, x, y, z, c) => tint(new THREE.CylinderGeometry(r, r, h, 6).translate(x, y + h / 2, z), c);
/** Someone holding on to a pole, or sitting. */
const person = (x, y, z, coat, tall = 1) => [tint(new THREE.CapsuleGeometry(0.21, 0.55 * tall, 3, 7).translate(x, y + 0.5 * tall, z), coat), tint(new THREE.SphereGeometry(0.16, 8, 6).translate(x, y + 0.5 * tall + 0.62, z), '#d9a27c')];

/** Closed in the middle, open benches at both ends, people on the running boards. 8.6 m. */
export const cableCar = () => merge([
  box(2.2, 0.3, 8.4, 0, 0.62, 0, DARK), box(2.5, 0.12, 8.6, 0, 0.82, 0, WOOD), ...both((s) => [box(1.5, 0.5, 1.7, 0, 0.36, s * 2.4, '#1c1a19'), box(0.34, 0.1, 7.2, s * 1.2, 0.42, 0, WOOD)]),
  box(2.3, 1, 3.6, 0, 1.38, 0, RED), box(2.34, 0.1, 3.64, 0, 1.9, 0, GOLD), box(2.2, 0.95, 3.5, 0, 2.38, 0, GLASS), ...[-1.7, -0.85, 0, 0.85, 1.7].flatMap((z) => both((s) => [box(0.1, 1, 0.14, s * 1.1, 2.38, z, CREAM)])),
  ...both((s) => [box(2.1, 0.95, 0.16, 0, 1.35, s * 4.1, RED), box(1.5, 0.34, 0.05, 0, 1.42, s * 4.2, CREAM), box(1.4, 0.5, 1.9, 0, 1.15, s * 2.95, WOOD), box(0.12, 0.8, 1.9, 0, 1.75, s * 2.95, WOOD), tint(new THREE.SphereGeometry(0.17, 10, 7).translate(0, 2.05, s * 4.16), '#fff3c6'), ...both((e) => [rod(0.045, 2.1, e * 1.1, 0.86, s * 2.15, GOLD), rod(0.045, 2.1, e * 1.1, 0.86, s * 3.15, GOLD), rod(0.045, 2.1, e * 1.05, 0.86, s * 4.05, GOLD)])]),
  box(2.6, 0.14, 8.7, 0, 3.02, 0, CREAM), box(1.5, 0.34, 7.4, 0, 3.24, 0, RED), box(1.7, 0.08, 7.7, 0, 3.44, 0, CREAM), ...both((s) => [box(0.05, 0.3, 5, s * 1.3, 2.84, 0, RED)]), rod(0.05, 0.3, 0, 3.46, 3, GOLD), tint(new THREE.SphereGeometry(0.19, 10, 7).scale(1, 0.8, 1).translate(0, 3.86, 3), GOLD),
  ...person(1.28, 0.5, 2.5, '#2f6f9f'), ...person(-1.28, 0.5, 3.4, '#e0a93c'), ...person(1.28, 0.5, -3.2, '#7a4b8c'), ...person(0.45, 0.95, 3, '#4f9a72', 0.8), ...person(-0.45, 0.95, -2.8, '#d86a5a', 0.8),
]);
/** A rounded streetcar in cream and green. 12.8 m. */
export const streetcar = () => merge([
  box(2.5, 0.5, 11.6, 0, 0.55, 0, DARK), box(2.7, 1.05, 11.8, 0, 1.3, 0, GREEN), box(2.72, 0.1, 11.9, 0, 1.85, 0, CREAM), box(2.56, 0.9, 11.5, 0, 2.3, 0, GLASS), ...Array.from({ length: 9 }, (_, i) => -5.4 + i * 1.35).flatMap((z) => both((s) => [box(0.1, 0.95, 0.24, s * 1.28, 2.3, z, CREAM)])),
  box(2.7, 0.34, 11.8, 0, 2.9, 0, CREAM), box(2.2, 0.24, 11, 0, 3.15, 0, '#d8c9a4'), ...both((s) => [tint(new THREE.CylinderGeometry(1.35, 1.35, 1.05, 16, 1, false, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI).scale(1, 1, 0.5).translate(0, 1.3, s * 5.9), GREEN), tint(new THREE.CylinderGeometry(1.28, 1.28, 0.9, 16, 1, false, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI).scale(1, 1, 0.5).translate(0, 2.3, s * 5.75), GLASS), tint(new THREE.CylinderGeometry(1.35, 1.35, 0.34, 16, 1, false, s > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI).scale(1, 1, 0.5).translate(0, 2.9, s * 5.9), CREAM), tint(new THREE.SphereGeometry(0.2, 10, 7).translate(0, 1.35, s * 6.5), '#fff3c6')]),
  box(0.12, 0.12, 4.6, 0, 3.75, -2.6, DARK), rod(0.1, 0.5, 0, 3.25, -0.5, DARK),
]);

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
/** All of them, one draw call a kind. */
export class CableView {
  constructor(group, cables) {
    const mat = this.mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.sets = [['cable', cableCar], ['tram', streetcar]].map(([kind, make]) => { const cars = cables.cars.filter((c) => c.kind === kind); if (!cars.length) return null; const mesh = new THREE.InstancedMesh(make(), mat, cars.length); mesh.castShadow = true; mesh.frustumCulled = false; group.add(mesh); return { cars, mesh }; }).filter(Boolean);
  }
  /** @param a how far between the last two steps of the simulation */
  update(a, time) {
    for (const { cars, mesh } of this.sets) { cars.forEach((c, i) => { const mix = (p, q) => p + (q - p) * a; mesh.setMatrixAt(i, M.compose(P.set(mix(c.px, c.x), mix(c.py, c.y) + 0.02, mix(c.pz, c.z)), Q.setFromEuler(E.set(-mix(c.ppitch, c.pitch), c.pyaw + wrap(c.yaw - c.pyaw) * a, c.v > 1 ? Math.sin(time * 5 + c.id) * 0.008 : 0)), ONE)); }); mesh.instanceMatrix.needsUpdate = true; }
  }
}
