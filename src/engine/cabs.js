// Cab models. The simulation never looks in here, so any model can be swapped in without touching the handling.
import * as THREE from 'three';
import { builtCab, extras, roofSign, scrap } from './bodies.js';
import { box, merge, tint } from './geo.js';
import { roundel } from './livery.js';
import { loadModel } from './models.js';

/** Models that can be driven. A driver gets one by name in OWN_MODEL below; `?cab=` puts anyone in one. `front` is the model axis the bonnet points along.
 *  `yellow`: the model's own body colour, the one a license paint replaces; leave it out and the model can't be repainted.
 *  `windows`: heights in metres between which near-black paint is glass. It is cut away so the people inside show; without it they stay out of sight.
 *  `wheels`: 'own' if the model has nodes named wheel-front-left and so on (they spin and steer), false if its wheels are part of the body, true to add ours. */
export const CABS = [
  { id: 'yellow', name: 'Yellow Cab', url: 'cab-yellow', front: '-x', length: 4.7, wheels: 'own', yellow: '#ffb000', windows: [0.9, 1.42] },
  { id: 'greybox', name: 'Greybox', yellow: '#ffc21a' },
];
const TURN = { z: 0, '-z': Math.PI, x: -Math.PI / 2, '-x': Math.PI / 2 };

/** A cab is { group, body, wheels: [frontLeft, frontRight, rearLeft, rearRight], tail, windows }. Metres, nose towards +z, tyres on y = 0. */
function wheelsFor(group, { track = 0.88, front = 1.42, rear = -1.38, radius = 0.37 } = {}) {
  const geo = merge([new THREE.CylinderGeometry(radius, radius, 0.28, 14).rotateZ(Math.PI / 2)].map((g) => { const n = g.toNonIndexed(), c = new Float32Array(n.attributes.position.count * 3).fill(0.045); n.setAttribute('color', new THREE.BufferAttribute(c, 3)); n.deleteAttribute('uv'); return n; }).concat(box(0.3, 0.3, 0.3, 0, 0, 0, '#d8dade')));
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  return [[1, front], [-1, front], [1, rear], [-1, rear]].map(([s, z]) => { const hub = new THREE.Group(), w = new THREE.Mesh(geo, mat); w.castShadow = true; hub.position.set(s * track, radius, z); hub.add(w); hub.spin = w; hub.radius = radius; group.add(hub); return hub; });
}

export function greyboxCab() {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const Y = '#ffc21a', K = '#1b1d24', parts = [
    box(1.92, 0.5, 4.6, 0, 0.62, 0, Y), box(1.84, 0.08, 4.4, 0, 0.88, 0, Y, 0.96), box(1.36, 0.1, 1.85, 0, 1.5, -0.2, Y),
    box(1.98, 0.16, 0.3, 0, 0.46, 2.26, '#c9ced6'), box(1.98, 0.16, 0.3, 0, 0.46, -2.26, '#c9ced6'), box(1.2, 0.2, 0.06, 0, 0.72, 2.3, K),
    box(0.34, 0.2, 0.08, 0.72, 0.74, 2.3, '#fff7d8'), box(0.34, 0.2, 0.08, -0.72, 0.74, 2.3, '#fff7d8'), box(0.4, 0.16, 0.08, 0.7, 0.76, -2.3, '#d8232a'), box(0.4, 0.16, 0.08, -0.7, 0.76, -2.3, '#d8232a'),
    box(0.9, 0.26, 0.34, 0, 1.7, -0.1, '#fff4c4'), box(0.92, 0.07, 0.36, 0, 1.57, -0.1, K),
  ];
  for (const s of [-1, 1]) for (const [z0, z1] of [[-1.5, -1.08], [-0.2, -0.2], [1.0, 0.66]]) { const g = new THREE.BoxGeometry(0.09, 0.62, 0.11), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const up = p.getY(i) > 0; p.setX(i, p.getX(i) + s * (up ? 0.63 : 0.8)); p.setZ(i, p.getZ(i) + (up ? z1 : z0)); p.setY(i, p.getY(i) + 1.18); } parts.push(tint(g, Y)); }
  for (const s of [-1, 1]) for (let k = 0; k < 18; k++) parts.push(box(0.03, 0.09, 0.12, s * 0.97, k % 2 ? 0.74 : 0.65, -1.02 + k * 0.12, K));
  const m = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })); m.castShadow = true; body.add(m);
  return { group, body, wheels: wheelsFor(group), tail: -2.35, windows: true };
}

const OWN = ['wheel-front-left', 'wheel-front-right', 'wheel-rear-left', 'wheel-rear-right'];
/** Fit any GLB: turned to face +z, scaled to `length`, centred, standing on its wheels. */
export async function glbCab({ url, front = 'z', length = 4.6, wheels = true, clearance, windows }) {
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
  const floor = new THREE.Mesh(merge(windows ? [box(width * 0.62, 0.3, length * 0.9, 0, 0.42, 0, '#0d0e11'), ...[-1, 1].map((s) => box(width * 0.62, 0.34, length * 0.22, 0, 0.6, s * length * 0.34, '#0d0e11'))] : [box(width * 0.62, 0.34, length * 0.9, 0, 0.5, 0, '#0d0e11')]), new THREE.MeshLambertMaterial({ vertexColors: true })); floor.userData.ours = true; body.add(floor);
  return { ...base, wheels: hubs, shell: windows ? scene : null, glass: windows };
}
/** Tells glass from bodywork: nearly black, at window height, and not lying flat. `then` says what to do about it. */
function windowed(s, toCab, [low, high], then) {
  s.uniforms.uCab = { value: toCab }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uCab; varying vec3 vCab, vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCab = (uCab * vec4(position, 1.)).xyz; vUp = normalize(mat3(uCab) * normal);');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCab, vUp;').replace('#include <map_fragment>', `#include <map_fragment>
    { bool pane = vCab.y > ${low.toFixed(2)} && vCab.y < ${high.toFixed(2)} && abs(vUp.y) < .93 && max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) < .055; ${then} }`);
}
/** The same vertices, but only the triangles that reach into the window band: no need to draw a whole second cab for its glass. */
function between(geo, toCab, [low, high]) {
  const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count, v = new THREE.Vector3(), y = new Float32Array(p.count), keep = [], g = new THREE.BufferGeometry(); for (let i = 0; i < p.count; i++) y[i] = v.fromBufferAttribute(p, i).applyMatrix4(toCab).y;
  for (let i = 0; i < n; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => (ix ? ix.getX(i + k) : i + k)); if (Math.max(y[a], y[b], y[c]) > low && Math.min(y[a], y[b], y[c]) < high) keep.push(a, b, c); }
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(keep); return g;
}
/** Lets a cab be resprayed without a second texture. A texel is read as body yellow mixed towards white by its blue share, times brightness,
 *  so highlights, seams and the edges of the black checks stay as they were. Greys, glass and red lamps have no yellow in them and don't change. */
function sprayable(cab, yellow) {
  cab.group.updateMatrixWorld(true); const home = cab.body.matrixWorld.clone().invert(), shell = new Set(); cab.shell?.traverse((o) => { if (o.isMesh) shell.add(o); });
  const from = new THREE.Color(yellow), shift = { value: new THREE.Color(0, 0, 0) }, mine = new Map();
  cab.group.traverse((o) => {
    if (!o.isMesh) return;
    const cut = shell.has(o), key = cut ? o : o.material;
    if (!mine.has(key)) {
      const m = o.material.clone(), at = home.clone().multiply(o.matrixWorld); mine.set(key, m); m.customProgramCacheKey = () => `cab-spray ${cut}`;
      m.onBeforeCompile = (s) => {
        if (cut) windowed(s, at, cab.glass, 'if (pane) discard;');
        s.uniforms.spray = shift; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 spray;').replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 c = diffuseColor.rgb; float r = max(c.r, 1e-4); diffuseColor.rgb = max(vec3(0.0), c + spray * r * clamp(1.0 - c.b / r, 0.0, 1.0) * smoothstep(0.22, 0.34, c.g / r)); }`);
      };
    }
    o.material = mine.get(key);
  });
  // The panes themselves: the same shell again, only its glass, thin and shiny.
  for (const o of shell) {
    const m = new THREE.MeshStandardMaterial({ map: o.material.map, transparent: true, depthWrite: false, roughness: 0.32, metalness: 0, envMapIntensity: 1.1 }), at = home.clone().multiply(o.matrixWorld); m.customProgramCacheKey = () => 'cab-glass';
    m.onBeforeCompile = (s) => windowed(s, at, cab.glass, 'if (!pane) discard; diffuseColor = vec4(.03, .05, .06, .3);'); mine.set(m, m);
    const pane = new THREE.Mesh(between(o.geometry, at, cab.glass), m); pane.position.copy(o.position); pane.quaternion.copy(o.quaternion); pane.scale.copy(o.scale); pane.renderOrder = 1; o.parent.add(pane);
  }
  if (shell.size) cab.windows = true; cab.at = home;
  /** @param color '#rrggbb', or null for the paint it came with */
  cab.spray = (color) => { if (color) { shift.value.set(color); shift.value.r -= from.r; shift.value.g -= from.g; shift.value.b -= from.b; } else shift.value.setRGB(0, 0, 0); };
  cab.scrap = () => { for (const m of mine.values()) m.dispose(); cab.group.traverse((o) => { if (o.renderOrder === 1 || o.userData.ours) o.geometry?.dispose(); }); };
  return cab;
}
const greybox = () => sprayable(greyboxCab(), CABS.find((c) => c.id === 'greybox').yellow);
export async function makeCab(def) {
  if (def?.driver) return driverCab(def.driver);
  if (!def?.url) return greybox();
  try { const cab = await glbCab(def); return def.yellow ? sprayable(cab, def.yellow) : cab; } catch (e) { console.warn(`[fare-frenzy] cab "${def.id}" could not be loaded, using the greybox cab: ${e.message}`); return greybox(); }
}

/** Puts a driver's sign, party piece and door decal on a model. The decal is a copy of the door's own triangles, so it follows the panel. */
function dress(cab, design, { sign: [top, z, deep], door: [dz, dy, size] }) {
  const extra = new THREE.Group(), p = [], uv = [], [A, B, C, N] = Array.from({ length: 4 }, () => new THREE.Vector3());
  extra.add(roofSign(design, top, z, 0.9, deep)); const more = extras(design, { top, W: 0.94, L: -cab.tail * 2 }); if (more) extra.add(more);
  cab.shell?.traverse((o) => {
    if (!o.isMesh || o.renderOrder) return; const at = cab.at.clone().multiply(o.matrixWorld), g = o.geometry, ix = g.index, v = g.attributes.position;
    for (let i = 0; i < ix.count; i += 3) {
      [A, B, C].forEach((q, k) => q.fromBufferAttribute(v, ix.getX(i + k)).applyMatrix4(at)); N.crossVectors(B.clone().sub(A), C.clone().sub(A)).normalize(); const x = (A.x + B.x + C.x) / 3, s = Math.sign(x);
      if (Math.abs(N.x) < 0.5 || Math.abs(x) < 0.6 || Math.min(A.z, B.z, C.z) > dz + size / 2 || Math.max(A.z, B.z, C.z) < dz - size / 2 || Math.min(A.y, B.y, C.y) > dy + size / 2) continue;
      for (const q of [A, B, C]) { p.push(q.x + s * 0.008, q.y, q.z); uv.push((q.z - dz) / size + 0.5, (q.y - dy) / size + 0.5); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  extra.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: roundel(design), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.45, metalness: 0, envMapIntensity: 0.55, side: THREE.DoubleSide })));
  cab.body.add(extra); const bare = cab.scrap; cab.scrap = () => { bare?.(); scrap(extra); }; const spray = cab.spray; cab.spray = (color) => spray(color || design.primary); return cab;
}
/** Drivers whose cab is a real model, by driver id. Everyone else drives a body made in code (bodies.js) from their `cab` in the content.
 *  To swap one in: build it with tools/build-models.py, add a row to CABS and name it here. `sign`: roof height, how far
 *  forward the driver's sign stands and how deep it is (this one covers the model's own). `door`: how far forward, how high and how wide the first decal goes. */
export const OWN_MODEL = { pippa: { cab: 'yellow', sign: [1.39, -0.06, 0.42], door: [0.24, 0.66, 0.6] } };
export const cabFor = (driver) => ({ id: `driver-${driver.id}`, driver });
export async function driverCab({ id, cab: design }) {
  const own = Object.hasOwn(OWN_MODEL, id) && OWN_MODEL[id], row = own && CABS.find((c) => c.id === own.cab); if (!row) return builtCab(design);
  const cab = await makeCab(row); return own.sign ? dress(cab, design, own) : cab;
}
