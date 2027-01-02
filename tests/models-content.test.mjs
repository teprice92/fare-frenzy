import test from 'node:test'
import assert from 'node:assert/strict'
import { drivers, maps, cabModels, passengerModels, validatePassengerModels, validateDrivers } from '../src/content/index.js'

test('each driver has a distinct cab, livery, direction and six original takes', () => {
  assert.deepEqual(Object.fromEntries(drivers.map(d => [d.id, d.cab.model])), {
    pippa: 'Yellow', bram: 'Cruiser', tansy: '4x4', orris: 'Kei',
    velva: 'Convertible', kip: 'Van', nori: 'Hatch', suzu: 'EV',
    taylor: 'Convertible', marshall: '4x4'
  })
  assert.equal(new Set(cabModels).size, 12)
  assert.equal(new Set(drivers.map(d => d.direction)).size, 10)
  assert.equal(new Set(drivers.map(d => d.cab.livery)).size, 10)
  const lines = drivers.flatMap(d => ['pickup', 'nearMiss', 'shiftEnd'].flatMap(key => {
    assert.equal(d.voice[key].length, 2)
    return d.voice[key].map(line => line.trim().toLowerCase())
  }))
  assert.equal(new Set(lines).size, 60)
})

test('driver validation catches unusable production data', () => {
  for (const patch of [
    d => { d.cab.model = 'yellow' }, d => { d.cab.livery = '' },
    d => { d.direction = ' ' }, d => { delete d.voice },
    d => { d.voice.pickup.pop() }, d => { d.voice.nearMiss = Array(2) },
    d => { d.voice.shiftEnd = ['Bye', 'Bye '] }
  ]) {
    const rows = structuredClone(drivers)
    patch(rows[0])
    assert.throws(() => validateDrivers(rows), /model|direction|takes/)
  }
})

test('every local persona resolves and only Kite Bay mixes regional sets', () => {
  assert.equal(validatePassengerModels(), true)
  assert.deepEqual(Object.keys(passengerModels).sort(), maps.map(m => m.id).sort())
  for (const map of maps) {
    const row = passengerModels[map.id]
    assert.deepEqual(new Set(Object.keys(row)), new Set(map.passengers.map(p => p.persona)))
    assert.equal(new Set(Object.values(row)).size, map.id === 'kiteBay' ? 5 : 3)
    for (const value of [undefined, map.id === 'kiteBay' ? 'Unknown' : row.hurried === 'Business' ? 'Gamer' : 'Business'])
      assert.throws(() => validatePassengerModels({
        ...passengerModels, [map.id]: { ...row, hurried: value }
      }), /passenger model/)
  }
})
