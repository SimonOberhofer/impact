# Guide to the game

How everything in TRIGGER//IMPACT is built and why. Written for Claude: read chapter 1 once, then only the chapter of the part you are about to change, and correct it in the same commit. It describes only how things are now: what was before is in the git history.

What stands elsewhere is not repeated here: paths, commands and every test are in [README.md](../README.md), working rules and the style of models and sounds in [CLAUDE.md](../CLAUDE.md), the look of a map in [map-overhaul.md](map-overhaul.md), open work in [TODO.md](../TODO.md). Balance numbers live in the code and are named here only by their constant, because they change.

## Contents

| Before you change                                     | read                                                                    |
| ----------------------------------------------------- | ----------------------------------------------------------------------- |
| anything at all                                       | [1 The whole in one page](#1-the-whole-in-one-page)                     |
| start-up, the frame, pausing, loading                 | [2 Start-up and the frame](#2-start-up-and-the-frame)                   |
| rules, damage, score, modes, spawns, streaks          | [3 The match](#3-the-match)                                             |
| messages, rooms, what happens when the host leaves    | [4 Network](#4-network)                                                 |
| walking, jumping, collisions                          | [5 Movement and collision](#5-movement-and-collision)                   |
| shooting, sights, recoil, input, calling a streak     | [6 The player at this machine](#6-the-player-at-this-machine)           |
| numbers of a weapon, a grenade, a streak              | [7 Weapons as data](#7-weapons-as-data)                                 |
| a model                                               | [8 Models](#8-models)                                                   |
| a clip, a hand, the weapon on the screen, a soldier   | [9 Animation](#9-animation)                                             |
| bots                                                  | [10 Bots](#10-bots)                                                     |
| geometry, colours or light of a map                   | [11 Maps](#11-maps)                                                     |
| shaders, shadows, post-processing, anything about fps | [12 Drawing](#12-drawing)                                               |
| particles, holes, fire, smoke                         | [13 Effects](#13-effects)                                               |
| a sound, music                                        | [14 Sound](#14-sound)                                                   |
| killcam, Play of the Game, podium                     | [15 Replays and the end of a match](#15-replays-and-the-end-of-a-match) |
| HUD, menus, keys, settings                            | [16 Interface](#16-interface)                                           |
| the build, a test                                     | [17 Build and tests](#17-build-and-tests)                               |
| nothing yet, you want to add something                | [18 Recipes](#18-recipes)                                               |

## 1 The whole in one page

One HTML file runs everything. There is no server: one of the players is the **host**, and a match against bots is the same thing with nobody else in the room. So there is one code path for alone and together, and every rule has to be written as if somebody else were asking for it.

```
input ─► Local (this player) ─► Mover, ViewModel, Combat.shoot
                │ req({k, …})                      "I hit you", "I threw this"
                ▼
        host: handle() ─► REQUESTS[k]              checks it, applies the rules
                │ emit({k, …})
                ▼
        everybody: EVENTS[k]                       changes state, shows it, films it
                ▼
        World · FX · Sound · Avatar · Hud · Replay
```

Five ideas explain most of the code:

1. **Whoever acts decides what they hit, the host decides what it does.** Shooting feels exact whatever the ping is, and still nobody can hand out damage the rules do not allow.
2. **Tables instead of cases.** A weapon, grenade, streak, material, mode, role, medal, sound or key is a line in a table, and all code reads the line. If you are about to write `if (id === 'm79')`, add a field instead. Bots, HUD, loadout page, killcam and tests then know the new thing by themselves.
3. **One thing, one source.** The same clip moves the hands in the first person, the soldier seen from outside, the killcam and the time a bot needs. The same model is in the hand, in the air, on the ground and on the loadout page. When two of them disagree, somebody has copied something.
4. **Everything is made by code.** Geometry, textures and part of the sounds come out of functions. Only baked light, recordings, grips and pictures of maps are files, and each of them is made by a script in the root folder; never edit a `*.bake.js` or `src/weapons/grips.js` by hand.
5. **Nothing may stall.** Whatever takes longer than a few milliseconds is a generator with `yield`, or is done at the start behind the loading screen.

Words the code uses everywhere:

| Word        | Meaning                                                                                                               |
| ----------- | --------------------------------------------------------------------------------------------------------------------- |
| `G`, `game` | the match, an instance of `Game`                                                                                      |
| `p`         | a player (or a bot): name, health, score, role                                                                        |
| `p.s`       | the state of a body: place `p`, speed `v`, `yaw`, `pitch`, `crouch`, `weapon`, `act`. This is what goes over the wire |
| `mv`        | a `Mover`, the physics of a body. Only the own player and the bots of the host have one                               |
| `vm`        | the `ViewModel`, hands and weapon in the first person                                                                 |
| `it`        | an item in a slot: weapon id, `mag`, `res`                                                                            |
| `ctx`       | the shared objects (`game`, `world`, `fx`, `sound`, `vm`, …), copied into whoever needs them                          |
| `ms`        | the state of the mode                                                                                                 |
| act         | the clip somebody is playing, as a number everybody knows                                                             |
| slot        | on a map, one of the 18 names in `MATS` a colour and texture is given to; at a player, one of `SLOTS`                 |
| anchor      | a place on a weapon that a hand holds                                                                                 |

Conventions that are easy to break:

- Metres, seconds, radians, y up. Yaw 0 looks along -z. In the tables of clips and models angles are degrees.
- `V(x, y, z)` makes a new vector. Hot code reuses vectors, so `clone()` whatever you keep.
- `damp(a, b, rate, dt)` instead of a fixed share per frame, or it behaves differently at 60 and at 240 Hz.
- What only looks random may use `Math.random()`. Whatever has to be the same every time (geometry, sounds) uses `rng(seed)` or `noise()`.
- No German, no names of players in logs, comments that say why.

## 2 Start-up and the frame

**Files:** `src/main.js`, `src/stock.js`, `src/pace.js`, `src/effort.js`, `src/room.js`, `src/capture.js`, `src/ui/loading.js`, `src/game/arrival.js`, `src/ui/veil.js`.

`boot()` creates everything once and connects it: settings, `Renderer`, `Sound`, `World` with a random map that stands behind the menu, `FX`, `ViewModel`, `Net`, `Input`, then `Game`, `Local`, `Hud`, `Stage`, `Menu`, `Lobby`, `Finish`, `Room`, `Capture`. Sounds and silhouettes of the weapons are worked out here too. `Stock` (`src/stock.js`) builds every model there is, compiles every shader and draws all of it once behind the loading screen, because whatever is made in the middle of a fight costs a visible hitch. Props, weapons and `MAT` get in there by themselves; **a new material anywhere else has to be handed to it** (`samples()`, `ORNAMENTS()`, `sampleZone()`), and `test/stalls.mjs` says what is missing. It keeps one piece of each material for good and pins the shaders: three.js throws a shader away with the last thing that wears it.

The match never touches the page. It calls functions of an object `ui` (`onStart`, `onEnd`, `feed`, `replay`, `points`, `chat` …) that `main.js` fills in.

One frame, in this order:

1. `pace.tick()` decides whether this refresh of the monitor gets a picture at all.
2. `world.update()`: the clock of water, wind and drift.
3. `step()`: a piece of map loading (`game.work()`), `input.poll()`, `game.update()`, `local.update()`.
4. `hud.draw()`, the camera of the menu and `stage`, `fx.update()`, panels, then `R.render()`. Behind the cover of the way into a match none of this happens.

- **The loading screen says what is loading:** the download in megabytes (`IMPACT_PART` in `build.mjs`), then `STEPS` in `src/ui/loading.js`. Only what really takes place at that moment, and nothing waits for the text. Something further to load, like the account of the player, is a line in `STEPS` and a `loading()` in front of it in `boot()`.
- **A hidden tab goes on.** Browsers stop drawing there, so a worker sends a message every 33 ms and the match runs on by `step(dt, false)`. The host may look at another tab without freezing everybody.
- **Pausing:** a menu stops a match only when nobody else is connected (`net.alone`), and not behind the quick loadout key (`paused()`).
- **Too slow a machine:** `Effort` (`src/effort.js`) looks at the pace of a match. The resolution goes down in small steps, to `LEAST`, then the quality. After `FINE` seconds with room to spare it tries one step up, and never again if that was too much. What it found is kept in `localStorage` (`impact-effort`), so the next visit does not begin with stutter. It never touches the setting the player has saved; choosing one starts from the top.
- **How it really ran:** `Tally` (`src/pace.js`) counts how long the pictures of the last match stayed and how much of that the processor needed. It goes into the bug report under `Pace`: slow pictures with little work on the processor mean the graphics card.
- **Limit of the frame rate:** `Pace` leaves out whole refreshes. Any other number would show some pictures longer than others.
- **Room:** six-character codes, `#code` in the address as an invitation. The seat is kept in `sessionStorage`, so a reload leads back to the same score. What stands behind `?` in the address is not the game's: `inviteLink()` does not pass it on and `clearAddress()` removes it; only the dev build keeps it, for `?broker=`. A match against bots opens a room too (`room.announce()`), so friends can come in at any time; nothing waits for it, without internet the match simply goes on alone. The shooting range stays private.
- **Mouse and full screen:** always the mouse first; full screen uses up the click the browser demands for both (`src/capture.js`).

### The way into a match

Nobody stands on a map while somebody else still builds it, and nothing is left to be done once the countdown runs.

1. The host calls `goOn()`: `decide()` settles mode, map and teams, and `load` tells everybody.
2. `expect()` closes the cover (`Veil`: name and picture of the map, blurred because it is made for a small card, and a bar). Behind it `readying()` works out the map, the soldiers with their weapons and the plans of the minimap, then draws the whole map once and goes on drawing until the pictures come evenly, for `SETTLE` at most.
3. Each player answers with `ready`. The host starts once nobody is left in `awaited`, or after `PATIENCE`. `start` then only puts people on the map.

- **Coming into a running match** goes the same way: `queue()` keeps `init` or `start` for a map that is not there yet, and everything after it, in order until it is. The host puts nobody on the map who is still in `awaited`; `init` and `start` are answered with `ready` too.
- **The next map is worked out during the podium** (`ahead()`), as soon as it is known; with a vote, once everybody has voted and there is a winner. `setMap(id, true, true)` keeps it until it is asked for.
- **The host leaves meanwhile:** `hurry()` does the rest in one go, because the heir has to carry on.
- **If it fails**, `ui.onStuck()` leads back to the menu with a message. If the graphics driver gives up, `veil.broken()` offers to reload.
- **In menus** a map that is worked out behind the open page shows as a thin line at the top edge.
- **Tests with their own clock** have `game.patient = false` (`test/_page.mjs`): then `goOn()` starts at once.

`window.NG` holds all these objects, only in the dev build. The tests live on it.

## 3 The match

**Files:** `src/game.js` (state), `src/game/*.js` (one part each, copied onto `Game.prototype`), `src/game/rules/*.js` (one file per mode with own rules). In every method of these parts `this` is the match. No two parts may use the same name for something; the start-up stops if they do.

### State and flow

`phase` goes `menu` → `lobby` → `play` → `end`. Beside it `wait` is the countdown (the match stands still, one can look around) and `hold` the pause while the room changes hands. `cfg` is what the lobby sets: mode, map, bots, skill, streaks, limit, and with `anyMode` and `rot` whether chance or a vote picks the next one (`src/game/vote.js`).

- **Requests** are what a player asks for: `req(m)` on any machine → `handle()` on the host → `REQUESTS` in `src/game/host.js`. Everything in `m` comes from a stranger: check numbers with `num`, vectors with `vec`, keys with `hasOwn`, the name of a player with `cleanName()`, a loadout with `cleanLoadout()`, and clamp them.
- **Events** are what has happened: `emit(e)` on the host → `EVENTS` in `src/game/events.js` on every machine, the host included. State changes in the handler of the event, never beside it, otherwise guests drift away from the host.
- Parts bring their own handlers and are merged in: `GADGET_EVENTS`, `AREA_EVENTS`, `PING_EVENTS`, `RULE_EVENTS`, `ROLE_EVENTS`, `RULE_REQUESTS`.
- `init` gives a latecomer the whole match at once. A new piece of state that outlives an event has to be in there, and in `keep` (chapter 4) if the next host needs it.

### Damage, kills, healing

`damage()` in `src/game/host.js` is the only place where health goes down. It knows spawn protection, own side, resistance during Overdrive, perks and roles that are hard to bring down; the arithmetic is `worn()` in `src/game/perks.js`, which the shooter's own machine uses to foretell the hit too. A player has 100 health and four plates of 25 in front of it (`PLATES`, both in `src/weapons/data.js`); `p.sh` is what the plates still hold together. `kill()` ends a life, `credit()` works out score, streak, assists and medals and writes them into the `kill` event, so that everybody shows the same.

- **Plates never come back by themselves.** They come from kills, assists and goals (`credit()`, `helped()`), or by hand: hold the key `plate`, one after the other goes in, each counts when it clicks. A shot or anything else for the hands breaks it off. Reason: whoever wins can take the next fight at once, whoever hides has to do something for it and is heard.
- Health heals after a while without a hit (`REGEN`), after a kill at once.
- A hit that breaks a plate has `br` in its `dmg` event: 1, or 2 for the last one. `so` says that the last plate took the rest (Bulwark).
- Kills by streaks do not count towards the next streak (`BY_STREAK`), else one good life would never end.
- `lastHitter()` gives a fall over the edge to whoever pushed.
- **Points are not balance of the fight:** `POINTS` (`src/game/points.js`) and `MEDALS` (`src/game/medals.js`, with tier and reason) only decide ranking and praise. `skill()` picks the medals that say how a kill was done; the title of a replay comes from them.

### Perks, colours, wildcards

**Files:** `src/game/perks.js` (rules on every machine), `src/local/perks.js` (hands and senses of the own player), tables `TRAITS`, `PERKS`, `BONUS`, `WILDS` in `src/weapons/data.js`.

- **Everything is a number in `TRAITS`.** `traitsOf()` lays the three perks, the bonus of their colour if all three share one, the wildcard and the role of a player over it and gives `p.traits`, set by `outfit()` at the start of a life. All other code asks `p.traits` and never for the id of a perk, so bots, killcam and HUD know a new one by themselves.
- Red is for whoever attacks, blue for whoever knows more, green for whoever holds out. A bonus changes how one plays and has a price or a condition: with Bloodrush no hand puts in plates.
- Everybody has to know the loadout of a life, because it changes damage and sight on every machine: `lifeOf()` travels in `sp` and `init`.
- Who shows through walls for whom is `tagged()`, whom radar and machines miss is `unseen()`, whether somebody aims at somebody is `aimsAt()`. Soldiers show through walls as themselves, in red: `Avatar.through()` draws a twin of every piece only where something is in front of it. Grenades and machines are icons (`behind()` in `src/ui/overlay.js`), whoever aims at us is an orange wedge like the red one of a hit (`direction()`).
- **A wildcard can open a slot** (`opens` in `WILDS`): that part of `PARTS` (`src/game/loadout.js`) then also takes its `more`, a second primary weapon or a second lethal grenade. It may, it does not have to. `alike` keeps the same thing out of two slots, and with another wildcard `cleanLoadout()` puts something allowed back.
- **A perk can bar something** (`bars` in `PERKS`): with Butcher there is no throwing knife in the loadout, only a knife kill brings one. `idsOf()` leaves it out for the menu, bots and everything from the network, perks and wildcard are settled before the rest, and its card stays, dark, with the name of the perk (`barOf()`).
- What a kill brings into the hand (`bag.spare`, the knife of Butcher) is thrown before the grenade and pulses above it in the HUD, while the grenade is greyed out.
- Roles and Gun Game have no perks: whoever plays there has what the mode gives.
- **Balance:** `test/balance.mjs` lets bots with every colour and mixes play each other and prints kills per death. Look at a full match and a small one, they favour different things.

### Modes

A mode is a line in `MODES` (`src/game/player.js`): numbers and texts. A text that names a number reads it from the same line, so it cannot go stale. What a win takes depends on the head count, bots included, so that a match lasts about five minutes with two as well as with twelve: `limits` (and `times`, where the clock decides) are tables by number of players, `forHeads()` reads what lies between two entries, and `Game.mode` hands out the line with the numbers that count. The head count is `cfg.heads`, taken at the start of a match: whoever comes or leaves in the middle of it changes nothing. Domination has one limit for all, because its points come from zones and not from kills. A short ladder in Gun Game leaves out weapons all along the way (`gunAt()`). To set these numbers, let bots play each mode without a limit and see when the leader gets there; hard bots are up to a third faster than normal ones. What numbers cannot say is a set of hooks, called by `ask('hook', …)`; `src/game/rules.js` lists them. The ids are not the names players read:

| Id           | Name                          | Where its rules are            |
| ------------ | ----------------------------- | ------------------------------ |
| `ffa`, `tdm` | Free for All, Team Deathmatch | `MODES` alone                  |
| `gun`        | Gun Game                      | `src/game/gungame.js`          |
| `zones`      | Domination                    | `src/game/zones.js`            |
| `hot`        | Hardpoint                     | `src/game/rules/hotzone.js`    |
| `tags`       | Kill Confirmed                | `src/game/rules/tags.js`       |
| `bomb`       | Search and Destroy            | `src/game/rules/bomb.js`       |
| `infection`  | Infection                     | `src/game/rules/infection.js`  |
| `juggernaut` | Juggernaut                    | `src/game/rules/juggernaut.js` |

The own side is always blue and the other red, on every screen (`SIDES`). So nobody has to remember which team they are in, and text must never say "blue team". Without teams players have their own colours. In Search and Destroy the side also decides what to do, and it changes with every round. So each round opens with a headline for as long as the countdown runs (`ui.begins()`, a bomb for Attack, a shield for Defend; in the first round it takes the place of the map's name), and `under()` keeps the same sign below the letters A and B until the round is over.

Special players are lines in `ROLES` (`src/game/roles.js`): speed, size, gear, toughness, and `traits` for what is different about their plates.

### Spawns

`src/game/spawns.js` scores every spawn of the map: away from enemies, out of their sight, not beside the last death, in Domination and Hardpoint not beside a point. A duel needs shorter distances than a full room (`WAY`). If an enemy sees or is close to the best of them, random places of the walkable grid are tried as well, up to `SPARE`: in a full room on a small map often only one in a hundred is safe. That can take thousands of rays, so `landing()` does a few places in every step, and the life begins as soon as one is found. `Nav.outlook()` turns the player to where most of the ground is.

### Everything that flies, lies or stands

| Part                                  | What                                                      | Rules to know                                                                                                                                                                        |
| ------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `projectiles.js`                      | grenades, rockets, bolts, airstrike shells                | the machine of the thrower flies it and reports `boom`; the others fly the same path to look at. Flags are in `BLAST`: `bounce`, `fuse`, `stick`, `leaves`, `dazzle` …               |
| `areas.js`                            | fire and smoke that stay                                  | numbers in `AREAS`. Two fires do not add up, smoke puts fire out. **Whether A sees B is only answered by `inSight()`**: walls and smoke. Radar, bots, spotting and spawns all use it |
| `gadgets.js`                          | sentry, drone                                             | ids from 200 on; they look like a player to all code (`s`, `core()`, `owner`), so weapons hit them without a special case. The host picks their targets                              |
| `pickups.js`                          | ammunition, heavy weapon, crate, tag, knife               | everybody sees them, the host gives them out                                                                                                                                         |
| `streaks.js`, `calls.js`, `planes.js` | what a streak does, its mark in the world, UAV in the sky | `TIERS` says after how many kills; after some lives without one the first comes earlier (`MERCY`). One UAV and one Counter-UAV per side (`airspace`)                                 |
| `pings.js`                            | marks for the own side                                    | limited in number and time, bots answer to them                                                                                                                                      |
| `range.js`                            | the shooting range                                        | a mode that never comes up by chance, its targets are players with a very simple brain                                                                                               |

### End

`checkEnd(byKill)` → `end` event → films (chapter 15) → podium and, if set, a vote → `planNext()` decides what comes next. `AWARDS` (`src/game/awards.js`) picks titles for up to `PLACES` players: each needs a minimum, the ones that stand out most from the second best and are rare come first, and every person gets one.

## 4 Network

**Files:** `src/net.js` (transport), `src/room.js` (joining, coming back), `src/game/replication.js` (positions), `src/game/handover.js` (a new host).

- **Finding each other:** both sides connect to several public brokers at once (`BROKERS`: MQTT and the PeerJS cloud) under a topic made from a hash of the room code. The handshake is encrypted with a key from the same code. After that all traffic is a direct WebRTC connection between host and guest; guests are not connected to each other. No broker of the list has to work, one is enough. The dev build uses none of them, only what `?broker=` in the address names, so tests never reach the public ones.
- **Version:** `BUILD` is a fingerprint of all source files. Different versions refuse each other, so messages need no compatibility and formats may change freely.
- **Two channels per link:** `r` is reliable and ordered, for JSON messages with a field `k`; `u` may lose packets, for positions. A lost position is out of date anyway.
- **How many:** `SEATS` (`src/game/player.js`) is the only place that says how many players fit; lobby, bots, map screen, replays and network read it. `COLORS` has to have at least as many entries, and the seats in the lobby stand in two rows of six (`#roster`). Twelve is a compromise: with sixteen, bots in Free for All started more than half of their lives in sight of an enemy on Terminal and Citadel (Highvale was fine), and the host has more to work out and to send. With twelve the simulation of a bot match took about 30 % longer than with eight, without drawing. The host sent 1.5 Mbit/s to a full room at 31 states a second (`test/mpfull.mjs`), so expect about 2 at the full 40. Which maps have room for how many is `players` in each map; `test/spawns.mjs` checks every map with that number.
- **Positions:** 25 bytes per player, about 60 times a second, fewer times with many links. Guests send themselves, the host sends everybody. Arrivals are drawn a little late, with a delay that follows the jitter of the line, and interpolated between two known states. `act` packs which clip somebody plays with a small counter, so that the same clip twice in a row is seen as two (`src/game/acts.js`, 5 bits: only append, 32 places).
- **Waiting for the host would feel bad**, so the shooter shows hit marks and numbers at once (`predict`) and corrects itself when the event arrives (`confirm`). What nobody aims by hand (`UNMANNED`: fire, sentry, drone, crate) is only shown then. Both end in `showHit()`, so every own hit has the same marker and tone.
- **The host leaves:** once a second it sends `keep` to everybody: who is next (best ping first), clocks, and the fields in `CARRY` (`src/game/player.js`) that only a host knows. If it says goodbye, the next one takes over at once; if it vanishes, `follow()` in `src/room.js` tries the old host briefly and then each heir in turn. Meanwhile the match is on `hold`. **A new field only the host knows belongs in `CARRY`.** A mode gets `resume()` for the same reason.
- **Two hosts at once** can happen when a line was gone only for a moment. Each says with a generation number that it runs the room (`claim()`), and the older one gives up.
- Numbers 1 to 99 are people, above that bots, from 200 on gadgets. An id has to fit into one byte.

Test everything here with `test/mp.mjs`, `test/handover.mjs` and the other `mp*` tests; they need the local servers named in the README.

## 5 Movement and collision

**File:** `src/physics.js`.

- `Collider` is a tree (three-mesh-bvh) over all solid triangles of the map, with the material of each. `ray()` is the only way to ask what is where, `los()` whether two points see each other through walls, `depth()` how deep a place is under water. The bars of a skylight or a window are a second shape that stops only bodies: light, shots and grenades go through.
- `Mover` is a capsule. The local player and the bots use the same one, so bots cannot do anything a player cannot.
- It works in fixed steps of `STEP`, whatever the frame rate is, and the picture shows the place between two steps. Otherwise jumps would be higher on a fast monitor.
- All speeds are in `MOVE`, what the feet do in `FEET` (starting, stopping, turning), `SLIDE`, `WADE`, `EDGE` (a jump that just misses a ledge is pulled up) and `KERB` (small steps are climbed without jumping). `eyeHeight()` is the height of the eyes for a crouch from 0 to 1, for everybody.
- Events of the body (landing, sliding, second jump) are collected in `mv.ev` and turned into sound and camera by whoever owns the body.
- Weapons and roles change speed by a factor, never the constants.

## 6 The player at this machine

**Files:** `src/local.js` (frame of the player, camera), `src/local/gunplay.js` (shooting, reloading, slots), `src/local/aim.js` (looking, sights, recoil), `src/local/streaks.js` (calling a streak), `src/input.js`, `src/keys.js`.

Order in `Local.update()`: pain → a replay or the podium may take the camera → look → walk → throws and streaks → change of weapon → reload → sights → shooting → recoil → camera → scope → `vm.update()` → state for the network. Order matters: what is busy (`tied`, `vm.busy`) locks what comes after it.

- **Input** folds keyboard, mouse and controller into one object per frame. `…Edge` is true only in the frame of the press. `input.idle()` is a player who presses nothing, used in the countdown and while kneeling at the bomb.
- **Modes of fire:** `auto`, `semi`, `burst`, `charge` (Fusion Rifle), `beam`, `launch`, `blade`. They are one field in the data of the weapon.
- **After a sprint** the weapon has to come up before it fires (`readyIn()` in `src/weapons/data.js`, a share of `ads`). What one sees is the clock: `vm.sprint` goes evenly to 0, and at 0 the shot goes out. A tap on the trigger waits for it. The sight may start before that, so the two times overlap instead of adding up.
- **A reload is over when its clip is over**, and the magazine is in at the event `ammo` inside the clip. Breaking off after that keeps the ammunition. So there is no separate reload time anywhere.
- **Hits:** `Combat.scan()` follows the ray, `Combat.shoot()` spreads it, bends it a little towards a target close to the line (`magnet`) and lets it go through bodies up to `THROUGH`. From the hip `hipSpread()` opens with movement and jumping.
- **Recoil** rises fast and comes back by itself; its pattern is the same every time so that it can be learned.
- **Feel of a kill:** `killFeel()`. A kill by a hit in the head makes the next reloads faster for a few seconds (`QUICK`).
- **Calling a streak:** `CAST` for those that act on the own body, `PLACE` for those that need a spot, `NOWHERE` for what the player reads when there is none, `OUT` for what happens at the moment it goes out. The Airstrike has two steps: first the laser pointer comes out, then the trigger picks the spot: the dot stays on it, the ground lights up once, and the call goes out. A streak is only spent when it goes out, so a call can be broken off; the two in `CAST` go out at once.
- **Plates:** `plating()` in `src/local/perks.js` starts the clip `plate`, and `plate2` for every further one without lifting the weapon in between. Both are one function in `src/weapons/clips.js`: all keys are shares of `PLATES.time`, and the way of the plate is counted in metres it still has to go into the vest (`over()`). The host hears of each and allows one per `plateTime()`.
- **After a death:** killcam, then a request `go`; in modes with rounds one watches the own side.

## 7 Weapons as data

**File:** `src/weapons/data.js`. Only Simon changes balance.

| Table                               | Content                                                                                                                     |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `WEAPONS`                           | one line per weapon: slot (primary, special, heavy, knife), damage, rate, falloff, spread, sight, zoom, speed, mode of fire |
| `THROWS`                            | what a hand throws, with key slot, speed, time until the next one                                                           |
| `BLAST`                             | how something goes off: radius, damage, fuse, bouncing, sticking, what it leaves behind                                     |
| `AREAS`                             | what stays on the ground: radius, duration, damage, thickness                                                               |
| `PLATES`, `REGEN`                   | health and plates                                                                                                           |
| `TRAITS`, `PERKS`, `BONUS`, `WILDS` | what perks, three of a colour and wildcards change, see chapter 3                                                           |
| `STREAKS`                           | the nine streaks by tier; `GADGETS` the numbers of sentry and drone                                                         |
| `CAUSE`                             | every cause of death that is no weapon, with its name; keys are the ids of icons                                            |

- Damage is meant against 200, health and plates together. `test/arsenal.mjs` prints seconds and shots to a kill for every weapon.
- `ads` is also the measure for how long a weapon takes after a sprint (`readyIn()`), so a light one is quick at both and there is no second number per weapon.
- Reload times are not in the table; they are the length of the clips. Whoever makes a reload longer changes the balance.
- The figures on the loadout page are read from these tables (`src/game/figures.js`), nothing is typed twice.
- `DEFAULT_LOADOUT`, `src/game/loadout.js`: `PARTS` are the slots of a loadout; menu, storage, network and bots go through that list. A loadout from the network or from an old save goes through `cleanLoadout()`, one slot is changed with `withPart()`, which lets two slots change places instead of holding the same thing twice.
- How a weapon **feels** is a table of its own, `FEEL` in `src/weapons/feel.js`: push, flip, camera, flash, smoke, case, tail. Nothing in there changes a rule, so it may be tuned freely. The same file has `FALLS` (how a soldier falls apart), `BURSTS` (what flies out of him: dust, splinters, chips of armour, hot gas; never in the colour of the player, Simon found that too much), `CAUSES` (both for what is no weapon), `BOOMS` (look and sound of blasts) and `IMPACTS` (what a bullet does to each ground).

## 8 Models

**Files:** `src/weapons/builder.js` (`Build`), `materials.js` (`MAT`), `models.js` (weapons), one file each for newer weapons, `throwables.js`, `devices.js`, `gadgets.js`, `streaks.js`, `objects.js`, `projectiles.js`, and `props.js`, which knows all that are no weapons. The style rules are in CLAUDE.md under "Models".

- **`Build`** adds shapes with bevels to a model: `box`, `prof` (outline with thickness), `cyl`, `tube`, `tor`, `rail`, `trigger`, `label`, `slab` (bent around a body, like plate and vest) … Every vertex knows how close it is to an edge, and the material shows bare metal there. So wear follows the shape and is never painted by hand.
- **Space of a weapon:** the top of the grip is the origin, the barrel points to -z, and `f` in the arguments counts metres forward. Sizes are real.
- **Parts that move** (magazine, bolt, pump, drum, hammer) are groups with names. Clips move them by name relative to `userData.rest`.
- **A weapon also brings its data for the hands:** `muzzle`, `sight`, `eject`, `hip`, `ads` and anchors: `R` the trigger hand, `L` the front hand, `Lm` at the magazine, `Lb` and `Rb` at the bolt.
- `weaponModel(id)` and `prop(name)` build a model once and give out copies that share geometry and material. `bare()` hides labels and loose parts, for a weapon that nobody holds. Never build a second version of something for the menu or the ground.
- Materials are `MeshStandardMaterial` with procedural grain. `MAT` is the whole list. `glowMat` is for lamps.
- **Shapes from above:** `plan` draws an outline seen from above upwards, `prof` one from the side, `frame` one from the front.
- **Shared parts** are in `src/weapons/fittings.js`: `corners`, `latch`, `hole`, `can` (ammo box), `warhead` (PG-7), `screws`, sights. Look there before building one more.
- **Even effort:** a thing for the hand has 2000 to 8000 triangles, one that stands in the world up to 16000, like the M4A1. Hold a new model next to the others before it goes in.
- **Hollow things** need something inside where a finger presses: `grips.mjs` measures the distance to the nearest surface and puts the thumb into an empty housing.
- **Corners are shared at the end.** `weld()` (`src/weld.js`) makes one of all corners that agree to the last bit, for weapons, things and soldiers. The picture stays the same, and a soldier costs the graphics card about a quarter of the corners. Until then the pieces have no index, so this is always the last step.
- **Only the front of a face is drawn.** `Build` closes what it makes: lids on `tube` and on a `tor` with `arc`, walls in holes whichever way round they are written down. A bevel wider than the corners of an outline have room for turns faces inside out; give it less or round the corner.
- Checks: `test/geometry.mjs` (broken normals), `test/solid.mjs` (backs one can see), `test/floating.mjs` (loose pieces; both also check everything in `PROPS`), `test/zfight.mjs`, and pictures by `test/guns.mjs`.

## 9 Animation

**Files:** `src/weapons/clips.js`, `moves.js` (clips), `viewmodel.js` (first person), `src/motion.js` (weight and transitions), `hands.js`, `handshape.js`, `grips.js`, `carry.js` (hands), `src/rig.js` (arms), `src/avatar.js`, `src/avatar/` (soldier).

What makes a movement look good, the rules for clips and their usual lengths: [animation.md](animation.md).

### Clips

A clip is plain data: how long it takes (`dur`) and for each thing that moves a list of keys `[time 0..1, values…, ease]`.

| Track          | Moves                                                                                    |
| -------------- | ---------------------------------------------------------------------------------------- |
| `gun`          | the weapon as a whole: offset and turn                                                   |
| `parts`        | a named part of the model, `vis` whether it is there                                     |
| `lh`, `rh`     | which anchor or part a hand holds from when on                                           |
| `cam`          | what the free hand brings before the eyes: it moves the object, the hand follows         |
| `vest`         | the edge of the own vest, which only comes into view while a plate goes in (`dress()`)   |
| `view`         | the roll of the picture                                                                  |
| `tap`, `press` | a thumb on buttons, `screen` and `on` what the display shows                             |
| `ev`           | things that happen: a sound, `ammo` (the magazine is in), `release` (it leaves the hand) |

- Eases: `s` smooth at both ends, `i` and `i3` speeding up, `o` slowing down, `l` steady, `b` overshoots and settles. **A key without an ease is passed through smoothly**, which is what makes a movement of several keys one movement instead of stops and starts.
- Every weapon has `reload` and `reloadE` (empty) or the shell-by-shell set `rin`, `rshell`, `rout`, `routp`, and `inspect`, `fire`, `draw`. `COMMON` has what every hand can do: throwing, plates, and one clip per streak. `magReload()` in `moves.js` writes the reload of a weapon with a magazine from a few numbers.
- **Clips are the clock of the game.** `reloadTime()`, `callTime()`, `THROW` and `clipTime()` are read by gunplay, bots, host and tests. There is no second number anywhere.
- An event belongs to the moment one sees it. For a sound that is the moment of contact, not the start of the recording: `cues()` in `src/weapons/cues.js` starts it as much earlier as its loudest point lies inside. For magazines, bolts, pumps, lids and thumbs it finds the exact moment itself, at the key where the part arrives, if the written time is within 5 % of the clip. So change `dur` or move keys freely and never shift a sound by hand; `node test/timing.mjs` says what has lost its movement. A new kind of movement is a line in `MOMENT`.

### First person

`ViewModel` puts four layers on top of each other: the pose (hip, sights, sprint), the clip with its weight (`weigh()`), springs (`src/weapons/feel.js` pushes them, walking and turning swing them), and then the hands, which are solved last. So a hand stays on the weapon whatever the layers above do.

Whenever a hand goes by something else (another clip, the weapon again, the next weapon), `cut()` is called and a `Blend` carries it over with the speed it had. What the free hand holds is fetched from below the picture (`reached()`), and `putBy()` puts it away when something breaks in. `apart` says how far the free hand has left the weapon, for elbow and fingers. Up to the eye the weapon goes in three parts that overlap (`rise` in `placeGun()`): where it is, how it is turned, how near. The sight runs on a few millimetres and settles just after `ads` is 1. The weapon is drawn by a camera of its own with a smaller field of view, in a second pass over the finished scene; `muzzleWorld()` and `thingWorld()` translate a place from there into the world. Never use a position of the view model in the world directly.

### Hands and arms

- A grip has two halves. **Where:** an anchor of the weapon, or for a thing in the free hand a line in `CARRY`. **How the fingers close:** 24 numbers in `src/weapons/grips.js`, worked out by `node grips.mjs`, which closes each finger until it touches the model.
- `src/rig.js` knows how far wrist, forearm, elbow and shoulder go (`JOINTS`), and looks for the elbow with the least strain. It is the same for the first person and for soldiers. Limits alone are not enough: an arm can keep to all of them and still look twisted, so an elbow that leaves its own side of the body costs more long before the limit (`across`), and the test has tighter limits for poses that are held (`EASY` in `test/_avatar-page.js`). If something looks broken, the test names the joint; do not bend the joints to fit a clip, change the clip or the grip.
- **A grip lies the way the forearm comes.** A wrist only looks right when it is nearly straight, so the handle of the knife lies aslant across the palm (`SLANT` in `src/weapons/knife.js`) and the forward grip of the RPG leans like the forearm behind it. For a new grip turn the anchor until the wrists in `node test/hands.mjs` and `node test/avatar.mjs` are at ease, then run `grips.mjs`. `node test/hands.mjs out.jpg round-hr knife` shows the right hand from six sides (`round-hl` the left), because from one's own eyes a bent wrist is easy to miss.
- **The knife follows the hand** (`follow()` in `viewmodel.js`): nothing else holds it, so the clip says where it should be, the right arm is solved like a free one (`freeArm()`), and the knife goes where that hand can go.
- **A supporting hand is not always turned the same.** Behind the sight the palm looks up under the barrel. With a weapon that hangs or points down the arm would have to twist for that, so the hand moves around the barrel: `lay` (standing around) and `steep` (looking down) in `HOLDS`. A hand around a post has both at 0 (`POST`).
- **The thumb on a device:** `press` in `CARRY` says where the buttons are, `grips.mjs` finds the angles, all with the same turn of the thumb around itself, because a thumb cannot do that. `taps()` in `moves.js` writes the track of a clip, `tapping()` in `carry.js` moves all five fingers: the thumb goes from button to button in a bow, its tip after its root, and the others press against it.

### The soldier

`Avatar` has a skeleton with one skinned body. Each frame: legs (`poseLegs`, from speed and direction), trunk and head (from the aim), weapon (`HOLDS`: where it sits at the shoulder), then the arms by the same solver as above. **Taking aim** is a movement of the whole body (`AIM`, `takeAim()`): knees and weight first, then the stock into the shoulder, the muzzle, and last the head; back it goes the other way round. It takes as long as the weapon is slow to aim with (`ads` in `src/weapons/data.js`), and its weight comes from `FEEL`. Never let such a value simply run after its target (`ease()`): that starts at full speed, stops dead and looks stiff. Behind the sight the head only leans over a little and the weapon comes up to the eye, at most by `meet` of its hold (`poseHead()`): the neck is 85 mm long, and bent down to the sight it looks broken. So a hold is placed where the eye is anyway (`x`, `EYE`), and `NECK` in `test/_avatar-page.js` limits the bend. Where the wrist at the grip cannot go, the weapon gives way (`yieldTo()`). `src/avatar/action.js` plays the clip of the first person on the soldier; `ARM` is only for what moves the whole body, like a throw. Weight and transitions are the same as in the first person: `Follow` for weapon, arm and trunk, `Blend` for the free hand; `tip` lets the trunk swing when the feet start or stop, `lag` lets the weapon come later. A kill either shatters or tumbles the soldier (`FALLS`, `CAUSES`).

Never write fields of your own onto an `Avatar` from outside: names like `next` (the weapon that comes up next) are taken, and one written over leaves the soldier in a weapon change that never ends. Keep them beside it, as `src/ui/stage.js` does. `test/menu.mjs` checks both hands of the soldier in the menu with every weapon.

**The soldier's files** (`src/avatar/`): `skeleton.js` bones and fitting pose, `shape.js` sleeves and plates, `body.js` everything fitted onto the bones, `occlude.js` soft shadows where pieces touch, `holds.js` how each weapon is carried, `action.js` the clips seen from outside.

**Outside a match** (menu, lobby, podium) nobody walks into place: `settle()` lets a new soldier stand there as if they always had, `plant()` puts one down somewhere else, feet and all, for example when teams change. Without it the feet stay where they were and take a step after the body. `test/lobby.mjs` watches the feet.

**Changing weapons:** `change()` lowers the old weapon first (`stow`), swaps the model down at the hip and lets the next one come up from there, while the free hand lets go and waits in front of the belly (`LOOSE`). `setGun()` swaps at once and is only for a new life or when something must not wait, like a shot.

Tests: `test/live.mjs` (running matches, where walking, hits, clips and weapon changes come together), `test/motion.mjs` (nothing jumps, freezes or pops up, also when clips are broken off), `test/hands.mjs` (every clip, no impossible joint), `test/carry.mjs` (things in the free hand), `test/avatar.mjs` (soldiers), `test/reload.mjs` (clip and gun agree), `test/pose.mjs` and `test/guns.mjs` for pictures.

## 10 Bots

**Files:** `src/bots.js` (thinking, moving, shooting), `src/botarm.js` (the free hand), `src/nav.js` (the walkable grid). Bots only exist on the host; everybody else sees them as players.

- **A bot plays through the same controls:** it makes an `inp` for its `Mover`, fires by `Combat`, reloads for as long as the clip takes. It has no rule of its own, so every new weapon works for it by its numbers.
- **Thinking is rare, moving is not:** six to eight times a second it looks around (`perceive`), considers cover, its free hand and its weapon. In every frame it follows its path, aims and shoots.
- **It only knows what a player would:** `inSight()`, the direction it looks in, shots that show somebody on the radar, and pings. What it does not see it remembers as a place with an error (`VAGUE`).
- **Sprint and sights cost a bot what they cost a player:** the weapon comes up only once the bot wants to fire (`low`, from `readyIn()`), and a sight that takes longer than `SIGHT.usual` makes it shoot later, a quicker one sooner.
- **Skill** is one line of `SK` per level: time to react, speed of turning, error, how quickly it settles, how often it aims at the head. The error of the aim shrinks while it keeps looking at the same enemy.
- **Busy hands:** whatever takes the hands of a player takes those of a bot for as long (`tie()` in `src/botarm.js`): grenades and every streak. Meanwhile it does not shoot, reload or change weapons. When it is done the act in its state is cleared, because killcams and soldiers play what stands there.
- **Plates and perks:** a bot thinks of its plates a moment after nobody is in view any more (`PLATING`), walks on meanwhile and breaks off when somebody comes; without a plate it looks for cover earlier (`COVER`). What a perk tells a player it knows too: somebody it has hit, or that it is aimed at.
- **Grenades and launchers:** `KEEN` says how often a bot thinks of anything that flies at all, `MISS` how far off it is. Without that limit bots were nothing but explosions.
- **`Nav`** samples the map in a grid of one metre: walkable cells, links to neighbours, drops, jumps and launch pads (link kinds 0 to 3), and keeps only the largest connected part. `good` are the places away from edges. It also gives the floors of the minimap, the map on the phone of the UAV, random places and the place for the podium. A map with a pit needs `low`.
- Modes tell a bot where to go with the hook `aim(p, brain)`.

Tests: `test/botaim.mjs`, `test/bots.mjs` (minutes of a match without a picture), `test/nav.mjs`, `test/still.mjs`.

## 11 Maps

**Files:** `src/maps/<id>.js` (one map), `src/maps/index.js` (the list, smallest first), `src/maps/parts.js` (building blocks), `src/mapkit.js` (`makeKit`), `src/theme.js` (materials and light), `bake.mjs` → `src/maps/<id>.bake.js`. How a map gets its look step by step: [map-overhaul.md](map-overhaul.md).

A map is an object: `id`, `name`, `desc`, `players: [from, to]`, `view` (camera of its picture), `theme`, and `build(kit)`, which places pieces and returns spawns, zones, `ammo`, `heavy`, `pads`, `bounds`, `killY`, `center`.

- **Everything is built twice:** each piece is repeated turned by 180 degrees, so both sides are fair by construction. `sym: false` for the middle, `only` for one half, `twin` for other colours there.
- **Drawn and solid are different things.** `solid: false` for trim, lamps and decoration; stairs are drawn as steps but walked on as a slope, open underneath. `box` has bevels, its collision has not.
- `makeKit` only notes what is asked for and shapes it later piece by piece in `assemble()`, so that no menu stands still.
- **Slots, not materials:** geometry names a slot (`stone`, `copper`, `paint` …), the `theme` of the map says which colours (`pal`), texture (`tex`, a name of `MATERIALS`) and metalness it has. The names of the slots are historic: `copper` is whatever metal the map wants.
- `MATERIALS` decides everything that follows from a texture: look, sound of steps and hits, whether grass grows on it, whether one sees through it. Every entry has a `sound`, so a map only chooses the material that fits the thing, never a sound. What looks alike and sounds different has several entries with one `kind`: `enamel`, `fabric`, `render`, `lacquer` and `pane` are smooth, `gypsum`, `board`, `sheet` and `felt` dull. `soundOf()` is the only place that answers what something sounds like.
- **What one sees is what one hears.** A path or a carpet is only drawn and lies on solid ground of another material. `Collider.dress()` therefore keeps the upper sides of everything drawn (`skin`), and `mat` of a hit on the ground is looked up there, for feet, bullets, blasts and rubble alike. The same `skin` tells `src/flora.js` where no grass grows.
- **Water:** `water()` makes a sheet people wade through, `fall()` one that is only looked at. The slot throws an error anywhere else.
- **Light is baked per vertex:** `bake.mjs` sends rays from every vertex to the sky, the sun and the lamps (`glow`, `lamp`). The rays themselves are `daylight()` in `src/daylight.js`, which the game also uses for the podium. The light is stored in the order of `MATS` and then of the vertices. After any change of the geometry the number of vertices is wrong, the console says so and the map is lit flat until it is baked again. `albedo` above 1 is on purpose: it lifts dark rooms so that nobody can hide in black corners. The grid of vertices (`seg`, `detail`) is the resolution of the light.
- **Backs are not drawn.** Open shapes (lathes, parts of balls, cloth) go through `shell(g, t, back)` from `parts.js`: a second side, and with `t` a thickness and a rim. A `wedge` or `ramp` that is seen from below takes `under`.
- **Textures lie on by the side a surface faces** (`boxUv` in `src/world.js`), one side for each triangle. Corners between two sides are doubled there, after the light has been handed out, so the bake does not know about them.
- **Crates and vehicles come from `parts.js`:** `crate`, `car`, `container`, and `hull` and `wheel` for buses and vans. What is solid is one plain box (`show: false`), all the rest is only drawn, so the look can change without touching the cover. A drawn face may lie up to 8 cm inside the solid box, `bake.mjs` looks for the way out that far; deeper ones take the light of their neighbours.
- **Nothing stands at random.** Rooms and squares follow the rules under [Furnishing](#furnishing).
- **What happens on loading** (`World.parts()`): geometry → tree for collisions → `Space` (distance to the next wall and height of the roofs) → meshes → grass and leaves → textures. `enter()` swaps it all in at once.

Tests after changing a map: `test/solid.mjs`, `test/nav.mjs`, `test/spawns.mjs`, `test/climb.mjs`, `test/fit.mjs`, `test/hanging.mjs`, `test/overlap.mjs`, `test/flights.mjs`, `test/zfight.mjs`, `test/spot.mjs`, each with the id of the map where it takes one, then pictures with `test/world.mjs`.

## 12 Drawing

**Files:** `src/render.js`, `src/world.js`, `src/surfaces.js`, `src/space.js`, `src/shade.js`, `src/backdrop.js`, `src/flora.js`, `src/drift.js`.

Passes of `Renderer`: the scene and over it the hands with a cleared depth (`ScenePass`) → bloom, not on low → `FinalPass`: tone mapping, colours of the map (`grade`), being hurt, flash, scope, grey for a replay → smoothing of edges and grain. The whole chain works in linear light and half floats.

What one pixel of a wall is made of (`Surfaces.material()`, a patched `MeshStandardMaterial`):

1. Texture of the slot: height, tone, roughness and second colour, drawn once per map by `TEXFRAG` into 1024 px; every texture repeats after 4 m. Noise that does not repeat as often draws a line through every map there: `fbm2` and `vn2` take a number of cells for each direction, `test/materials.mjs` finds the seam.
2. A slow noise over the whole map (`macro`), so that the repetition is not seen, and dirt where little light arrives.
3. Baked light `gi` (stored as its root, hence `gi*gi`), times `FILL`. This is less than nature gives, so that sun and shade stay apart.
4. Shade in corners and under feet: `shut()` from the volume of distances in `Space`. There is no screen-space ambient occlusion.
5. The sun with a shadow map, haze and shafts of light (`AIR`).

Rules that keep it fast, each found by measuring:

- **The shadow of the map is drawn once** and kept (`Shade`); each frame only repairs the places where something moves. Whatever stands still goes into `World.group`, whatever moves into the scene.
- **Whoever is out of view together with their whole shadow is left out of the shadows** (`Shade.seen()`), which on most maps is more than half of all soldiers. The length of a shadow ends at the lowest ground of the map (`low`). `test/shade.mjs` compares the picture with one where nothing is left out. A second camera in the same picture switches it off (`shade.all`).
- **What is hidden is not worked out:** `Renderer.render()` places everything itself (`place()`) and passes over hidden parts, because every weapon somebody has held stays with them. So whoever needs `matrixWorld` outside of drawing calls `updateWorldMatrix(true, false)` first, as `muzzle()` does.
- **One material, one kind of use:** three.js sets a material up anew whenever it changes between things with and without bones, or between the world and the hands. So the hands wear copies (`forHands()` in `src/weapons/materials.js`), and soldiers have a depth material of their own for the shadows.
- **No rubbish in what runs often:** `elbowOf()` and `clear()` count in plain numbers instead of vectors. The browser clears rubbish away in the middle of a match, and that is a hitch.
- **The world is drawn first in depth only** (`outline()`), so each pixel is shaded once.
- One mesh per slot, one draw call for all particles, for all flames, for all clouds, for all blades of a kind. Do not add a mesh per thing where there can be many.
- Point lights are few and always there, dark when nobody needs them; another number of lights would compile every shader again.
- Everything ends in `opaque_fragment`, patched to stop broken or huge pixels: the bloom would smear one of them into a large block.
- Materials and shaders have `customProgramCacheKey`. If you change what `onBeforeCompile` does by a condition, the condition belongs in the key.
- **Plants never pop:** `SHOWN` in `src/flora.js` says per quality from where grass and leaves get fewer with the distance. `show()` leaves out plants of a square on the processor, the shader in `src/surfaces.js` has shrunk exactly those to nothing before, by the same numbers (`sown`, `BAND`). Change both or neither; `test/plants.mjs` compares the picture with one where nothing is left out.
- Quality levels differ in resolution, smoothing, bloom and the number of plants and drifting particles. Smoke, fire, light and shadows are the same on all of them, so nobody sees more of an enemy with a lower one.

Before and after any effect look at the frame rate: `node test/perf.mjs` says what a picture costs the processor and what the graphics card gets to do, and compares it with `USUAL`. Whoever makes it cheaper or dearer on purpose changes the numbers there. The software renderer says nothing about the speed of a real graphics card, so say so and ask Simon to look.

## 13 Effects

**Files:** `src/fx.js` (particles, tracers, lights, everything that is called by name), `src/decals.js`, `src/litter.js`, `src/blaze.js`, `src/haze.js`.

- `FX.spawn()` writes into a ring of `MAX` particles, the oldest one goes. `k` picks the look: dot, streak, smoke, ring, own muzzle smoke, fire. All further functions (`sparks`, `gunsmoke`, `impact`, `splash`, `blood`, `explosion`, `death` …) are built from it.
- **What something looks like is asked from the ground:** `impact()` and blasts take `surfaceOf()` and look into `IMPACTS` and `RUBBLE`.
- `near()` shrinks effects right in front of the eye, measured through the zoom. Otherwise a hit on the own cover fills the scope.
- `mute` stops effects and sounds of the live match while a replay runs in the same world.
- `Decals`: holes are small squares, burn marks patches that follow the ground. `Litter`: cases and rubble that bounce and ring, one sound at a time.
- `Blaze` draws all fire: burning ground, burning soldiers, small flames in a hand (`flameMesh`). `Haze` draws smoke; whoever stands in it gets the fog of the map closed in, which costs nothing and hides walls and soldiers alike.
- There is no blood: a hit throws off cloth and dust, plates splinter in blue (`plateBreak()`), the last one the most.

## 14 Sound

**Files:** `src/audio.js` (`Sound`), `src/audio/*.js` (what there is), `src/steps.js` (footsteps), `recordings.mjs`. Rules for choosing a sound are in CLAUDE.md under "Sounds".

| File                       | Content                                                               | Kind                        |
| -------------------------- | --------------------------------------------------------------------- | --------------------------- |
| `guns.js`                  | several takes of the shot of every weapon, echoes, the bolt           | recordings, two synthesised |
| `handling.js`              | every movement of a weapon: `m4.magin`, or `all.magin` if it has none | recordings, cut             |
| `movement.js`              | steps and hits by ground                                              | recordings                  |
| `designed.js`              | blasts, streaks, knife, body, menu                                    | made with ChatGPT           |
| `found.js`                 | everything else that is free                                          | free recordings             |
| `effects.js`, `synth.js`   | hit signals, chords, wind                                             | synthesised at start-up     |
| `tracks.js`, `sound/*.mp3` | background of each map (recordings) and music (ChatGPT)               | loaded from the website     |

- All tables are merged into `BANK` and one name exists once. **A later table wins**, that is how a recording replaces a synthesised sound.
- `play(name, {pos, vol, rate, delay, wet, front})`: with `pos` it is in the world (HRTF, quieter and duller with distance, `dull` through walls), without it belongs to the own head. `handle(weapon, name)` takes the own sound of a weapon or the common one, `step(ground)` the ground, `hold(who, name)` one that goes on as long as it is asked for again and again (beam, drone, fire).
- **Shots** are put together while they are fired (`layers()` in `src/audio.js`), because one recording again and again is what tires. Every weapon has a line in `SHOTS` (takes) and one in `LAYERS` (what comes with it):
  - the shot itself: one of 4 to 7 takes by chance, never one of the last few (`pick()`), each time with a slightly different level, pitch and treble;
  - the echo: a real one out of the pool of its class (`echo.small`, `echo.rifle`, `echo.heavy`), another one in each ear for one's own shots. It answers sooner and softer between walls (`stand()`, told by `src/local.js`: roof and mean distance of the walls), gives way to the reverb under a roof (`ringing()`), and makes up more of the sound from afar. The next shot of the same shooter (`who`) pushes it down, so that only the last one of a burst rings out;
  - the bolt, only in the hands that fire.
  - In a long burst the shots get a little softer and lose treble, and recover within half a second. The first shot is always the strongest.
- **When:** a sound of a movement is an event `ev` in the clip, never a timer (see 9). Code that starts a clip does not play a sound of its own for it, or it is heard twice. The same events are heard from other soldiers within `HANDS` metres (`listenTo()` in `src/game.js`), live and in replays, so a new clip is heard by everybody without a line of its own. `TOLD` names what has its own event or is too soft. A sound of the world is played in the handler of the event, so that everybody hears it.
- **Footsteps** follow one rule for everybody, bots too (`src/steps.js`): `loudness()` from speed, crouching and ground, `reach()` turns it into metres. A sprint is heard about four times as far as sneaking. Behind walls it gets dull, from above heavy, from below thin with an echo, and the own team is quieter.
- Chain: voices → `dry` (goes down for a moment under `duck()`) → `muffle` (low health) → compressor. `front` goes past both: hit marks and the interface are always heard. More than 54 voices at once are not started.
- **Interface:** only `ui('move' | 'press' | 'equip' | 'page')`, table `UI` in `src/audio.js`. All of them are about equally loud and one click makes one sound: what it did, or else the plain click. `move` is for a step from one choice to the next: a row of the front page that opens, Q and E, a slider that is let go. Passing over a button or a card with the mouse makes no sound, or it rattles.
- Footsteps: `loudness()` from speed, crouching and ground, `otherStep()` for others with walls and floors in between, `ownStep()` quieter than those of others, because hearing somebody else is the information.
- **Licences:** CC0 wherever possible. A recording under CC BY is named in README.md under Credits and at the top of `src/index.html`, which also stands in the single file.
- Each value in the tables is seconds and peak: levels are set when packing, not at the place that plays it. `test/sounds.mjs` finds dull, clipped and clicking ones.
- **Backgrounds:** 30 s loops from real recordings, mixed by `/mnt/project-files/sounds/backgrounds/mix.py` (table `MAPS`; sources in the README beside it), then `recordings.mjs`. They stay calm: no single event in them, or it is taken for a step. Too much hiss gets a soft fixed high cut and never a noise reduction, because that leaves holes and warbling that are heard as soon as it is quiet.
- **Music at the end:** `setEnding()` brings the music of the menu back with the Play of the Game, softer during the film (`BACKING` in `src/replay.js`), and lets it run without a gap to the next match. It plays alone: `hush()` takes the background and the wind away under it.
- **Medals make no sound.** The hit and the kill have theirs, and Simon wants those to stay alone.
- The MP3 files are missing in the single HTML file without a connection; then there is wind and a few chords.

## 15 Replays and the end of a match

**Files:** `src/replay.js`, `src/flightcam.js`, `src/podium.js`, `src/plinths.js`, `src/spot.js`, `src/ui/finish.js`, `src/ui/frame.js`.

- Every machine films what it sees itself: positions 40 times a second into a ring, and events (`FILMED` in `src/game.js`). Nothing extra goes over the wire, therefore two people may see slightly different films.
- **Three films from one mechanism:** the killcam after a death, the Final Kill if a kill ended the match, and the Play of the Game (`rate()` scores kills in quick succession with their medals).
- The camera sits in the eyes of the killer with the real `ViewModel` in front, plays the same clips (`hand()`), slows down towards the last shot (`SLOW`) and corrects the aim a little towards the hit (`drawn()`), because shots bend towards their target. For something that flies, `FlightCam` leaves the head and follows it.
- **Play of the Game** begins with the player from outside (`HERO`, `perform()`): turns to the camera and raises the weapon to the eye in one go (`aim` begins before `up` has ended), then time almost stands still while the camera drifts on. A kill that is both the last and the best is shown once, as the Play of the Game, and begins as early as a Final Kill would (`FINAL`). Under the last shot of a match a bass sinks as fast as the time does and is gone when the shot falls (`SINK`).
- **Podium:** the best three, in team modes of the winning side, each with the weapon they killed most with. After a moment the awards stand on the left and the next match with the vote on the right; the scoreboard is on Tab.
- **What they stand on belongs to the map** (`plinths()` in `src/plinths.js`): one shape everywhere, built with `makeKit` from two slots of the map (`steps: { body, top }`), so it wears the same materials as the walls around it. The colour of the player is only a painted line (`Surfaces.paint()`). Never give it a material of its own: without the light of the map and the shade in the corners it looks pasted in.
  - Its light comes from `daylight()`, as in the bake, and is worked out with the map (`spot.stand`), because the rays take too long for the moment it appears.
  - `World.stand()` tells the map that something stands there: `Space.put()` writes it into the volume of distances, so the ground around it gets its contact shadow, and `Flora.part()` moves the grass under it to its edge. `stand(null)` puts both back.
  - Loose ground (`heaps` in `MATERIALS`) piles up against it, and where leaves or petals drift through the air some lie around it.
  - The lamps of the podium (`fx.lamp`) stay weak, or they drown the light of the map.
- A new event that changes what a hand does or what is seen in the world has to be handled in `happen()` or `hand()` too, else the film lacks it. Look at a killcam once after such a change: `test/botcam.mjs` compares films with what happened.
- While a film runs the live match goes on, silent and without effects (`mute`).
- `findSpot()` looks for level ground with a free view for the soldiers in the menu and on the podium, there with `room` for the whole step under each of them; `podium` in a map fixes it by hand.
- The black bars at the top and bottom (`Frame`) fall shut for every cut between match, film and next life. The view never jumps.

## 16 Interface

**Files:** `src/ui/*.js`, `src/style.css`, `src/index.html`, `src/keys.js`, `src/settings.js`.

- **Look:** black, white and grey, slanted cuts, the font Anybody whose width moves. Colour belongs to maps and players; red is for danger and the other side. Values are at the top of `src/style.css`, the same ones for the canvas in `src/ui/dom.js`.
- **Two layers of the HUD:** text and numbers are HTML (`src/ui/hud.js`, `index.html`), what moves every frame is one canvas (`src/ui/overlay.js` with `reticle.js`, `vitals.js`, `medals.js`, `objective.js`, `radar.js`). `Hud.txt()`, `sty()` and `cls()` write to the page only when a value has changed: use them, a write in every frame costs layout.
- **Size:** `--u` is the unit of the HUD, `--m` the pixel of the menus: `calc(14 * var(--m))`, never `14px`. It is one pixel up to a window of 1600 x 900 and grows from there like `--u`, so the pages keep their proportions on a large monitor. `--t` is the text size of the rows on the front page. Bare pixels are only for lines of up to three. `test/layout.mjs` looks at every page in nine sizes.
- **Edges:** what stands at the left or right edge of a menu page keeps `--edge`, buttons and panels at the bottom keep `--foot`. In the HUD everything on the right ends at 44 units, everything on the left begins at 40. Panels (name, figures, scoreboard) have their top left corner cut off.
- **Text in the middle:** the font puts its letters too high in a line; `ascent-override` and `descent-override` in `build.mjs` correct that. So the space above and below a text is the same (`padding: 11.5 26`), never one more on one side to make up for it. `test/layout.mjs` measures it.
- **Pages:** `Menu.show(name)` switches between the sections in `index.html`; `from` remembers where a page was opened, `null` is the running match. A page has a class of its own (`Loadout`, `Lobby`, `Maps`, `Settings`). What several pages show stands beside the sections and `show()` decides where: `#invite` (code and link, in the lobby and the pause menu) and `#ver` (version and the small bug that reports one).
- **Front page:** a row that opens shows what is set at the moment beside its button (`Menu.refresh()`): what a room begins with, a few maps with the chosen one first, four settings (`settingOf()` in `src/ui/options.js`), the loadout. No row is an empty field.
- **Tabs:** a page with several pages in it has a `.tabs` row with a line under the open one, and Q and E go through them: the slots of the loadout, the groups of the settings. A key has a strip like a setting, only lower. `Settings` (`src/ui/options.js`) makes a tab of each entry in `GROUPS` and puts the keys (`Controls` in `src/ui/controls.js`) between them. The buttons below keep their place on every tab.
- **Loadout page** (`src/ui/loadout.js`): the overview shows everything of one loadout on a screen, with the first weapon as a turning model (`Stage.inFrame()`, with a light on the wall behind it, or dark metal is lost on the dark card), and each slot leads to its page with cards. There a click on a card equips it, one more on the same card leads back, its button Inspect shows it up close. `up()` is the way out, one step at a time. What has no model (perks, wildcards) says its sentence on the card instead. The page of a perk is wide (`rows`): beside each colour stands its bonus, grey until all three perks are in. A card worn in another slot (`too`) is brighter than the rest, the one of this slot (`on`) the brightest. `#shade` darkens the map behind these pages, but never the overview: its model is on the canvas below it. In `EXTRAS` nothing can be chosen, there the whole card leads up close.
- **Health** (`src/ui/vitals.js`): one long bar, above it a stroke for each plate. The bars over other players are the same thing small (`plates()` in `src/ui/overlay.js`).
- **One look:** whatever offers a choice is `seg()` from `src/ui/dom.js`, in the lobby as in the settings, `ON_OFF` for a switch; no native lists and checkboxes. White means chosen or the main action, grey the rest. Text in front of the running map needs a dark ground (`--panel` or a strip like `.set`), because some maps are almost white. Everything is cut at the same slant.
- **The same for everybody:** nothing asks for a preference of the system or the browser (reduced motion, high contrast, dark mode); only the settings of the game change how it looks. `:root` turns off colours forced from outside.
- **Buttons:** `.btn` is one gradient from `--over` to `--base`, moved by `--wipe`. Another colour means setting these two, never `background`: a second layer above the first leaves a thin outline at the cut edges. `test/looks.mjs` checks both.
- **Lobby:** the headline is the mode that comes next, below it the rules, at the bottom the seats, at the top right the code and the link. The code is covered until its eye is clicked, and `Lobby.cover()` covers it again at every pause, because somebody may be streaming. The page is drawn again for every small thing (the code, each broker that answers, a vote), so it is written with `fill()` (`src/ui/dom.js`), which leaves alone what has not changed, and only somebody new slides into a seat. It stands still from its first picture on, without the bounce of the other pages. Chance draws the mode first and then a map that suits it and the head count, and team modes only when the teams come out even (`src/game/vote.js`). Bots are a fixed number, none, or as many as even teams need (`EVEN`). Only the host has buttons, guests see what is chosen.
- **Medals** (`src/ui/medals.js`) come one after the other at the top of the screen, half a second after the kill, the best one last. `MOST` may wait, further ones go straight into the row of small ones.
- **Sounds:** `sound.ui()` with `move`, `press`, `equip` or `page`. `Menu` plays `move` and `press` for every button by itself, a page only adds what is special.
- **Behind the menu** is the game itself: `Stage` puts soldiers and the weapon on display into the real map.
- **Pictures are made, not drawn twice:** icons are paths in `src/ui/icons.js`, medals in `emblems.js`, weapons are rendered at start-up (`silhouettes.js`), maps by the build (`pictures.mjs`).
- **Everything that comes from a player goes through `esc()`** before it becomes HTML.
- **Keys** go by their place on the keyboard (`KeyboardEvent.code`) and are shown as printed on it. Texts ask `Keys` for the name, never write a letter into a text.
- **Settings:** `DEFAULTS` in `src/settings.js`. `settingsFrom(raw)` makes settings out of anything, wherever it comes from: a value of another type falls back to the default. What has to hear of a change at once is in `TELL` (`src/ui/options.js`), everything else looks the value up. Few on purpose.
- **Storage:** only `src/storage.js` touches `localStorage` (`kept`) and `sessionStorage` (`tab`). Both may be refused, the game runs without them.
- `src/ui/report.js` opens an issue on GitHub filled in with version, graphics, pace of the last match and errors, without names, room codes or paths.
- No tutorials or hints for beginners. A short word on the screen (`toast`, `news`) only says what has happened.

## 17 Build and tests

**Files:** `build.mjs`, `pictures.mjs`, `bake.mjs`, `grips.mjs`, `recordings.mjs`, `.github/workflows/pages.yml`, `test/`.

- `node build.mjs --dev` → `dist/dev.html`, readable, `DEV` is true and `window.NG` exists. `node build.mjs` → `dist/impact.html`: baked light (as differences, which halves it), recordings, pictures and code in one deflated block that the page unpacks.
- **The release reads data in another way than the dev build** (bytes instead of base64). After changing anything that is packed, build it and run `test/release.mjs`.
- `BUILD`, `RELEASE`, `SITE`, `REPO` and `DEV` are filled in by the build. Nothing in the code knows the name of the repository.
- Every push to `main` is put on the website by GitHub Actions. A running one is finished, only the newest one waits.
- **How a test works:** `open()` in `test/_page.mjs` starts Chromium with the dev build and takes the clock away from it. `solo()` starts a match, `run(p, seconds, js)` plays so many steps of 1/60 s with `js` before each one, `ok(good, text)` checks. So a test is exact and faster than real time. Tests reach into the game with `NG`.
- Test files that start with `_` are helpers. The first line of each test says what it does and which arguments it takes. Write a new one only if none can be extended.
- Pictures are for looking at once after a large package, not after every step.

## 18 Recipes

### A new mode

- **Numbers:** an entry in `MODES` (`src/game/player.js`). `point: true` means every kill or pickup is a point (for "Match point"), `sides` sides instead of teams with `names` of their own, `rounds` rounds without respawn, `back` the seconds until somebody who was killed can be back. Whoever watches the killcam to its end is back right after it (`camTime()`), if that is later.
- **Rules:** a file in `src/game/rules/`, registered in `src/game/rules.js`, where the hooks are listed at the top. No other code asks for the name of a mode.
- **State:** `this.ms`, changed only with `say({ … })` on the host. It reaches everybody by itself, also latecomers and the next host. What only the host knows is set up anew by `resume()` after a change of host.
- **Special players:** a line in `ROLES` (`src/game/roles.js`) with speed, size, gear and toughness.
- **Chance:** `from` is the smallest number of heads, `room` the size a map must have (`src/game/vote.js`).
- **End of the match:** `checkEnd(byKill)` in `src/game/host.js`. Set `byKill` only if a kill really ends the match, then there is a Final Kill.

### A new grenade

- One line in `THROWS`, one in `BLAST` and, if something stays, one in `AREAS` (`src/weapons/data.js`); the model in `src/weapons/throwables.js`, an icon in `src/ui/icons.js`, look and sound in `BOOMS` (`src/weapons/feel.js`). Bots then throw it by themselves (`src/botarm.js`). How often they think of anything that flies is `KEEN` there, how far they miss is `MISS`. Both hold for every new weapon with `shot` too.
- **Lit in the hand:** `ready` names the sound of the moment it is made ready. Flames in a group called `flames` in its model burn from then on (`litAt()` and `kindle()` in `src/weapons/clips.js`), for the player and on the soldier others see.
- **Bouncing:** what has `bounce` also bounces off players and only goes off after `fuse`.
- **Seeing:** whether one player sees another is only answered by `inSight(a, b)` (`src/game/areas.js`), smoke included. Do not use `col.los` unless it is really only about walls.
- **Awards:** a new title is a line in `AWARDS` (`src/game/awards.js`), counting is in `COUNT` below it.

### Something new in the hand

- **Describe it once:** a line in `CARRY` (`src/weapons/carry.js`): where the fist takes hold, where the thumb points, on which side the palm lies, the button for the thumb if there is one. Then `node grips.mjs <name>` lays palm and fingers on the model. `node test/carry.mjs` checks it, `node test/carry.mjs picture.jpg <name>` shows it from all sides. After a change of the model, running `grips.mjs` is enough.
- **Clips only say what the thing does:** `cam` in `COMMON` moves the object, not the hand. All zeros means upright and facing the eyes. Hand, wrist and elbow follow by themselves.
- **Tapping:** `press` in `CARRY` is a list of places, `tap` in the clip says when the thumb is on which: `[time, pressed, place]`. The screen (`src/weapons/screens.js`) draws its keys exactly there and gets with `touch` how often it was tapped. The last touch is the call, `on` and `release` belong at the same time.
- **Joints:** `JOINTS` in `src/rig.js` says how far wrist, forearm, elbow, shoulder, neck and back go. That holds for the first person and for the soldier from outside, also for bots and in the killcam. A weapon at the hip gives way when the wrist can go no further, not while aiming.
- **Soldier from outside:** it takes the same clip as the first person. A line in `ARM` (`src/avatar/action.js`) is only needed for what moves the whole body, like throwing and striking.
- **Rules for the keys** and the usual lengths: [animation.md](animation.md).
- **Tests:** `test/motion.mjs` reports what jumps, freezes or pops up, `test/hands.mjs` clips no arm can do, `test/avatar.mjs` every joint of the soldier that goes too far.

### A new perk or wildcard

- **A line** in `PERKS` or `WILDS` (`src/weapons/data.js`) with name, one short sentence and `does`, the numbers of `TRAITS` it changes. An icon with the same id in `src/ui/icons.js`. Menu, bots' loadouts, network and storage follow.
- **Something `TRAITS` cannot say yet:** a further number there with the value that changes nothing, read from `p.traits` in the one place that decides it. Damage belongs in `worn()`, speed in `haste()`, both in `src/game/perks.js`.
- **Bots:** what a player reads from the screen a bot has to be told in `perceive()` (`src/bots.js`).
- Then `test/perks.mjs` and `test/balance.mjs`.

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
- **Sound:** `sounds: 'suburb'` borrows the background of another map. Its own is a line in `mix.py` (see 14) and lies in `sound/<map>.mp3`, then that line is not needed.
- **Menu and podium:** `src/spot.js` finds the place for the soldiers, `podium` fixes the one for the podium (Highvale). `steps: { body, top }` names the slots its steps are built of: what the walls or low blocks of the map are made of, and what lies on top of them there. `test/spot.mjs` checks that nothing hangs in front of the camera and no step over an edge, `test/podium.mjs` takes a picture.
- **Grass:** nothing grows under what visibly lies on the meadow (`lids` in `src/flora.js`), also if it is not solid, like a path. Checked by `test/grass.mjs`.
- **Paths:** pieces of one height that touch without overlapping (`path` in Mill). Each is as wide as the ramp, stairs or gate it leads to and reaches a few centimetres over the upper edge of a ramp, or a strip of grass shows between them.
- **Stairs along a wall:** the cheek of `ramp` is 22 cm wide outside of `w`. It stands in front of the wall; half inside it the two flicker, which `test/zfight.mjs` reports.
- **Bark and straw:** `bark` runs lengthwise on lying trunks by itself (`grain` in `MATERIALS`), for bales and sacks there is `straw`.
- **Loading:** `World.parts()`, `Nav.parts()` and `spots()` work a map out in small pieces (generators with `yield`), only `enter()` swaps them in. `game.work()` does as many pieces per frame as there is time for, see [The way into a match](#the-way-into-a-match). New work at loading time therefore needs a `yield` too, at least every 20 ms.
- **Spawns in Domination and Hardpoint:** nobody starts beside a point, the rule is `ZONE` in `src/game/spawns.js`. A mode with a moving zone gets this by itself if its points are in `zones`.
- **Bake the light last:** `node bake.mjs <map> 160`, just under two minutes.

### Furnishing

Simon's test for every room: is there a system in it, or does it look procedural? These rules make the system. They hold for new maps and for every piece that is added to an old one.

1. **A purpose first.** Every room is something: reading room, print shop, café, ticket hall. Only what belongs to it stands in it, and that is also the cover. A lone block that is only cover is the last resort.
2. **One axis.** It comes from what is fixed: a door, the middle of a window front, a flight of stairs, a bridge. One thing stands in the middle of the axis (desk, well, tree, sculpture), and what belongs together shares one centre: carpet, table, chairs and the lamp above them.
3. **Rows** have one length, one distance and ends in line: shelves, cars, containers, crates, pillars. To break a long view every second row moves by half a distance, like bricks. Never by a different amount for every piece.
4. **Pairs** stand left and right of doors, windows, stairs and gates: lanterns, planters, plinths, stalls.
5. **The rest stands at a wall,** its back to it and square to it: crates beside the door they go through, benches below the window. Nothing loose in the middle of a way.
6. **Things look at something.** A stall faces the lane of its customers, a bench its picture or the sea, a bar the door. What moves shows its order as well: bumper cars drive in one circle, boats lie between their two posts.
7. **Right angles.** Turned pieces only around a centre (corners of a square, carousel), in nature (rocks, ice, roots) or where something has fallen.
8. **Ways stay free:** 1.2 m at doors, 1.4 m between rows, nothing in front of the foot of a flight of stairs or where a jump pad lands (1 m around it).
9. **As much cover as before,** when an old map is changed. The first line of `test/sight.mjs` says how much of the map is in view and how far, it should stay within about two points and 3 m.

A piece is repeated turned by 180 degrees. A room in the middle of the map therefore gets a mirror image only if a piece is placed at `(x, z)` and at `(x, -z)`.

`node test/plan.mjs <map> 2.3 6` draws a floor plan cut at each height. A room without an order is seen there at a glance, sooner than in the game. Then `sight`, `nav`, `spawns`, `spot`, `climb`, `overlap`, `hanging`, `flights` and `solid` from `test/`, one match with `test/bots.mjs zones 1 1 <map>`, and bake last.

### New sounds

- **How loud** (loudest 50 ms as the ear weighs it, what `test/sounds.mjs` measures is close to it): shots -14 to -8 dB by the weight of the weapon, the FAL, the AK-47 and the shotgun at the top; hits -15; what the hands do on the weapon -20 to -14, by movement in `LOUD`; steps and cloth below -23; interface about -25 with its volume. A new sound goes where its neighbours are.
- **Takes of the shots:** `shots.py` in the project folder under `sounds/schuesse/takes` makes all takes and echoes from the recordings, then `node recordings.mjs <…/aufnahmen-cc0> shots`. The approved shot of each weapon lies in `approved/` beside it and is the measure: every take is another pair of real shots drawn towards its tone, its fall and its loudness, with its bass and, mixed in underneath, the bang of its first moments (`bang()`): without it the shots vary but lose their punch. `LOUDER` lifts the bang of a weapon above its old one, `OLD` says how much of it is in a take, and `roar()` builds on the whole approved shot (Model 1894, AWM and the shotguns). Two real shots of one gun differ too little to be noticed, so each take also has a mixture and a colour of its own. None has more between 2 and 5 kHz than the approved one, that is what hurts in the long run. The numbers it prints go into `SHOTS`.
- **Shotguns:** fewer mids and a sharper top is what makes a shot heavy, not more volume. Their approved shots come from `sounds/schuesse/shotgun/mix.py`: a short crack, the body and bass of a second 12 gauge, and a tail.
- `build.mjs` packs every `*.bake.js` in `src/audio` by itself and stops if one is missing. After new sounds always run `npm run build` and `test/release.mjs` too: a missing pack still sounds right in the test version.
- Free recordings (`src/audio/found.js`): the recordings, their origin and `mix.py`, which makes the finished sounds, are in the project folder under `sounds/aufnahmen-cc0/found`. Then `node recordings.mjs <…/aufnahmen-cc0> found`. Claude loads nothing from OpenGameArt and BigSoundBank, both do not want that. Free sounds come from npm and Ubuntu packages with a licence per file.

### Fire, shadows, keys

- **Fire (`src/blaze.js`):** all flames share the same colours (`GLOW`) and the same noise picture. What burns in a hand or on a model gets `flameMesh(height, colour)`, a fireball is `fx.fire()`, splashed petrol and shards are `drops` and `shards` in `BOOMS`. What lies in `AREAS` is drawn only by `showAreas()`, also in the killcam. How many places burn follows from `r` in `AREAS` (`FLAMES` in `src/game/areas.js`), so a wider fire has more flames and no gaps.
- **Shadows (`src/shade.js`):** the shadow of the map is drawn once and kept, afterwards only where something moves. So everything that stands still belongs in `World.group`, and everything that moves and casts a shadow directly in the scene.
- **Keys (`src/keys.js`):** the defaults follow Call of Duty on the PC, key X is for the plates. Whoever changes a default key raises `KEYSET` and puts the old key in `BEFORE`, then saved keys move by themselves.
