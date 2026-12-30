// Fewer triangles, same look. Called by import-models.py: node simplify.mjs <folder>, which holds job.json and raw little-endian arrays.
// job: { stride, weights, target } for positions.f32 (xyz), attributes.f32 (`stride` numbers per vertex) indices.u32 and held.u8 (1 for a vertex that must stay). Writes out.u32.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MeshoptSimplifier } from './vendor/meshopt_simplifier.mjs';

const dir = process.argv[2], raw = (f, T) => { const b = readFileSync(join(dir, f)); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const { stride, weights, target } = JSON.parse(readFileSync(join(dir, 'job.json'), 'utf8')), P = raw('positions.f32', Float32Array), A = raw('attributes.f32', Float32Array), I = raw('indices.u32', Uint32Array), held = raw('held.u8', Uint8Array), lock = held.includes(1) ? held : null;
await MeshoptSimplifier.ready;
// Generated meshes are full of picture seams and loose crumbs, which hold the count up. If the careful pass stops well short, let it cross seams, then drop crumbs.
let out = I, error = 0;
for (const [limit, flags] of [[0.05, []], [0.05, ['Permissive']], [0.03, ['Permissive', 'Prune']], [0.15, ['Permissive']]]) {
  const [got, e] = MeshoptSimplifier.simplifyWithAttributes(I, P, 3, A, stride, weights, lock, target * 3, limit, flags);
  if (got.length >= target * 1.5 && got.length < out.length) { out = got; error = e; } if (out.length <= target * 3 * 1.1) break;
}
writeFileSync(join(dir, 'out.u32'), Buffer.from(out.buffer, out.byteOffset, out.byteLength)); console.log(error.toFixed(4));
