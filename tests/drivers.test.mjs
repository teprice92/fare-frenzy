// v0.9: the roster reaches the engine whole or not at all, a driver and their paint are remembered, and none of it touches how the cab drives or pays.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { registerHooks } from 'node:module'
import * as real from '../src/content/index.js'
import { Career, HOUSE, SAVE_KEY, clean, loadProgression } from '../src/engine/career.js'
import { loadMaps } from '../src/engine/content.js'
import { drivers as builtIn } from '../src/engine/defaults.js'
import { driverCard, driverRow } from '../src/engine/driverView.js'
import { WEAR, lookOf } from '../src/engine/look.js'
import { MOTIFS, solo } from '../src/engine/motifs.js'
import { cabbie, findDriver, loadDrivers } from '../src/engine/roster.js'

// The page's import map, for the modules that build shapes.
const vendor = new URL('../vendor/', import.meta.url)
registerHooks({ resolve: (name, context, next) => next(name === 'three' ? new URL('three.module.js', vendor).href : name.startsWith('three/addons/') ? new URL(name.slice(6), vendor).href : name, context) })
const THREE = await import('three'), { BODIES, bodyOf, builtCab } = await import('../src/engine/bodies.js')

const HEX = /^#[a-f0-9]{6}$/i, content = await loadProgression(), { drivers } = real
const shelf = (text = null) => { const box = { text, getItem: () => box.text, setItem: (k, v) => { assert.equal(k, SAVE_KEY); box.text = v } }; return box }
const at = (rank, more) => JSON.stringify({ shifts: rank.shifts, earningsCents: rank.earningsCents, deliveries: rank.deliveries, ...more })
const quiet = async (run) => { const was = console.warn, said = []; console.warn = (m) => said.push(m); try { return [await run(), said] } finally { console.warn = was } }

test('the roster comes from the content; a broken one falls back whole', async () => {
  assert.equal(await loadDrivers(), drivers); assert.equal(await loadDrivers(null), builtIn); assert.equal(await loadDrivers(async () => ({ drivers: builtIn })), builtIn)
  const one = drivers[0], bad = [undefined, [], [one, one], [{ ...one, bio: '' }], [{ ...one, cab: null }], [{ ...one, cab: { ...one.cab, primary: 'red' } }], [{ ...one, cab: { ...one.cab, decals: ['wave'] } }]]
  for (const list of bad) { const [got, said] = await quiet(() => loadDrivers(async () => ({ drivers: list }))); assert.equal(got, builtIn); assert.equal(said.length, 1) }
  const [got] = await quiet(() => loadDrivers(async () => ({ drivers, validateDrivers() { throw new Error('no') } }))); assert.equal(got, builtIn)
  assert.equal(findDriver(drivers, ' BRAM '), drivers[1]); assert.equal(findDriver(drivers, 'nobody'), null); assert.equal(findDriver(drivers, undefined), null)
})

test('every body, motif and look the roster asks for is one the engine draws', () => {
  const seen = new Set()
  for (const d of [...drivers, ...builtIn]) {
    assert.ok(Object.hasOwn(BODIES, d.cab.bodyStyle), d.id); for (const m of d.cab.decals) assert.ok(Object.hasOwn(MOTIFS, m), m)
    const who = cabbie(d), l = lookOf(who); for (const k of ['coat', 'skin', 'hair', 'legs']) assert.match(l[k], HEX); assert.deepEqual(l.wear, who.look.wear); assert.ok(l.wear.every((k) => WEAR.includes(k))); seen.add([l.coat, l.hair, l.hatShape, l.cut, l.wear].join())
  }
  assert.equal(seen.size, drivers.length + 1)
  assert.equal(new Set(drivers.map((d) => `${d.cab.bodyStyle} ${d.cab.decals[0]}`)).size, drivers.length)
  const stranger = { ...drivers[2], id: 'newcomer' }; assert.equal(cabbie(stranger).look.coat, stranger.cab.secondary); assert.equal(cabbie({ ...stranger, look: { coat: '#123456' } }).look.coat, '#123456')
  assert.equal(bodyOf('bus'), BODIES.sedan); assert.equal(bodyOf('constructor'), BODIES.sedan)
})

test('motif outlines are finite, closed and stay near their box', () => {
  for (const [name, list] of [...Object.entries(MOTIFS), ...Object.keys(MOTIFS).map((n) => [n, solo(n)])]) for (const draw of list) {
    const pts = []; let closed = 0; draw({ moveTo: (...a) => pts.push(...a), lineTo: (...a) => pts.push(...a), bezierCurveTo: (...a) => pts.push(...a), closePath: () => closed++ })
    assert.equal(closed, 1, name); assert.ok(pts.every((v) => Number.isFinite(v) && Math.abs(v) < 0.65), name)
  }
})

test('every built cab seats people, stands on its wheels and takes paint without losing its design', async () => {
  // Just enough canvas for the decals; what they look like is checked by eye.
  const pen = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 10 }) : () => {}), set: (t, k, v) => { t[k] = v; return true } })
  globalThis.document = { createElement: () => ({ getContext: () => pen }) }
  try {
    for (const d of drivers) {
      const cab = builtCab(d.cab), s = BODIES[d.cab.bodyStyle], box = new THREE.Box3().setFromObject(cab.group), coats = []; assert.equal(cab.windows, true); assert.equal(cab.wheels.length, 4)
      assert.ok(Math.abs(box.min.y) < 0.02, `${d.id} floats at ${box.min.y}`); assert.ok(box.max.x < 1.25 && box.max.z < 2.8 && box.min.z > -3.2 && box.max.y < 2.6, `${d.id} is too big`)
      assert.ok(s.top >= 1.42 && s.base[1] >= 1, `${d.id} has no headroom`)
      cab.group.traverse((o) => { if (!o.isMesh) return; for (const v of o.geometry.attributes.position.array) if (!Number.isFinite(v)) assert.fail(d.id); if (o.material.color) coats.push(o.material) })
      const main = coats.find((m) => `#${m.color.getHexString()}` === d.cab.primary.toLowerCase()), before = coats.map((m) => m.color.getHex()); assert.ok(main, d.id)
      cab.spray('#010203'); assert.equal(main.color.getHexString(), '010203'); assert.equal(coats.filter((m, i) => m.color.getHex() !== before[i]).length, 1); cab.spray(null); assert.deepEqual(coats.map((m) => m.color.getHex()), before); cab.scrap()
    }
  } finally { delete globalThis.document }
})

test('the chosen driver is remembered, next to the career and without disturbing it', () => {
  const box = shelf(), c = new Career(content, box, { drivers }); assert.equal(c.driver, drivers[0]); assert.equal(box.text, null)
  c.record({ earningsCents: 9000, deliveries: 2 }); c.setDriver(drivers[4]); const again = new Career(content, box, { drivers }); assert.equal(again.driver, drivers[4]); assert.equal(again.stats.earningsCents, 9000)
  again.record({ earningsCents: 100, deliveries: 1 }); const saved = JSON.parse(box.text); assert.equal(saved.driver, 'velva'); assert.equal(saved.shifts, 2)
  assert.equal(new Career(content, shelf('{"driver":"gone"}'), { drivers }).driver, drivers[0]); assert.equal(new Career(content, shelf('{"driver":7}'), { drivers }).driver, drivers[0]); assert.equal(new Career(content, shelf()).driver, null)
  const test_ = shelf(), run = new Career(content, test_, { drivers, readOnly: true }); run.setDriver(drivers[2]); assert.equal(run.driver, drivers[2]); assert.equal(test_.text, null)
})

test('each cab keeps its own paint, house colours come first, and locked paints stay locked', () => {
  const box = shelf(at(content.ranks[2])), c = new Career(content, box, { drivers }); assert.equal(c.paint.id, HOUSE); assert.equal(c.paint.color, drivers[0].cab.primary); assert.equal(c.wardrobe.length, content.paints.length + 1)
  c.setDriver(drivers[1]); assert.equal(c.paint.color, drivers[1].cab.primary); assert.equal(c.setPaint(content.paints[2]), true); assert.equal(c.setPaint(content.paints[5]), false); assert.equal(c.paint, content.paints[2])
  c.setDriver(drivers[3]); assert.equal(c.paint.id, HOUSE); c.setDriver(drivers[1]); assert.equal(new Career(content, box, { drivers }).paint, content.paints[2])
  const seen = []; for (let i = 0; i < 4; i++) { c.cyclePaint(1); seen.push(c.paint.id) } assert.deepEqual(seen, [HOUSE, 'yellow', 'aqua', 'coral'])
  assert.deepEqual(c.record({ earningsCents: 0, deliveries: 0 }).paints, [])
})

test('a save from before the roster keeps its career, and its paint goes to the first driver only', () => {
  const box = shelf(at(content.ranks[3], { paint: 'aqua', bestShiftCents: 5 })), c = new Career(content, box, { drivers }); assert.equal(c.rank, content.ranks[3]); assert.equal(c.driver, drivers[0]); assert.equal(c.paint.id, 'aqua')
  c.setDriver(drivers[1]); assert.equal(c.paint.id, HOUSE); c.setDriver(drivers[0]); c.setPaint(c.wardrobe[0]); assert.equal(new Career(content, box, { drivers }).paint.id, HOUSE)
  assert.deepEqual(clean({ coats: { bram: 'aqua', kip: 4 }, driver: 'kip' }).coats, { bram: 'aqua' }); for (const coats of [null, 'x', ['a'], 3]) assert.equal(clean({ coats }).coats, undefined)
  assert.equal(new Career(content, shelf('{"coats":{"__proto__":"aqua"}}'), { drivers }).paint.id, HOUSE)
})

test('the screen shows every driver, escapes their text and says the ratings are for show', async () => {
  const maps = await loadMaps(), row = driverRow(drivers, drivers[2], () => 'data:,x', true); for (const d of drivers) assert.ok(row.includes(`data-driver="${d.id}"`)); assert.equal(row.match(/aria-pressed="true"/g).length, 1)
  const card = driverCard(drivers[1], maps); for (const t of ['Bram Bellfin', 'Kite Bay', 'wagon', 'every cab drives and pays the same']) assert.ok(card.includes(t), t); assert.match(card, /aria-label="5 of 5"/)
  assert.ok(!driverCard({ ...drivers[0], name: '<img>', bio: '<b>' }, maps).includes('<img>')); assert.ok(!driverCard(builtIn[0], maps).includes('Bragging'))
})

test('nothing that decides handling, clocks or pay has heard of drivers', () => {
  const dir = new URL('../src/engine/', import.meta.url), rules = ['car.js', 'sim.js', 'shift.js', 'traffic.js', 'city.js', 'bot.js', 'input.js', 'money.js']; const files = readdirSync(dir); for (const f of rules) assert.ok(files.includes(f), f)
  for (const f of rules) assert.doesNotMatch(readFileSync(new URL(f, dir), 'utf8'), /roster|drivers\b|\.stats\b|cabbie|showroom/i, f)
})
