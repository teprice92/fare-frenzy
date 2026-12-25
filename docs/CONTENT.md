# Fare Frenzy v0.1 content

Use native ES modules. From src/main.js the complete public surface is

```js
import {
  city, grid, pickups, destinations, passengers, traffic, rules, tiers,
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
chain = stunt(chain, 'drift')
chain = stunt(chain, 'collision')
const result = settle(fare, fare.seconds / 2, chain.tipsCents)
```

Data exports are JSON-safe. Treat them as read-only. Functions require no DOM or Three.js. Use meters, seconds, m/s and integer cents. Divide cents by 100 for display.

## Run lifecycle

- Start with rules.startSeconds (60). Call generateFares(random = Math.random) once per run. Supply a function returning a number in [0,1) for repeatable draws. Each rider gets one uniformly selected compatible pickup/destination pair from the remaining spots. Pickups are unique, destinations can repeat. The array follows roster order. Remove a fare on boarding, including riders who later bail.
- Each fare is `{pickupId, stops: [{passengerId, destinationId}], meters, tier, baseCents, seconds}`. Match tier to tiers[].id for CSS color and pickup radius. Require a full stop in the ring. Keep the main clock running through boarding. Start the customer countdown at fare.seconds and a fresh empty chain. Show goal.name and use city.arrow for guidance. Require a full stop within goal.radius.
- Controls support natural drifting by steering and braking at speed, plus dedicated drift/handbrake and boost buttons. No gear sequences or flicks. Engine detects events. Call stunt(state, event, aboard = 1) once per qualifying jump, sustained drift award, near pass or collision. Event strings are `jump`, `drift`, `near-miss`, `collision`. Replace state with the returned {combo, tipsCents}. Boost pays nothing and has no event. Collision resets combo and preserves pending tips.
- Call settle(fare, remainingSeconds, tipsCents = 0, fixed = false) once on final stop or timeout. Add payoutCents to the run total and addSeconds to the main clock. bonusCents is already included. At or below zero customer seconds the rating is Bad and all amounts are zero. Pass true for fixed sessions to suppress extensions. At main zero discard unfinished work and call license(totalCents).
- Group support is a contract for later. Supply 2–4 ordered stops with distinct riders and destinations. Sum roadDistance across consecutive legs starting at pickup and spread quote(totalMeters) onto the fare. Group tier follows total distance. Share one timer, pass current headcount to stunt and settle only at the end. No partial payments. Generation currently emits singles.
- validateContent(map = city, riders = passengers, cars = traffic) checks authoring constraints. validateFare(fare) checks references against shipped data and recomputes the quote. Both return true or throw. Generation runs both automatically.

## Authoring Kite Bay

Edit src/content/city.js. city contains name, arrow, grid, pickups, destinations, ramps and shortcuts. grid, pickups and destinations are also named exports. Each x/z intersection connects to its immediate neighbors in both directions. Each axis starts at grid.origin and advances by grid.spacing per index. The two height array lengths define the counts (9 by 9). Add columnHeights[c] and rowHeights[r] for y. Interpolate between nodes, keeping stop pads level inside intersections. Streets are grid.width across with grid.lanes total lanes. Leave room beyond the outside centerlines for full stop zones.

Use two-digit column/row addresses from northwest, east +x, south +z, up +y. Add a unique [address, name] destination or a space-separated pickup address. IDs use poi- or stop- plus address. Both records include x,y,z. Destinations add name and radius. Reserve intersections for one use. Keeping pickups on odd c+r and destinations on even c+r preserves the current distance mix. roadDistance(a,b) returns horizontal Manhattan meters, exact for these grid nodes. Replace this helper if streets become disconnected or one-way.

Ramp x,y,z marks the start. Extend along unit (dx,dz) for length, rising by rise above local road level over width. Leave the next block clear for landing. Keep shortcut corridors of the given width open between from and to, interpolating height. These optional diagonals save time without changing quotes. city.arrow carries style, CSS color and nullable asset path for a future custom graphic.

For traffic, target carsPerRoadKm times active centerline kilometers capped by maxCars. Spawn on lanes between spawnMin and spawnMax meters from the taxi, clear of junction centers by intersectionClearance and other cars by minGap. Recycle beyond despawn. Choose speeds between speedMin and speedMax. Engine owns lane following, avoidance and spawning.

## Riders and balance

Append a row in passengers.js with unique name, tier ID and five lines in pickup, stunt, collision, delivery, timeout order. Keep {place} in pickup. The lowercase name becomes the ID. Provide at least as many compatible pickup spots per used tier as total riders so any draw order works.

Edit fares.js for balance. quote(meters) returns {meters, tier, baseCents, seconds}. Tier minimums are inclusive. Keep thresholds ascending and radii descending. Starting values are playtest estimates.

- Base is 5,000 cents plus 20 per meter. Customer budget is boardingAllowance (14 seconds) plus distance divided by metersPerSecond (30), rounded up.
- Tips start at 100, 50 and 25 cents for jump, drift and near-miss. Multiply by (1 + previous combo × comboStep) and riders aboard, then round to cents. No combo timeout.
- Remaining seconds pay 200 cents each, rounded to cents. At least 50% remaining earns Speedy (+5 s), at least 20% Normal (+2 s), otherwise Slow (+0 s) while positive.
- rules.licenses lists inclusive minimum cents and labels in ascending order. Zero earns No License. E starts at one cent and Crazy at $20,000.

Run `node --test` from the repository root using Node 24. Update boundary expectations alongside intentional tuning changes.
