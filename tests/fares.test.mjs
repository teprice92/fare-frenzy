import test from 'node:test'
import assert from 'node:assert/strict'
import {
  tiers, groups, rules, generateFares, validateFare, pickups, destinations,
  roadDistance, quote, stunt, settle
} from '../src/content/index.js'

test('each batch fills the class weights and respects distance and value bands', () => {
  assert.equal(new Set(tiers.map(t => t.color)).size, 5)
  for (const groups of [true, false]) {
    const batch = generateFares(() => 0.5, { groups })
    assert.equal(batch.length, 30)
    if (!groups) assert.ok(batch.every(f => f.stops.length === 1))
    for (const [i, tier] of tiers.entries()) {
      const fares = batch.filter(f => f.tier === tier.id)
      assert.equal(fares.length, tier.spawnWeight)
      assert.ok(fares.length > 0)
      assert.equal(tier.minBaseCents, quote(tier.minMeters).baseCents)
      const next = tiers[i + 1]
      for (const f of fares) {
        assert.ok(f.meters >= tier.minMeters && f.baseCents >= tier.minBaseCents)
        if (next) assert.ok(f.meters < next.minMeters && f.baseCents < next.minBaseCents)
      }
    }
  }
})

test('Kite Bay parties use distinct ordered stops and one whole-route quote', () => {
  const parties = generateFares(() => 0).filter(f => f.stops.length > 1)
  assert.deepEqual(parties.map(f => f.stops.length).sort(), [2, 3, 4])
  assert.deepEqual(new Set(parties.map(f => f.groupName)), new Set(groups.map(g => g.name)))
  for (const fare of parties) {
    assert.equal(validateFare(fare), true)
    let from = pickups.find(p => p.id === fare.pickupId)
    let distance = 0
    for (const stop of fare.stops) {
      const to = destinations.find(d => d.id === stop.destinationId)
      distance += roadDistance(from, to)
      from = to
    }
    assert.equal(fare.meters, distance)
    assert.equal(fare.baseCents, 5000 + 20 * distance)
    assert.equal(fare.seconds, 14 + Math.ceil(distance / 30))
    for (const key of ['destinationId', 'passengerId']) {
      const bad = structuredClone(fare)
      bad.stops[1][key] = bad.stops[0][key]
      assert.throws(() => validateFare(bad))
    }
    assert.throws(() => validateFare({ ...fare, baseCents: fare.baseCents * fare.stops.length }))
  }
})

test('tips follow remaining riders, reset on impact and bank only on success', () => {
  const fare = generateFares(() => 0).find(f => f.stops.length === 4)
  assert.ok(rules.speedMps > 0 && rules.speedSeconds > 0)
  let chain = stunt({}, 'speed', 4)
  chain = stunt(chain, 'drift', 3)
  assert.deepEqual(chain, { combo: 2, tipsCents: 325 })
  chain = stunt(chain, 'collision', 2)
  assert.deepEqual(chain, { combo: 0, tipsCents: 325 })
  chain = stunt(chain, 'near-miss', 2)
  chain = stunt(chain, 'jump', 1)
  assert.deepEqual(chain, { combo: 2, tipsCents: 525 })
  assert.equal(settle(fare, 1.25, chain.tipsCents).payoutCents, fare.baseCents + 525 + 250)
  assert.equal(settle(fare, 0, chain.tipsCents).payoutCents, 0)
  assert.throws(() => stunt(chain, 'speed', 0))
})
