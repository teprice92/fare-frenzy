# Crazy Taxi Research for Fare Frenzy

> **TAYLOR'S HARD RULE (Dec 24, 2026): NO flick/shifter system.** Taylor hates the Crazy Taxi 3 flick system for extra boost (Drive/Reverse flicks for Crazy Dash, Limit Cut, etc.). Do NOT implement flick-based maneuvers in Fare Frenzy. Use modern mechanics instead: natural drifting (steering + brake at speed) and/or a dedicated boost/drift button. No weird button-click sequences. Everything below documents the flick system only as reference — it is explicitly rejected for this game.

*Read 2026-12-24 via web index (not live gameplay). Confidence: high on mechanics documented in manuals/reviews; low/uncertain on exact numeric formulas, flagged in §8. No Sega assets should be reused — this is mechanics research only.*

## Summary
Crazy Taxi (Hitmaker/Sega, arcade Feb 1999, Dreamcast 2000) is a score-attack arcade driver: pick up color-coded passengers, follow a big destination arrow, stop in a green zone before both the main clock and the passenger's own timer expire, and earn base fare + stunt tips + a time-remaining bonus fare. Fast deliveries add seconds to the main clock under Arcade/Normal Rules, so skill literally buys play time. Sequels barely changed the formula: Crazy Taxi 2 (2001, New York) added group fares and the Crazy Hop; Crazy Taxi 3: High Roller (2002 Xbox) added a Las Vegas night map and remixed old maps; Fare Wars (2007 PSP) compiled 1+2 and added multiplayer. The fun is momentum, near-miss risk, route mastery, and a punk soundtrack/announcer — not realism, story, or damage.

## Findings

### 1. Core game loop
- **Loop:** Cruise → stop inside a waiting passenger's colored ring (clock keeps running while they board) → destination photo/name + distance in meters + green direction arrow + customer timer appear → drive recklessly → brake to a full stop inside the green-walled destination zone → passenger pays, rating/time bonus awarded → immediately hunt the next fare. If the customer timer hits zero they jump out unpaid; if the main clock hits zero the run ends and you are licensed by total earned. Passengers are a finite pool per run — once used, that passenger is gone for that game, and others appear/disappear around the city. [Wikipedia series; CT3 manual]
- **Passenger colors = trip length/pay:** red = short/cheap, orange, yellow, light-green, green = farthest/most money. Counter-intuitively, the pickup stop-zone is *wide* for near (red) fares and *narrow* for far (green) fares. [CT3 manual; strategy guides]
- **Arrow:** A large green HUD arrow points in the general direction of the destination, not a GPS route — it ignores buildings, so landmark/route knowledge is the real skill. CT3 optionally toggles a blue arrow that always points straight at the destination vs. the green "road to take" arrow. Sega patented this arrow + pedestrian-avoidance system (US 6,200,138, 2001) and sued over *The Simpsons: Road Rage* (settled) — a builder should use an original presentation. [Wikipedia; CT3 manual]
- **Rules (not to confuse with maps):** *Arcade Rules* (CT1) / *Normal Rules* (CT2/3) = start with roughly a minute (see §8 conflict), earn +5s (Speedy) / +2s (Normal) main-clock bonuses for fast deliveries. *Work for 3 / 5 / 10 minutes* = fixed session, no time bonuses. [CT1/CT3 manuals]
- **Maps vs modes:** CT1 Dreamcast has two maps — "Arcade" (the coin-op city, later "West Coast") and "Original" (larger, console-only, designed so players feel lost and "learn the town") — plus Crazy Box minigames. Each map can be played under any rule set. [Wikipedia; CT1 manual]
- **Maneuvers (gear-shifter tech):** The signature inputs use Drive/Reverse shifting, not just gas/brake:
  - *Crazy Dash:* release gas+brake, shift to Drive + gas simultaneously → burst of speed, nose lifts. Chainable.
  - *Limit Cut (Limiter Cut):* during a Dash, lift off, shift Reverse, Dash again → speed beyond normal top speed (green flame in CT3). The essential expert technique.
  - *Crazy Drift:* while moving, flick Reverse→Drive while turning → long controlled slide; keep sliding to build combo.
  - *Crazy Stop:* Back Dash then brake → near-instant stop, rear lifts; used to land exactly in zones. Variants: Back Dash, Back Drift (180°), Drift Cancel, Quick Turn.
  - *Crazy Jump:* automatic when airborne off ramps/hills for long enough.
  - *Crazy Through:* pass very close to traffic without touching.
  - *Crazy Hop* (CT2 onward, one button — Y on Dreamcast): hydraulic jump over traffic/onto roofs/stairs; faster = higher. Variants: Hop Dash, Drift Hop, Jump Stop. Reviewers noted it was so useful it arguably should have been harder to do. [CT3 manual; GameSpot CT2]
- **Group fares (CT2 onward):** 2–4 passengers at one pickup, one shared timer, each with a different destination; tips are multiplied by passengers aboard, but *all-or-nothing* — fail the last drop-off and the whole fare is unpaid. [Wikipedia; GameSpot; CT3 manual]
- **Crazy Box / Pyramid / X:** CT1 Crazy Box (16 challenges in a pyramid: jump distance, bowling with the cab, balloon popping, delivery drills…), CT2 Crazy Pyramid, CT3 Crazy X (25 minigames in an X). They teach maneuvers and gate unlocks (see §2). Designer Kenji Kanno said 100+ minigame ideas were pared down; purpose was to let skilled players play longer and learn. [Wikipedia; CT3 manual]

### 2. Scoring and economy
Manuals define exactly three fare components:
1. **Base fare** — calculated from destination distance, shown at pickup.
2. **Tips** — added live for only three stunt types: Crazy Jump (airtime), Crazy Drift (sustained slide), Crazy Through (near-miss/weaving/jumping over cars). Dash/Stop/Hop themselves are movement tech (Hop earns via Jump airtime).
3. **Time Bonus Fare** — money converted from customer-timer time remaining at drop-off. Distinct from the *seconds* added to the main clock.
- **Combos:** Tips earned in succession without hitting another car chain into a combo counter; the tip rate increases with each successive trick; hitting a car resets the counter to zero. So the economy rewards *sustained* risk, and one clip forfeits the escalating rate (already-banked tips in the current fare are kept, but everything is lost if the passenger timer expires). Group fares multiply each tip by headcount. [CT3/CT2 manuals]
- **Ratings:** Speedy (+5s main clock, passenger delighted), Normal (+2s), Slow (paid, no bonus, passenger angry), Bad (timer expired, no pay). Rating tracks fraction of customer time remaining (timer color green→yellow→red→purple in guides). [Manuals; guides]
- **Total / "Crazy Money":** HUD shows total earned (top) and current customer's accumulating fare (bottom); current fare only banks on successful delivery. End-of-run license by total: E $0.01–999.99, D $1,000–1,999, C $2,000–2,999, B $3,000–3,999, A $4,000–4,999, S $5,000–9,999, Awesome $10,000–19,999, Crazy $20,000+. S or better shows an ending/replay in CT3's ordering CRAZY > AWESOME > S > A > B > C > D > E > No License. [Arcade Museum; CheatCodes guide; CT3 manual]
- **Unlocks:** Completing all Crazy Box → secret push-bike/rickshaw taxi. CT2 Pyramid rows → stroller, bike, maps, original drivers. CT3 Crazy X levels → course maps (L1), bike/stroller/carriage (L2), Another Day mode (L3, rearranged fares/start), all 12 drivers on any map (final). Fare Wars adds unlockable extras/interview. Unlocks are cosmetic/vehicle-swap, not progression stats. [GameFAQs unlock lists; Wikipedia]

### 3. Car physics and handling
- **Model:** "Very loose" arcade handling, exaggerated acceleration/braking, huge air off hills/ramps, driving on sidewalks, through malls, parking garages, rooftops (CT2+), and even underwater (beach fares wait underwater; a shark jumps over the cab). No gears beyond Drive/Reverse; no clutch, no realistic weight transfer, no traffic laws, no police. [MobyGames description; IGN guide]
- **No damage:** Collisions with traffic/buildings cost momentum and reset the combo, with crash sounds but no visible damage or health. Head-on wall hits kill speed and can wedge you for seconds (a common complaint); sideswipes deflect you — light cabs get knocked around more. [ESRB; MobyGames reviews]
- **Pedestrians** cannot be run over: they scream and dive out of the way. Traffic cars are slow-moving obstacles/pinball bumpers and near-miss fodder; parked cars in garages are combo farms. [ESRB; MobyGames; strategy guide]
- **Speed feel:** Close third-person chase camera, steep downhill streets, FOV/blur in later games, and Limit Cut speeds well above normal top speed create the sensation; normal floored speed alone is not enough for top scores. [MobyGames review excerpts]
- **Controls:** Arcade = steering wheel, gas/brake pedals, Drive/Reverse shifter (cockpit or compact Naomi cabinet). Dreamcast = analog stick steer, R gas / L brake triggers, A/B for Drive/Reverse, Y Hop (CT2); Rally Wheel supported. Xbox CT3 mirrors this (triggers + A/B + Y). The shifter-flick timing *is* the skill ceiling. [Wikipedia; manuals]
- **Driver/cab differences (qualitative, CT1):** Axel balanced; B.D. Joe fastest floored speed, heavy, wide, terrible handling, drifts too easily; Gena fastest acceleration/deceleration/braking, thinnest, most responsive, light, hardest to drift; Gus heaviest, best handling/off-road, slowest acceleration. Weight affects collision deflection and off-road/traffic plowing. [crazytaxi.net driver guide; Wikipedia]
- **Vs sims:** Everything is inverted — crashing is a time/combo penalty only, drifting is a button-sequence state not tire physics, jumping is a feature, and the fastest line is usually illegal (oncoming lanes for Crazy Through chains, sidewalks, rooftops, water).

### 4. World/map design
- **CT1 (San Francisco-like, sunny day):** Steep cable-car hills, beach/yacht harbor, downtown, freeway splitting the Arcade map into two halves. ~31 named destinations: cable-car stops, West Side Beach, Pizza Hut, KFC, Tower Records, FILA, Levi's, church, heliport, baseball stadium, police/fire stations, hospital, mall, university, tennis court, lookout tower, etc. Licensed storefronts were destinations/landmarks (later replaced with generic names when licenses lapsed). Original map is larger, with subway/train tunnels, island/marine plaza, museum, lighthouse. Shortcuts: parking-garage roof jumps, mall drive-through, park/café ramps, underwater beach route, freeway oncoming lanes. [GameFAQs destination list; IGN/Steam guides; Wikipedia]
- **CT2 (New York-like, day):** "Around Apple" (spaced districts) and "Small Apple" (dense, closely packed drop-offs), roughly original-map size but more roadway/twists, feeling bigger. Licensed stores (Burger King, HMV, FAO Schwarz). Flat city → verticality created via Crazy Hop rooftop/stair/overpass shortcuts, per the developers. [GameSpot; Wikipedia]
- **CT3:** West Coast (CT1 Arcade map, now hop-enabled, day), Small Apple (remixed, now night), Glitter Oasis (new Las Vegas-like map: neon Strip, casinos, desert/canyon, night). Night maps add headlights but reviewers found them harder to read, with motion-blur trails and pop-in; Glitter Oasis's canyons could strand players away from fares. [Wikipedia; CelJaded/Gamebits reviews]
- **Fare Wars:** CT1+CT2 maps unchanged; lower traffic in multiplayer due to PSP memory; 30 fps vs 60 elsewhere, more pop-up/loading. [Wikipedia Fare Wars; reviews]
- **Traffic/pedestrians:** Dense enough that weaving is constant; options adjust traffic difficulty and time difficulty. Pedestrians dive; waiting passengers wave/call out. No day/night cycle in shipped games (planned for canceled *Crazy Taxi Next*, partially realized as CT3's fixed night maps). [CT3 manual options; Wikipedia]

### 5. Passenger AI and variety
- Passengers are mostly **fixed spawns with fixed (or near-fixed) destinations** — mastery is memorizing who wants to go where; an "Another Day" mode rearranges them. Reviewers noted occasional loops (drop-off → next fare back to start). [Reviews; GameFAQs]
- **Types:** priest, granny, punk, pregnant woman, cameraman tourist, flower-carrying man, businessman, tennis player, scuba/underwater and rooftop/canopy **hidden special fares** (green, high value, e.g. a rooftop passenger whose fare starts near $975 with ~90s to cross the freeway — anecdotal guide figure). Character flavor is in model + voice, not different mechanics, except group size and trip length. [Reviews; RetroAchievements list; cheat guide]
- **Patience** = the customer timer only; no mood simulation. Dialogue cues react to state: destination request on pickup, excitement on stunts, insults on crashes/slow driving, praise/anger on drop-off rating, bail-out line on timeout. Drivers talk back. Lines repeat quickly — a perennial criticism. [Reviews]

### 6. Sound/music/announcer
- CT1 licensed punk loop: The Offspring ("All I Want", "Way Down the Line", "Change the World") and Bad Religion ("Ten in 2010", "Them and Us", "Inner Logic", "Hear It") — fast, shouted, sunny-aggressive; identity-defining to the point that ports losing the licenses (Fare Wars, later re-releases) were criticized for it, with custom-soundtrack support as compensation. CT2 adds Methods of Mayhem; CT3 adds Citizen Bird and others per map. [GameFAQs credits; Giant Bomb; Wikipedia]
- **Announcer:** Gravelly "Wolfman Jack"-style DJ voice ("here we go", time warnings, rating calls) — praised as arcade flavor, criticized as a poor impersonation and repetitive. Passenger/driver barks, crash bangs, pedestrian screams, and stunt callouts layer over the music. Tone: brash, comic, zero realism. [Wikipedia reception; PlanetDreamcast]

### 7. Fun, replayability, criticisms, successors
- **Why it works:** 10-second comprehension, deceptively deep mastery (Dash/Limit Cut/Drift timing, route/shortcut memorization, fare-color strategy — e.g. grabbing red fares for easy Speedy +5s when the clock is low vs green fares for money), time-extension loop ("do well, play longer" was Kanno's deliberate break from 100-yen/3-minutes arcade norms), constant near-miss feedback, and short sessions with a license grade to chase. IGN Dreamcast review (9.6) called it addictive; GameRankings ~90%. [Wikipedia; Kanno interviews via Wikipedia]
- **Criticisms:** Repetitive/shallow after the novelty, limited longevity, arrow ambiguity, pop-up/draw distance and frame drops, repetitive voices/music loop (few tracks), sequels adding too little (CT3 Metacritic 69 vs CT2 82; IGN: creative vibrancy "waned"), night-map readability, no multiplayer until Fare Wars. [Wikipedia reception]
- **Taxi Chaos (2021, Team6):** Spiritual successor in a flat New York-like grid ("New Yellow City"): Arcade (pointer), Pro (no pointer), Free Roam; boost + jump; 2 drivers, 7 unlockable cars, online leaderboards. Critics (Metacritic 44–59) faulted: flat grid losing SF hills/verticality, sparse traffic/pedestrians ("empty/lifeless"), repetitive dialogue, underwhelming soundtrack, glitches, no Crazy Box-style minigames, less responsive controls/stunt depth. Lesson: copying the loop without hills, density, music, charm, and stunt tech fails. [Wikipedia Taxi Chaos; Nintendo Life; Shacknews]
- Other clones/spin-offs: *Simpsons Road Rage* (patent suit), mobile *City Rush* (runner, no speed control) and *Tycoon* (idle) — both stripped the core driving. [Wikipedia]

### 8. Concrete design numbers (with confidence)
| Item | Value | Confidence |
|---|---|---|
| Session rules | Arcade/Normal (time bonuses) or fixed 3/5/10 min | High (manuals) |
| Starting main clock | ~50s in some guides, ~60s/"around a minute" in others; adjustable in options; arcade operator settings 40–80s per one FAQ | **Conflict — treat 50–60s, tune** |
| Delivery time bonus | Speedy +5s, Normal +2s, Slow/Bad 0 | High (all manuals) |
| Group size | 2–4, tips × headcount, all-or-nothing | High |
| License thresholds | E <$1k … S $5–10k, Awesome $10–20k, Crazy $20k+ | High (multiple guides) |
| Crazy Box / Pyramid / X | 16 / pyramid rows / 25 challenges | Medium-high |
| Fare colors | red<orange<yellow<light-green<green distance/pay; stop-zone shrinks as distance grows | High |
| Tip increments | Start in cents (~$0.25 observed), escalate per combo; expert near-miss chains can exceed $20/tip on freeway | Low-medium (guides/video descriptions; exact formula undocumented) |
| Base fare formula | "By distance", shown at pickup; typical single fares in footage/guides ~$100–$450, rare hidden green ~$975 start | **Formula not verifiable** |
| Customer timer | Scales with distance (short reds ~tens of seconds; long greens up to ~90s anecdotal) | Low — undocumented |
| Map dimensions / physics constants (top speed, accel, drift angles, combo window seconds) | Not documented in sources found; combo appears to persist while tricks continue without hitting a car, no explicit timer found | **Uncertain — must tune by feel/playtest** |
| Frame rate | 60 fps Dreamcast/arcade; 30 fps Fare Wars PSP | High |

*Excluded as unreliable: SEO "World Tour wiki" pages and emulator-site guides whose numbers (e.g. $5,000–9,000 green fares, ×8 multipliers) contradict manuals and observed footage.*

### 9. Time economy in Fare Frenzy v0.11 (Dec 29, 2026)

**What Crazy Taxi does.** The rating at the drop-off is the main source of clock: Speedy +5 s, Normal +2 s, Slow none (all manuals; a crazytaxi.net rules page and a Dreamcast FAQ agree). A pickup *also* adds a little. Earlier notes here left that open, because Wikipedia says so and the manuals are silent. Two GameFAQs guides side with Wikipedia: the arcade FAQ (MKim) speaks of "a small time bonus when you pick up a customer", with an operator switch for how much. No source found gives the seconds.

*Confidence:* medium. On Dec 29 these pages were seen only through web search summaries. Opening them directly timed out, so the wording above is second hand.
[GameFAQs arcade FAQ](https://gamefaqs.gamespot.com/arcade/575469-crazy-taxi/faqs/494), [GameFAQs guide by Mr_Black](https://gamefaqs.gamespot.com/ps2/476119-crazy-taxi/faqs/8654), [GameFAQs Dreamcast FAQ](https://gamefaqs.gamespot.com/dreamcast/196990-crazy-taxi/faqs/6845), [crazytaxi.net rules](http://www.crazytaxi.net/rules.html), [Wikipedia](https://en.wikipedia.org/wiki/Crazy_Taxi_(video_game)).

**What was wrong in v0.10.1.** The riders' timer was 14 s plus distance at 30 m/s, with Speedy at half of it left.
- On a red fare the flat 14 s was most of the timer, so even an average driver was Speedy 97% of the time. Nothing to earn.
- On every longer fare Speedy could not be had at all: the good driver got 0% on orange, yellow, light green and groups. It took finishing in 7 s plus the distance at 60 m/s, faster than the cab goes.
- Seconds hardly grew with distance. An orange fare gave a good driver +4 s in all and cost 22 s net, so the colours that pay the most money ended the shift. A good driver's median shift was 3 s longer than an average one's.

**What changed.**

| | v0.10.1 | v0.11.0 |
|---|---|---|
| Riders' timer | 14 s + distance / 30 m/s | 6 s + distance / 19 m/s |
| Speedy / Normal, share of the timer left | 50% / 20% | 45% / 20% |
| Drop-off, Speedy | +5 on every fare | +5 red, +10 orange, +15 yellow, +20 light green, +25 green |
| Drop-off, Normal | +2 on every fare | +2, +4, +6, +8, +10 |
| Drop-off, Slow | 0 | 0 |
| Pickup, red to green | +2 +2 +3 +3 +4 | +2 +3 +4 +5 +6 |
| Shift start | 60 s | 60 s |

Red keeps Crazy Taxi's own +5 / +2 / 0. Scaling it by class is ours, not Sega's: our streets make a long fare 30 to 50 s of driving, and a flat +5 would make it a mistake to ever take one. The pickup stays, as Taylor asked on Dec 25, and stays the smaller part: 19 to 29% of what a Speedy fare gives in all.

**Measured.** `tools/sim-economy.mjs --seeds 12`: 192 whole shifts per version, 48 per driver, over all four maps, with the same seeds for both. The drivers are the game's bot held back: a lower top speed, a delay reading the arrow, missed corners. The expert is the bot as it is. They follow streets, take no shortcuts and do no stunts on purpose, so read the numbers as a comparison, not as a forecast of anyone's score.

Before, v0.10.1:

| Driver | Shifts | Median length | Mean length | Capped | Deliveries | Mean pay | Speedy | Normal | Slow | Walked out |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| expert | 48 | 76 s | 79 s | 0% | 2.6 | $524 | 64% | 36% | 0% | 0% |
| good | 48 | 75 s | 76 s | 0% | 2.1 | $395 | 57% | 43% | 0% | 0% |
| average | 48 | 72 s | 73 s | 0% | 1.8 | $265 | 66% | 28% | 7% | 0% |
| beginner | 48 | 67 s | 67 s | 0% | 1.4 | $173 | 3% | 76% | 21% | 0% |

Net = seconds added on pickup and drop-off, less the seconds spent finding and driving the fare.

| Driver | Fare | Count | Quote | Ride | Time left | Speedy | Pickup | Drop-off | Find | Net |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| good | red | 58 | 21.0 s | 7.3 s | 65% | 100% | +2.0 | +5.0 | 5.6 s | -5.9 |
| good | orange | 11 | 34.0 s | 18.6 s | 45% | 0% | +2.0 | +2.0 | 7.4 s | -22.1 |
| good | yellow | 13 | 48.0 s | 30.0 s | 38% | 0% | +3.0 | +2.0 | 8.0 s | -33.0 |
| good | light-green | 8 | 61.0 s | 41.3 s | 32% | 0% | +3.0 | +2.0 | 8.2 s | -44.5 |
| good | group | 12 | 38.7 s | 24.2 s | 38% | 0% | +2.3 | +2.0 | 9.0 s | -28.9 |
| average | red | 59 | 21.0 s | 9.5 s | 55% | 97% | +2.0 | +4.9 | 6.9 s | -9.5 |
| average | orange | 11 | 34.0 s | 24.1 s | 29% | 0% | +2.0 | +2.0 | 9.0 s | -29.1 |
| average | yellow | 5 | 48.0 s | 38.3 s | 20% | 0% | +3.0 | +1.2 | 9.9 s | -44.0 |
| average | group | 12 | 38.7 s | 30.5 s | 22% | 0% | +2.3 | +1.3 | 11.3 s | -38.1 |

After, v0.11.0:

| Driver | Shifts | Median length | Mean length | Capped | Deliveries | Mean pay | Speedy | Normal | Slow | Walked out |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| expert | 48 | 115 s | 112 s | 0% | 3.5 | $799 | 100% | 0% | 0% | 0% |
| good | 48 | 96 s | 94 s | 0% | 2.5 | $499 | 98% | 2% | 0% | 0% |
| average | 48 | 75 s | 76 s | 0% | 1.8 | $262 | 43% | 57% | 0% | 0% |
| beginner | 48 | 68 s | 69 s | 0% | 1.5 | $172 | 0% | 81% | 19% | 0% |

Net = seconds added on pickup and drop-off, less the seconds spent finding and driving the fare.

| Driver | Fare | Count | Quote | Ride | Time left | Speedy | Pickup | Drop-off | Find | Net |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| good | red | 65 | 17.0 s | 7.3 s | 57% | 100% | +2.0 | +5.0 | 5.9 s | -6.2 |
| good | orange | 17 | 38.0 s | 18.7 s | 51% | 100% | +3.0 | +10.0 | 7.6 s | -13.3 |
| good | yellow | 16 | 59.0 s | 30.0 s | 49% | 100% | +4.0 | +15.0 | 8.0 s | -19.1 |
| good | light-green | 8 | 80.0 s | 41.3 s | 48% | 100% | +5.0 | +20.0 | 8.2 s | -24.5 |
| good | green | 3 | 101.0 s | 52.6 s | 48% | 100% | +6.0 | +25.0 | 8.1 s | -29.8 |
| good | group | 12 | 45.0 s | 24.2 s | 46% | 75% | +3.3 | +9.7 | 9.0 s | -20.2 |
| average | red | 59 | 17.0 s | 9.5 s | 44% | 63% | +2.0 | +3.9 | 6.9 s | -10.5 |
| average | orange | 11 | 38.0 s | 24.1 s | 37% | 0% | +3.0 | +4.0 | 9.0 s | -26.1 |
| average | yellow | 5 | 59.0 s | 38.3 s | 35% | 0% | +4.0 | +6.0 | 9.9 s | -38.2 |
| average | group | 12 | 45.0 s | 30.5 s | 32% | 0% | +3.3 | +4.7 | 11.3 s | -33.7 |

**Reading it.**
- *Skill buys time.* Median shift: average 72 to 75 s, good 75 to 96 s, expert 76 to 115 s. Good beats average by 21 s, where it was 3 s.
- *Speedy is earned.* The average driver's Speedy rate falls from 97% to 63% on red and is 0% on anything longer. The good driver gets it nearly every time (75% on groups), on long fares as well as short. The beginner never does.
- *Every colour is worth taking.* For the good driver each second of finding and driving now costs about half a second of clock on any single fare, red to green. Before, red cost 0.46 and light green 0.90.
- *Shifts still end.* None of the 192 reached the 10 minute cap. Nobody ran the clock up, the expert included.
- *Few long fares were sampled* (3 greens, 8 light greens for the good driver), so their percentages are rough.

**Turning it further.** A bigger pickup (+3 +5 +7 +9 +11) was tried over 20 shifts per driver: average 84 s, good 108 s, expert 136 s. It lifts everyone without asking for better driving, so it was left out. If shifts still feel short in play, that row of `tiers` in `src/content/fares.js` is the first thing to raise (and its copy in `src/engine/defaults.js`).

### 10. Distance time at the pickup, v0.12 (Dec 29, 2026)

**The rule we were missing.** Taylor, after playing v0.11: "the timing still doesn't seem to account for adding time to make the distance like crazy taxi does". The NAOMI arcade manual, as quoted in the v0.12 brief:

> When the Customer rides in, the necessary time to the destination is added to the Game's Time Limit.

So the pickup pays for the trip and the drop-off rating is a bonus on top. This replaces §9's reading, that a pickup adds only a little.

*Confidence in the quote:* medium. The brief gave no link or page. On Dec 29 a search did not turn the sentence up, and the copies of the manual could not be opened from here to check it: [manualshive, page 43](https://manualshive.com/en/manual/sega/crazy-taxi/1233524?page=43), [gamerepair.info](https://gamerepair.info/manuals/16_crazy_taxi_upright), [aurcade](https://www.aurcade.com/games/manuals/00000432.pdf). No source gives Sega's formula. The numbers below are ours.

**The formula.** Whole seconds, added once when boarding ends:

    grant = (1 s + meters / 34 m/s) x max(0.5, 1 - 0.04 x fares already taken this shift)

| | 200 m red | 600 m orange | 1000 m yellow | 1400 m light green | 1800 m green |
|---|---|---|---|---|---|
| v0.11.0 pickup | +2 | +3 | +4 | +5 | +6 |
| v0.12.0, 1st fare | +7 | +19 | +30 | +42 | +54 |
| v0.12.0, 6th fare | +6 | +15 | +24 | +34 | +43 |
| v0.12.0, 14th fare on | +3 | +9 | +15 | +21 | +27 |

- *34 m/s* is about what the simulated good driver averages door to door (35). The riders' timer still allows 19 m/s, so it holds the slack and the shift clock does not.
- *Drop-off:* back to Crazy Taxi's flat +5 / +2 / 0. Distance is paid for at the pickup, and paying for it again lets the clock run away. Replaying recorded drives with nearly these numbers (2 s, 36 m/s, 3%): §9's +5 to +25 scale left 9 of 16 good and 16 of 16 expert shifts unfinished after 700 s, and even a mild +5 to +15 left 3 of 16 expert ones.
- *Tightening is ours, not Sega's.* A grant that covers the trip can be beaten on every fare by a driver who is quick enough, and then no shift ends. In the same replay without it, 3 of 16 good and 16 of 16 expert shifts were still going at 700 s. At the floor a trip is paid at 68 m/s, faster than the cab goes on full boost (58), so any shift ends.
- *No tier flavor.* Distance does that work. Riders' timer, rating thresholds, money and the 60 s start are as in v0.11.

**Measured.** `node tools/sim-economy.mjs --seeds 12`, 192 shifts, the same seeds and drivers as §9, whose "After, v0.11.0" tables are the before.

| Median shift | v0.11.0 | v0.12.0 | Aim |
|---|---|---|---|
| beginner | 68 s | 116 s | about 90 s |
| average | 75 s | 152 s | 2 to 3 min |
| good | 96 s | 267 s | 4 to 5 min |
| expert | 115 s | 371 s | longer, but ends |

After, v0.12.0:

| Driver | Shifts | Median length | Mean length | Capped | Deliveries | Mean pay | Speedy | Normal | Slow | Walked out |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| expert | 48 | 371 s | 371 s | 0% | 11.2 | $3295 | 100% | 0% | 0% | 0% |
| good | 48 | 267 s | 266 s | 0% | 7.0 | $1950 | 93% | 7% | 0% | 0% |
| average | 48 | 152 s | 156 s | 0% | 3.4 | $735 | 29% | 71% | 0% | 0% |
| beginner | 48 | 116 s | 117 s | 0% | 2.1 | $341 | 0% | 65% | 35% | 0% |

Net = seconds added on pickup and drop-off, less the seconds spent finding and driving the fare.

| Driver | Fare | Count | Quote | Ride | Time left | Speedy | Pickup | Drop-off | Find | Net |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| expert | red | 154 | 17.0 s | 6.5 s | 62% | 100% | +5.7 | +5.0 | 6.2 s | -1.9 |
| expert | orange | 96 | 38.0 s | 16.3 s | 57% | 100% | +14.4 | +5.0 | 7.4 s | -4.3 |
| expert | yellow | 81 | 59.0 s | 25.7 s | 56% | 100% | +23.6 | +5.0 | 6.9 s | -4.0 |
| expert | light-green | 68 | 80.0 s | 35.8 s | 55% | 99% | +33.1 | +4.9 | 7.3 s | -5.0 |
| expert | green | 79 | 107.6 s | 47.4 s | 56% | 100% | +43.7 | +5.0 | 7.3 s | -6.1 |
| expert | group | 62 | 54.6 s | 26.7 s | 51% | 100% | +22.2 | +5.0 | 6.9 s | -6.3 |
| good | red | 108 | 17.0 s | 7.4 s | 56% | 98% | +6.3 | +4.9 | 7.2 s | -3.3 |
| good | orange | 59 | 38.0 s | 19.0 s | 50% | 97% | +15.8 | +4.9 | 9.3 s | -7.6 |
| good | yellow | 45 | 59.0 s | 30.1 s | 49% | 100% | +26.6 | +5.0 | 8.6 s | -7.1 |
| good | light-green | 39 | 80.0 s | 41.5 s | 48% | 95% | +36.4 | +4.8 | 8.3 s | -8.6 |
| good | green | 46 | 106.0 s | 55.7 s | 47% | 96% | +48.8 | +4.9 | 8.6 s | -10.6 |
| good | group | 40 | 54.8 s | 30.1 s | 46% | 58% | +24.3 | +3.7 | 8.4 s | -10.5 |
| average | red | 75 | 17.0 s | 9.5 s | 44% | 64% | +6.7 | +3.9 | 7.6 s | -6.4 |
| average | orange | 26 | 38.0 s | 24.3 s | 36% | 0% | +17.2 | +2.0 | 9.6 s | -14.7 |
| average | yellow | 20 | 59.0 s | 39.0 s | 34% | 0% | +28.1 | +2.0 | 10.1 s | -19.0 |
| average | light-green | 12 | 80.0 s | 53.3 s | 33% | 0% | +39.7 | +2.0 | 10.0 s | -21.6 |
| average | green | 14 | 107.0 s | 72.5 s | 32% | 0% | +54.1 | +2.0 | 10.1 s | -26.5 |
| average | group | 18 | 52.0 s | 35.7 s | 32% | 0% | +24.9 | +2.0 | 10.9 s | -19.6 |

Mean net by how far into the shift, with the number of fares.

| Driver | Fares 1 to 3 | Fares 4 to 6 | Fares 7 to 9 | Fares 10 to 13 | 14 on |
| --- | --- | --- | --- | --- | --- |
| expert | 0.2 (143) | -2.9 (141) | -6.0 (141) | -8.7 (115) | - |
| good | -3.8 (144) | -8.7 (141) | -11.2 (52) | - | - |
| average | -13.5 (140) | -13.6 (25) | - | - | - |
| beginner | -20.1 (100) | - | - | - | - |

**Reading it.**
- *A pickup now pays for its trip.* A good driver's green nets -10.6 s over a whole shift, from -29.8, and costs 0.16 s of clock per second worked, where it was 0.49. Red is 0.23, from 0.47. So no class is a trap, and greens earn the most money for the clock they cost.
- *Skill shows.* On the first three fares the expert gains (+0.2 s a fare), the good driver slips a little (-3.8), the average one loses 13.5 and the beginner 20.
- *Good is near zero early, not above it.* On Speedy fares among the good driver's first three, red nets -1.0 s, single longer fares about -5 and groups -6.9. A grant that made those positive ran past the 4 to 5 minute aim.
- *Shifts end.* None reached the 10 minute cap. The longest was 454 s.
- *The beginner runs over the aim,* 116 s for 90. A shorter start would fix it (50 s gave about 100 in the replay) but would take time from everyone's first pickup, so 60 stays.

**Turning it further.** All four numbers are `rules.travel` in `src/content/fares.js`, with a copy in `src/engine/defaults.js`. `metersPerSecond` sets how good you must be to break even; `tighten` sets how long good drivers last. The routes the simulated drivers take do not depend on the clock, so one long recording (`--clock 9999 --json`) can be replayed against many settings in a second.

## Design Brief: implement first, in priority order
1. **Dual-clock loop:** main countdown + per-passenger timer; passenger bails unpaid at zero; run ends at main zero with license grade. (Manuals/Wikipedia)
2. **Pickup/drop-off zones:** stop fully inside colored ring / green-walled zone; boarding time counts; far fares = smaller pickup ring. (CT3 manual)
3. **Color-coded fares:** red→green = distance/pay/risk; player chooses money vs easy Speedy time. (Manuals/guides)
4. **Direction arrow + destination card:** general-direction arrow (original presentation), name/photo, distance meters; no GPS route. (Wikipedia/manuals)
5. **Fare economy:** base-by-distance + live tips + time-remaining bonus fare, banked only on delivery. (Manuals)
6. **Tip stunts + combo:** only Jump/Drift/Through pay; chain without hitting traffic to escalate rate; collision resets combo. (Manuals)
7. **Ratings/time extension:** Speedy +5s / Normal +2s to main clock under Normal Rules; fixed 3/5/10-min modes without bonuses. (Manuals)
8. **Arcade car:** loose handling, strong accel/brake, no damage (momentum+combo loss only), pedestrians dive, traffic as obstacles, drive anywhere incl. sidewalks/ramps/water. (ESRB/MobyGames)
9. **Shifter tech:** Crazy Dash, Limit Cut (beyond top speed), Crazy Drift, Crazy Stop from Drive/Reverse flicks — the skill ceiling. (CT3 manual)
10. **Hilly, landmark-dense map:** steep jump streets, freeway, beach, garage/mall/rooftop shortcuts, ~30 named destinations, fixed passenger spawns/destinations to memorize. (IGN/guides)
11. **Traffic density for near-misses:** oncoming lanes and parked-car rows as combo farms; adjustable traffic/time difficulty. (Guides/CT3 manual)
12. **Group fares (v2 feature):** 2–4 passengers, shared timer, tip multiplier, all-or-nothing; plus one-button Hop for rooftop shortcuts — balance Hop so it doesn't trivialize traffic. (GameSpot/Wikipedia)
13. **Cab variants:** 4 drivers differing in top speed/accel/braking/weight/width/handling (balanced/fast-fragile/agile/light/heavy). (crazytaxi.net)
14. **Crazy Box-style challenges:** short stunt/delivery drills that teach tech and gate cosmetic unlocks (bike/stroller equivalents, Another Day fare shuffle). (Wikipedia/manuals)
15. **Audio identity:** original fast punk/rock loop, gravelly announcer, reactive passenger/driver barks, stunt callouts — budget for variety to avoid repetition criticism; do not reuse Sega/licensed tracks. (Reviews/Wikipedia)

## Could not verify
- Exact base-fare-per-meter, tip increment formula, customer-timer formula, combo time window, physics constants, and map dimensions — not documented in manuals or reputable guides found.
- Starting clock 50s vs 60s conflict (adjustable/operator settings likely explain it).
- How many seconds a pickup adds in Crazy Taxi. The arcade manual is quoted as saying "the necessary time to the destination" (§10); no source found gives the formula.

## Sources
- https://en.wikipedia.org/wiki/Crazy_Taxi (series; read 2026-12-24, index)
- https://en.wikipedia.org/wiki/Crazy_Taxi:_Fare_Wars ; https://en.wikipedia.org/wiki/Taxi_Chaos
- CT3 Xbox manual: https://archive.org/stream/MicrosoftXboxManuals/Crazy%20Taxi%203%20-%20High%20Roller%20%28USA%29_djvu.txt
- CT1 Dreamcast manual: https://dn790000.ca.archive.org/0/items/Crazy_Taxi_2000_U/Crazy_Taxi_2000_U.pdf
- CT2 manual: https://s.mprd.se/roms/dreamcast/crazytaxi2/Crazy_Taxi_2_(EN).pdf
- GameSpot CT2 review: https://www.gamespot.com/reviews/crazy-taxi-2-review/1900-2766530/
- Nintendo Life Taxi Chaos: https://www.nintendolife.com/reviews/nintendo-switch/taxi_chaos ; Shacknews: https://www.shacknews.com/article/123050/taxi-chaos-review-extremely-light-on-the-chaos
- MobyGames CT1: https://www.mobygames.com/game/3575/crazy-taxi/?ref=insertcredit.com" ; ESRB: https://www.esrb.org/ratings/29583/crazy-taxi/
- License ranks: https://www.arcade-museum.com/Videogame/crazy-taxi ; https://www.cheatcodes.com/guide/strategy-guide-crazy-taxi-ps2-17385/
- Drivers: http://www.crazytaxi.net/drivers.html ; destinations: https://Gamefaqs.gamespot.com/pc/561988-crazy-taxi/faqs/37349
- Soundtrack credits: https://Gamefaqs.gamespot.com/dreamcast/196990-crazy-taxi/credit ; https://giantbomb.com/wiki/Games/Crazy_Taxi
