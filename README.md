# FARE FRENZY

Arcade taxi driving in the browser. Pick people up, follow the arrow, drift and jump your way there, and get paid before the clock runs out. No install, no build step.

**Version 0.2.0**, a driveable greybox with fare classes and group fares. Handling comes first, graphics later.

![Drifting through Kite Bay](docs/fare-frenzy-v02-drift-tips.png)

## Play

    python3 -m http.server 8000

Then open http://localhost:8000.

- **START SHIFT:** 60 seconds on the clock. Stop inside a coloured ring to pick someone up (the colour is the fare: red is short and cheap, green is far and pays most), then follow the arrow and stop inside the zone. Speedy adds 5 seconds, Normal adds 2.
- **GROUPS:** two to four people, several stops, one clock. Tips count for everyone aboard, and nothing is paid until the last stop.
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

Drifts, jumps and close calls refill boost, and pay tips when someone is aboard. So does staying fast, without the boost. Each one in a row pays more. A hard crash resets the combo.

## For developers

[ENGINE-NOTES.md](ENGINE-NOTES.md) covers the engine and tuning, [docs/CONTENT.md](docs/CONTENT.md) covers passengers, fares and the city.
