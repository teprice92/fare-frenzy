import { districts, performance } from './polish.js'
import { withLandmarks } from './landmarks.js'
import { arrowThemes } from './city.js'
import { passengers } from './passengers.js'
import { groups } from './fares.js'

const grid = {
  origin: -900, spacing: 200, width: 32, lanes: 4,
  columnHeights: [14, 8, 4, 2, 0, 0, 2, 5, 9, 16],
  rowHeights: [25, 16, 7, 2, 0, 0, 1, 3, 6, 10]
}

function point(address) {
  const [c, r] = [...address].map(Number)
  return { x: grid.origin + c * grid.spacing, z: grid.origin + r * grid.spacing,
    y: grid.columnHeights[c] + grid.rowHeights[r] }
}

// Offline projection of assets/pc-import/data. First eleven in destinations.json
// Florence order, then the layout clocktower, farms and parks, then infill.
const destinations = withLandmarks([
  ['44','Pinal County Courthouse'], ['35','Water Tower'], ['42','Mission Church'],
  ['77','Old Mission'], ['57','Route 79 Griddle'], ['46','Dust Devil Diner'],
  ['84','Coyote Counter'], ['75','Quail Opera House'], ['66','Sunbrick Hotel'],
  ['48','Copper Spur Mine'], ['55','Moonjar Cantina'], ['53','Clock Tower'],
  ['04','Cotton Row Silos'], ['60','Sunwheel Windmill'], ['24','Burro Park'],
  ['82','Jackrabbit Cotton Gin'], ['22','Ocotillo Garden'],
  ['00','Rimrock Lookout'], ['08','Wash Trailhead'], ['17','Old Territorial Jail'],
  ['26','Lizard Lanes'], ['37','Mesquite Hall'], ['39','Sundown Rodeo'],
  ['68','Dustpan Drive-In'], ['79','Agave Arena'], ['88','Dry Creek Depot'],
  ['93','Hawk Ridge'], ['95','Lost Boot Museum'], ['97','Rattler Ranch']
].map(([address, name]) => ({ id: 'poi-' + address, name, ...point(address), radius: 14 })), grid.width / 2, {
  '44': ['courthouse', 1, -1], '35': ['waterTower', 1, -1], '42': ['missionChurch', 1, 1], '04': ['grainSilo', 1, -1],
  '48': ['mineHeadframe', 1, -1], '60': ['desertWindmill', 1, 1], '22': ['cactusGate', 1, 1],
  '39': ['rodeoArena', 1, -1], '88': ['railDepot', -1, -1], '17': ['oldJail', -1, -1], '75': ['operaHouse', 1, 1], '82': ['cottonGin', 1, 1]
})

// Unique odd-parity crossings nearest to florence_layout.json spots.
const pickups = ('05 07 14 16 18 25 27 32 34 36 38 41 43 45 47 49 52 54 ' +
  '56 58 63 65 67 69 72 74 76 78 83 85 87 89 92 94 96 98')
  .split(' ').map(address => ({ id: 'stop-' + address, ...point(address) }))

export const florence = {
  audio: districts.florence.audio,
  name: 'Florence', grid, destinations, pickups, arrow: arrowThemes.florence,
  visual: {
    sky: '#439cc8', fog: '#f5d6b5', sun: '#ffebbc',
    road: '#353039', sidewalk: '#e2bd98', accent: '#17a9ad',
    buildingPalette: ['#e2aa88', '#f3d7ad', '#ba766f', '#d5b99f', '#88bcb2',
      '#f1c498', '#c49789', '#ead9c0', '#bba4af', '#adc2ba'],
    signPalette: ['#783643', '#145961', '#593f69', '#854526', '#284967', '#554034']
  },
  ramps: [
    { ...point('31'), dx: 0, dz: 1, length: 24, width: 10, rise: 5 },
    { ...point('64'), dx: 1, dz: 0, length: 20, width: 10, rise: 4 }
  ],
  // Things to jump off, over and into. Blocks are [column, row] from the northwest. See docs/CONTENT.md.
  features: [
    { kind: 'wash', name: 'DRY WASH JUMP', blocks: [[6, 4], [7, 4]] },
    { kind: 'site', name: 'COPPER PIT', block: [2, 5], dir: 'e' },
    { kind: 'rooftops', name: 'FALSE FRONT HOP', block: [5, 3], dir: 's' },
    { kind: 'flyover', name: 'RAILROAD GAP', blocks: [[1, 6], [1, 7]], dir: 's', gap: true },
    { kind: 'corkscrew', name: 'FEED LOT SPIRAL', block: [3, 6], dir: 'e' }
  ],
  shortcuts: [
    { name: 'Cotton Cut', from: point('14'), to: point('25'), width: 16 },
    { name: 'Dry Wash', from: point('67'), to: point('78'), width: 14 }
  ]
}

// Preserve party composition, drop order and leg lengths.
export const florenceGroups = [
  ['Florence Press', '34', ['44','42','53']],
  ['Mission Double Act', '76', ['75','77']],
  ['Desert Relay', '49', ['48','46','57','66']]
].map(([name, at, drops], i) => ({
  name, pickupId: 'stop-' + at,
  stops: groups[i].stops.map(({ passengerId }, j) => ({ passengerId, destinationId: 'poi-' + drops[j] }))
}))

const localLines = {
  mina: { pickup: 'Sunset show at {place}. I open!' },
  sol: { pickup: 'Florence needs a front page! {place}!' },
  otto: { pickup: '{place}, before the wash floods!', stunt: 'Clear across the wash!', collision: 'Mind the rocks!', delivery: 'High and dry!', timeout: 'Road’s closed!' },
  rio: { pickup: 'Barrel racing at {place}!', stunt: 'Ride it!', collision: 'Thrown again!',
    delivery: 'Record run!', timeout: 'Missed my heat.' },
  wren: { pickup: 'A roadrunner just zipped past {place}!' },
  finn: { pickup: 'Last coach out of {place}. Hurry!', stunt: 'Kick up that dust!',
    collision: 'Lost a wheel?', delivery: 'Just in time!', timeout: 'Stranded in Florence!' }
}
export const florencePassengers = passengers.map(p => {
  const lines = { ...p.lines, ...localLines[p.id] }
  return { ...p, lines, ...performance('florence', p.tier, lines) }
})
