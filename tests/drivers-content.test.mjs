import test from 'node:test'
import assert from 'node:assert/strict'
import { drivers, driverStatBounds, maps, validateContent, validateDrivers } from '../src/content/index.js'
import { PERSONAS, personaOf } from '../src/engine/audioBank.js'

test('global roster survives serialization and covers every home and voice', () => {
  assert.equal(validateContent(), true)
  const rows = JSON.parse(JSON.stringify(drivers))
  assert.deepEqual(rows, drivers)
  assert.equal(validateDrivers(rows), true)
  assert.equal(validateDrivers(rows.slice(0, 6)), true)
  for (const map of maps) assert.equal(rows.filter(d => d.homeMap === map.id).length, map.id === 'florence' ? 4 : map.id === 'sanFrancisco' ? 0 : 2)
  assert.deepEqual(new Set(rows.map(personaOf)), new Set(PERSONAS))
  for (const d of rows) assert.equal(personaOf(d), d.persona)
  assert.equal(new Set(rows.map(d => d.cab.roofSign)).size, rows.length)
  assert.equal(new Set(rows.map(d => d.cab.bodyStyle)).size, 7)
  assert.deepEqual(driverStatBounds, { min: 1, max: 5, total: 9 })
})

test('reject malformed profiles, unknown references and duplicate identities', () => {
  for (const rows of [null, drivers.slice(0, 5), [...drivers, drivers[0]]])
    assert.throws(() => validateDrivers(rows), /count/)
  for (const patch of [
    { id: 'Bad ID' }, { id: drivers[1].id }, { name: '  BRAM BELLFIN ' },
    { personality: ' ' }, { bio: null }, { homeMap: 'bay' }, { persona: 'pilot' },
    { cab: null }, { stats: null }
  ]) assert.throws(() => validateDrivers([{ ...drivers[0], ...patch }, ...drivers.slice(1)]))
})

test('cab specs require known styles, full colors, sign text and two distinct decals', () => {
  for (const patch of [
    { name: ' ' }, { stripes: [] }, { stripes: Array(6) }, { stripes: Array(6).fill('pink') }, { stripes: Array(7).fill('#FF0000') },
    { camo: [] }, { camo: Array(3) }, { camo: Array(3).fill('olive') }, { camo: Array(3).fill('#112233'), stripes: Array(6).fill('#112233') },
    { tagline: ' ' }, { tagline: 'A tagline far too long for a tailgate' }, { roofSign: '!!' },
    { bodyStyle: 'bus' }, { primary: '#fff' }, { secondary: null }, { accent: '#ZZZZZZ' },
    { roofSign: 'TOO LONG' }, { roofSign: '' }, { decals: [] }, { decals: ['wave', 'wave'] },
    { decals: ['wave', 'unknown'] }, { decals: Array(2) }
  ]) {
    const rows = structuredClone(drivers)
    Object.assign(rows[0].cab, patch)
    assert.throws(() => validateDrivers(rows))
  }
})

test('ratings require three integer pips scores in range and a fixed budget', () => {
  for (const patch of [
    { speed: 0, handling: 5, acceleration: 4 }, { speed: 6, handling: 1, acceleration: 2 },
    { speed: 2.5, handling: 3.5 }, { speed: 4 }, { boost: 1 }, { handling: undefined }
  ]) {
    const rows = structuredClone(drivers)
    rows[0].stats = { speed: 3, acceleration: 3, handling: 3, ...patch }
    assert.throws(() => validateDrivers(rows), /stats/)
  }
})

test('Taylor alone drives the Pride Ride, and Marshall the camouflaged cab with the box', () => {
  const only = key => drivers.filter(d => d.cab[key]).map(d => d.id)
  assert.deepEqual(only('stripes'), ['taylor'])
  assert.deepEqual(only('camo'), ['marshall'])
  const [taylor, marshall] = ['taylor', 'marshall'].map(id => drivers.find(d => d.id === id))
  assert.equal(taylor.cab.name, 'Pride Ride')
  assert.equal(new Set(taylor.cab.stripes).size, 6)
  assert.equal(marshall.cab.roofSign, '!')
  assert.equal(marshall.cab.tagline, 'TACTICAL TAXI ACTION')
  assert.equal(new Set([marshall.cab.primary, ...marshall.cab.camo]).size, 4)
  assert.doesNotMatch(JSON.stringify(marshall), /pride|disco|ball spins|konami|metal gear|snake/i)
})
