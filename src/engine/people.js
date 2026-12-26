// Low-poly people with joints. A rider is one skinned mesh, so one draw call however much it moves; the crowd on the sidewalks is one instanced mesh.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { extend } from './carView.js';
import { box, tint } from './geo.js';
import { lookOf } from './look.js';
import { loadPerson } from './models.js';
import { newPose } from './poses.js';

const at = (g, x, y, z, color) => tint(g.translate(x, y, z), color);
const ball = (r, x, y, z, color, sy = 1, sz = 1) => at(new THREE.SphereGeometry(r, 12, 9).scale(1, sy, sz), x, y, z, color);
const dome = (r, x, y, z, color, sy = 1) => at(new THREE.SphereGeometry(r, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, sy, 1), x, y, z, color);
const tube = (a, b, h, x, y, z, color, flat = 1) => at(new THREE.CylinderGeometry(a, b, h, 12).scale(1, 1, flat), x, y, z, color);
/** A limb from (y1) down to (y0), rounded at both ends. */
const limb = (r, y1, y0, x, z, color, thin = 1) => at(new THREE.CapsuleGeometry(r, y1 - y0, 3, 8).scale(1, 1, thin), x, (y1 + y0) / 2, z, color);
/** Turned on a lathe from [radius, height] pairs, bottom up, then flattened front to back. */
const turned = (rows, color, flat = 0.64, z = 0) => at(new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), 14).scale(1, 1, flat), 0, 0, z, color);
const dark = (c, k) => `#${new THREE.Color(c).multiplyScalar(k).getHexString()}`;

/** Bones and where they turn, in metres on a 1.8 m person facing +z, feet on y = 0. Their left is +x. */
const BONES = [['hips', -1, 0, 0.92], ['chest', 0, 0, 1.0], ['head', 1, 0, 1.47], ['armL', 1, 0.235, 1.37], ['foreL', 3, 0.235, 1.08], ['armR', 1, -0.235, 1.37], ['foreR', 5, -0.235, 1.08], ['legL', 0, 0.105, 0.9], ['shinL', 7, 0.105, 0.49], ['legR', 0, -0.105, 0.9], ['shinR', 9, -0.105, 0.49], ['skirt', 0, 0, 0.94], ['hat', 2, 0, 1.76]];
const HIPS = 0, CHEST = 1, HEAD = 2, ARM = [3, 5], FORE = [4, 6], LEG = [7, 9], SHIN = [8, 10], SKIRT = 11, HAT = 12;

function rigged(l) {
  const { coat, skin, hair, hat, legs } = l, trim = l.trim || dark(coat, 0.55), bare = l.body === 'dress', shoe = '#23222a', parts = [];
  const on = (bone, ...list) => { for (const g of list) { const n = g.attributes.position.count, i = new Uint8Array(n * 4), w = new Float32Array(n * 4); for (let k = 0; k < n; k++) { i[k * 4] = bone; w[k * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(i, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4)); parts.push(g); } };
  // Trunk: hips move with the legs, chest and shoulders with the back.
  on(HIPS, turned([[0.001, 0.8], [0.15, 0.82], [0.205, 0.9], [0.2, 0.99], [0.19, 1.06]], bare || l.body === 'long' ? coat : legs, 0.72));
  on(CHEST, turned([[0.185, 0.96], [0.2, 1.06], [0.235, 1.22], [0.245, 1.33], [0.2, 1.4], [0.08, 1.445], [0.001, 1.45]], coat), limb(0.066, 1.52, 1.42, 0, 0, skin));
  if (l.body === 'jacket') on(CHEST, turned([[0.207, 0.95], [0.212, 1.0], [0.206, 1.03]], trim, 0.68), box(0.1, 0.36, 0.03, 0, 1.24, 0.142, '#f1ede2', 0.8), ...[-1, 1].map((s) => box(0.05, 0.2, 0.03, s * 0.072, 1.33, 0.142, trim)));
  if (l.body === 'long') on(SKIRT, turned([[0.285, 0.5], [0.24, 0.75], [0.212, 0.98]], coat, 0.76)), on(HIPS, turned([[0.222, 0.94], [0.222, 1.0]], trim, 0.76));
  if (l.body === 'dress') { on(SKIRT, turned([[0.33, 0.52], [0.25, 0.76], [0.2, 0.98]], coat, 0.86)); on(CHEST, turned([[0.2, 0.96], [0.204, 1.02]], trim, 0.7)); }
  // Head: a face that reads from across the street.
  on(HEAD, ball(0.155, 0, 1.655, 0, skin, 1.16, 1.04), ball(0.028, 0, 1.635, 0.158, dark(skin, 0.86), 1.1), ...(l.wear.includes('grin') ? [at(new THREE.SphereGeometry(0.056, 14, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.75, 0.6), 0, 1.6, 0.136, '#6e2430'), box(0.092, 0.013, 0.03, 0, 1.594, 0.151, '#fbfaf6')] : [box(0.075, 0.017, 0.02, 0, 1.572, 0.143, '#7c3a34')]), ...[-1, 1].flatMap((s) => [ball(0.034, s * 0.155, 1.65, -0.005, dark(skin, 0.92), 1.3, 0.7), ball(0.024, s * 0.058, 1.685, 0.142, '#fbfaf6', 1.25, 0.6), ball(0.015, s * 0.056, 1.684, 0.156, '#17161c', 1.3, 0.6), box(0.058, 0.015, 0.02, s * 0.058, 1.728, 0.15, dark(hair, 0.8))]));
  const crop = l.wear.includes('mohawk') ? dark(skin, 0.72) : hair; on(HEAD, dome(0.176, 0, 1.69, -0.016, crop, 0.98), ball(0.148, 0, 1.655, -0.045, crop, 1.08));
  if (l.cut === 'bob') on(HEAD, tube(0.175, 0.19, 0.2, 0, 1.59, -0.055, hair, 0.76)); if (l.cut === 'bun' && !hat) on(HEAD, ball(0.08, 0, 1.885, -0.06, hair)); if (l.cut === 'long') on(HEAD, box(0.27, 0.44, 0.09, 0, 1.48, -0.13, hair, 0.85));
  if (hat) {
    const band = dark(hat, 0.5);
    if (l.hatShape === 'cap') on(HEAD, dome(0.188, 0, 1.725, -0.01, hat, 0.88), box(0.24, 0.025, 0.2, 0, 1.74, 0.22, band));
    if (l.hatShape === 'brim') on(HAT, tube(0.33, 0.33, 0.025, 0, 1.76, 0, hat), tube(0.145, 0.187, 0.17, 0, 1.85, 0, hat), tube(0.19, 0.193, 0.05, 0, 1.795, 0, band));
    if (l.hatShape === 'beanie') on(HEAD, dome(0.19, 0, 1.71, -0.01, hat, 1.15), tube(0.195, 0.195, 0.07, 0, 1.74, -0.01, band), ball(0.05, 0, 1.94, -0.01, band));
    if (l.hatShape === 'topper') on(HAT, tube(0.26, 0.26, 0.025, 0, 1.77, 0, hat), tube(0.172, 0.162, 0.27, 0, 1.91, 0, hat), tube(0.168, 0.168, 0.05, 0, 1.81, 0, band));
  }
  const has = (k) => l.wear.includes(k), pair = (make) => [-1, 1].map(make), ring = (r, t, color, x, y, z) => at(new THREE.TorusGeometry(r, t, 6, 16), x, y, z, color);
  if (has('goggles')) on(HEAD, tube(0.181, 0.181, 0.035, 0, 1.775, -0.012, '#1b2a33'), ...pair((s) => at(new THREE.CylinderGeometry(0.05, 0.05, 0.05, 14).rotateX(Math.PI / 2 - 0.2), s * 0.06, 1.78, 0.165, '#1b2a33')), ...pair((s) => at(new THREE.CylinderGeometry(0.038, 0.038, 0.06, 14).rotateX(Math.PI / 2 - 0.2), s * 0.06, 1.78, 0.168, '#8af4ff')));
  if (has('shades')) on(HEAD, ...pair((s) => box(0.092, 0.056, 0.025, s * 0.054, 1.684, 0.168, '#14141a', 0.9)), ...pair((s) => box(0.015, 0.018, 0.17, s * 0.15, 1.695, 0.08, '#14141a')), box(0.05, 0.015, 0.025, 0, 1.7, 0.17, '#14141a'));
  if (has('glasses')) on(HEAD, ...pair((s) => ring(0.043, 0.008, '#2a2420', s * 0.058, 1.683, 0.17)), box(0.035, 0.011, 0.012, 0, 1.688, 0.174, '#2a2420'), ...pair((s) => box(0.01, 0.012, 0.16, s * 0.142, 1.69, 0.085, '#2a2420')));
  if (has('beard')) on(HEAD, ball(0.128, 0, 1.53, 0.052, hair, 0.95, 0.95), box(0.13, 0.026, 0.03, 0, 1.606, 0.158, hair), at(new THREE.SphereGeometry(0.045, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.7, 0.5), 0, 1.584, 0.166, '#7c3a34'));
  if (has('moustache')) on(HEAD, ...pair((s) => at(new THREE.CapsuleGeometry(0.017, 0.055, 3, 8).rotateZ(Math.PI / 2 - s * 0.35), s * 0.042, 1.597, 0.158, hair)));
  if (has('bowtie')) on(CHEST, ...pair((s) => at(new THREE.ConeGeometry(0.042, 0.075, 8).rotateZ(s * Math.PI / 2), s * 0.036, 1.425, 0.14, trim)), ball(0.02, 0, 1.425, 0.146, dark(trim, 0.7)));
  if (has('scarf')) on(CHEST, at(new THREE.TorusGeometry(0.098, 0.04, 8, 16).rotateX(Math.PI / 2), 0, 1.445, 0.004, trim), box(0.075, 0.2, 0.03, 0.07, 1.34, 0.168, trim, 0.9));
  if (has('headset')) on(HEAD, at(new THREE.TorusGeometry(0.196, 0.017, 6, 18, Math.PI), 0, 1.68, -0.01, '#f4f4f0'), ...pair((s) => at(new THREE.CylinderGeometry(0.062, 0.062, 0.05, 14).rotateZ(Math.PI / 2), s * 0.185, 1.66, -0.005, trim)), at(new THREE.CapsuleGeometry(0.009, 0.15, 3, 6).rotateX(Math.PI / 2 - 0.35), 0.165, 1.6, 0.075, '#23252c'), ball(0.022, 0.15, 1.572, 0.152, '#23252c'));
  if (has('mohawk')) on(HEAD, ...[-0.13, -0.075, -0.015, 0.045, 0.1].map((z, k) => at(new THREE.ConeGeometry(0.075, 0.26, 7).scale(0.5, 1, 1).rotateX(z * 4), 0, 1.79 + [0.05, 0.1, 0.12, 0.1, 0.05][k], z * 1.25, hair)));
  [1, -1].forEach((s, i) => {
    const x = s * 0.235, h = s * 0.105, sleeve = bare ? skin : coat, cloth = bare ? skin : legs;
    on(ARM[i], limb(0.056, 1.36, 1.1, x, 0, coat)); on(FORE[i], limb(0.047, 1.08, 0.88, x, 0, sleeve), ball(0.05, x, 0.8, 0.005, skin, 1.25, 0.8), limb(0.016, 0.83, 0.79, x - s * 0.02, 0.05, skin));
    on(LEG[i], limb(0.082, 0.88, 0.52, h, 0, cloth, 0.95)); on(SHIN[i], limb(0.064, 0.49, 0.14, h, 0, cloth), limb(0.056, 0.1, 0.03, h, 0.02, shoe), at(new THREE.CapsuleGeometry(0.056, 0.15, 3, 8).rotateX(Math.PI / 2).scale(1, 0.85, 1), h, 0.05, 0.06, shoe));
  });
  if (l.bag) on(FORE[1], box(0.09, 0.22, 0.32, -0.24, 0.62, 0.01, trim), box(0.03, 0.11, 0.05, -0.24, 0.77, 0.01, trim));
  return mergeGeometries(parts);
}

const cache = new Map(), MAT = new THREE.MeshLambertMaterial({ vertexColors: true }), AROUND = new THREE.Sphere(new THREE.Vector3(0, 1.1, 0), 1.5);
/** What a street person is drawn at: a touch larger than life, to read from a moving cab. In the cab they are life-size. */
export const STREET = 1.22, SEATED = 0.82;

/** Someone with joints. `set(pose)` moves them; see poses.js. */
export class Person {
  /** @param slot a model to wear (models.js). They start out in the built-in shape and change into it when it arrives, in whatever pose they are in. */
  constructor(who, slot = null) {
    const key = who?.id || 'rider'; if (!cache.has(key)) { const l = lookOf(who); cache.set(key, { l, geo: rigged(l) }); }
    const { l, geo } = cache.get(key), bones = BONES.map(([name, up, x, y]) => { const b = new THREE.Bone(); b.name = name; const p = up < 0 ? [0, 0, 0] : BONES[up]; b.position.set(x - (up < 0 ? 0 : p[2]), y - (up < 0 ? 0 : p[3]), 0); return b; });
    BONES.forEach(([, up], i) => { if (up >= 0) bones[up].add(bones[i]); });
    this.who = who; this.size = l.size; this.bones = bones; this.pose = newPose(); this.phase = 0; this.group = new THREE.Group();
    const m = this.mesh = new THREE.SkinnedMesh(geo, MAT); m.castShadow = true; m.boundingSphere = AROUND.clone(); m.add(bones[HIPS]); this.group.add(m); this.group.updateMatrixWorld(true); m.bind(new THREE.Skeleton(bones), m.matrixWorld); this.hip = 0.92; this.scale(STREET);
    if (slot) loadPerson(slot).then((model) => { if (model && !this.gone) this.wear(model); });
  }
  /** Same person, same place, someone else's body. */
  wear(model) {
    const old = this.mesh, was = this.hip, m = model.mesh(); m.mesh.castShadow = old.castShadow; m.mesh.boundingSphere = AROUND.clone(); this.model = m; this.mesh = m.mesh; this.group.add(m.mesh); old.removeFromParent(); old.skeleton.dispose();
    this.hip = model.hip; this.over = model.over; if (this.sat !== undefined && this.group.position.y === this.sat - was * this.group.scale.x) this.group.position.y = this.sat - this.hip * this.group.scale.x; this.set();
  }
  shadow(on) { this.mesh.castShadow = on; }
  scale(k) { this.group.scale.setScalar(k * this.size); return this; }
  set(p = this.pose) {
    if (this.model) { this.model.set(p); return this; }
    const b = this.bones; b[HIPS].position.y = 0.92 + p.y; b[HIPS].rotation.set(p.pitch, 0, -p.roll); b[CHEST].rotation.set(p.bend, p.twist, -p.side); b[HEAD].rotation.set(p.nod, p.look, -p.tilt, 'YXZ');
    b[ARM[0]].rotation.set(-p.armL, 0, p.outL); b[ARM[1]].rotation.set(-p.armR, 0, -p.outR); b[FORE[0]].rotation.x = -p.elbowL; b[FORE[1]].rotation.x = -p.elbowR;
    b[LEG[0]].rotation.x = -p.hipL; b[LEG[1]].rotation.x = -p.hipR; b[SHIN[0]].rotation.x = p.kneeL; b[SHIN[1]].rotation.x = p.kneeR;
    b[SKIRT].rotation.x = -(p.hipL + p.hipR) * 0.45; b[SKIRT].scale.z = 1 + Math.abs(p.hipL - p.hipR) * 0.4; return this;
  }
  /** Tall hats come off in the cab. */
  hat(on) { if (!this.model) this.bones[HAT].scale.setScalar(on ? 1 : 0.001); }
  dispose() { this.gone = true; this.group.removeFromParent(); this.mesh.skeleton.dispose(); }
}

/** Sidewalk crowd: one shape, one draw call. Legs, knees and arms swing on the graphics card; colours come per person.
 *  aux.x is the part (0 body, 1 left leg, 2 right leg, 3 left arm, 4 right arm), aux.y whose colour it takes (0 shirt, 1 skin, 2 hair, 3 legs, 4 its own). */
function crowdGeo() {
  const parts = [], W = '#ffffff', add = (part, tone, ...list) => { for (const g of list) { const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = part; a[i * 2 + 1] = tone; } g.setAttribute('aux', new THREE.BufferAttribute(a, 2)); parts.push(g); } };
  const small = (r, x, y, z, c = W, sy = 1) => at(new THREE.SphereGeometry(r, 7, 5).scale(1, sy, 1), x, y, z, c), rod = (r, y1, y0, x) => at(new THREE.CapsuleGeometry(r, y1 - y0, 1, 5), x, (y1 + y0) / 2, 0, W);
  add(0, 0, at(new THREE.LatheGeometry([[0.001, 0.84], [0.19, 0.86], [0.2, 1.05], [0.245, 1.32], [0.2, 1.4], [0.07, 1.45]].map(([r, y]) => new THREE.Vector2(r, y)), 8).scale(1, 1, 0.64), 0, 0, 0, W));
  add(0, 1, small(0.16, 0, 1.64, 0, W, 1.14), rod(0.06, 1.5, 1.42, 0)); add(0, 2, at(new THREE.SphereGeometry(0.18, 8, 3, 0, Math.PI * 2, 0, Math.PI / 2), 0, 1.68, -0.018, W), small(0.15, 0, 1.63, -0.05, W, 1.06)); add(0, 4, ...[-1, 1].map((s) => box(0.03, 0.045, 0.02, s * 0.058, 1.68, 0.152, '#1b1a20')));
  [1, -1].forEach((s, i) => { add(1 + i, 3, rod(0.08, 0.86, 0.5, s * 0.105), rod(0.066, 0.48, 0.12, s * 0.105)); add(1 + i, 4, box(0.12, 0.1, 0.27, s * 0.105, 0.05, 0.05, '#26242b')); add(3 + i, 0, rod(0.056, 1.35, 1.1, s * 0.24)); add(3 + i, 1, rod(0.045, 1.06, 0.88, s * 0.24), small(0.055, s * 0.24, 0.8, 0)); });
  return mergeGeometries(parts);
}
const SWING = `
  attribute vec2 aux; attribute vec2 aWalk; attribute vec3 aSkin, aHair, aLegs;
  vec3 turn(vec3 p, float y, float a) { float c = cos(a), s = sin(a); p.y -= y; p.yz = mat2(c, s, -s, c) * p.yz; p.y += y; return p; }
  /* aWalk: how far through a stride, and how far into a dive */
  vec3 stride(vec3 p, float lever) {
    if (aux.x < .5) return p; bool right = mod(aux.x, 2.) < .5; float f = aWalk.x + (right ? 3.14159 : 0.), s = sin(f), calm = 1. - aWalk.y;
    if (aux.x < 2.5) { if (position.y < .49) p = turn(p, .49 * lever, max(0., cos(f)) * .8 * calm); return turn(p, .88 * lever, -s * .55 * calm); }
    if (position.y < 1.07) p = turn(p, 1.08 * lever, -.35); return turn(p, 1.36 * lever, s * .45 * calm - aWalk.y * 2.8);
  }`;
export function crowd(count, light) {
  const strides = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${SWING}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = stride(objectNormal, 0.);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = stride(transformed, 1.);').replace('#include <color_vertex>', 'vColor = color * (aux.y < .5 ? instanceColor : aux.y < 1.5 ? aSkin : aux.y < 2.5 ? aHair : aux.y < 3.5 ? aLegs : vec3(1.));'); };
  const geo = crowdGeo(), mat = new THREE.MeshLambertMaterial({ vertexColors: true }), per = (k, n, use = THREE.StaticDrawUsage) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(count * n), n).setUsage(use); geo.setAttribute(k, a); return a; };
  const walk = per('aWalk', 2, THREE.DynamicDrawUsage), tones = [per('aSkin', 3), per('aHair', 3), per('aLegs', 3)]; if (light) light.light(mat, 12); extend(mat, 'crowd', strides);
  const mesh = new THREE.InstancedMesh(geo, mat, count); mesh.castShadow = true; mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.customDepthMaterial = extend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), 'crowd', strides);
  return { mesh, walk, tones };
}
