# Taylor's design notes — Fare Frenzy

Read this before building. These are Taylor's own directions, Dec 24, 2026.

- **NO flick/shifter system.** Taylor hates the Crazy Taxi 3 flick system for extra boost. Modern controls only: natural drifting (steering + brake at speed) and/or a dedicated boost button and drift/handbrake button. No weird button-click sequences.
- **Custom arrow designs per map.** In Taylor's earlier PC version, each map had its own custom destination-arrow design. Keep that: the guidance arrow's look should be per-map themed/customizable in content data, not one hard-coded arrow for the whole game. His original arrow designs are among the assets on his gaming PC to be pulled later — make the arrow style data-driven so those designs can drop in.
- **Assets coming from Taylor's PC:** 3D car models (Higgsfield), animations, OpenStreetMap-plotted maps, custom per-map arrow designs. Build placeholders that are swappable; do not hard-code around the placeholder taxi/city.
- **Version badge:** every build shows its version on the title screen (Taylor requirement from STORMWAKE).
- **Ship only on Taylor's word.** No commits/pushes without his explicit go.

## Playtest feedback — v0.1 (Dec 24, 2026)
- Driving is okay overall.
- Car bounces as it gets fast — needs fixing (suspension/vertical damping at speed).
- Car tilts weird when turning — body roll feels wrong.
- Drifting feels good — do not change drift feel.
- Passengers too spaced out / not enough of them to pick up — denser pickup spots / more active fares.
