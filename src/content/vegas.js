import { districts, performance } from './polish.js'
import { withLandmarks } from './landmarks.js'
import { arrowThemes } from './city.js'
import { passengers } from './passengers.js'
import { groups } from './fares.js'

const grid = {
  origin: -800, spacing: 200, width: 36, lanes: 4,
  columnHeights: [12, 6, 2, 0, 0, 0, 2, 5, 10],
  rowHeights: [0, 0, 0, 0, 0, 0, 0, 0, 0]
}

function point(address) {
  const [c, r] = [...address].map(Number)
  return { x: grid.origin + c * grid.spacing, z: grid.origin + r * grid.spacing,
    y: grid.columnHeights[c] + grid.rowHeights[r] }
}

// The first five marquees run north to south down the flat center boulevard.
const destinations = withLandmarks([
  ['40','Skyjack Needle'], ['42','Ooh-La-La Tower'], ['44','Bella Laguna'],
  ['46','Moonbeam Pyramid'], ['48','Howdy Sign'],
  ['31','Razzle Radio'], ['33','Jousting Jack Castle'], ['35','Trapdoor Theater'],
  ['37','Tuxedo Tacos'], ['51','Starlace Wheel'], ['53','Comet Cabaret'],
  ['55','Mount Kaboom'], ['57','Vow Wow Chapel'],
  ['00','Dry Lake Lookout'], ['02','Cactus Kartway'], ['06','Dust Bunny Bowl'],
  ['08','Sundog Speedway'], ['11','Tin Horn Guitar Hotel'], ['15','Midnight Malt'],
  ['17','Lasso Lights'], ['22','Card Fan Court'], ['24','Satin Spur Hall'],
  ['26','Backlot Bazaar'], ['28','Rocket Boot Arena'],
  ['60','Pinwheel Port'], ['62','Hush Money Museum'], ['64','Tinsel Terrace'],
  ['66','Foil Star Fountains'], ['71','Moonwater Canals'], ['73','Pocket Ace Park'],
  ['77','Glowbug Garage'], ['80','Dune Dish Array'], ['82','Mirror Maze'],
  ['84','Cindercone Club'], ['86','Starfall Coaster Casino'], ['88','Jackpot Junkyard']
].map(([address, name]) => ({ id: 'poi-' + address, name, ...point(address), radius: 14 })), grid.width / 2, {
  '40': ['needle', 1, 1], '42': ['parisTower', -1, -1], '44': ['fountainLake', 1, -1], '46': ['pyramid', -1, -1],
  '48': ['welcomeSign', 1, -1], '33': ['castle', -1, -1], '51': ['vegasWheel', 1, -1], '55': ['volcano', 1, -1],
  '28': ['sphereArena', 1, -1], '11': ['guitarHotel', 1, -1], '86': ['coasterCasino', -1, -1], '71': ['gondolaCanal', 1, 1]
})

const pickups = ('01 03 05 07 10 12 14 16 18 21 23 25 27 30 32 34 36 38 ' +
  '41 43 45 47 50 52 54 56 58 61 63 65 67 70 72 74 76 78 81 83 85 87')
  .split(' ').map(address => ({ id: 'stop-' + address, ...point(address) }))

export const lasVegas = {
  audio: districts.lasVegas.audio,
  name: 'Las Vegas', grid, destinations, pickups, arrow: arrowThemes.vegas,
  visual: {
    sky: '#080c29', fog: '#37265b', sun: '#c8edff',
    road: '#171c30', sidewalk: '#504866', accent: '#ff48ce',
    buildingPalette: ['#304276', '#593675', '#23617b', '#493560', '#783968', '#344872'],
    signPalette: ['#93165f', '#134c79', '#531795', '#075563', '#831f49']
  },
  ramps: [
    { ...point('20'), dx: 0, dz: 1, length: 24, width: 10, rise: 5 },
    { ...point('68'), dx: 0, dz: -1, length: 24, width: 10, rise: 5 }
  ],
  // Things to jump off, over and into. Blocks are [column, row] from the northwest. See docs/CONTENT.md.
  features: [
    { kind: 'site', name: 'HARD HAT HOLE', block: [5, 2], dir: 'n' },
    { kind: 'rooftops', name: 'ROOFTOP REVUE', block: [2, 4], dir: 's' },
    { kind: 'corkscrew', name: 'VALET SPIRAL', block: [6, 3], dir: 'e' },
    { kind: 'canal', name: 'GONDOLA HOP', blocks: [[6, 6], [7, 6]] },
    { kind: 'flyover', name: 'HIGH ROLLER GAP', blocks: [[1, 1], [1, 2]], dir: 's', gap: true }
  ],
  shortcuts: [
    { name: 'Stage Door', from: point('32'), to: point('43'), width: 16 },
    { name: 'Pit Pass', from: point('45'), to: point('56'), width: 16 }
  ]
}

export const vegasGroups = [
  ['Flashbulb Press', '50', ['51','42','44']],
  ['Trapdoor Double Act', '34', ['35','44']],
  ['Midnight Relay', '47', ['48','46','55','66']]
].map(([name, at, drops], i) => ({
  name, pickupId: 'stop-' + at,
  stops: groups[i].stops.map(({ passengerId }, j) => ({ passengerId, destinationId: 'poi-' + drops[j] }))
}))

const localLines = {
  mina: { pickup: 'Raise the curtain at {place}! I open!' },
  sol: { pickup: 'Vegas after dark! Get me a shot of {place}!' },
  kit: { pickup: 'Midnight relay at {place}! I’ve got the glow stick!' },
  otto: { pickup: 'I wire the neon at {place}!', stunt: 'High voltage!', collision: 'Blew a fuse!',
    delivery: 'Lights on!', timeout: 'Blackout!' },
  rio: { pickup: 'I jump twelve cabs at {place}!', stunt: 'Make it thirteen!', collision: 'Lost the ramp!',
    delivery: 'Stuck the landing!', timeout: 'They sent in my double.' },
  lulu: { timeout: 'He joined the revue!' },
  tess: { pickup: 'Quick! Another wedding cake for {place}!' },
  wren: { pickup: 'The doves escaped at {place}!', stunt: 'We’re flying too!', collision: 'Easy on the wings!',
    delivery: 'Count those beaks!', timeout: 'Flew the coop!' },
  finn: { pickup: 'Last bus out of Vegas! {place}!', stunt: 'Skip the stops!', collision: 'My luggage!',
    delivery: 'Saved a seat!', timeout: 'One more night.' }
}
export const vegasPassengers = passengers.map(p => {
  const lines = { ...p.lines, ...localLines[p.id] }
  return { ...p, lines, ...performance('lasVegas', p.tier, lines) }
})
