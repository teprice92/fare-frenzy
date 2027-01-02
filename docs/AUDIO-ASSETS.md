# Audio assets to generate

For Lando. The v0.8 sound engine is finished and every slot below is wired up. Until a slot has a clip, the game plays a stand-in made in code, except for **music and voices, which stay silent** (riders still get their text line).

**Nothing here has been generated and no credits have been spent.** Order of work: check the cost of batch 1 in each tool, get Taylor's OK, generate batch 1 only, put it in the game, let Taylor listen, and only then do batch 2.

## How to add clips

1. Save each clip under its slot name, in one folder outside the repo: `engine-drive.wav`, `music-florence.mp3`. WAV, MP3, OGG, FLAC and M4A all work; take WAV if offered.
2. Run `node tools/build-audio.mjs <folder>`. It sets the loudness, trims silence off the front of short sounds, and writes text files plus `index.json` into `assets/audio/`. It refuses names that are not slots. `--dry` only shows the sizes.
3. Reload the game. To take one out again: `node tools/build-audio.mjs --remove music-florence`.

To try a clip without building anything, drop the file on the game window. It plays in its slot until you reload. To compare with the stand-ins, open the game with `?sounds=synth`.

Good to know:
- Another take of a short sound or a voice line: add `-2` to `-9` to the name (`crash-2.wav`). The game picks one at random. Loops and music take one file each.
- Loops: the game crossfades the join itself, so a loop only has to be steady from start to end, with no fade in or out.
- Music: at the end a track fades over into its own start. For an exact loop, put `clips.json` in the folder with the loop points in seconds, on the beat: `{ "music-florence": { "loop": [1.85, 107.4] } }`. `"gain": 0.8` there makes any clip quieter.
- Size: about 1.1 MB of text per minute of music, 14 KB per second of ambience, 11 KB per second of short sounds and voices. Everything below comes to roughly 15 MB. Music loads only for the map being played.
- Public repo: no real brand names, no recognisable songs, no cloned or imitated real people. Check that the plan the clips are made on allows use in a published game.

## Batch 1: the test batch (9 clips)

One of each kind, all on Florence, so one shift there shows the whole range.

| Slot | Tool | Why this one |
|---|---|---|
| `music-florence` | Suno | sets the level for all music |
| `engine-drive` | ElevenLabs sound effects | heard all the time, and the hardest to get right |
| `tyre-drift` | ElevenLabs sound effects | the drift is the feel of the game |
| `pickup` | ElevenLabs sound effects | |
| `delivery` | ElevenLabs sound effects | |
| `crash` | ElevenLabs sound effects | |
| `ambience-florence` | ElevenLabs sound effects | |
| `voice-hurried-pickup-florence` | ElevenLabs speech | red fares, the first riders you meet |
| `voice-hurried-thrilled` | ElevenLabs speech | the same voice, excited |

Prompts are in the tables below. What to listen for: does the engine still sound like one car at top speed (it is pitched from about 0.6 to 1.8 times)? Do voices cut through the music? Is any of it tiring after three shifts?

## Batch 2: everything else

### Music (Suno, instrumental)

| Slot = file name | Length | Prompt |
|---|---|---|
| `music-title` | about 124 s | Original instrumental arcade driving loop, 124 BPM bright brass calls, rubbery bass and handclaps. 64 bars, immediate downbeat, leave room for dialogue, seamless turnaround, no vocals or fade. |
| `music-kitebay` | about 137 s | Original instrumental arcade driving loop, 112 BPM coastal funk, muted guitar chops and popping bass. 64 bars, immediate downbeat, leave room for dialogue, seamless turnaround, no vocals or fade. |
| `music-florence` | about 142 s | Original instrumental arcade driving loop, 108 BPM desert western, twang guitar, galloping brushes and upright bass. 64 bars, immediate downbeat, leave room for dialogue, seamless turnaround, no vocals or fade. |
| `music-lasvegas` | about 130 s | Original instrumental arcade driving loop, 118 BPM neon lounge, smoky vibraphone, syncopated keys and synth bass. 64 bars, immediate downbeat, leave room for dialogue, seamless turnaround, no vocals or fade. |
| `music-tokyo` | about 128 s | Original instrumental arcade driving loop, 120 BPM city pop, electric piano, clean octave guitar and silky sax fills. 64 bars, immediate downbeat, leave room for dialogue, seamless turnaround, no vocals or fade. |
| `music-sanfrancisco` | about 126 s | Original instrumental arcade driving loop, 122 BPM surf rock and hill-town soul, tremolo guitar, tambourine and brass stabs. 64 bars, immediate downbeat, leave room for dialogue, seamless turnaround, no vocals or fade. |

Switch Instrumental on. Ask for no long intro and no fade-out: the track has to run into itself. Suno decides the length itself, so trim to a whole number of bars near the length given. Anything up to 4 minutes is accepted.

**Not made yet:** everything for San Francisco (v0.15.0): one Suno track, one ambience, the bell and five pickup lines. Until then the city borrows Kite Bay's music and ambience (`BORROWED` in `src/engine/audioBank.js`), the bell is synthesised, and pickup lines there are captions only. A file under its own name takes over by itself.

### Ambience (ElevenLabs sound effects, loop on)

| Slot = file name | Length | Prompt |
|---|---|---|
| `ambience-kitebay` | 20 s | 20s seamless loop, gentle surf, distant gulls and rigging tapping masts. No speech or music. |
| `ambience-florence` | 20 s | 20s seamless loop, dry breeze in scrub, faint cicadas and distant gravel crunch. No speech or music. |
| `ambience-lasvegas` | 20 s | 20s seamless loop, distant boulevard wash, glass clinks and soft fountain spray. No speech or music. |
| `ambience-tokyo` | 20 s | 20s seamless loop, light rain on awnings, distant elevated train and wet tire hiss. No speech or music. |
| `ambience-sanfrancisco` | 20 s | 20s seamless loop, distant foghorn, cable humming in its slot, gulls and a far-off streetcar bell. No speech or music. |

### Driving loops (ElevenLabs sound effects, loop on)

| Slot = file name | Length | Prompt |
|---|---|---|
| `engine-drive` | 6 s | 6s seamless loop, warm compact cab four-cylinder at steady 2200 rpm, dry close mic, no wind. No speech or music. |
| `engine-idle` | 4 s | 4s seamless loop, warm compact cab four-cylinder idling at steady 800 rpm, slightly lumpy, dry close mic, no wind. No music, no speech. |
| `tyre-drift` | 3 s | 3s seamless loop, sustained rubber scrub on asphalt with airy tire squeal, no engine. No speech or music. |
| `boost-loop` | 3 s | 3s seamless loop, steady roaring jet of air with a deep rumble under it, no engine, no build-up. No music, no speech. |
| `wind` | 5 s | 5s seamless loop, steady fast wind past an open car window, soft and low, no whistling, no gusts. No music, no speech. |

The engine must hold **one steady speed**: no revving, gear changes or passing by. The game does the revving.

### Short sounds (ElevenLabs sound effects)

ElevenLabs makes nothing under 0.5 s; for shorter ones generate 0.5 s and leave the tail.

| Slot = file name | Length | Prompt |
|---|---|---|
| `pickup` | 0.5 s | 0.5s isolated one-shot, taxi door latch followed by a crisp meter click. No speech or music. |
| `dropoff` | 0.7 s | 0.7s isolated one-shot, taxi door opening then closing with a solid thunk, dry close mic. No music, no speech. |
| `delivery` | 0.9 s | 0.9s isolated one-shot, two bright brass bell taps with a soft coin tumble. No speech or music. |
| `tip` | 0.3 s | 0.3s isolated one-shot, single silver coin spinning to a stop. No speech or music. |
| `combo` | 0.5 s | 0.5s isolated one-shot, single bright marimba note, C5, short and dry. No melody, no speech. |
| `combo-lost` | 0.6 s | 0.6s isolated one-shot, small deflating rubber toy sigh, falling pitch. No music, no speech. |
| `timeout` | 0.7 s | 0.7s isolated one-shot, muted descending squeeze horn sigh. No speech or music. |
| `crash` | 1 s | 1s isolated one-shot, cartoon-solid car body crunch with a hubcap rattle at the end, punchy, no glass shower, no scream. No music, no speech. |
| `bump` | 0.5 s | 0.5s isolated one-shot, dull thud of a car bumper nudging another car. No music, no speech. |
| `land` | 0.6 s | 0.6s isolated one-shot, heavy car landing on its springs, tyre slap and one suspension creak. No music, no speech. |
| `hop` | 0.5 s | 0.5s isolated one-shot, springy hydraulic car hop, quick upward boing with an air hiss. No music, no speech. |
| `boost` | 1 s | 1s isolated one-shot, whooshing burst of ignited air, fast attack, rising. No music, no speech. |
| `near-miss` | 0.5 s | 0.5s isolated one-shot, car whipping past very close, falling whoosh, no horn. No music, no speech. |
| `horn-1` | 0.5 s | 0.5s isolated one-shot, one friendly two-tone compact car horn beep. No music, no speech. |
| `horn-2` | 0.8 s | 0.8s isolated one-shot, short then long annoyed sedan horn, beep-beeeep. No music, no speech. |
| `cable-bell` | 1.1 s | 1.1s isolated one-shot, brass cable car bell rung by hand, ding-ding, ding-ding. No music, no speech. |
| `tick` | 0.5 s | 0.5s isolated one-shot, single dry taxi meter tick at the very start, then silence. No music, no speech. |
| `shift-over` | 2 s | 2s isolated one-shot, three strikes of a small mechanical desk bell, the last one ringing out. No music, no speech. |
| `rank-up` | 2 s | 2s isolated one-shot, five bright bells climbing quickly to a sparkling ring. No speech. |
| `menu-move` | 0.5 s | 0.5s isolated one-shot, tiny soft plastic click at the very start, then silence. No music, no speech. |
| `menu-select` | 0.5 s | 0.5s isolated one-shot, firm taxi meter button press with a small bell. No music, no speech. |

`combo` is one note on purpose: the game tunes it upwards as the chain grows.

### Voices (ElevenLabs speech)

Five voices, one per kind of rider. Use the same voice for all of a persona's lines. Pick stock or designed voices, with a mix of ages and accents; the riders differ from each other, so avoid voices that suit only one of them.

| Persona | Rides as | Direction |
|---|---|---|
| hurried | red fares | Quick and bright. Late for everything. |
| performer | orange fares | Warm and theatrical. Every ride is a stage. |
| observer | yellow fares | Dry and precise. Raises one eyebrow. |
| daredevil | light green fares | Breathless and playful. Wants it faster. |
| regular | green fares | Low and relaxed. Has seen it all. |

Every clip is one short line, 1 to 2.5 s, dry, with no room echo and no music.

Greetings, said while getting in. The same words appear on screen:

| Slot = file name | Voice | Line |
|---|---|---|
| `voice-hurried-pickup-kitebay` | hurried | "Beat the tide!" |
| `voice-hurried-pickup-florence` | hurried | "Shade, quick!" |
| `voice-hurried-pickup-lasvegas` | hurried | "Lights up!" |
| `voice-hurried-pickup-tokyo` | hurried | "Dodge the rain!" |
| `voice-hurried-pickup-sanfrancisco` | hurried | "Over the hill!" |
| `voice-performer-pickup-kitebay` | performer | "Catch that breeze!" |
| `voice-performer-pickup-florence` | performer | "Dust off those wheels!" |
| `voice-performer-pickup-lasvegas` | performer | "Showtime, driver!" |
| `voice-performer-pickup-tokyo` | performer | "Beat the train!" |
| `voice-performer-pickup-sanfrancisco` | performer | "Ring that bell!" |
| `voice-observer-pickup-kitebay` | observer | "Window down, please." |
| `voice-observer-pickup-florence` | observer | "Air on, please." |
| `voice-observer-pickup-lasvegas` | observer | "Follow the glow!" |
| `voice-observer-pickup-tokyo` | observer | "Through the lights, please." |
| `voice-observer-pickup-sanfrancisco` | observer | "Mind the gradient." |
| `voice-daredevil-pickup-kitebay` | daredevil | "Race the waves!" |
| `voice-daredevil-pickup-florence` | daredevil | "Chase that sunset!" |
| `voice-daredevil-pickup-lasvegas` | daredevil | "Make it sparkle!" |
| `voice-daredevil-pickup-tokyo` | daredevil | "Splash through town!" |
| `voice-daredevil-pickup-sanfrancisco` | daredevil | "Get some air!" |
| `voice-regular-pickup-kitebay` | regular | "Long way up the coast!" |
| `voice-regular-pickup-florence` | regular | "Open road ahead!" |
| `voice-regular-pickup-lasvegas` | regular | "All the way down the strip!" |
| `voice-regular-pickup-tokyo` | regular | "Across town before dawn!" |
| `voice-regular-pickup-sanfrancisco` | regular | "Right across the bay side!" |

Reactions, on every map. On screen each rider has their own wording, so these are kept short and general. The tip line matches the screen:

| Slot = file name | Voice | Line |
|---|---|---|
| `voice-hurried-thrilled` | hurried | "Yes! Yes! Go!" |
| `voice-hurried-scared` | hurried | "Whoa, whoa, hey!" |
| `voice-hurried-delivery` | hurried | "Made it! Thank you!" |
| `voice-hurried-tip` | hurried | "Keep the change!" |
| `voice-hurried-timeout` | hurried | "Too late. I'm walking!" |
| `voice-performer-thrilled` | performer | "Bravo! Encore!" |
| `voice-performer-scared` | performer | "My heart! My poor heart!" |
| `voice-performer-delivery` | performer | "What an entrance! Thank you!" |
| `voice-performer-tip` | performer | "Take a bow and a tip!" |
| `voice-performer-timeout` | performer | "The show goes on without you!" |
| `voice-observer-thrilled` | observer | "Oh. That was rather good." |
| `voice-observer-scared` | observer | "That was a wall." |
| `voice-observer-delivery` | observer | "Acceptable. Quite acceptable." |
| `voice-observer-tip` | observer | "That earned a little extra." |
| `voice-observer-timeout` | observer | "I have done the sums. Goodbye." |
| `voice-daredevil-thrilled` | daredevil | "Woo-hoo! Again! Again!" |
| `voice-daredevil-scared` | daredevil | "Ha! Ow! Ha!" |
| `voice-daredevil-delivery` | daredevil | "Best ride ever!" |
| `voice-daredevil-tip` | daredevil | "Bonus for style!" |
| `voice-daredevil-timeout` | daredevil | "Too slow! Bye!" |
| `voice-regular-thrilled` | regular | "Heh. Still got it, cabbie." |
| `voice-regular-scared` | regular | "Easy now. Easy." |
| `voice-regular-delivery` | regular | "Nice and smooth. Thanks." |
| `voice-regular-tip` | regular | "Something extra for the miles." |
| `voice-regular-timeout` | regular | "I'll get the bus." |

`thrilled` plays on stunts and `scared` on hard hits, so they come up most: they are worth a second and third take (`-2`, `-3`). The game leaves at least 2.4 s between remarks and lowers the music under them. One particular rider can have their own line too: `voice-<rider id>-<moment>`, with ids from `src/content/`.

The cabbies' own lines are a list of their own: [DRIVER-VOICES.md](DRIVER-VOICES.md).

## Count

5 music tracks, 4 ambiences, 5 driving loops, 20 short sounds, 45 voice lines: **79 clips**, of which batch 1 is 9.
