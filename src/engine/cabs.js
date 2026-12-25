// Cab models. The simulation never looks in here, so any model can be swapped in without touching the handling.
import * as THREE from 'three';
import { box, merge } from './geo.js';
import { loadModel } from './models.js';

/** The first row is the default. Add a row to offer another cab. `front` is the model axis the bonnet points along.
 *  `wheels`: 'own' if the model has nodes named wheel-front-left and so on (they spin and steer), false if its wheels are part of the body, true to add ours. */
export const CABS = [
  { id: 'yellow', name: 'Yellow Cab', url: 'cab-yellow', front: '-x', length: 4.7, wheels: 'own' },
  { id: 'greybox', name: 'Greybox' },
];
const TURN = { z: 0, '-z': Math.PI, x: -Math.PI / 2, '-x': Math.PI / 2 };

/** A cab is { group, body, wheels: [frontLeft, frontRight, rearLeft, rearRight], tail }. Metres, nose towards +z, tyres on y = 0. */
function wheelsFor(group, { track = 0.88, front = 1.42, rear = -1.38, radius = 0.37 } = {}) {
  const geo = merge([new THREE.CylinderGeometry(radius, radius, 0.28, 14).rotateZ(Math.PI / 2)].map((g) => { const n = g.toNonIndexed(), c = new Float32Array(n.attributes.position.count * 3).fill(0.045); n.setAttribute('color', new THREE.BufferAttribute(c, 3)); n.deleteAttribute('uv'); return n; }).concat(box(0.3, 0.3, 0.3, 0, 0, 0, '#d8dade')));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  return [[1, front], [-1, front], [1, rear], [-1, rear]].map(([s, z]) => { const hub = new THREE.Group(), w = new THREE.Mesh(geo, mat); w.castShadow = true; hub.position.set(s * track, radius, z); hub.add(w); hub.spin = w; hub.radius = radius; group.add(hub); return hub; });
}

export function greyboxCab() {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const Y = '#ffc21a', K = '#1b1d24', glass = '#2c4356', parts = [
    box(1.92, 0.5, 4.6, 0, 0.62, 0, Y), box(1.84, 0.2, 4.4, 0, 0.94, 0, Y, 0.96), box(1.66, 0.6, 2.3, 0, 1.3, -0.25, glass, 0.8), box(1.36, 0.1, 1.75, 0, 1.63, -0.25, Y),
    box(1.98, 0.16, 0.3, 0, 0.46, 2.26, '#c9ced6'), box(1.98, 0.16, 0.3, 0, 0.46, -2.26, '#c9ced6'), box(1.2, 0.2, 0.06, 0, 0.72, 2.3, K),
    box(0.34, 0.2, 0.08, 0.72, 0.74, 2.3, '#fff7d8'), box(0.34, 0.2, 0.08, -0.72, 0.74, 2.3, '#fff7d8'), box(0.4, 0.16, 0.08, 0.7, 0.76, -2.3, '#d8232a'), box(0.4, 0.16, 0.08, -0.7, 0.76, -2.3, '#d8232a'),
    box(0.9, 0.26, 0.34, 0, 1.82, -0.1, '#fff4c4'), box(0.92, 0.07, 0.36, 0, 1.69, -0.1, K),
  ];
  for (const s of [-1, 1]) for (let k = 0; k < 18; k++) parts.push(box(0.03, 0.09, 0.12, s * 0.97, k % 2 ? 0.74 : 0.65, -1.02 + k * 0.12, K));
  const m = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); m.castShadow = true; body.add(m);
  return { group, body, wheels: wheelsFor(group), tail: -2.35 };
}

const OWN = ['wheel-front-left', 'wheel-front-right', 'wheel-rear-left', 'wheel-rear-right'];
/** Fit any GLB: turned to face +z, scaled to `length`, centred, standing on its wheels. */
export async function glbCab({ url, front = 'z', length = 4.6, wheels = true, clearance }) {
  const scene = await loadModel(url), own = wheels === 'own';
  const group = new THREE.Group(), body = new THREE.Group(), turn = new THREE.Group(); group.add(body); body.add(turn); turn.add(scene); turn.rotation.y = TURN[front] ?? 0; turn.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(turn), k = length / (b.max.z - b.min.z); turn.scale.setScalar(k); turn.updateMatrixWorld(true);
  b.setFromObject(turn); const c = b.getCenter(new THREE.Vector3()); turn.position.set(-c.x, -b.min.y + (clearance ?? (wheels === true ? 0.14 : 0)), -c.z); turn.updateMatrixWorld(true);
  scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; if (o.material.isMeshStandardMaterial) { o.material.envMapIntensity = 0.55; if (o.material.map) o.material.map.anisotropy = 8; } } });
  const width = b.max.x - b.min.x, base = { group, body, tail: -length / 2 };
  if (!own) return { ...base, wheels: wheels ? wheelsFor(group, { track: width / 2 - 0.24, ...(typeof wheels === 'object' ? wheels : {}) }) : [] };
  const hubs = OWN.map((name) => {
    const w = scene.getObjectByName(name); if (!w) throw new Error(`no node ${name}`);
    const hub = new THREE.Group(), spin = new THREE.Group(), at = w.getWorldPosition(new THREE.Vector3());
    hub.radius = at.y; hub.position.copy(at); hub.add(spin); hub.spin = spin; group.add(hub); group.updateMatrixWorld(true); spin.attach(w); return hub;
  });
  // The model is hollow where its wheels were. A dark floor closes it off.
  const floor = new THREE.Mesh(merge([box(width * 0.62, 0.34, length * 0.9, 0, 0.5, 0, '#0d0e11')]), new THREE.MeshLambertMaterial({ vertexColors: true })); body.add(floor);
  return { ...base, wheels: hubs };
}
export async function makeCab(def) {
  if (!def?.url) return greyboxCab();
  try { return await glbCab(def); } catch (e) { console.warn(`[fare-frenzy] cab "${def.id}" could not be loaded, using the greybox cab: ${e.message}`); return greyboxCab(); }
}
