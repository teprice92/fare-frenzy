import test from 'node:test'
import assert from 'node:assert/strict'
import { licenseRanks as ranks, cabColors, resultsCopy, maps, quote, validateProgression } from '../src/content/index.js'

test('career starts at zero and the shortest delivery can earn the first promotion', () => {
  assert.equal(validateProgression(), true)
  for (const stat of ['shifts', 'earningsCents', 'deliveries']) {
    assert.equal(ranks[0][stat], 0)
    for (let i = 1; i < ranks.length; i++) assert.ok(ranks[i][stat] > ranks[i-1][stat])
    for (const bad of [0, 1.5, Number.MAX_SAFE_INTEGER + 1]) {
      const rows = structuredClone(ranks)
      rows[1][stat] = bad
      assert.throws(() => validateProgression(rows))
    }
  }
  assert.equal(ranks[1].shifts, 1)
  assert.equal(ranks[1].deliveries, 1)
  assert.ok(ranks[1].earningsCents <= quote(200).baseCents)
})

test('every rank unlocks a distinct paint in order with both cities available', () => {
  assert.deepEqual(maps.map(m => m.id), ['florence', 'kiteBay', 'lasVegas', 'tokyo', 'sanFrancisco'])
  assert.equal(cabColors[0].id, 'yellow')
  assert.deepEqual(cabColors.map(c => c.rankId), ranks.map(r => r.id))
  for (const patch of [{ rankId: 'missing' }, { id: 'yellow' }, { name: ' ' },
    { color: '#fff' }, { color: cabColors[0].color.toUpperCase() }]) {
    const paints = structuredClone(cabColors)
    Object.assign(paints[1], patch)
    assert.throws(() => validateProgression(ranks, paints))
  }
})

test('rank and results copy reject blanks and broken substitutions', () => {
  for (const patch of [{ flavor: '' }, { rankUp: ' ' }, { id: ranks[1].id }])
    assert.throws(() => validateProgression([{ ...ranks[0], ...patch }, ...ranks.slice(1)]))
  for (const patch of [{ nearMiss: '{name}' }, { nextRank: '{rank}{rank}' }, { maxRank: '' }])
    assert.throws(() => validateProgression(ranks, cabColors, { ...resultsCopy, ...patch }))
})

const rgb = color => color.slice(1).match(/../g).map(pair => parseInt(pair, 16))
function luminance(color) {
  return rgb(color).map(n => n / 255).map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
    .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0)
}

for (const { city } of maps) test(city.name + ' paints contrast with asphalt and stand apart from paving', () => {
  const { road, sidewalk } = city.visual
  for (const { color, name } of cabColors) {
    assert.ok((luminance(color) + 0.05) / (luminance(road) + 0.05) >= 3, name)
    assert.ok(Math.hypot(...rgb(color).map((n, i) => n - rgb(sidewalk)[i])) >= 90, name)
  }
})
