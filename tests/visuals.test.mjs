import test from 'node:test'
import assert from 'node:assert/strict'
import { arrowThemes, city, passengers, maps, tiers, validateContent } from '../src/content/index.js'
import { VISUAL, visualOf, lookOf } from '../src/engine/look.js'

const mapWith = visual => ({ ...city, visual })
const ridersWith = look => passengers.map(p => ({ ...p, look }))

test('legacy and partial overrides preserve engine defaults', () => {
  assert.ok(validateContent(mapWith(undefined), ridersWith(undefined)))
  assert.ok(validateContent(mapWith({ sky: '#Aa00Bb' }), ridersWith({})))
  assert.deepEqual(visualOf(mapWith({ sky: '#Aa00Bb' })), { ...VISUAL, sky: '#Aa00Bb' })
  assert.equal(lookOf({ look: {} }).hat, null)
})

test('authoring rejects malformed overrides and palette entries', () => {
  for (const bad of [null, [], 'blue', { typo: '#abc123' }]) {
    assert.throws(() => validateContent(mapWith(bad)), /visual/)
    assert.throws(() => validateContent(city, ridersWith(bad)), /look/)
  }
  for (const key of Object.keys(VISUAL)) {
    const bad = Array.isArray(VISUAL[key]) ? [[], '#123456', ['#123456', null]] : ['#abc', '123456', '#abcdef00']
    for (const value of bad) assert.throws(() => validateContent(mapWith({ [key]: value })), /visual/)
  }
  for (const key of ['coat', 'skin', 'hair', 'hat'])
    assert.throws(() => validateContent(city, ridersWith({ [key]: 'red' })), /look/)
})

test('map themes defer model selection to the engine', () => {
  assert.deepEqual(city.arrow, arrowThemes.kiteBay)
  for (const [map, style] of Object.entries({ florence: 'wood', vegas: 'neon', tokyo: 'tokyo', sanFrancisco: 'cablecar', kiteBay: 'kite' })) {
    const arrow = arrowThemes[map]
    assert.equal(arrow.style, style)
    assert.equal(arrow.asset, null)
    assert.ok(validateContent({ ...city, arrow }))
  }
})

const rgb = color => color.slice(1).match(/../g).map(pair => parseInt(pair, 16))
function luminance(color) {
  return rgb(color).map(n => n / 255).map(n => n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4)
    .reduce((sum, n, i) => sum + n * [0.2126, 0.7152, 0.0722][i], 0)
}

for (const { city, passengers } of maps) test(city.name + ' keeps rings distinct and white sign lettering readable before lighting', () => {
  const v = city.visual
  assert.deepEqual(visualOf(city), v)
  const looks = passengers.map(p => p.look)
  assert.equal(new Set(looks.map(l => l.coat)).size, passengers.length)
  assert.ok(looks.some(l => l.hat) && looks.some(l => !l.hat))
  for (const sign of v.signPalette) assert.ok(1.05 / (0.05 + luminance(sign)) >= 4.5)
  for (const { color } of tiers) {
    assert.ok((0.05 + luminance(color)) / (0.05 + luminance(v.road)) >= 3)
    for (const other of [...v.buildingPalette, ...v.signPalette, ...looks.flatMap(Object.values)]) {
      const ring = rgb(color)
      assert.ok(Math.hypot(...rgb(other).map((n, i) => n - ring[i])) > 80, color + ' vs ' + other)
    }
  }
})

test('local traffic, sound briefs and performances cover every map and class', () => {
  for (const read of [m => m.traffic.carsPerRoadKm, m => m.city.audio.music.prompt,
    m => m.city.audio.ambience.prompt, m => m.traffic.palette.join()]) {
    assert.equal(new Set(maps.map(read)).size, 5)
  }
  for (const {city, traffic, passengers} of maps) {
    const {titleTheme, music, ambience, stingers, drivingSounds} = city.audio
    for (const cue of [titleTheme, music, ambience, drivingSounds.engine, drivingSounds.drift]) {
      assert.equal(cue.loop, true)
      assert.ok(cue.prompt.trim())
    }
    for (const event of ['pickup','delivery','tip','timeout']) {
      assert.equal(stingers[event].loop, false)
      assert.ok(stingers[event].seconds > 0 && stingers[event].prompt.trim())
    }
    assert.ok(traffic.bodyStyles.length && traffic.palette.length)
    for (const color of traffic.palette) assert.match(color, /^#[0-9a-f]{6}$/i)
    assert.equal(new Set(passengers.map(p => p.persona)).size, tiers.length)
    for (const p of passengers) {
      assert.ok(p.wave && p.direction && p.persona)
      assert.equal(p.voice.scared, p.lines.collision)
      assert.equal(p.voice.thrilled, p.lines.stunt)
      for (const event of ['pickup','delivery','scared','thrilled','tipThanks'])
        assert.match(p.voice[event], /^[^{}]{1,80}$/)
    }
    const {audio, ...legacyCity} = city
    const {palette, bodyStyles, ...legacyTraffic} = traffic
    const legacyRiders = passengers.map(({id,name,tier,lines}) => ({id,name,tier,lines}))
    assert.equal(validateContent(legacyCity, legacyRiders, legacyTraffic), true)
  }
})
