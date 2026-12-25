import { districts } from './polish.js'
// Grid addresses are column,row from the northwest corner.
export const grid = {
  origin: -800, spacing: 200, width: 32, lanes: 4,
  columnHeights: [0, 8, 32, 0, 12, 46, 16, 4, 0],
  rowHeights: [32, 68, 20, 12, 40, 6, 18, 0, 0]
}

function point(address) {
  const [c, r] = [...address].map(Number)
  const { origin, spacing, columnHeights, rowHeights } = grid
  return { x: origin + c * spacing, z: origin + r * spacing,
    y: columnHeights[c] + rowHeights[r] }
}

export const destinations = [
  ['00','Cloudcap Observatory'], ['20','Kitewright College'], ['40','Bellweather Baths'],
  ['60','Rookery Reservoir'], ['80','Windmill Nine'],
  ['11','Highwire Theater'], ['31','Blue Comet Courts'], ['71','Foxglove Clinic'],
  ['02','Static Hill Radio'], ['42','Tin Finch Station'], ['62','Needlepoint Tower'],
  ['13','Nightjar Newsroom'], ['33','Clatterbox Arcade'], ['73','Sugarwheel Bakery'],
  ['04','Copper Kite Depot'], ['24','Marbleback Museum'], ['64','Flare Park Stadium'],
  ['15','Orbit Laundry'], ['55','Tangle Market'], ['75','Switchboard Cinema'],
  ['06','Foghorn Foundry'], ['26','Whistle Stop Diner'], ['46','Ripple Aquarium'],
  ['86','Sandglass Hotel'], ['37','Breakwater Bowl'], ['77','Punchline Pier'],
  ['08','Hullabaloo Docks'], ['28','Ribbonfish Wharf'], ['48','Sundial Beach'], ['68','Foamcrest Pool']
].map(([address, name]) => ({ id: 'poi-' + address, name, ...point(address), radius: 14 }))

// Every odd c+r crossing except 54, where a ramp starts. So each destination has a pickup one block away.
export const pickups = ('10 30 50 70 01 21 41 61 81 12 32 52 72 03 23 43 63 83 14 34 74 ' +
  '05 25 45 65 85 16 36 56 76 07 27 47 67 87 18 38 58 78')
  .split(' ').map(address => ({ id: 'stop-' + address, ...point(address) }))

// Null assets let the engine select the model by style.
export const arrowThemes = {
  florence: { style: 'wood', color: '#e6a05d', asset: null },
  vegas: { style: 'neon', color: '#ff68cc', asset: null },
  tokyo: { style: 'tokyo', color: '#65dbff', asset: null },
  kiteBay: { style: 'kite', color: '#32ff92', asset: null }
}

export const city = {
  audio: districts.kiteBay.audio,
  name: 'Kite Bay', grid, pickups, destinations,
  arrow: arrowThemes.kiteBay,
  visual: {
    sky: '#329de2', fog: '#cee9f2', sun: '#fff1d5',
    road: '#2c394b', sidewalk: '#d6cebc', accent: '#eb609c',
    buildingPalette: ['#f0d4bd', '#a2cbd2', '#e9e1d3', '#bac6df', '#e6b8ac',
      '#a6cfc5', '#d7c6dc', '#f2dfbc', '#abc0ce', '#d5e5e4'],
    signPalette: ['#205083', '#096969', '#953862', '#574286', '#963f36', '#29576a']
  },
  ramps: [
    { ...point('51'), dx: 0, dz: 1, length: 24, width: 10, rise: 5 },
    { ...point('54'), dx: 1, dz: 0, length: 20, width: 10, rise: 4 }
  ],
  shortcuts: [
    { name: 'Market Cut', from: point('45'), to: point('56'), width: 16 },
    { name: 'Yard Tunnel', from: point('16'), to: point('07'), width: 14 }
  ]
}

export const traffic = {
  ...districts.kiteBay.traffic, maxCars: 60, spawnMin: 100, spawnMax: 350, despawn: 420,
  minGap: 18, intersectionClearance: 24, speedMin: 8, speedMax: 16
}

// Exact plan distance on a complete bidirectional rectangular street grid.
// Optional stunt routes don't discount the fare.
export function roadDistance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.z - b.z)
}
