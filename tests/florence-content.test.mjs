import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as content from '../src/content/index.js'

const [florence, bay] = content.maps

test('title order, legacy exports and independent gateway bundles', () => {
  assert.deepEqual(content.maps.map(m => m.id), ['florence', 'kiteBay', 'lasVegas', 'tokyo', 'sanFrancisco'])
  assert.equal(content.validateContent(), true)
  for (const m of content.maps) {
    assert.equal(m.validateContent(), true)
    for (const key of ['grid', 'destinations', 'pickups']) assert.equal(m[key], m.city[key])
    for (const key of ['rules','tiers','quote','settle','stunt','license','roadDistance'])
      assert.equal(m[key], content[key])
  }
  for (const key of ['city','traffic','passengers','groups','generateFares','validateFare'])
    assert.equal(bay[key], content[key])
  assert.equal(florence.city.name, 'Florence')
  assert.equal(florence.city.arrow, content.arrowThemes.florence)
  assert.equal(florence.city.arrow.style, 'wood')
  assert.doesNotMatch(JSON.stringify(florence.passengers), /Kite Bay|pier show|surf contest|ferry/i)
})

test('Florence crossings follow Unreal spots, destinations and clock tower', () => {
  const data = file => JSON.parse(readFileSync(new URL('../assets/pc-import/data/' + file, import.meta.url)))
  const { spots, half, landmarks } = data('florence_layout.json')
  const nodes = Array.from({ length: 100 }, (_, i) => [Math.floor(i / 10), i % 10])
  const used = new Set()
  function nearest(x, y, parity) {
    const distance = ([c,r]) => Math.hypot(x - half * (c / 4.5 - 1), y - half * (r / 4.5 - 1))
    const address = nodes.filter(([c,r]) => (c+r)%2 === parity && !used.has(`${c}${r}`))
      .sort((a,b) => distance(a)-distance(b))[0].join('')
    if (parity === 0) used.add(address)
    return address
  }
  assert.deepEqual(florence.pickups.map(p => p.id),
    [...new Set(spots.map(([x,y]) => 'stop-' + nearest(x,y,1)))].sort())
  const anchors = [...data('destinations.json').Florence, ...landmarks]
  assert.deepEqual(florence.destinations.slice(0, anchors.length).map(d => d.id),
    anchors.map(([,x,y]) => 'poi-' + nearest(x,y,0)))
})

test('Florence rejects invalid street positions and unreadable data formats', () => {
  for (const change of [m => m.pickups[0].z++, m => m.destinations[0].name = '',
    m => m.visual.signPalette.push('sand'), m => m.arrow.style = '']) {
    const map = structuredClone(florence.city)
    change(map)
    assert.throws(() => content.validateContent(map, florence.passengers))
  }
})

test('each map keeps tier quotas, party order and pricing across restocks', () => {
  for (const groups of [true, false]) for (const draw of [0, 0.5, 0.999999]) {
    const batches = content.maps.map(m => {
      const fares = m.generateFares(() => draw, { groups })
      assert.equal(new Set(fares.map(f => f.pickupId)).size, 30)
      assert.ok(fares.every(f => m.validateFare(f)))
      for (const t of m.tiers) assert.equal(fares.filter(f => f.tier === t.id).length, 6)
      const parties = fares.filter(f => f.groupName)
      assert.equal(parties.length, groups ? 3 : 0)
      return parties.map(f => [f.stops.map(s => s.passengerId), f.meters, f.baseCents, f.seconds])
    })
    for (const batch of batches.slice(1)) assert.deepEqual(batch, batches[0])
  }
})
