// A made-up rigged person for testing import-models.py: arms straight out, in centimetres, lying the way exporters like (z up), every bone's axes twisted, fingers included.
// node tests/rigged-fixture.mjs out.glb
import { deflateSync } from 'node:zlib'
import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0) } return ~c >>> 0 }
function png(colors, size = 64) {
  const chunk = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b }
  const h = Buffer.alloc(13); h.writeUInt32BE(size, 0); h.writeUInt32BE(size, 4); h.set([8, 2], 8); const rows = Buffer.alloc(size * (1 + size * 3))
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) rows.set(colors[Math.floor(x / size * colors.length)], y * (1 + size * 3) + 1 + x * 3)
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', h), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))])
}
const COAT = 0, SKIN = 1, LEGS = 2, HAIR = 3, PALETTE = [[214, 70, 60], [226, 170, 130], [50, 60, 90], [60, 35, 25]]
// name, parent, x y z in metres facing +z, left is +x
const J = [['Hips', -1, 0, .95, 0], ['Spine02', 0, 0, 1.05, 0], ['Spine01', 1, 0, 1.18, 0], ['Spine', 2, 0, 1.3, 0], ['neck', 3, 0, 1.45, 0], ['Head', 4, 0, 1.53, 0], ['head_end', 5, 0, 1.8, 0]]
for (const [s, k] of [['Left', 1], ['Right', -1]]) {
  const at = J.length; J.push([`${s}Shoulder`, 3, k * .07, 1.4, 0], [`${s}Arm`, at, k * .18, 1.4, 0], [`${s}ForeArm`, at + 1, k * .44, 1.4, 0], [`${s}Hand`, at + 2, k * .68, 1.4, 0], [`${s}HandIndex1`, at + 3, k * .77, 1.4, .02],
    [`${s}UpLeg`, 0, k * .1, .9, 0], [`${s}Leg`, at + 5, k * .12, .5, 0], [`${s}Foot`, at + 6, k * .13, .09, 0], [`${s}ToeBase`, at + 7, k * .13, .03, .13])
}
const find = (n) => J.findIndex((j) => j[0] === n)

export function rigged({ rename = (n) => n, unit = 100, zUp = true } = {}) {
  const P = [], N = [], T = [], B = [], W = [], I = []
  /** A tube between two joints; the skin near its start is shared with the joint before it. */
  const tube = (a, b, r0, r1, color, squash = 1) => {
    const A = J[a].slice(2), E = J[b].slice(2), d = E.map((v, i) => v - A[i]), l = Math.hypot(...d), u = d.map((v) => v / l), s = Math.abs(u[1]) > .9 ? [1, 0, 0] : [0, 1, 0], c = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]], q = Math.hypot(...c), v = c.map((x) => x / q), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], base = P.length / 3, n = 16, m = 14
    for (let i = 0; i <= m; i++) for (let k = 0; k <= n; k++) {
      const t = i / m, g = (k / n) * Math.PI * 2, r = (r0 + (r1 - r0) * t) * Math.sqrt(Math.max(.02, 1 - (2 * t - 1) ** 8)), o = v.map((x, j) => (x * Math.cos(g) + w[j] * Math.sin(g)) * (j === 2 ? squash : 1)), share = J[a][1] >= 0 ? Math.max(0, .5 - t * 3) : 0
      P.push(...A.map((x, j) => x + d[j] * t + o[j] * r)); N.push(...o); T.push((color + .5) / 4, .5); B.push(a, Math.max(0, J[a][1]), 0, 0); W.push(1 - share, share, 0, 0)
    }
    for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) { const x = base + i * (n + 1) + k; I.push(x, x + 1, x + n + 1, x + 1, x + n + 2, x + n + 1) }
  }
  tube(0, 1, .17, .17, LEGS, .7); tube(1, 3, .18, .2, COAT, .7); tube(3, 4, .2, .08, COAT, .7); tube(4, 5, .06, .06, SKIN); tube(5, 6, .12, .1, SKIN); tube(6, 5, .125, .06, HAIR)
  for (const s of ['Left', 'Right']) { const f = (n) => find(s + n); tube(f('Shoulder'), f('Arm'), .08, .075, COAT); tube(f('Arm'), f('ForeArm'), .07, .055, COAT); tube(f('ForeArm'), f('Hand'), .055, .04, COAT); tube(f('Hand'), f('HandIndex1'), .045, .035, SKIN); tube(f('UpLeg'), f('Leg'), .09, .07, LEGS); tube(f('Leg'), f('Foot'), .07, .05, LEGS); tube(f('Foot'), f('ToeBase'), .06, .05, HAIR) }
  const out = (v, k) => { const [x, y, z] = [v[k], v[k + 1], v[k + 2]]; return zUp ? [x, -z, y] : [x, y, z] }, flat = (v, s) => { const r = []; for (let k = 0; k < v.length; k += 3) r.push(...out(v, k).map((x) => x * s)); return r }
  // World matrix of each joint: a rotation of its own, then where it is. Column by column.
  const at = J.map((j, i) => { const a = i * 1.3 + .4, c = Math.cos(a), s = Math.sin(a); return { r: [c, s, 0, -s, c, 0, 0, 0, 1], p: out(j.slice(2), 0).map((x) => x * unit) } }), dot = (r, k, v) => r[k * 3] * v[0] + r[k * 3 + 1] * v[1] + r[k * 3 + 2] * v[2]
  const inverse = ({ r, p }) => [r[0], r[3], r[6], 0, r[1], r[4], r[7], 0, r[2], r[5], r[8], 0, -dot(r, 0, p), -dot(r, 1, p), -dot(r, 2, p), 1]
  const nodes = J.map((j, i) => { const me = at[i], up = j[1] < 0 ? { r: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] } : at[j[1]], col = (k) => [0, 1, 2].map((n) => dot(up.r, n, me.r.slice(k * 3, k * 3 + 3))), d = me.p.map((x, n) => x - up.p[n]); const kids = J.flatMap((o, n) => (o[1] === i ? [n] : [])); return { name: rename(j[0]), matrix: [...col(0), 0, ...col(1), 0, ...col(2), 0, ...[0, 1, 2].map((n) => dot(up.r, n, d)), 1], ...(kids.length ? { children: kids } : {}) } })
  const n = P.length / 3, parts = [[Float32Array.from(flat(P, unit)), 5126, 'VEC3', n], [Float32Array.from(flat(N, 1)), 5126, 'VEC3', n], [Float32Array.from(T), 5126, 'VEC2', n], [Uint8Array.from(B), 5121, 'VEC4', n], [Float32Array.from(W), 5126, 'VEC4', n], [Uint16Array.from(I), 5123, 'SCALAR', I.length], [Float32Array.from(at.flatMap(inverse)), 5126, 'MAT4', J.length]], views = [], chunks = []; let size = 0
  const add = (b) => { views.push({ buffer: 0, byteOffset: size, byteLength: b.length }); const pad = Buffer.alloc((4 - (b.length % 4)) % 4); chunks.push(b, pad); size += b.length + pad.length }
  for (const [a] of parts) add(Buffer.from(a.buffer)); add(png(PALETTE)); const x = parts[0][0], lim = (f) => [0, 1, 2].map((k) => { let m = x[k]; for (let i = k; i < x.length; i += 3) m = f(m, x[i]); return m })
  const doc = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0, J.length] }], nodes: [...nodes, { name: 'body', mesh: 0, skin: 0 }], skins: [{ joints: J.map((_, i) => i), inverseBindMatrices: 6 }], meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2, JOINTS_0: 3, WEIGHTS_0: 4 }, indices: 5, material: 0 }] }], materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }], textures: [{ source: 0 }], images: [{ mimeType: 'image/png', bufferView: 7 }], buffers: [{ byteLength: size }], bufferViews: views, accessors: parts.map(([, componentType, type, count], i) => ({ bufferView: i, componentType, type, count, ...(i ? {} : { min: lim(Math.min), max: lim(Math.max) }) })) }
  let head = Buffer.from(JSON.stringify(doc)); head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]); const u = (...v) => { const b = Buffer.alloc(v.length * 4); v.forEach((k, i) => b.writeUInt32LE(k, i * 4)); return b }
  return Buffer.concat([u(0x46546c67, 2, 28 + head.length + size, head.length, 0x4e4f534a), head, u(size, 0x4e4942), ...chunks])
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) writeFileSync(process.argv[2], rigged())
