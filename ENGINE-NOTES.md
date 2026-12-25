# Fare Frenzy engine notes

Covers `index.html`, `src/main.js` and `src/engine/`. No build step. Current version: 0.1.0 (`src/engine/version.js`, shown on the title, pause and results screens; bump it on every build).

    python3 -m http.server 8000     # from the repo root, then open http://localhost:8000

Needs WebGL2. Three.js 0.170, BufferGeometryUtils and GLTFLoader are in `vendor/`. The only outside request is the Barlow Condensed font, which is optional.

## Rule: no gear flicks

Taylor, Dec 24 2026: no Drive/Reverse flicks or button sequences for anything. Items 9 of the research build order and the dash state machine in the physics addendum are deliberately not built. Boost, drift and hop are one button each, and braking while steering at speed also drifts.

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
| `cityView.js`, `actors.js`, `cabs.js`, `arrow.js`, `fx.js`, `camera.js`, `geo.js` | Drawing |
| `input.js`, `hud.js`, `audio.js`, `style.css` | Controls, overlay, synthesised sound |

The simulation files (first five rows) never import Three.js, so they run in Node.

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

Measured on flat ground: 0 to 100 km/h in 1.2 s, top 42 m/s (94 mph), 58 m/s (130 mph) boosting, 40 m/s to a stop in 19 m.

| 90 degree turn, gas held | Entry 20 m/s | Entry 30 m/s | Entry 40 m/s |
|---|---|---|---|
| Steering only, road used | 61 m | 71 m | 75 m |
| Brake + steer | 23 m | 36 m | 45 m |
| Drift button | 23 m | 36 m | 45 m |

- Braking while drifting with the gas on feeds the slide. Off the gas it becomes a real stop after about half a second.
- Walls push out, keep the sideways speed and swing the nose along the wall. R puts the cab back on the road.
- The cab climbs anything under 0.9 m (`STEP_UP`), and can land on and drive over roofs.
- Hitting traffic costs some speed and the combo; the other car always gives way.

## Content

The interface is `src/content/index.js`, described in `docs/CONTENT.md`. `content.js` checks for `city destinations pickups passengers traffic rules tiers`, `stunt settle license generateFares`, and runs `validateContent`. Anything missing or invalid switches to `defaults.js` as a whole, with a console warning, because fare maths and data belong together. The title screen then says "(built-in map)".

Optional fields the engine also reads from `city`:

- `blocks[row][column]`: `tower mid low park plaza deck passage lot`. Otherwise picked from slope and distance to downtown.
- `spawn: { x, z, heading }`: heading 0 faces +z. Otherwise a gentle street leading to a short fare.
- `seed`: changes the filler buildings.

Engine choices the content doesn't cover: a drift pays every 0.8 s of slide, a jump pays from 0.6 s of air (1.05 s for a hop), stunts with no passenger only refill boost, and the roster is redrawn if all 15 fares are used.

## Swapping models

- **Cabs:** add a row to `CABS` in `cabs.js` with `url`, `front` (model axis the bonnet points along) and `length`. The model is turned, scaled and stood on wheels. Set `wheels: false` if it has its own. The title screen's CAB entry cycles them. A failed load falls back to the greybox cab.
- **Quick try:** drop a `.glb` on the game window (add `?cabFront=z` or `?cabWheels=0` if needed).
- **Arrows, per map:** content `city.arrow = { style, color, asset }`. `style` is a key of `STYLES` in `arrow.js` (`kite`, `chevron`). `asset` is a GLB path and wins over `style`; `front` defaults to `x`, which is right for the three arrows in `assets/pc-import/arrows/`.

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

- Shifts are short. The bot made 1 to 3 deliveries and $115 to $527 in 62 to 72 s over 8 seeds, always licence E. A person should beat it, but D needs $1,000. The clock, prices and thresholds are content (`fares.js`).
- Tips are cents ($0.25 to $1 before combos) beside $90+ fares, so stunts matter for boost more than money.
- Traffic obeys lights but not turning priority, so cars sometimes pass through each other at crossings.
- No music, voices, group fares, minigames or saved scores. No service worker yet.
