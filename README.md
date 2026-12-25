# FARE FRENZY

Arcade taxi driving in the browser. Pick people up, follow the arrow, drift and jump your way there, and get paid before the clock runs out. No install, no build step.

**Version 0.1.1**, the first driveable greybox, tuned after its first playtest. Handling comes first, graphics later.

![Drifting through Kite Bay](docs/fare-frenzy-v01-drift.png)

## Play

    python3 -m http.server 8000

Then open http://localhost:8000.

- **START SHIFT:** 60 seconds on the clock. Stop inside a coloured ring to pick someone up (red is a short trip, green is far), then stop inside the green zone. Speedy adds 5 seconds, Normal adds 2.
- **FREE DRIVE:** no clocks, for learning the car and the streets.
- **CAB:** choose the cab model with left and right.

## Controls

| | Keyboard | Gamepad |
|---|---|---|
| Gas / brake, reverse | W S or up / down | RT / LT |
| Steer | A D or left / right | Left stick |
| Drift | Brake while steering, or Space | LT while steering, or B |
| Boost | Shift | X or RB |
| Hop | E | A or LB |
| Back to the road | R | View |
| Pause / mute / fullscreen | Esc / M / F | Menu |

Touch controls appear on phones and tablets.

Drifts, jumps and close calls refill boost, and pay tips when someone is aboard. Each one in a row pays more. Hitting a car resets the combo.

## For developers

[ENGINE-NOTES.md](ENGINE-NOTES.md) covers the engine and tuning, [docs/CONTENT.md](docs/CONTENT.md) covers passengers, fares and the city.
