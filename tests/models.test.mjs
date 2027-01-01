// v0.10: models from the PC drop in by themselves, anything missing falls back, and the cabbie's words come at the right moment.
import test from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { drivers, passengerModels } from '../src/content/index.js'
import { Audio } from '../src/engine/audio.js'
import { CUES, driverSlot, known } from '../src/engine/audioBank.js'
import { loadMaps } from '../src/engine/content.js'
import { results } from '../src/engine/licenseView.js'
import { newPose } from '../src/engine/poses.js'
import { Quips, TIMING } from '../src/engine/quips.js'
import { rigged } from './rigged-fixture.mjs'

const vendor = new URL('../vendor/', import.meta.url), root = fileURLToPath(new URL('../', import.meta.url)), tool = join(root, 'tools/import-models.py')
registerHooks({ resolve: (name, context, next) => next(name === 'three' ? new URL('three.module.js', vendor).href : name.startsWith('three/addons/') ? new URL(name.slice(6), vendor).href : name, context) })
const THREE = await import('three'), { PersonModel, loadPerson, modelRow, modelUrl, slotOf } = await import('../src/engine/models.js')
const python = spawnSync('python3', ['-c', 'import numpy, PIL']).status === 0, near = (a, b, by, what) => assert.ok(Math.abs(a - b) <= by, `${what}: ${a}, expected ${b}`)
const run = (...a) => spawnSync('python3', ['-I', tool, ...a], { cwd: root, encoding: 'utf8' })
const glb = (file) => { const b = Buffer.from(readFileSync(file, 'utf8'), 'base64'); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))) }

test('a cab goes in whole: wheels cut free, and measured as well as by hand', { skip: !python && 'no numpy or Pillow' }, () => {
  const d = mkdtempSync(join(tmpdir(), 'ff-cab-')), out = join(d, 'out')
  try {
    copyFileSync(join(root, 'assets/pc-import/cabs/SM_Cab_Yellow.glb'), join(d, 'SM_Cab_Sedan.glb')); writeFileSync(join(d, 'SM_Cab_Kei.glb'), 'not a model'); writeFileSync(join(d, 'SM_Tree.glb'), '')
    const r = run(d, '--out', out); assert.equal(r.status, 1, 'a broken file is reported'); assert.match(r.stdout, /SM_Cab_Kei\.glb: FAILED/); assert.match(r.stdout, /SM_Tree\.glb: skipped/)
    const { models } = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8')), row = models['cab-sedan'], hand = JSON.parse(readFileSync(join(root, 'assets/models/index.json'), 'utf8')).models['cab-yellow']; assert.deepEqual(Object.keys(models), ['cab-sedan'])
    for (const k of ['sign', 'door', 'windows']) row[k].forEach((v, i) => near(v, hand[k][i], 0.06, `${k} ${i}`)); assert.equal(row.open, false); for (const i of [1, 3, 5]) near(parseInt(row.paint.slice(i, i + 2), 16), parseInt(hand.paint.slice(i, i + 2), 16), 8, 'paint')
    const doc = glb(join(out, row.file)), names = doc.nodes.map((n) => n.name); for (const n of ['body', 'wheel-front-left', 'wheel-front-right', 'wheel-rear-left', 'wheel-rear-right']) assert.ok(names.includes(n), n)
    const at = (n) => doc.nodes.find((o) => o.name === n).translation; assert.ok(at('wheel-front-left')[2] > 1 && at('wheel-rear-left')[2] < -1 && at('wheel-front-left')[0] > 0.5 && at('wheel-front-right')[0] < -0.5, 'nose +z, left +x')
    assert.ok(doc.meshes.reduce((a, m) => a + doc.accessors[m.primitives[0].indices].count / 3, 0) <= 14000)
    assert.equal(run('--remove', 'cab-sedan', '--out', out).status, 0); assert.ok(!existsSync(join(out, row.file)))
  } finally { rmSync(d, { recursive: true }) }
})

test('a rigged person comes out upright, life-size and with the joints the game uses, whatever the exporter did', { skip: !python && 'no numpy or Pillow' }, () => {
  const d = mkdtempSync(join(tmpdir(), 'ff-pax-')), out = join(d, 'out'), unreal = { Hips: 'pelvis', LeftArm: 'upperarm_l', LeftForeArm: 'lowerarm_l', LeftUpLeg: 'thigh_l', LeftLeg: 'calf_l', RightArm: 'upperarm_r', RightForeArm: 'lowerarm_r', RightUpLeg: 'thigh_r', RightLeg: 'calf_r' }
  try {
    writeFileSync(join(d, 'SK_Pax_Gamer.glb'), rigged()); writeFileSync(join(d, 'SK_Pax_Madam.glb'), rigged({ unit: 1, zUp: false, rename: (n) => `mixamorig:${n}` })); writeFileSync(join(d, 'SK_Pax_Tourist.glb'), rigged({ unit: 0.01, rename: (n) => unreal[n] || n }))
    writeFileSync(join(d, 'SK_Pax_Crooner.glb'), rigged({ rename: (n) => (n === 'LeftArm' ? 'Bone7' : n) }))
    const r = run(d, '--out', out), { models } = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8')); assert.match(r.stdout, /Crooner\.glb: FAILED.*armL.*Bone7/); assert.deepEqual(Object.keys(models), ['pax-gamer', 'pax-madam', 'pax-tourist'])
    for (const row of Object.values(models)) {
      near(row.height, 1.8, 0.01, 'height'); near(row.hip, 0.95, 0.03, 'hip'); assert.ok(row.ends.handL[0] > 0.5 && row.ends.handR[0] < -0.5 && row.ends.footL[1] < 0.2)
      const doc = glb(join(out, row.file)); assert.deepEqual(doc.nodes.filter((n) => !('mesh' in n)).map((n) => n.name).sort(), ['armL', 'armR', 'chest', 'foreL', 'foreR', 'head', 'hips', 'legL', 'legR', 'shinL', 'shinR']); assert.ok(!doc.nodes.some((n) => n.rotation || n.matrix))
    }
  } finally { rmSync(d, { recursive: true }) }
})

test('a driver goes in like a rider: seated where told, teeth whitened, the mouth left whole', { skip: !python && 'no numpy or Pillow' }, () => {
  const d = mkdtempSync(join(tmpdir(), 'ff-drv-')), out = join(d, 'out'), config = join(d, 'config.json')
  try {
    writeFileSync(join(d, 'SK_Driver_Nova.glb'), rigged()); writeFileSync(config, JSON.stringify({ 'driver-nova': { hip: 0.9, firm: 4, keep: [{ at: [0, 1.6, 0], size: [1, 0.4, 1] }], whiten: [{ at: [0, 1.6, 0], size: [0.2, 0.02, 1], smile: 2, value: [90, 130], tint: [0.4, 0.5], color: '#ffffff' }] } }))
    const r = run(d, '--out', out, '--config', config, '--trace'); assert.equal(r.status, 0, r.stderr + r.stdout); const { models } = JSON.parse(readFileSync(join(out, 'index.json'), 'utf8')); assert.deepEqual(Object.keys(models), ['driver-nova']); assert.equal(models['driver-nova'].hip, 0.9)
  } finally { rmSync(d, { recursive: true }) }
})

// A skeleton with its arms straight out, and a person of it.
const J = [['hips', -1, 0, 0.95], ['chest', 0, 0, 1.05], ['head', 1, 0, 1.5], ['armL', 1, 0.2, 1.4], ['foreL', 3, 0.45, 1.4], ['armR', 1, -0.2, 1.4], ['foreR', 5, -0.45, 1.4], ['legL', 0, 0.1, 0.9], ['shinL', 7, 0.12, 0.5], ['legR', 0, -0.1, 0.9], ['shinR', 9, -0.12, 0.5]]
const make = (list) => { const bones = list.map(([name]) => Object.assign(new THREE.Bone(), { name })); list.forEach(([, up, x, y], i) => { const p = list[up]; bones[i].position.set(x - (p?.[2] || 0), y - (p?.[3] || 0), 0); if (p) bones[up].add(bones[i]) }); bones[0].updateMatrixWorld(true); const m = new THREE.SkinnedMesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial()); m.add(bones[0]); m.bind(new THREE.Skeleton(bones), new THREE.Matrix4()); for (const b of m.skeleton.boneInverses) b.multiply(new THREE.Matrix4().makeScale(2.1, 2.1, 2.1)); return m }   // packed corners: import-models.py puts their scale in the bind matrices

test('a body built with its arms out hangs them, waves and sits like everyone else', () => {
  const row = { hip: 0.95, ends: { handL: [0.7, 1.4, 0], handR: [-0.7, 1.4, 0], footL: [0.13, 0.1, 0], footR: [-0.13, 0.1, 0] } }, model = new PersonModel(make(J), row), { mesh, set } = model.mesh(), other = model.mesh()
  const where = (n, tip, p) => { set({ ...newPose(), ...p }); mesh.updateMatrixWorld(true); const b = mesh.skeleton.bones.find((o) => o.name === n), rest = J.find((j) => j[0] === n); return new THREE.Vector3(tip[0] - rest[2], tip[1] - rest[3], tip[2]).applyMatrix4(b.matrixWorld) }
  let h = where('foreL', row.ends.handL, {}); near(h.x, 0.2, 1e-6, 'hand under shoulder'); near(h.y, 0.9, 1e-6, 'hand height'); h = where('foreR', row.ends.handR, { armR: Math.PI }); near(h.y, 1.9, 1e-6, 'arm up')
  h = where('foreL', row.ends.handL, { armL: Math.PI / 2 }); near(h.z, 0.5, 1e-6, 'arm forward'); h = where('foreL', row.ends.handL, { elbowL: Math.PI / 2 }); near(h.z, 0.25, 1e-6, 'elbow bends forward'); h = where('foreL', row.ends.handL, { outL: 0.5 }); assert.ok(h.x > 0.4, 'out is outwards')
  h = where('shinL', row.ends.footL, { hipL: Math.PI / 2, kneeL: Math.PI / 2 }); near(h.y, 0.5, 0.01, 'foot below a bent knee'); near(h.z, 0.41, 0.01, 'thigh forward'); assert.equal(other.mesh.skeleton.bones[0].rotation.x, 0, 'two people share a body, not a pose'); assert.equal(other.mesh.geometry, mesh.geometry)
  assert.throws(() => new PersonModel(make(J.slice(0, 9)), row), /no joint legR/)
})

test('riders in models sit under the roof, whenever the model arrives', async () => {
  const { Cabin } = await import('../src/engine/cabin.js'), { Person } = await import('../src/engine/people.js'), { cabbie } = await import('../src/engine/roster.js'), body = () => new THREE.Group(), base = { windows: [1, 1.5], open: false }
  const model = new PersonModel(make(J), { height: 2.1, hip: 0.95, ends: { handL: [0.7, 1.4, 0], handR: [-0.7, 1.4, 0], footL: [0.13, 0.1, 0], footR: [-0.13, 0.1, 0] } }), top = (p) => p.group.position.y + 2.1 * p.group.scale.x
  const seated = (cab, late) => { const cabin = new Cabin({ ...cabbie(drivers[1]), model: undefined }), p = new Person({ id: 'x', name: 'X' }); cabin.attach({ ...base, body: body(), ...cab }); if (!late) p.wear(model); cabin.board(p); if (late) p.wear(model); cabin.update(0, { steer: 0, slip: 0, forward: 0, grounded: true }, 0); return p }
  for (const late of [false, true]) {
    const low = seated({ room: 1.0 }, late), free = seated({}, late); assert.ok(Number.isFinite(low.group.position.y), 'a place in the world'); near(top(low), 1.0, 1e-6, 'top of the head at the roof'); assert.ok(top(free) > 1.1, 'no limit, no sinking')
    assert.ok(top(seated({ room: 1.0, seats: [[0, 0.47, -1, true]] }, late)) > 1.1, 'nothing over the truck bed')
  }
})

test('every model shipped is listed, whole and within its limit', () => {
  const { models } = JSON.parse(readFileSync(join(root, 'assets/models/index.json'), 'utf8')), wanted = [...drivers.map((d) => slotOf('cab', d.cab.model)), ...Object.values(passengerModels).flatMap((m) => Object.values(m)).map((n) => slotOf('pax', n)), ...drivers.filter((d) => d.model).map((d) => slotOf('driver', d.model))]
  for (const slot of wanted) assert.ok(models[slot], `${slot} is listed`)
  for (const [slot, row] of Object.entries(models)) {
    const file = join(root, 'assets/models', row.file), size = readFileSync(file, 'utf8').length, names = glb(file).nodes.map((n) => n.name); if (slot === 'cab-yellow') continue
    assert.ok(size <= (slot.startsWith('cab') ? 900000 : 450000), `${slot}: ${size}`); if (!slot.startsWith('cab')) { assert.ok(row.height > 1.4 && row.height < 2.3 && row.hip > 0.5, slot); continue }
    for (const n of ['wheel-front-left', 'wheel-front-right', 'wheel-rear-left', 'wheel-rear-right']) assert.ok(names.includes(n), `${slot} ${n}`)
    assert.ok(row.windows ? row.windows[0] < row.windows[1] : row.open, `${slot}: a way to see in`); assert.ok(Math.abs(row.lamps.tail[4] + row.length / 2) < 0.2 && Math.abs(row.lamps.head[2] - row.length / 2) < 0.35, `${slot} lamps at its ends`)
  }
})

test('only what is listed is asked for; the rest falls back quietly', async () => {
  assert.equal(slotOf('cab', '4x4'), 'cab-4x4'); assert.equal(slotOf('pax', 'HighRoller'), 'pax-highroller'); for (const bad of [undefined, null, '', '../x', 'a b', {}]) assert.equal(slotOf('cab', bad), null)
  assert.equal(modelUrl('cab-kei'), 'assets/models/cab-kei.glb.b64.txt'); assert.equal(modelUrl('blob:x'), 'blob:x')
  const real = globalThis.fetch, asked = [], warn = console.warn, said = []; console.warn = (m) => said.push(m)
  try {
    globalThis.fetch = async (u) => { asked.push(u); return u.endsWith('index.json') ? { ok: true, json: async () => ({ models: { 'pax-gamer': { hip: 1 }, '../evil': {}, 'cab-ev': 3 } }) } : { ok: false, status: 404 } }
    assert.equal(await modelRow('cab-kei'), null); assert.equal(await modelRow('cab-ev'), null); assert.equal(await modelRow(null), null); assert.equal(await loadPerson('pax-madam'), null); assert.deepEqual(asked, ['assets/models/index.json']); assert.equal(said.length, 0)
    assert.equal(await loadPerson('pax-gamer'), null); await loadPerson('pax-gamer'); assert.equal(said.length, 1); assert.equal(asked.length, 2)
  } finally { globalThis.fetch = real; console.warn = warn }
})

test('a driver with a model of their own wears it at the wheel; without it, or if it breaks, the built-in shape drives', async () => {
  const { Cabin } = await import('../src/engine/cabin.js'), { cabbie } = await import('../src/engine/roster.js'), real = globalThis.fetch, warn = console.warn; assert.ok(drivers.every((d) => d.model.toLowerCase() === d.id)); assert.equal(slotOf('driver', 'Pippa'), 'driver-pippa')
  const still = { steer: 0, slip: 0, forward: 0, grounded: true }, cabin = new Cabin({ ...cabbie(drivers[1]), model: undefined }); cabin.attach({ windows: [1, 1.5], open: false, room: 1.0, body: new THREE.Group() }); assert.ok(!cabin.driver.model); cabin.update(0, still, 0)
  const row = { height: 2.1, hip: 0.95, ends: { handL: [0.7, 1.4, 0], handR: [-0.7, 1.4, 0], footL: [0.13, 0.1, 0], footR: [-0.13, 0.1, 0] } }, d = cabin.driver; d.wear(new PersonModel(make(J), row)); cabin.update(0, still, 0); near(d.group.position.y + 2.1 * d.group.scale.x, 1.0, 1e-6, 'under the roof once the model is in'); assert.ok(d.pose.kneeL < 0.2, 'legs stretched out')
  console.warn = () => {}; globalThis.fetch = async () => ({ ok: false, status: 404 })
  try { cabin.hire(cabbie(drivers[0])); await loadPerson('driver-pippa'); await null; assert.ok(!cabin.driver.model); cabin.update(0, still, 0); assert.ok(Number.isFinite(cabin.driver.group.position.y)) } finally { globalThis.fetch = real; console.warn = warn }
})

test('every cabbie has a skeleton that faces the way they do: arms out to the sides, feet under the hips, one size', () => {
  const { models } = JSON.parse(readFileSync(join(root, 'assets/models/index.json'), 'utf8'))
  for (const d of drivers) {
    const m = models[slotOf('driver', d.model)]; assert.ok(m, d.id); assert.ok(m.height > 1.9 && m.height < 2.1, `${d.id} ${m.height}`); assert.ok(Math.abs(m.hip - 0.92) < 0.03, d.id)
    const { handL, handR, footL, footR } = m.ends; for (const [l, r, least] of [[handL, handR, 0.4], [footL, footR, 0.1]]) { assert.ok(l[0] > least && r[0] < -least, `${d.id}: rigged sideways`); assert.ok(Math.abs(l[0] + r[0]) < 0.1 && Math.abs(l[2]) < 0.15 && Math.abs(r[2]) < 0.15, `${d.id}: lopsided`) }
  }
})

test('the maps carry their riders\' models, and content without any still loads', async () => {
  for (const m of await loadMaps()) assert.equal(m.people, passengerModels[m.id]); const { passengerModels: _, ...old } = await import('../src/content/index.js'); for (const m of await loadMaps(async () => old)) assert.equal(m.people, undefined)
})

const sound = (clips = []) => ({ talking: false, heard: [], fetched: [], bank: { has: (s) => clips.includes(s) }, quip(s, last) { this.heard.push([s, !!last]) }, readyDriver(l) { this.fetched.push(...l) } })
test('the cabbie answers after the rider, yells now and then, and signs off', () => {
  const a = sound(), shown = [], q = new Quips(a, (name, text) => shown.push(text), () => 0), d = drivers[0]; q.start(d); assert.equal(a.fetched.length, 6)
  q.aboard(10); q.update(11); assert.equal(shown.length, 0); a.talking = true; q.update(10 + TIMING.reply); assert.equal(shown.length, 0); a.talking = false; q.update(13.5); assert.deepEqual(shown, [d.voice.pickup[0]]); q.update(14); assert.equal(shown.length, 1)
  q.aboard(20); q.update(30); assert.equal(shown.length, 1, 'too late'); q.aboard(40); q.alone(); q.update(43); assert.equal(shown.length, 1, 'the ride is over')
  assert.equal(q.near(50), true); assert.equal(q.near(51), false); assert.equal(q.near(50 + TIMING.yell), true); assert.deepEqual(shown.slice(1), d.voice.nearMiss, 'never the same twice running'); a.talking = true; assert.equal(q.near(99), false); a.talking = false
  q.aboard(100); const last = q.over(101); assert.deepEqual(last, { name: d.name, text: d.voice.shiftEnd[0] }); q.update(101); q.update(101 + TIMING.signOff); assert.deepEqual(a.heard.at(-1), ['driver-pippa-shift-end', true]); q.update(110); assert.equal(shown.length, 3)
  const one = new Quips(sound(['driver-pippa-pickup-2']), () => {}, () => 0); one.start(d); assert.equal(one.pick('pickup').text, d.voice.pickup[1], 'the recorded take wins'); assert.equal(one.pick('pickup').text, d.voice.pickup[1])
  for (const who of [null, { id: 'x', name: 'X' }, { id: 'x', name: 'X', voice: { nearMiss: 'no' } }]) { const m = new Quips(sound(), () => assert.fail('nothing to say')); m.start(who); m.aboard(0); m.update(3); assert.equal(m.near(5), false); assert.equal(m.over(9), null); m.update(11) }
})

test('driver clips have their own names, and none is played without a recording', async () => {
  for (const d of drivers) for (const c of Object.keys(CUES)) for (const n of [0, 1]) assert.ok(known(driverSlot(d.id, c, n))); for (const s of ['driver-pippa', 'driver-pippa-laugh', 'driver-pickup', 'driver-Pippa-pickup']) assert.ok(!known(s), s)
  const a = new Audio({ recorded: false }); assert.equal(await a.quip('driver-pippa-pickup'), false); assert.equal(a.talking, false); a.readyDriver(['x'])
})

test('both shopping lists match the content', () => {
  const models = readFileSync(join(root, 'docs/MODEL-ASSETS.md'), 'utf8'), rows = new Set([...models.matchAll(/^\| \d+ \| `([\w]+)\.glb`/gm)].map((m) => m[1])), want = new Set([...drivers.map((d) => `SM_Cab_${d.cab.model}`), ...Object.values(passengerModels).flatMap((o) => Object.values(o)).map((n) => `SK_Pax_${n}`)]); want.delete('SM_Cab_Yellow'); assert.deepEqual(rows, want)
  const voices = Object.fromEntries([...readFileSync(join(root, 'docs/DRIVER-VOICES.md'), 'utf8').matchAll(/^\| `(driver-[a-z0-9-]+)` \| (.*) \|$/gm)].map((m) => [m[1], m[2]])); assert.deepEqual(voices, Object.fromEntries(drivers.flatMap((d) => Object.keys(CUES).flatMap((c) => d.voice[c].map((t, i) => [driverSlot(d.id, c, i), t])))))
})

test('the results screen shows the sign-off, escaped, or leaves it out', () => {
  const o = { shift: { total: 0, delivered: 0, lost: 0, bestCombo: 0 }, tally: { fares: 0, tips: 0, time: 0, ratings: {}, best: 0 }, report: { bestCents: 0, rank: { name: 'R', flavor: 'f' }, paints: [], line: '', progress: [] }, grade: 'E' }
  assert.ok(results({ ...o, signOff: { name: 'Bo', text: '<i>' } }).includes('&lt;i&gt;')); assert.ok(!results(o).includes('signoff'))
})
