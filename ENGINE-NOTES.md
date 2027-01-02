# Fare Frenzy engine notes

Covers `index.html`, `src/main.js` and `src/engine/`. No build step. Current version: 0.15.0 (`src/engine/version.js`, shown on the title, pause and results screens; bump it on every build).

    python3 -m http.server 8000     # from the repo root, then open http://localhost:8000

Needs WebGL2. Three.js 0.170, BufferGeometryUtils and GLTFLoader are in `vendor/`. The only outside request is the Barlow Condensed font, which is optional.

## Rule: no gear flicks

Taylor, Dec 24 2026: no Drive/Reverse flicks or button sequences for anything. Items 9 of the research build order and the dash state machine in the physics addendum are deliberately not built. Boost, drift and hop are one button each, and braking while steering at speed also drifts.

## v0.15.0 San Francisco

A fifth map, id `sanFrancisco`, theme `bay`. Handling, prices and clocks are untouched.

**Hills.** `grid.hills` in content gives each crossing a height; `City.height` keeps crossings level and runs streets straight between them, so the car needs no new code. The steepest street is 36%. A level crossing at the top of one throws the cab by itself a little; seven of them (`crest` features) have a lip as well and a banner. At 20 m/s a crest is a hop of under a second, at 42 about 1 to 1.5 s, on boost up to about 2 s, and the cab comes down on the same street. Traffic is kept off the stretch where it lands (`edge.shut`).

**Crooked Drop.** A block of hairpins between hedges. Every bend can be driven; a ramp in the middle of each hedge makes the straight line at least four times as quick.

**Bridge.** From the waterfront to a headland where you turn round. The rails hold at 30 m/s and half a radian. There are no fares on the headland.

**Avenues.** Market Street and the Embarcadero are `cuts`, the same corridors as shortcuts. This turned up a fault: setback towers were built without asking whether a corridor ran through the lot, and six stood in Market Street. Fixed in `city.js`; the other four maps had none.

**Cable cars.** `cablecars.js` (no Three.js) and `cableView.js`. Six cars on two lines. They ring, slow for a cab in the way, then push.

**Look.** `bayView.js` has house fronts, bridge, hedges, rails, the island, sails, fog and gulls; `landmarkBay.js` the twelve landmarks. Fog is 20 instanced cards in one draw call, gulls are one too. A theme's `glow` sets where the sun stands; maps without it keep the old light.

**Sound.** No clips were made. Music and ambience are Kite Bay's (`BORROWED` in `audioBank.js`) until `music-sanfrancisco` and `ambience-sanfrancisco` exist; pickup lines there are captions only; the bell is synthesised. Prompts are in docs/AUDIO-ASSETS.md.

**Economy.** `tools/sim-economy.mjs --seeds 6 --map …`, 24 shifts a map, median length. The tool used to know four maps only.

| Driver | San Francisco | Tokyo |
|---|---|---|
| expert | 362 s | 377 s |
| good | 245 s | 240 s |
| average | 156 s | 161 s |
| beginner | 117 s | 109 s |

The plain bot over 12 seeds: 10.9 deliveries and $3,365 a shift here, 10.6 to 11.2 and $3,121 to $3,348 on the other four. It never stood still for more than half a second.

**Same place twice running.** The test now takes 100 seeds instead of 25. On 25 this map gave 7.6% by chance; on the next 100 it was 4.7%, with Florence at 5.3%. The 6% limit is the same.

**Cost.** Whole frame with shadows, standing at each landmark's drop-off: 175 draw calls and 734,000 triangles on average, against 231 and 689,000 in Tokyo. The worst is Swanfeather Rotunda, which looks back over the whole city: 434 and 1.38 million, more than anywhere else in the game.

**Checked.** `node --test tests/*.test.mjs`: 201 of 201. In headless Chromium with software rendering: all twelve landmarks, hills, bridge, Crooked Drop, cable cars, a drop-off, the title screen at two sizes, and Kite Bay and Las Vegas for changes, with no page errors.

Not checked: how the hills feel to a person, a real GPU or its frame rate, a phone or gamepad.
## Unreleased: Taylor, Marshall, the Pride Ride and the Tactical Taxi

Two more cabbies, ten in all, with generated models fitted to Pippa's skeleton. Taylor's cab carries `stripes` (docs/CONTENT.md), drawn by `pride.js`:

- On a model, `sprayable` in `cabs.js` swaps the single spray colour for one chosen per pixel: by height on the sides, by distance across everywhere else (bonnet, boot and tail). Six wide hard-edged bands, so they read from the chase camera. The plain paint beside them has confetti.
- On a body made in code, `sideArt` paints the flanks and `runner` in `bodies.js` lays the flag over bonnet and boot.
- The roof sign is the flag with the word in white on ink. `mirrorBall` stands on it and turns; it holds still with reduced motion.
- Nothing here touches handling or pay. A licence paint changes only the paint around the flag.

Marshall's cab carries `camo` and `tagline`, drawn by `stealth.js`:

- On a model, `camoPaint` goes through the same hook in `sprayable` as the flag, but brings its own `lay`: it replaces the paint instead of shifting it, and takes in neighbouring hues, or the 4x4's orange shows through the black as maroon. Patches are 3D noise in cab space with hard edges. The paint is matte.
- On a body made in code, `camoCoat` does the same to the plain coat.
- `lookout` stands in for `roofSign`: rack, cardboard box with the tagline, and a "!" that hops every three seconds, or stays still with reduced motion. `readout` is the green plate between the tail lamps.

Their twelve lines are captions only: no voices have been generated.

## v0.14.0 more landmarks, forecourts, eight cabbies

**Landmarks.** Twelve on every map: 19 new kinds, 48 in all. The new builders are in `landmarkMore.js`; the rules are those of `landmarkView.js`, which spreads them into its own table. Every quarter of every map has at least two.

| Map | New |
|---|---|
| Las Vegas | Rocket Boot Arena (ball of light), Tin Horn Guitar Hotel, Starfall Coaster Casino, Moonwater Canals |
| Tokyo | Pearl Drop Castle, Silver Fin Market, Star Cat Tower, Great Lantern Gate, Ruby Ribbon Bridge |
| Florence | Sundown Rodeo, Dry Creek Depot, Old Territorial Jail, Quail Opera House, Jackrabbit Cotton Gin |
| Kite Bay | Clatterbox Arcade, Ribbonfish Wharf (surf shacks), Barnacle Tide Pools, Foghorn Foundry, Kitewright Sailing Club |

The canals at Moonwater and Ruby Ribbon are real holes (`pools`). Tokyo's `seed` is now 2036: the new landmarks took blocks that had lantern alleys, and this layout has plenty.

**Forecourts.** `plaza.js` (no Three.js) plans a slip loop round the drop-off, a canopy, a roped queue, flags, valet cars and a stand, and leaves out what has no room. `plazaView.js` draws each thing as one instanced mesh for the whole map. `PlazaCrowd` is one more, 44 people lent to the nearest plazas. They skip aside for a cab, wave one in that is about to deliver, and cheer under confetti when it does (`Game.welcome`). Valet cars are ordinary parked cars, so they can be hit.

**Finding it.** At a landmark the drop-off beam also has hoops climbing it and an arrow above it, in the landmark's colour. The arrow grows with distance.

**Fares.** Landmarks have doors: `door-<address>` pickups at their crossings, on top of the map's own, with 12% of single fares as the target. Of the landmarks a fare could go to, it takes one that the fewest riders of the board are going to. `Shift.freshen` runs at each drop-off and re-aims waiting fares that would go back to one of the last three stops, to a place exactly as far away, for the same money and time. It also takes away anyone waiting at the very door the cab has just reached. A cabbie who takes one of the three nearest fares, 720 rides a map:

| Same place twice running | v0.13.0 | v0.14.0 |
|---|---|---|
| Florence | 9.9% | 3.2% |
| Kite Bay | 11.1% | 3.1% |
| Las Vegas | 10.0% | 2.5% |
| Tokyo | 8.9% | 1.6% |

Group fares are not re-aimed. Rides that start at a door come to 4 to 7%.

**Economy.** Prices, clocks and grants are untouched. `tools/sim-economy.mjs --seeds 10`, 40 shifts a row, median length:

| Driver | v0.13.0 | v0.14.0 |
|---|---|---|
| expert | 362 s | 381 s |
| good | 248 s | 258 s |
| average | 155 s | 157 s |
| beginner | 115 s | 115 s |

**Cost.** Whole frame, all passes, beside the same eight landmarks in both versions: 1 to 26 more draw calls (at most 326) and 23,000 to 214,000 more triangles (at most 1.28 million).

**Cabbies.** All eight have a generated model (docs/MODEL-ASSETS.md). The coded shapes remain as the fallback.

**Checked.** `node --test tests/*.test.mjs`: 182 of 182. In headless Chromium with software rendering: the 19 new landmarks, arriving and delivering by day and by night, and all eight cabbies on the driver screen, with no console errors. The "planted on every street" test now stops once the cab is a street's width off its line: at full boost on Florence's x=300 it clips a road ramp's side, in v0.13.0 too, and what it met far off in the blocks had changed. Pictures are `docs/fare-frenzy-v014-*.png`, not in git, like the earlier ones.

Not checked: a real GPU or its frame rate, a phone or gamepad, and a person's feel for it. The potted trees glow rather brightly at night.

## v0.13.0 landmarks, ramps, pits

**What there was before.** Florence, Las Vegas and Tokyo had small props picked by name (`landmarkOf` in `look.js`): courthouse, water tower, missions, windmill and diners; wheel, chapel, fountain, diner; shrine, masts, arcades. Kite Bay had none. No fare preferred them. Those that did not become landmarks are still there.

**Landmarks.** A destination with `landmark: '<kind>'` gets one. `landmarkKinds.js` (no Three.js) has the footprint, solids, pools, icon and colour of 29 kinds; `landmarkView.js` has a builder of the same name for each. `City.placeHeroes` gives it a block, or the shore outside the last street, turns it to face the crossing and fills the rest of the block round it (`city.heroes`). A new map needs only content; a new kind needs one row and one builder.

| Map | Landmarks |
|---|---|
| Las Vegas | Skyjack Needle, Ooh-La-La Tower, Bella Laguna, Moonbeam Pyramid, Howdy Sign, Jousting Jack Castle, Starlace Wheel, Mount Kaboom |
| Tokyo | Rainbell Temple, Opal Scramble, Ginza Clockhouse, Tuner Tower, Cloudpin Spire, Mecha Colossus, Starpin Wheel |
| Florence | Pinal County Courthouse, Water Tower, Mission Church, Cotton Row Silos, Copper Spur Mine, Sunwheel Windmill, Ocotillo Garden |
| Kite Bay | Hullabaloo Light, Foamcrest Wheel, Sundial Boardwalk, Sandglass Marina, Windward Arch, Ripple Aquarium, Needlepoint Tower |

**Fares.** `pickFare` (`src/content/landmarks.js`) draws the pickup as before, then sends the fare to a landmark 85% of the time if that pickup has one within its class. Measured over 40 boards a map, 61 to 70% of fares end at one: 35 to 49% of 200 m hops, 64 to 91% of the two longest classes. Prices and seconds are untouched, and still measured to the crossing; `Shift` moves the goal to `drop`. The first try chose landmark pairs directly, which pulled the pickups in around them and cut an expert's shift from 377 to 286 s.

**Ramps and pits.** `features.js` turns `city.features` into slopes, slabs, spans, posts and pits; `featureView.js` draws them. Kinds: `site`, `rooftops`, `corkscrew`, `flyover`, `canal`, `wash`, `pier` (docs/CONTENT.md). `Sim.pits` handles falling in: water puts the cab back on the road after 1.2 s, a dry pit has a ramp out and lifts the cab out after 9 s. Landing in a hole is no stunt, and falling in ends the combo. The streets are still a grid; what varies it is open blocks, diagonal runs over them, uneven frontage round landmarks, and a pier outside it.

**Economy.** `tools/sim-economy.mjs --seeds 6`, 24 shifts a row, median length:

| Driver | v0.12.0 | v0.13.0 |
|---|---|---|
| expert | 377 s | 364 s |
| good | 275 s | 248 s |
| average | 153 s | 154 s |
| beginner | 116 s | 121 s |

The standard deviation is 13 to 47 s. "Good" is the one to watch.

**Cost.** Landmarks add 20 to 30 meshes and 25,000 to 28,000 triangles a map, features 6 or 7 meshes and 12,000 to 16,000, before the shadow pass. Moving parts reuse their matrices; nothing is allocated per frame.

`car.js`, `lean.js` and `traffic.js` are identical to v0.12.0. `bot.js` knows about off-crossing goals, and `camera.js` follows the cab into a pit.

**Checked.** All tests, `tests/landmarks.test.mjs` new: every ramp pays at full gas, every garage can be driven to its roof and jumped off, every hole lets go. Content without landmarks and features still gives the old layouts to the byte. In headless Chromium with software rendering: all 29 landmarks and most of the jumps, the card, a jump, a pit and a splash. Pictures are `docs/fare-frenzy-v013-*.png`, not in git, like the earlier ones.

Not checked: a real GPU or its frame rate, a phone or gamepad, and a person's feel for the ramps.
## Pippa's own model (unreleased, no version bump)

`driver.model` in the content names a body for a cabbie, as `cab.model` does for a cab. Only Pippa has one. `driverPerson` in `people.js` makes a cabbie and is used by the cab, the driver screen and the portraits. All start in the coded shape and change when `driver-pippa` arrives; if it is missing or broken they stay in it. Portraits are taken again when a model comes in (`onPortrait`). A driver's seat height follows the model, and their legs are stretched out like those of riders in models. Poses are untouched: orientation, scale, seat, teeth and shoulder weights are all put right in `tools/import-models.py`, with her numbers in `tools/models.json` (docs/MODEL-ASSETS.md).

## v0.12.0 distance time, people with bodies

**Time.** A pickup puts the time its trip needs on the shift clock: `grant(quote, taken)` in the content, numbers in `rules.travel`. `Shift.taken` counts fares picked up, and each one makes the next grant 4% tighter, down to half, so every shift ends. The drop-off is a flat +5 / +2 / 0 again; `tiers[].pickupSeconds` and `clockScale` are gone. Content must now supply `grant` (`CALLS` in `content.js`). Reasoning and tables: docs/CRAZY-TAXI-RESEARCH.md §10. Riders' timer, rating thresholds and money are unchanged, but longer shifts earn more, so licences come sooner.

**HUD.** Pickup shows `+19s`, "time to make it" under the arrow, and the seconds beside the clock. The drop-off banner carries its seconds (`SPEEDY +5s`). On the fare card the distance now shares a line with the label, so a long name can't run into it.

**People.** `people.js` builds bodies with `loft()`: rings stacked into one smooth skin, with `patch()` for things that lie on it (shirt, lapels, mouth). Arms and legs are one piece that bends at elbow and knee, shared between two bones (`bend` in `rigged`). Heads are 1.2 times life size (`BIG`), props included. Bone names, poses and `look` fields are as before; shoulders are a little wider and hips a little lower. Someone without a hat stands about 1.95 m, close to the 1.81 to 2.10 m of the PC models, so nobody changes size when a model arrives. It was 1.83.

**Crowd.** The same ring tables with fewer corners, still one instanced draw call. `aKind` per person picks a cap or long hair, sleeve length and a skirt; what isn't worn is folded away inside the body. Height and build vary in `actors.js`.

Cost, in triangles and including the shadow pass: a driver about 7,700 (was 6,500), a pedestrian about 1,040 (was 840). Draw calls are the same.

`car.js`, `lean.js`, `sim.js`, `camera.js`, `traffic.js`, `peds.js`, `poses.js`, `bot.js` and `input.js` are identical to v0.11.0.

**Checked.** `node --test tests/*.test.mjs`: 162 of 162. New: grants by distance, tightening and its floor, and a shift of five fares in both content sets. In headless Chromium with software rendering: all eight drivers, the poses from front and back, built-in riders beside their PC models, riders seated in two cabs, pedestrians on three maps, a pickup, a drop-off, and the HUD at 1280x720, 844x390 and 390x844. Pictures are `docs/fare-frenzy-v012-*.png`, not in git, like the earlier ones.

Not checked: a real GPU or its frame rate, a phone or gamepad, and a person's feel for the clock. The web font could not load in the test browser.

## v0.11.0 menus, arrow, time

**Menus.** `menuView.js` draws every button. `Game.items()` rows are now `[label, on OK, on left and right, options]`, and the options say what the row is: `kind: 'primary'` (one per screen, solid yellow whether or not it is selected), `kind: 'leave'`, `icon`, `sub`, `value`, `half` (two on a line), `group` (starts a block under that heading) and `html` for rows that are not buttons (maps, portraits). Selected is a white frame with a pointer, so it never looks like the main action. Up and down go through every row in order. Left and right do what the row does, or else step to the button beside it. Buttons are at least 44 px high on every screen size. On long screens BACK (garage) and the results buttons stay in view while the rest scrolls.

**Arrow.** It used to lean 69 degrees back from the lens high in the sky, so straight ahead was drawn as straight up. `HEIGHT`, `LEAN` and `AWAY` in `arrow.js` now place it just over the horizon, above the cab, turned 25 degrees up from the line of sight whatever the lens does. On an upright phone it sits lower (`HEIGHT_TALL`), under the HUD. Ahead is drawn short and with perspective, left and right long and level. One rule serves all five styles, because the models are laid flat with the tip along +z when they load. The kite is 0.8 of its old size to make room for its tail.

**Time.** docs/CRAZY-TAXI-RESEARCH.md §9 has the reasoning and the before and after tables. `tiers[].clockScale` is new and multiplies the drop-off seconds; `settle` looks the class up from the fare. `defaults.js` carries the same numbers. The fare card's bar says what stopping now would add (`SPEEDY +10s`), and seconds appear beside the shift clock with their reason: `PICKUP`, or the rating. Run `node tools/sim-economy.mjs` (`--root` for another checkout) before and after changing any of it.

Driving, camera, traffic and `input.js` are identical to v0.10.1.

**Checked.** `node --test tests/*.test.mjs`: 158 of 158. New: `tests/menus.test.mjs` (rows, stepping sideways, where the arrow's tip goes on three lenses) and two economy tests in `tests/content.test.mjs`. In headless Chromium with software rendering: every menu at 1440x900, 390x844 and 844x390, title and results also at 1280x720; keys and mouse through title, garage, drivers and pause; all five arrows ahead, left, right and behind. Pictures are `docs/fare-frenzy-v011-*.png`, not in git, like the earlier ones.

Not checked: a real GPU, phone or gamepad, and a person's feel for the new clock. The web font could not load in the test browser, so the pictures show a wider stand-in. On an upright phone the meter still overlaps the fare card, as it did before.

## v0.10.1 full screen

`fullscreen.js` puts `#game`, which now wraps everything on the page, into full screen, so the HUD, menus and touch controls go with the canvas. F and any `[data-fs]` button call `toggle()`. `Game.resize()` runs on `fullscreenchange` and again a frame later. The browser only allows it from a key, click or touch, so there is no gamepad button. Where it is unsupported or forbidden the buttons are not drawn and F does nothing.

Driving, fares, sound and `input.js` are identical to v0.10.0.

## v0.10.0 models from the PC, and cabbies who talk

**Models.** Cabs and riders come from Taylor's Unreal project as GLBs. All are in: seven cabs beside the yellow one, and nine riders. `tools/import-models.py` puts them in; docs/MODEL-ASSETS.md says how to correct one.

| File | Job |
|---|---|
| `tools/import-models.py`, `simplify.mjs`, `models.json` | GLB to small text file. Thins it out, cuts wheels free, measures windows, paint, roof and doors; renames bones and stands them upright. `models.json` holds corrections. `tools/vendor/` has meshoptimizer's simplifier (MIT), which the game itself does not load |
| `assets/models/index.json` | What has been delivered, with measurements. Nothing outside it is requested |
| `models.js` | Reads that list. `PersonModel` lets any rig take the poses in `poses.js`, whatever pose it was built in |
| `cabs.js` | `driverCab` uses `cab.model` from the content if it is listed, else `builtCab`. The respray works for any strong body colour |
| `people.js`, `riders.js` | A `Person` starts in the coded shape and changes when the model arrives |

`CABS` and `OWN_MODEL` are gone: their numbers are in `index.json`. `?cab=` takes any listed model.

**Voices.** `quips.js` decides when a cabbie speaks, `audio.quip` plays it, and the caption shows either way. Lines are content; slots and direction are in docs/DRIVER-VOICES.md. A close call the cabbie yells at is one the rider keeps quiet about.

**Balance.** Still looks and sound only. `car.js`, `sim.js`, `shift.js`, `traffic.js`, `lean.js`, `camera.js`, `bot.js`, `input.js` and `money.js` are identical to v0.9.0.

**Checked** with the real files, 2026-12-25, in headless Chromium with software GL. Every cab from four or more sides with its driver and riders, and in play on its driver's home map: moving off, stopping, first fare aboard. All six licence paints on all seven new cabs. Every rider standing, waving, running and seated in a viewer. Pictures: `docs/fare-frenzy-v10-cab-<driver>.png`, `docs/fare-frenzy-v10-rider.png`.

All seven cabs drove nose first as they came, and their odd sizes are real (big tyres, mirrors, signs). What was wrong:

| Cab | Put right |
|---|---|
| Cruiser (Bram) | Grille emblem and garbled sign painted out. Half-hidden wheels made whole. Seats, dash and ceiling moved |
| 4x4 (Tansy) | Its "TAXXXI" board and a stray sheet in the bed removed, lettering painted out. Glass opened. Respray left the wheels alone. One bench, two riders in the bed |
| Kei (Orris) | Window range was wrong. Wheels measured again and made whole. Ramen art painted out where the door plate goes. Lamps stay red |
| Convertible (Velva) | Was taken for closed. Scribbled plate painted out, sign on the rear deck, wheels rounder and made whole |
| Van (Kip) | A real VW badge and a garbled roof decal painted out, and the hearts under the door plate. Glass opened. Half-hidden wheels made whole |
| Hatch (Nori) | Window range was wrong. White body dyed, so it takes the house colour. Plate and badge painted out |
| EV (Suzu) | The blown-out roof was its own neon sign: removed. Half of each tyre stayed on the body: wheels measured again. Glass opened. The neon takes the house colour, the dark body stays |
| Yellow (Pippa) | Nothing |

No rider needed corrections of their own, only smaller textures or fewer triangles to fit. All nine had two faults with one cause each:

- **Limbs crossed.** `PersonModel` read joint positions from the bind matrices, which also hold the packing scale. It reads the bones now.
- **Torn pictures**, on cabs too. Thinning out crossed the seams of the texture. `mend()` in the import tool gives such faces their piece of picture back.

Also in the game: head and brake lights sit on each model's own lamps, wheels turn at a speed that fits their size, tall riders sink into the seat rather than go through the roof, and their legs stay above the floor.

**Still visible up close:** small flecks at texture seams (kei windows, hatch pillars, van panels, cruiser door), faint veins in Velva's dark paint, a grid pattern in the cruiser's cream panel.

**Not checked:** the frame rate with real models on a real GPU, phones, more than one rider at a time in play (three were seated in the viewer), and brands beyond what a person would spot in renders. The Crooner looks a lot like an Elvis impersonator; that is a decision for Taylor.

## v0.9.0 drivers and their cabs

START SHIFT and FREE DRIVE open PICK YOUR CABBIE; DRIVE AGAIN skips it, and the results screen has CHANGE DRIVER. `?mode=` starts at once with the saved driver, `?driver=bram` picks one. The roster is content (`drivers`, docs/CONTENT.md).

**Balance: cosmetic only.** Decided for v0.9: every cab has the same handling, collision size, boost, clocks and pay. The three ratings on the card are for show, and the card says so. Real trade-offs would change the drift feel Taylor approved, and make fares and license targets easier with some drivers than others. A test checks that the rule files (`car.js`, `sim.js`, `shift.js` and so on) never mention drivers.

| File | Job |
|---|---|
| `roster.js` | Loads and checks the roster, whole or not at all (else one built-in driver). `CABBIES` holds each driver's clothes, hair and props; `driver.look` in the content would win |
| `bodies.js` | Seven cab bodies made in code (`BODIES`), roof sign, rims, and one party piece per lead decal (`PIECES`) |
| `motifs.js`, `livery.js` | The nine decal shapes, and the canvases for doors, rear panels, roof and sign |
| `showroom.js` | The room behind the driver and garage screens, and the portraits, taken in the game from the same models |
| `driverView.js` | HTML of the picker |

**Which cab.** Pippa, the default, drives Taylor's own yellow model (`cab-yellow`) with a sign, a board on the roof and door plates added by `dress` in `cabs.js`. The other seven are built from `cab` in the content. The old MODEL row in the garage is gone; `?cab=yellow` or `?cab=greybox` still puts anyone in one, and dropping a `.glb` on the window still works.

**Paint.** Each driver's cab keeps its own paint. House Colors (their own primary) come first, then the license paints; paint only replaces the primary, so roof, decals and sign stay.

**Save.** `driver` and `coats` are added to `ff-career-1` once someone is chosen or painted. A paint from before v0.9 goes to Pippa's cab, since it was that model. The old `ff-cab-3` choice is ignored.

**Would be better as real assets** (nothing was generated):
- Models: seven cab GLBs to replace the coded bodies. Same needs as the yellow cab: a taxi with near-black windows, wheels that can be cut free, no brands or lettering.
- Voices: a hello and a shift-start line per driver. They are silent now; the persona clips are riders' lines and would sound wrong.

**Unchanged.** `car.js`, `sim.js`, `shift.js`, `traffic.js`, `lean.js`, `camera.js`, `bot.js`, `input.js` and `money.js` are identical to v0.8.2.

## v0.8.0 sound, people, traffic, controls

Polish on all four maps. The handling, fare maths and layouts did not change.

**Sound.** `audio.js` is the mixer, `audioBank.js` the slots and files, `music.js` the one track that plays, `synth.js` the stand-ins. What to record, with names and prompts, is in `docs/AUDIO-ASSETS.md`; `tools/build-audio.mjs` turns finished files into `assets/audio/*.mp3.b64.txt` plus `index.json`. **No clip has been recorded yet.** A slot without one plays its stand-in, worked out as samples in code; empty music and voice slots are silent on purpose.

| Layer | Behaviour |
|---|---|
| Engine | Two loops, idle and driving. Pitch follows speed through four made-up gears; the throttle opens a filter |
| Tyres, boost, wind | Loops that follow slip, boost and speed |
| Ambience | One per map, quieter as you speed up, fades over on a map change |
| Music | Title theme if there is one, else the map's track. Overlaps its own end, or loops exactly if the clip has loop points. Dips under voices and in the pause menu. Only one decoded track is kept |
| One-shots | Pickup, drop-off, delivery, tip, combo (climbs a scale), combo lost, walkout, crash, bump, landing, hop, boost, near miss, horns, last-ten-seconds tick, shift over, new license, menus. Horns and near misses come from the side they are on |
| Voices | Rider's own clip, else persona on this map, else persona. One at a time, 2.4 s apart unless it is a greeting, delivery, tip or walkout |

The SOUND screen (title and pause) has levels for music, effects and voices, all sound, and rumble. They are saved in the browser. The sound sleeps while the page is hidden.

**People.** `people.js` builds riders and the driver as one skinned mesh each; `poses.js` is the movement as plain numbers. `riders.js` moves them: five kinds of wave (from `passenger.wave`), running over, climbing in, and out again, pleased or not. `cabin.js` seats them with the driver: they lean with the corner, brace in a hit, throw their arms up in the air and on stunts. The yellow cab's painted windows are cut out by shader, by height and darkness, and thin panes drawn in their place. A GLB you drop in has no known window height, so people stay hidden in it.

**Traffic.** Eight made-up body shapes in `carView.js`, one draw call each; paint and mix per map come from content (`traffic.palette`, `traffic.bodyStyles`). Cars pick their next turn on entering a street, signal, change lanes, brake with lights, and wait at red lights (before, they crept through). One stuck behind the cab for 2.2 s honks. What happens when you touch one (`meet` in `traffic.js`) is as it was.

**Controls.** Still no flicks or sequences.
- Pad: finer steering near the centre, trigger dead zone, held directions repeat in menus, B goes back, pulling the pad out pauses. The press of A that starts a shift no longer hops as well.
- Touch: the stick starts under the thumb and its centre follows, a thumb can roll between pedals, and BOOST and DRIFT hold the gas, since one thumb can't hold both.
- Rumble: pickup, delivery, hits, landings, and a light tremble in a drift. Phones buzz on the bigger ones where the browser allows it (not iPhones).

**Cost.** Driving down the same street, headless Chromium on a shared 4-core machine, v0.7.0 → v0.8.0. JS is the game's own work per frame with drawing left out, and varies by a third or so between runs. **None of this is a frame rate, and no real GPU was tested.**

| Map | Draw calls | Triangles | JS ms | Garbage KB |
|---|---|---|---|---|
| Florence | 291 → 286 | 735k → 732k | 1.6 → 0.9 | 340 → 182 |
| Kite Bay | 272 → 266 | 934k → 907k | 2.1 → 1.1 | 258 → 115 |
| Las Vegas | 278 → 278 | 838k → 807k | 3.5 → 0.7 | 548 → 136 |
| Tokyo | 302 → 300 | 863k → 875k | 1.6 → 0.8 | 248 → 91 |

Most of it came from traffic no longer checking every car against every other, particles written without small arrays, ground height without them, dollar text only when it changes, and cars outside the picture left out. Street dressing is still about 170 draw calls and is the next thing to cut.

**Unchanged.** `car.js`, `lean.js`, `sim.js`, `camera.js`, `peds.js`, `bot.js` and `money.js` are byte-identical to v0.7.0. `shift.js` differs in one line: the "say" event also carries who is speaking and why. `City.height` was rewritten for speed and gave the same number at 801,029 points over the four maps.

## v0.7.0 Tokyo on a rainy night

Tokyo is the fourth map, open from the start. Streets, stops, names and colours are content (`src/content/tokyo.js`); everything drawn on them is code, mostly `tokyo.js`. Akihabara and Ginza are place names. Every shop, sign, mast and gate is made up, with no real brands or logos.

**The tokyo theme.** `themeOf` in `look.js` picks it when sky and haze are both dark and the arrow style is `tokyo`, when `city.visual.theme` is `tokyo`, or when the arrow style is `tokyo` and no colours are given. Missing colours come from `RAIN` in `look.js`. A Tokyo arrow on a daytime map does not make it night.

**Layout** (`tokyoKind`, `tokyoBlock` and `layRail` in `city.js`). The boulevard is column 4, x = 0: electronics district in the north, shopping district in the south. Buildings stand shoulder to shoulder round each block, with lanes through the middle. Further out are towers up to about 140 m, two-storey bar rows with lantern lanes, gardens and parking decks. An elevated railway runs north-south at x = 300, clear of every crossing, stop and shortcut. A destination called a shrine, tower, antenna, arcade or crane hall gets that building beside it. Buildings, landmarks and railway legs are solid. Signs, gates, poles, trees, lanterns and vending machines are not.

**What is drawn**

| What | How |
|---|---|
| Rain | `Rain` in `tokyo.js`: 2600 streaks in a box that travels with the camera, one draw call, moved on the graphics card. Lit by nearby signs |
| Wet road | `WET` in `tokyo.js`, used by the ground shader: six reads along the mirrored ray in a second light map that holds only bright things, puddles that mirror harder, and drop rings near the camera. It is not a true reflection: cars, people and buildings are not mirrored |
| Signs | One texture of plain words. The katakana are drawn as strokes in code, so no Japanese font is needed |
| LED screens | `Screens`: five slow patterns, no text, no hard flashes, one draw call |
| Windows | Lit floor by floor (`FLOORS` in `cityView.js`) |
| Edge of the map | Paved ground, a wall, and a skyline of lit towers fading into the haze |
| Cab and people | Fine spray off the back tyres above 11 m/s, umbrellas for most pedestrians |

With the system's reduced-motion setting there is no rain, and signs, screens and train hold still.

**Tokyo arrow.** `arrow-tokyo` shipped in v0.3. It now works as an LED billboard: its lamps show chevrons running to the tip in the map's colour, and the neon borders stay lit (`ledFace` in `arrow.js`).

**Unchanged.** `car.js`, `lean.js`, `input.js`, `sim.js`, `shift.js`, `traffic.js`, `peds.js`, `camera.js`, `money.js` and `fares.js` are byte-identical to v0.6.0. The layouts of the other three maps are pinned by tests.

**Cost.** One street view per row, 1280 x 720, headless Chromium drawing in software on 4 CPU cores. Use it only to compare rows. It is not a frame rate, and no real GPU was tested.

Another job was running on the machine, so this counts the CPU time of Chromium's drawing process, not the clock, and can't be compared with the tables of earlier versions.

| | CPU time per frame | Draw calls | Triangles, with shadows |
|---|---|---|---|
| Kite Bay | 3.2 s | 272 | 934,000 |
| Las Vegas, boulevard | 2.9 s | 287 | 829,000 |
| Tokyo, boulevard | 5.8 s | 302 | 863,000 |
| Tokyo, side street | 4.9 s | 280 | 832,000 |

Tokyo is the heaviest map: about twice Las Vegas in software, with nearly the same draw calls and triangles, so the extra is per-pixel work. The wet road is the largest single part, about a quarter of the frame. The ground is already drawn after the buildings so that hidden road costs nothing. If a real machine is slow, first lower the six reflection reads in `WET` (`tokyo.js`), then the count in `Rain`. The automatic quality drop (bloom, resolution, shadows) works as on the other maps, and `?bloom=0` and `?shadows=0` still apply.

**Worth pulling from Taylor's PC later** (project `RoadRageRemix`; from `docs/PC-PROJECT-GUIDE.md`). None of it blocks this version. Only the arrow was available here.

- The Tokyo layout JSON made from OpenStreetMap, to bring the street plan closer to his Akihabara to Ginza run.
- `/Game/Tokyo/Assets/`: his 18 Tokyo models. The game centre, vending machines, shrine and street pieces would help most. Each needs shrinking by `tools/build-models.py`. Some copy real buildings or carry real brands, which must be swapped before they go in a public repo.
- The Tokyo neon fare ring and lantern marker, for a pickup marker per map.
- The Tokyo cabs and passengers (Salaryman, Gamer, Madam), for the v0.8 people round.

## v0.6.0 Las Vegas at night

Las Vegas is the third map, open from the start. Its streets, stops, names and colours are content (`src/content/vegas.js`); everything drawn on them is code. Every name and shape is made up: no real casinos, brands or logos.

**The neon theme.** `themeOf` in `look.js` picks it when the map's sky and haze are both dark, when `city.visual.theme` is `neon`, or when the arrow style is `neon` and no colours are given. Missing colours then come from `NIGHT` in `look.js` instead of the daytime set.

**Layout** (`neonKind` and `neonBlock` in `city.js`). The boulevard is the inner north-south road with the most destinations; for this content that is column 4, x = 0. Blocks along it are resorts: a forecourt with a canopy you can drive under, a casino hall, towers, and a yard with shops on the street behind. Further out are towers, shops, motels, decks and homes. A destination called a wheel, chapel, fountain, diner, malt or tacos gets that building beside it. Halls, towers, motels and sign pylons on the boulevard are solid. Palms, lamps, motel signs and canopy posts are not.

**Light**

| What | How |
|---|---|
| Street lamps and neon spill | `LightMap` in `neon.js`: a picture of the map from above, 1024 x 1024, painted once when the map is built. Ground, walls, traffic, pedestrians and street furniture each read it once, so the number of lamps costs nothing per frame. Riders and the player's cab don't read it |
| Windows, shop fronts, casino doors | Worked out per pixel in the facade shader in `cityView.js` |
| Tubes, chasing bulbs, frames | `Tubes` in `neon.js`: one mesh for the city, plus one for the wheel |
| The player's cab | Headlamps, and a small light above it in the colour of whatever it is passing. These two lights exist only on night maps |
| Traffic | Head and tail lamps and a pool of light, one extra draw call |
| Sky | Stars, moon, city glow, three slow searchlights, and the lights of the valley beyond the map |

Tube colours come from the hues of `signPalette` and `accent`. Hues from red to green are dropped, so nothing on a wall looks like a fare ring. Bulbs are amber. Nothing blinks hard, and with the system's reduced-motion setting the bulbs, wheel, jets and searchlights hold still.

`THEMES` in `look.js` sets the strength of sky and moon and the fog distances per theme (`air`, `sun`, `haze`). To make another map a night map, give its theme `night: true`.

**Neon arrow.** `arrow-neon` was already shipped in v0.3. It now glows much more than the other vertex-coloured arrows.

**Unchanged.** `car.js`, `lean.js`, `input.js`, `sim.js`, `shift.js`, `traffic.js` and `fares.js` are byte-identical to v0.5.0. Florence's and Kite Bay's layouts are pinned by tests, and one staged street view of each came out identical to v0.5.0, pixel for pixel.

**Cost.** One street view per row, 1280 x 720, headless Chromium drawing in software on 4 CPU cores. Use it only to compare rows. It is not a frame rate, and no real GPU was tested.

| | Whole frame | Game code and driver | Draw calls | Triangles, with shadows |
|---|---|---|---|---|
| Kite Bay, v0.5.0 | 1689 ms | 4.9 ms | 205 | 765,000 |
| Kite Bay, v0.6.0 | 1698 ms | 4.1 ms | 205 | 769,000 |
| Florence, v0.5.0 | 1499 ms | 3.8 ms | 290 | 735,000 |
| Florence, v0.6.0 | 1506 ms | 4.1 ms | 290 | 735,000 |
| Las Vegas, boulevard | 1997 ms | 4.1 ms | 285 | 845,000 |
| Las Vegas, side street | 1824 ms | 3.7 ms | 216 | 744,000 |

The boulevard costs about 18% more than Kite Bay in software. If it is slow on a real machine, the first things to cut are the two extra lights (`setNight` in `game.js`) and the four extra light-map reads for the shine on asphalt (`GLOSS` in `cityView.js`). The automatic quality drop works as on the other maps.

**Worth pulling from Taylor's PC later** (project folder `RoadRageRemix`; paths are from `docs/PC-PROJECT-GUIDE.md`). None of it blocks this version.

- `Saved/Vegas/Casinos/`: his eight original resorts (`c1` to `c8`) and props (`p1_Pylon`, `p2_Fountain`, `p3_Canopy`, `p4_Dice`). The best upgrade available. Each needs shrinking by `tools/build-models.py` first, and `city.resorts` gives the sites.
- The Vegas layout JSON made from OpenStreetMap, to bring the street plan closer to his.
- `BP_RRR_Fare_Vegas`: the betting-circle ring and spinning chip, for a pickup marker per map.
- The Vegas passengers (Crooner, Showgirl, HighRoller), for the v0.8 people round.

`docs/PC-PROJECT-GUIDE.md` says those casinos are original designs, but look them over again before they go in a public repo. His destination list includes real landmark names, so keep using the made-up ones.

## v0.5.0 license ladder and garage

Ranks, paints and copy are content (`src/content/progression.js`, contract in `CONTENT-NOTES.md`). The engine half is `career.js` (rules and save, no DOM), `licenseView.js` (HTML) and `cabs.js` (paint).

**What counts.** A shift driven to the end of its clock. Free drive, and a shift that is restarted or quit, add nothing. A group is one delivery. The rank is the last one with all three minimums met (shifts, earnings, deliveries). It is worked out from the totals every time and never saved.

**Two things used to be called a license.** `license(totalCents)` still grades a single shift, and the results screen calls that GRADE. LICENSE now means the career rank.

**The save** is `localStorage['ff-career-1']`: `{shifts, earningsCents, deliveries, bestShiftCents, paint}`.

| What goes wrong | What happens |
|---|---|
| No save | New driver |
| Unreadable save | New driver; the old text is kept in `ff-career-1-broken` |
| One bad field | That field starts again, the rest stays |
| Storage blocked or full | The career lasts until the page closes, and the results screen says it isn't saved |
| Two tabs | The save is read again before each change, so both tabs' shifts count |
| Saved paint unknown or locked | The first paint shows; the choice is kept |
| Ladder content missing or invalid | The built-in ladder in `defaults.js`, all of it, with the same ids and minimums. Maps are not affected |

To start over: `localStorage.removeItem('ff-career-1')`. Pages opened with `?bot` or `?clock=` read the save and never write it.

**Screens.** The title shows the rank and what the next one still takes. Results show where the money came from, the best shift, the grade, the rank, a bar per minimum with this shift's share in green, and any new paint with a button to use it. The near-miss line appears when at most one shift is missing and earnings and deliveries are both at 75% or more. GARAGE replaces the CAB row on the title: left and right there switch between open paints, Enter opens the full list. Selecting a locked paint in the garage previews it on the cab. The model choice moved into the garage.

**Unlocks only add.** All maps, both models and every mode are open from the start. Paints are looks only.

**Paint.** One shader line replaces the yellow of the model's texture (`yellow` in `CABS`), so no extra textures ship. Checks, chrome, glass and the red lamps keep their colours; the small amber lamps follow the paint. The first paint leaves the model exactly as it came from Taylor's PC, which is a little more orange than the swatch `#ffcc19`. A `.glb` dropped on the window is never repainted.

**Speed.** Headless Chromium on a software renderer, 1280x720, Kite Bay, two runs each. This shows v0.5 is not heavier; it is not a frame rate anyone will see. No real GPU was tested.

| | v0.4.0 | v0.5.0, painted cab |
|---|---|---|
| Draw calls / triangles | 98 / 599,630 | 98 / 599,630 |
| Script and driver per frame | 3.8, 3.0 ms | 3.3, 4.5 ms |
| Whole frame in software | 998, 1015 ms | 1010, 1105 ms |

**Unchanged.** Every other `.js` file in `src/engine/` is byte-identical to v0.4.0, including `car.js`, `lean.js`, `input.js`, `shift.js` and `sim.js`. The breakdown on the results screen only adds up what `settle` returned.

## v0.4.0 Florence and map select

**Choosing a map.** The title screen has a picture per map: click one, or move to the row and press left or right. The city behind the menu changes with it. The choice is saved (`ff-map`); a first visit opens the first map in content, Florence. `?map=florence` or `?map=kitebay` picks one from the URL. Maps can't be changed during a shift.

**Loading.** `loadMaps()` in `content.js` reads `maps` from the content and checks each bundle on its own. `Game.setMap()` builds the new city completely before letting go of the old one.

| What goes wrong | What plays |
|---|---|
| Florence is invalid or incomplete | Kite Bay, and Florence is not in the menu |
| Florence is valid but drawing it throws | The same |
| Content has no `maps` list | Its top-level exports, as one map |
| Nothing in the content loads, including a missing `florence.js`, which `index.js` imports | The built-in map |

Each case logs a console warning.

**Desert theme.** `themeOf` in `look.js` decides how a map is dressed: `city.visual.theme` (`coast` or `desert`) if given, otherwise from the fog colour. Red well above blue is dust, so desert. Florence uses the fog rule. The content validator currently rejects a `theme` key, so allow it there before using it.

The desert theme, in `desert.js` unless noted:

- Low buildings with plank porches and false fronts (`street.js`), homes with pitched roofs, farm fields with barns, open scrub (`city.js`).
- Saguaros, mesquite, agave and brush, telegraph wires, a ranch fence, and open land out to mesas instead of the sea.
- Landmarks beside destinations: courthouse with clock tower, water tower, missions, diners, farm windmills. Picked from the destination's name (`LANDMARKS` in `look.js`) or from `destination.landmark`. They are solid. All are our own shapes, with no real brands. The courthouse is generic, not a copy of the real one.
- Shop signs are generic desert trades.

Buildings, homes, barns and landmarks are solid; porches, posts and plants are drive-through, as in Kite Bay.

**Unchanged.** `car.js`, `lean.js`, `input.js`, `traffic.js`, `peds.js`, `shift.js`, `sim.js`, `bot.js` and `camera.js` are byte-identical to v0.3.0. Kite Bay's layout is pinned to v0.3.0 by a test.

**To add a map:** add its bundle to `maps` in the content. For a new look, add a theme to `THEMES` in `look.js` and branch on `city.theme`. Three pictures fit on the title screen; a fourth will need a second row or shorter labels.

## v0.3.0 graphics and the PC models

Looks only. `car.js`, `lean.js`, `input.js`, `traffic.js`, `peds.js`, `shift.js` and `sim.js` are byte-identical to v0.2.0. `city.js` gained one read-only helper, `faces()`.

**PC models.** Snapshot pushes carry text only, so no `.glb` in `assets/pc-import/` reaches the public repo. `tools/build-models.py` (numpy, Pillow) turns them into base64 text in `assets/models/`; `models.js` decodes those. The originals are only needed to rebuild.

| PC file | Original | Shipped text | Triangles | Used for |
|---|---|---|---|---|
| `SM_Cab_Yellow.glb` | 4,452,640 B | 1,301,344 B | 14,872 | Default cab |
| `SM_RRR_FareMarker.glb` | 280,760 B | 79,468 B | 1,552 | Marker over each waiting fare, in the class colour |
| `SM_RRR_Arrow_Wood.glb` | 177,456 B | 68,864 B | 978 | `city.arrow.style: 'wood'` |
| `SM_RRR_Arrow_Neon.glb` | 1,376,632 B | 266,636 B | 7,640 | `city.arrow.style: 'neon'` |
| `SM_RRR_Arrow_Tokyo.glb` | 3,110,396 B | 874,140 B | 17,272 | `city.arrow.style: 'tokyo'` |

- No triangles were removed. The savings are shared corners, 8 and 16 bit attributes, dropped UVs, and the cab texture going from 2048 to 1536 px. A game loads the cab, the marker and at most one arrow.
- The cab's wheels were part of its body, and v0.1 drew our own on top of them. They are now separate nodes that spin and steer.
- **Logos:** the circled T on the doors looked like a real taxi authority's mark, so it is now a checkered FF. The garbled roof lettering is now TAXI. The body shape is still that of a late-1970s American saloon, with a generic hood ornament and blank plates.
- Kite Bay keeps its own kite arrow and Florence has the wooden one. The other two belong to Las Vegas and Tokyo. Try any of them with `?arrow=wood`, `neon` or `tokyo`.
- Any model that fails to load falls back: greybox cab, built-in arrow, plain gem.

**Content colours.** `look.js` reads the optional `city.visual` and `passenger.look`. Each field falls back on its own if missing or not `#rrggbb`. A look without a `hat` means a bare head. Hat shape, haircut, clothes and bag come from the rider's id, so a rider always looks the same. Clothes no longer take the class colour; the ring, beam, marker and plate still do.

**City.** All drawn without textures, except one canvas for lettering.

- Buildings are still one draw call. The shader adds shop fronts on street sides, four window styles that reflect the sky, and shade at the foot of walls.
- `street.js` adds cornices, roof kit, awnings, shop signs, blade signs, billboards, lamps, trees, palms, benches, hydrants and bins. None of it is solid: the cab drives through, as with thin street furniture in the PC version. Shop names are generic trades, and billboards use the map's own destinations.
- Traffic signals now show what traffic already obeyed.
- Streets have lane edges, stop lines, arrows, kerbs and paving.
- Sky with clouds and sun, moving water, hills on the horizon.

**Light.** `post.js` draws to a half-float target, adds bloom from what is brighter than white (signals, boost flames, glints) and applies the tone curve. Colours below 0.8 pass through unchanged, so rings match the HUD. If the frame rate drops below 45, bloom goes first, then resolution, then shadows. That check used to ignore frames over 0.2 s, so the slowest machines never got help; now it counts them.

**Saved cab choice** moved to a new key (`ff-cab-3`), so everyone starts on the yellow cab once.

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

**Guidance.** Arrow, card edge, drop-off zone and its beam all use `city.arrow.color`, so one colour means "go here". The arrow draws on top of everything, and the built-in styles have a dark edge; GLB arrows keep their own look. Since v0.11 it lies nearly flat just over the horizon. Distance sits above the arrow (not on touch screens, where the card has it). Inside the zone the arrow gives way to STOP HERE. The card shows the fare in its class colour, a dot per stop, and the next stop.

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

`?mode=shift|free` skips the title. `?map=florence|kitebay|lasvegas|tokyo` picks the map. Also `seed=7`, `clock=120` (longer shift for testing), `cab=yellow` (any listed model) or `greybox`, `paint=aqua` (any paint, locked or not, for this visit), `arrow=path.glb&arrowFront=x`, `content=builtin`, `bot` (it drives), `touch` (show touch controls), `shadows=0`, `bloom=0`, `quality=fixed` (no automatic quality drop), `sounds=synth` (stand-ins only). `arrow` also takes a style name, such as `arrow=wood`.

Files dropped on the window: a `.glb` is tried as the cab, a sound named after its slot plays in that slot. Both last until reload.

`window.FARE` is the live `Game`.

## Layout

| Files | Job |
|---|---|
| `sim.js` | One fixed 1/60 s step of everything. Returns events |
| `car.js` | The handling. All numbers are in `TUNING` at the top |
| `city.js` | Ground height, solids, ramps, road graph, block filling |
| `traffic.js`, `cablecars.js`, `peds.js`, `shift.js` | Traffic, cars on rails and near misses, pedestrians, clocks and fares |
| `features.js`, `landmarkKinds.js` | Ramps, roofs and pits; landmarks as data |
| `bot.js` | Plays with the same inputs as a person. Title screen and headless checks |
| `content.js`, `defaults.js` | Content gateway and the built-in fallback |
| `game.js` | Screens, map switching, frame loop, events to pictures and sound |
| `mapCard.js` | The map pictures on the title screen |
| `lean.js` | How the body sits: hill angle, roll, nose dip, squash. No Three.js |
| `cityView.js`, `landmarkView.js`, `featureView.js`, `street.js`, `desert.js`, `neon.js`, `tokyo.js`, `actors.js`, `carView.js`, `people.js`, `riders.js`, `cabin.js`, `cabs.js`, `arrow.js`, `fx.js`, `post.js`, `camera.js`, `geo.js` | Drawing |
| `poses.js` | How people move. No Three.js |
| `look.js` | Content colours with fallbacks. No Three.js |
| `models.js` | Loads GLBs, as text or binary |
| `audio.js`, `audioBank.js`, `music.js`, `synth.js` | Mixer, slots and clips, music, stand-in sounds. `synth.js` needs no Web Audio |
| `input.js`, `fullscreen.js`, `hud.js`, `style.css`, `money.js` | Controls, overlay, dollar text |

The simulation files (first six rows) and `lean.js` never import Three.js, so they run in Node.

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

The interface is `src/content/index.js`, described in `docs/CONTENT.md`. `content.js` checks each map for `city destinations pickups passengers traffic rules tiers`, `stunt settle license quote generateFares`, runs its `validateContent` and draws one set of fares. A map with anything missing or invalid is left out as a whole, with a console warning, because fare maths and data belong together. With no maps left, `defaults.js` plays. The title screen then says "(built-in map)".

Optional fields the engine also reads from `city`:

- `blocks[row][column]`: `tower mid low park plaza deck passage lot`, in the desert also `homes farm`, and in neon also `resort motel homes garden`. Otherwise picked from slope and distance to downtown.
- `spawn: { x, z, heading }`: heading 0 faces +z. Otherwise a gentle street leading to a short fare.
- `seed`: changes the filler buildings.

Engine choices the content doesn't cover: a drift pays every 0.8 s of slide, a jump pays from 0.6 s of air (1.05 s for a hop), stunts with no passenger only refill boost, and the fares are redrawn after a ride once under 80% are left (rings are hidden during a ride, so nothing visibly jumps).

## Swapping models

- **Cabs and riders:** `tools/import-models.py`, see docs/MODEL-ASSETS.md. A failed load falls back to the coded shape.
- **Quick try:** drop a `.glb` on the game window (add `?cabFront=z` or `?cabWheels=0` if needed).
- **To ship a new arrow:** put the GLB in `assets/pc-import/`, add it to `tools/build-models.py` and to `SHIPPED` in `models.js`, run the tool, and use its short name as `url` or `asset`.
- **Arrows, per map:** content `city.arrow = { style, color, asset }`. `style` is a key of `STYLES` (`kite`, `chevron`) or `MODELS` (`wood`, `neon`, `tokyo`) in `arrow.js`. `asset` is a GLB path or short name and wins over `style`; `front` defaults to `x`, which is right for the three arrows in `assets/pc-import/arrows/`.

## Checked for v0.8.0

- `node --test tests/*.test.mjs`. New: `audio.test.mjs` (slots, stand-ins, loops, clip index, build tool, asset list) and `alive.test.mjs` (traffic, poses, stick shaping, pad).
- Sound in Chromium, by signal level and pitch, with no clips and with ten test tones run through the build tool: nothing before the first key, theme to map track, a track running past its end, voices, pause, mute, map change.
- Simulated pad and simulated touch: start, drive, both drifts, hop, menus, rumble calls; thumb slides, rolling between pedals, pausing with fingers down. Sound files dropped on the window, right and wrong names.
- Riders waving, climbing in, riding, in the air and getting out on Kite Bay, Las Vegas and Tokyo, and the same without the air shot on Florence. Greybox cab. Eight map changes without leaking textures or geometry.

Not checked: how any of it sounds to a person, a real gamepad's rumble, a real phone, the frame rate on a real GPU.

## Checked for v0.7.0

Node and headless Chromium with software GL, 2026-12-25, on the finished Tokyo content.

- `node --test tests/*.test.mjs`: 103 of 103. New in `tests/maps.test.mjs`: how the rainy theme is chosen, content without Tokyo or with a broken one, every Tokyo street at full gas and boost, clear roads and shortcuts, dense blocks, Las Vegas's layout pinned. New in `tests/looks.test.mjs`: Tokyo's fallback colours.
- A whole bot shift on Tokyo through the browser's frame code: 70 s, two deliveries, $332.48, results, restart, pause, back to title. Nearly all frames were stepped without drawing. No page errors.
- Maps chosen by click, menu and saved choice. Two full rounds of all four maps left geometry, texture and light counts the same. A switch to Tokyo took 1.7 s here with other work running.
- Fallbacks in the browser: no Tokyo entry (the other three play), Tokyo without `visual` (rainy colours), the arrow file missing (built-in arrow).
- Four maps fit the title at 1280 x 720 and 844 x 390.
- Pictures: `docs/fare-frenzy-v07-*.png`. They use the fallback font, and scenes are staged by placing the cab. `shrine`, `railway`, `lanterns`, `tower` and `aerial` use a test camera.

Not checked: the frame rate on a real GPU, phone or tablet; a person driving Tokyo; whether rain and reflections make rings, arrow and road harder to read on a real screen.

## Checked for v0.6.0

Node and headless Chromium with software GL, 2026-12-25, on the finished Las Vegas content.

- `node --test tests/*.test.mjs`: 89 of 89. New in `tests/maps.test.mjs`: how the night theme is chosen, content without Las Vegas or with a broken one, every Las Vegas street at full gas and boost, clear roads, forecourts and shortcuts, driving under every canopy, a whole shift, Florence's layout pinned.
- A whole bot shift on Las Vegas through the browser's frame code: 67 s, two deliveries, $524.26, results, restart, back to title. Only every 900th frame was drawn. No page errors.
- 8 bot shifts on Las Vegas in Node all ran to the end: 2 to 4 deliveries, $324 to $655, 67 to 77 s.
- Maps chosen by click, key handler and URL, and remembered after a reload. Six switches left geometry and texture counts steady, and the two night lights leave with the map. A switch to Las Vegas took about 0.3 s here.
- Fallbacks in the browser: no Las Vegas entry (the other two play), Las Vegas without `visual` (night colours), the arrow file missing (built-in arrow).
- Pictures: `docs/fare-frenzy-v06-*.png`. They use the fallback font, and scenes are staged by placing the cab. `aerial`, `resort`, `wheel`, `motel` and `fountain` use a test camera.

Not checked: the frame rate on a real GPU, phone or tablet; a person driving Las Vegas; whether the rings, arrow and signs read well on a real screen in a bright room.

## Checked for v0.4.0

Node and headless Chromium with software GL, 2026-12-25, on the finished Florence content.

- `node --test tests/*.test.mjs`: 58 of 58. New in `tests/maps.test.mjs`: broken and missing maps, themes, Kite Bay's layout unchanged, every Florence street planted at full gas and boost, streets and shortcuts clear of buildings, whole shifts on all three maps.
- A whole bot shift through the browser's frame code on each map: Florence 65 s, one delivery, $120.88; Kite Bay 80 s, four deliveries, $570.21. Both reached the results, restarted and went back to the title. Only every 600th frame was drawn. No page errors.
- 8 bot shifts per map in Node all ran to the end: Florence $239 to $609, Kite Bay $119 to $611.
- Map choice by keyboard, mouse and URL, and remembered after a reload. Nine switches in a row left geometry, texture and shader counts steady. A switch took 0.6 to 0.9 s here.
- Fallbacks in the browser: Florence invalid, Florence failing to draw, `florence.js` missing.
- Pictures: `docs/fare-frenzy-v04-*.png`. They use the fallback font, and scenes are staged by placing the cab. `homes`, `courthouse`, `mission`, `edge` and `aerial` use a test camera.

Cost of one street view at 1280 x 720. Software GL runs on the CPU, so use the times only to compare rows:

| | Frame, software GL | Game code and driver calls | Draw calls | Triangles, with shadows |
|---|---|---|---|---|
| Kite Bay, v0.3.0 | 983 ms | 3.3 ms | 98 | 600,000 |
| Kite Bay, v0.4.0 | 981 ms | 3.2 ms | 98 | 600,000 |
| Florence, v0.4.0 | 1311 ms | 4.1 ms | 219 | 727,000 |

Kite Bay costs what it did. Florence costs about a third more, mostly from many small plants and posts. Those too far away to make out are skipped (`far` in `street.js`), which saved about a quarter of the triangles.

Not checked: the frame rate on a real GPU, phone or tablet; a person driving Florence; a real gamepad on the map row.

## Checked for v0.3.0

Node and headless Chromium with software GL, 2026-12-25.

- `node --test tests/*.test.mjs`: 39 of 39. New in `tests/looks.test.mjs`: colour fallbacks, rider variety, shipped models valid and text-only, shop fronts. The drift test still passes against the v0.1.0 result.
- A whole bot shift through the browser's frame code, 77 s: four deliveries, results, restart, back to title. The same with `content=builtin`: 80 s, four deliveries. No page errors. Only every 300th frame was drawn, to keep the run short.
- A group of three dropped one by one and a group of four walking out, through the browser's frame code: the right riders get out each time.
- All three PC arrows point at the target. With models missing or corrupt, the cab, arrow and marker each fall back with a console warning.
- Astra's `city.visual` and `look` values had not landed when this was checked, so the pictures show the fallback colours. A made-up desert palette and one look for all riders, injected into the content, recoloured the map.
- The automatic quality drop goes bloom, resolution, shadows.
- Pictures: `docs/fare-frenzy-v03-*.png`. They use the fallback font, and scenes are staged by placing the cab.

Cost of one street view at 1280 x 720, same place and seed. Software GL runs on the CPU, so use the times only to compare rows:

| | v0.2.0 | v0.3.0 | v0.3.0, `bloom=0` |
|---|---|---|---|
| Frame, software GL | 312 ms | 1098 ms | 821 ms |
| Of that, game code and driver calls | 2.7 ms | 3.7 ms | 3.8 ms |
| Draw calls | 46 | 97 | 91 |
| Triangles, with shadows | 295,000 | 599,000 | 599,000 |

The heaviest driving view seen was 302 draw calls and 978,000 triangles. In software the picture costs about 3.5 times v0.2.0, nearly all of it per-pixel work, which is what a real graphics card is good at. How much of that shows on one is unknown.

Not checked: the frame rate on a real GPU, phone or tablet; a person driving it; touch layouts, which did not change; loading time over a slow connection (about 1.4 MB of models).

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
- People show only in the yellow and greybox cabs, not in a GLB you drop in.
- Seated riders have no seat belts or collision: in a hard slide a hand can poke through a door.
- A few hairline seams from the original texture remain on the cab's glass, visible up close.
- Florence is Taylor's street plan snapped to a 200 m grid, not his exact roads: the engine only draws regular grids. His PC buildings are not used either; these are drawn in code.
- Pitched roofs on homes and barns are only drawn. A cab that lands on one sinks to the flat top beneath.
- The wooden arrow's tan is close to the sand and the orange fare class. The dark HUD card and STOP HERE help, but watch for it in a playtest.
- Each map has one time of day: Florence and Kite Bay are always midday, Las Vegas always night, Tokyo always a rainy night, San Francisco always late afternoon.
- Riders don't pick up neon colours as pedestrians do; only the headlamps, moon and sky light them.
- Las Vegas's headlamps sit higher than real ones and cast no shadows, so their light passes through thin things.
- Rain on Tokyo is only a look: grip is the same on every map.
- Tokyo drives on the right, like the other maps. The PC version drives on the left.
- Tyre smoke stays white and dry-looking in the rain.
- No music or voices until clips are made. A voice line and the text on screen only match word for word for greetings and tips.
- No minigames or saved scores. No service worker yet.
