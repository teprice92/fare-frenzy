# Fare Frenzy engine notes

Covers `index.html`, `src/main.js` and `src/engine/`. No build step. Current version: 0.2.0 (`src/engine/version.js`, shown on the title, pause and results screens; bump it on every build).

    python3 -m http.server 8000     # from the repo root, then open http://localhost:8000

Needs WebGL2. Three.js 0.170, BufferGeometryUtils and GLTFLoader are in `vendor/`. The only outside request is the Barlow Condensed font, which is optional.

## Rule: no gear flicks

Taylor, Dec 24 2026: no Drive/Reverse flicks or button sequences for anything. Items 9 of the research build order and the dash state machine in the physics addendum are deliberately not built. Boost, drift and hop are one button each, and braking while steering at speed also drifts.

## v0.2.0 fare classes and groups

The rules, prices and parties are content (`docs/CONTENT.md`). This is what the engine does with them. `car.js`, `lean.js` and `input.js` did not change, and the drift test is still pinned to v0.1.0.

**Fare classes.** Ring, beam, gem, riders and price plate take the tier colour. The plate shows the base fare and grows with distance, so it reads from the next crossing and doesn't rely on telling two greens apart. Plates hide past 420 m (`PLATE_REACH` in `actors.js`). The title screen lists the lowest fare per colour, worked out from `tiers` and `quote`.

**Groups.** A waiting fare is a `Fare` in `shift.js`: `stops` in order, and `leg`, the stop being driven to. `rider` and `goal` follow `leg`; `aboard` is who is left.

- They board together: outer ring, heads on the plate, everyone waiting at the corner.
- Each stop needs a full stop in its zone. All but the last send `dropoff`: same timer, meter and combo, no money, and 12% boost.
- The last stop settles and banks the lot. If the timer runs out, even on the last leg, the whole fare is lost.
- Tips are multiplied by riders still aboard.

**Tips.** `speed` is new: every `rules.speedSeconds` at `rules.speedMps` or more with someone aboard. Easing off, a crash or a new fare restarts the count. It gives no boost, or boosting would feed itself.

**Combo.** Only a hard collision takes it. Tips already on the meter stay. `HARD` in `shift.js` sets the closing speeds: 4 m/s for traffic (was 2.5) and 8 m/s for walls (walls never counted before). The content guide says to send `collision` on impact; the engine sends it only for these hard ones. A crash counts once per 0.6 s.

**Guidance.** Arrow, card edge, drop-off zone and its beam all use `city.arrow.color`, so one colour means "go here". The arrow draws on top of everything, and the built-in styles have a dark edge; GLB arrows keep their own look. Distance sits above the arrow (not on touch screens, where the card has it). Inside the zone the arrow gives way to STOP HERE. The card shows the fare in its class colour, a dot per stop, and the next stop.

## v0.1.2 body roll

Looks only: `lean.js` changed, `car.js` and `input.js` did not. The drift test is still pinned to the v0.1.0 result.

- The body leans out of the turn, like a real car on its springs. In v0.1.1 it leaned in.
- Roll follows cornering load (`cornerLoad`): turn rate times forward speed. In a drift the sideways slip counts too, so the body stays leaned while countersteering.
- `tanh` eases roll towards `LEAN.max` (0.1 rad, 5.7 degrees), so there is no hard stop. In the air the load is zero and the body levels out.
- Roll and side slope use critically damped springs: a gentle start, no overshoot, and the same motion at any frame rate.

| Full steering on the flat, gas held | Roll |
|---|---|
| 5 m/s | 1.1 degrees |
| 10 m/s | 2.7 degrees |
| 20 to 42 m/s | 3.0 degrees (the tyres limit cornering at 24 m/s2) |
| Drift, 20 to 42 m/s | 4.2 to 4.4 degrees at most |

At 20 m/s and up, 30% steering gives 1.0 degree and 60% gives 1.9. Roll reaches 90% of its peak in about 0.3 s. To tune: `LEAN.perAccel` for the amount (positive leans in), `LEAN.rate` for how fast it follows, `LEAN.slideGrip` for drifts.

## v0.1.1 tuning (Taylor's first playtest, Dec 24 2026)

He asked for three fixes, and for the drift feel to stay as it is. Nothing in the drift or grip numbers changed, and a flat-ground drift test is pinned to the v0.1.0 result. On hills a drift is no longer cut short by the cab hopping.

| Problem | Cause | Change |
|---|---|---|
| Bounce at speed | `settle()` in `car.js` released the cab whenever the road fell faster than one step of gravity, so every crest and downhill launched it. Each landing zeroed the vertical speed, which launched it again, with a body squash each time. Flat out it took off about 48 times per street and spent 39% of the time in the air | The cab holds the road unless the ground drops, in one step, by more than `speed * dt * stickSlope + stickGap`. New `TUNING.stickSlope` 0.6 and `stickGap` 0.02 m |
| Odd tilt in turns | The side-slope angle had the wrong sign, so on a hill the cab tilted against the road as it turned across it. Roll also reached 0.20 rad, and jumped with every small hop | Sign fixed. Lean moved from `game.js` to `lean.js`, with its numbers in `LEAN` |
| Too few fares | 15 fares on 27 of 81 crossings, never restocked until all were gone | 30 riders and 39 pickup crossings (content), restocked when under 80% are left (`RESTOCK` in `shift.js`) |

The v0.1.1 roll numbers were replaced in v0.1.2, above.

| Measured | v0.1.0 | v0.1.1 |
|---|---|---|
| Takeoffs, all 36 street runs, gas / boost | 1741 / 936 | 0 / 0 |
| Air off the two road ramps, gas | 1.48 s, 1.28 s | 1.52 s, 1.32 s |
| Hop air, standing | 0.73 s | 0.73 s |
| Fares waiting | 15 | 30 |
| Road from a drop-off to the nearest fare, mean / 90th percentile / worst | 275 / 600 / 1000 m | 204 / 200 / 600 m |

Side effect: hill crests no longer give air at any speed, so BIG AIR and its boost refill now come only from ramps, roofs and hops. To let steep crests launch the cab again, lower `stickSlope`: at 0.15 only hills steeper than about 15% would.

## URL options

`?mode=shift|free` skips the title. Also `seed=7`, `clock=120` (longer shift for testing), `cab=yellow`, `arrow=path.glb&arrowFront=x`, `content=builtin`, `bot` (it drives), `touch` (show touch controls), `shadows=0`, `quality=fixed` (no automatic resolution drop).

`window.FARE` is the live `Game`.

## Layout

| Files | Job |
|---|---|
| `sim.js` | One fixed 1/60 s step of everything. Returns events |
| `car.js` | The handling. All numbers are in `TUNING` at the top |
| `city.js` | Ground height, solids, ramps, road graph, block filling |
| `traffic.js`, `peds.js`, `shift.js` | Traffic and near misses, pedestrians, clocks and fares |
| `bot.js` | Plays with the same inputs as a person. Title screen and headless checks |
| `content.js`, `defaults.js` | Content gateway and the built-in fallback |
| `game.js` | Screens, frame loop, events to pictures and sound |
| `lean.js` | How the body sits: hill angle, roll, nose dip, squash. No Three.js |
| `cityView.js`, `actors.js`, `cabs.js`, `arrow.js`, `fx.js`, `camera.js`, `geo.js` | Drawing |
| `input.js`, `hud.js`, `audio.js`, `style.css`, `money.js` | Controls, overlay, synthesised sound, dollar text |

The simulation files (first five rows) and `lean.js` never import Three.js, so they run in Node.

## Handling

Velocity is separate from heading. Each step the sideways part decays by a grip rate and the speed it held is handed back along the nose, so slides keep pace. Drift lowers grip and raises turn-in; the balance of the two sets the slide angle, about 35 to 50 degrees, with no spin.

To tune live, use FREE DRIVE and the console, for example `FARE.sim.car.T.driftGrip = 1.1`. Changes last until reload; copy keepers into `TUNING`.

| To change | Edit |
|---|---|
| How wide a drift runs | `driftGrip` (lower is wider), `driftTurn`, `handbrakeTurn` |
| How fast it straightens after letting go | `driftRelease` |
| Cornering without drifting | `latAccel`, `turnRate` |
| Boost strength, length, refill | `boostAccel`, `boostTop`, `boostDrain`, `boostRegen`. Stunt refills are `REFILL` in `shift.js` |
| Air time | `gravity`, `hop` |
| How firmly it holds crests and downhills | `stickSlope`, `stickGap` |
| Body lean (looks only) | `LEAN` in `lean.js` |

Measured on flat ground: 0 to 100 km/h in 1.2 s, top 42 m/s (94 mph), 58 m/s (130 mph) boosting, 40 m/s to a stop in 19 m.

| 90 degree turn, gas held | Entry 20 m/s | Entry 30 m/s | Entry 40 m/s |
|---|---|---|---|
| Steering only, road used | 61 m | 71 m | 75 m |
| Brake + steer | 23 m | 36 m | 45 m |
| Drift button | 23 m | 36 m | 45 m |

- Braking while drifting with the gas on feeds the slide. Off the gas it becomes a real stop after about half a second.
- Walls push out, keep the sideways speed and swing the nose along the wall. R puts the cab back on the road.
- The cab climbs anything under 0.9 m (`STEP_UP`), and can land on and drive over roofs.
- Hitting traffic costs some speed, and the combo if it is hard; the other car always gives way.

## Content

The interface is `src/content/index.js`, described in `docs/CONTENT.md`. `content.js` checks for `city destinations pickups passengers traffic rules tiers`, `stunt settle license quote generateFares`, and runs `validateContent`. Anything missing or invalid switches to `defaults.js` as a whole, with a console warning, because fare maths and data belong together. The title screen then says "(built-in map)".

Optional fields the engine also reads from `city`:

- `blocks[row][column]`: `tower mid low park plaza deck passage lot`. Otherwise picked from slope and distance to downtown.
- `spawn: { x, z, heading }`: heading 0 faces +z. Otherwise a gentle street leading to a short fare.
- `seed`: changes the filler buildings.

Engine choices the content doesn't cover: a drift pays every 0.8 s of slide, a jump pays from 0.6 s of air (1.05 s for a hop), stunts with no passenger only refill boost, and the fares are redrawn after a ride once under 80% are left (rings are hidden during a ride, so nothing visibly jumps).

## Swapping models

- **Cabs:** add a row to `CABS` in `cabs.js` with `url`, `front` (model axis the bonnet points along) and `length`. The model is turned, scaled and stood on wheels. Set `wheels: false` if it has its own. The title screen's CAB entry cycles them. A failed load falls back to the greybox cab.
- **Quick try:** drop a `.glb` on the game window (add `?cabFront=z` or `?cabWheels=0` if needed).
- **Arrows, per map:** content `city.arrow = { style, color, asset }`. `style` is a key of `STYLES` in `arrow.js` (`kite`, `chevron`). `asset` is a GLB path and wins over `style`; `front` defaults to `x`, which is right for the three arrows in `assets/pc-import/arrows/`.

## Checked for v0.2.0

Node and headless Chromium with software GL, 2026-12-25.

- `node --test tests/*.test.mjs`: 33 of 33. New in `tests/rides.test.mjs`, against both the real and built-in content: groups in order, paid once; a timeout loses everything; tips by headcount; the speed tip; hard hits against scrapes; the bot carrying each party through every stop. The restocking test now drives groups to their last stop.
- A whole bot shift through the browser's frame code, 67 s: two deliveries including a three-stop group, results, restart. The same with `content=builtin`: three deliveries. No page errors apart from the blocked web font.
- 8 bot shifts in Node all ran to the end: $119 to $611, 1 to 3 deliveries, licence E.
- Phone (844 x 390) and tablet (1024 x 768) layouts: nothing overlaps while carrying a group.
- Pictures: `docs/fare-frenzy-v02-*.png`. They use the fallback font. Scenes are staged by placing the cab; `combo-lost` uses an injected wall hit.

Not checked: a person driving it, or the frame rate on a real GPU.

## Checked for v0.1.2

Node and headless Chromium with software GL, 2026-12-25.

- `node --test tests/*.test.mjs`: 20 of 20. New or rewritten roll tests: direction, proportion and mirroring; no jumps or rocking; countersteered drift; 60 against 30 frames a second.
- A whole bot shift through the browser's frame code, stepped at 60 frames a second: 67 s, two deliveries, six drifts, results screen, restart. Roll peaked at 3.9 degrees and never moved more than 0.33 degrees in a frame. No page errors apart from the blocked web font.
- Pictures: `docs/fare-frenzy-v012-*.png` (title, straight, turn-left, turn-right, drift). The two `closeup` ones use a low test camera, not the game's.

Not checked: a person driving it.

## Checked for v0.1.1

Node and headless Chromium with software GL, 2026-12-24.

- `node --test`: 17 of 17. The 9 new ones are in `tests/engine.test.mjs`: planted on every street, ramp and hop air, drift unchanged, side-slope and roll, fare spacing and restocking, a whole shift.
- A whole shift through the browser's frame loop: two deliveries, results screen, restart. No page errors apart from the blocked web font.
- 12 bot shifts in Node all ran to the end.
- Pictures: `docs/fare-frenzy-v011-*.png` (title badge, speed, turn, drift).

Not checked: a person driving it, or the frame rate on a real GPU with 30 fare markers instead of 15.

## Checked for v0.1.0

Node and headless Chromium with software GL, 2026-12-24. No page errors apart from the blocked web font.

- A whole shift through the frame loop: three deliveries, clock extensions, results, restart.
- Real key events, a simulated gamepad and simulated touch: gas, boost, both drifts, hop, pause; reverse and reset by keyboard.
- 16 simulated minutes of random inputs: never inside a building, off the map or touching a pedestrian. The longest standstill was 74 steps, ended by reversing.
- Both content ramps, the parking deck ramp and both shortcuts driven through. Boosting off a content ramp gives up to 2 s of air.
- Built-in fallback content, the PC cab, and all three PC arrows pointing the right way.
- `node --test`: 8 of 8 (the content half's tests).

Not checked: a person driving it, frame rate on a real GPU, a real gamepad or phone, how the audio sounds. The drop-a-GLB shortcut is untested.

## Known limits

- Shifts are short. The bot made 1 to 3 deliveries and $119 to $611 in 65 to 72 s over 8 seeds, always licence E. A person should beat it, but D needs $1,000. The clock, prices and thresholds are content (`fares.js`).
- Speed tips drive the combo: 11 to 22 of them per bot shift against 1 or 2 drifts, with combos up to ×18 mostly from holding the gas. Raise `rules.speedMps` or `speedSeconds` in content if that feels too easy.
- The three parties always wait at the same crossings, and a party's other members can also be waiting elsewhere as single fares.
- Tips are cents ($0.25 to $1 before combos) beside $90+ fares, so stunts matter for boost more than money.
- Traffic obeys lights but not turning priority, so cars sometimes pass through each other at crossings.
- No music, voices, minigames or saved scores. No service worker yet.
