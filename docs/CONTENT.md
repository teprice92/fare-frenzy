# Fare Frenzy v0.15 content

## Unreal model lookup

Import `cabModels`, `passengerModels`, `drivers` and `maps` from src/content/index.js. Model names are case-sensitive logical keys. Lando will supply the files separately. `driver.model` optionally names a driver mesh (all ten have one). A driver without one, or whose file fails to load, keeps the built-in shape.

- Resolve the selected driver's `cab.model` against the twelve names in `cabModels`. Read `cab.livery` as art direction for the two existing decals. Keep the existing paint channels and roof sign. Use `cab.bodyStyle` for procedural fallback when a mesh is missing.
- For each solo or group stop, find the rider by `stop.passengerId` in the active map's passengers. Look up `passengerModels[map.id][rider.persona]`. Kite Bay borrows models from all three regional sets. Use the existing rider look if the mesh is unavailable.
- Edit the mapping in src/content/models.js. Run `validatePassengerModels(table)` to check every live map and persona against the regional asset lists. Global `validateContent()` also runs this check.

## ElevenLabs driver sessions

Use one consistent voice per driver ID across all maps. Use `driver.direction` as casting and performance guidance. Send only the take text for speech. Record each array entry separately, dry and close, with no background effects. Each cue has two alternate lines. Play one per trigger.

| Key under driver.voice | Trigger | Delivery |
| --- | --- | --- |
| pickup | Fare boards | Address the back seat in one breath |
| nearMiss | Near miss awarded | Short, sudden yell |
| shiftEnd | Shift finishes | Ease out of the action, regardless of score |

Export a recording list with stable one-based take numbers from the zero-based arrays.

```js
const sessions = drivers.flatMap(({ id, direction, voice }) =>
  Object.entries(voice).flatMap(([cue, takes]) =>
    takes.map((text, i) => ({ id, cue, take: i + 1, direction, text }))))
```

## Drivers and cabs

Import `drivers`, `driverStatBounds` and `validateDrivers` from src/content/index.js. The roster is shared across maps. Use array order for selection and save the stable lowercase `id`. The first entry is a balanced fallback. Resolve an older save with `drivers.find(d => d.id === savedId) ?? drivers[0]`.

- Use `name`, `personality` and `bio` for the driver card. Resolve `homeMap` against `maps[].id` for the hometown label. It has no effect on eligibility.
- Pass the driver to `personaOf` for the existing rider voice archetype. The mapping describes delivery only. Rider scripts belong to passengers. No driver clips ship with this table.
- Read `cab.bodyStyle` from the shared traffic vocabulary (sedan, wagon, pickup, compact, coupe, van, hatchback). Use `cab.primary` for body paint, `secondary` for roof and trim and `accent` for graphics. All three are six-digit hex colors. Keep the design intact when applying a paint override by changing only the rendered primary color.
- `cab.roofSign` is one to six uppercase letters or digits, or a single `!`. `cab.decals` lists two distinct motifs in door and rear panel order. Supported tokens are wave, checks, stripe, flame, sun, stars, hearts, bolt and wings.
- `cab.name` (optional) is what the driver card calls the cab, instead of its body style. `cab.stripes` (optional) is exactly six hex colors, top to bottom. They go over the cab's own paint as a flag along the sides and lengthwise over bonnet and boot, fill the roof sign, sprinkle confetti on the paint that still shows and add a turning mirror ball. Taylor's Pride Ride uses it. A paint override changes only the paint around the stripes.
- `cab.camo` (optional, not together with `stripes`) is exactly three hex colors: patches over the cab's own paint. It also swaps the roof sign and party piece for a cardboard box on a rack with a red "!" over it. `cab.tagline` (optional, up to 24 characters) goes on the driver card, and with `camo` on the box and across the tail in `accent`. Marshall's Tactical Taxi uses both. A paint override changes only the paint between the patches.
- `stats` holds display ratings for `speed`, `acceleration` and `handling`. Higher is stronger. Each integer runs from 1 to 5 inclusive and the three sum to 9. Read `min`, `max` and `total` from `driverStatBounds`. These ratings supply flavor only and have no physics units.

Edit src/content/drivers.js and call `validateDrivers(rows)` with six to ten entries. IDs and case-insensitive trimmed names must be unique. The validator returns true or throws. Module-level `validateContent()` includes the shipped roster. Per-map validation and fare generation stay independent.

## Map selection

Import `maps` from src/content/index.js. It is an array of complete content bundles in title order, IDs `florence`, `kiteBay`, `lasVegas`, `tokyo`, `sanFrancisco`. All five are open on a new save. Display `entry.city.name`. Pass the selected entry through the usual gateway checks and use its bound `generateFares` for every batch. Top-level exports still play Kite Bay. Treat a module without maps as one playable bundle, including the built-in fallback.

Each entry has this shape.

```js
const {
  id, city, grid, pickups, destinations, passengers, groups, traffic, rules, tiers,
  roadDistance, quote, stunt, settle, license, validateContent, validateFare, generateFares
} = maps.find(m => m.id === 'florence')
validateContent()
const batch = generateFares(Math.random, { groups: true })
```

Entry functions work when destructured. IDs of stops and riders are local to the selected bundle. Rebuild lookup tables when changing maps. The module-level `validateContent()` checks all entries and their group routes. An entry’s `validateContent()` checks that entry alone. For authoring, pass a city, riders and traffic to the module-level validator.

## v0.8 audio, passengers and traffic

Use the selected bundle’s `city.audio`, `passengers` and `traffic`. The source in `src/content/polish.js` builds exact prompts and scripts. These are production briefs only. Consumers can skip missing audio, use the existing rider text and default wave, and draw generic cars when styling is absent. The existing numeric traffic fields remain required for validation.

| Map ID | Music | Ambience | Cars per road km | Body styles |
| --- | --- | --- | ---: | --- |
| florence | Desert western, 108 BPM | Scrub breeze, cicadas, gravel | 2 | pickup, wagon |
| kiteBay | Coastal funk, 112 BPM | Surf, gulls, rigging | 3 | hatchback, wagon |
| lasVegas | Neon lounge, 118 BPM | Boulevard, glasses, fountain | 3.5 | sedan, coupe |
| tokyo | City pop, 120 BPM | Rain, train, wet tires | 4 | compact, van |

Read density from `traffic.carsPerRoadKm`, four hex colors from `traffic.palette` and vehicle options from `traffic.bodyStyles`. Map overrides inherit Kite Bay’s spawn limits, spacing and speeds.

### Audio briefs

- `city.audio.titleTheme` and `city.audio.music` each supply `{prompt, loop}` for a 64-bar instrumental loop. The shared title runs at 124 BPM.
- Sound descriptors supply `{prompt, seconds, loop}`. Each map has a 20-second `ambience` loop. Shared `drivingSounds.engine` and `drivingSounds.drift` loop for 6 and 3 seconds respectively.
- `stingers` contains one-shots for `pickup` (0.5 s), `delivery` (0.9 s), `tip` (0.3 s) and `timeout` (0.7 s).
- The shared `titleTheme`, `drivingSounds` and `stingers` are also named exports from `src/content/index.js`.

### Rider performance

Each map has 30 riders. Resolve each stop’s passenger locally. Use `direction` for vocal delivery and `wave` for the pickup animation. The tier selects the same archetype across maps.

| Tier | persona | wave |
| --- | --- | --- |
| red | hurried | beckon |
| orange | performer | overhead |
| yellow | observer | small |
| light-green | daredevil | double |
| green | regular | slow |

`voice.pickup` is a short map and tier greeting. Keep `lines.pickup` for the displayed request with `{place}` substituted. `voice.delivery`, `voice.scared` and `voice.thrilled` reuse the rider’s local delivery, collision and stunt lines respectively. `voice.tipThanks` comes from the archetype. All five scripts are ready to read aloud. Keep timeout text in `lines.timeout`.

When editing greetings, keep the order red, orange, yellow, light-green, green. Apply `performance(mapId, tier, lines)` after localizing the rider’s lines so reactions match the selected map.

## Legacy exports

Use native ES modules. From src/main.js the legacy imports work as follows

```js
import {
  maps, city, arrowThemes, grid, pickups, destinations, passengers, traffic, rules, tiers, groups,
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
- Each fare is `{pickupId, stops: [{passengerId, destinationId}], meters, tier, baseCents, seconds}`. Match tier to tiers[].id for CSS color and pickup radius. Require a full stop in the ring. Keep the main clock running through boarding. Once boarding ends, add grant(fare, taken) to the main clock, once per fare (not in fixed sessions), where taken is the number of fares picked up earlier in the shift. Start the customer countdown at fare.seconds and a fresh empty chain. Show goal.name and use city.arrow for guidance. Require a full stop within goal.radius.
- Use dedicated boost and drift/handbrake buttons. Natural steering and brake drift is also fine. Never require flicks, shifting or input sequences. Engine detects events. Call stunt(state, event, aboard = 1) once per award and replace state with the returned {combo, tipsCents}. Boost itself earns nothing.
- Call settle(fare, remainingSeconds, tipsCents = 0, fixed = false) once on final stop or timeout. Add payoutCents to the run total and addSeconds to the main clock. bonusCents is already included. At or below zero customer seconds the rating is Bad and all amounts are zero. Pass true for fixed sessions to suppress extensions. At main zero discard unfinished work and call license(totalCents).
- Group fares add groupName. Use stops.length for size and stops.length minus the current zero-based stop index for aboard. Start all riders together. On each intermediate drop, advance the index and update rider, destination and guidance. Keep the same timer and combo. Beyond the pickup seconds, award no money or seconds until the final stop. Timeout even on the last leg loses the whole fare.
- validateContent(map = city, riders = passengers, cars = traffic) checks authoring constraints. validateFare(fare) checks references against shipped data and recomputes the quote. Both return true or throw. Generation runs both automatically.

## Landmarks and features

`withLandmarks(destinations, grid.width / 2, table)` in src/content/landmarks.js turns destinations into landmarks. A table row is `address: [kind, x, z]`, where x and z (1 or -1) pick the corner of the crossing: 1 is east or south. It adds `landmark`, `corner` and `drop`. Corners outside the last street stand on the shore. Give each a block that no shortcut, feature or other landmark uses. Names are ours: no real venues.

- Las Vegas kinds: needle, parisTower, fountainLake, pyramid, vegasWheel, castle, volcano, welcomeSign, sphereArena, guitarHotel, coasterCasino, gondolaCanal
- Tokyo kinds: redTower, skySpire, scramble, temple, robot, bayWheel, station, castleKeep, fishMarket, animeTower, lanternGate, riverBridge
- Florence kinds: courthouse, waterTower, missionChurch, grainSilo, mineHeadframe, desertWindmill, cactusGate, rodeoArena, railDepot, oldJail, operaHouse, cottonGin
- San Francisco kinds: gateBridge, fineRotunda, crabWharf, prisonRock, switchbackGarden, hoseTower, ferryClock, jadeGate, spirePyramid, turntable, paintedRow, crestLookout
- Kite Bay kinds: lighthouse, pierWheel, marinaCrane, cliffArch, boardwalkArch, aquariumDome, sewingNeedle, boardwalkArcade, surfShacks, tidePools, fogHorn, sailMarina

`landmarkShare` is how often a fare is sent to a landmark when its pickup has one within its class. Of those, it goes to one that the fewest riders of the set are going to.

Every landmark also has a door, a pickup at its own crossing: `doors` in the bundle, ids `door-<address>`. They come on top of `pickups`, are priced the same way, and a `pickupId` may name either. `doorShare` is how many single fares start at one. `reroute(fare, avoid, ends)` gives a waiting single fare another destination exactly as far away, or null; the engine calls it so that nobody asks to go back where the cab has just been.

The forecourt (canopy, queue, flags, valet cars) needs no content. src/engine/plaza.js puts down whatever has room.

`city.features` lists things to jump. Each has `kind`, `name` (the banner), and `block: [column, row]` or `blocks`, counted from the northwest. `dir` (n, s, e, w) is the way it is driven.

| Kind | What it is |
|---|---|
| site | Kicker over a 6 m deep pit with a ramp out |
| rooftops | Three roofs with gaps |
| corkscrew | Up round a parking garage and off the roof |
| flyover | Over the street between two `blocks` along `dir`; `gap: true` leaves the middle out |
| canal | Water through a row of `blocks`, a kicker in each |
| wash | Dry river bed through a row of `blocks`, open at both ends |
| pier | Boardwalk, pier, kicker and barge off the east shore. Maps with a sea only |
| crest | A lip where a steep street meets a level crossing, so the cab takes off. `at: [column, row]` is the crossing (crossings, not blocks), `edge` is the `in` or `out` side of it along `dir`. Needs `grid.hills`. Traffic stays off the stretch where the cab lands |
| lombard | A `block` of brick hairpins between hedges, downhill along `dir`, with a ramp through each hedge |
| bridge | Suspension bridge from the north shore at street `column` to a headland with room to turn. Maps with a sea only |

Three more things a city may have. All are optional, and maps without them are unchanged.

- `grid.hills[row][column]`: the height in metres of every crossing. Crossings are level out to their kerbs and streets run straight between them, so the grade is the height difference over the length of the block between kerbs. 60 m is 36%, the steepest in use. The physics is the same as everywhere: only the ground differs.
- `avenues: [{ name, width, points }]`: streets that ignore the grid, through crossings. Buildings keep clear. Fares are still measured along the grid, so an avenue is time in hand.
- `tracks: [{ name, kind, cars, speed, from, to }]`: cars on rails down the middle of a street, kind `cable` or `tram`. They ring, and they do not give way for long.

## Authoring San Francisco

Select `maps.find(m => m.id === 'sanFrancisco')`. The bundle binds `sanFrancisco`, `sanFranciscoPassengers` and `sanFranciscoGroups` from src/content/sanfrancisco.js. The 9 × 9 grid has 200 m blocks. An address is column then row from the northwest; 40 pickups and 40 destinations alternate and 88 is free. The north row is the waterfront and stays at height 0, or the bridge and the shore do not meet it.

Market Street runs 82 to 28 and the Embarcadero curves 70 to 71. Keep landmarks and features off both, and off the two tracks (the x = 0 street and Market Street). After changing a hill, run tests/sanfrancisco.test.mjs: it checks the grade and drives every crest at three speeds. Names are ours: no real venues.

No driver lives here yet, so the roster still has two for each of the other four maps.

## Authoring Tokyo

Select `maps.find(m => m.id === 'tokyo')`. The bundle binds `tokyo`, `tokyoPassengers` and `tokyoGroups` from src/content/tokyo.js. The 9 × 9 grid has 200 m blocks and four lanes across 32 m. The flat boulevard at x = 0 runs from Akihabara Gate at z = −800 through the arcade and shrine to Ginza Clockhouse at +800. Keep the first five destinations in billboard order. Pickups alternate with them every 200 m.

The 39 destinations, 40 pickups and inward ramps at 00 and 88 occupy separate crossings. Keep all three diagonal shortcuts clear. Pickup names are optional per map. When present, give every pickup a unique nonblank name. Continue to resolve fares by ID. Use fictional venues and shops.

Use `city.visual.fog` for rainy haze and the shared road, sidewalk and sign palettes. Guidance uses `arrowThemes.tokyo` (style `tokyo`). The engine handles rain, lighting and model loading. Voltage Press, Rainbell Double Act and Ginza Relay keep the original rider order and distances of 1000, 600 and 1400 m respectively. Only dialogue, party labels and stop references change for local flavor.

## Authoring Las Vegas

Edit src/content/vegas.js. The hand-authored 9 × 9 grid uses 200 m blocks and four lanes across 36 m. Column 4 at x = 0 is the Strip. Keep the first five destinations in north-to-south order for billboard copy. Four pickups alternate with them along the 1.6 km straight. The grid has 40 pickup sites and 36 destinations. Ramps face inward at 20 and 68. Stage Door and Pit Pass cut diagonally into and out of the boulevard.

Use `maps.find(m => m.id === 'lasVegas')`. The night palette uses the shared visual keys, including `fog` for haze. The guidance preset is `arrowThemes.vegas` (style `neon`). The engine owns lighting and model resolution. Check raw contrast with tests/visuals.test.mjs and verify the lit scene separately.

Flashbulb Press, Trapdoor Double Act and Midnight Relay reuse the Kite Bay parties in source order with local stops. Passenger lines override the shared roster by ID. The same license ranks, paint unlocks and shift grades apply across all maps. Run `validateContent()` to check progression and all bundled routes.

## Authoring Florence

Edit src/content/florence.js. The 10 × 10 grid is a playable adaptation of Taylor’s irregular street network. The conversion is baked into the module. No JSON fetch is needed in play. In assets/pc-import/data/florence_layout.json, map horizontal X and Y to column and row via `4.5 * (1 + coordinate / half)`, with half = 60000. Use 200 m blocks and a shallow rise toward the outskirts.

Snap the eleven destinations.json Florence rows in order, then the layout clocktower, to the nearest unoccupied even crossing by Euclidean distance. Farm and park patches inspire additional stops. Fictional infill keeps all five tiers reachable. Snap the layout spots to the nearest odd crossings and coalesce duplicates for 36 pickups. Keep the source order of the first twelve destinations for the projection test. Civic landmarks retain geographic names and businesses use fictional copy.

Florence reuses the roster with local line overrides. Florence Press, Mission Double Act and Desert Relay follow the corresponding Kite Bay party definitions in source order, preserving rider order and distances. Use the same grid, ramp and shortcut conventions below.

## Authoring Kite Bay

Edit src/content/city.js. city contains name, arrow, optional visual and audio, grid, pickups, destinations, ramps and shortcuts. grid, pickups and destinations are also named exports. Each x/z intersection connects to its immediate neighbors in both directions. Each axis starts at grid.origin and advances by grid.spacing per index. The two height array lengths define the counts (9 by 9). Add columnHeights[c] and rowHeights[r] for y. Interpolate between nodes, keeping stop pads level inside intersections. Streets are grid.width across with grid.lanes total lanes. Leave room beyond the outside centerlines for full stop zones.

Use two-digit column/row addresses from northwest, east +x, south +z, up +y. Add a unique [address, name] destination or a space-separated pickup address. IDs use poi- or stop- plus address. Both records include x,y,z. Destinations add name and radius. Reserve intersections for one use. Keeping pickups on odd c+r and destinations on even c+r preserves the current distance mix. roadDistance(a,b) returns horizontal Manhattan meters, exact for these grid nodes. Replace this helper if streets become disconnected or one-way.

Ramp x,y,z marks the start. Extend along unit (dx,dz) for length, rising by rise above local road level over width. Leave the next block clear for landing. Keep shortcut corridors of the given width open between from and to, interpolating height. These optional diagonals save time without changing quotes.

For traffic, target carsPerRoadKm times active centerline kilometers capped by maxCars. Spawn on lanes between spawnMin and spawnMax meters from the taxi, clear of junction centers by intersectionClearance and other cars by minGap. Recycle beyond despawn. Choose speeds between speedMin and speedMax. Engine owns lane following, avoidance and spawning.

## Visual content

All colors are strings in six-digit `#RRGGBB` format, case insensitive, without alpha. The following objects and each of their keys are optional. Omit unused keys. `validateContent` rejects null, unknown keys, invalid colors and empty or mixed-validity palettes. Renderer fallbacks apply when data reaches the engine without authoring validation.

- `city.visual = { sky, fog, sun, road, sidewalk, accent, buildingPalette, signPalette }`. The first six values are colors. Both palettes are nonempty arrays of colors. `visualOf` uses the corresponding engine VISUAL default for missing or invalid colors. It filters each palette independently and uses its default if no valid entries remain.
- `passenger.look = { coat, skin, hair, hat }`. Append this object after timeout in a passenger row. Each value is a color. `lookOf` fills missing or invalid coat, skin and hair from the rider ID. Without a look the ID also determines hat presence and color. With a look, an absent or invalid hat means bareheaded. Shapes, legs and accessories remain ID-derived.

Keep sign backgrounds dark for white lettering. The first five destination names also supply fictional billboard copy on each map. Use short fictional names with the final word on its own line. The engine supplies generic storefront labels and three slogans. There is no separate sign-name field.

### Guidance

Set `city.arrow` to an entry from `arrowThemes`. Each has a nonblank style string, hex color for guidance and an asset of null for style selection or a nonblank model identifier or URL for an override.

| Preset | Style | Shipped model |
|---|---|---|
| kiteBay | kite | Built-in kite |
| florence | wood | arrow-wood |
| vegas | neon | arrow-neon |
| tokyo | tokyo | arrow-tokyo |

Florence, Kite Bay, Las Vegas and Tokyo are playable. The engine resolves shipped IDs to `assets/models/<id>.glb.b64.txt`. The built-in style or default chevron stays visible while loading or on failure. All maps share the engine-loaded `fare-marker` with a plain geometry fallback. No marker path is needed in content.

## Riders and balance

Append a row in passengers.js with unique name, tier ID and five lines in pickup, stunt, collision, delivery, timeout order. Keep {place} in pickup. The lowercase name becomes the ID. Provide at least as many compatible pickup spots per used tier as total riders so any draw order works.

### Class mix

Each tier's spawnWeight counts lead riders assigned to it in passengers.js. This gives an exact quota per batch. Edit roster assignments to change weights. minMeters and minBaseCents are inclusive, with the next tier's minimum as the exclusive upper bound.

| Tier | Color | Minimum meters | Minimum base | Pickup radius | Weight | Pickup time |
|---|---|---:|---:|---:|---:|---:|
| red | #ff4040 | 0 | $50 | 15 m | 6 | +2 s |
| orange | #ff9226 | 400 | $130 | 13 m | 6 | +2 s |
| yellow | #ffe340 | 800 | $210 | 11 m | 6 | +3 s |
| light-green | #a6ed42 | 1200 | $290 | 9 m | 6 | +3 s |
| green | #19cb68 | 1600 | $370 | 7 m | 6 | +4 s |

### Kite Bay groups

Edit groups in fares.js. Each entry reserves a unique pickup and lead rider. List 2–4 distinct riders and distinct destination addresses in drop order. Keep the first rider's class equal to the full route class. Supporting riders can have any solo class.

| Party | Stops in order | Distance | Base | Shared time |
|---|---|---:|---:|---:|
| Pier Double Act | Mina at Ripple Aquarium → Zane at Switchboard Cinema | 600 m | $170 | 38 s |
| Tin Finch Press | Sol at Tin Finch Station → Dex at Blue Comet Courts → Wren at Highwire Theater | 1000 m | $250 | 59 s |
| Foamcrest Relay | Kit at Foamcrest Wheel → Rio at Sundial Boardwalk → Cruz at Ribbonfish Wharf → Luz at Hullabaloo Light | 1400 m | $330 | 80 s |

### Payout and tips

- Sum roadDistance from pickup through consecutive stops. Call quote(meters) once for {meters, tier, baseCents, seconds}. Base is 5,000 cents plus 20 per meter. Customer budget is 6 seconds plus distance divided by 19 m/s, rounded up. Apply the flag charge and time allowance once per party.
- Award `speed` (25 cents) every continuous rules.speedSeconds (2 s) at or above rules.speedMps (30 m/s). Clear progress below threshold, on impact and when changing fares. Award `near-miss` (25) per clean close pass, `drift` (50) per sustained slide interval and `jump` (100) once on landing after qualifying airtime.
- Multiply each tip by (1 + previous combo × 0.5) and riders still aboard, round to cents, then increment combo. No combo timeout or cap. Send `collision` on impact to reset combo to zero while retaining pending tips.
- Remaining seconds pay 200 cents each, rounded to cents. At least 45% remaining earns Speedy (+5 s), at least 20% Normal (+2 s), otherwise Slow (+0 s) while positive. The seconds are the same on every fare. Why these numbers: docs/CRAZY-TAXI-RESEARCH.md §9 for the thresholds, §10 for the seconds.
- Picking up adds the time the trip needs, when boarding ends: `grant({ meters }, taken)` is (1 s + meters / 34 m/s) × max(0.5, 1 − 0.04 × taken), rounded, at least 1. The numbers are `rules.travel`: `allowance`, `metersPerSecond`, `tighten`, `least`. `validateContent` checks that the pace is faster than the riders' own. Groups get their whole route at once. The customer budget and all money are unaffected.
- rules.licenses lists inclusive minimum cents and labels in ascending order. Zero earns No License. E starts at one cent and Crazy at $20,000.

Run `node --test tests/*.test.mjs` from the repository root using Node 24. Update boundary expectations alongside intentional tuning changes.
