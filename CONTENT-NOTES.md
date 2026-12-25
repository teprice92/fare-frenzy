# Content handoff

Import named exports from `./content/index.js` in src/main.js. See [the authoring guide](docs/CONTENT.md) for the example and field definitions. No engine changes or dependencies.

- Kite Bay has 30 destinations, 39 pickup sites, two ramps, two diagonal shortcuts, traffic settings and a replaceable arrow style. Build the bidirectional 1.6 km grid from city.grid. Coordinates are meters, Y up.
- generateFares() creates 30 single fares per run. Resolve pickupId against pickups and stops[0] against passengers and destinations by ID. Look up fare.tier in tiers for color and radius. validateFare also accepts ordered parties of 2–4.
- Engine owns input, event detection, clocks, waiting list and banking. Use natural steering/brake drift and dedicated boost and drift buttons only. Pass stunt results forward, settle once, then use license on banked cents at run end.
- Run node --test for schema, fare math, tier boundaries, randomized runs and group checks.

## Open playtest questions

Can drivers reliably stop on the steepest streets and land both ramps with the engine's gravity? Does the 60-second clock give enough time to find a second fare? Check attainable license grades against actual stunt frequency, especially the uncapped combo and finite roster. Pricing, timer scaling, thresholds for delivery ratings and traffic density are starting estimates. Engine integration and driving feel still need a browser pass.
