// Headline drop-offs. A landmark is a destination with three more fields, and any map can have them:
//   landmark: a kind the engine can build (docs/CONTENT.md lists them)
//   corner:   [x, z], which corner of the crossing it stands on: 1 is east or south, -1 west or north
//   drop:     where riders get out, on the forecourt of that corner. Fares are still measured to the crossing
/** Share of single fares sent to a landmark, wherever their pickup has one within their class. Others can still end at one by chance. */
export const landmarkShare = 0.85

/** The drop-off reaches from the forecourt out over the near lanes, so nobody has to leave the road for it.
 * @param half half the width of a street  @param table address: [kind, corner x, corner z] */
export function withLandmarks(destinations, half, table) {
  const used = new Set()
  const out = destinations.map(d => {
    const address = d.id.slice(4), row = table[address]
    if (!row) return d
    used.add(address)
    const [landmark, sx, sz] = row
    return { ...d, radius: half, landmark, corner: [sx, sz], drop: { x: d.x + sx * (half + 1), z: d.z + sz * (half + 1) } }
  })
  for (const address of Object.keys(table)) if (!used.has(address)) throw new Error('No destination at ' + address)
  return out
}

/** Share of single fares that start at a landmark's own crossing: someone coming out of it. */
export const doorShare = 0.12

/** Pickups at the landmarks' crossings. They are extra: a map's own pickups stay as they are. */
export const doorsOf = destinations => destinations.filter(d => d.landmark)
  .map(d => ({ id: 'door-' + d.id.slice(4), name: d.name, landmark: d.landmark, x: d.x, y: d.y, z: d.z }))

/** One draw, three decisions. First whether this rider comes out of a landmark, if any of `choices` starts at one. Then where the fare waits,
 * exactly as if there were no landmarks, so that pickups stay spread over the map and a shift keeps its rhythm. Then where it goes: a landmark
 * if the draw says so and that pickup has one within its class, and of those one that the fewest riders of this set are going to already.
 * @param ends how many riders go where so far, by destination id */
export function pickFare(choices, isLandmark, random, ends = new Map(), isDoor = () => false) {
  const n = random()
  if (!(n >= 0 && n < 1)) throw new Error('Expected random number in [0,1)')
  const doors = choices.filter(isDoor), usual = choices.filter(c => !isDoor(c)), out = doors.length > 0 && (n < doorShare || !usual.length)
  const u = out ? (n < doorShare ? n / doorShare : n) : doors.length ? (n - doorShare) / (1 - doorShare) : n, from = out ? doors : usual
  const at = u * from.length, first = from[Math.floor(at)], t = at - Math.floor(at), to = c => c.stops[0].destinationId
  const all = from.filter(c => c.pickupId === first.pickupId && isLandmark(c)), least = Math.min(...all.map(c => ends.get(to(c)) ?? 0)), head = all.filter(c => (ends.get(to(c)) ?? 0) === least)
  const fare = head.length && t < landmarkShare ? head[Math.floor(t / landmarkShare * head.length)] : first
  ends.set(to(fare), (ends.get(to(fare)) ?? 0) + 1)
  return fare
}
