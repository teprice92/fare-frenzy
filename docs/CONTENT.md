# Fare Frenzy v0.2 content

Use native ES modules. From src/main.js the complete public surface is

```js
import {
  city, grid, pickups, destinations, passengers, traffic, rules, tiers, groups,
  roadDistance, quote, stunt, settle, license,
  validateContent, validateFare, generateFares
} from './content/index.js'

const waiting = generateFares()
const fare = waiting[0] // example selection after stopping inside its pickup ring
const ring = tiers.find(t => t.id === fare.tier)
const origin = pickups.find(p => p.id === fare.pickupId)
const stop = fare.stops[0]
const rider = passengers.find(p => p.id === stop.passengerId)
const goal = destinations.find(d => d.id === stop.destinationId)
const request = rider.lines.pickup.replace('{place}', goal.name)

let chain = {}
chain = stunt(chain, 'drift', fare.stops.length)
chain = stunt(chain, 'collision')
// Only after the final stop, assuming half the shared time remains
const result = settle(fare, fare.seconds / 2, chain.tipsCents)
```

Data exports are JSON-safe. Treat them as read-only. Functions require no DOM or Three.js. Use meters, seconds, m/s and integer cents. Divide cents by 100 for display.

## Run lifecycle

- Start with rules.startSeconds (60). Call generateFares(random = Math.random, { groups: true }) at start and restock. Supply a function returning a number in [0,1) for repeatable draws. Each batch reserves three group pickups and fills the other 27 with uniformly sampled compatible pickup/destination pairs. Pass { groups: false } for 30 singles. Pickup IDs are unique. Destinations and supporting rider characters can recur across fares. Each roster member leads one fare in roster order. Remove a fare on boarding.
- Each fare is `{pickupId, stops: [{passengerId, destinationId}], meters, tier, baseCents, seconds}`. Match tier to tiers[].id for CSS color and pickup radius. Require a full stop in the ring. Keep the main clock running through boarding. Start the customer countdown at fare.seconds and a fresh empty chain. Show goal.name and use city.arrow for guidance. Require a full stop within goal.radius.
- Use dedicated boost and drift/handbrake buttons. Natural steering and brake drift is also fine. Never require flicks, shifting or input sequences. Engine detects events. Call stunt(state, event, aboard = 1) once per award and replace state with the returned {combo, tipsCents}. Boost itself earns nothing.
- Call settle(fare, remainingSeconds, tipsCents = 0, fixed = false) once on final stop or timeout. Add payoutCents to the run total and addSeconds to the main clock. bonusCents is already included. At or below zero customer seconds the rating is Bad and all amounts are zero. Pass true for fixed sessions to suppress extensions. At main zero discard unfinished work and call license(totalCents).
- Group fares add groupName. Use stops.length for size and stops.length minus the current zero-based stop index for aboard. Start all riders together. On each intermediate drop, advance the index and update rider, destination and guidance. Keep the same timer and combo. Award no money or seconds until the final stop. Timeout even on the last leg loses the whole fare.
- validateContent(map = city, riders = passengers, cars = traffic) checks authoring constraints. validateFare(fare) checks references against shipped data and recomputes the quote. Both return true or throw. Generation runs both automatically.

## Authoring Kite Bay

Edit src/content/city.js. city contains name, arrow, grid, pickups, destinations, ramps and shortcuts. grid, pickups and destinations are also named exports. Each x/z intersection connects to its immediate neighbors in both directions. Each axis starts at grid.origin and advances by grid.spacing per index. The two height array lengths define the counts (9 by 9). Add columnHeights[c] and rowHeights[r] for y. Interpolate between nodes, keeping stop pads level inside intersections. Streets are grid.width across with grid.lanes total lanes. Leave room beyond the outside centerlines for full stop zones.

Use two-digit column/row addresses from northwest, east +x, south +z, up +y. Add a unique [address, name] destination or a space-separated pickup address. IDs use poi- or stop- plus address. Both records include x,y,z. Destinations add name and radius. Reserve intersections for one use. Keeping pickups on odd c+r and destinations on even c+r preserves the current distance mix. roadDistance(a,b) returns horizontal Manhattan meters, exact for these grid nodes. Replace this helper if streets become disconnected or one-way.

Ramp x,y,z marks the start. Extend along unit (dx,dz) for length, rising by rise above local road level over width. Leave the next block clear for landing. Keep shortcut corridors of the given width open between from and to, interpolating height. These optional diagonals save time without changing quotes. city.arrow carries style, CSS color and nullable asset path for a future custom graphic.

For traffic, target carsPerRoadKm times active centerline kilometers capped by maxCars. Spawn on lanes between spawnMin and spawnMax meters from the taxi, clear of junction centers by intersectionClearance and other cars by minGap. Recycle beyond despawn. Choose speeds between speedMin and speedMax. Engine owns lane following, avoidance and spawning.

## Riders and balance

Append a row in passengers.js with unique name, tier ID and five lines in pickup, stunt, collision, delivery, timeout order. Keep {place} in pickup. The lowercase name becomes the ID. Provide at least as many compatible pickup spots per used tier as total riders so any draw order works.

### Class mix

Each tier's spawnWeight counts lead riders assigned to it in passengers.js. This gives an exact quota per batch. Edit roster assignments to change weights. minMeters and minBaseCents are inclusive, with the next tier's minimum as the exclusive upper bound.

| Tier | Color | Minimum meters | Minimum base | Pickup radius | Weight |
|---|---|---:|---:|---:|---:|
| red | #ff4040 | 0 | $50 | 15 m | 6 |
| orange | #ff9226 | 400 | $130 | 13 m | 6 |
| yellow | #ffe340 | 800 | $210 | 11 m | 6 |
| light-green | #a6ed42 | 1200 | $290 | 9 m | 6 |
| green | #19cb68 | 1600 | $370 | 7 m | 6 |

### Kite Bay groups

Edit groups in fares.js. Each entry reserves a unique pickup and lead rider. List 2–4 distinct riders and distinct destination addresses in drop order. Keep the first rider's class equal to the full route class. Supporting riders can have any solo class.

| Party | Stops in order | Distance | Base | Shared time |
|---|---|---:|---:|---:|
| Pier Double Act | Mina at Punchline Pier → Zane at Switchboard Cinema | 600 m | $170 | 34 s |
| Tin Finch Press | Sol at Tin Finch Station → Dex at Blue Comet Courts → Wren at Highwire Theater | 1000 m | $250 | 48 s |
| Foamcrest Relay | Kit at Foamcrest Pool → Rio at Sundial Beach → Cruz at Ribbonfish Wharf → Luz at Hullabaloo Docks | 1400 m | $330 | 61 s |

### Payout and tips

- Sum roadDistance from pickup through consecutive stops. Call quote(meters) once for {meters, tier, baseCents, seconds}. Base is 5,000 cents plus 20 per meter. Customer budget is 14 seconds plus distance divided by 30 m/s, rounded up. Apply the flag charge and time allowance once per party.
- Award `speed` (25 cents) every continuous rules.speedSeconds (2 s) at or above rules.speedMps (30 m/s). Clear progress below threshold, on impact and when changing fares. Award `near-miss` (25) per clean close pass, `drift` (50) per sustained slide interval and `jump` (100) once on landing after qualifying airtime.
- Multiply each tip by (1 + previous combo × 0.5) and riders still aboard, round to cents, then increment combo. No combo timeout or cap. Send `collision` on impact to reset combo to zero while retaining pending tips.
- Remaining seconds pay 200 cents each, rounded to cents. At least 50% remaining earns Speedy (+5 s), at least 20% Normal (+2 s), otherwise Slow (+0 s) while positive.
- rules.licenses lists inclusive minimum cents and labels in ascending order. Zero earns No License. E starts at one cent and Crazy at $20,000.

Run `node --test tests/*.test.mjs` from the repository root using Node 24. Update boundary expectations alongside intentional tuning changes.
