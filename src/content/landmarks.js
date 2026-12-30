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

/** One draw, two decisions. First where the fare waits, exactly as if there were no landmarks, so that pickups stay spread over the map
 * and a shift keeps its rhythm. Then where it goes: a landmark if the draw says so and that pickup has one within its class. */
export function pickFare(choices, isLandmark, random) {
  const n = random()
  if (!(n >= 0 && n < 1)) throw new Error('Expected random number in [0,1)')
  const at = n * choices.length, first = choices[Math.floor(at)], t = at - Math.floor(at)
  const same = choices.filter(c => c.pickupId === first.pickupId), head = same.filter(isLandmark)
  return head.length && t < landmarkShare ? head[Math.floor(t / landmarkShare * head.length)] : first
}
