// Loads models. The shipped ones are GLBs written as base64 text (tools/build-models.py, tools/import-models.py), because repo snapshots carry text only.
// Cabs and people are optional: assets/models/index.json lists the ones there are, with their measurements. One that isn't listed is never asked for.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const DIR = 'assets/models/', TEXT = '.b64.txt';
/** The PC files that have a small text version. Content may name the original, the text file or the short name. */
const SHIPPED = { 'SM_Cab_Yellow.glb': 'cab-yellow', 'SM_RRR_Arrow_Wood.glb': 'arrow-wood', 'SM_RRR_Arrow_Neon.glb': 'arrow-neon', 'SM_RRR_Arrow_Tokyo.glb': 'arrow-tokyo', 'SM_RRR_FareMarker.glb': 'fare-marker' };
export function modelUrl(name) {
  if (LISTED.test(name)) return `${DIR}${name}.glb${TEXT}`; const short = SHIPPED[name.split('/').pop()] || (Object.values(SHIPPED).includes(name) ? name : null);
  return short ? `${DIR}${short}.glb${TEXT}` : name;
}
const LISTED = /^(cab|pax|driver)-[a-z0-9]+$/;
export function decode(text) { const s = atob(text.trim()), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }

const cache = new Map();
/** Resolves to a fresh copy of the scene; geometry, materials and textures are shared. Rejects if it can't be had. */
export const loadModel = async (name) => (await loadModelOnce(name)).clone(true);
/** The original, for those who make their own copies. */
function loadModelOnce(name) {
  const url = modelUrl(name); if (!cache.has(url)) { const p = fetchModel(url); cache.set(url, p); p.catch(() => cache.delete(url)); } return cache.get(url);
}
async function fetchModel(url) {
  const loader = new GLTFLoader(); if (!url.endsWith(TEXT)) return (await loader.loadAsync(url)).scene;
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} for ${url}`);
  return (await loader.parseAsync(decode(await r.text()), '')).scene;
}

/** Slot of a model the content names: ('cab', '4x4') is cab-4x4, ('pax', 'HighRoller') is pax-highroller, ('driver', 'Pippa') is driver-pippa. Null if it isn't a name. */
export const slotOf = (kind, name) => { const s = `${kind}-${String(name ?? '').toLowerCase()}`; return LISTED.test(s) ? s : null; };
let listing = null;
/** The rows of index.json by slot; empty if there is none. Never rejects. */
export const listed = () => (listing ||= readList());
async function readList() {
  try { const r = await fetch(`${DIR}index.json`); if (!r.ok) throw new Error(r.status); const { models } = await r.json(); return Object.fromEntries(Object.entries(models || {}).filter(([k, v]) => LISTED.test(k) && v && typeof v === 'object')); }
  catch (e) { console.info(`[fare-frenzy] no list of models (${e.message}), using the built-in shapes`); return {}; }
}
/** Its measurements, or null if that model has not been delivered. */
export async function modelRow(slot) { const all = await listed(); return slot && Object.hasOwn(all, slot) ? all[slot] : null; }

/** Joints a person model has, as import-models.py names them, with what each hangs from and where it points when the arms and legs hang down. */
const HANG = { armL: ['chest', 'foreL'], armR: ['chest', 'foreR'], foreL: ['armL', 'handL'], foreR: ['armR', 'handR'], legL: ['hips', 'shinL'], legR: ['hips', 'shinR'], shinL: ['legL', 'footL'], shinR: ['legR', 'footR'] };
const DOWN = new THREE.Vector3(0, -1, 0), E = new THREE.Euler(), Q = new THREE.Quaternion();
/** One shared body; `mesh()` hands out a new pair of { mesh, set } that wears it. */
export class PersonModel {
  /** @param skin the loaded SkinnedMesh  @param row its row in index.json */
  constructor(skin, row) {
    const { bones, boneInverses } = skin.skeleton; this.geometry = skin.geometry; this.inverses = boneInverses; this.hip = row.hip; this.over = row.height - row.hip; this.joints = bones.map((b) => ({ name: b.name, up: bones.indexOf(b.parent), at: b.position.clone() }));
    this.material = new THREE.MeshLambertMaterial({ map: skin.material.map, vertexColors: !!skin.geometry.attributes.color });      // lit like everyone else in the street
    // Models are built with their arms out. `rest` turns each limb to hang, which is where poses.js starts counting.
    const where = Object.fromEntries(Object.entries(row.ends || {}).map(([k, v]) => [k, new THREE.Vector3(...v)])); for (const b of bones) { const v = where[b.name] = b.position.clone(); for (let u = b.parent; u?.isBone; u = u.parent) v.add(u.position); }   // from the bones, which stand unturned: the bind matrices also hold the scale the corners are packed at
    for (const k of ['hips', 'chest', 'head', ...Object.keys(HANG)]) if (!bones.some((b) => b.name === k)) throw new Error(`no joint ${k}`);
    this.rest = {}; for (const [k, [, tip]] of Object.entries(HANG)) this.rest[k] = new THREE.Quaternion().setFromUnitVectors(where[tip].clone().sub(where[k]).normalize(), DOWN);
    this.undo = Object.fromEntries(Object.entries(this.rest).map(([k, q]) => [k, q.clone().invert()]));
  }
  mesh() {
    const bones = this.joints.map((j) => { const b = new THREE.Bone(); b.name = j.name; b.position.copy(j.at); return b; }), at = Object.fromEntries(bones.map((b) => [b.name, b])); this.joints.forEach((j, i) => { if (j.up >= 0) bones[j.up].add(bones[i]); });
    const mesh = new THREE.SkinnedMesh(this.geometry, this.material); mesh.add(...bones.filter((b) => !b.parent)); mesh.bind(new THREE.Skeleton(bones, this.inverses), new THREE.Matrix4());
    const high = at.hips.position.y, turn = (k, x, y, z, order = 'XYZ') => { const q = at[k].quaternion.setFromEuler(E.set(x, y, z, order)), up = HANG[k]?.[0]; if (!up) return; q.multiply(this.rest[k]); if (this.undo[up]) q.premultiply(Q.copy(this.undo[up])); };
    const set = (p) => {
      at.hips.position.y = high + p.y; turn('hips', p.pitch, 0, -p.roll); turn('chest', p.bend, p.twist, -p.side); turn('head', p.nod, p.look, -p.tilt, 'YXZ');
      turn('armL', -p.armL, 0, p.outL); turn('armR', -p.armR, 0, -p.outR); turn('foreL', -p.elbowL, 0, 0); turn('foreR', -p.elbowR, 0, 0); turn('legL', -p.hipL, 0, 0); turn('legR', -p.hipR, 0, 0); turn('shinL', p.kneeL, 0, 0); turn('shinR', p.kneeR, 0, 0);
    };
    return { mesh, set };
  }
}
const people = new Map();
/** Resolves to a PersonModel, or null if there is none or it is broken; says so once. Never rejects. */
export function loadPerson(slot) {
  if (!people.has(slot)) people.set(slot, (async () => {
    const row = await modelRow(slot); if (!row) return null; let skin = null; (await loadModelOnce(slot)).traverse((o) => { if (o.isSkinnedMesh) skin ||= o; }); if (!skin) throw new Error('no skeleton'); return new PersonModel(skin, row);
  })().catch((e) => { console.warn(`[fare-frenzy] ${slot} could not be used, keeping the built-in people: ${e.message}`); return null; }));
  return people.get(slot);
}
