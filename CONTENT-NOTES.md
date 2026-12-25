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
