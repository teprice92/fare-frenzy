# Driver voices to generate

For Lando. The slots below are wired and silent until a clip lands. The lines and casting notes are Astra's (`src/content/drivers.js`); a test keeps this list word for word the same as the game. **Nothing has been generated and no credits have been spent.**

## What plays when

| Slot ending | When | Rules |
|---|---|---|
| `-pickup` | about 2.7 s after a rider is aboard, once their own greeting is over | dropped if somebody is still talking at 5.5 s, or the ride has ended |
| `-near-miss` | the instant of a close call | at most one every 9 s, never over someone speaking; the rider then keeps quiet about that one |
| `-shift-end` | 1.4 s after the shift ends, following the bell | always; also printed on the results screen |

Take 1 has no number, take 2 ends in `-2`. The game picks one, not the same twice running, and shows that take's words as a caption. Without clips the captions still appear. If only one take is recorded, only that one is used. Up to nine takes work, but each needs its line in the content too.

The voices slider sets the level, and music dips under a line. Riders keep the clips they have.

## Making them (ElevenLabs speech)

1. **Test batch first: Pippa's 6 lines**, plus one line each from Bram and Velva to check the voices stay apart. Check the cost, get Taylor's OK, let him hear them in the game, then do the other 40.
2. One voice per driver, the same for all six lines. Stock or designed voices only: no clones, no imitations of real people. Avoid the five voices already used for riders.
3. Send only the line as text; the direction is for casting and delivery. Dry, close, no music, no room echo.
4. Lengths: pickup 1 to 2.5 s; near-miss **under 1.2 s, starting on the first syllable**; shift-end 1.5 to 3 s. Anything over 6 s is cut.
5. Save each under its slot name in one folder and run `node tools/build-audio.mjs <folder>`. It sets the level, trims silence at the front and writes the text files. Roughly 11 KB of text per second: about 1 MB for all 48.
6. To hear one without building, drop the file on the game window. To take one out: `node tools/build-audio.mjs --remove driver-pippa-pickup`.

## Lines

### Pippa Skeg (`pippa`)

Bright young alto with a springy bounce. Call the yell like a dive score and grin through the finish.

| Slot = file name | Line |
|---|---|
| `driver-pippa-pickup` | You’re in the splash seat! |
| `driver-pippa-pickup-2` | Feet first, here we go! |
| `driver-pippa-near-miss` | Half a point off! |
| `driver-pippa-near-miss-2` | Mind the spray! |
| `driver-pippa-shift-end` | Pool’s closed. Towels on the left. |
| `driver-pippa-shift-end-2` | Last dive of the day. How’d I do? |

### Bram Bellfin (`bram`)

Weathered bass with long vowels. Give the yell one foghorn blast, then settle into a dockside murmur.

| Slot = file name | Line |
|---|---|
| `driver-bram-pickup` | Hop aboard. Gull’s got the front. |
| `driver-bram-pickup-2` | Cast off when you’re ready. |
| `driver-bram-near-miss` | Reel it in! |
| `driver-bram-near-miss-2` | Whoa, mind the stern! |
| `driver-bram-shift-end` | Tied up snug for the night. |
| `driver-bram-shift-end-2` | That’s my horn. Ferry home. |

### Tansy Rattle (`tansy`)

Husky mezzo with a brisk diner cadence. Bark warnings across the counter and soften on closing time.

| Slot = file name | Line |
|---|---|
| `driver-tansy-pickup` | One express ride, coming up! |
| `driver-tansy-pickup-2` | Slide in, sugar. I’ve got your order. |
| `driver-tansy-near-miss` | Hot behind! |
| `driver-tansy-near-miss-2` | Save the eggs! |
| `driver-tansy-shift-end` | Griddle’s off. Who wants pie? |
| `driver-tansy-shift-end-2` | Last order out. My turn to eat. |

### Orris Tick (`orris`)

Light tenor with measured beats and precise consonants. Jump up a register in alarm and end with a formal little bow.

| Slot = file name | Line |
|---|---|
| `driver-orris-pickup` | Right on the tick. Shall we? |
| `driver-orris-pickup-2` | Time me from the click of your belt. |
| `driver-orris-near-miss` | Half a tick! |
| `driver-orris-near-miss-2` | That close to noon! |
| `driver-orris-shift-end` | Tools away. The clock can take it from here. |
| `driver-orris-shift-end-2` | And on the final chime, I bow. |

### Velva Vanish (`velva`)

Velvety contralto. Draw the rider in close, pop the yell like a stage reveal and let the last word linger.

| Slot = file name | Line |
|---|---|
| `driver-velva-pickup` | Pick a street. Any street. |
| `driver-velva-pickup-2` | Keep your eyes on the meter. |
| `driver-velva-near-miss` | Presto! |
| `driver-velva-near-miss-2` | Missed by a sequin! |
| `driver-velva-shift-end` | For my final trick, I vanish. |
| `driver-velva-shift-end-2` | House lights up. Goodnight, darlings. |

### Kip Clatter (`kip`)

Raspy young baritone with a laugh in the throat. Whoop on the miss and sound happily winded at wrap.

| Slot = file name | Line |
|---|---|
| `driver-kip-pickup` | You’re just in time for the stunt! |
| `driver-kip-pickup-2` | Buckle up. Cake’s in the back. |
| `driver-kip-near-miss` | Nearly kissed it! |
| `driver-kip-near-miss-2` | Woo, still frosted! |
| `driver-kip-shift-end` | Show’s over. Let’s split that cake. |
| `driver-kip-shift-end-2` | That’s a wrap. Same dare tomorrow? |

### Nori Pip (`nori`)

Clear high alto. Build speed like a finals commentator, punch the yell hard and drop to a friendly booth voice at close.

| Slot = file name | Line |
|---|---|
| `driver-nori-pickup` | Back seat joins the bracket! |
| `driver-nori-pickup-2` | And we have a challenger! |
| `driver-nori-near-miss` | One pixel clear! |
| `driver-nori-near-miss-2` | Hitbox says safe! |
| `driver-nori-shift-end` | That’s the buzzer. Nori signing off. |
| `driver-nori-shift-end-2` | Final lap logged. Thanks for playing! |

### Suzu Fold (`suzu`)

Soft low mezzo with even breath. Snap out a short sharp warning and let a private smile color the sign-off.

| Slot = file name | Line |
|---|---|
| `driver-suzu-pickup` | Know a shortcut? Impress me. |
| `driver-suzu-pickup-2` | One receipt, one crane. Let’s go. |
| `driver-suzu-near-miss` | Paper thin! |
| `driver-suzu-near-miss-2` | Watch the wings! |
| `driver-suzu-shift-end` | Meter’s off. One last fold. |
| `driver-suzu-shift-end-2` | Another crane for the dash. Goodnight. |

### Taylor (`taylor`)

Warm, bright baritone with a grin in every word. Gush over the passenger, gasp like a game-show contestant and sign off like the end of a great date.

| Slot = file name | Line |
|---|---|
| `driver-taylor-pickup` | Welcome to the Pride Ride! Glitter’s free. |
| `driver-taylor-pickup-2` | Hop in! My fiancé says I talk too much. |
| `driver-taylor-near-miss` | Not the disco ball! |
| `driver-taylor-near-miss-2` | We have a wedding to get to! |
| `driver-taylor-shift-end` | That’s a wrap. Marshall, start the ramen! |
| `driver-taylor-shift-end-2` | Home to Florence. Home to him. |

### Marshall (`marshall`)

Low, dry and unhurried, with one eyebrow raised. Deadpan the pickup, allow one startled yelp and let real fondness slip out at the end.

| Slot = file name | Line |
|---|---|
| `driver-marshall-pickup` | Get in. Nobody saw you. |
| `driver-marshall-pickup-2` | You get the quiet fiancé tonight. |
| `driver-marshall-near-miss` | Mind the box! |
| `driver-marshall-near-miss-2` | Taylor can’t hear about that! |
| `driver-marshall-shift-end` | Lights down. Back in the box. |
| `driver-marshall-shift-end-2` | Done. My favorite passenger’s waiting up. |

10 drivers, 3 moments, 2 takes: **60 clips**. Taylor's and Marshall's twelve are not recorded: until they are, those two show captions and stay silent. They are real people, so ask Taylor before choosing voices for them, and do not clone either.
