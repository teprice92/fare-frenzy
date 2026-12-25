# v0.2 engine handoff

Import through the existing gateway. `generateFares(random)` now includes groups by default. Pass `{ groups: false }` as the second argument for a singles-only mode. Each batch keeps 30 pickup rings and six fares per tier.

- Read `fare.quote.stops.length` in Shift for initial size. Track a zero-based stop index separately. Each ordered stop resolves passengerId and destinationId through the usual arrays. Refresh rider, goal, HUD and arrow after each intermediate stop. Keep the original quote, countdown and chain. Only the final stop calls settle, increments delivered and allows restocking. Timeout forfeits everything.
- Pass `quote.stops.length - index` to stunt as argument three. Existing jump means airtime. Add speed once per continuous rules.speedSeconds at or above rules.speedMps, clearing progress below threshold, on collision or fare change. Include speed in REFILL (zero is fine) to avoid NaN. Collision clears combo only. Dedicated boost and drift buttons only, no flicks or shifting.
- Group names are on quote.groupName. Color and radius still come from tiers. Group base and timer already cover all legs. Only tips scale with current headcount.
- Check the built-in fallback separately. It lives in engine ownership. See [content guide](docs/CONTENT.md) for tuning and examples.
