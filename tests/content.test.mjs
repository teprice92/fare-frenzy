import test from 'node:test'
import assert from 'node:assert/strict'
import {
  passengers, city, destinations, pickups, traffic, tiers, rules, quote, stunt,
  settle, license, validateContent, validateFare, generateFares, roadDistance
} from '../src/content/index.js'

test('JSON round trip and district coverage', () => {
  const data = { passengers, city, traffic, tiers, rules }
  assert.deepEqual(JSON.parse(JSON.stringify(data)), data)
  assert.equal(validateContent(), true)
  assert.equal(destinations.length, 30)
  assert.equal(new Set(passengers.map(p => p.tier)).size, 5)
  assert.ok(city.ramps.length && city.shortcuts.length)
  assert.equal(roadDistance({x: -200,z: 0}, {x: 200,z: 200}), 600)
})

test('reject broken streets, stops, arrow, traffic and dialogue', () => {
  for (const edit of [
    m => m.pickups[0].x++, m => m.destinations[1].y++,
    m => m.ramps[0].dx = 1, m => m.shortcuts[0].to = m.shortcuts[0].from,
    m => m.arrow.color = 'oops', m => m.grid.width = 8,
    m => m.destinations[1].id = m.destinations[0].id
  ]) {
    const map = structuredClone(city)
    edit(map)
    assert.throws(() => validateContent(map))
  }
  assert.throws(() => validateContent(city, passengers, {...traffic, spawnMin: 400}))
  for (const patch of [{lines:{}}, {tier:'blue'}])
    assert.throws(() => validateContent(city, [{...passengers[0], ...patch}]))
})

test('inclusive distance thresholds, increasing prices, shrinking rings', () => {
  const colors = ['red','orange','yellow','light-green','green']
  colors.forEach((color,i) => {
    const meters = i * 400
    assert.equal(quote(meters).tier, color)
    if (i) {
      assert.equal(quote(meters-1).tier, colors[i-1])
      assert.ok(quote(meters).baseCents > quote(meters-1).baseCents)
      assert.ok(tiers[i].radius < tiers[i-1].radius)
    }
  })
  assert.deepEqual(quote(600), {meters:600, tier:'orange', baseCents:17000, seconds:34})
  for (const v of [-1, NaN, Infinity]) assert.throws(() => quote(v))
})

test('mixed combo escalates, collision keeps tips, groups scale by riders aboard', () => {
  const first = stunt({}, 'near-miss')
  const second = stunt(first, 'drift')
  const third = stunt(second, 'jump')
  assert.deepEqual([first.tipsCents, second.tipsCents, third.tipsCents], [25,100,300])
  const reset = stunt(third, 'collision')
  assert.deepEqual(reset, {tipsCents:300, combo:0})
  assert.equal(stunt(reset, 'jump', 4).tipsCents, 700)
  assert.equal(stunt(first, 'near-miss').tipsCents, 63)
  assert.throws(() => stunt({}, 'boost'))
  assert.throws(() => stunt({}, 'jump', 5))
})

test('cash bonus and clock extension are independent, expiry forfeits everything', () => {
  const f = quote(180)
  for (const [left,rating,add] of [[10,'Speedy',5],[9.9,'Normal',2],[4,'Normal',2],[3,'Slow',0]]) {
    const bonusCents = left * 200
    const result = {rating, bonusCents, payoutCents: 8600 + 75 + bonusCents, addSeconds:add}
    assert.deepEqual(settle(f,left,75), result)
    assert.deepEqual(settle(f,left,75,true), {...result, addSeconds:0})
  }
  for (const left of [0,-0.01])
    assert.deepEqual(settle(f,left,75), {rating:'Bad',bonusCents:0,payoutCents:0,addSeconds:0})
  assert.throws(() => settle(f,21))
})

test('license ladder down to the cent', () => {
  const names = ['No License','E','D','C','B','A','S','Awesome','Crazy']
  ;[0,1,100000,200000,300000,400000,500000,1000000,2000000].forEach((min,i) => {
    assert.equal(license(min), names[i])
    if (i) assert.equal(license(min-1), names[i-1])
  })
})

test('finite reproducible runs, unique riders and pickups, valid routes', () => {
  const first = generateFares(() => 0)
  assert.deepEqual(generateFares(() => 0), first)
  assert.notDeepEqual(generateFares(() => 0.999999), first)
  assert.throws(() => generateFares(() => 1))
  let seed = 17
  for (let i=0; i<50; i++) {
    const run = generateFares(() => (seed = seed * 16807 % 2147483647) / 2147483647)
    assert.equal(new Set(run.map(f => f.pickupId)).size, passengers.length)
    assert.deepEqual(run.map(f => f.stops[0].passengerId), passengers.map(p => p.id))
    for (const fare of run) assert.equal(validateFare(fare), true)
  }
  for (const patch of [{pickupId:'gone'}, {meters:1}, {tier:'green'}, {stops:[]}])
    assert.throws(() => validateFare({...first[0], ...patch}))
})

test('ordered group routes allow two to four distinct riders and destinations', () => {
  const stops = []
  let from = pickups[0], meters = 0
  for (let i=0; i<5; i++) {
    const to = destinations[i]
    meters += roadDistance(from,to)
    from = to
    stops.push({passengerId:passengers[i].id, destinationId:to.id})
    const fare = {pickupId:pickups[0].id, stops, ...quote(meters)}
    if (i === 4) assert.throws(() => validateFare(fare))
    else if (i) {
      assert.equal(validateFare(fare), true)
      assert.throws(() => validateFare({...fare, stops:[stops[0],stops[0]]}))
    }
  }
})
