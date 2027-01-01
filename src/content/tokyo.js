import { districts, performance } from './polish.js'
import { withLandmarks } from './landmarks.js'
import { arrowThemes } from './city.js'
import { passengers } from './passengers.js'
import { groups } from './fares.js'

const grid = {
  origin: -800, spacing: 200, width: 32, lanes: 4,
  columnHeights: [4, 4, 1, 0, 0, 1, 2, 4, 4],
  rowHeights: [0, 0, 0, 0, 0, 0, 0, 0, 0]
}

function point(address) {
  const [c, r] = [...address].map(Number)
  return { x: grid.origin + c * grid.spacing, z: grid.origin + r * grid.spacing,
    y: grid.columnHeights[c] + grid.rowHeights[r] }
}

// Billboard order follows the night run from Akihabara to Ginza.
const destinations = withLandmarks([
  ['40','Akihabara Gate'], ['42','Bitstorm Arcade'], ['44','Rainbell Temple'],
  ['46','Opal Scramble'], ['48','Ginza Clockhouse'],
  ['20','Star Cat Tower'], ['60','Diode Depot'], ['80','Antenna Hill'],
  ['11','Pocket Robot Lab'], ['31','Socket Alley'], ['51','Voltage Vault'], ['71','Pixel Pond'],
  ['02','Solder Street'], ['22','Claw Crane Hall'], ['62','Cloudpin Spire'], ['82','Bass Drum Bowl'],
  ['13','Tuner Tower'], ['33','Button Mash Club'], ['53','Mecha Colossus'], ['73','Echo Booths'],
  ['04','Cloud Koi Steps'], ['24','Paper Moon Park'], ['64','Great Lantern Gate'], ['84','Mistcap Station'],
  ['15','Bento Bridge'], ['35','Glass Fan Theater'], ['55','Silk Kite Court'], ['75','Parasol Plaza'],
  ['06','Plum Ink Lane'], ['26','Pearl Drop Castle'], ['66','Velvet Viaduct'], ['86','Starpin Wheel'],
  ['17','Lacquer Loft'], ['37','Crystal Catwalk'], ['57','Gilt Glove Gallery'], ['77','Ruby Ribbon Bridge'],
  ['08','Silver Fin Market'], ['28','Diamond Dial'], ['68','Satin Skywalk']
].map(([address, name]) => ({ id: 'poi-' + address, name, ...point(address), radius: 14 })), grid.width / 2, {
  '44': ['temple', -1, -1], '46': ['scramble', 1, -1], '48': ['station', 1, -1], '13': ['redTower', 1, -1],
  '62': ['skySpire', 1, -1], '53': ['robot', -1, -1], '86': ['bayWheel', -1, -1],
  '26': ['castleKeep', -1, 1], '08': ['fishMarket', 1, -1], '20': ['animeTower', 1, 1], '64': ['lanternGate', 1, 1], '77': ['riverBridge', 1, 1]
})

const pickups = [
  ['01','Radio Stair'], ['03','Tin Owl Alley'], ['05','Koi Terrace'], ['07','Silk Moon Steps'],
  ['10','Fuse Box Row'], ['12','Button Bazaar'], ['14','Rain Drum Walk'], ['16','Plum Arch'], ['18','Ivory Court'],
  ['21','Cable Crossing'], ['23','Rocket Claw'], ['25','Crane Garden'], ['27','Pearl Lantern'],
  ['30','Circuit Corner'], ['32','Joystick Junction'], ['34','Bell Rope Lane'], ['36','Fan Makers Row'], ['38','Gemstone Gate'],
  ['41','Neon Newsstand'], ['43','Shrine Steps'], ['45','Umbrella Square'], ['47','Velvet Crossing'],
  ['50','Valve Alley'], ['52','Chiptune Steps'], ['54','Lantern Dock'], ['56','Silk Stair'], ['58','Gold Leaf Court'],
  ['61','Coil Corner'], ['63','Rhythm Rampart'], ['65','Paper Sail Walk'], ['67','Glass Crane Lane'],
  ['70','Signal Steps'], ['72','Token Tower'], ['74','Mistcap West'], ['76','Starfall Arch'], ['78','Ribbon Arcade'],
  ['81','Aerial Walk'], ['83','Drumroll Row'], ['85','Parasol Gate'], ['87','Ruby Terrace']
].map(([address, name]) => ({ id: 'stop-' + address, name, ...point(address) }))

export const tokyo = {
  audio: districts.tokyo.audio,
  name: 'Tokyo', seed: 2036, grid, destinations, pickups, arrow: arrowThemes.tokyo,   // the seed lays out the blocks round the landmarks: this one is rich in lantern alleys
  visual: {
    sky: '#060e20', fog: '#234361', sun: '#b5eaff',
    road: '#0c1929', sidewalk: '#405368', accent: '#32efff',
    buildingPalette: ['#193857', '#354276', '#214e65', '#493360', '#66345e', '#285279'],
    signPalette: ['#006078', '#98205f', '#413497', '#124b92', '#772879']
  },
  ramps: [
    { ...point('00'), dx: 1, dz: 0, length: 24, width: 10, rise: 5 },
    { ...point('88'), dx: -1, dz: 0, length: 24, width: 10, rise: 5 }
  ],
  // Things to jump off, over and into. Blocks are [column, row] from the northwest. Column 5 is the railway's. See docs/CONTENT.md.
  features: [
    { kind: 'site', name: 'SUBWAY PIT', block: [6, 3], dir: 'n' },
    { kind: 'rooftops', name: 'ROOFTOP RELAY', block: [2, 1], dir: 's' },
    { kind: 'corkscrew', name: 'PARKING SPIRAL', block: [6, 5], dir: 'e' },
    { kind: 'canal', name: 'KOI CANAL', blocks: [[1, 5], [2, 5]] },
    { kind: 'flyover', name: 'EXPRESSWAY GAP', blocks: [[0, 3], [0, 4]], dir: 's', gap: true },
    { kind: 'flyover', name: 'SKYWAY', blocks: [[7, 1], [7, 2]], dir: 'n' }
  ],
  shortcuts: [
    { name: 'Circuit Cut', from: point('30'), to: point('41'), width: 16 },
    { name: 'Lantern Dash', from: point('43'), to: point('54'), width: 16 },
    { name: 'Silk Slip', from: point('56'), to: point('47'), width: 16 }
  ]
}

export const tokyoGroups = [
  ['Voltage Press', '41', ['40','51','42']],
  ['Rainbell Double Act', '43', ['44','35']],
  ['Ginza Relay', '45', ['46','37','48','57']]
].map(([name, at, drops], i) => ({
  name, pickupId: 'stop-' + at,
  stops: groups[i].stops.map(({ passengerId }, j) => ({ passengerId, destinationId: 'poi-' + drops[j] }))
}))

const localLines = {
  mina: { pickup: 'Rain or shine, I sing at {place}!' },
  sol: { pickup: 'Tokyo in the rain! Get me a shot of {place}!', delivery: 'Two skylines in one puddle!' },
  kit: { pickup: 'Ginza relay! Pass the umbrella at {place}!' },
  otto: { pickup: 'Spare parts for {place}! Keep ’em dry!', stunt: 'Turbo circuit!', collision: 'Loose screws!',
    delivery: 'Power restored!', timeout: 'Shorted out.' },
  rio: { pickup: 'Dance game finals at {place}!', stunt: 'Perfect step!', collision: 'Off beat!',
    delivery: 'Top of the board!', timeout: 'Out of tokens.' },
  suki: { pickup: 'My high score fell! {place}, quick!' },
  wren: { pickup: 'Paper cranes over {place}! A thousand!', collision: 'Mind the folds!',
    delivery: 'Make a wish!', timeout: 'Soggy paper.' },
  finn: { pickup: 'Last train! {place}, please!', stunt: 'Express service!', collision: 'Signal trouble!',
    delivery: 'Doors closing!', timeout: 'First train it is.' }
}
export const tokyoPassengers = passengers.map(p => {
  const lines = { ...p.lines, ...localLines[p.id] }
  return { ...p, lines, ...performance('tokyo', p.tier, lines) }
})
