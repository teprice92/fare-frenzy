// v0.13.0: landmarks that fares end at, ramps that pay, and holes you can always get out of.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { landmarkShare, validateContent } from '../src/content/index.js'
import { withLandmarks } from '../src/content/landmarks.js'
import { loadMaps } from '../src/engine/content.js'
import { City } from '../src/engine/city.js'
import { colorOf, iconOf, isKind, KINDS } from '../src/engine/landmarkKinds.js'
import { Shift } from '../src/engine/shift.js'
import { DT, IDLE, PIT_LIMIT, Sim } from '../src/engine/sim.js'
import { clamp, wrap } from '../src/engine/util.js'

const maps = await loadMaps(), worlds = new Map(maps.map((m) => [m, new City(m.city)]))
const dice = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647
const alone = (m) => { const sim = new Sim(m, { seed: 1, free: true, city: worlds.get(m) }); sim.traffic.cars.length = sim.traffic.movers.length = 0; return sim }
/** Drive through points, foot down below `cap` m/s. Returns what happened. */
const follow = (sim, points, cap, seconds) => {
  const { car } = sim, seen = [], todo = [...points]
  for (let i = 0; i < seconds * 60 && todo.length; i++) {
    const [x, z] = todo[0]; if (Math.hypot(x - car.x, z - car.z) < 6) { todo.shift(); continue }
    seen.push(...sim.step({ ...IDLE, throttle: car.speed < cap ? 1 : 0, steer: clamp(-wrap(Math.atan2(x - car.x, z - car.z) - car.yaw) * 2.6, -1, 1) }))
  }
  return { seen, left: todo.length }
}

test('ten to twelve landmarks a map, each with a name of its own, an icon, a colour and a model', () => {
  const view = ['View', 'More', 'Bay'].map((f) => readFileSync(new URL(`../src/engine/landmark${f}.js`, import.meta.url), 'utf8')).join('\n')
  for (const [m, c] of worlds) {
    assert.ok(c.heroes.length >= 10 && c.heroes.length <= 12, `${m.id}: ${c.heroes.length}`)
    assert.equal(c.heroes.length, m.destinations.filter((d) => d.landmark).length, 'every one asked for is built')
    assert.equal(new Set(c.heroes.map((h) => h.kind)).size, c.heroes.length); assert.equal(new Set(c.heroes.map((h) => h.name)).size, c.heroes.length)
    for (const h of c.heroes) { assert.match(iconOf(h.kind), /^M/); assert.match(colorOf(h.kind), /^#[0-9a-f]{6}$/) }
  }
  for (const kind of Object.keys(KINDS)) assert.match(view, new RegExp(`^  ${kind}\\(k\\)`, 'm'), `no model for ${kind}`)
  assert.ok(!isKind('constructor')); assert.throws(() => withLandmarks([{ id: 'poi-11', x: 0, z: 0 }], 16, { 99: ['castle', 1, 1] }), /99/)
})

test('landmarks stand off the roads, and their forecourts are open ground beside the crossing', () => {
  for (const [m, c] of worlds) {
    const half = c.X[0].width / 2
    for (const h of c.heroes) {
      for (const r of c.X) assert.ok(h.x1 <= r.at - half || h.x0 >= r.at + half, `${m.id} ${h.name} on a street`)
      for (const r of c.Z) assert.ok(h.z1 <= r.at - half || h.z0 >= r.at + half, `${m.id} ${h.name} on a street`)
      assert.ok(Math.hypot(h.drop.x - h.node.x, h.drop.z - h.node.z) < 36)
      for (let k = 0; k < 16; k++) for (const r of [0, 4, 8]) {
        const p = { x: h.drop.x + Math.cos(k) * r, z: h.drop.z + Math.sin(k) * r }, { x, z } = p; let hit = false
        c.collide(p, 1.2, c.height(x, z), 1.6, () => { hit = true }); assert.ok(!hit && !c.pitAt(x, z), `${m.id} ${h.name}: something in the drop-off at ${x},${z}`)
      }
    }
  }
})

test('most fares end at a landmark on every map, long ones above all, and the classes keep their numbers', () => {
  assert.ok(landmarkShare > 0.5)
  for (const m of maps) {
    const marks = new Set(m.destinations.filter((d) => d.landmark).map((d) => d.id)), random = dice(7), got = {}, ends = new Set(); let filler = 0
    for (let i = 0; i < 60; i++) {
      const count = {}; for (const f of m.generateFares(random)) { const end = f.stops.at(-1).destinationId; count[f.tier] = (count[f.tier] || 0) + 1; const g = got[f.tier] ||= [0, 0]; g[0]++; if (marks.has(end)) { g[1]++; ends.add(end) } else filler++ }
      for (const n of Object.values(count)) assert.equal(n, 6)
    }
    const share = (tiers) => tiers.reduce((a, t) => a + got[t][1], 0) / tiers.reduce((a, t) => a + got[t][0], 0), all = share(Object.keys(got))
    assert.ok(all > 0.55, `${m.id}: ${all.toFixed(2)}`); assert.ok(share(['light-green', 'green']) > 0.6); assert.ok(share(['light-green', 'green']) > share(['red']), 'a 200 m hop has few to choose from'); for (const t of Object.keys(got)) assert.ok(share([t]) > 0.35, `${m.id} ${t}: ${share([t]).toFixed(2)}`)
    assert.equal(ends.size, marks.size, 'every landmark gets fares'); assert.ok(filler > 0, 'and so do other places')
  }
})

test('a landmark fare is priced to the crossing and ends on the forecourt', () => {
  for (const m of maps) {
    const sim = alone(m), all = sim.shift.waiting.flatMap((f) => f.stops), to = all.filter((s) => s.goal.landmark); assert.ok(to.length > 10)
    for (const { goal } of to) { const d = m.destinations.find((o) => o.id === goal.id); assert.equal(goal.x, d.drop.x); assert.equal(goal.z, d.drop.z); assert.equal(goal.name, d.name) }
  }
})

test('landmarks on every side: from any pickup there is one to go to, whatever the class', () => {
  for (const m of maps) {
    const marks = m.destinations.filter((d) => d.landmark), mid = (k) => (Math.min(...m.destinations.map((d) => d[k])) + Math.max(...m.destinations.map((d) => d[k]))) / 2, [x, z] = [mid('x'), mid('z')]
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) assert.ok(marks.filter((d) => (d.x - x) * a >= 0 && (d.z - z) * b >= 0).length >= 2, `${m.id}: a bare corner ${a},${b}`)
    for (const t of m.tiers.slice(1, 4)) assert.ok(m.pickups.filter((p) => marks.some((d) => m.quote(m.roadDistance?.(p, d) ?? Math.abs(p.x - d.x) + Math.abs(p.z - d.z)).tier === t.id)).length >= m.pickups.length * 0.8, `${m.id} ${t.id}`)
  }
})

test('people come out of landmarks and hail cabs, priced like anyone else', () => {
  for (const m of maps) {
    assert.equal(m.doors.length, m.destinations.filter((d) => d.landmark).length); const random = dice(11); let out = 0, all = 0; const from = new Set()
    for (let i = 0; i < 40; i++) for (const f of m.generateFares(random)) { all++; const door = m.doors.find((d) => d.id === f.pickupId); if (!door) continue; out++; from.add(door.id); const [stop] = f.stops, to = m.destinations.find((d) => d.id === stop.destinationId); assert.notEqual(to.id.slice(4), door.id.slice(5)); assert.equal(f.meters, Math.abs(to.x - door.x) + Math.abs(to.z - door.z)); assert.equal(f.baseCents, m.quote(f.meters).baseCents) }
    assert.ok(out / all > 0.02 && out / all < 0.15, `${m.id}: ${(out / all).toFixed(3)}`); assert.ok(from.size >= 8, `${m.id}: only ${from.size} doors used`)
  }
})

test('the next fare hardly ever goes back to where the last one ended, and re-aiming one changes neither its price nor its time', () => {
  for (const m of maps) {
    let same = 0, n = 0
    for (let seed = 1; seed <= 100; seed++) {
      const s = new Shift(m, dice(seed * 7919), { free: true }), pick = dice(seed * 104729); let at = { x: 0, z: 0 }, last = null
      for (let k = 0; k < 10; k++) {
        const near = [...s.waiting].sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)), w = near[Math.floor(pick() * 3)]; s.waiting.splice(s.waiting.indexOf(w), 1); n++; if (w.stops[0].goal.id === last) same++
        const before = new Map(s.waiting.map((f) => [f, [f.quote.baseCents, f.quote.seconds, f.quote.meters]])); w.leg = w.size - 1; s.fare = w; at = w.goal; last = w.goal.id; s.clear(); const here = m.destinations.find((d) => d.id === last); assert.ok(s.waiting.length >= 20 && !s.waiting.some((f) => f.x === here.x && f.z === here.z), 'no fare without a drive to it')
        for (const f of s.waiting) { const d = m.destinations.find((o) => o.id === f.stops[0].goal.id); if (f.size === 1) assert.equal(Math.abs(d.x - f.x) + Math.abs(d.z - f.z), f.quote.meters); assert.equal(f.quote.stops[0].destinationId, d.id); if (before.has(f)) assert.deepEqual([f.quote.baseCents, f.quote.seconds, f.quote.meters], before.get(f)) }
      }
    }
    assert.ok(same / n < 0.06, `${m.id}: ${same} of ${n}`)
  }
})

test('every landmark has a plaza, clear of the drop-off, the streets, walls and holes', () => {
  for (const [m, c] of worlds) {
    assert.equal(c.plazas.length, c.heroes.length); const half = c.X[0].width / 2
    for (const { h, flags, queue, fans, cars, ropes, pots, door, podium } of c.plazas) {
      assert.ok(flags.length >= 3 && fans.length >= 3 && podium, `${m.id} ${h.name}`); if (door) assert.ok(queue.length >= 5, `${m.id} ${h.name}`)
      for (const p of [...flags, ...queue, ...fans, ...cars, ...ropes, ...pots, door, podium].filter(Boolean)) {
        assert.ok(Math.hypot(p.x - h.drop.x, p.z - h.drop.z) > 9.2, `${m.id} ${h.name}: in the ring`); assert.ok(!c.pitAt(p.x, p.z)); assert.ok(c.X.every((s) => Math.abs(p.x - s.at) > half) && c.Z.every((s) => Math.abs(p.z - s.at) > half), `${m.id} ${h.name}: in the road`)
      }
      for (const p of cars) assert.ok(c.parked.some((o) => o.x === p.x && o.z === p.z))
    }
    assert.ok(c.plazas.filter((p) => p.door).length >= c.plazas.length - 2)
  }
})

test('content with a landmark or a feature that makes no sense is refused; one the engine has never heard of is just not built', () => {
  const m = maps.find((o) => o.id === 'lasVegas'), change = (f) => { const c = structuredClone(m.city); f(c); return c }
  assert.equal(validateContent(m.city), true)
  for (const f of [(c) => { c.destinations.find((d) => d.landmark).corner = [0, 1] }, (c) => { c.destinations.find((d) => d.landmark).drop.x += 90 }, (c) => { c.features[0].block = [40, 1] }, (c) => { c.features[0].dir = 'up' }, (c) => { delete c.features[1].name }]) assert.throws(() => validateContent(change(f)))
  const odd = new City(change((c) => { c.destinations.find((d) => d.landmark).landmark = 'moonBase'; c.features.push({ kind: 'loop', name: 'LOOP', block: [0, 0] }) })); assert.equal(odd.heroes.length, worlds.get(m).heroes.length - 1)
})

test('pits, roofs and pillars keep off the streets and the shortcuts, and bridges clear the traffic', () => {
  for (const [m, c] of worlds) {
    const half = c.X[0].width / 2, over = (o) => [...c.X.map((r) => o.x0 < r.at + half && o.x1 > r.at - half), ...c.Z.map((r) => o.z0 < r.at + half && o.z1 > r.at - half)].some(Boolean), sea = (o) => o.x1 > c.bounds.x1 || o.z0 < c.bounds.z0
    for (const p of c.pits) { assert.ok(!over(p), `${m.id}: a hole in the road`); assert.ok(!c.blocksShortcut(p.x0, p.x1, p.z0, p.z1)) }
    for (const p of c.posts) assert.ok(!over(p))
    for (const s of c.slabs) if (over(s) && !sea(s) && s.look !== 'wood') { assert.equal(s.look, 'deck'); assert.ok(s.y0 - Math.max(c.height(s.x0, s.z0), c.height(s.x1, s.z1)) > 4.5, `${m.id}: low bridge`) }
  }
})

test('every map has marked jumps, a pitfall and something high up', () => {
  for (const [m, c] of worlds) {
    const kinds = new Set(m.city.features.map((f) => f.kind)); assert.ok(c.jumps.filter((j) => j.name).length >= 5, m.id); assert.ok(c.pits.length >= 2, m.id)
    for (const k of ['site', 'rooftops', 'corkscrew', 'flyover']) assert.ok(kinds.has(k), `${m.id} ${k}`)
  }
})

test('every ramp pays: full gas over it is a stunt tip', () => {
  for (const m of maps) for (const j of worlds.get(m).jumps) {
    if (['SKYWAY', 'BOARDWALK'].includes(j.name) || /SPIRAL/.test(j.name)) continue       // a bridge, a walk, and the garages below
    const sim = alone(m), { car } = sim, seen = []; car.place(j.x - j.dx * 45, j.z - j.dz * 45, Math.atan2(j.dx, j.dz))
    for (let i = 0; i < 60 * 9 && !seen.some((e) => e.type === 'stunt'); i++) seen.push(...sim.step({ ...IDLE, throttle: 1 }))
    assert.ok(seen.some((e) => e.type === 'stunt' && / AIR$/.test(e.label)), `${m.id} ${j.name || 'road ramp'}`)
  }
})

test('a garage can be driven round, up and off the roof', () => {
  for (const m of maps) {
    const j = worlds.get(m).jumps.find((o) => /SPIRAL/.test(o.name)), sim = alone(m), { car } = sim, at = (u, v) => [j.x + j.dx * u - j.dz * v * 1, j.z + j.dz * u + j.dx * v]
    car.place(j.x - j.dx * 20, j.z - j.dz * 20, Math.atan2(j.dx, j.dz))
    // The sign stands 22 m before the middle, 28.5 m to one side: all the way round, then across the roof.
    const way = [[24, 0], [49, -2], [50.500, -18], [50.500, -40], [49, -56], [30, -57], [2, -57], [-6, -50], [-5, -34], [6, -28.5], [30, -28.5]].map(([u, v]) => at(u, v)); const { seen, left } = follow(sim, way, 13, 40)
    assert.equal(left, 0, `${m.id}: stuck at ${car.x.toFixed(0)},${car.z.toFixed(0)}`); assert.ok(car.y - j.y > 9, `${m.id}: only ${(car.y - j.y).toFixed(1)} m up`)
    for (let i = 0; i < 60 * 6 && !seen.some((e) => e.type === 'stunt'); i++) seen.push(...sim.step({ ...IDLE, throttle: 1 })); assert.ok(seen.some((e) => e.type === 'stunt'), `${m.id}: no tip`)
  }
})

test('nobody stays in a hole: water puts the cab back on the road, and so does a dry pit in the end', () => {
  for (const [m, c] of worlds) for (const p of c.pits) {
    const sim = alone(m), { car } = sim, seen = []; car.place((p.x0 + p.x1) / 2 + (p.x1 - p.x0) * 0.2, (p.z0 + p.z1) / 2, 1); car.y = c.floor(car.x, car.z)
    let t = 0; for (; t < PIT_LIMIT + 6 && (t < 1 || c.pitAt(car.x, car.z)); t += DT) seen.push(...sim.step(IDLE))
    assert.ok(!c.pitAt(car.x, car.z), `${m.id} ${p.look}: still down there`); assert.equal(seen.filter((e) => e.type === 'rescued').length, 1); assert.ok(p.water ? t < 4 : t < PIT_LIMIT + 1); assert.ok(!seen.some((e) => e.type === 'stunt'))
    for (let i = 0; i < 120; i++) sim.step({ ...IDLE, throttle: 1 }); assert.ok(car.speed > 10, 'and drives on')
  }
})

test('a dry pit has a way out under its own power', () => {
  for (const [m, c] of worlds) for (const p of c.pits.filter((o) => o.exit)) {
    const sim = alone(m), { car } = sim, x = p.exit.axis === 'x', mid = [(p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2]; car.place(...mid, x ? Math.PI / 2 : 0); car.y = c.floor(car.x, car.z)
    const { seen } = follow(sim, [x ? [p.x1 + 14, mid[1]] : [mid[0], p.z1 + 14]], 30, PIT_LIMIT); assert.ok(!c.pitAt(car.x, car.z) && !seen.some((e) => e.type === 'rescued'), `${m.id} ${p.look}`)
  }
})

test('off the end of the pier is a swim, not the end of the shift', () => {
  const m = maps.find((o) => o.id === 'kiteBay'), sim = alone(m), { car } = sim, j = worlds.get(m).jumps.find((o) => o.name === 'PIER JUMP'), seen = []
  car.place(j.x - 40, j.z + 12, Math.PI / 2); car.y = j.y + 0.3; for (let i = 0; i < 60 * 9; i++) seen.push(...sim.step({ ...IDLE, throttle: 1 }).map((e) => e.type))
  assert.ok(seen.includes('splash')); assert.ok(seen.includes('rescued')); assert.ok(car.x < worlds.get(m).bounds.x1 && !sim.shift.over)
})
