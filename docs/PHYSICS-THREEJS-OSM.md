# Addendum: Physics feel/implementation, Three.js, OSM maps
*Context: earlier attempt had Higgsfield 3D cars/animations + OSM-plotted maps, but bad driving physics, incomplete graphics, not fleshed out. Recommendations below are engineering advice grounded in cited sources; numeric tuning values are starting points to playtest, NOT documented Crazy Taxi constants (none are published).*

## 1. How Crazy Taxi handling should FEEL
- Loose, manic, forgiving: instant throttle response, huge brakes, tail slides on demand, 100mph into a 3-point turn, sailing over hill crests; penalty for hitting a bus is seconds + combo loss, never damage/spin-out death. [Pocket Gamer; Juicy Game Reviews; ESRB]
- Velocity and heading routinely disagree (slip angle is the game): drifting keeps most speed, nose points into corner while car travels sideways; recovery is automatic and fast when you stop provoking it.
- Speed is layered: normal top speed < Crazy Dash burst < Limit Cut (above top speed, decays unless re-cut). Experts live above the cap.
- Air is frequent and safe: crests/ramps launch, landing roughly straight keeps momentum and pays Crazy Jump tips; no flip damage.
- Collisions are bumper-car: traffic bounces/deflects, walls kill momentum (avoid wedging — CT's worst feel flaw), pedestrians always dive clear.

## 2. Implement it as custom kinematic arcade model — NOT rigid-body vehicle sim
Why earlier attempts feel bad: full rigid-body/raycast-vehicle (Rapier/cannon wheel springs, tyre friction-slip, weight transfer) is tunable but sim-flavored, spin-prone, and fights jumps/drifts; direct "rotate + move forward" feels like a sprite. Middle path used by arcade racers: state = position, velocity vector (independent of heading), heading/yaw, yaw rate; split velocity into forward/lateral each step and decay lateral by grip. Drift = temporarily lower lateral grip + boost yaw. [Racing physics lesson; kart playbook; iTechGuides]
- Fixed timestep (1/60, substep if needed), render interpolation; never integrate with raw frame dt.
- Steering: speed-scaled yaw rate — near zero parked, strong mid-speed, tapered/lock-reduced at high speed (e.g. steer lock 0.6 rad low → 0.18 rad ~145km/h in a Rapier demo; same principle kinematically). Smooth steer input toward target (attack/release rates) for keyboard.
- Grip model: lateral velocity *= exp(-grip*dt); grip ~8-10/s normal (rails), ~1.0-1.5/s drifting (tail stays out), scrub speed ∝ |sin(slip)|. Turn cap via lateral accel: yawRate = steer * min(maxYaw, latAccel/max(speed,eps)), latAccel ~18-22 m/s², drift multiplies turn-in ~1.5-1.7×. [GameCrew arcade pattern defaults: turnRate 2.2 rad/s, latGrip 20, grip 9, driftGrip 1.3, driftTurn 1.6, driftMinSpeed 12 m/s, slideScrub 0.25 — good starting values]
- Longitudinal: strong accel curve (fast 0-60, taper to top ~38-45 m/s ≈ 85-100mph), brake decel ~2× accel, reverse cap ~12 m/s, mild drag + engine braking; off-road/sidewalk drag small (CT barely punishes it; heavy cab less).
- Dash/Limit Cut as state machine on Drive/Reverse inputs (keyboard: e.g. W/S or Shift/Ctrl flicks — also offer double-tap gas/direction fallback like mobile port): Dash = impulse + raised speed cap for ~0.8s, nose-up pitch anim; Limit Cut = re-dash during decay raises cap further (cap stack with diminishing returns, decays to normal). Crazy Stop = decel spike to ~0 in ~0.25s. Drift entry = Reverse→Drive flick + steer (or handbrake key) above min speed; sustain while slip angle large; exit restores grip smoothly.
- Jump/gravity: separate vertical velocity; ground height from heightfield/road surface function; when ground drops away faster than car falls, airborne; gravity ~22-30 m/s² (heavier than real for snappy landings, or ~18 for floatier CT air — playtest); air control: slight yaw, no throttle effect; landing: align pitch to slope, keep horizontal velocity, small bounce only if steep; Hop (if included) = vy impulse scaled by speed, with cooldown/cost so it doesn't trivialize traffic (CT2 criticism).
- Collisions: car as oriented box/capsule vs building AABBs/OBBs (spatial hash grid) and traffic circles/boxes. Resolve by push-out + velocity reflection with low restitution (~0.1-0.3), tangential slide preserved (wall-riding), head-on = speed kill; never let car wedge: if speed ~0 and overlapping, push to nearest free space / allow reverse-out. Traffic hit: deflect player by mass ratio, nudge traffic, reset combo, brief input damp — not spin. Near-miss detection: swept segment vs traffic expanded box, relative speed threshold, once per car per pass → Crazy Through.
- Camera (half the feel): close chase, position lag + look-ahead by velocity, FOV kick with speed/Dash (e.g. 62°→75°), slight roll in drift, pitch on jumps, shake only on hard hits; keep horizon readable on hills. Speed lines/wind audio at Limit Cut.
- Animation/visual feedback over model fidelity: body pitch on Dash/brake, roll in drift, wheel steer/spin, suspension squash on landing, tire smoke/skid marks in drift, flame/sparks on Limit Cut. Higgsfield models are fine if pivots/wheels are separable; otherwise fake with whole-body transforms.

## 3. Three.js/browser specifics vs earlier attempt
- Physics first, greybox city, one car, tune until Dash/Drift/Jump/Through loop is fun; graphics second. CT itself is low-poly with pop-up — readability (bright colors, fog, strong silhouettes, big markers) beats realism.
- Performance: InstancedMesh for buildings/props/parked cars/trees/lamps (thousands of objects, handful of draw calls); merged geometry per district; one directional shadow with tight frustum or baked/AO textures; fog + distance culling/chunk streaming; cap pixel ratio; target 60fps (CT's feel dies at 30, cf. Fare Wars criticism). [Dead SF OSM/three.js writeup]
- Traffic/pedestrians as instanced/simple agents on road graph (below), not physics bodies. Pedestrians: sidewalk wander + dive animation when player path intersects.
- Deterministic fixed-step sim separate from rendering; input buffering for shifter flicks (timing window ~150-250ms) so keyboard play can hit Dash/Drift reliably.
- Audio: WebAudio loops + barks; start music on user gesture.

## 4. OSM map design without full realism
Pipeline (build-time, ship compact JSON, credit ODbL): Overpass bbox export → project lat/lon to local meters (equirectangular around origin) → keep only buildings (footprint + height or levels×~3.2-3.4m or default), drivable road centerlines (name/lanes/oneway), POIs. A Tenderloin-scale slice = ~1,400 buildings, ~500 roads, 837 POIs in ~340KB JSON. [Dead SF]
- **Stylize, don't simulate:** widen roads (real lanes too narrow for CT weaving — scale road width 1.5-2×, or shrink car), flatten/simplify building footprints, cap heights, bright flat colors + procedural window texture, remove clutter that blocks driving lines. Real street graph gives believable blocks/intersections; gameplay needs exaggerated hills — add authored elevation (heightfield) even on flat real cities, plus ramps, parking-garage/mall/rooftop shortcuts, beach/water edge, freeway loop: CT maps are playgrounds, Taxi Chaos's flat faithful grid was its biggest flaw.
- **District size:** one compact district (~1.5-2.5 km across) beats a whole city; ~25-35 named destinations from real POIs (rename generic: pizza place, station, stadium…) as landmarks; fixed passenger spawn/destination pairs placed by hand on the graph (memorization = mastery), color by route distance via graph shortest path (not straight line) for fare/timer scaling.
- **Road graph does triple duty:** traffic AI (edge following, oneway respect, look-ahead braking), fare distance/timer computation, and arrow guidance (point to next graph node toward destination, CT3 green-arrow style, rather than straight-line).
- **Collision:** building footprints → simplified OBB/AABB set in spatial hash; roads/sidewalks/plazas all drivable (no off-road death); invisible boundary walls disguised as water/hills/barriers; ensure every destination zone reachable and stoppable, every shortcut lands somewhere safe.
- **Verticality from data:** use real elevation if hilly city (SF) sampled into heightfield and exaggerated 1.5×; else author hills. Rooftop routes need flat roofs + hop/ramps — add authored ramps rather than expecting OSM geometry to provide them.

## Sources
- https://gamecrew.ai/techniques/three/arcade-drift-boost-race-rivals-laps
- https://rays-python-gamedev.netlify.app/advanced/lesson_23_racing.html
- https://www.shanebrumback.com/articles/threejs-car-physics-gta-style-driving.html
- https://deadsf.pages.dev/blog/openstreetmap-threejs-san-francisco
- https://www.pocketgamer.com/crazy-taxi/review-6073/
- https://www.juicygamereviews.com/retro-game-reviews/crazy-taxi-sega-dreamcast-retro-game-review
