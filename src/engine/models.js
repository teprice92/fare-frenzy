// Loads models. The shipped ones are GLBs written as base64 text (tools/build-models.py), because repo snapshots carry text only.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const DIR = 'assets/models/', TEXT = '.b64.txt';
/** The PC files that have a small text version. Content may name the original, the text file or the short name. */
const SHIPPED = { 'SM_Cab_Yellow.glb': 'cab-yellow', 'SM_RRR_Arrow_Wood.glb': 'arrow-wood', 'SM_RRR_Arrow_Neon.glb': 'arrow-neon', 'SM_RRR_Arrow_Tokyo.glb': 'arrow-tokyo', 'SM_RRR_FareMarker.glb': 'fare-marker' };
export function modelUrl(name) {
  const short = SHIPPED[name.split('/').pop()] || (Object.values(SHIPPED).includes(name) ? name : null);
  return short ? `${DIR}${short}.glb${TEXT}` : name;
}
export function decode(text) { const s = atob(text.trim()), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a.buffer; }

const cache = new Map();
/** Resolves to a fresh copy of the scene; geometry, materials and textures are shared. Rejects if it can't be had. */
export async function loadModel(name) {
  const url = modelUrl(name);
  if (!cache.has(url)) { const p = fetchModel(url); cache.set(url, p); p.catch(() => cache.delete(url)); }
  return (await cache.get(url)).clone(true);
}
async function fetchModel(url) {
  const loader = new GLTFLoader(); if (!url.endsWith(TEXT)) return (await loader.loadAsync(url)).scene;
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} for ${url}`);
  return (await loader.parseAsync(decode(await r.text()), '')).scene;
}
