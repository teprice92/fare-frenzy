// v0.4: several maps through one gateway, each on its own; Florence drivable end to end; Kite Bay exactly as it was.
import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as real from '../src/content/index.js'
import { BUILT_IN, findMap, loadContent, loadMaps } from '../src/engine/content.js'
import { Bot } from '../src/engine/bot.js'
import { Car } from '../src/engine/car.js'
import { City } from '../src/engine/city.js'
import { landmarkOf, themeOf } from '../src/engine/look.js'
import { mapCard } from '../src/engine/mapCard.js'
import { DT, IDLE, Sim } from '../src/engine/sim.js'

const maps = await loadMaps(), florence = findMap(maps, 'florence'), bay = findMap(maps, 'kiteBay'), vegas = findMap(maps, 'lasVegas'), tokyo = findMap(maps, 'tokyo'), frisco = findMap(maps, 'sanFrancisco')
const quiet = async (f) => { const warn = console.warn, said = []; console.warn = (m) => said.push(m); try { return [await f(), said] } finally { console.warn = warn } }

test('all five maps load, Florence first; any spelling of an id finds its map', async () => {
  assert.deepEqual(maps.map((m) => m.id), ['florence', 'kiteBay', 'lasVegas', 'tokyo', 'sanFrancisco']); assert.ok(maps.every((m) => !m.builtIn))
  assert.equal(findMap(maps, 'KITE-bay'), bay); assert.equal(findMap(maps, 'atlantis'), null); assert.equal(findMap(maps, ''), null); assert.equal(findMap(maps, undefined), null)
  assert.equal((await loadContent()).id, 'kiteBay'); assert.equal((await loadContent(undefined, 'florence')).city.name, 'Florence')
})

test('a missing or broken map is left out and the others still play', async () => {
  const good = real.maps.find((m) => m.id === 'kiteBay'), flo = real.maps.find((m) => m.id === 'florence')
  for (const bad of [null, {}, { ...flo, passengers: undefined }, { ...flo, id: '' }, { ...flo, id: 'KITEBAY' }, { ...flo, quote: 3 }, { ...flo, validateContent() { throw new Error('bad street') } }, { ...flo, generateFares() { throw new Error('no fares') } }]) {
    const [got, said] = await quiet(() => loadMaps(async () => ({ ...real, maps: [good, bad] })))
    assert.deepEqual(got.map((m) => m.id), ['kiteBay']); assert.equal(said.length, 1); assert.match(said[0], /left out/)
  }
})

test('without usable maps: a single-map module, then the built-in set', async () => {
  for (const list of [undefined, [], [{}]]) { const [got] = await quiet(() => loadMaps(async () => ({ ...real, maps: list }))); assert.deepEqual(got.map((m) => m.id), ['kiteBay']) }
  for (const load of [async () => { throw new Error('404') }, async () => ({}), async () => ({ ...real, maps: undefined, city: undefined })]) { const [got, said] = await quiet(() => loadMaps(load)); assert.deepEqual(got, [BUILT_IN]); assert.ok(said.length) }
  const [got, said] = await quiet(() => loadMaps(null)); assert.deepEqual(got, [BUILT_IN]); assert.equal(said.length, 0)
})

test('dressing follows city.visual: by name, else by the haze', () => {
  assert.equal(themeOf(florence.city), 'desert'); assert.equal(themeOf(bay.city), 'coast'); assert.equal(themeOf(BUILT_IN.city), 'coast'); assert.equal(themeOf(undefined), 'coast')
  assert.equal(themeOf({ visual: { fog: '#cee9f2', theme: 'desert' } }), 'desert'); assert.equal(themeOf({ visual: { fog: '#f5d6b5', theme: 'coast' } }), 'coast')
  assert.equal(themeOf({ visual: { fog: '#f5d6b5', theme: 'constructor' } }), 'desert'); assert.equal(themeOf({ visual: { fog: 'sand' } }), 'coast')
  assert.equal(landmarkOf({ name: 'Water Tower' }), 'water'); assert.equal(landmarkOf({ name: 'Lost Boot Museum' }), null); assert.equal(landmarkOf({ name: 'Anything', landmark: 'mission' }), 'mission')
  for (const m of [...maps, BUILT_IN]) assert.doesNotMatch(mapCard(m), /undefined|NaN/)
})

test('night dressing: by dark colours, by name, or by a neon arrow with no colours; never by accident', () => {
  assert.equal(themeOf(vegas.city), 'neon'); assert.equal(themeOf({ visual: { theme: 'neon' } }), 'neon'); assert.equal(themeOf({ arrow: { style: 'neon' } }), 'neon')
  assert.equal(themeOf({ visual: { sky: '#101020' } }), 'coast'); assert.equal(themeOf({ ...bay.city, arrow: vegas.city.arrow }), 'coast'); assert.equal(themeOf({ ...vegas.city, visual: { ...vegas.city.visual, theme: 'desert' } }), 'desert')
})

for (const [id, others] of [['lasVegas', ['florence', 'kiteBay', 'tokyo', 'sanFrancisco']], ['tokyo', ['florence', 'kiteBay', 'lasVegas', 'sanFrancisco']], ['sanFrancisco', ['florence', 'kiteBay', 'lasVegas', 'tokyo']]]) test(`content without ${id}, or with a broken one, plays the other four`, async () => {
  const rest = real.maps.filter((m) => m.id !== id), broken = { ...real.maps.find((m) => m.id === id), destinations: undefined }
  for (const list of [rest, [...rest, broken]]) { const [got] = await quiet(() => loadMaps(async () => ({ ...real, maps: list }))); assert.deepEqual(got.map((m) => m.id), others) }
})

test('rainy dressing: dark colours under a Tokyo arrow, or by name; the arrow alone never darkens a day map', () => {
  assert.equal(themeOf(tokyo.city), 'tokyo'); assert.equal(themeOf({ visual: { theme: 'tokyo' } }), 'tokyo'); assert.equal(themeOf({ arrow: { style: 'tokyo' } }), 'tokyo')
  assert.equal(themeOf({ ...bay.city, arrow: tokyo.city.arrow }), 'coast'); assert.equal(themeOf({ ...tokyo.city, arrow: vegas.city.arrow }), 'neon')
})

test('golden hour by the bay: dusty light under a cable car arrow, or by name; the arrow alone never changes a sea map', () => {
  assert.equal(themeOf(frisco.city), 'bay'); assert.equal(themeOf({ visual: { theme: 'bay' } }), 'bay'); assert.equal(themeOf({ arrow: { style: 'cablecar' } }), 'bay')
  assert.equal(themeOf({ ...bay.city, arrow: frisco.city.arrow }), 'coast'); assert.equal(themeOf({ ...florence.city, arrow: bay.city.arrow }), 'desert')
})

/** A map's content as it was before landmarks and features: the engine must still build that exactly as it did. `names` are the old names that mattered to it. */
const plain = (city, names = {}) => ({ ...city, features: undefined, destinations: city.destinations.map(({ landmark, corner, drop, ...d }) => ({ ...d, name: names[d.id.slice(4)] || d.name })) })

test('the same content always gives the same town', () => {
  for (const m of maps) { const [a, b] = [new City(m.city), new City(m.city)].map((c) => JSON.stringify([c.boxes, c.ramps, c.trees, c.parked, c.pits, c.slabs, c.heroes.map((h) => [h.x, h.z, h.turn])])); assert.equal(a, b) }
})

test('without landmarks and features Kite Bay is laid out exactly as in v0.3.0', () => {
  const c = new City(plain(bay.city))
  assert.equal(createHash('sha1').update(JSON.stringify([c.boxes, c.ramps, c.trees, c.parked])).digest('hex'), '1dd3e29715ea9da5202d1848a436b1f9785ec33e')
})

test('without landmarks and features Florence is laid out exactly as in v0.5.0', () => {
  const c = new City(plain(florence.city, { 48: 'Copper Spur Post', '04': 'Cotton Row', 60: 'Sunwheel Farm', 22: 'Ocotillo Green' }))
  assert.equal(createHash('sha1').update(JSON.stringify([c.boxes, c.ramps, c.trees, c.parked, c.landmarks])).digest('hex'), '8bae16647c6b03241797555783d5d53f1f287156')
})

test('without landmarks and features Las Vegas is laid out exactly as in v0.6.0', () => {
  const c = new City(plain(vegas.city, { 40: 'Jolt Jack Casino', 42: 'Velvet Meteor', 44: 'Sequin Squall', 46: 'Moonchip Casino', 48: 'Starlace Wheel', 33: 'Plume Parade', 51: 'Flashbulb Plaza', 55: 'Dicecap Dome' }))
  assert.equal(createHash('sha1').update(JSON.stringify([c.boxes, c.ramps, c.trees, c.parked, c.landmarks, c.resorts, c.motels])).digest('hex'), '4b83ea544bb3e19bb2b17e9fa24e94384fae0a26')
})

const city = new City(florence.city), night = new City(vegas.city), rain = new City(tokyo.city)
for (const [name, city] of [['Florence', new City(florence.city)], ['Las Vegas', night], ['Tokyo', rain]]) test(`${name}: planted on every street at full gas and full boost`, () => {
  for (const boost of [false, true]) for (const roads of [city.X, city.Z]) for (const road of roads) for (const d of [1, -1]) {
    const alongZ = roads === city.X, start = (city.X[0].at + 10) * d
    const car = new Car({ x: alongZ ? road.at + 8 : start, z: alongZ ? start : road.at + 8, heading: alongZ ? (d > 0 ? 0 : Math.PI) : d * Math.PI / 2 }, city); let top = 0
    for (let i = 0; i < 3000 && Math.abs(alongZ ? car.z : car.x) < -city.X[0].at - 5; i++) { car.boost = 1; car.step({ ...IDLE, throttle: 1, boost }, DT); top = Math.max(top, car.speed); if (Math.abs((alongZ ? car.x : car.z) - road.at) > city.X[0].width) break /* clipped a road ramp's side and is off over the blocks: no longer about streets */; assert.ok(car.grounded, `left the road at ${Math.round(car.x)},${Math.round(car.z)}`) }
    assert.ok(top > (boost ? 57 : 41.5), `only reached ${top}`)
  }
})

test('Florence: streets, stops, shortcuts and landmarks are clear of buildings', () => {
  const half = city.X[0].width / 2, hits = (a, b, c, d, skip) => city.boxes.filter((o) => o !== skip && a < o.x1 && b > o.x0 && c < o.z1 && d > o.z0)
  const B = city.bounds; for (const r of city.X) assert.equal(hits(r.at - half, r.at + half, B.z0, B.z1).length, 0); for (const r of city.Z) assert.equal(hits(B.x0, B.x1, r.at - half, r.at + half).length, 0)
  assert.ok(city.boxes.every((o) => !city.blocksShortcut(o.x0, o.x1, o.z0, o.z1)))
  const kinds = new Set(city.landmarks.map((l) => l.kind)); for (const k of ['court', 'mission', 'windmill', 'diner']) assert.ok(kinds.has(k), k)
  const inHero = (o) => city.heroes.some((h) => o.x0 >= h.x0 && o.x1 <= h.x1 && o.z0 >= h.z0 && o.z1 <= h.z1), solid = city.boxes.filter((o) => o.kind === 'landmark' && !inHero(o)); assert.equal(solid.length, city.landmarks.length); for (const o of solid) assert.equal(hits(o.x0, o.x1, o.z0, o.z1, o).length, 0)
  assert.ok(Math.max(...city.boxes.filter((o) => o.kind === 'building').map((o) => o.y1 - o.y0)) < 45, 'a low-rise town')
})

test('Las Vegas: resorts line the boulevard, and roads, stops, forecourts and shortcuts are open', () => {
  const half = night.X[0].width / 2, B = night.bounds, hits = (a, b, c, d) => [...new Set([...night.hash.values()].flat())].filter((o) => !o.ramp && !o.floating && !o.level && a < o.x1 && b > o.x0 && c < o.z1 && d > o.z0)
  assert.equal(night.X[night.strip].at, 0); assert.ok(night.resorts.length + night.heroes.filter((h) => h.node.x === 0).length >= 12); assert.ok(night.motels.length >= 4)
  for (const r of night.X) assert.equal(hits(r.at - half, r.at + half, B.z0, B.z1).length, 0); for (const r of night.Z) assert.equal(hits(B.x0, B.x1, r.at - half, r.at + half).length, 0)
  assert.ok(night.boxes.every((o) => !night.blocksShortcut(o.x0, o.x1, o.z0, o.z1)))
  for (const r of night.resorts) { const c = r.canopy; assert.equal(hits(c.x0, c.x1, c.z0, c.z1).length, 0, 'the lane under a canopy'); assert.ok(c.y0 - night.height(c.x0, c.z0) > 4); assert.ok(r.towers.every((o) => o.y1 - o.y0 > 30)) }
  const kinds = new Set(night.landmarks.map((l) => l.kind)); for (const k of ['chapel', 'fountain', 'diner']) assert.ok(kinds.has(k), k)
  const solid = night.boxes.filter((o) => o.kind === 'landmark' && !night.heroes.some((h) => o.x0 >= h.x0 && o.x1 <= h.x1 && o.z0 >= h.z0 && o.z1 <= h.z1)); for (const o of solid) assert.equal(hits(o.x0, o.x1, o.z0, o.z1).length, 1)
})

test('Las Vegas: the cab drives under a resort canopy without touching it', () => {
  for (const r of night.resorts) {
    const c = r.canopy, car = new Car({ x: (c.x0 + c.x1) / 2, z: c.z0 - 12, heading: 0 }, night), seen = []
    for (let i = 0; i < 240 && car.z < c.z1 + 4; i++) { car.step({ ...IDLE, throttle: 1 }, DT); seen.push(...car.events.splice(0).map((e) => e.type)) }
    assert.ok(car.z > c.z1, 'came out the far side'); assert.ok(!seen.includes('wall')); assert.ok(car.y < c.y0)
  }
})

test('Tokyo: dense tall blocks, a railway on legs, and roads, stops and shortcuts are open', () => {
  const half = rain.X[0].width / 2, B = rain.bounds, all = [...new Set([...rain.hash.values()].flat())].filter((o) => !o.ramp && !o.floating && !o.level), hits = (a, b, c, d) => all.filter((o) => a < o.x1 && b > o.x0 && c < o.z1 && d > o.z0)
  assert.equal(rain.X[rain.strip].at, 0)
  for (const r of rain.X) assert.equal(hits(r.at - half, r.at + half, B.z0, B.z1).length, 0); for (const r of rain.Z) assert.equal(hits(B.x0, B.x1, r.at - half, r.at + half).length, 0)
  assert.ok(all.every((o) => !rain.blocksShortcut(o.x0, o.x1, o.z0, o.z1)))
  const tall = rain.boxes.filter((o) => o.kind === 'building'); assert.ok(tall.length > 900, `${tall.length} buildings`); assert.ok(tall.filter((o) => o.y1 - o.y0 > 70).length > 20)
  const main = tall.filter((o) => Math.min(Math.abs(o.x0), Math.abs(o.x1)) < 30); assert.ok(main.length > 60); assert.ok(main.every((o) => o.y1 - o.y0 > 18), 'no gaps in the boulevard skyline')
  assert.ok(rain.rail.legs.length > 50); assert.ok(rain.alleys.length > 10)
  const kinds = new Set(rain.landmarks.map((l) => l.kind)); for (const k of ['mast', 'arcade']) assert.ok(kinds.has(k), k)
  for (const o of rain.boxes.filter((o) => o.kind === 'landmark' && !rain.heroes.some((h) => o.x0 >= h.x0 && o.x1 <= h.x1 && o.z0 >= h.z0 && o.z1 <= h.z1))) assert.equal(hits(o.x0, o.x1, o.z0, o.z1).length, 1)
})

for (const m of [...maps, BUILT_IN]) test(`a whole shift runs to the end: ${m.id}`, () => {
  const world = new City(m.city); let delivered = 0
  for (const seed of [2, 5]) { const sim = new Sim(m, { seed, city: world }), bot = new Bot(sim); for (let i = 0; i < 60 * 600 && !sim.shift.over; i++) sim.step(bot.read()); assert.ok(sim.shift.over); delivered += sim.shift.delivered }
  assert.ok(delivered > 0)
})
