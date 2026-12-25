# Fare Frenzy (project folder RoadRageRemix) — project guide for Claude

**Fare Frenzy** (renamed from Road Rage Remix, Oct 2026; folder / .uproject / exe keep the old name) — a hobby Crazy Taxi / Simpsons Road Rage style arcade taxi game in **Unreal Engine 5.8.3**.
Built mostly with Blueprints that are **generated from Python** and pasted into the editor,
plus Unreal editor Python for assets, levels and packaging.

The owner (Taylor) plays builds and gives feedback. He likes screenshots of changes and wants
to learn along the way, so explain what you did in plain terms.

## Hard rules
- **Real places, landmarks and brands are OK** (owner, 2026-10-25: personal hobby game, not for sale) — e.g. Tokyo
  Station, Tokyo Tower, konbini/vending-machine brands. If builds are ever shared publicly, brand logos are what to swap.
  Still **no real people** (e.g. Vinnie is a generic lounge valet, not an Elvis impersonation). The Vegas casinos were
  made as original designs before this changed.
- Asset sources: Higgsfield (images, image→3D GLB, rigged characters), ElevenLabs (voices),
  the owner's own music (Suno), Fab.
- Project path on the owner's PC: `C:/Users/tepri/UnrealProjects/RoadRageRemix`.

## Cities
| City | Level | Status |
|---|---|---|
| Florence, AZ | `/Game/Maps/Florence/L_Florence` | done (day, Old West / mining town) |
| Las Vegas | `/Game/Maps/Vegas/L_Vegas` | done (night, neon Strip built from OpenStreetMap) |
| Tokyo | `/Game/Maps/Tokyo/L_Tokyo` | in progress (rainy night, Akihabara → Ginza from OSM; see `Scripts/tokyo/README.md`) |
| Kyoto, Theme Park FL | — | "Coming soon"; home-screen art already exists |

Main menu level: `/Game/Maps/L_MainMenu`. Every city level must be in `+MapsToCook` in `Config/DefaultGame.ini`.

## How the editor is driven
- `Scripts/rrr_agent.py` autostarts in the editor and runs every new `Scripts/cmds/cNNN.py` once,
  writing stdout/tracebacks to `cNNN.out.txt`. Files that already exist at editor startup are ignored.
  **Always use a new, higher number** (last used ≈ c935). Write them without a UTF-8 BOM (PowerShell `Set-Content -Encoding utf8` adds one and the script fails). The ~600 old scripts are a useful history of how
  everything was built — grep them.
- Several scripts committed at once can run in the same tick. Anything that renders (screenshots)
  should be its own script, run on its own.
- `set_editor_property` on BP variables works on the **CDO**, not on live PIE instances.
  To call BP events from Python in PIE: `hud.call_method("RRR_Unlock")`.
- Saving assets returns False while PIE is running — end PIE first
  (`LevelEditorSubsystem.editor_request_end_play()`).
- In-game screenshots: `execute_console_command(world, "HighResShot 1600x900 filename=NAME")` →
  `Saved/Screenshots/WindowsEditor/NAME.png`. That only fires in PIE / a rendering viewport.
- **Preferred editor screenshots: `cmds/capshot.py`** — `capshot(name, loc, rot, fov)` renders a SceneCapture2D into a
  render target and writes `Saved/Screenshots/Capture/NAME.png` immediately (seconds, no viewport needed). Use it.
  **Never capture an actor in the same script that spawns it**: Nanite pages + texture mips haven't streamed yet, so it
  shows a faceted, pastel-smeared placeholder that looks like a broken model. Spawn in one script, run
  `r.Streaming.FullyLoadUsedTextures`, capture in the next (`c703`/`c704`). Cab body textures are Never Stream (`c707`).
- Older editor screenshots: `cmds/shotlib.py` (`shot(name, loc, rot)` renders through a camera actor). The PNG lands
  **minutes later** (Tokyo ~10 min with the editor in the background) and captures whatever level is loaded *then*, so
  don't queue a level switch until the file exists. A popup (e.g. the **Message Log** after an asset save) silently
  stalls these captures forever while scripts keep running.
- An unfocused editor throttles to ~3-8 fps ("Use Less CPU when in Background" in Editor Preferences → Performance).
  Switch it off for the session from Python (`c847`):
  `unreal.load_object(None,"/Script/UnrealEd.Default__EditorPerformanceSettings").set_editor_property("bThrottleCPUWhenNotForeground",False)`.
  **Do this before any PIE test**: when throttled, physics only advances ~1/30 s per frame, so the car drives in slow motion and
  every measurement is wrong.
- Imports pump Slate, so the agent can tick **inside** a long import: a later `cNNN` may run before the import
  script finishes. Make dependent scripts wait for the import's output (or rerun them).

### Level-building gotchas
- On `BP_RRR_Batch` (and any BP with SCS components), `set_static_mesh` re-runs the construction script and replaces
  the component — **re-fetch the component** before `set_material` / `add_instance` (c487 does; c617 didn't → c632).
- `InstancedStaticMeshComponent.get_instance_count()` from Python can read 0 on loaded levels even when the
  instances are there; trust traces / screenshots instead.
- `BP_RRR_Spots` spline: set `spline_has_been_edited` and `input_spline_points_to_construction_script` to True after
  `set_spline_points`, or the level reloads with the 2 default points at 0,0 (Vegas fares/drop-offs ended up inside a
  casino; fixed in c637/c638). `c638` also drops spots with a roof overhead / a wall within 3.5 m.
- Re-importing a **different** GLB over an existing one (`replace_existing`) keeps the old texture images → new UVs on the
  old atlas = scrambled "camo" paint. Import a new model version into a fresh folder (Tokyo cabs: `Split2`, c661).
- glTF imports get `M_GLTF` instances. Set params by **exact** name: `EmissiveFactor`, `MetallicFactor`, `EmissiveTexture`
  — a substring match also hits `EmissiveTexture_OffsetScale` / `_TilingMethod` and breaks the UVs (c668 → fixed c679).
  Meshy PBR maps mark random paint as metal → `MetallicFactor` 0. At night the auto-exposure blows emissive up a lot:
  daylight-baked textures only want ~0.02 emissive to stay readable (c681).

- **Batches set to `cast_shadow=False` come back EMPTY after a level reload** (both city builds did it for every neon /
  sign / screen / road-mark / far batch — Tokyo lost 75k instances, Vegas all its neon). Refilled by `c711` (Tokyo) and
  `c715` (Vegas) — same layout + seed, only empty batches; verified to survive save + reload. Don't touch
  `cast_shadow` on `BP_RRR_Batch` components; check `get_instance_count()` after a reload when building levels.
- Tripo (`tripo_h3_1_image_to_3d`, 18 credits) gives the best textures for buildings but **4K maps** → texture pool
  overflow; cap `max_texture_size` (c725). Its models come out facing **+X** in Unreal.
- Night readability for imported (daylight-baked) models: emissive glow only ~0.006–0.015, and **floodlight them**
  (coloured uplights on the street face, no shadows). That is what makes them stand out (c734/c749).

## Tokyo assets (c718–c749)
18 Tripo models from `Scripts/tokyo/assets/` concepts (job ids in `jobs3d.txt`) → `/Game/Tokyo/Assets/<name>`.
Landmarks at real spots: Tokyo Station Marunouchi facade (`TK_Station`), Ginza 4-chome clock tower, Nihonbashi department
store, a Kanda shrine, Tokyo Tower on the skyline (outside the map). Repeated buildings (Akihabara megastore, game
centers, pachinko, sign-stacked zakkyo, Ginza luxury, konbini, izakaya) on ~190 OSM lots incl. a Chuo-dori frontage pass
(`c738`); street kit batches `TK_Kit_*` (1.8k utility poles with wires, signals, vending rows, bus stops, ramen carts).
Heights capped per type (`c745`). Lights in folder `Tokyo/AssetLights` (~460). Box windows dimmed to Glow×0.35 (`c747`).

## Vegas Strip casinos
Original resort designs (no real brands / landmark silhouettes — two concepts that looked like real resorts were dropped,
see `Scripts/vegas/casinos/rejected/`). Concepts + job ids in `Scripts/vegas/casinos/`, GLBs in `Saved/Vegas/Casinos/`,
assets `/Game/Vegas/Casinos/<name>` (8 resorts `c1..c8`, props `p1_Pylon p2_Fountain p3_Canopy p4_Dice`).
`c674` places them on the Strip's tower sites (entrance = model +Y, turned to the Strip; sized to stay 4 m clear of every
non-driveway road; designs dealt evenly) and removes the box towers under them; actors live in folder `Vegas/Casinos`.
After moving buildings, re-run the spots audit (`c676`) and the fare check (`c677`).
Night look: `c686` adds 5 coloured uplights per resort + a glow light per pylon (folder `Vegas/CasinoLights`, 156 movable,
no shadows) and sets resort self-glow to 0.08.

## Blueprint graphs are generated, not hand-edited
The big graphs (HUD and Menu) are generated as T3D text by Python, then pasted into the BP editor.
Toolkit is in `Scripts/tools/graphgen/`:
- `bpgen.py` — T3D node writer (`call`, `math`, `get`, `set_`, `branch`, `cevent`, `link`, `chain`…)
- `uikit.py` — Canvas UI helpers for DrawHUD (`text`, `tex`, `rect`, `lin(cW,cS,cH)` = W·cW + S·cS + H·cH,
  where S = screen height / 1080)
- **HUD** (`hud/`): entry point `p13_hud.py` (pulls in `p3_graph.py`, `p4_loop_part.py`, `hud_part.py`) →
  writes 3 parts `p20h_a.t3d` (55 nodes), `p20h_b.t3d` (99), `p20h_c.t3d` (964). Rename the output prefix in `p13_hud.py` for a new version.
- `t3dcheck.py` — run on generated `.t3d` files before pasting (broken / one-way links, data pins with two inputs).
- **Menu** (`menu/`): edit `menu_graph4_tmp.py` / `menu_drv4.py` / `menu_parts4.py`, then run
  `python3 p14edit.py && python3 menu_graph4.py` → one `p16_menu.t3d` (~1,933 nodes). Then run the importer (above).

### Putting a generated graph into the Blueprint: `t3dimport.py` (no more pasting)
UE 5.8 has a graph scripting API (`unreal.BlueprintGraphEditor`, `BlueprintGraphPin`). `Scripts/tools/graphgen/t3dimport.py` reads the
generated `.t3d` files and rebuilds the EventGraph with it: `import_graph(bp_path, [t3d files], save=True)` (see `cmds/c884.py`; HUD ~5 s,
menu ~3-25 s). It clears the graph (keeps the BeginPlay / DrawHUD event nodes), creates every node, wires, sets defaults, compiles and only
saves if everything checks out. Read its report - it must end `failures 0, ok=True`. Run it on a scratch duplicate first when the generator
changed a lot (`c861`). What it handles that the clipboard used to hide:
- Operators (`Add_DoubleDouble`, `Multiply_VectorFloat`...) are created as *promotable* nodes: wildcard pins that take the type of what is
  plugged in and settle on the same-type version with a hidden cast on the other pin. Harmless for int/float and vector x float, **wrong for
  colour x float** (cast gives alpha 1 → menu city names were solid black) → `FUNC_REWRITE` swaps `Multiply_LinearColorFloat` for
  `LinearColorLerp(transparent, colour, f)`. A literal on such a pin is fed through a `Make Literal` node. The importer checks every used pin's
  type and every operator's title against the generator and reports mismatches - add a rewrite rather than ignoring one.
- Wiring order matters for wildcards (typed sources first, struct before number); the importer does this.
- A node the generator gave exec pins but that is really pure (`FindNearestActor`) is bypassed (caller wired to follower) and listed.
- Re-adding a custom event while the old one still exists renames it (`RRR_X_0`) → it compiles between clearing and re-adding.
- Functions the paste found through redirects need an entry in `FUNC_ALIAS` (`GetGameTimeInSeconds` → `GetTimeSeconds`).
- New HUD/menu variables still have to be added first (`BEL.add_member_variable`, see `c857`).

### Old paste procedure (fallback only)
1. A clip script (copy of `cmds/c258.py` with the t3d name and BP swapped) puts the t3d on the Windows
   clipboard and opens the BP editor.
2. HUD = `/Game/Common/BP_RRR_HUD`, menu = `/Game/Common/BP_RRR_MenuHUD`. In the event graph: click empty space,
   Ctrl+A, Delete, Ctrl+V (part A); then part B; then part C (wait ~25 s).
3. HUD part C shows a **"Fix Self Context Function References"** dialog for `RRR_Unlock` → leave "Do Nothing", Confirm.
   After compiling, `RRR_Unlock` errors "In use pin <Unnamed> no longer exists" → right-click that node →
   **Refresh Nodes** → compile again. Check `Set Run Over → RRR_Unlock` is still wired.
4. Compile, Ctrl+A, Ctrl+C, then run a copy of `cmds/c275.py` (counts nodes and saves).
   The HUD always counts one fewer than generated; that's normal.

### T3D gotchas learned the hard way
- A node with the wrong `MemberParent` class is **silently dropped** (e.g. `SetVectorParameterValueOnMaterials`
  belongs to `/Script/Engine.MeshComponent`).
- `DoesSaveGameExist` and `GetCurrentLevelName` are **impure** (need exec pins) — wired as pure they get pruned.
- Pure nodes re-evaluate when read. Read a value *before* you overwrite it (unlock message bug).
- Materials: use `MaterialExpressionCustom` HLSL; set `CustomInput` names with `set_editor_property("input_name", …)`;
  avoid ComponentMask (float2/float3 errors).
- A component's **override materials** survive `SetStaticMesh` — clear them if a mesh brings its own material.

## Arcade handling (c845–c887)
All 12 cabs share one tune, written by `tools/drive/tune.py` from the numbers in `tools/drive/arcade_params.py` (edit there, then
`apply(CABS, P(), save=True)` as in `c857`). Chaos vehicle data only: AWD, flat torque curve + 3 close gears with instant shifts, final drive
computed **per cab from its wheel radius** so every cab tops out at 175 km/h (the models' wheel radii run 30-50 cm; before this the Kei
was 1.4x faster than the Limo), steering lock that shrinks with speed, more grip at the rear than the front, traction control + ABS,
low centre of mass. Measured on the test pad (yellow cab, before → after): 0-100 km/h 4.1 → 2.4 s, top speed 233+ → 175, full-lock turn at
40 km/h radius 18.6 → 4.8 m, at 100 km/h 1.5 → 1.9 g, 175-0 in 43 m, lands flat off the big jump.
- **Crazy Drift** (HUD event `RRR_Arcade`, every 0.05 s, in `p13_hud.py`): handbrake held above 30 km/h → rear friction 7.5 → 1.2 and the
  velocity is turned toward the nose (15% per step, speed kept); for 0.6 s after release 35% per step, so it snaps straight. Handbrake
  torque is only 300 (it is a drift button, not a brake). 90 km/h + 1.2 s handbrake = 110° of rotation, exits at ~60 km/h, no spin.
  `GRIP_REAR` in `p13_hud.py` must match the rear `friction_force_multiplier` in `arcade_params.py`.
- **Measure, don't guess**: `tools/drive/drivetest.py` `run(tag, cab)` drives the cab in PIE on `/Game/Maps/TestTrack/L_TestTrack` with
  scripted inputs and writes `Saved/DriveTest/<tag>.json` (accel, braking, turn rate / radius / g, handbrake turn). ~50 s per run.
  `playtest.py` does a whole fare in a city level (teleport to the fare → pickup → landmark → pay-out) with screenshots;
  `menucheck.py` screenshots a menu screen and can press GO. Menu screens: 0 title, 1 main, 2 city, 3 how to play, 4 driver.
  HUD/menu variables can be read on the live PIE instance but not set ("cannot be edited on instances") - preset the CDO and put it back.

## Camera, riders, traffic, fare density (c890–c923)
- **Cab bodies are all scaled to one wheelbase**, so their heights run from 1.3 m (Lowrider) to 3 m (Kei). Anything placed "on a cab" must be
  computed per cab: `tools/cabs/cabfit.py` (`cabfit(apply=True, save=True)`) ray-casts each body mesh and sets
  - the chase camera: arm 500 + 0.9·roof height, raised above the roof, pitched 8° down, rotation lag 6 (was one shared camera 3.8 m back /
    1.5 m up with lag 2 - behind the Kei or the van you saw only the car);
  - the front (Tab) camera: on the roof, 6° down (it used to sit inside the tall bodies);
  - the riders: scaled and seated to fit **inside** closed cabs (they used to stand through the roof). Open cabs (`OPEN` = 4x4 bed,
    Convertible, Lowrider) keep their riders. Closed cabs have painted windows, so the rider is not visible there.
- **Inherited components (the cameras come from `BP_VehicleAdvPawnBase`)**: the subobject API returns the PARENT's template - editing it
  changes all cabs and is not saved with the cab (c895 → undone c910). Each cab's own override lives at
  `unreal.find_object(None, "/Game/Common/Cars/BP_Cab_X.BP_Cab_X_C:BackSpringArm_GEN_VARIABLE")` (same for `BackCamera`,
  `FrontSpringArm`, `FrontCamera`). The look-behind nodes in each cab graph set the camera rotation outright - they carry the 8° too.
  Template graph: look-around recentres at speed 6 (was 1: a nudge of the mouse left the view sideways for seconds).
- **HUD layout (`p20h`)**: keep the middle of the screen empty. The destination banner is in the top-right corner (long names shrink:
  scale = min(0.95, 11.2 / letters)) and the guide arrow floats at camera height + 60 cm (it reads the camera Z, so it works for every
  cab); both used to cover the road ahead. **Passenger portrait** + name under the cash panel while a fare is aboard: HUD vars `PaxAtlas`
  (`/Game/Common/UI/Dest/T_FF_PaxPortraits`, 3x3 grid, cell = `Passenger` index, built from the concept art by
  `tools/hudthumbs/build_pax.py Saved/pylibs`) and `PaxNames` (9 strings on the CDO, `c925`). PIL + numpy live in `Saved/pylibs`
  (`pip install --target`), not in the system Python.
- **Traffic**: `tools/city/traffic_routes2.py <Scripts> <city> <cars>` builds loops from the layout JSON (out in one lane, back in the
  other; Tokyo is left-hand) in three tiers - main roads ~1 car / 90 m of lane, next roads / 200 m, side streets / 300 m →
  `<city>_traffic2.json`; `tools/city/populate.py` spawns one `BP_RRR_Traffic` per car (Florence 146, Vegas 300, Tokyo 464; folder
  `<City>/Traffic`). A per-actor `Dist` does **not** survive the level save, so cars are spaced by starting each car's copy of the loop
  at a different point. (`tools/city/traffic_routes.py` is the original Florence generator - don't overwrite it.)
- **Traffic blueprint graph** is generated: `tools/graphgen/traffic/traffic_graph.py` → `traffic_v2.t3d` → `import_graph(...,
  native_self=("/Script/Engine.Actor",))` (`c926`). Per tick: farther than 300 m from the cab → tick 4x a second (and the mesh is not
  drawn out there), which is why 464 cars cost less than 212 did (Tokyo 16 → 13 ms/frame in PIE). **Knock-aside**: when the cab is about
  to touch (reach = car radius + 300 + 0.06 s of cab speed; first contact measured at 5.6-5.9 m between centres) the mesh becomes a 300 kg
  physics body thrown ahead and aside; it is put back on its route when the cab is 50 m away or after 12 s. Ramming at 135-143 km/h:
  before = down to 12 km/h, now no speed lost (`tools/drive/knocktest.py`). It must switch BEFORE contact - a kinematic body stops the cab dead.
- **Thin street furniture is drive-through**: `SM_UtilityPole`, `SM_StreetLamp`, Tokyo `p03_Pole`, `p04_Signal` have no simple collision and
  `CTF_USE_SIMPLE_AS_COMPLEX` (mesh assets only, no level edit, `c933`). Palms, cacti, vending machines, bus stops, carts are still solid.
- **Fares**: `populate.py` also duplicates existing fare actors onto the pickup spots furthest from other fares (labels `<PFX>_Fare_Xnn`):
  Florence 30, Vegas 50, Tokyo 64 (were 10 / 12 / 15).
- Checks: `tools/drive/camtest.py` (framing shots per cab; start in the open NE corner of the test pad - the hairpin wall is at x = -10400),
  `playtest.py` now also reports frame time and takes a shot behind the nearest traffic car. Don't pass a game-mode override to a
  city level you are about to save.

## Gameplay systems
- **Crazy Taxi rules** (HUD graph `p20h`, live): the guide arrow only shows while a fare is aboard. Waiting fares carry a
  trip class tag `TripShort` / `TripMedium` / `TripLong` (red / yellow / green) and the drop-off is picked 150-450 / 450-900 / 900+ m away
  (`p3_graph.py` NewDropoff, 8 tries). Themed pickup markers per city are child BPs `/Game/Common/Fares/BP_RRR_Fare_<City>` with their own
  `ThemeRing` / `ThemeMarker` (Florence dust devil, Vegas felt bet circle + spinning chip, Tokyo neon ring + lantern); the base fare's
  Ring/Marker are hidden. **Don't edit inherited components of a child BP through the subobject API — it edits the parent** (c784).
- **Landmark drop-offs**: destinations are each level's `BP_RRR_DestSpots` spline (names + points in `Scripts/destinations.json`,
  ~10 per city, glowing two-sided name signs in folder `<City>/Destinations`). HUD `RRR_PickDest` (copy of PickSpot) picks them; the HUD
  `DropBeam` shows the city's zone from `ZoneMeshes` [Florence lanterns, Vegas chasing marquee bulbs, Tokyo neon] (`M_FF_Zone`, additive);
  the stop radius is 11 m with a fare aboard, 8 m for pickups.
- **Destination banner** (Crazy Taxi "take me to"): HUD vars `DestIdx` (set in `RRR_PickDest`), `CityIdx` (BeginPlay), `DestNames`
  (CDO, 12 slots per city in `destinations.json` order) and `ThumbAtlas` (`/Game/Common/UI/Dest/T_FF_DestThumbs_<City>`, 4x3 grid of
  512x288; built by `tools/hudthumbs/build_atlas.py`). Adding/reordering destinations = rebuild the atlas + rerun the DestNames part of c840.
  Custom HLSL: a VertexColor pin arrives as float3 — pass alpha as its own input (pin "A"), else the material silently falls back to grey.
- **Game modes** `BP_RRR_GM_{Yellow,Lowrider,4x4,Cruiser,Muscle,Convertible,Limo,Van,Sedan,Hatch,Kei,EV}` → pawn `BP_Cab_*`.
  Menu `RRR_Go` opens `L_Florence`, `L_Vegas` or `L_Tokyo` with `?game=…`. Restart keeps options (`OpenLevel` bAbsolute=false).
- **Fares**: `BP_RRR_Fare` actors (tag = passenger type) sit on `BP_RRR_Spots` spline points. HUD finds the nearest
  one; on pickup the fare teleports to a new spot.
- **Passengers**: tags Tourist / Business / Prospector (Florence), Crooner / Showgirl / HighRoller (Vegas), Salaryman / Gamer / Madam (Tokyo).
  Cab rider components `Rider_<Tag>` toggle by tag; voice index = 0..8 into HUD `VoicePickup` / `VoiceThanks`.
- **Drivers & unlocks**: 12 drivers in 3 crews (Florence: Rusty, Lupe, Dex, Marge — all free;
  Vegas: Ace free, Roxy at rank B $250, Vinnie at rank A $450, Lou at rank S $700 in a Las Vegas shift;
  Tokyo: Kenji free, Yuki B / Momo A / Hiro S in a Tokyo shift). Cab index = crew·4 + slot.
  `BP_RRR_Save` (slot `RRR`) stores `BestVegas` and `BestTokyo`. HUD `RRR_Unlock` runs at shift end; the menu reads the save
  at BeginPlay. Unlocked drivers drive in any city.
- **Guide arrow**: HUD `ArrowMeshes` [0 Florence wooden signpost, 1 Vegas neon, 2 Tokyo LED billboard]; chosen at BeginPlay by level name.
  `Tint` param: green = find a fare, yellow = drop off. Builders in `tools/arrow/`.
- **Home screen**: `CityBG` / `CityName` / `CityTag` / `CityAccent` arrays on the menu CDO; background cross-fades every 6 s.
- **Music**: per level, as an `AmbientSound` actor named `LevelMusic` (HUD `Music` is None).

## Asset pipelines
- **Cabs**: Higgsfield `image_to_3d` with `should_texture: true` (default is untextured!) → `tools/cabs/split*.py`
  splits body and 4 wheels (wheel centres found with `prof.py` side renders, front = −x) → import → assembly script
  (see `cmds/c527.py`) sets body scale from wheelbase, per-cab wheel classes, rider height.
- **Characters**: Higgsfield rigged GLB; world scale 1.0 = human size. On level instances use
  `set_skinned_asset_and_update(mesh, True)` (setting the property directly breaks the editor preview).
- **Cities**: OSM data → `tools/city/*_layout.py` → JSON → level build scripts (`cmds/c487.py` for Vegas, `cmds/c617.py` for Tokyo).
  `tokyo_layout.py` / `tokyo_street.py` take the Scripts dir as an argument and run inside the editor (`c615`).
- **Voices**: ElevenLabs mp3 → wav (44.1 kHz mono) → import.
- Toolkit scripts still contain the old cloud paths (`/tmp/...`, `/mnt/user-data/...`); point them at local folders before running.

## Packaging
`cmds/c482.py` pattern: end PIE, save dirty packages, RunUAT BuildCookRun → `Saved/rrr_packageN.log`,
output in `Builds/`. Last good build: **25** (`c935`). Check the log tail for `BUILD SUCCESSFUL`.

## Ideas / to-do
- Arcade feel, next: poles and lamps are drive-through, not knock-over (real knock-over needs per-instance physics; changing properties
  on `BP_RRR_Batch` components has emptied them before); the bigger props (vending machines, carts, palms) and walls still stop the cab;
  traffic has no horn / crash sound and cars pass through each other at junctions. Riders are hidden inside closed cabs (portrait on the
  HUD instead) - see-through windows + a sitting pose would show them in the car.
- Florence / Vegas cabs are the 30k-tri Higgsfield default; the Tokyo ones are Meshy 7 ultra (~120k + PBR) — upgrade the
  others the same way if they look rough next to them (`tools/cabs/split_t.py` reads PBR GLBs).
- Kyoto, Theme Park levels, each with a crew, passengers, music and an arrow style.
- Optional menu theme song.
