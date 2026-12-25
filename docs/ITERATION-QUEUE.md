# Fare Frenzy iteration queue (set by Taylor, Dec 25, 2026)

Taylor: "build up a few iterations from the notes and to also add graphical polish
and utilize the assets from my unreal edition as much as possible."

Rules that never change: NO flick/shifter inputs; drift feel (v0.1.1/v0.1.2) is
Taylor-approved, do not change driving physics; version badge on title screen;
ship only on Taylor's word (builds stay uncommitted/unpushed until he says ship);
per-map custom arrow designs; placeholders swappable.

## Queue
- **v0.2 — fare classes + group fares** (COMPLETE Dec 25, 2026, uncommitted in
  worktree .claude/worktrees/v02-fares, version 0.2.0, 33/33 tests verified,
  screenshots docs/fare-frenzy-v02-*.png; Claude engine a5e138b9 done + Astra
  content done). Colored fare rings by value/distance class, group pickups, tips
  (speed/near-miss/drift/airtime), combo resets on hard collision, money
  banked on delivery. Awaiting Taylor's ship word.
- **v0.3 — graphical polish + Unreal assets** (COMPLETE Dec 25, 2026, uncommitted in worktree .claude/worktrees/v03-graphics, version 0.3.0, 43/43 tests verified by Lando, screenshots docs/fare-frenzy-v03-*.png; Claude engine a054fedc done + Astra content second finisher done ~09:52. Awaiting Taylor's ship word. Originally dispatched Dec 25, 2026:
  Claude engine a054fedc + Astra content log
  ~/workspace/codex-sessions/fare-frenzy-v03-content.log — that Astra session was
  interrupted 08:52 Dec 25 before any edits; content finisher restarted ~09:20
  Dec 25, log ~/workspace/codex-sessions/fare-frenzy-v03-content-finisher.log,
  verified working — but that finisher was also interrupted ~09:21 Dec 25
  before any edits. Claude engine a054fedc finished ~09:21 Dec 25 (39/39
  tests, screenshots docs/fare-frenzy-v03-*.png). Second content finisher
  restarted ~09:50 Dec 25, log
  ~/workspace/codex-sessions/fare-frenzy-v03-content-finisher2.log, verified
  working (process running, log past startup). Worktree
  .claude/worktrees/v03-graphics branched from worktree-v02-fares with the
  uncommitted v0.2 changes carried over). Wire in Taylor's PC assets from
  assets/pc-import/: SM_Cab_Yellow.glb as the player cab (optimize/decimate if
  needed; ship as base64 text like STORMWAKE audio since snapshot pushes are
  text-only), per-map arrows (SM_RRR_Arrow_Wood/Neon/Tokyo), SM_RRR_FareMarker.
  Lighting/post pass: sky, shadows, bloom or equivalent, road markings,
  building dressing, passenger models. Pull more assets from Taylor's gaming PC
  (C:\Users\tepri\UnrealProjects\RoadRageRemix, 151 GLBs, 50 MB/file cap) as
  needed — buildings/props/passengers. Public repo: swap/avoid real brand logos.
- **v0.4 — Florence city.** (COMPLETE Dec 25, 2026, uncommitted in worktree
  .claude/worktrees/v04-florence, version 0.4.0, 58/58 tests verified by Lando,
  screenshots docs/fare-frenzy-v04-*.png; Claude engine 8323abac done ~10:15 +
  Astra content done ~09:56. Awaiting Taylor's ship word. Originally dispatched
  Dec 25, 2026 ~09:53, worktree branched from worktree-v03-graphics with
  uncommitted v0.3 changes carried over.) Build Taylor's hometown map from
  assets/pc-import/data/florence_layout.json + destinations.json (his Unreal
  Florence), desert palette, wooden arrow theme. Kite Bay stays as second map;
  map select on title screen.
- **v0.5 — license ladder + progression.** (RUNNING, dispatched Dec 25, 2026
  ~10:22: Claude engine 0bb64c6c verified working + Astra content log
  ~/workspace/codex-sessions/fare-frenzy-v05-content.log verified working.
  Worktree .claude/worktrees/v05-license branched from worktree-v04-florence
  with uncommitted v0.4 changes carried over. Unlocks additive — Florence and
  Kite Bay both stay playable from the start.) Driver license ranks earned across
  shifts, shift results screen depth, unlocks (cab colors/maps), saved progress.

After v0.5: stop and report to Taylor; further queue (Vegas map from PC assets,
Tokyo) is his call.

## Extended queue (Taylor, Dec 25, 2026: "we can keep polishing and going after that")
- **v0.6 — Las Vegas map** from Taylor's Unreal Vegas assets/layout (pull from PC),
  neon arrow theme, night lighting.
- **v0.7 — Tokyo map** (his Unreal Tokyo was in progress; finish the browser
  version from whatever assets/layout exist, Tokyo arrow theme).
- **v0.8 — polish round:** audio (engine, pickup/delivery stingers, music),
  passenger animations, traffic cars, performance pass, touch/gamepad feel.
After v0.8: report to Taylor with a proposed next queue; he steers from there.

## Higgsfield (Taylor, Dec 25, 2026)
Taylor: "feel free to have Astra use higgsfield for some of it as well."
Higgsfield generation is authorized for Fare Frenzy assets (his Unreal cab models
came from Higgsfield). No Higgsfield connector exists; access route is Taylor's
account via browser sign-in or an API key he provides through secure entry.
Standing credit rule applies: test batch first, his approval, then the rest,
cost/balance reported. Builders: flag what you'd generate and Lando runs it.
