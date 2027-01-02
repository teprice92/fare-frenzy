# FARE FRENZY

Arcade taxi driving in the browser. Pick people up, follow the arrow, drift and jump your way there, and get paid before the clock runs out. No install, no build step.

**Version 0.15.0**: San Francisco, a fifth map. Streets so steep that the cab leaves the ground at the top, a street of hairpins with a shortcut down the middle, an orange bridge you can drive across, cable cars that won't wait for you, and fog coming in off the bay.

![Over the top of a hill in San Francisco](docs/fare-frenzy-v015-hill-launch.png)

![Twelve places to go in San Francisco](docs/fare-frenzy-v015-landmarks.png)
**Not released yet**: two new cabbies, Taylor and Marshall, ten in all, each with a cab to match. Taylor has the Pride Ride, a rainbow convertible with a flag for a roof sign and a mirror ball on top. Marshall has the Tactical Taxi, a camouflaged 4x4 with a cardboard box on the roof and a red "!" over it.

**Version 0.14.0**: twelve landmarks on every map, each with its own forecourt, flags and a crowd that cheers when you deliver someone; people who come out of them and want a cab; and a 3D model for each of the eight cabbies.

**Version 0.13.0**: landmarks you can steer by and get fares to, seven or eight on each map; signed stunt ramps, rooftop runs, garage spirals and flyovers; and pits, canals and a pier to misjudge.

**Version 0.12.0**: every pickup puts the time its trip needs on the shift clock, and drivers, riders and people on the street have proper bodies.

**Version 0.11.0**: clearer menus, an arrow that lies flat and points where to go, and a shift clock that fast driving can really stretch.

**Version 0.10.0**: cabbies who talk back. Each of the eight has something to say to whoever gets in, at a close call and at the end of a shift. All eight cabs and their riders are now real 3D models. Drivers and cabs all drive and pay the same, so choose the one you like.

![Pippa answers a rider](docs/fare-frenzy-v10-caption.png)

![Velva signs off](docs/fare-frenzy-v10-signoff.png)

![Picking a cabbie](docs/fare-frenzy-v09-select.png)

![Title screen with the four maps](docs/fare-frenzy-v08-title.png)

![Riders in the back during a drift](docs/fare-frenzy-v08-riders-florence.png)

![A fare down the boulevard in Tokyo](docs/fare-frenzy-v07-tokyo-ride.png)

![A fare down the boulevard in Las Vegas](docs/fare-frenzy-v06-vegas-ride.png)

![A new license at the end of a shift](docs/fare-frenzy-v05-rank-up.png)

![Drifting in Florence](docs/fare-frenzy-v04-florence-drift.png)

## Play

    python3 -m http.server 8000

Then open http://localhost:8000.

- **DRIVER:** START SHIFT and FREE DRIVE both ask who is driving. Left and right to choose, Enter to go. Your last pick is remembered.
- **START SHIFT:** 60 seconds on the clock. Stop inside a coloured ring to pick someone up (the colour is the fare: red is short and cheap, green is far and pays most), then follow the arrow and stop inside the zone. Every pickup adds the time the trip needs at a good pace: about 7 seconds for 200 m, 30 for a kilometre. Drive faster and you keep the difference. The drop-off adds a bonus: Speedy 5 seconds, Normal 2, Slow none. Each fare you take makes the next pickup 4% tighter, down to half, so every shift ends. The bar on the fare card shows what stopping now would add.
- **LANDMARKS:** most fares end at one. The card shows its name and shape in its own colour; stop on the painted ring at its corner.
- **JUMPS:** orange chevrons, cones and a banner mark a ramp. Air pays tips. Miss, and a pit has a ramp out, while water costs you a second or two before you are put back on the road.
- **GROUPS:** two to four people, several stops, one clock. Tips count for everyone aboard, and nothing is paid until the last stop.
- **FREE DRIVE:** no clocks, for learning the car and the streets.
- **MAP:** Florence, Kite Bay, Las Vegas, Tokyo or San Francisco. Click a picture, or use left and right.
- **LICENSE:** shifts, earnings and deliveries from every finished shift count towards the next one. Progress is saved in your browser.
- **GARAGE:** paint each driver's cab in any colour you have opened, or put it back in its house colors. All five maps are open from the start.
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

In full screen, browsers keep Esc for leaving it: P pauses. The button is not shown where full screen isn't available, such as Safari on iPhone.

Touch controls appear on phones and tablets: slide the left thumb to steer; BOOST and DRIFT keep the gas on.

Drifts, jumps and close calls refill boost, and pay tips when someone is aboard. So does staying fast, without the boost. Each one in a row pays more. A hard crash resets the combo.

## For developers

[ENGINE-NOTES.md](ENGINE-NOTES.md) covers the engine and tuning, [docs/CONTENT.md](docs/CONTENT.md) covers passengers, fares and the city, [docs/AUDIO-ASSETS.md](docs/AUDIO-ASSETS.md) lists the sounds to record, [docs/DRIVER-VOICES.md](docs/DRIVER-VOICES.md) the cabbies' lines, and [docs/MODEL-ASSETS.md](docs/MODEL-ASSETS.md) the 3D models to bring over.
