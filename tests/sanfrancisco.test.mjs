// v0.15.0: San Francisco. Hills with real grade, crests that throw the cab, a street of hairpins, a bridge to the far shore, cars on rails.
import test from 'node:test'
import assert from 'node:assert/strict'
import * as content from '../src/content/index.js'
import { Bank, BORROWED, mapSlot } from '../src/engine/audioBank.js'
import { Bot } from '../src/engine/bot.js'
import { RIGS, TURN } from '../src/engine/cablecars.js'
import { City } from '../src/engine/city.js'
import { loadMaps } from '../src/engine/content.js'
import { ZIG } from '../src/engine/features.js'
import { DT, IDLE, Sim } from '../src/engine/sim.js'
import { clamp, wrap } from '../src/engine/util.js'

const maps = await loadMaps(), frisco = maps.find(m => m.id === 'sanFrancisco'), city = new City(frisco.city)
const sim = (o = {}) => new Sim(frisco, { seed: 1, free: true, city, ...o })
/** Nobody else on the road. */
const alone = () => { const s = sim(); s.traffic.cars.length = s.traffic.movers.length = s.cables.cars.length = 0; return s }
const put = (car, x, z, yaw, v) => { car.place(x, z, yaw); car.vx = Math.sin(yaw) * v; car.vz = Math.cos(yaw) * v }
/** Drive through points with the foot down below `cap` m/s. */
const follow = (s, points, cap, seconds, near = 5) => {
  const { car } = s, seen = [], todo = [...points]; let t = 0
  for (; t < seconds && todo.length; t += DT) {
    const [x, z] = todo[0]; if (Math.hypot(x - car.x, z - car.z) < near) { todo.shift(); continue }
    const err = wrap(Math.atan2(x - car.x, z - car.z) - car.yaw)
    seen.push(...s.step({ ...IDLE, throttle: car.speed < cap ? 1 : 0, brake: car.speed > cap + 4 ? 1 : 0, steer: clamp(-err * 2.6, -1, 1) }))
  }
  return { seen, left: todo.length, t }
}

test('San Francisco is a full map: 80 stops, twelve landmarks, its own arrow, light and voices', () => {
  const { pickups, destinations, passengers, city: def } = frisco
  assert.equal(frisco.builtIn, false); assert.deepEqual([pickups.length, destinations.length], [40, 40]); assert.equal(def.name, 'San Francisco')
  assert.equal(new Set([...pickups, ...destinations].map(p => `${p.x},${p.z}`)).size, 80); assert.equal(new Set(destinations.map(d => d.name)).size, 40)
  assert.equal(def.arrow, content.arrowThemes.sanFrancisco); assert.equal(def.arrow.style, 'cablecar'); assert.equal(city.theme, 'bay'); assert.ok(city.sea)
  assert.equal(destinations.filter(d => d.landmark).length, 12); assert.equal(city.heroes.length, 12)
  assert.doesNotMatch(JSON.stringify(destinations), /Golden Gate|Transamerica|Coit|Alcatraz|Lombard|Ghirardelli|Painted Ladies|Fisherman/i, 'names are made up')
  const lines = JSON.stringify(passengers); assert.match(lines, /cable car|fog/i); assert.doesNotMatch(lines, /Kite Bay|Tokyo|desert/i)
  for (const d of destinations.slice(0, 5)) { const k = d.name.lastIndexOf(' '); assert.ok(k > 0 && k <= 12 && d.name.length - k <= 13, `${d.name} on a billboard`) }
})

test('the hills are real: steep streets between level crossings, and the waterfront is flat', () => {
  const grade = city.edges.map(e => Math.abs(e.to.y - e.from.y) / (e.len - city.X[0].width))
  assert.ok(Math.max(...grade) > 0.3 && Math.max(...grade) < 0.4, `steepest ${Math.max(...grade).toFixed(2)}`); assert.ok(grade.filter(g => g > 0.15).length > 30, 'not just one hill')
  for (const [i, n] of city.nodes.entries()) { assert.equal(city.height(n.x, n.z), frisco.city.grid.hills[n.j][n.i], `node ${i}`); for (const [x, z] of [[14, 14], [-14, 14], [14, -14]]) assert.ok(Math.abs(city.height(n.x + x, n.z + z) - n.y) < 1e-9, 'a crossing is level') }
  for (const n of city.nodes) if (n.j === 0) assert.equal(n.y, 0)
  for (const m of maps) if (m !== frisco) assert.equal(m.city.grid.hills, undefined)
})

test('going over a crest throws the cab: a hop when slow, a long flight when fast, always back on the same street', () => {
  const crests = city.jumps.filter(j => j.hill); assert.equal(crests.length, 7)
  for (const j of crests) {
    const air = [20, 42, 56].map(v => {
      const s = alone(), { car } = s, lands = []; put(car, j.x - j.dx * 30, j.z - j.dz * 30, Math.atan2(j.dx, j.dz), v); car.boost = 1
      for (let i = 0; i < 60 * 6 && !lands.length; i++) for (const e of s.step({ ...IDLE, throttle: car.speed < v ? 1 : 0, boost: v > 42 })) { assert.notEqual(e.type, 'wall', `${j.name} at ${v}`); if (e.type === 'land') lands.push(e.air) }
      const off = Math.abs((car.x - j.x) * -j.dz + (car.z - j.z) * j.dx); assert.ok(off < 9, `${j.name}: ${off.toFixed(1)} m off line`); assert.ok(lands.length, `${j.name} at ${v}: no flight`); return lands[0]
    })
    assert.ok(air[0] > 0.3 && air[0] < 1, `${j.name} slow ${air[0].toFixed(2)}`); assert.ok(air[1] > 0.8 && air[1] < 1.7, `${j.name} fast ${air[1].toFixed(2)}`); assert.ok(air[2] > air[1] && air[2] < 2.3, `${j.name} boosted ${air[2].toFixed(2)}`)
  }
})

test('traffic stays off the streets where the cab comes down', () => {
  const shut = city.edges.filter(e => e.shut); assert.equal(shut.length, 7)
  const s = sim(); for (let i = 0; i < 60 * 40; i++) { s.step(IDLE); if (i % 30 === 0) for (const c of s.traffic.movers) assert.ok(c.hidden || !c.edge?.shut) }
  for (const n of city.nodes) assert.ok(s.traffic.out.get(n).length, 'nobody is sent into a dead end')
})

test('the crooked street can be driven bend by bend, and the ramps down the middle are the quick way', () => {
  const w = city.works.find(o => o.kind === 'lombard'), { F } = w, { start, leg, bed, side, open } = ZIG, mid = k => start + leg / 2 + k * (leg + bed)
  const slow = alone(), bends = []; put(slow.car, ...F.at(-10, 0), Math.atan2(...F.way), 8); bends.push(F.at(4, 0))
  for (let k = 0; k < w.N; k++) { const v = (side - open / 2) * (k % 2 ? -1 : 1); bends.push(F.at(mid(k), v * 0.75), F.at(mid(k) + 3, v), F.at(mid(k + 1) - 3, v)) } bends.push(F.at(w.end + 6, 0), F.at(F.L + 8, 0))
  const a = follow(slow, bends, 11, 70, 4.5); assert.equal(a.left, 0, `stuck at ${slow.car.x.toFixed(0)},${slow.car.z.toFixed(0)}`); assert.ok(!a.seen.some(e => e.type === 'pit'))
  const fast = alone(); put(fast.car, ...F.at(-10, 0), Math.atan2(...F.way), 20); const b = follow(fast, [F.at(F.L + 8, 0)], 42, 20); assert.equal(b.left, 0); assert.ok(b.seen.some(e => e.type === 'stunt'))
  assert.ok(b.t < a.t / 4, `${b.t.toFixed(1)} s against ${a.t.toFixed(1)} s`)
})

test('the bridge goes to the far shore and back, and nobody falls off by accident', () => {
  const w = city.works.find(o => o.kind === 'bridge'), { F } = w, s = alone(), { car } = s, at = (u, v) => F.at(u, v), loop = Array.from({ length: 11 }, (_, i) => { const a = Math.PI - 0.6 - (i / 10) * (Math.PI * 2 - 1.2); return at(w.END + 51 + Math.cos(a) * 28, Math.sin(a) * 28) })
  put(car, ...at(-20, 5), Math.atan2(...F.way), 20); const { seen, left } = follow(s, [at(60, -5), at(180, -5), at(300, 5), at(340, 7), ...loop, at(320, -5), at(180, -5), at(40, -5), at(-6, -5)], 24, 90, 8)
  assert.equal(left, 0, `stuck at ${car.x.toFixed(0)},${car.z.toFixed(0)}`); assert.ok(!seen.some(e => e.type === 'splash')); assert.ok(car.z > city.bounds.z0)
  for (const side of [-0.5, 0.5]) { const t = alone(); put(t.car, ...at(150, 0), Math.atan2(...F.way) + side, 30); t.car.y = w.y; const out = []; for (let i = 0; i < 240; i++) out.push(...t.step({ ...IDLE, throttle: 1 })); assert.ok(out.some(e => e.type === 'wall')); assert.ok(!out.some(e => e.type === 'splash'), 'the rail holds') }
})

test('past the rails it is the sea, and the shift goes on', () => {
  const s = alone(), { car } = s, w = city.works.find(o => o.kind === 'bridge'), seen = []; car.place(w.x + 30, city.bounds.z0 - 40, 0); car.y = 20
  for (let i = 0; i < 60 * 6; i++) seen.push(...s.step(IDLE).map(e => e.type)); assert.ok(seen.includes('splash') && seen.includes('rescued')); assert.ok(car.z > city.bounds.z0)
})

test('cable cars keep to their rails over every hill, apart from each other, and turn round at the ends', () => {
  const s = sim(), turned = new Set(), seen = new Set(); s.car.place(city.X[0].at, city.Z[8].at, 0)
  for (let i = 0; i < 60 * 300; i++) {
    s.step(IDLE); if (i % 20) continue
    for (const c of s.cables.cars) {
      const { from } = c.track, off = Math.abs((c.x - from.x) * -c.uz + (c.z - from.z) * c.ux); assert.ok(off <= RIGS[c.kind].out + 1e-6); assert.ok(Math.abs(c.y - city.height(c.x, c.z)) < 1.2, `${c.track.name} leaves the road by ${(c.y - city.height(c.x, c.z)).toFixed(2)}`); assert.ok(Math.abs(c.pitch) < 0.45)
      if (c.turn > 0) turned.add(c.id); seen.add(`${c.id} ${c.s < c.L}`)
      for (const o of s.cables.cars) if (o.id > c.id && o.track === c.track && !c.turn && !o.turn && (o.s < o.L) === (c.s < c.L)) assert.ok(Math.hypot(o.x - c.x, o.z - c.z) > RIGS[c.kind].half * 2, 'two in one place')
    }
  }
  assert.ok(turned.size >= 4 && TURN > 0, `${turned.size} turned`); assert.ok(seen.size >= 10, 'all of them get about')
})

test('a cable car rings for the cab in its way, then shoves it, and a cab can always drive off', () => {
  const s = sim(); s.traffic.cars.length = s.traffic.movers.length = 0; const c = s.cables.cars.find(o => o.kind === 'cable' && !o.turn), { car } = s, types = []
  put(car, c.x + c.dx * 22, c.z + c.dz * 22, c.yaw + Math.PI / 2, 0); for (let i = 0; i < 60 * 6; i++) types.push(...s.step(IDLE).map(e => e.type)); assert.ok(types.includes('bell')); assert.ok(Math.hypot(c.x - car.x, c.z - car.z) < 12, 'it waits close by')
  put(car, c.x - c.dx * 30, c.z - c.dz * 30, c.yaw, 35); const hits = []; for (let i = 0; i < 120; i++) hits.push(...s.step({ ...IDLE, throttle: 1 }).filter(e => e.type === 'hit')); assert.ok(hits.length, 'ten tonnes')
  const from = [car.x, car.z]; for (let i = 0; i < 180; i++) s.step({ ...IDLE, throttle: 0, brake: 1 }); for (let i = 0; i < 120; i++) s.step({ ...IDLE, throttle: 1, steer: 1 }); assert.ok(Math.hypot(car.x - from[0], car.z - from[1]) > 8)
})

test('Market Street and the Embarcadero are open from end to end, and so are the streets', () => {
  const half = city.X[0].width / 2, sunk = new Set(['building', 'deck', 'bridge', 'home', 'landmark'])
  for (const b of city.boxes) { if (!sunk.has(b.kind) || b.floating) continue; assert.ok(!city.blocksShortcut(b.x0, b.x1, b.z0, b.z1), `a ${b.kind} in an avenue`); for (const r of city.X) assert.ok(b.x1 <= r.at - half || b.x0 >= r.at + half); for (const r of city.Z) assert.ok(b.z1 <= r.at - half || b.z0 >= r.at + half) }
  for (const a of city.avenues) { const s = alone(), pts = a.points.map(p => [p.x, p.z]), [p, q] = pts; put(s.car, ...p, Math.atan2(q[0] - p[0], q[1] - p[1]), 15); const { left, seen } = follow(s, pts.slice(1), 30, 90, 9); assert.equal(left, 0, a.name); assert.ok(!seen.some(e => e.type === 'wall' || e.type === 'splash'), a.name) }
})

test('the bot works whole shifts here: it delivers, earns, and never gets stuck', () => {
  for (const seed of [3, 8]) {
    const s = sim({ free: false, seed }), bot = new Bot(s); let still = 0, worst = 0, t = 0
    for (; t < 600 && !s.shift.over; t += DT) { s.step(bot.read()); still = s.car.speed < 1.5 && !s.shift.boarding ? still + DT : 0; worst = Math.max(worst, still) }
    assert.ok(s.shift.over); assert.ok(s.shift.delivered >= 4, `${s.shift.delivered} delivered`); assert.ok(s.shift.total > 50000); assert.ok(worst < 6, `stood for ${worst.toFixed(1)} s`)
  }
})

test('content for hills, avenues, rails, crests and bridges is checked', () => {
  const change = f => { const c = structuredClone(frisco.city); f(c); return c }, bad = f => assert.throws(() => content.validateContent(change(f), frisco.passengers, frisco.traffic))
  assert.ok(content.validateContent(frisco.city, frisco.passengers, frisco.traffic))
  bad(c => c.grid.hills.pop()); bad(c => { c.grid.hills[3][3] = NaN }); bad(c => { c.grid.hills[0][0] = 5 }); bad(c => { c.avenues[0].points = [c.avenues[0].points[0]] }); bad(c => { c.avenues[0].points[0].x += 3 }); bad(c => { c.avenues[0].width = 99 })
  bad(c => { c.tracks[0].cars = 0 }); bad(c => { c.tracks[0].kind = 'rocket' }); bad(c => { c.tracks[0].to = c.tracks[0].from }); bad(c => { c.features.find(f => f.kind === 'crest').at = [9, 0] }); bad(c => { c.features.find(f => f.kind === 'crest').edge = 'up' }); bad(c => { c.features.find(f => f.kind === 'bridge').column = 12 })
})

test('until it has sounds of its own the city borrows Kite Bay’s, and its own win as soon as they exist', () => {
  const bank = new Bank({ recorded: false }), id = mapSlot('sanFrancisco'); assert.equal(BORROWED[id], mapSlot('kiteBay'))
  assert.equal(bank.cityClip('music', id), `music-${id}`, 'nothing to borrow'); bank.clips = { 'music-kitebay': {}, 'ambience-kitebay': {} }; assert.equal(bank.cityClip('music', id), 'music-kitebay'); assert.equal(bank.cityClip('ambience', id), 'ambience-kitebay')
  bank.clips[`music-${id}`] = {}; assert.equal(bank.cityClip('music', id), `music-${id}`); assert.equal(bank.cityClip('music', 'tokyo'), 'music-tokyo'); assert.equal(bank.cityClip('music', 'constructor'), 'music-constructor')
})
