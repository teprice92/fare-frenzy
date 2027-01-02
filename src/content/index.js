import { cabModels, passengerModels } from './models.js'
export * from './models.js'
import { drivers, driverStatBounds } from './drivers.js'
export * from './drivers.js'
import { districts } from './polish.js'
import { pickFare, doorsOf } from './landmarks.js'
export { landmarkShare } from './landmarks.js'
export { titleTheme, stingers, drivingSounds } from './polish.js'
import { tokyo, tokyoPassengers, tokyoGroups } from './tokyo.js'
import { sanFrancisco, sanFranciscoPassengers, sanFranciscoGroups } from './sanfrancisco.js'
import { lasVegas, vegasPassengers, vegasGroups } from './vegas.js'
import { licenseRanks, cabColors, resultsCopy } from './progression.js'
export * from './progression.js'
import { city, traffic as baseTraffic, roadDistance } from './city.js'
import { passengers } from './passengers.js'
import { quote, grant, tiers, rules, groups, license, settle, stunt } from './fares.js'
import { florence, florencePassengers, florenceGroups } from './florence.js'
export * from './city.js'
export * from './passengers.js'
export * from './fares.js'

function check(condition, message) {
  if (!condition) throw new Error(message)
}

function unique(items, key) {
  check(items.length && new Set(items.map(key)).size === items.length, 'Missing or duplicate entries')
}

const label = s => typeof s === 'string' && s.trim().length > 0
const positive = n => Number.isFinite(n) && n > 0

const hex = value => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value)

function validateColors(record, path, colors, palettes = []) {
  if (record === undefined) return
  check(record && typeof record === 'object' && !Array.isArray(record), 'Invalid ' + path)
  for (const [key, value] of Object.entries(record)) {
    const valid = palettes.includes(key)
      ? Array.isArray(value) && value.length && Array.from(value).every(hex)
      : colors.includes(key) && hex(value)
    check(valid, 'Invalid ' + path + '.' + key)
  }
}

export function validateContent(map = city, riders = passengers, cars = baseTraffic) {
  if (!arguments.length) {
    validateProgression()
    validateDrivers()
    validatePassengerModels()
    unique(maps, m => m.id)
    for (const entry of maps) entry.validateContent()
    return true
  }
  const { grid: g, pickups, destinations, ramps, shortcuts } = map
  const { spacing, width, origin, columnHeights, rowHeights, hills } = g
  check(label(map.name) && Number.isFinite(origin) && positive(width) && width < spacing &&
    positive(spacing) && Number.isInteger(g.lanes) && g.lanes >= 2 && !(g.lanes % 2) &&
    [columnHeights, rowHeights].every(a => a.length >= 2 && a.every(Number.isFinite)) &&
    (hills === undefined || (Array.isArray(hills) && hills.length === rowHeights.length &&
      hills.every(row => row?.length === columnHeights.length && row.every(Number.isFinite)))), 'Invalid grid')
  check(label(map.arrow?.style) && hex(map.arrow.color) &&
    (map.arrow.asset === null || label(map.arrow.asset)), 'Invalid arrow')
  validateColors(map.visual, 'visual', ['sky', 'fog', 'sun', 'road', 'sidewalk', 'accent'],
    ['buildingPalette', 'signPalette'])
  function node({ x, y, z }) {
    const c = (x - origin) / spacing, r = (z - origin) / spacing
    return [x,y,z].every(Number.isFinite) && Number.isInteger(c) && Number.isInteger(r) &&
      y === columnHeights[c] + rowHeights[r] + (hills?.[r]?.[c] ?? 0)
  }
  const ids = [...pickups, ...destinations, ...riders]
  unique(ids, p => p.id)
  check(ids.every(p => label(p.id)), 'Invalid ID')
  unique([...pickups, ...destinations, ...ramps], p => [p.x,p.z].join())
  unique(destinations, d => d.name)
  if (pickups.some(p => 'name' in p)) {
    check(pickups.every(p => label(p.name)), 'Invalid pickup name')
    unique(pickups, p => p.name)
  }
  check(pickups.length >= riders.length && pickups.every(node) && destinations.every(d =>
    node(d) && label(d.name) && positive(d.radius) && d.radius <= width / 2), 'Invalid stops')
  check(ramps.every(r => node(r) && [r.dx,r.dz].every(Number.isInteger) &&
    Math.abs(r.dx)+Math.abs(r.dz) === 1 && [r.width,r.length,r.rise].every(positive) &&
    r.width <= width && r.length < spacing), 'Invalid ramp')
  check(shortcuts.every(s => label(s.name) && node(s.from) && node(s.to) &&
    s.from.x !== s.to.x && s.from.z !== s.to.z && positive(s.width) && s.width <= width), 'Invalid shortcut')
  // A landmark's forecourt is off the crossing but beside it, so the street distance is still the fare's.
  check(destinations.every(d => d.landmark === undefined || (label(d.landmark) &&
    d.corner?.length === 2 && d.corner.every(n => n === 1 || n === -1) &&
    [d.drop?.x, d.drop?.z].every(Number.isFinite) &&
    Math.max(Math.abs(d.drop.x - d.x), Math.abs(d.drop.z - d.z)) <= width)), 'Invalid landmark')
  const at = a => Array.isArray(a) && a.length === 2 && a.every(Number.isInteger) &&
    a[0] >= 0 && a[1] >= 0 && a[0] < columnHeights.length && a[1] < rowHeights.length
  check((map.avenues ?? []).every(a => label(a?.name) && positive(a.width) && a.width <= width && a.points?.length >= 2 &&
    a.points.every(p => [p?.x, p?.z].every(Number.isFinite)) && node(a.points[0]) && node(a.points.at(-1))), 'Invalid avenue')
  check((map.tracks ?? []).every(t => label(t?.name) && ['cable', 'tram'].includes(t.kind) && positive(t.speed) &&
    Number.isInteger(t.cars) && t.cars > 0 && [t.from?.x, t.from?.z, t.to?.x, t.to?.z].every(Number.isFinite) &&
    Math.hypot(t.to.x - t.from.x, t.to.z - t.from.z) > spacing), 'Invalid track')
  const onMap = b => Array.isArray(b) && b.length === 2 && b.every(Number.isInteger) &&
    b[0] >= 0 && b[1] >= 0 && b[0] < columnHeights.length - 1 && b[1] < rowHeights.length - 1
  check((map.features ?? []).every(f => label(f?.kind) && label(f.name) &&
    (f.kind === 'pier' || (f.kind === 'crest' ? at(f.at) && ['in', 'out'].includes(f.edge) && f.dir :
      f.kind === 'bridge' ? at([f.column, 0]) : (f.blocks ?? [f.block]).every(onMap))) &&
    (f.dir === undefined || 'nsew'.includes(f.dir))), 'Invalid feature')
  check(tiers.map(t => t.id).join() === 'red,orange,yellow,light-green,green' &&
    tiers.every((t,i) => positive(t.spawnWeight) && positive(t.radius) && t.radius <= width/2 && /^#[a-f0-9]{6}$/i.test(t.color) &&
      (i ? positive(t.minMeters) && t.minMeters > tiers[i-1].minMeters &&
        t.radius < tiers[i-1].radius : t.minMeters === 0)), 'Invalid tiers')
  const { allowance, metersPerSecond: pace, tighten, least } = rules.travel
  check([allowance, pace, tighten, least].every(positive) && tighten < 1 && least < 1 &&
    pace > rules.metersPerSecond && allowance <= rules.boardingAllowance, 'Invalid travel time')
  check(['speed','jump','drift','near-miss'].every(k => positive(rules.tips[k])) &&
    [rules.speedMps,rules.speedSeconds,rules.startSeconds,rules.flagCents,rules.centsPerMeter,rules.boardingAllowance,
      rules.metersPerSecond,rules.centsPerSecond,rules.comboStep].every(positive), 'Invalid rules')
  check(rules.licenses.length === 9 && rules.licenses.every(([min,name],i) =>
    label(name) && Number.isSafeInteger(min) && (i ? min > rules.licenses[i-1][0] : min === 0)),
    'Invalid licenses')
  check(rules.ratings.length === 3 && rules.ratings.every(({rating,fraction,addSeconds},i) =>
    label(rating) && Number.isFinite(fraction) && fraction >= 0 &&
    (i ? fraction < rules.ratings[i-1].fraction : fraction <= 1) &&
    Number.isInteger(addSeconds) && addSeconds >= 0) && rules.ratings[2].fraction === 0,
    'Invalid ratings')
  check(['carsPerRoadKm','maxCars','spawnMin','spawnMax','despawn','minGap','intersectionClearance',
    'speedMin','speedMax'].every(k => positive(cars[k])) && Number.isInteger(cars.maxCars) &&
    cars.spawnMin < cars.spawnMax && cars.spawnMax < cars.despawn && cars.speedMin <= cars.speedMax &&
    cars.intersectionClearance * 2 + cars.minGap <= spacing, 'Invalid traffic')
  unique(riders, p => p.name)
  for (const p of riders) {
    validateColors(p.look, p.id + '.look', ['coat', 'skin', 'hair', 'hat'])
    check(label(p.name) && tiers.some(t => t.id === p.tier) &&
      ['pickup','stunt','collision','delivery','timeout'].every(k => label(p.lines?.[k])) &&
      p.lines.pickup.includes('{place}'), 'Invalid passenger ' + p.id)
    // Enough choices even if all previous passengers took compatible spots.
    check(pickups.filter(a => destinations.some(b => quote(roadDistance(a,b)).tier === p.tier))
      .length >= riders.length, 'Insufficient pickup options for ' + p.id)
  }
  return true
}

function mapBundle(id, city, passengers, groups, traffic = { ...baseTraffic, ...districts[id]?.traffic }) {
  const doors = doorsOf(city.destinations), isDoor = f => f.pickupId.startsWith('door-')
  function routeMeters(from, stops) {
    let meters = 0
    for (const stop of stops) {
      const to = city.destinations.find(d => d.id === stop.destinationId)
      check(to && passengers.some(p => p.id === stop.passengerId), 'Invalid fare reference')
      meters += roadDistance(from, to)
      from = to
    }
    return meters
  }

  function validateFare(fare) {
    const { pickupId, stops } = fare
    const from = city.pickups.find(p => p.id === pickupId) ?? doors.find(p => p.id === pickupId)
    check(from && Array.isArray(stops) && stops.length >= 1 && stops.length <= 4, 'Invalid pickup or party')
    unique(stops, s => s.passengerId)
    unique(stops, s => s.destinationId)
    const meters = routeMeters(from, stops)
    if (stops.length === 1)
      check(passengers.find(p => p.id === stops[0].passengerId).tier === fare.tier, 'Invalid solo tier')
    check(Object.entries(quote(meters)).every(([k,v]) => fare[k] === v), 'Incorrect fare quote')
    return true
  }

  function reserveGroups(available) {
    // Reserve authored routes before rolling singles so their pickups stay free.
    const parties = new Map()
    for (const group of groups) {
      const { pickupId, name, stops } = group
      const index = available.findIndex(a => a.id === pickupId)
      const lead = passengers.find(p => p.id === stops[0]?.passengerId)
      check(index >= 0 && lead && !parties.has(lead.id) && stops.length >= 2 && label(name),
        'Invalid group ' + name)
      const [origin] = available.splice(index, 1)
      const price = quote(routeMeters(origin, stops))
      check(price.tier === lead.tier, 'Group changes class ' + name)
      const fare = { pickupId, groupName: name, stops: stops.map(s => ({ ...s })), ...price }
      validateFare(fare)
      parties.set(lead.id, fare)
    }
    return parties
  }

  function validateMap() {
    validateContent(city, passengers, traffic)
    reserveGroups([...city.pickups])
    return true
  }

  function generateFares(random = Math.random, { groups: includeGroups = true } = {}) {
    validateContent(city, passengers, traffic)
    const marks = new Set(city.destinations.filter(d => d.landmark).map(d => d.id))
    const available = [...city.pickups], open = [...doors], ends = new Map()
    const parties = includeGroups ? reserveGroups(available) : new Map()
    return passengers.map(p => {
      if (parties.has(p.id)) return parties.get(p.id)
      const choices = []
      for (const a of [...available, ...open]) for (const b of city.destinations) {
        if (a.x === b.x && a.z === b.z) continue
        const price = quote(roadDistance(a,b))
        if (price.tier === p.tier) choices.push({ pickupId: a.id,
          stops: [{ passengerId: p.id, destinationId: b.id }], ...price })
      }
      const fare = pickFare(choices, f => marks.has(f.stops[0].destinationId), random, ends, isDoor)
      validateFare(fare)
      const from = isDoor(fare) ? open : available
      from.splice(from.findIndex(a => a.id === fare.pickupId), 1)
      return fare
    })
  }

  /** Somewhere else for a waiting single fare to go, exactly as far, so its price and its time stay as they are: a landmark if there is one, and
   * the one that fewest are going to. Null if every place that far is in `avoid`. Keeps a cabbie from being sent straight back. */
  function reroute(fare, avoid = [], ends = new Map()) {
    if (fare.stops.length > 1) return null
    const from = city.pickups.find(p => p.id === fare.pickupId) ?? doors.find(p => p.id === fare.pickupId)
    const rank = d => (d.landmark ? 0 : 100) + (ends.get(d.id) ?? 0)
    return city.destinations.filter(d => !avoid.includes(d.id) && roadDistance(from, d) === fare.meters)
      .reduce((best, d) => !best || rank(d) < rank(best) ? d : best, null)?.id ?? null
  }

  return {
    id, city, grid: city.grid, destinations: city.destinations, pickups: city.pickups, doors,
    passengers, groups, traffic, tiers, rules, roadDistance, quote, grant, stunt, settle, license,
    validateContent: validateMap, validateFare, generateFares, reroute
  }
}

const kiteBay = mapBundle('kiteBay', city, passengers, groups, baseTraffic)
export const maps = [
  mapBundle('florence', florence, florencePassengers, florenceGroups),
  kiteBay,
  mapBundle('lasVegas', lasVegas, vegasPassengers, vegasGroups),
  mapBundle('tokyo', tokyo, tokyoPassengers, tokyoGroups),
  mapBundle('sanFrancisco', sanFrancisco, sanFranciscoPassengers, sanFranciscoGroups)
]
export const { generateFares, validateFare } = kiteBay

export function validateProgression(ranks = licenseRanks, paints = cabColors, copy = resultsCopy) {
  for (const rows of [ranks, paints]) {
    check(Array.isArray(rows) && rows.length >= 2, 'Invalid progression table')
    for (const row of rows)
      check(label(row?.id) && /^[a-z][a-z0-9-]*$/.test(row.id) && label(row.name), 'Invalid progression row')
    unique(rows, row => row.id)
    unique(rows, row => row.name.trim().toLowerCase())
  }
  for (const [i, rank] of ranks.entries()) {
    check(label(rank.flavor) && label(rank.rankUp), 'Invalid rank copy')
    for (const stat of ['shifts', 'earningsCents', 'deliveries'])
      check(Number.isSafeInteger(rank[stat]) && (i ? rank[stat] > ranks[i-1][stat] : rank[stat] === 0),
        'Invalid rank ' + stat)
  }
  check(paints.length === ranks.length && paints.every((paint, i) =>
    paint.rankId === ranks[i].id && hex(paint.color)), 'Invalid cab unlock')
  unique(paints, paint => paint.color.toLowerCase())
  for (const key of ['nextRank', 'nearMiss', 'maxRank']) {
    const line = copy?.[key]
    check(label(line) && (key === 'maxRank' || line.includes('{rank}')) &&
      !/[{}]/.test(key === 'maxRank' ? line : line.replace('{rank}', '')), 'Invalid results copy')
  }
  return true
}

const decalStyles = ['wave', 'checks', 'stripe', 'flame', 'sun', 'stars', 'hearts', 'bolt', 'wings']

export function validateDrivers(rows = drivers) {
  check(Array.isArray(rows) && rows.length >= 6 && rows.length <= 10, 'Invalid driver count')
  for (const driver of rows) {
    check(label(driver?.id) && /^[a-z][a-z0-9-]*$/.test(driver.id) &&
      [driver.name, driver.personality, driver.bio].every(label), 'Invalid driver profile')
    const { id, homeMap, persona, cab, stats } = driver
    check(cabModels.includes(cab?.model) && label(cab.livery), 'Invalid model or livery for ' + id)
    check(label(driver.direction), 'Invalid voice direction for ' + id)
    for (const cue of ['pickup', 'nearMiss', 'shiftEnd']) {
      const takes = driver.voice?.[cue]
      check(Array.isArray(takes) && takes.length === 2 && Array.from(takes).every(label) &&
        takes[0].trim() !== takes[1].trim(), 'Invalid ' + cue + ' takes for ' + id)
    }
    const home = maps.find(m => m.id === homeMap)
    check(home, 'Invalid home map for ' + id)
    check(home.passengers.some(p => p.persona === persona), 'Invalid persona for ' + id)
    check(maps.some(m => m.traffic.bodyStyles.includes(cab?.bodyStyle)), 'Invalid cab body for ' + id)
    check([cab.primary, cab.secondary, cab.accent].every(hex), 'Invalid cab colors for ' + id)
    check(cab.name === undefined || label(cab.name), 'Invalid cab name for ' + id)
    check(cab.stripes === undefined || (Array.isArray(cab.stripes) && cab.stripes.length === 6 &&
      Array.from(cab.stripes).every(hex)), 'Invalid stripes for ' + id)
    check(cab.camo === undefined || (Array.isArray(cab.camo) && cab.camo.length === 3 &&
      Array.from(cab.camo).every(hex) && !cab.stripes), 'Invalid camo for ' + id)
    check(cab.tagline === undefined || (label(cab.tagline) && cab.tagline.length <= 24), 'Invalid tagline for ' + id)
    check(label(cab.roofSign) && /^([A-Z0-9]{1,6}|!)$/.test(cab.roofSign), 'Invalid roof sign for ' + id)
    check(Array.isArray(cab.decals) && cab.decals.length === 2 &&
      Array.from(cab.decals).every(d => decalStyles.includes(d)), 'Invalid decals for ' + id)
    unique(cab.decals, d => d)
    const { min, max, total } = driverStatBounds
    const ratings = [stats?.speed, stats?.acceleration, stats?.handling]
    check(ratings.every(n => Number.isInteger(n) && n >= min && n <= max) &&
      Object.keys(stats).length === ratings.length && ratings.reduce((a, b) => a + b) === total,
      'Invalid driver stats for ' + id)
  }
  unique(rows, d => d.id)
  unique(rows, d => d.name.trim().toLowerCase())
  return true
}

export function validatePassengerModels(table = passengerModels) {
  const sets = {
    florence: ['Prospector', 'Tourist', 'Business'],
    lasVegas: ['Showgirl', 'Crooner', 'HighRoller'],
    tokyo: ['Gamer', 'Salaryman', 'Madam'],
    sanFrancisco: ['Business', 'Crooner', 'Tourist']
  }
  sets.kiteBay = [...sets.florence, ...sets.lasVegas, ...sets.tokyo]
  for (const { id, passengers } of maps) {
    for (const { persona } of passengers)
      check(sets[id]?.includes(table?.[id]?.[persona]), 'Invalid passenger model for ' + id + '.' + persona)
  }
  return true
}
