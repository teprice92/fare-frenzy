# FARE FRENZY

Arcade taxi driving in the browser. Pick people up, follow the arrow, drift and jump your way there, and get paid before the clock runs out. No install, no build step.

**Version 0.8.0**: polish everywhere. Riders wave you down, climb in and brace in the corners, there is a driver at the wheel, traffic stops at the lights and signals its turns, and there is a new sound system with volume controls.

![Title screen with the four maps](docs/fare-frenzy-v08-title.png)

![Riders in the back during a drift](docs/fare-frenzy-v08-riders-florence.png)

![A fare down the boulevard in Tokyo](docs/fare-frenzy-v07-tokyo-ride.png)

![A fare down the boulevard in Las Vegas](docs/fare-frenzy-v06-vegas-ride.png)

![A new license at the end of a shift](docs/fare-frenzy-v05-rank-up.png)

![Drifting in Florence](docs/fare-frenzy-v04-florence-drift.png)

## Play

    python3 -m http.server 8000

Then open http://localhost:8000.

- **START SHIFT:** 60 seconds on the clock. Stop inside a coloured ring to pick someone up (the colour is the fare: red is short and cheap, green is far and pays most), then follow the arrow and stop inside the zone. Picking someone up adds 2 to 4 seconds, more for longer fares. On drop-off, Speedy adds 5 seconds, Normal adds 2.
- **GROUPS:** two to four people, several stops, one clock. Tips count for everyone aboard, and nothing is paid until the last stop.
- **FREE DRIVE:** no clocks, for learning the car and the streets.
- **MAP:** Florence, Kite Bay, Las Vegas or Tokyo. Click a picture, or use left and right.
- **LICENSE:** shifts, earnings and deliveries from every finished shift count towards the next one. Progress is saved in your browser.
- **GARAGE:** paint the cab in any colour you have opened, or look at the ones still locked. All four maps are open from the start.
- **SOUND:** levels for music, effects and voices, and rumble on or off. Music and voices are still to come.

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

Touch controls appear on phones and tablets: slide the left thumb to steer; BOOST and DRIFT keep the gas on.

Drifts, jumps and close calls refill boost, and pay tips when someone is aboard. So does staying fast, without the boost. Each one in a row pays more. A hard crash resets the combo.

## For developers

[ENGINE-NOTES.md](ENGINE-NOTES.md) covers the engine and tuning, [docs/CONTENT.md](docs/CONTENT.md) covers passengers, fares and the city, [docs/AUDIO-ASSETS.md](docs/AUDIO-ASSETS.md) lists the sounds to record.
