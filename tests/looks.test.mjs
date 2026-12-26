// v0.3 graphics: content colours with fallbacks, shipped models as text, and dressing that never touches the simulation.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { loadContent } from '../src/engine/content.js'
import { City } from '../src/engine/city.js'
import { NIGHT, RAIN, VISUAL, lookOf, visualOf } from '../src/engine/look.js'
import { VERSION } from '../src/engine/version.js'

const HEX = /^#[a-f0-9]{6}$/i
const dir = new URL('../assets/models/', import.meta.url)
const glb = (name) => { const b = Buffer.from(readFileSync(new URL(name, dir), 'utf8'), 'base64'); return { b, doc: JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12))) } }

test('version is 0.10.0', () => assert.equal(VERSION, '0.10.0'))

test('map colours: content wins field by field, anything missing or wrong falls back', () => {
  assert.deepEqual(visualOf({}), VISUAL); assert.deepEqual(visualOf(undefined), VISUAL)
  const v = visualOf({ visual: { sky: '#123456', fog: 'red', road: 7, buildingPalette: ['#abcdef', 'nope'], signPalette: [] } })
  assert.equal(v.sky, '#123456'); assert.equal(v.fog, VISUAL.fog); assert.equal(v.road, VISUAL.road)
  assert.deepEqual(v.buildingPalette, ['#abcdef']); assert.deepEqual(v.signPalette, VISUAL.signPalette)
})

test('a neon map with colours missing falls back to night, not to a sunny day', () => {
  assert.deepEqual(visualOf({ arrow: { style: 'neon' } }), NIGHT); assert.deepEqual(visualOf({ visual: { theme: 'neon' } }), NIGHT)
  assert.equal(visualOf({ arrow: { style: 'neon' }, visual: { sky: '#010203', fog: 5 } }).sky, '#010203'); assert.equal(visualOf({ arrow: { style: 'neon' }, visual: { fog: 5 } }).fog, NIGHT.fog)
  for (const k of Object.keys(VISUAL)) assert.ok([NIGHT[k]].flat().every((c) => HEX.test(c)), k)
})

test('a map with the Tokyo arrow and no colours falls back to a rainy night, field by field', () => {
  assert.deepEqual(visualOf({ arrow: { style: 'tokyo' } }), RAIN); assert.deepEqual(visualOf({ visual: { theme: 'tokyo' } }), RAIN)
  const v = visualOf({ arrow: { style: 'tokyo' }, visual: { sky: '#010203', fog: 5, signPalette: ['nope'] } }); assert.equal(v.sky, '#010203'); assert.equal(v.fog, RAIN.fog); assert.deepEqual(v.signPalette, RAIN.signPalette)
  for (const k of Object.keys(VISUAL)) assert.ok([RAIN[k]].flat().every((c) => HEX.test(c)), k)
})

test('riders: content colours are used, gaps are filled, and nobody changes between visits', () => {
  const look = { coat: '#112233', skin: '#445566', hair: '#778899', hat: '#aabbcc' }, l = lookOf({ id: 'pip', look })
  for (const k of Object.keys(look)) assert.equal(l[k], look[k])
  assert.equal(lookOf({ id: 'pip', look: { ...look, hat: undefined } }).hat, null)
  for (const who of [undefined, { id: 'x' }, { id: 'x', look: null }, { id: 'x', look: { coat: 'blue' } }]) { const a = lookOf(who); for (const k of ['coat', 'skin', 'hair', 'legs']) assert.match(a[k], HEX); assert.deepEqual(a, lookOf(who)) }
})

test('riders are easy to tell apart in both content sets', async () => {
  for (const load of [undefined, null]) {
    const { passengers } = await loadContent(load), looks = passengers.map((p) => { const l = lookOf(p); return [l.coat, l.hat && l.hatShape, l.cut, l.body].join() })
    assert.ok(new Set(looks).size >= looks.length * 0.9, `${new Set(looks).size} of ${looks.length}`)
  }
})

test('shipped models are plain text and valid GLBs of a sane size', () => {
  const listed = Object.entries(JSON.parse(readFileSync(new URL('index.json', dir), 'utf8')).models), files = readdirSync(dir).filter((f) => f !== 'index.json'); for (const [slot, row] of listed) assert.equal(row.file, `${slot}.glb.b64.txt`)
  assert.deepEqual(files.sort(), [...['arrow-neon', 'arrow-tokyo', 'arrow-wood', 'fare-marker'].map((n) => `${n}.glb.b64.txt`), ...listed.map(([, row]) => row.file)].sort())
  for (const f of files) {
    const text = readFileSync(new URL(f, dir), 'utf8'); assert.match(text, /^[A-Za-z0-9+/]+=*$/, f); assert.ok(text.length < 1.5e6, f)
    const { b, doc } = glb(f); assert.equal(b.toString('latin1', 0, 4), 'glTF'); assert.equal(b.readUInt32LE(8), b.length); assert.equal(doc.buffers[0].byteLength, b.length - 28 - b.readUInt32LE(12))
  }
  const names = glb('cab-yellow.glb.b64.txt').doc.nodes.map((n) => n.name)
  for (const n of ['body', 'wheel-front-left', 'wheel-front-right', 'wheel-rear-left', 'wheel-rear-right']) assert.ok(names.includes(n), n)
})

test('shop fronts only face sidewalks, and asking changes nothing', async () => {
  const { city: def } = await loadContent(), city = new City(def), before = JSON.stringify(city.boxes); let n = 0
  for (const o of city.boxes) { const f = city.faces(o); assert.equal(f.length, 4); if (o.kind !== 'building') assert.deepEqual(f, [0, 0, 0, 0]); n += f.reduce((a, b) => a + b) }
  assert.ok(n > 200); assert.equal(JSON.stringify(city.boxes), before)
})
