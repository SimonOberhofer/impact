# TODO and ideas

Open work, ideas and the handover between packages. How the game is built and how to add something to it is in [docs/guide.md](docs/guide.md).

- **New idea:** one line under "Inbox", a keyword is enough. Simon may write German, Claude files it in English.
- **Open:** Simon asked for it. What stands higher up comes first.
- **Loose ideas:** collected, nothing decided.
- **Proposals:** ideas by Claude that Simon has not confirmed. A yes moves them to "Open", a no deletes them.
- **Done:** the entry goes out. What was done and when is in the git history, how it works now in the guide.

An entry in this list is not an order. It is built when Simon says so.

## Inbox

Empty.

## Open

**Updates** may go live at any time, also while Simon plays with friends.

**Testing:** single features are checked with automatic tests only, scripts and test code. By hand and with pictures once after a large package. No test twice, that saves tokens.

**New sounds:** first look for free real recordings (best CC0). If there is nothing good, the sound stays open and gets a line with a finished prompt under [Sounds for ChatGPT](#sounds-for-chatgpt); Simon makes it. Better left out than bad.

**Not planned:** more work on controllers, tutorials or hints for beginners. The game is played with keyboard and mouse.

### Handover to the next package

What there is: 9 modes, 6 grenades, 9 streaks, 17 weapons, 20 maps. Not built, because Simon did not want them yet: gadgets on key X, the relay server, skins.

What one has to know to work on a part, and how to add a mode, grenade, streak, map or something for the hand, is in [docs/guide.md](docs/guide.md). Only what is open belongs here.

**To try with friends (so far only checked with bots and scripts)**

- **Balance of the new things:** among bots the survivors win about 2 of 7 rounds of Infection. The knobs are `speed` and `tough` in `ROLES` (`src/game/roles.js`), for the Juggernaut `tough` and `prize`.
- **Molotov and Remington 870:** too strong? The knobs are `r` and `dmg` of `fire` in `AREAS` and the line `r870` in `WEAPONS` (`src/weapons/data.js`).
- **Sticky Bomb:** too strong? The knobs are `fuse`, `dmg`, `r` and `reach` (how close it has to pass to stick to somebody) of `sticky` in `BLAST` (`src/weapons/data.js`).
- **Throwing back:** key G within just under three metres (`CATCH`), everything with `back: true` in `BLAST`: frag, flash and smoke. Too easy or too hard?
- **Search and Destroy:** 3.5 s to plant, 5 s to defuse, 35 s to the explosion (top of `src/game/rules/bomb.js`).
- **Leaves on High:** they cost 3 to 13 % of a frame in software, not yet measured on a graphics card. The knobs are `near` and `thin` of `SHOWN` in `src/flora.js`.
- **Performance:** measured in software, smoke costs 1 %, standing in it 11 %, fire about 2 %, right in front of it.
- **Furnished maps:** is cover missing somewhere, does something stand in the way?
- **Twelve players:** Funfair, Foundry, Mill, Library, Northwatch and Highvale are made for up to 12, Terminal and Citadel for up to 10. Too crowded or too empty? The knob is `players` in the map. Limits with more than eight: `limits` in `MODES` (Team Deathmatch 60, Kill Confirmed 55 with twelve).
- **Frame rate with twelve:** not yet measured on a real laptop. The default stays at 5 bots.

**Open edge cases**

- Who joins during the podium sees only the map until the next match.
- Picture and flow are checked with scripts and pictures, not yet by real players in a round with friends.
- The intro of the Play of the Game has no sound of its own yet, see [Sounds for ChatGPT](#sounds-for-chatgpt).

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
  - [ ] Bots on Normal sometimes kill with one shot. Still to find out with what, for example AWM, grenades, M79 or RPG. Bots throw and fire explosives only in some fights (`KEEN` in `src/botarm.js`).
    - Only read from `src/weapons/data.js`, not checked in the game: with 100 health and 100 shield one hit is enough from the AWM in the head (300), RPG (290), Fusion Rifle with all seven bolts (252), stab in the back (250), direct hit of the M79 (80 + 130) or a close frag grenade (205).

### Code and engine

- [ ] **Keep an eye on performance**, above all with new effects, without lowering the quality. First look for what can be faster without a visible difference.

### Later

- [ ] **Relay server for multiplayer:** joining can fail in strict networks, a relay would solve it. Can wait, says Simon.
- [ ] **Skins for weapons and knife.** The problem: the game saves everything only in the browser, so what one unlocked is quickly gone. Possible solution: standard skins that are free for everybody from the start.

## Sounds for ChatGPT

Sounds without a good free recording. Each gets a line with purpose, length and finished prompt. Simon makes them, Claude builds them in.

| Purpose                                                                                | Length | Prompt                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Intro of the Play of the Game, the player stands in the picture. So far a deep whoosh. | 3.4 s  | An epic sports broadcast sting of exactly 3.4 seconds, one heavy low drum hit with a tight brass and synth stab, a second lighter hit after 1.6 seconds, then a rising airy swell that ends in a clean cut, powerful and confident, modern shooter game, no voice, no melody, no long tail |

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
- **Measured on Simon's machine (RTX 3090, 2560 × 1440, High):** a frame of the empty map takes 1.0 to 1.4 ms, thin ornaments cost nothing measurable, all plants together 13 % at most (Mill). Simon wants to keep every detail. If it stutters for friends: half the plants on Medium and Low, that gains roughly a tenth.
- **Still open:** local reflections on metal and water, so far they only reflect the sky.
- **Left out on purpose:** ray tracing, motion blur, strong depth of field, and TAA because it blurs enemies that move. SSAO neither, the contact shadows from `src/space.js` look similar and cost less.

### From the critique of the game

The most important first.

- **Phone:** the menu overlaps and there are no touch controls.
- **A reason for "one more match":** there is none, personal records could help.

### Around the game

- **Performance:** choose the graphics settings automatically at the first start on weaker machines, above all for the large maps.
- **Loading time:** load maps only when they are played.
- **Settings for everybody:** colours for the colour-blind, a crosshair of one's own. Less camera shake is already in the settings.
