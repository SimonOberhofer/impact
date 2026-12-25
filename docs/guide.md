# Guide to the game

How everything in TRIGGER//IMPACT is built and why. Being written on 25 Dec 2026; so far only the recipes are here.

## Recipes

### A new mode

- **Numbers:** an entry in `MODES` (`src/game/player.js`). `point: true` means every kill or pickup is a point (for "Match point"), `sides` sides instead of teams with `names` of their own, `rounds` rounds without respawn.
- **Rules:** a file in `src/game/rules/`, registered in `src/game/rules.js`, where the hooks are listed at the top. No other code asks for the name of a mode.
- **State:** `this.ms`, changed only with `say({ … })` on the host. It reaches everybody by itself, also latecomers and the next host. What only the host knows is set up anew by `resume()` after a change of host.
- **Special players:** a line in `ROLES` (`src/game/roles.js`) with speed, size, gear and toughness.
- **Chance:** `from` is the smallest number of heads, `room` the size a map must have (`src/game/vote.js`).
- **End of the match:** `checkEnd(byKill)` in `src/game/host.js`. Set `byKill` only if a kill really ends the match, then there is a Final Kill.

### A new grenade

- One line in `THROWS`, one in `BLAST` and, if something stays, one in `AREAS` (`src/weapons/data.js`); the model in `src/weapons/throwables.js`, an icon in `src/ui/icons.js`, look and sound in `BOOMS` (`src/weapons/feel.js`). Bots then throw it by themselves (`src/botarm.js`). How often they think of anything that flies is `KEEN` there, how far they miss is `MISS`. Both hold for every new weapon with `shot` too.
- **Bouncing:** what has `bounce` also bounces off players and only goes off after `fuse`.
- **Seeing:** whether one player sees another is only answered by `inSight(a, b)` (`src/game/areas.js`), smoke included. Do not use `col.los` unless it is really only about walls.
- **Awards:** a new title is a line in `AWARDS` (`src/game/awards.js`), counting is in `COUNT` below it.

### Something new in the hand

- **Describe it once:** a line in `CARRY` (`src/weapons/carry.js`): where the fist takes hold, where the thumb points, on which side the palm lies, the button for the thumb if there is one. Then `node grips.mjs <name>` lays palm and fingers on the model. `node test/carry.mjs` checks it, `node test/carry.mjs picture.jpg <name>` shows it from all sides. After a change of the model, running `grips.mjs` is enough.
- **Clips only say what the thing does:** `cam` in `COMMON` moves the object, not the hand. All zeros means upright and facing the eyes. Hand, wrist and elbow follow by themselves.
- **Tapping:** `press` in `CARRY` is a list of places, `tap` in the clip says when the thumb is on which: `[time, pressed, place]`. The screen (`src/weapons/screens.js`) draws its keys exactly there and gets with `touch` how often it was tapped. The last touch is the call, `on` and `release` belong at the same time.
- **Joints:** `JOINTS` in `src/rig.js` says how far wrist, forearm, elbow, shoulder, neck and back go. That holds for the first person and for the soldier from outside, also for bots and in the killcam. A weapon at the hip gives way when the wrist can go no further, not while aiming.
- **Soldier from outside:** it takes the same clip as the first person. A line in `ARM` (`src/avatar/action.js`) is only needed for what moves the whole body, like throwing and striking.
- **Tests:** `test/hands.mjs` reports clips no arm can do, `test/avatar.mjs` every joint of the soldier that goes too far.

### A new streak

- A clip in `COMMON` (`src/weapons/clips.js`) with the name of the streak and the same name in `ACTS` (`src/game/acts.js`; only append, 32 places). At `release` it goes out. What it does on the spot is in `PLACE`, `NOWHERE` and `OUT` (`src/local/streaks.js`), devices in `src/weapons/devices.js`. How the hand holds the device is a line in `CARRY`, see above.
- **Minimap:** `planOf` in `src/weapons/screens.js` draws every map from above, from the ways of the bots. The phone of the UAV uses it.
- **Picture in the picture:** `R.inset` (`src/render.js`) renders the view of another camera, so far for the drone. It draws about half as much as the normal picture, so only 15 times a second and only briefly.

### A new map

- **Template:** quickest is to start from a similar one: outdoors Mill or Highvale, in town Funfair, indoors Foundry or Library. Building blocks and look: [map-overhaul.md](map-overhaul.md).
- **Two halves:** everything is built once and repeated turned by 180 degrees. `twin: { paint: 'paint2' }` gives the second half other colours, `only: 0` or `only: 1` puts a part on one side only.
- **Size:** 130000 points at most, checked by `test/nav.mjs`. `detail` above 1 saves points, thin parts need no bevel (see `box` at the start of `build` in Mill).
- **Roofs:** a double jump reaches 3 m, so from a railing on the first floor almost every roof. The edge of the map has to be higher, `test/climb.mjs` must say "falls 0".
- **Below the ground:** a pit needs `low` in the map, else bots do not find into it (Foundry).
- **Sound:** `sounds: 'suburb'` borrows the background of another map. Once its own lies in `sound/<map>.mp3`, that line goes.
- **Menu and podium:** `src/spot.js` finds the place for the soldiers, `podium` fixes the one for the podium (Highvale). `test/spot.mjs` checks that nothing hangs in front of the camera.
- **Grass:** nothing grows under what visibly lies on the meadow (`lids` in `src/flora.js`), also if it is not solid, like a path. Checked by `test/grass.mjs`.
- **Bark and straw:** `bark` runs lengthwise on lying trunks by itself (`grain` in `MATERIALS`), for bales and sacks there is `straw`.
- **Loading:** `World.parts()`, `Nav.parts()` and `spots()` work a map out in small pieces (generators with `yield`), only `enter()` swaps them in. In menus `game.work()` does one piece per frame, `setMap(id, true)`. A match still loads in one go. New work at loading time therefore needs a `yield` too.
- **Spawns in Zones:** nobody starts beside a point, the rule is `ZONE` in `src/game/spawns.js`. A mode with a moving zone gets this by itself if its points are in `zones`.
- **Bake the light last:** `node bake.mjs <map> 160`, just under two minutes.

### New sounds

- `build.mjs` packs every `*.bake.js` in `src/audio` by itself and stops if one is missing. After new sounds always run `npm run build` and `test/release.mjs` too: once a missing pack sounded right in the test version only.
- Free recordings (`src/audio/found.js`): the recordings, their origin and `mix.py`, which makes the finished sounds, are in the project folder under `sounds/aufnahmen-cc0/found`. Then `node recordings.mjs <…/aufnahmen-cc0> found`. Claude loads nothing from OpenGameArt and BigSoundBank, both do not want that. Free sounds come from npm and Ubuntu packages with a licence per file.

### Fire, shadows, keys

- **Fire (`src/blaze.js`):** all flames share the same colours (`GLOW`) and the same noise picture. What burns in a hand or on a model gets `flameMesh(height, colour)`, a fireball is `fx.fire()`, splashed petrol and shards are `drops` and `shards` in `BOOMS`. What lies in `AREAS` is drawn only by `showAreas()`, also in the killcam.
- **Shadows (`src/shade.js`):** the shadow of the map is drawn once and kept, afterwards only where something moves. So everything that stands still belongs in `World.group`, and everything that moves and casts a shadow directly in the scene.
- **Keys (`src/keys.js`):** the defaults follow Call of Duty on the PC, key X stays free for gadgets. Whoever changes a default key raises `KEYSET` and puts the old key in `BEFORE`, then saved keys move by themselves.
