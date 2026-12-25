import { city, traffic, roadDistance } from './city.js'
import { passengers } from './passengers.js'
import { quote, tiers, rules, groups } from './fares.js'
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

export function validateContent(map = city, riders = passengers, cars = traffic) {
  const { grid: g, pickups, destinations, ramps, shortcuts } = map
  const { spacing, width, origin, columnHeights, rowHeights } = g
  check(label(map.name) && Number.isFinite(origin) && positive(width) && width < spacing &&
    positive(spacing) && Number.isInteger(g.lanes) && g.lanes >= 2 && !(g.lanes % 2) &&
    [columnHeights, rowHeights].every(a => a.length >= 2 && a.every(Number.isFinite)), 'Invalid grid')
  check(label(map.arrow?.style) && /^#[a-f0-9]{6}$/i.test(map.arrow.color) &&
    (map.arrow.asset === null || label(map.arrow.asset)), 'Invalid arrow')
  function node({ x, y, z }) {
    const c = (x - origin) / spacing, r = (z - origin) / spacing
    return [x,y,z].every(Number.isFinite) && Number.isInteger(c) && Number.isInteger(r) &&
      y === columnHeights[c] + rowHeights[r]
  }
  const ids = [...pickups, ...destinations, ...riders]
  unique(ids, p => p.id)
  check(ids.every(p => label(p.id)), 'Invalid ID')
  unique([...pickups, ...destinations, ...ramps], p => [p.x,p.z].join())
  unique(destinations, d => d.name)
  check(pickups.length >= riders.length && pickups.every(node) && destinations.every(d =>
    node(d) && label(d.name) && positive(d.radius) && d.radius <= width / 2), 'Invalid stops')
  check(ramps.every(r => node(r) && [r.dx,r.dz].every(Number.isInteger) &&
    Math.abs(r.dx)+Math.abs(r.dz) === 1 && [r.width,r.length,r.rise].every(positive) &&
    r.width <= width && r.length < spacing), 'Invalid ramp')
  check(shortcuts.every(s => label(s.name) && node(s.from) && node(s.to) &&
    s.from.x !== s.to.x && s.from.z !== s.to.z && positive(s.width) && s.width <= width), 'Invalid shortcut')
  check(tiers.map(t => t.id).join() === 'red,orange,yellow,light-green,green' &&
    tiers.every((t,i) => positive(t.spawnWeight) && positive(t.radius) && t.radius <= width/2 && /^#[a-f0-9]{6}$/i.test(t.color) &&
      (i ? positive(t.minMeters) && t.minMeters > tiers[i-1].minMeters &&
        t.radius < tiers[i-1].radius : t.minMeters === 0)), 'Invalid tiers')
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
    check(label(p.name) && tiers.some(t => t.id === p.tier) &&
      ['pickup','stunt','collision','delivery','timeout'].every(k => label(p.lines?.[k])) &&
      p.lines.pickup.includes('{place}'), 'Invalid passenger ' + p.id)
    // Enough choices even if all previous passengers took compatible spots.
    check(pickups.filter(a => destinations.some(b => quote(roadDistance(a,b)).tier === p.tier))
      .length >= riders.length, 'Insufficient pickup options for ' + p.id)
  }
  return true
}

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

export function validateFare(fare) {
  const { pickupId, stops } = fare
  const from = city.pickups.find(p => p.id === pickupId)
  check(from && Array.isArray(stops) && stops.length >= 1 && stops.length <= 4, 'Invalid pickup or party')
  unique(stops, s => s.passengerId)
  unique(stops, s => s.destinationId)
  const meters = routeMeters(from, stops)
  if (stops.length === 1)
    check(passengers.find(p => p.id === stops[0].passengerId).tier === fare.tier, 'Invalid solo tier')
  check(Object.entries(quote(meters)).every(([k,v]) => fare[k] === v), 'Incorrect fare quote')
  return true
}

export function generateFares(random = Math.random, { groups: includeGroups = true } = {}) {
  validateContent()
  function pick(options) {
    const n = random()
    check(Number.isFinite(n) && n >= 0 && n < 1, 'Expected random number in [0,1)')
    return options[Math.floor(n * options.length)]
  }
  // Reserve authored routes before rolling singles so their pickups stay free.
  const parties = new Map()
  const available = [...city.pickups]
  if (includeGroups) for (const group of groups) {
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
  return passengers.map(p => {
    if (parties.has(p.id)) return parties.get(p.id)
    const choices = []
    for (const a of available) for (const b of city.destinations) {
      const price = quote(roadDistance(a,b))
      if (price.tier === p.tier) choices.push({ pickupId: a.id,
        stops: [{ passengerId: p.id, destinationId: b.id }], ...price })
    }
    const fare = pick(choices)
    validateFare(fare)
    available.splice(available.findIndex(a => a.id === fare.pickupId), 1)
    return fare
  })
}
