# Models from Taylor's PC

For Lando. All 16 are in since 2026-12-25, and each has been looked at. This page is for doing it again: put the files in a folder, run one command, look at the result. Whenever a model is missing or broken, the shapes made in code are used.

## The 16 files

From `C:\Users\tepri\UnrealProjects\RoadRageRemix\Saved` (find them by name; the subfolder was not in the inventory).

| # | File | For | Triangles, from about → to | Text shipped, about |
|---|---|---|---|---|
| 1 | `SM_Cab_Cruiser.glb` | Bram | 30k → 12–13k | 0.8–0.9 MB |
| 2 | `SM_Cab_4x4.glb` | Tansy | 30k → 12–13k | 0.8–0.9 MB |
| 3 | `SM_Cab_Kei.glb` | Orris | 120k → 12–13k | 0.8–0.9 MB |
| 4 | `SM_Cab_Convertible.glb` | Velva | 30k → 12–13k | 0.8–0.9 MB |
| 5 | `SM_Cab_Van.glb` | Kip | 30k → 12–13k | 0.8–0.9 MB |
| 6 | `SM_Cab_Hatch.glb` | Nori | 120k → 12–13k | 0.8–0.9 MB |
| 7 | `SM_Cab_EV.glb` | Suzu | 120k → 12–13k | 0.8–0.9 MB |
| 8 | `SK_Pax_Prospector.glb` | Florence | → 3.5–4.4k | 0.37–0.44 MB |
| 9 | `SK_Pax_Tourist.glb` | Florence, Kite Bay | → 3.5–4.4k | 0.37–0.44 MB |
| 10 | `SK_Pax_Business.glb` | Florence, Kite Bay | → 3.5–4.4k | 0.37–0.44 MB |
| 11 | `SK_Pax_Showgirl.glb` | Las Vegas | → 3.5–4.4k | 0.37–0.44 MB |
| 12 | `SK_Pax_Crooner.glb` | Las Vegas, Kite Bay | → 3.5–4.4k | 0.37–0.44 MB |
| 13 | `SK_Pax_HighRoller.glb` | Las Vegas | → 3.5–4.4k | 0.37–0.44 MB |
| 14 | `SK_Pax_Gamer.glb` | Tokyo, Kite Bay | → 3.5–4.4k | 0.37–0.44 MB |
| 15 | `SK_Pax_Salaryman.glb` | Tokyo | → 3.5–4.4k | 0.37–0.44 MB |
| 16 | `SK_Pax_Madam.glb` | Tokyo, Kite Bay | → 3.5–4.4k | 0.37–0.44 MB |

- **Not needed:** `SM_Cab_Yellow` (already in, it is Pippa's), Lowrider, Muscle, Limo and Sedan (no driver has one), and all of `CabSplit`: the tool cuts the wheels off itself, and split wheels have lost their place on the car.
- **Take the whole, textured version** of each. If a name turns up twice, take the textured one, then the newest. A model without its picture is refused.
- **People need their skeleton:** the `SK_` file, not a static copy. Animations are not used; the game has its own.
- If time is short: 2, 9, 10 and 8 make one complete Florence shift.

The "from" counts are from the PC project guide (Florence and Las Vegas cabs about 30k, Tokyo ones about 120k). "To" and sizes are what came out. Limits are enforced: 0.9 MB per cab, 0.45 MB per person. **All 16 come to about 9 MB of text**, on top of 2.6 MB of models today. A player downloads one cab and the three people of a map (five on Kite Bay), about 2 MB, not all of it.

## Put them in

    python3 -I tools/import-models.py <folder> --dry     # says what it found, writes nothing
    python3 -I tools/import-models.py <folder>
    python3 -I tools/import-models.py --remove cab-kei   # takes one out again; the game goes back to its own

Needs numpy, Pillow and node. Keep the originals out of the repo: the text files in `assets/models/` are what ships. The tool also lists each model with its measurements in `assets/models/index.json`, and the game only asks for what is listed there. No code changes.

## Then look at each one

The tool finds wheels, windows, body colour, roof and doors by itself. On the yellow cab it lands within 5 cm of what was tuned by hand. The seven others all needed corrections. They go in `tools/models.json` under the model's name; run the tool again. `--only cab-kei` does one.

| Look at | If wrong, set |
|---|---|
| **Real brands, badges, taxi authority marks, garbled lettering.** The yellow cab had some, and the repo is public | `"wipe": [{ "at": [x, y, z], "size": [w, h, d], "color": "#rrggbb" }]`, boxes to paint over; without a colour, the body colour |
| Drives backwards or sideways | `"front"`: the model axis the bonnet points along (`-x` is the default) |
| Wheels wobble, or leave pieces behind (steer or hide them to see: a leftover lines up with the wheel) | `"wheels": { "axle": [front, rear], "radius": [front, rear] }`; with `"painted": true` if the rims have the body's colour |
| A wheel has a bite out of it when it turns | `"half": true`: the arch hid its top, so the lower half is used twice |
| Wheels look like polygons | `"wheel"`: triangles for each, 700 if left out |
| Can't see in, or holes in the body | `"windows": [low, high]`, or `null` for closed |
| The glass is painted in a light colour | `"glass": [{ "at", "size", "value": [low, high], "tint": [low, high] }]`: which paint in the box is glass, by brightness (0-255) and how strong its colour is (0-1) |
| Its own sign or a stray sheet is in the way | `"cut": [{ "at", "size", "over": m² }]` takes it out; `over` spares faces smaller than that |
| House colour looks wrong, or "NO BODY COLOUR FOUND" | `"paint"`: the model's own body colour |
| White cab, or red lamps change with the red body | `"dye": { "color": "#3f8cff", "from": "#rrggbb", "keep": [boxes] }`: gives the body a colour nothing else has. Without `from` it dyes what is white. `"grey": [boxes]` takes colour out |
| Sign floats or sinks | `"sign": [height, forward, depth]` |
| Door plate off the door | `"door": [forward, height, size]` |
| People too high or low, or too far forward | `"seat"`: metres up or down; `"back"`: metres towards the boot |
| Heads through the roof | `"room"`: height of the ceiling |
| Dash through the bonnet | `"dash"`: how far forward it may reach |
| One bench, or riders in the bed | `"seats": [[x, y, z], [x, y, z, true]]`, `true` where there is no roof |
| Head or brake lights beside the lamps | `"lamps": { "tail": [x, height, width, height of the light, z], "head": [x, height, z] }` |
| Too long or short | `"length"` |
| Want the driver's roof or tail piece too (life ring, smoke stacks) | `"piece": true`. Off, because it was made for the coded bodies |
| "no joint found" on a person | `"bones": { "armL": "name in the file" }` |

Metres; the nose is +z, the car's left is +x, tyres stand on y = 0. White, grey or black cabs can't be resprayed unless they are dyed first. The tool warns about that. A dyed cab shows its dye with `?cab=` and no driver; in play the driver's colour covers it.

## Who drives what

The choice is content (`cab.model` in `src/content/drivers.js`). House colours, licence paints, roof sign and door plates go on the model, so it stays that driver's cab.

| Driver | Model | Until then, or if it fails |
|---|---|---|
| Pippa | Yellow, already in | coded sedan |
| Bram | Cruiser | coded wagon |
| Tansy | 4x4 | coded pickup |
| Orris | Kei | coded compact |
| Velva | Convertible, open top | coded coupe |
| Kip | Van | coded van |
| Nori | Hatch | coded hatchback |
| Suzu | EV | coded sedan |
| Taylor | Convertible, as the Pride Ride | coded coupe, same flag |
| Marshall | 4x4, as the Tactical Taxi | coded wagon, same camouflage and box |

The flag on the Pride Ride and the camouflage on the Tactical Taxi are not textures: `pride.js` and `stealth.js` colour the model's painted texels by where they are on the cab, so no second cab file is needed and seams, chrome and glass stay as they were.

**The cabbies themselves.** All ten have models of their own, eight since 2026-12-30, Taylor and Marshall since 2026-12-31: `model: 'Bram'` in `src/content/drivers.js`, slot `driver-bram`. They wear them on the driver screen, in the portraits and at the wheel. The ones made in code are still there and drive until the file is in, or if it fails. Making more in Higgsfield costs credits: ask Taylor first.

Sources are in `~/workspace/fare-frenzy-higgsfield/` (jobs, credits and faults in `NOTES.md` there): `pippa-tripo-rigged.glb`, and `<name>-tripo-fitted.glb` for the other nine. To build one again, copy it to a folder as `SK_Driver_<Name>.glb` and run the tool on that folder.

**Skeletons: turn the model to face +z before paying for rigging.** Higgsfield's 3D Rigging takes +z for the front, and Tripo's files face +x. Given one as it comes, it puts the arms through the chest and back, and says nothing. The tell is the tool's line "arms rest N degrees from hanging": about 35 is right for this pose, under 15 is sideways. The other nine were fitted with Pippa's skeleton instead, which is free and works because all ten share one build and one pose:

    python3 -I tools/rig-like.py pippa-tripo-rigged.glb bram-tripo.glb bram-tripo-fitted.glb --head=-.14,.14,1.2,1.4,.07,.4
    python3 -I tools/rig-like.py pippa-tripo-rigged.glb tansy-tripo.glb tansy-tripo-fitted.glb --hair '#6f2018'

`--head` is a box in which everything belongs to the head (Bram's beard); `--hair` is the colour of hair that falls over the back (Tansy; Velva is `#e0458f`). Orris, Kip, Nori, Suzu, Taylor and Marshall need neither.

People have a few corrections of their own in `tools/models.json`, in metres after scaling, facing +z. `keep` round the whole face matters most: without it spectacles turn into octagons and an eye can lose a corner.

| Look at | Set |
|---|---|
| Too tall or short | `"height"` |
| Sits too low or high in the cab | `"hip"`: height of the hip that goes on the seat. Hers is 0.92; the rig had it higher above the legs than ours |
| Dingy teeth | `"whiten": [{ "at", "size", "smile", "value": [low, high], "tint": [low, high], "color" }]`: a box over the teeth, bent up at the corners by `smile`. Only light paint with little colour changes |
| Mouth or another small part torn by thinning out | `"keep": [{ "at", "size" }]`: no corners are lost there |
| Shoulders fold to a point when the arms go up | `"firm": 4`: corners shared by chest and arm lean to one of them |

## Who rides where

Also content (`passengerModels` in `src/content/models.js`).

| Rider | Florence | Kite Bay | Las Vegas | Tokyo |
|---|---|---|---|---|
| hurried (red) | Business | Business | HighRoller | Salaryman |
| performer (orange) | Tourist | Crooner | Showgirl | Gamer |
| observer (yellow) | Prospector | Tourist | Crooner | Madam |
| daredevil (light green) | Prospector | Gamer | Showgirl | Gamer |
| regular (green) | Tourist | Madam | HighRoller | Salaryman |

Thirty riders share three bodies per map (five on Kite Bay), so lookalikes will wait at different corners. Names, lines and voices still differ. People walking the sidewalks stay as they are: they are drawn as one crowd.

## If something fails

- **Not listed:** never requested, coded shape used.
- **Listed, but missing, corrupt or without a joint the game needs:** a warning in the console, coded shape used.
- **Slow to load:** riders start in the coded shape and change when the model arrives.
- **The tool can't make sense of a file:** it says why, skips it, goes on with the rest and exits with an error.

All of it is looks only. Handling, collisions, clocks and pay never see a model.
