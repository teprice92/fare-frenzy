// What Taylor's playtests asked for: planted at speed, plenty of fares, the drift left alone (v0.1.1), and a natural body roll (v0.1.2).
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadContent } from '../src/engine/content.js'
import { Bot } from '../src/engine/bot.js'
import { Car } from '../src/engine/car.js'
import { City } from '../src/engine/city.js'
import { LEAN, newLean, stepLean } from '../src/engine/lean.js'
import { Shift } from '../src/engine/shift.js'
import { DT, IDLE, Sim } from '../src/engine/sim.js'
import { rng } from '../src/engine/util.js'

const content = await loadContent()
const city = new City(content.city)
const flat = new City({ ...content.city, ramps: [], shortcuts: [], blocks: Array(8).fill(Array(8).fill('lot')),
  grid: { ...content.city.grid, columnHeights: Array(9).fill(0), rowHeights: Array(9).fill(0) } })

test('the real content loads, not the fallback', () => assert.equal(content.builtIn, false))

test('planted on every street at full gas and full boost', () => {
  for (const boost of [false, true]) for (const roads of [city.X, city.Z]) for (const road of roads) for (const d of [1, -1]) {
    const alongZ = roads === city.X, start = -790 * d
    const car = new Car({ x: alongZ ? road.at + 8 : start, z: alongZ ? start : road.at + 8, heading: alongZ ? (d > 0 ? 0 : Math.PI) : d * Math.PI / 2 }, city)
    let top = 0
    for (let i = 0; i < 3000 && Math.abs(alongZ ? car.z : car.x) < 795; i++) {
      car.boost = 1; car.step({ ...IDLE, throttle: 1, boost }, DT); top = Math.max(top, car.speed)
      assert.ok(car.grounded, `left the road at ${Math.round(car.x)},${Math.round(car.z)}`)
    }
    assert.ok(top > (boost ? 57 : 41.5), `only reached ${top}`)
  }
})

test('road ramps still throw the cab, and hops still hop', () => {
  for (const r of content.city.ramps) for (const [boost, least] of [[false, 1.2], [true, 1.6]]) {
    const car = new Car({ x: r.x - r.dx * 70, z: r.z - r.dz * 70, heading: Math.atan2(r.dx, r.dz) }, city)
    let air = 0
    for (let i = 0; i < 500; i++) { car.boost = 1; car.step({ ...IDLE, throttle: 1, boost }, DT); for (const e of car.events.splice(0)) if (e.type === 'land') air = Math.max(air, e.air) }
    assert.ok(air > least, `${air} s of air`)
  }
  for (const speed of [0, 40]) {
    const car = new Car({ x: 0, z: 0, heading: 0 }, flat); car.vz = speed; car.step({ ...IDLE, hop: true }, DT)
    let air = 0
    for (let i = 0; i < 90; i++) { car.step(IDLE, DT); for (const e of car.events.splice(0)) if (e.type === 'land') air = e.air }
    assert.ok(air > 0.7 && air < 1, `${air} s of air`)
  }
})

test('drift on the flat is exactly the v0.1.0 drift', () => {
  let sum = 0
  for (const v of [20, 30, 40]) for (const k of ['handbrake', 'brake']) for (const side of [1, -1]) {
    const car = new Car({ x: 0, z: 0, heading: 0 }, flat); car.vz = v
    for (let i = 0; i < 70; i++) { car.step({ ...IDLE, throttle: 1, steer: i < 45 ? side : 0, [k]: i < 45 ? 1 : 0 }, DT); sum += (i + 1) * (car.x * 3 + car.z * 7 + car.yaw * 11 + car.speed) }
  }
  assert.ok(Math.abs(sum - 5980048.615767335) < 1e-3, `drift handling changed: ${sum}`)   // recorded from v0.1.0, which Taylor likes
})

const settled = (car, where, yaw) => { const L = newLean(); for (let i = 0; i < 240; i++) stepLean(L, car, where, { x: car.x, z: car.z, yaw }, DT); return L }

test('the cab lies on a side slope instead of tilting against it', () => {
  let slopes = 0
  for (const e of city.edges) for (const side of [0, Math.PI]) {
    const x = (e.from.x + e.to.x) / 2, z = (e.from.z + e.to.z) / 2, yaw = Math.atan2(e.to.x - e.from.x, e.to.z - e.from.z) + Math.PI / 2 + side
    if (Math.abs(e.to.y - e.from.y) < 4) continue
    const car = new Car({ x, z, heading: yaw }, city), L = settled(car, city, yaw)
    const right = { x: x - Math.cos(yaw), z: z + Math.sin(yaw) }, rise = city.height(right.x, right.z) - city.height(x, z)
    assert.ok(Math.abs(Math.tan(L.bank) + rise) < 0.01, 'positive bank is right side down'); slopes++
  }
  assert.ok(slopes > 100)
})

/** Drive the flat lot and record the roll after every step. `plan(i)` gives the inputs. */
const rollTrace = (plan, { speed = 30, steps = 150, dt = DT } = {}) => {
  const car = new Car({ x: 0, z: 0, heading: 0 }, flat), L = newLean(), out = []; car.vz = speed
  for (let i = 0; i < steps; i++) { car.step({ ...IDLE, throttle: car.speed < speed ? 1 : 0, ...plan(i) }, DT); if ((i + 1) % Math.round(dt / DT) === 0) { stepLean(L, car, flat, car, dt); out.push(L.roll) } }
  return out
}
const peak = (t) => Math.max(...t.map(Math.abs))

test('roll leans out of the turn, in proportion to load and speed, and mirrors', () => {
  const held = (steer, speed) => rollTrace(() => ({ steer }), { speed, steps: 60 }).at(-1)
  const gentle = held(0.3, 35), half = held(0.5, 35), hard = held(1, 35)
  assert.ok(gentle < -0.005 && half < gentle * 1.4 && hard < half * 1.6, `${gentle} ${half} ${hard}`)      // right turn, left side down
  assert.ok(Math.abs(hard) < 0.06 && Math.abs(hard + held(-1, 35)) < 1e-3)
  assert.ok(Math.abs(held(1, 4)) < Math.abs(held(1, 8)) * 0.6 && Math.abs(held(1, 8)) < Math.abs(hard), 'less roll when slow')
})

test('roll eases in and out, never jumps, and settles level without rocking', () => {
  for (const drift of [false, true]) {
    const t = rollTrace((i) => (i < 60 ? { steer: 1, handbrake: drift, throttle: 1 } : { throttle: 1 }))
    for (let i = 2; i < t.length; i++) { assert.ok(Math.abs(t[i] - t[i - 1]) < 0.008, 'no jump'); assert.ok(Math.abs(t[i] - 2 * t[i - 1] + t[i - 2]) < 0.0025, 'no kink') }
    assert.ok(Math.max(...t) < 1e-3, 'never rocks past level'); assert.ok(peak(t) < LEAN.max); assert.ok(peak(t.slice(-30)) < 1e-3, 'level again')
  }
})

test('roll holds through a countersteered drift', () => {
  const t = rollTrace((i) => ({ steer: i < 25 ? 1 : -0.6, handbrake: true, throttle: 1 }), { steps: 45 })
  assert.ok(Math.max(...t.slice(10)) < -0.02, 'body flopped to the other side mid-drift')
})

test('roll looks the same at 60 and 30 frames a second', () => {
  const plan = (i) => ({ steer: i < 60 ? 1 : 0 }), a = rollTrace(plan), b = rollTrace(plan, { dt: DT * 2 })
  b.forEach((v, i) => assert.ok(Math.abs(v - a[i * 2 + 1]) < 0.004))
})

test('fares are close together', () => {
  let close = 0, all = 0
  for (let seed = 1; seed <= 40; seed++) {
    const { waiting } = new Shift(content, rng(seed)); assert.ok(waiting.length >= 30)
    for (const d of content.destinations) { all++; if (waiting.some((w) => Math.abs(w.x - d.x) + Math.abs(w.z - d.z) <= 200)) close++ }
  }
  assert.ok(close / all > 0.95, `${close} of ${all} drop-offs have a fare one block away`)
})

test('fares are restocked before they thin out', () => {
  const shift = new Shift(content, rng(3), { free: true }), car = { x: 0, z: 0, speed: 0, grounded: true, boost: 0, drifting: false, slip: 0 }
  for (let n = 0; n < 40; n++) {
    Object.assign(car, { x: shift.waiting[0].x, z: shift.waiting[0].z })
    for (let i = 0; i < 90 && !shift.fare; i++) shift.step(car, DT)
    while (shift.fare) { Object.assign(car, { x: shift.fare.goal.x, z: shift.fare.goal.z }); shift.step(car, DT) }
    assert.equal(shift.delivered, n + 1); assert.ok(shift.waiting.length >= 24, `${shift.waiting.length} left`)
  }
})

test('a whole shift runs to the end', () => {
  const sim = new Sim(content, { seed: 5, city }), bot = new Bot(sim)
  for (let i = 0; i < 60 * 200 && !sim.shift.over; i++) sim.step(bot.read())
  assert.ok(sim.shift.over && sim.shift.delivered > 0 && sim.shift.total > 0)
})
