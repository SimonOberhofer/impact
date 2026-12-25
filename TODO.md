# TODO and ideas

Open work, ideas and the handover between packages. How the game is built and how to add something to it is in [docs/guide.md](docs/guide.md).

- **New idea:** one line under "Inbox", a keyword is enough. Simon may write German, Claude files it in English.
- **Open:** Simon asked for it. What stands higher up comes first.
- **Loose ideas:** collected, nothing decided.
- **Proposals:** ideas by Claude that Simon has not confirmed. A yes moves them to "Open", a no deletes them.
- **Done:** tick it off and move it down with its date.

An entry in this list is not an order. It is built when Simon says so.

## Inbox

Empty.

## Open

**Updates** may go live at any time, also while Simon plays with friends.

**Testing:** single features are checked with automatic tests only, scripts and test code. By hand and with pictures once after a large package. No test twice, that saves tokens.

**New sounds:** first look for free real recordings (best CC0). If there is nothing good, the sound stays open and gets a line with a finished prompt under [Sounds for ChatGPT](#sounds-for-chatgpt); Simon makes it. Better left out than bad.

**Not planned:** more work on controllers, tutorials or hints for beginners. The game is played with keyboard and mouse.

### Handover to the next package

State after the pass through the whole game (25 Dec 2026): 9 modes, 6 grenades, 9 streaks, 17 weapons, 20 maps. Not built, because Simon did not want them yet: gadgets on key X, the relay server, skins.

What one has to know to work on a part, and how to add a mode, grenade, streak, map or something for the hand, is in [docs/guide.md](docs/guide.md). Only what is open belongs here.

**To try with friends (so far only checked with bots and scripts)**

- **Balance of the new things:** among bots the survivors win about 2 of 7 rounds of Infection. The knobs are `speed` and `tough` in `ROLES` (`src/game/roles.js`), for the Juggernaut `tough` and `prize`.
- **Molotov and Remington 870:** both are stronger since 25 Dec. Too much? The knobs are `r` and `dmg` of `fire` in `AREAS` and the line `r870` in `WEAPONS` (`src/weapons/data.js`).
- **Sticky Bomb:** stronger since 25 Dec as well. The knobs are `fuse`, `dmg`, `r` and `reach` (how close it has to pass to stick to somebody) of `sticky` in `BLAST` (`src/weapons/data.js`).
- **Throwing back:** key G within just under three metres (`CATCH`), everything with `back: true` in `BLAST`: frag, flash and smoke. Too easy or too hard?
- **Search and Destroy:** 3.5 s to plant, 5 s to defuse, 35 s to the explosion (top of `src/game/rules/bomb.js`).
- **Leaves on High:** about twice as many are drawn as before 25 Dec, in software 3 to 13 % per frame, not yet measured on a graphics card. The knobs are `near` and `thin` of `SHOWN` in `src/flora.js`.
- **Performance:** measured in software, smoke costs 1 %, standing in it 11 %, fire about 2 %, right in front of it.
- **Furnished maps:** cover has moved on every map except the shooting range. Is it missing somewhere, does something stand in the way? About as much of each map is in view as before, measured with `test/sight.mjs`.
- **Twelve players:** Funfair, Foundry, Mill, Library, Northwatch and Highvale are made for up to 12, Terminal and Citadel for up to 10. Too crowded or too empty? The knob is `players` in the map. Limits with more than eight: `limits` in `MODES` (Team Deathmatch 60, Kill Confirmed 55 with twelve).
- **Frame rate with twelve:** not yet measured on a real laptop. The default stays at 5 bots.

**Open edge cases**

- Who joins during the podium sees only the map until the next match.
- Picture and flow are checked with scripts and pictures, not yet by real players in a round with friends.
- The intro of the Play of the Game and five maps have no sounds of their own yet, see [Sounds for ChatGPT](#sounds-for-chatgpt).

### Larger maps

- [ ] **More large maps like Highvale.** The first one is there. Before a second one Simon and his friends should have played on Highvale: are the ways too long, is cover missing somewhere?

Entries with 🗺️ need larger maps. The small maps stay for duels and quick rounds (added by Claude).

### Maps

- [ ] **More maps** (20 so far), small to medium, rather medium: more nested, more cover, good level design
- [ ] **More life on the maps:** for example a moving train on Terminal, breaking glass or explosive barrels
- [ ] **Map events:** something happens once per match, for example the power fails on Terminal or the sea gets rough on Ferry
  - For this and "More life on the maps": only what is simple to build, like the moving train. Do not overdo it.

### Weapons and equipment

- [ ] **More weapons** (17 so far, with RPG-7 and knife)
- [ ] 🗺️ **More streaks** (9 so far)
  - The steps at 3, 6 and 9 kills stay, humans reach the big ones too.

### Modes

- [ ] **1 against 1 tournament:** everybody in the lobby plays short duels, the others watch, until one is left
- [ ] **Crazy rounds:** optional modifiers in the lobby, for example low gravity, headshots only, everybody with a revolver, or double speed

### During the match

- [ ] **Better bots**, for example with character: one camps, one rushes, one keeps throwing grenades
- [ ] **Dynamic music:** when it gets close at the end, the music picks up

### Balancing

- [ ] **Balancing**, important. Simon says when; change nothing before that. All in all it is already quite good.
  - [ ] Bots on Normal sometimes kill with one shot. Still to find out with what, for example AWM, grenades, M79 or RPG. Since 25 Dec bots throw and fire explosives much less often, the damage is the same.
    - Only read from `src/weapons/data.js`, not checked in the game: with 100 health and 100 shield one hit is enough from the AWM in the head (300), RPG (290), Fusion Rifle with all seven bolts (252), stab in the back (250), direct hit of the M79 (80 + 130) or a close frag grenade (205).

### Code and engine

- [ ] **Keep an eye on performance**, above all with new effects, without lowering the quality. First look for what can be faster without a visible difference.

### Later

- [ ] **Relay server for multiplayer:** joining can fail in strict networks, a relay would solve it. Can wait, says Simon.
- [ ] **Skins for weapons and knife.** The problem: the game saves everything only in the browser, so what one unlocked is quickly gone. Possible solution: standard skins that are free for everybody from the start.

## Sounds for ChatGPT

Sounds without a good free recording. Each gets a line with purpose, length and finished prompt. Simon makes them, Claude builds them in.

**For the five backgrounds there are real recordings on BigSoundBank**, all CC0. The site does not want an AI to load the files, so Simon fetches them: free [account](https://bigsoundbank.com/account/), mark the sounds below with the heart, then "Download favorites" as WAV and the zip into the chat. Claude mixes the backgrounds from them. Whoever prefers ChatGPT takes the prompt.

- **Highvale:** [mountain brook](https://bigsoundbank.com/s2754.html), [bells of a herd](https://bigsoundbank.com/s3220.html)
- **Mill:** [watermill](https://bigsoundbank.com/s2768.html), [wind in trees](https://bigsoundbank.com/s0904.html), [crows](https://bigsoundbank.com/s3464.html)
- **Foundry:** [metal factory](https://bigsoundbank.com/s0749.html), [fire in a boiler](https://bigsoundbank.com/s1127.html)
- **Library:** [grandfather clock](https://bigsoundbank.com/s1567.html), [edge of a wood with birds](https://bigsoundbank.com/s0905.html)
- **Funfair:** [flag in the wind](https://bigsoundbank.com/s1632.html), [hum of neon tubes](https://bigsoundbank.com/s2118.html), [squeaking swing](https://bigsoundbank.com/s1817.html) as a big wheel far away

| Purpose                                                                                | Length     | Prompt                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Intro of the Play of the Game, the player stands in the picture. So far a deep whoosh. | 3.4 s      | An epic sports broadcast sting of exactly 3.4 seconds, one heavy low drum hit with a tight brass and synth stab, a second lighter hit after 1.6 seconds, then a rising airy swell that ends in a clean cut, powerful and confident, modern shooter game, no voice, no melody, no long tail                                                                                        |
| Background for Highvale: mountain village. So far the one of Suburb.                   | 30 s, loop | Background ambience of an alpine mountain village on a clear summer morning. A fast shallow brook, light wind in spruce trees, a few mountain birds, very rarely cowbells far away in the valley, calm and even, nothing sudden, nothing like footsteps, shots or voices, clear like a field recording, no hiss, no music, stereo, loops without a seam                           |
| Background for Funfair: fairground without visitors. So far the one of Bazaar.         | 30 s, loop | Background ambience of an empty fairground in the evening. Light wind in striped canvas and bunting, a faint electric hum of many light bulbs, a big wheel creaking softly far away, evening birds, no organ and no melody, calm and even, nothing sudden, nothing like footsteps, shots or voices, clear like a field recording, no hiss, no music, stereo, loops without a seam |
| Background for Foundry: steelworks. So far the one of Depot.                           | 30 s, loop | Background ambience of a large steelworks hall. Deep steady furnace roar in the distance, low hum of machines, soft hiss of hot metal, wide reverberant room, very rarely a chain moving far away, calm and even, nothing sudden, nothing like footsteps, shots or voices, clear like a field recording, no hiss, no music, stereo, loops without a seam                          |
| Background for Library: library. So far the one of Gallery.                            | 30 s, loop | Background ambience of a large old library with a glass roof. Warm quiet room tone, a slow wall clock very far away, old wood settling now and then, faint garden birds through the windows, calm and even, nothing sudden, nothing like footsteps, shots or voices, clear like a field recording, no hiss, no music, stereo, loops without a seam                                |
| Background for Mill: watermill. So far the one of Overgrowth.                          | 30 s, loop | Background ambience of a watermill in an autumn forest. A steady brook, water dripping from a slow wooden wheel, wind in dry leaves, a few crows far away, calm and even, nothing sudden, nothing like footsteps, shots or voices, clear like a field recording, no hiss, no music, stereo, loops without a seam                                                                  |

## Loose ideas

Collected, nothing decided.

- 🗺️ **Special gadgets on key X**, like in Call of Duty: one place in the loadout for a gadget that recharges after a while, the way the grenade does.
  - By Simon:
    - Mine: on doors or on the ground, beeps shortly before it goes off
  - By Claude:
    - C4: throw it and set it off yourself, also on walls
    - Mobile cover: a small shield wall that lasts a few seconds
    - Trophy system: stops grenades and rockets that fly in
    - Grappling hook: pulls you quickly to edges and roofs (a lot of fun, but the hardest to make fair)
    - Heartbeat sensor: shows enemies close to you for a moment
    - Decoy: makes the noise of shots and shows up on the radar
    - Stim: heals you a bit at once
    - Portable jump pad: put it down and the whole team can jump

## Proposals by Claude

### Graphics, next steps

- **Check on real machines:** frame rate on Overgrowth, Citadel, Northwatch, Highvale and Library for Simon and his friends (counter in the settings). If a map is too slow, fewer leaves first.
- **Measured on Simon's machine (RTX 3090, 2560 × 1440, High, 25 Dec 2026):** a frame of the empty map takes 1.0 to 1.4 ms, thin ornaments cost nothing measurable, all plants together 13 % at most (Mill). Simon wants to keep every detail. If it stutters for friends: half the plants on Medium and Low, that gains roughly a tenth.
- **Still open:** local reflections on metal and water, so far they only reflect the sky.
- **Left out on purpose:** ray tracing, motion blur, strong depth of field, and TAA because it blurs enemies that move. SSAO neither, the contact shadows from `src/space.js` look similar and cost less.

### From the critique of the game on 24 Dec 2026

The most important first.

- **Phone:** the menu overlaps and there are no touch controls.
- **A reason for "one more match":** there is none, personal records could help.

### Around the game

- **Performance:** choose the graphics settings automatically at the first start on weaker machines, above all for the large maps.
- **Loading time:** load maps only when they are played.
- **Settings for everybody:** colours for the colour-blind, a crosshair of one's own. Less camera shake is already in the settings.

## Done

- [x] Up to twelve players instead of eight (25 Dec 2026)
  - [x] Lobby with two rows of six seats, up to 11 bots, two more colours, and bots take one that is still free
  - [x] Large maps suit up to 12 or 10 players, and the maps drawn by chance follow that
  - [x] Team Deathmatch and Kill Confirmed need more kills and tags with more than eight players, so a match takes as long as before
  - [x] New test `test/mpfull.mjs`: a full room of people over the network
- [x] Every map is furnished with a system instead of at random (25 Dec 2026), the rules are in the guide under "Furnishing"
  - [x] Library, Gallery, Terminal, Suburb, Foundry, Mill, Highvale: every room has a purpose and an axis, shelves, benches and machines stand in rows
  - [x] Bazaar: two lanes of stalls lead to the pavilion. Funfair: stalls in a square around the carousel. Ferry: cars in their lanes, a proper saloon. Canals: café, boat builder and grocer in the houses
  - [x] Blossom, Northwatch, Citadel, Skyline, Orbit, Depot, Quarry, Moonwell, Overgrowth: cover on axes and in rows, a lounge on Skyline
  - [x] New test `test/plan.mjs` draws floor plans
- [x] Modes have the names players know (25.12.2026): Zones is Domination, Hot Zone is Hardpoint, Tag Rush is Kill Confirmed, Bomb Squad is Search and Destroy, Colossus is Juggernaut
- [x] Final polish pass over the whole game (25 Dec 2026)
  - [x] Soldiers change weapons with both hands: the old one goes down, the next one comes up. Before, the model was swapped at once and the left hand snapped round
  - [x] Feet no longer jump when somebody turns back, jumps twice or lands, and the head follows the sight smoothly
  - [x] Lobby: in a small window Difficulty is no longer cut off
  - [x] Changing weapons plays its sound once, not twice
  - [x] Texts of the modes read their numbers from the mode
  - [x] New test `test/live.mjs`: how everything moves in running matches
- [x] Nothing is see-through from one side any more (25 Dec 2026), `test/solid.mjs` looks for it on every map, weapon, thing and soldier
  - [x] Vases and globe in Library, satellite dish on Orbit, awnings in Funfair, bridge in Canals, windows in Terminal, wheels of all cars
  - [x] Weapons and devices: walls of holes (AA-12, Fusion Rifle, Vector), ends of tubes, grip of the Python, knife, rag of the molotov
  - [x] Textures on round things are no longer smeared, on all maps
- [x] Grass and leaves no longer pop in: they grow and shrink smoothly with the distance, and get fewer only from 14 m on High instead of 6 m (25 Dec 2026)
- [x] Stronger Sticky Bomb (25 Dec 2026): it goes off 1 instead of 1.3 s after it sticks, sticks to enemies a little more easily, and also kills at full life when it lands within about a metre of somebody (215 instead of 185 damage, radius 5.4 instead of 4.8 m). The frag grenade keeps the bigger radius, the shorter fuse and the bounce round corners. Bots throw the Sticky Bomb from 6 instead of 5 m on.
- [x] Menus from one piece (25 Dec 2026), the rules are in the guide under "Interface"
  - [x] Settings with the same buttons as the lobby, readable in front of every map
  - [x] Loadout: the equipment fits on one page, a tick marks what is equipped, the bars of the close look have the same width everywhere
  - [x] Every button and slider sounds when the pointer reaches it
  - [x] The small lines at the bottom of the front page and of the podium are readable on bright maps
- [x] Fluid animations (25 Dec 2026). Rules and reasons: [docs/animation.md](docs/animation.md)
  - [x] Weapon, hands, what they hold, trunk and weapon of the soldiers have weight: they run over a little and settle, breathe, and turn into the next movement with the speed they had
  - [x] Phones, grenades and cases are fetched from below the picture and put away there, also when something breaks in
  - [x] New throw: ready, whip, follow through. New ground slam with the stick grenade
  - [x] Soldiers push off and brake with their feet, weapons give way under the hand that reloads
  - [x] `test/motion.mjs` finds what jumps, freezes or pops up
- [x] All models from one mould (25 Dec 2026)
  - [x] Style rules for every model in CLAUDE.md under "Models": shape, edges, material, light, and each thing only once
  - [x] Built again next to the weapons: supply crate, ammo can, bomb, tag, Sentry Gun, drone, both planes, shells, launch pads, and everything a hand calls a streak with
  - [x] The Shockwave is a heavy stick grenade that stands in the fist, an Airstrike drops bombs instead of rockets of the RPG
  - [x] Frag grenade, flashbang and throwing knife got the details of the others
  - [x] Wooden crates, cars, school buses and the van on seven maps, cover unchanged
- [x] More molotov, a little more shotgun (25 Dec 2026)
  - [x] Molotov: burns 4.7 m wide in every direction instead of 3.7, with 92 damage a second instead of 68. A full life is over after about 2.3 instead of 3 seconds. It still burns for six seconds; bots throw it from 8 m on so that they do not stand in it.
  - [x] Remington 870: 80 instead of 72 rounds a minute, a slightly tighter pattern, full damage up to 11 instead of 9 m. Two shots kill up to twelve metres, one alone still never does at full life. The AA-12 is unchanged.
- [x] Streaks after Simon's test (25 Dec 2026)
  - [x] Airstrike: the streak key only takes out the laser pointer, it stays up and one looks around freely. The trigger picks the place, the dot stays there, the ground lights up once, and the call goes out. Streak key or weapon change puts it away.
  - [x] Loadout: every streak stands next to the device that calls it, with a running screen
  - [x] One UAV and one Counter-UAV at a time for each side at most, else "Airspace occupied" and the streak is kept. A new streak gets the rule with `air` in `STREAKS`.
  - [x] No case hangs in front of the model in the loadout any more after leaving a match while shooting
- [x] New Sticky Bomb (25 Dec 2026): the frag grenade thick with adhesive paste, with its own icon. On an enemy it now sticks visibly to the outside and turns along, before it was hidden inside the body.
- [x] Bots and explosives (25 Dec 2026)
  - [x] Bots think of grenades, M79 or RPG only in some fights and once in each at most, then the gun counts again. One rule for everything that flies, new weapons too.
  - [x] They aim worse with it, the damage is the same
  - [x] In bot matches on Normal 5 instead of 15 % of the kills come from it. Half as many grenades fly, M79 and RPG fire about five times less often.
  - [x] Frag, flash and smoke no longer explode on a direct hit, they bounce off and go off shortly after, the same for everybody
  - [x] Bug fixed: an explosion in water stopped the match
- [x] Sounds out of one piece (25 Dec 2026)
  - [x] Remington 870 and AA-12: sharper crack, more bass, fewer mids, both halves of the pump are heard
  - [x] Every sound of a weapon lands when the part does, whatever the length of the animation; before they were up to 0.16 s off
  - [x] Other soldiers are heard close by when they reload, pump, throw and call a streak, also in the killcam
  - [x] One set of sounds for all menus, one sound per click
  - [x] Medals appear without a sound, the hit and the kill keep theirs
- [x] 16 open sounds from free recordings (25 Dec 2026)
  - [x] Armour falling to the ground, shotgun shell, rubble after explosions, burning smoke flare
  - [x] UAV phone, jammer, slow motion at the last kill, awards at the podium
  - [x] Pings on places and enemies, tags in Tag Rush, infected and Colossus, Sticky Bomb
  - [x] Bomb: its own beep; planting and defusing can be heard from others too
- [x] New Molotov and flames (25 Dec 2026)
  - [x] Molotov as a plain green bottle with a long neck and a burning rag
  - [x] On impact petrol and shards splash, the fire runs outwards from the middle, flickers, gives light and leaves soot and embers
  - [x] Who stands in the fire burns visibly and a moment longer (looks only, the damage is the same)
  - [x] Explosions, rockets and the signal flare have the same new fire, fireballs turn into smoke
  - [x] Fire and smoke are in the killcam too
- [x] Keys modelled on Call of Duty (25 Dec 2026)
  - [x] Lethal grenade on E, tactical on Q, streaks on 3, 4 and 5
  - [x] Knife stays on F, throwing back and planting the bomb on G, heavy weapon on 6
  - [x] Keys the player chose stay, everything else moves, and no action loses its key
- [x] Package 8: the whole game checked and tidied up (25 Dec 2026)
  - [x] The sounds of Molotov, fire, smoke and flash were broken in the live version
  - [x] Bomb Squad: the heavy weapon comes in every round, not only the first
  - [x] Colossus: after a change only the living one is marked, his parts fall where he stood
  - [x] A Sticky Bomb no longer sticks to the next life of somebody who just died
  - [x] A weak flash no longer shortens a stronger one, and a teammate's fire no longer protects from an enemy's
  - [x] The host checks hits, shots and blows more strictly before it believes them
  - [x] Frames on the heavy maps take 20 to 27 % less time without a visible difference
  - [x] Duplicate and dead code removed, tests no longer depend on chance
- [x] Package 7: new modes, ping and grenades (25 Dec 2026)
  - [x] Two places in the loadout: lethal (frag, Sticky Bomb, Molotov, throwing knife) and tactical (flash, smoke)
  - [x] Nobody sees through smoke, neither bots nor a sentry. Names and crosshair give nothing away.
  - [x] Throwing grenades back when they lie in front of you, with a medal of its own
  - [x] Ping: marks enemies, places and things for the own team, also on the minimap. Bots ping enemies and react to it.
  - [x] Five new modes with names of their own: Hot Zone (a zone that moves), Tag Rush (collect tags), Bomb Squad (bomb, rounds without respawn), Infection and Colossus (one is huge, everybody hunts him)
  - [x] Five new medals: No Thanks, Bullseye, Attached, Well Done, Lights Out
  - [x] Bots use all of it by general rules from the data, without exceptions for single weapons
  - [x] Big headlines and short messages no longer lie on top of each other
- [x] Package 6: large and medium maps (25 Dec 2026)
  - [x] Highvale, the first large map (6 to 8 players): mountain village with clock tower, two brooks, sawmill, cable car and houses with two floors
  - [x] Four medium maps (4 to 8 players): Funfair (evening light), Foundry (steelworks with casting pit and catwalks), Library (two floors full of shelves), Mill (watermill in an autumn forest)
  - [x] Zones: nobody starts next to a point any more on any map. The way to the nearest was under 6 to 18 m for every tenth start, now 9 to 32 m, on the new maps 27 to 31 m.
  - [x] Minimap: walls, buildings and cover are visible, the size is in the settings
  - [x] Confetti as new particles, bookshelves as a new pattern
- [x] Graphics and map overhaul (25 Dec 2026)
  - [x] Light on all 15 maps by one standard: warm sun, cool shadows, haze, clouds and one colour mood per map
  - [x] Soft contact shadows in corners, under edges and under the soldiers' feet, finer edges (FXAA after MSAA), calmer surfaces far away
  - [x] Water with waves, clear edge and foam at the bank, real grass and single leaves
  - [x] Particles on all maps: dust, sand, pollen, leaves, petals, snow, spray, sparks and ice, and leaves on the ground
  - [x] Overgrowth: the river runs through the whole map and comes from a waterfall
  - [x] Suburb: water tower and power lines. Blossom: great gate in the clouds, water lilies
  - [x] Bazaar: turquoise domes, palms, bunting. Canals: bell tower, chains of lights, washing lines
  - [x] Ferry: lighthouse, wooded islands, flags. Terminal: big clock under the glass roof, departure board, bright windows
  - [x] Moonwell: water and crystals in the shaft. Gallery: mobile under the ceiling, new pictures with lamps
  - [x] Skyline: tall tower, chains of lights, new neon signs. Northwatch: icicles, firs, warm lamps
  - [x] Citadel, Depot, Quarry and Orbit in the new light
  - [x] Layout, cover and ways are the same. New in the way are only the thin power poles on Suburb and two thin light masts on Skyline.
- [x] Package 5: lobby and end of a match (25 Dec 2026)
  - [x] New lobby: on top what is played next, below it mode, map, bots and their strength, at the bottom the seats. "Copy code" no longer moves anything.
  - [x] The host has full control: no bots, a fixed number or "Even teams", every bot can be removed or added with a click
  - [x] Chance draws the mode first, then a map that suits it, and the lobby shows both before the start. Team modes only from four heads and only if the teams are even. If the host picks one, it says for example "3 against 2".
  - [x] Final Kill in slow motion when a kill ends the match. If it is also the best one, it runs only once, as Play of the Game.
  - [x] The music of the menu runs from the Play of the Game to the next match, quieter during the film (`BACKING` in `src/replay.js`, `setEnding` in `src/audio.js`). The slow-motion sound sinks together with the time and is over at the shot (`SINK`).
  - [x] "Play against bots" is a room with a code too. Friends can join at any time, without internet the match starts anyway. As long as nobody is there, a menu pauses it.
  - [x] Play of the Game starts with 3.4 seconds of the player: turns to the camera and raises the weapon while time almost stands still. Then a bar counts the kills, and only the shots run slower.
  - [x] Podium on all maps in front of a fitting background, with a slow camera and the most used weapon in the hand. In team modes the best three of the winning team.
  - [x] After three seconds the awards appear on the left and the next match with the vote on the right, the scoreboard is on Tab. The chat is below the awards.
  - [x] 28 awards, every player gets exactly one, bots only the places left over (`AWARDS` in `src/game/awards.js`)
  - [x] Settings are no longer cut off at 1024 × 768
- [x] Package 4: streak animations (25 Dec 2026)
  - [x] Every streak has a movement of its own of about a second. A weapon change breaks it off and the streak is kept.
    - [x] UAV: phone out, tap, the map lights up and shows the enemies
    - [x] Counter-UAV: jammer with two antennas, finger on it, it trembles
    - [x] Attack Drone: remote with the real camera picture of the drone
    - [x] Airstrike: laser pointer with a red dot
    - [x] Supply Drop: light a flare and throw it, it burns with red smoke until the crate comes
    - [x] Sentry Gun: put the case down, it opens and the sentry rises
    - [x] Resupply: empty an ammo pouch over the weapon. Health and ammo only come at the end of the movement, after about 0.6 seconds.
    - [x] Shockwave trembles and hits harder, Overdrive visibly goes into the leg
  - [x] Others see device, laser dot and flare too, so does the killcam. Bots call the same way, UAV and Counter-UAV only when no enemy is in sight.
  - [x] The soldier's body moves along with throws and streaks
- [x] Package 3: medals and killcam (25 Dec 2026)
  - [x] Medals: 30 badges drawn in code at the top centre, several per kill one after the other, in three tiers, snapping in with a shine (`src/ui/emblems.js`, `src/ui/medals.js`)
    - Calm order: the first half a second after the kill, then about one per second. Four wait at most, further normal ones stand small below at once.
  - [x] Below the crosshair only the enemy's name and the points. The skulls there are gone, they are part of the badges now.
  - [x] Unclear names like Nemesis have a short explanation, the death screen says for example "Killed you 3 times in a row"
  - [x] Collaterals: AWM, FAL, Colt Python and Model 1894 go through enemies, with less damage behind them, with a medal of its own
  - [x] The killcam follows grenade, M79 and RPG to the explosion, also in the Play of the Game. Flights under a third of a second stay with the shooter.
  - [x] Killcam of bots: the crosshair is on who was hit. Measured 0.22 m off at most for 98 of 100 hits, before about 0.45 m.
  - [x] Overview in a fight checked: all displays at once fit in Free for All, Zones and Gun Game
- [x] Package 2: gunplay (25 Dec 2026)
  - [x] Shooting range: in the main menu below "Play against bots", targets from 8 to 70 m that say how many hits it took and how long
  - [x] Gunplay: every weapon with its own recoil, muzzle flash, smoke and echo, cases fall into the world and clink (`src/weapons/feel.js`)
  - [x] Hit feedback: shield blue, body white, head yellow, the same in the picture, the marker and the numbers. Soldiers flinch where they are hit, a shield break stands out. No damage changed.
  - [x] Falling apart: the pieces fly to suit weapon and zone, come to rest flat and burn out (`FALLS` in `src/weapons/feel.js`)
  - [x] Explosions: the earth shakes, close by it gets dull and the ears ring, fire, dust and rubble by ground and charge (`BOOMS`)
  - [x] Bullet holes by material and burn marks, visible for about 50 seconds (`src/decals.js`)
  - [x] Footsteps: the volume follows speed, crouching and ground. Sprinting is heard up to 30 m, walking 19, walking while aiming 12, sneaking 7. Dull behind walls, heavier from above, with echo from below, the own team quieter (`src/steps.js`)
- [x] Package 1: repairs (25 Dec 2026)
  - [x] Walls on Gallery and buses on Suburb are opaque again, materials clearly separated, a test for all maps
  - [x] Spawns: the view leads over the map instead of into nothing, and nobody starts in sight of an enemy as long as there is a free place
  - [x] Silent in the background, can be switched off in the settings
  - [x] Button "Report a bug" on the start page and in the pause menu, with map, mode, version and browser
  - [x] Enemies glow slightly in their colour, in team modes in the colour of the team
  - [x] Settings in groups, the two sliders for controllers only when one is connected
  - [x] Bots hit less with grenade launcher and RPG and no longer zoom nervously
  - [x] Falling into water sounds like walking in it
  - [x] `CLAUDE.md`
- [x] Map overhaul for Quarry, Citadel, Orbit and Depot (24 Dec 2026)
