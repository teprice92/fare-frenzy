# v0.5 career handoff

Import `licenseRanks`, `cabColors`, `resultsCopy`, `validateProgression` from src/content/index.js. Take the last rank meeting ALL inclusive career minima. Rank rows are `{id,name,shifts,earningsCents,deliveries,flavor,rankUp}`. Count completed fares, one per party. Paint rows are `{id,name,color,rankId}` with CSS hex color. Unlock through the current rank, default to cabColors[0] (yellow). Save paint ID. Both maps start open. Use the earned rank's rankUp on promotion and resultsCopy.nearMiss or resultsCopy.nextRank (replace {rank} with next name), or resultsCopy.maxRank at the top. Keep license(totalCents) for shift grades.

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
