import { districts, performance } from './polish.js'
import { withLandmarks } from './landmarks.js'
import { arrowThemes } from './city.js'
import { passengers } from './passengers.js'
import { groups } from './fares.js'

// The height of every crossing, in meters, north shore first. A block is 168 m of slope between two
// level crossings, so 60 m from one to the next is a 36% grade: the steepest street on any map.
const hills = [
  [ 0,  0,  0,  0,  0,  0,  0,  0,  0],
  [ 6,  8, 10, 10, 10, 30, 40, 40,  0],   // 21 and 31: foot of the switchbacks. 61 and 71: tower hill
  [14, 24, 64, 64, 30,  8,  8,  4,  0],
  [10, 30, 58, 72, 52,  6,  2,  0,  0],   // 33: top of the cable car hill's neighbor
  [ 8, 26, 30, 62, 30,  4,  0,  0,  0],
  [14, 24, 22, 22, 10,  2,  0,  0,  0],
  [30, 60, 30,  8,  2,  0,  0,  0,  0],
  [72, 96, 36,  6,  0,  0,  0,  0,  0],   // 17: the steepest drop, east to 27
  [40, 56, 20,  4,  0,  0,  0,  0,  0]
]
const grid = {
  origin: -800, spacing: 200, width: 32, lanes: 4,
  columnHeights: Array(9).fill(0), rowHeights: Array(9).fill(0), hills
}

function point(address) {
  const [c, r] = [...address].map(Number)
  return { x: grid.origin + c * grid.spacing, z: grid.origin + r * grid.spacing, y: hills[r][c] }
}

// The first five names supply the billboards.
const destinations = withLandmarks([
  ['82','Ferrybell Hall'], ['55','Spindle Pyramid'], ['40','Crabapple Wharf'],
  ['31','Crooked Mile'], ['71','Hosepipe Tower'],
  ['00','Swanfeather Rotunda'], ['20','Persimmon Gate Bridge'], ['60','Pelican Rock Ferry'],
  ['53','Jade Kite Gate'], ['46','Turntable Terminal'], ['15','Sugarplum Row'], ['17','Breathless Heights'],
  ['80','Seawall Swim Club'], ['11','Marina Kite Green'], ['51','Poets’ Cellar'],
  ['02','Presidio Pancakes'], ['22','Chocolate Foundry'], ['42','Cable Loft'], ['62','Brass Rail Exchange'],
  ['13','Fog Cutter Club'], ['33','Gripman’s Arms'], ['73','Sourdough Works'],
  ['04','Windmill Meadow'], ['24','Jazz Basement'], ['44','Opera Steps'], ['64','Mint Julep Mint'], ['84','Slipper Ballpark'],
  ['35','Tie-Dye Exchange'], ['75','Bayside Roller Hall'],
  ['06','Sunset Surf Shop'], ['26','Mission Mural Yard'], ['66','Robot Garage'], ['86','Drydock Diner'],
  ['37','Burrito Supreme Court'], ['57','Hopscotch Brewery'], ['77','Creekside Cannery'],
  ['08','Zephyr Zoo'], ['28','Twin Fork Farmstand'], ['48','Freight Yard Flea'], ['68','Tugboat Theater']
].map(([address, name]) => ({ id: 'poi-' + address, name, ...point(address), radius: 14 })), grid.width / 2, {
  '00': ['fineRotunda', 1, 1], '20': ['gateBridge', -1, -1], '40': ['crabWharf', -1, -1], '60': ['prisonRock', 1, -1],
  '31': ['switchbackGarden', 1, -1], '71': ['hoseTower', -1, -1], '82': ['ferryClock', 1, 1], '53': ['jadeGate', 1, 1],
  '55': ['spirePyramid', 1, 1], '46': ['turntable', 1, 1], '15': ['paintedRow', 1, -1], '17': ['crestLookout', -1, 1]
}).map(d => d.landmark === 'ferryClock' ? { ...d, turn: 3 } : d)     // it looks up Market Street

// Every odd c+r crossing, so each destination has a pickup one block away.
const pickups = Array.from({ length: 81 }, (_, i) => `${i % 9}${Math.floor(i / 9)}`)
  .filter(([c, r]) => (+c + +r) % 2).map(address => ({ id: 'stop-' + address, ...point(address) }))

// A quarter circle between two crossings, round the corner of the bay.
const curve = (from, to, center, steps = 14) => Array.from({ length: steps + 1 }, (_, i) => {
  if (i === 0 || i === steps) return i ? to : from
  const a0 = Math.atan2(from.z - center.z, from.x - center.x), a1 = Math.atan2(to.z - center.z, to.x - center.x)
  const a = a0 + (a1 - a0) * i / steps, r = Math.hypot(from.x - center.x, from.z - center.z)
  return { x: center.x + Math.cos(a) * r, z: center.z + Math.sin(a) * r }
})

// Block uses from the northwest, row by row. Landmarks and features claim theirs on top of this.
const blocks = [
  'park park rows rows mid mid low low',
  'rows rows rows rows rows rows mid mid',
  'rows rows rows rows rows tower tower mid',
  'park rows rows rows mid tower tower mid',
  'park rows rows rows mid tower tower mid',
  'rows rows rows mid tower tower mid deck',
  'rows rows rows mid mid mid plaza mid',
  'rows rows mid lot mid deck mid low'
].map(row => row.split(' '))

export const sanFrancisco = {
  audio: districts.sanFrancisco.audio,
  name: 'San Francisco', seed: 1906, grid, destinations, pickups, blocks, arrow: arrowThemes.sanFrancisco,
  visual: {
    sky: '#4f93cf', fog: '#f4dcc2', sun: '#ffd9a0',
    road: '#333a49', sidewalk: '#cdbfae', accent: '#f0562b',
    buildingPalette: ['#f3e2c7', '#e9c3b2', '#b9cfd4', '#d8c2dd', '#f1d7d2', '#c3d3c0',
      '#e7dccb', '#b7c0dc', '#dcb5a6', '#f4ead8'],
    signPalette: ['#8c2f24', '#1f5a5e', '#274b7d', '#6d3a63', '#7a4420', '#2f5a3a']
  },
  ramps: [],
  // Streets that ignore the grid. Fares are still measured along it, so these are time in hand.
  avenues: [
    { name: 'Market Street', width: 26, points: ['82', '28'].map(point) },
    { name: 'The Embarcadero', width: 24, points: curve(point('70'), point('81'), point('71')) }
  ],
  // Cars on rails: [from, to] is the middle of the street. They don't give way.
  tracks: [
    { name: 'Hill Line', kind: 'cable', cars: 3, speed: 7, from: { x: 0, z: -776 }, to: { x: 0, z: 372 } },
    { name: 'Market Line', kind: 'tram', cars: 3, speed: 10, from: { x: 776, z: -376 }, to: { x: -376, z: 776 } }
  ],
  // Things to jump off, over and into. Blocks and crossings are [column, row] from the northwest. See docs/CONTENT.md.
  features: [
    { kind: 'crest', name: 'BREATHLESS DROP', at: [1, 7], dir: 'e', edge: 'out' },
    { kind: 'crest', name: 'SECOND HELPING', at: [2, 7], dir: 'e', edge: 'out' },
    { kind: 'crest', name: 'BAY VIEW LEAP', at: [3, 2], dir: 'n', edge: 'out' },
    { kind: 'crest', name: 'CABLE CREST', at: [4, 3], dir: 'e', edge: 'out' },
    { kind: 'crest', name: 'SUNSET HOP', at: [2, 2], dir: 'w', edge: 'out' },
    { kind: 'crest', name: 'HILLTOP HEAVE', at: [3, 4], dir: 'n', edge: 'in' },
    { kind: 'crest', name: 'TOWER TOSS', at: [7, 1], dir: 'e', edge: 'out' },
    { kind: 'lombard', name: 'CROOKED DROP', block: [2, 1], dir: 'n' },
    { kind: 'bridge', name: 'BRIDGE APPROACH', column: 2 },
    { kind: 'pier', name: 'SEA LION LEAP' },
    { kind: 'site', name: 'TRANSIT PIT', block: [6, 5], dir: 's' },
    { kind: 'rooftops', name: 'PARKING DECK DASH', block: [5, 6], dir: 'e' },
    { kind: 'corkscrew', name: 'GARAGE SPIRAL', block: [7, 6], dir: 'e' },
    { kind: 'flyover', name: 'FREEWAY GAP', blocks: [[7, 3], [7, 4]], dir: 's', gap: true },
    { kind: 'canal', name: 'CREEK HOP', blocks: [[6, 7]] }
  ],
  shortcuts: [
    { name: 'Clarion Cut', from: point('47'), to: point('58'), width: 16 }
  ]
}

export const sanFranciscoGroups = [
  ['Fog City Press', '30', ['40','31','51']],
  ['Hill Line Double Act', '45', ['55','46']],
  ['Bay to Ocean Relay', '83', ['82','71','60','40']]
].map(([name, at, drops], i) => ({
  name, pickupId: 'stop-' + at,
  stops: groups[i].stops.map(({ passengerId }, j) => ({ passengerId, destinationId: 'poi-' + drops[j] }))
}))

const localLines = {
  mina: { pickup: 'Curtain’s up at {place}! I left my heart in the last cab!' },
  sol: { pickup: 'The fog’s about to lift! Get me to {place}!', delivery: 'Golden hour, golden shot!' },
  kit: { pickup: 'Bay to Ocean relay! Next handoff, {place}!' },
  otto: { pickup: 'Fresh sourdough for {place}! It’s still breathing!', stunt: 'It’s rising!', collision: 'Mind the crust!',
    delivery: 'Warm as toast!', timeout: 'Stale.' },
  rio: { pickup: 'Skateboard finals at {place}!', stunt: 'Kickflip!', collision: 'I bailed!',
    delivery: 'Stuck the landing!', timeout: 'They packed up the ramps.' },
  wren: { pickup: 'Wild parrots over {place}! Hurry!', stunt: 'We’re flocking!' },
  lulu: { pickup: '{place}! Somebody has to ring the cable car bell!', stunt: 'Ding ding!', collision: 'That’s no bell!',
    delivery: 'Hear that? Perfect pitch.', timeout: 'They rang it without me.' },
  finn: { pickup: 'Fog’s rolling in! {place} before it’s gone!', stunt: 'Above the clouds!', collision: 'Foghorn! Foghorn!',
    delivery: 'I can almost see it!', timeout: 'Can’t see a thing now.' }
}
export const sanFranciscoPassengers = passengers.map(p => {
  const lines = { ...p.lines, ...localLines[p.id] }
  return { ...p, lines, ...performance('sanFrancisco', p.tier, lines) }
})
