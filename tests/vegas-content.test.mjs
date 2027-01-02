import test from 'node:test'
import assert from 'node:assert/strict'
import * as content from '../src/content/index.js'
import { City } from '../src/engine/city.js'

const vegas = content.maps.find(m => m.id === 'lasVegas')

test('Vegas is selectable alongside both original maps with the shared roster and neon preset', () => {
  assert.deepEqual(content.maps.map(m => m.id), ['florence', 'kiteBay', 'lasVegas', 'tokyo', 'sanFrancisco'])
  assert.equal(content.city, content.maps[1].city)
  assert.equal(vegas.validateContent(), true)
  assert.equal(vegas.city.name, 'Las Vegas')
  assert.equal(vegas.city.arrow, content.arrowThemes.vegas)
  assert.equal(vegas.city.arrow.style, 'neon')
  const roster = m => m.passengers.map(p => [p.id, p.tier, p.look])
  assert.deepEqual(roster(vegas), roster(content))
  const lines = JSON.stringify(vegas.passengers)
  assert.match(lines, /Vegas after dark/)
  assert.doesNotMatch(lines, /Kite Bay|pier show|surf contest|ferry/i)
})

test('Vegas boulevard alternates marquees and pickups with clear roads and shortcuts', () => {
  const city = new City(vegas.city)
  const half = vegas.grid.width / 2
  for (const box of city.boxes) {
    assert.ok(city.X.every(r => box.x1 <= r.at - half || box.x0 >= r.at + half))
    assert.ok(city.Z.every(r => box.z1 <= r.at - half || box.z0 >= r.at + half))
    assert.ok(!city.blocksShortcut(box.x0, box.x1, box.z0, box.z1))
  }
  const strip = [...vegas.destinations.slice(0, 5), ...vegas.pickups.filter(p => p.x === 0)]
    .sort((a,b) => a.z - b.z)
  assert.equal(strip.length, city.Z.length)
  for (const [i, p] of strip.entries()) {
    assert.deepEqual([p.x, p.y, p.z], [0, 0, city.Z[i].at])
    assert.ok(p.id.startsWith(i % 2 ? 'stop-' : 'poi-'))
  }
})

test('Vegas rejects malformed stops, colors, guidance and passenger copy', () => {
  for (const change of [m => m.pickups[0].x++, m => m.destinations[0].radius = 20,
    m => m.visual.fog = 'purple', m => m.visual.signPalette = [], m => m.arrow.style = '',
    (_, riders) => riders[0].lines.pickup = 'Drive!']) {
    const map = structuredClone(vegas.city), riders = structuredClone(vegas.passengers)
    change(map, riders)
    assert.throws(() => content.validateContent(map, riders))
  }
})

test('night sky and haze stay dark and billboard names fit two short lines', () => {
  const { sky, fog, road, sidewalk } = vegas.city.visual
  const peak = hex => Math.max(...hex.slice(1).match(/../g).map(n => parseInt(n, 16)))
  assert.ok(peak(sky) < 64 && peak(fog) < 110 && peak(road) < peak(sidewalk))
  for (const d of vegas.destinations.slice(0, 5)) {
    const split = d.name.lastIndexOf(' ')
    assert.ok(split > 0 && split <= 12 && d.name.slice(split + 1).length <= 12)
  }
  // visuals.test.mjs measures tier and white-text contrast for every map.
})
