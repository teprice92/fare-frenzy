// Cab models. The simulation never looks in here, so any model can be swapped in without touching the handling.
import * as THREE from 'three';
import { bodyOf, builtCab, extras, roofSign, scrap } from './bodies.js';
import { box, merge, tint } from './geo.js';
import { roundel } from './livery.js';
import { loadModel, modelRow, slotOf } from './models.js';
import { flagPaint } from './pride.js';
import { camoPaint, readout } from './stealth.js';

/** What `?cab=` takes: a listed model by its name (`yellow`, and `kei` and so on once delivered), or the greybox. */
export const cabNamed = (name) => (!name ? null : name === 'greybox' ? { id: name } : { id: name, slot: slotOf('cab', name) });
const GREY = '#ffc21a';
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
/** Fit any GLB: turned to face +z, scaled to `length`, centred, standing on its wheels. `front` is the model axis the bonnet points along.
 *  `wheels`: 'own' if it has nodes named wheel-front-left and so on (they spin and steer), false if its wheels are part of the body, true to add ours.
 *  `windows`: heights in metres between which near-black paint is glass. It is cut away so the people inside show; without it they stay out of sight.
 *  `open`: no roof, so they show anyway. `floor`: how much higher than usual its underside is. */
export async function glbCab({ url, front = 'z', length = 4.6, wheels = true, clearance, windows, open, floor: lift = 0 }) {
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
  const floor = new THREE.Mesh(merge(windows || open ? [box(width * 0.62, 0.3, length * (lift ? 0.7 : 0.9), 0, 0.42, 0, '#0d0e11'), ...(lift ? [] : [-1, 1].map((s) => box(width * 0.62, 0.34, length * 0.22, 0, 0.6, s * length * 0.34, '#0d0e11')))] : [box(width * 0.62, 0.34, length * 0.9, 0, 0.5, 0, '#0d0e11')]), new THREE.MeshLambertMaterial({ vertexColors: true })); floor.position.y = lift; floor.userData.ours = true; body.add(floor);
  return { ...base, wheels: hubs, shell: scene, glass: windows || null, windows: !!open };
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
/** Lets a cab be resprayed without a second texture. A texel is read as the body colour mixed towards grey, times brightness, so highlights, seams
 *  and the edges of the checks stay as they were. Greys, glass and lamps of another hue don't change. Also opens the windows of a cab that has them.
 *  @param paint the model's own body colour, the one a paint replaces; without it the cab keeps what it came in
 *  @param wear a pattern to wear over the paint: from the model's own paint to what flagPaint (pride.js) or camoPaint (stealth.js) returns */
function sprayable(cab, paint, wear = null) {
  cab.group.updateMatrixWorld(true); const home = cab.body.matrixWorld.clone().invert(), shell = new Set(); if (cab.glass) cab.shell.traverse((o) => { if (o.isMesh) shell.add(o); });
  const from = new THREE.Color(paint || '#ffffff'), low = Math.min(from.r, from.g, from.b), high = Math.max(from.r, from.g, from.b), hue = new THREE.Vector3(from.r - low, from.g - low, from.b - low), rich = hue.length() / high, shift = { value: new THREE.Color(0, 0, 0) }, mine = new Map(), worn = wear && paint ? wear(from) : null;
  cab.group.traverse((o) => {
    if (!o.isMesh) return;
    const cut = shell.has(o), key = cut ? o : o.material;
    if (!mine.has(key)) {
      const m = o.material.clone(), at = home.clone().multiply(o.matrixWorld); mine.set(key, m); if (worn?.matte) { m.roughness = 1; m.envMapIntensity = 0.2; } m.customProgramCacheKey = () => `cab-spray ${cut && cab.glass} ${!!paint} ${worn?.key}`;
      m.onBeforeCompile = (s) => {
        if (cut) windowed(s, at, cab.glass, 'if (pane) discard;'); if (!paint) return;
        if (worn) { if (!cut) { s.uniforms.uCab = { value: at }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uCab; varying vec3 vCab, vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCab = (uCab * vec4(position, 1.)).xyz; vUp = normalize(mat3(uCab) * normal);'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCab, vUp;'); } Object.assign(s.uniforms, worn.uniforms); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${worn.declare}`); }
        s.uniforms.spray = shift; s.uniforms.coat = { value: new THREE.Vector4(...hue.clone().normalize(), rich) }; s.uniforms.bright = { value: high }; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 spray; uniform vec4 coat; uniform float bright;').replace('#include <color_fragment>', `#include <color_fragment>
{ vec3 c = diffuseColor.rgb; float top = max(max(c.r, max(c.g, c.b)), 1e-4); vec3 d = c - min(c.r, min(c.g, c.b)); float n = length(d) + 1e-5; ${worn ? worn.pick : 'vec3 tone = spray;'}
  ${worn?.lay || 'diffuseColor.rgb = max(vec3(0.), c + tone * (top / bright) * clamp(n / top / coat.w, 0., 1.) * smoothstep(.93, .975, dot(d / n, coat.xyz)));'} }`);
      };
    }
    o.material = mine.get(key);
  });
  // The panes themselves: the same shell again, only its glass, thin and shiny.
  for (const o of shell) {
    const m = new THREE.MeshStandardMaterial({ map: o.material.map, transparent: true, depthWrite: false, roughness: 0.32, metalness: 0, envMapIntensity: 1.1 }), at = home.clone().multiply(o.matrixWorld); m.customProgramCacheKey = () => `cab-glass ${cab.glass}`;
    m.onBeforeCompile = (s) => windowed(s, at, cab.glass, 'if (!pane) discard; diffuseColor = vec4(.03, .05, .06, .3);'); mine.set(m, m);
    const pane = new THREE.Mesh(between(o.geometry, at, cab.glass), m); pane.position.copy(o.position); pane.quaternion.copy(o.quaternion); pane.scale.copy(o.scale); pane.renderOrder = 1; o.parent.add(pane);
  }
  if (shell.size) cab.windows = true; cab.at = home;
  /** @param color '#rrggbb', or null for the paint it came with */
  cab.spray = (color) => { if (color) { shift.value.set(color); shift.value.r -= from.r; shift.value.g -= from.g; shift.value.b -= from.b; } else shift.value.setRGB(0, 0, 0); };
  cab.scrap = () => { for (const m of mine.values()) m.dispose(); cab.group.traverse((o) => { if (o.renderOrder === 1 || o.userData.ours) o.geometry?.dispose(); }); };
  return cab;
}
const greybox = () => sprayable(greyboxCab(), GREY);
/** A listed model, fitted by its row in assets/models/index.json. */
async function modelCab(slot, row, { stripes, camo } = {}) {
  const wear = stripes ? (from) => flagPaint(stripes, { from, half: (row.width || 1.88) / 2, low: 0.42, high: (row.belt || 1) - 0.06 }) : camo ? (from) => camoPaint(camo, from) : null;
  const cab = sprayable(await glbCab({ url: slot, front: row.front, length: row.length, wheels: 'own', windows: row.windows, open: row.open, floor: row.floor }), row.paint, wear);
  cab.open = !!row.open; cab.seat = row.seat ?? (row.open ? 0 : Math.max(-0.2, Math.min(0, row.sign[0] - 1.37)));   // everyone sits lower under a low roof
  cab.back = row.back || 0; cab.dash = row.dash;
  if (row.seats) cab.seats = row.seats.map(([x, y, z, out]) => [x, y - cab.seat, z + (row.back || 0), out]);   // one bench only: where everyone goes instead, and whether that is outside
  if (!row.open) cab.room = (row.room ?? row.sign[0] - 0.03) - cab.seat;
  if (row.lamps) cab.lamps = row.lamps; else if (row.width && row.deck) cab.lamps = { tail: [row.width * 0.33, Math.max(0.6, row.deck - 0.2)], head: [row.width * 0.35, 0.72] }; return cab;
}
export async function makeCab(def) {
  if (def?.driver) return driverCab(def.driver);
  if (!def?.url && !def?.slot) return greybox();
  try { if (def.url) return await glbCab(def); const row = await modelRow(def.slot); if (!row) throw new Error('not delivered yet'); return await modelCab(def.slot, row); } catch (e) { console.warn(`[fare-frenzy] cab "${def.id}" could not be loaded, using the greybox cab: ${e.message}`); return greybox(); }
}

/** Puts a driver's sign, party piece and door decal on a model. The decal is a copy of the door's own triangles, so it follows the panel. */
function dress(cab, design, { sign: [top, z, deep], door: [dz, dy, size], piece, width = 1.88 }) {
  const extra = new THREE.Group(), p = [], uv = [], [A, B, C, N] = Array.from({ length: 4 }, () => new THREE.Vector3());
  extra.add(roofSign(design, top, design.camo ? z + 0.09 : z, 0.9, deep)); const more = piece && extras(design, { ...bodyOf(design.bodyStyle), top, W: width / 2, L: -cab.tail * 2 }); if (more) extra.add(more);
  if (design.camo && design.tagline && cab.lamps) { const { tail: [x, y, r = 0.2] } = cab.lamps, w = Math.min(1.3, (x - r) * 2), m = readout(design, w, w * 0.17); m.position.set(0, y, cab.tail - 0.012); extra.add(m); }       // between the tail lamps
  cab.shell.traverse((o) => {
    if (!o.isMesh || o.renderOrder) return; const at = cab.at.clone().multiply(o.matrixWorld), g = o.geometry, ix = g.index, v = g.attributes.position, side = width * 0.32;
    for (let i = 0; i < ix.count; i += 3) {
      [A, B, C].forEach((q, k) => q.fromBufferAttribute(v, ix.getX(i + k)).applyMatrix4(at)); N.crossVectors(B.clone().sub(A), C.clone().sub(A)).normalize(); const x = (A.x + B.x + C.x) / 3, s = Math.sign(x);
      if (Math.abs(N.x) < 0.5 || Math.abs(x) < side || Math.min(A.z, B.z, C.z) > dz + size / 2 || Math.max(A.z, B.z, C.z) < dz - size / 2 || Math.min(A.y, B.y, C.y) > dy + size / 2) continue;
      for (const q of [A, B, C]) { p.push(q.x + s * 0.008, q.y, q.z); uv.push((q.z - dz) / size + 0.5, (q.y - dy) / size + 0.5); }
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  extra.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: roundel(design), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, roughness: 0.45, metalness: 0, envMapIntensity: 0.55, side: THREE.DoubleSide })));
  cab.body.add(extra); const bare = cab.scrap; cab.scrap = () => { bare?.(); scrap(extra); }; const spray = cab.spray; cab.spray = (color) => spray(color || design.primary); return cab;
}
export const cabFor = (driver) => ({ id: `driver-${driver.id}`, driver });
/** A driver's own cab: the model the content names (`cab.model`), if it has been delivered, in their colours and with their sign and door plates.
 *  Until then, or if it won't load, the body made in code from the same `cab` (bodies.js). */
export async function driverCab({ id, cab: design }) {
  const slot = slotOf('cab', design.model), row = await modelRow(slot); if (!row) return builtCab(design);
  try { return dress(await modelCab(slot, row, design), design, row); } catch (e) { console.warn(`[fare-frenzy] ${id}'s ${slot} could not be used, building the cab instead: ${e.message}`); return builtCab(design); }
}
