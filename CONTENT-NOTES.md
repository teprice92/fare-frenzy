# Taylor and Marshall handoff

| Home | Driver ID | Body | Cab | Roof sign | Persona |
| --- | --- | --- | --- | --- | --- |
| Florence | taylor | coupe | Convertible, `Pride Ride` | PRIDE | performer |
| Florence | marshall | wagon | 4x4, `Tactical Taxi` | ! | observer |

The roster is now ten, and `validateDrivers` takes six to ten. New optional cab fields `name`, `stripes`, `camo` and `tagline` are in docs/CONTENT.md. Marshall's cab is a homage to stealth games, all drawn here: keep logos, names and art from any real game out of it. Both are real people who asked to be in the game, so keep their bios kind. Their twelve voice lines are not recorded.

# v0.10 model and driver voice handoff

Claude can import `drivers` and `passengerModels` from src/content/index.js. Read `driver.cab.model` and `driver.cab.livery`. Resolve riders with `passengerModels[map.id][rider.persona]`. Kite Bay has no assigned pack, so it borrows Business, Crooner, Tourist, Gamer and Madam. No driver meshes are available.

| Driver | Cab | Driver | Cab |
| --- | --- | --- | --- |
| pippa | Yellow | bram | Cruiser |
| tansy | 4x4 | orris | Kei |
| velva | Convertible | kip | Van |
| nori | Hatch | suzu | EV |

Lando can use the session export in docs/CONTENT.md for 48 ElevenLabs inputs. Each driver has a distinct `direction` and two alternatives each at `voice.pickup`, `voice.nearMiss` and `voice.shiftEnd`. Key recordings by driver ID, cue and take. This handoff includes scripts and logical model keys only. No media imported or generated.

# v0.9 driver handoff

Read the global `drivers` export from src/content/index.js. Each driver owns one `cab`. Pippa is first with neutral ratings. Use `id` for saves and `persona` for the existing voice lookup. See docs/CONTENT.md for decal placement and rating bounds. No new audio, models, unlock gates or handling changes are included.

| Home | Driver ID | Name | Body | Roof sign | Persona |
| --- | --- | --- | --- | --- | --- |
| Kite Bay | pippa | Pippa Skeg | sedan | SPLASH | daredevil |
| Kite Bay | bram | Bram Bellfin | wagon | AHOY | regular |
| Florence | tansy | Tansy Rattle | pickup | HOT | hurried |
| Florence | orris | Orris Tick | compact | TICK | observer |
| Las Vegas | velva | Velva Vanish | coupe | POOF | performer |
| Las Vegas | kip | Kip Clatter | van | VOW | daredevil |
| Tokyo | nori | Nori Pip | hatchback | 1UP | performer |
| Tokyo | suzu | Suzu Fold | sedan | FOLD | observer |

# v0.8 polish handoff

All four maps start open in the same order. Fare math and progression are unchanged. See the v0.8 tables in docs/CONTENT.md for density, vehicle styles, wave cues and script keys. Read audio from `entry.city.audio` and car styling from `entry.traffic`. Use the rider from the selected map for each stop. Older bundles can omit the new fields.

## Proposed first test batch for Lando

Wait for Taylor’s approval before spending credits. No media generated or credits spent. Use the exact resolved strings from src/content/polish.js and the local rider data. For a small Kite Bay sample, import `maps` from src/content/index.js and select the following inputs.

```js
const bay = maps.find(m => m.id === 'kiteBay')
const { music, stingers } = bay.city.audio
const rider = bay.passengers.find(p => p.tier === 'red')
const sample = {
  musicPrompt: music.prompt,
  soundPrompt: stingers.pickup.prompt,
  direction: rider.direction,
  scripts: rider.voice
}
```

Use Suno for the music prompt and ElevenLabs for the pickup sound and five separate spoken clips. Keep direction out of the spoken text. Check the loop seam, meter click and speech clarity together before expanding to more riders or maps. For a separate Higgsfield test, propose one unbranded rider wave reference sheet showing the five poses in tier order, with a consistent camera and silhouette.

# v0.7 Tokyo handoff

Title order is `florence`, `kiteBay`, `lasVegas`, `tokyo`. All four start open. Unlocks remain additive. Legacy exports still target Kite Bay. Use the selected bundle’s bound validators and fare generator. Tokyo shares fare math, party composition, tiers, tips, combo, license ladder and saved progression.

Use `city.arrow.style === 'tokyo'` for the Tokyo preset with the shipped arrow-tokyo model. Read haze from `city.visual.fog`. Check white billboard text and fare rings under rain and night lighting in play. Automated contrast checks cover raw colors. The first five destinations mark the flat central boulevard from electronics to shopping. Pickup names are display metadata. IDs remain local to the map.

The grid and venue names are original. Later ask Taylor for the Unreal route export with units and axes, landmark and pickup anchors, wet street lighting references and cleared skyline meshes. The browser layout runs independently of those files.

# v0.6 Las Vegas handoff

Use the third entry in `maps` from src/content/index.js, ID `lasVegas`, display name Las Vegas. Title order stays Florence, Kite Bay, Las Vegas. All three start open. Legacy exports still target Kite Bay. Use the selected bundle’s bound fare functions. Party composition, leg lengths, tiers, tips and progression are unchanged.

For night lighting select by `lasVegas` or `city.arrow.style === 'neon'`. The existing `arrowThemes.vegas` resolves to arrow-neon. Use `city.visual` for sky, fog, sun, road, sidewalk, accent, buildingPalette and signPalette. No extra lighting keys. The flat Strip runs along x = 0 from z = −800 to +800 with the first five billboard stops at 400 m intervals. Keep white sign lettering and colored rings legible after lighting.

The layout and venue names are original. Later pull Taylor’s Unreal Vegas road coordinates, scale and axes, pickup and landmark anchors, night lighting references and any cleared skyline meshes from his PC. Keep public signs fictional. The shipped neon arrow works independently of those assets.

# v0.5 career handoff

Import `licenseRanks`, `cabColors`, `resultsCopy`, `validateProgression` from src/content/index.js. Take the last rank meeting ALL inclusive career minima. Rank rows are `{id,name,shifts,earningsCents,deliveries,flavor,rankUp}`. Count completed fares, one per party. Paint rows are `{id,name,color,rankId}` with CSS hex color. Unlock through the current rank, default to cabColors[0] (yellow). Save paint ID. All maps start open. Use the earned rank's rankUp on promotion and resultsCopy.nearMiss or resultsCopy.nextRank (replace {rank} with next name), or resultsCopy.maxRank at the top. Keep license(totalCents) for shift grades.

# v0.4 map selection

Import `maps` from src/content/index.js. It is an array of complete content bundles in title order, IDs `florence`, `kiteBay`. Display `entry.city.name`. Pass the selected entry through the usual gateway checks and use its bound `generateFares` for every batch. Top-level exports still play Kite Bay. Treat a module without maps as one playable bundle, including the built-in fallback.

# v0.3 graphics handoff

Kite Bay uses arrowThemes.kiteBay, coastal city.visual colors and 30 ID-stable passenger looks. The first five fictional destination names double as billboard copy. Generic shop text and the shared fare-marker remain engine-owned. Florence, Vegas and Tokyo presets select shipped arrows by style. See [visual content](docs/CONTENT.md#visual-content) for defaults and validation.

Run tests/visuals.test.mjs for authoring errors, presets, roster variety and palette checks before lighting. The v0.2 gameplay contract continues below.

# v0.2 engine handoff

Import through the existing gateway. `generateFares(random)` now includes groups by default. Pass `{ groups: false }` as the second argument for a singles-only mode. Each batch keeps 30 pickup rings and six fares per tier.

- Read `fare.quote.stops.length` in Shift for initial size. Track a zero-based stop index separately. Each ordered stop resolves passengerId and destinationId through the usual arrays. Refresh rider, goal, HUD and arrow after each intermediate stop. Keep the original quote, countdown and chain. Only the final stop calls settle, increments delivered and allows restocking. Timeout forfeits everything.
- Pass `quote.stops.length - index` to stunt as argument three. Existing jump means airtime. Add speed once per continuous rules.speedSeconds at or above rules.speedMps, clearing progress below threshold, on collision or fare change. Include speed in REFILL (zero is fine) to avoid NaN. Collision clears combo only. Dedicated boost and drift buttons only, no flicks or shifting.
- Group names are on quote.groupName. Color and radius still come from tiers. Group base and timer already cover all legs. Only tips scale with current headcount.
- Check the built-in fallback separately. It lives in engine ownership. See [content guide](docs/CONTENT.md) for tuning and examples.
