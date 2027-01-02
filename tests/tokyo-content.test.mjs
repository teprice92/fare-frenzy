import test from 'node:test'
import assert from 'node:assert/strict'
import * as content from '../src/content/index.js'
import { City } from '../src/engine/city.js'

const tokyo = content.maps.find(m => m.id === 'tokyo')

test('Tokyo is selectable alongside the previous maps with the shared roster and Tokyo preset', () => {
  assert.deepEqual(content.maps.map(m => m.id), ['florence', 'kiteBay', 'lasVegas', 'tokyo', 'sanFrancisco'])
  assert.equal(content.city, content.maps[1].city)
  assert.equal(tokyo.validateContent(), true)
  assert.equal(tokyo.city.name, 'Tokyo')
  assert.equal(tokyo.city.arrow, content.arrowThemes.tokyo)
  assert.equal(tokyo.city.arrow.style, 'tokyo')
  const roster = m => m.passengers.map(p => [p.id, p.tier, p.look])
  assert.deepEqual(roster(tokyo), roster(content))
  const lines = JSON.stringify(tokyo.passengers)
  assert.match(lines, /Tokyo in the rain/)
  assert.doesNotMatch(lines, /Kite Bay|pier show|surf contest|ferry/i)
})

test('Tokyo boulevard alternates marquees and pickups with clear roads and shortcuts', () => {
  const city = new City(tokyo.city)
  const half = tokyo.grid.width / 2
  for (const box of city.boxes) {
    assert.ok(city.X.every(r => box.x1 <= r.at - half || box.x0 >= r.at + half))
    assert.ok(city.Z.every(r => box.z1 <= r.at - half || box.z0 >= r.at + half))
    assert.ok(!city.blocksShortcut(box.x0, box.x1, box.z0, box.z1))
  }
  const boulevard = [...tokyo.destinations.slice(0, 5), ...tokyo.pickups.filter(p => p.x === 0)]
    .sort((a,b) => a.z - b.z)
  assert.equal(boulevard.length, city.Z.length)
  for (const [i, p] of boulevard.entries()) {
    assert.deepEqual([p.x, p.y, p.z], [0, 0, city.Z[i].at])
    assert.ok(p.id.startsWith(i % 2 ? 'stop-' : 'poi-'))
  }
})

test('Tokyo rejects malformed stops, colors, guidance and passenger copy', () => {
  for (const change of [m => m.pickups[0].name = '', m => m.pickups[0].x++, m => m.destinations[0].radius = 20,
    m => m.visual.fog = 'purple', m => m.visual.signPalette = [], m => m.arrow.style = '',
    (_, riders) => riders[0].lines.pickup = 'Drive!']) {
    const map = structuredClone(tokyo.city), riders = structuredClone(tokyo.passengers)
    change(map, riders)
    assert.throws(() => content.validateContent(map, riders))
  }
})

test('night sky and haze stay dark and billboard names fit two short lines', () => {
  const { sky, fog, road, sidewalk } = tokyo.city.visual
  const peak = hex => Math.max(...hex.slice(1).match(/../g).map(n => parseInt(n, 16)))
  assert.ok(peak(sky) < 64 && peak(fog) < 110 && peak(road) < peak(sidewalk))
  for (const d of tokyo.destinations.slice(0, 5)) {
    const split = d.name.lastIndexOf(' ')
    assert.ok(split > 0 && split <= 12 && d.name.slice(split + 1).length <= 12)
  }
  // visuals.test.mjs measures tier and white-text contrast for every map.
})

test('Tokyo fills all 81 crossings and keeps the original party economics', () => {
  const { pickups, destinations, city, generateFares } = tokyo
  assert.deepEqual([pickups.length, destinations.length, city.ramps.length], [40, 39, 2])
  assert.equal(new Set(pickups.map(p => p.name)).size, 40)
  assert.deepEqual(destinations.slice(0, 5).map(d => d.name),
    ['Akihabara Gate', 'Bitstorm Arcade', 'Rainbell Temple', 'Opal Scramble', 'Ginza Clockhouse'])
  const parties = generate => generate(() => 0.25).filter(f => f.groupName)
    .map(({ stops, meters, tier, baseCents, seconds }) =>
      [stops.map(s => s.passengerId), meters, tier, baseCents, seconds])
  assert.deepEqual(parties(generateFares), parties(content.generateFares))
})
