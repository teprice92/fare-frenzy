// v0.2 in the engine: groups stop by stop, tips by headcount, the speed tip, and what counts as a hard collision.
import test from 'node:test'
import assert from 'node:assert/strict'
import { loadContent } from '../src/engine/content.js'
import { Bot } from '../src/engine/bot.js'
import { City } from '../src/engine/city.js'
import { HARD, Shift } from '../src/engine/shift.js'
import { DT, IDLE, Sim } from '../src/engine/sim.js'
import { rng } from '../src/engine/util.js'

const sets = { content: await loadContent(), fallback: await loadContent(null) }
const idle = () => ({ x: 0, z: 0, speed: 0, grounded: true, boost: 0, drifting: false, slip: 0 })
const go = (car, to, speed = 0) => Object.assign(car, { x: to.x, z: to.z, speed })
const start = (content, want, opts) => {
  const shift = new Shift(content, rng(4), { clock: 500, ...opts }), car = idle(), fare = shift.waiting.find(want)
  assert.ok(fare); go(car, fare); while (!shift.fare) shift.step(car, DT)
  assert.equal(shift.fare, fare); go(car, { x: 9999, z: 9999 }); shift.events.length = 0
  return { shift, car, fare }
}
const solo = (w) => w.size === 1, group = (w) => w.size > 1

for (const [name, content] of Object.entries(sets)) {
  test(`${name}: a group is dropped in order and pays once, at the last stop`, () => {
    const parties = new Shift(content, rng(4)).waiting.filter(group)
    assert.ok(parties.length >= 2)
    for (const { name: who } of parties) {
      const { shift, car, fare } = start(content, (w) => w.name === who), first = fare.quote.stops, total = fare.size
      const clock0 = shift.clock; let steps = 0
      go(car, fare.stops.at(-1).goal); shift.step(car, DT); steps++; assert.equal(fare.leg, 0, 'the last stop does not count early')
      for (let k = 0; k < total; k++) {
        assert.equal(shift.target.id, first[k].destinationId); assert.equal(fare.rider.id, first[k].passengerId); assert.equal(fare.aboard, total - k)
        assert.equal(shift.total, 0); assert.equal(shift.delivered, 0)
        go(car, fare.goal, 10); shift.step(car, DT); steps++; assert.equal(shift.fare?.leg, k, 'driving through is not a stop')
        const tips = shift.chain.tipsCents, before = shift.chain.combo
        shift.stunt('drift', car, ''); assert.equal(shift.chain.tipsCents - tips, Math.round(50 * (1 + before * 0.5) * (total - k)), 'tips by riders aboard')
        car.speed = 0; shift.step(car, DT); steps++
      }
      assert.equal(shift.fare, null); assert.equal(shift.delivered, 1)
      const paid = shift.events.filter((e) => e.type === 'delivered'); assert.equal(paid.length, 1)
      assert.equal(shift.events.filter((e) => e.type === 'dropoff').length, total - 1)
      assert.equal(shift.total, paid[0].baseCents + paid[0].tipsCents + paid[0].bonusCents); assert.equal(paid[0].baseCents, fare.quote.baseCents)
      assert.ok(Math.abs(shift.clock - (clock0 - steps * DT + paid[0].addSeconds)) < 1e-6)
    }
  })
  test(`${name}: a pickup adds the time its distance needs to the shift clock, once, and never in free drive`, () => {
    const picks = [...content.tiers.map((t) => (w) => w.tier.id === t.id && solo(w)), group]; let checked = 0
    for (const want of picks) for (const free of [false, true]) {
      const shift = new Shift(content, rng(4), { free, clock: 100 }), car = idle(), fare = shift.waiting.find(want); if (!fare) continue
      let steps = 0; const step = () => { shift.step(car, DT); steps++ }
      go(car, fare); step(); assert.ok(shift.boarding); if (!free) assert.ok(Math.abs(shift.clock - (100 - steps * DT)) < 1e-6, 'nothing until they are in')
      while (!shift.fare) step()
      const got = shift.events.filter((e) => e.type === 'pickup'); assert.equal(got.length, 1); const need = Math.round(1 + fare.quote.meters / 34); assert.equal(got[0].addSeconds, free ? 0 : need)
      assert.equal(shift.left, free ? Infinity : fare.quote.seconds, 'the riders\u2019 timer is as quoted')
      go(car, { x: 9999, z: 9999 }); for (let i = 0; i < 30; i++) step()
      if (free) assert.equal(shift.clock, Infinity); else assert.ok(Math.abs(shift.clock - (100 - steps * DT + need)) < 1e-6)
      checked++
    }
    assert.ok(checked >= 8)
  })
  test(`${name}: each fare taken in a shift tightens the next grant, whether or not it was delivered`, () => {
    const shift = new Shift(content, rng(4), { clock: 5000 }), car = idle(), got = []
    for (let n = 0; n < 5; n++) {
      const fare = shift.waiting.find(solo); go(car, fare); while (!shift.fare) shift.step(car, DT)
      const e = shift.events.findLast((o) => o.type === 'pickup'); assert.equal(e.addSeconds, content.grant(fare.quote, n)); got.push(e.addSeconds / (1 + fare.quote.meters / 34))
      if (n % 2) { go(car, { x: 9999, z: 9999 }); while (shift.fare) shift.step(car, DT) } else { go(car, fare.goal); shift.step(car, DT) }
    }
    assert.deepEqual([shift.taken, shift.delivered, shift.lost], [5, 3, 2]); assert.ok(got[4] < got[0] * 0.95)
  })
  test(`${name}: running out of time loses the whole group fare`, () => {
    const { shift, car, fare } = start(content, group)
    go(car, fare.goal); shift.step(car, DT); assert.equal(fare.leg, 1); shift.stunt('jump', car, '')
    go(car, { x: 9999, z: 9999 }); while (shift.fare) shift.step(car, DT)
    assert.deepEqual([shift.total, shift.delivered, shift.lost], [0, 0, 1]); assert.equal(shift.events.find((e) => e.type === 'bail').aboard, fare.size - 1)
  })
  test(`${name}: speed pays once per stretch held, only with someone aboard`, () => {
    const { speedMps, speedSeconds, tips } = content.rules, { shift, car } = start(content, solo), run = (s) => { for (let i = 0; i < Math.round(s / DT); i++) shift.step(car, DT) }
    car.speed = speedMps - 0.1; run(speedSeconds * 2); assert.equal(shift.chain.tipsCents, 0)
    car.speed = speedMps; run(speedSeconds - 0.1); car.speed = 5; run(0.1); car.speed = speedMps; run(speedSeconds - 0.1); assert.equal(shift.chain.tipsCents, 0, 'easing off starts it again')
    shift.crash(); run(speedSeconds - 0.1); assert.equal(shift.chain.tipsCents, 0, 'so does a crash')
    run(0.2); assert.equal(shift.chain.tipsCents, tips.speed); run(speedSeconds); assert.equal(shift.chain.combo, 2); assert.equal(car.boost, 0)
    const empty = new Shift(content, rng(4), { free: true }), c = go(idle(), { x: 9999, z: 9999 }, speedMps + 5); for (let i = 0; i < 600; i++) empty.step(c, DT)
    assert.equal(empty.events.length, 0)
  })
  test(`${name}: a crash takes the combo and leaves the tips`, () => {
    const { shift, car } = start(content, solo); for (let i = 0; i < 3; i++) shift.stunt('drift', car, '')
    const { tipsCents } = shift.chain; shift.events.length = 0
    for (let i = 0; i < 10; i++) { shift.crash(); shift.step(car, DT) }
    assert.deepEqual(shift.chain, { combo: 0, tipsCents }); assert.equal(shift.events.filter((e) => e.type === 'comboLost').length, 1); assert.equal(shift.events.filter((e) => e.type === 'say').length, 1, 'one crash, one complaint')
  })
}

test('hard hits on traffic and walls cost the combo, scrapes do not', () => {
  const sim = new Sim(sets.content, { seed: 2, clock: 500 }), { shift, car } = sim
  const w = shift.waiting.find(solo); car.place(w.x, w.z, 0); while (!shift.fare) sim.step(IDLE)
  for (const [type, hard] of Object.entries(HARD)) for (const [power, lost] of [[hard - 0.1, false], [hard, true]]) {
    for (let i = 0; i < 60; i++) sim.step(IDLE)
    shift.chain = { combo: 3, tipsCents: 500 }; const step = sim.traffic.step
    if (type === 'wall') car.events.push({ type, power, x: 0, z: 0 }); else sim.traffic.step = () => [{ type, power, x: 0, z: 0 }]
    sim.step(IDLE); sim.traffic.step = step
    assert.deepEqual(shift.chain, { combo: lost ? 0 : 3, tipsCents: 500 }, `${type} at ${power}`)
  }
})

test('the bot carries a group through every stop', () => {
  const content = { ...sets.content, traffic: { ...sets.content.traffic, maxCars: 20 } }, city = new City(content.city)
  for (const g of [{ name: 'Tin Finch Press' }, { name: 'Pier Double Act' }, { name: 'Foamcrest Relay' }]) {
    const sim = new Sim(content, { seed: 3, clock: 400, city }), bot = new Bot(sim), { shift, car } = sim
    const w = shift.waiting.find((o) => o.name === g.name); car.place(w.x, w.z, 0); const seen = []
    for (let i = 0; i < 60 * 90 && shift.delivered + shift.lost < 1; i++) for (const e of sim.step(shift.fare ? bot.read() : IDLE)) if (['dropoff', 'delivered', 'bail'].includes(e.type)) seen.push(e.type)
    assert.deepEqual(seen, [...Array(w.size - 1).fill('dropoff'), 'delivered'], g.name)
  }
})
