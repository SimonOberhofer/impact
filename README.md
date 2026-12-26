# TRIGGER//IMPACT

A fast arena shooter in a single HTML file. Up to twelve players, bots for empty seats, no game server:
the players' browsers connect to each other directly.

How everything is built and why is in [docs/guide.md](docs/guide.md), what is still to do in [TODO.md](TODO.md).

## Playing

Open `impact.html` in a current Chrome, Edge or Firefox.

- **Create room** gives you a six-character code and an invite link, each with a button that copies it. Both stay hidden until you click the code.
  The link leads friends straight into the room.
  They can also open the website or the file, choose **Join room** and type the code in.
- **Play against bots** starts at once, without internet too. It is a room as well: the code and the link are in the lobby and in the pause menu.

All keys and controller buttons can be changed under **Settings**, **Keys**.

The website is on GitHub Pages, at `https://simonoberhofer.github.io/<name of the repository>/`. Every push to `main` updates it (`.github/workflows/pages.yml`).
Nothing in the game knows that name: the build reads it from the address of the repository.
The file works without it. People on the website and with the file can share a room as long as both show the same version.

The connection is WebRTC. Public relays only pass on the
handshake (encrypted with a key derived from the room code); the match itself runs between the players,
and whoever opened the room is the host. When the host leaves, the player with the best connection takes over and the match
goes on; after a crash that takes about ten seconds. As with any direct connection, players can see each other's IP address.
Very strict routers can refuse it, there is no fallback server.

## Building

    npm install
    npm run build    # dist/impact.html
    npm run dev      # dist/dev.html, readable, with window.NG for the tests

The build also takes a picture of every map for the map screen, the lobby and the vote (`pictures.mjs`). It needs the browser of Playwright
for that, once: `npx playwright install --only-shell chromium`. Only maps that changed are taken again. Where the camera stands is the `view` of a map.
The place for the podium is found by itself; `podium` in a map sets it by hand, `steps` says what it is built of.

After changing a map, bake its light again: `node bake.mjs <map id> 160`.
How a map gets its look, from the screenshot to the finished map: [docs/map-overhaul.md](docs/map-overhaul.md).
After changing a weapon, one of its hand anchors or the shape of the hand, work out the grips again: `node grips.mjs [weapon ...]`. It closes the fingers around the model and writes `src/weapons/grips.js`. The same goes for everything the free hand holds: one line in `src/weapons/carry.js`, then `node grips.mjs <name>`; elbow and wrist follow by themselves (`src/rig.js`).
After changing a cut in `src/audio/handling.js` or a finished sound in `src/audio/guns.js`, `src/audio/movement.js`, `src/audio/designed.js` or `src/audio/found.js`, pack the sounds again: `node recordings.mjs <folder>`.
It also makes the MP3 files in `sound/`: the background of every map and the music, which the website loads while you play. Without a connection the file falls back on its wind and chords.

## Where things are

| Path                                                                    | Content                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/main.js`                                                           | start-up, frame loop, glue between menu, network and match                                                                                                                                                                                                                         |
| `src/game.js`, `src/game/`                                              | the match: rules (`host.js`), what everybody sees (`events.js`), combat                                                                                                                                                                                                            |
| `src/local.js`, `src/local/`                                            | the player at this machine: movement, gunplay, aim, streaks, plates and perks                                                                                                                                                                                                      |
| `src/game/loadout.js`, `src/game/points.js`                             | what a loadout is made of, a new part is one more line there; what everything is worth                                                                                                                                                                                             |
| `src/game/range.js`                                                     | the shooting range: targets at fixed distances that say how fast they went down, everything is there again at once                                                                                                                                                                 |
| `src/game/rules.js`, `src/game/rules/`                                  | what a mode has beyond its numbers in `MODES` (`src/game/player.js`): one file of rules per mode, the hooks they can use, and their state, which reaches everybody by itself                                                                                                       |
| `src/game/roles.js`                                                     | players who are not like the others, by numbers: the Juggernaut and the infected                                                                                                                                                                                                   |
| `src/game/perks.js`                                                     | what perks, colour bonuses and wildcards do to a life: `traits`, plates, damage that arrives                                                                                                                                                                                       |
| `src/game/areas.js`, `src/haze.js`                                      | smoke and fire that lie in the match for a while, who can see whom, being blinded; how clouds are drawn                                                                                                                                                                            |
| `src/game/pings.js`                                                     | marking enemies, places and things for the own side                                                                                                                                                                                                                                |
| `src/game/figures.js`                                                   | the numbers on the loadout page, all of them read from the balance data                                                                                                                                                                                                            |
| `src/steps.js`                                                          | how loud, how far and how dull footsteps are, for everybody by the same rule                                                                                                                                                                                                       |
| `src/weapons/feel.js`                                                   | how every weapon feels, how soldiers fall apart by weapon, what blasts and bullets look like by type and ground: tables, nothing that changes a rule                                                                                                                               |
| `src/blaze.js`                                                          | fire: the flames on burning ground, on soldiers and on what a hand holds, their light, and the colours of everything that burns                                                                                                                                                    |
| `src/fx.js`, `src/decals.js`, `src/litter.js`                           | particles and light, holes and burn marks, spent cases and rubble                                                                                                                                                                                                                  |
| `src/game/calls.js`, `src/weapons/devices.js`, `src/weapons/screens.js` | calling a streak: the laser dot and the flare in the world, what the hand holds, and the pictures that run on its screens, among them the map from above and the view of the drone                                                                                                 |
| `src/weapons/props.js`                                                  | every model that is not a weapon, by name: the match, the hands and the loadout page get theirs here, so they are always the same                                                                                                                                                  |
| `src/weapons/throwables.js`, `src/weapons/objects.js`                   | the models of everything a hand throws; the tag and the bomb of the modes                                                                                                                                                                                                          |
| `src/replay.js`, `src/flightcam.js`, `src/game/medals.js`               | killcam, final kill and Play of the Game, filmed by every machine for itself; the camera that follows grenades and rockets; what is special about a kill                                                                                                                           |
| `src/weapons/`                                                          | balance (`data.js`), models, animations (`clips.js`), first-person view; newer weapons have a file each                                                                                                                                                                            |
| `src/weapons/carry.js`                                                  | how the free hand takes hold of each thing: grenades, phones, the case; one line each                                                                                                                                                                                              |
| `src/motion.js`, `src/weapons/cues.js`                                  | what gives a movement weight and carries one into the next; when the sound of a movement begins                                                                                                                                                                                    |
| `src/rig.js`                                                            | how an arm is built: how far joints go and where the elbow goes, for the first person and the soldiers                                                                                                                                                                             |
| `src/avatar.js`, `src/avatar/`                                          | the soldier seen from outside: how each weapon is held (`holds.js`), walking, aiming, reloading                                                                                                                                                                                    |
| `src/ui/`                                                               | menus, HUD, crosshairs, health bar, icons, 3D stage                                                                                                                                                                                                                                |
| `src/ui/radar.js`                                                       | the minimap: the plan of the floor one stands on, worked out bit by bit after the start                                                                                                                                                                                            |
| `src/game/spawns.js`                                                    | where a life starts: out of sight, away from enemies and in Domination and Hardpoint away from the points                                                                                                                                                                          |
| `pictures.mjs`, `src/ui/mapcard.js`, `src/ui/maps.js`                   | the picture of every map, the card that shows it everywhere, and the map screen                                                                                                                                                                                                    |
| `src/game/vote.js`, `src/ui/lobby.js`                                   | what is played next: drawing a mode and a map that suits it and everybody who is there, bots, the vote; the page that shows it                                                                                                                                                     |
| `src/podium.js`, `src/plinths.js`, `src/spot.js`, `src/ui/finish.js`    | the best three after a match, what they stand on, where on each map, and the panels beside them                                                                                                                                                                                             |
| `src/game/awards.js`                                                    | one title for everybody after a match: a new one is a line in `AWARDS`, what is counted is in `COUNT`                                                                                                                                                                              |
| `src/ui/emblems.js`, `src/ui/medals.js`                                 | the badges, drawn in code: a new medal is a line in `MEDALS` (`src/game/medals.js`) and one in `LOOK`; how they come and go on the screen                                                                                                                                          |
| `src/ui/logo.js`                                                        | the name of the game and the logo, for the menu and the loading screen                                                                                                                                                                                                             |
| `src/capture.js`                                                        | mouse capture, full screen and Esc                                                                                                                                                                                                                                                 |
| `src/input.js`, `src/keys.js`                                           | keyboard, mouse and controller; default keys, the player's own keys and what a key is called                                                                                                                                                                                       |
| `src/settings.js`, `src/storage.js`                                     | the settings of the player with their defaults and checks; what the browser keeps, for good or for one tab                                                                                                                                                                         |
| `src/audio.js`, `src/audio/`                                            | playback and all sounds: shots (`guns.js`), reloading (`handling.js`) and footsteps (`movement.js`) from recordings, blasts, streaks, knife, plates and menu (`designed.js`), map backgrounds and music (`tracks.js`), the rest synthesised at start-up (`synth.js`, `effects.js`) |
| `src/maps/`, `src/mapkit.js`, `src/surfaces.js`, `src/theme.js`         | maps, their building blocks and materials                                                                                                                                                                                                                                          |
| `src/world.js`, `src/shade.js`, `src/backdrop.js`                       | the loaded map with its light, the shadows, which are drawn anew only where something moves, and the sky and sea around it                                                                                                                                                         |
| `src/space.js`                                                          | how far away the next wall is, worked out when a map loads: contact shadows, foam at the banks, shade below the soldiers                                                                                                                                                           |
| `src/flora.js`, `src/drift.js`                                          | grass and leaves that grow on materials with `grows`; dust, petals, snow and the like, a list per map (`drift` in its theme)                                                                                                                                                       |
| `src/stock.js`                                                          | everything that can turn up in a match, built, compiled and drawn once behind the loading screen                                                                                                                                                                                   |
| `src/pace.js`                                                           | frame rate: measuring the monitor, the limit from the settings, the counter, how the last match ran                                                                                                                                                                                |
| `src/effort.js`                                                         | lowers resolution and quality on a machine that cannot keep up, and remembers it                                                                                                                                                                                                   |
| `src/weld.js`                                                           | shares equal corners of weapons, things and soldiers, for less work with the same picture                                                                                                                                                                                          |
| `src/net.js`                                                            | signalling and WebRTC links                                                                                                                                                                                                                                                        |
| `src/room.js`, `src/game/handover.js`                                   | opening, joining, coming back, and the change of host                                                                                                                                                                                                                              |
| `src/game/arrival.js`, `src/ui/veil.js`                                 | the way into a match: everybody gets ready behind a cover, and only then it starts                                                                                                                                                                                                 |
| `src/bots.js`, `src/nav.js`, `src/physics.js`                           | bots, path finding, collision and movement                                                                                                                                                                                                                                         |
| `src/botarm.js`                                                         | how bots throw: arcs, when a grenade is worth it, sending one back, all of it from the numbers in `THROWS` and `BLAST`                                                                                                                                                             |

Balance lives in `src/weapons/data.js`: weapons, what can be thrown (`THROWS`, `BLAST`, `AREAS`), abilities, streaks (`STREAKS`, `GADGETS`), plates and healing (`PLATES`, `REGEN`), perks and wildcards (`TRAITS`, `PERKS`, `BONUS`, `WILDS`).
How fast everybody moves is in `src/physics.js` (`MOVE`, `FEET`, `SLIDE`).

## Tests

Build with `npm run dev` first. Every test is a script in `test/` and explains itself in its first line, for example:

    node test/rules.mjs              # healing, explosives, what kills are worth
    node test/perks.mjs              # plates by hand and by kills, every perk, bonus and wildcard
    node test/range.mjs              # the shooting range: targets, times, endless ammo
    node test/gunplay.mjs            # every weapon alone: flash, spent cases, the tilt of the view; `out.jpg` for a sheet of all flashes
    node test/medals.mjs             # bullets that go through enemies, every medal and its order; `out/` for pictures of a full screen
    node test/hits.mjs               # what a hit looks like by zone, how soldiers fall apart by weapon; `out.jpg` for a sheet of both
    node test/marks.mjs              # bullet holes by ground, burn marks, what a blast does to eyes and ears; `out.jpg` for a sheet
    node test/steps.mjs              # footsteps: louder with speed, by ground, walls and floors in between
    node test/streaks.mjs            # all nine streaks: earning, calling, breaking off, shooting them down; `out/s_` for pictures
    node test/spawns.mjs             # every spawn: the view leads over the map, no enemy in sight, a way to go to every point
    node test/spot.mjs               # menu and podium on every map: nothing hides the soldiers or fills the picture right in front of the camera, no step of the podium over an edge
    node test/podium.mjs blossom     # the podium: of what the map is built of, with its light, gone without a trace; a picture in `/tmp/p_<map>.jpg`
    node test/materials.mjs          # textures repeat without a seam, every ground has its sounds, feet hear the path and not the grass below
    node test/grass.mjs              # no grass comes up through paths, slabs and the like
    node test/botaim.mjs             # bots aim and use sights by the numbers of a weapon, also of ones that do not exist yet, and how long their hands are busy
    node test/menu.mjs               # silence in the background, the bug button, the settings, the glow of players
    node test/motion.mjs             # nothing jumps, freezes or pops up, in every clip and when it is broken off, first person and soldier
    node test/live.mjs tdm bazaar    # how everything moves in a running match: jumps, torn off hands, impossible places; mode, map, seconds, seed
    node test/carry.mjs              # the hand has got hold of everything it can hold; `out.jpg [thing ...]` draws a sheet from all sides
    node test/avatar.mjs             # weapons in both hands and no joint too far in every pose and clip; `out.jpg aim ak` draws a sheet of pictures, `out.jpg calls m4` one of all streaks and throws
    node test/scope.mjs              # shooting through a scope, also from behind low cover
    node test/kill.mjs               # handling times, hit flashes, the blink before a soldier falls apart, recoil that repeats
    node test/reload.mjs             # every weapon shoots again exactly when its reload animation is over
    node test/arsenal.mjs            # seconds and shots to a kill with every weapon, what makes each one special
    node test/moving.mjs             # walking, sprinting and strafing speed, what changing direction costs
    node test/knife.mjs              # slashes, stab, backstabs, running speed, bots with the knife
    node test/sights.mjs out.jpg ads
    node test/throws.mjs             # everything a hand can throw: what each does, throwing one back, smoke, fire, flash
    node test/pings.mjs              # marking enemies and places: who hears of it, limits, bots
    node test/goals.mjs bomb         # the rules of Kill Confirmed, Hardpoint, Search and Destroy, Infection and Juggernaut; without a name all of them
    node test/bots.mjs ffa 3 1 depot # bots alone, simulated minutes
    node test/balance.mjs 30 1 5 ffa # how strong each perk colour and wildcard is among bots
    node test/fit.mjs suburb         # cracks, lips, edges that miss each other and floating pieces on a map; `zfight.mjs`, `nav.mjs` and `climb.mjs` work the same way
    node test/plan.mjs library 2.3 6.3 # floor plans from above, cut at each height: shows at a glance whether a room has an order
    node test/world.mjs depot view   # screenshots of a map; `compare.mjs` puts pictures side by side
    node test/flights.mjs            # walks up and down every flight of stairs on every map
    node test/stairs.mjs             # walks under and over a flight of stairs
    node test/sight.mjs depot        # how long the lines of sight on a map are
    node test/hanging.mjs            # columns, posts and rods that end just short of what they carry or stand on
    node test/overlap.mjs            # blocks that lie inside each other, things in the way on stairs
    node test/water.mjs              # wading, splashes, airstrikes and supply drops through an open roof
    node test/sounds.mjs out         # no sound is dull, clips or clicks; writes them all to out/ as WAV files
    node test/shots.mjs [out]        # no two shots alike, bursts do not get louder, the echo fits the place; writes a burst of every weapon to out/
    node test/timing.mjs [list]      # every sound of a clip lands when the weapon shuts, snaps back or comes apart
    node test/screens.mjs            # pictures of every menu
    node test/loading.mjs            # the headline does not move between the loading screen and the menu, and the screen says what is loading
    node test/still.mjs              # bots stand still after the match and in the countdown, a menu stops a match against bots
    node test/replay.mjs cam         # countdown and killcam; `skip`: skipping it, `throw`: a grenade in it and none from the last life, `end`: scoreboard and best kill
    node test/finish.mjs             # the end of a match: awards, final kill, Play of the Game, podium, vote; `pics` for pictures
    node test/lobby.mjs              # what chance draws, bots, uneven teams, and nothing moves under the mouse or while a room opens; `pics` for pictures
    node test/botcam.mjs             # bots fight, every killcam is held against what happened: crosshair on the hit, camera behind grenades
    node test/pace.mjs               # frame rate limit and counter
    node test/effort.mjs             # resolution and quality follow what the machine can take, without going back and forth
    node test/arrival.mjs            # the way into a match: covered, in small steps, and the next map is ready before the podium is over
    node test/perf.mjs depot,mill    # what a picture costs in a match with twelve: processor, draw calls, corners, uploads, rubbish
    node test/shade.mjs depot        # shadows out of view are left out, and the picture stays the same to the pixel
    node test/stalls.mjs depot tdm   # nothing is compiled or built once a match runs: every weapon, streak, death, the films and the podium
    node test/browse.mjs             # looking through the maps: nothing stands still while one is worked out
    node test/plants.mjs             # grass and leaves never pop in or out with the distance
    node test/looks.mjs              # the menu looks the same whatever the system is set to, no outline around buttons
    node test/layout.mjs             # nothing overlaps or is cut off, text in the middle of its button, every page in nine window sizes; `1280x720 pics` for pictures
    node test/loadout.mjs            # five loadouts, the pages of their slots, their key during a match, the points on the scoreboard
    node test/keys.mjs               # changing keys, swaps, and the hints on screen
    node test/monkey.mjs 1 2         # random keys through whole matches
    node test/release.mjs            # the packed file of `npm run build`: starts, plays, logs nothing
    node test/solid.mjs [map]        # nothing is see-through from one side: maps from where people stand, weapons, things and soldiers from all around
    node test/geometry.mjs           # broken normals; `floating.mjs` finds loose pieces of weapons, `artifacts.mjs` broken pixels, `hands.mjs` checks every clip
    node test/hud.mjs                # a match in stills; `solo.mjs`, `feel.mjs`, `guns.mjs` and `pose.mjs` make other pictures to look at

`test/capture.mjs` checks full screen and the mouse in a real browser window; its first line says how to start it.

The monkey prints a fingerprint of everything that happened. The same seed gives the same one, so a clean-up
that must not change the game can be checked against the version before it.

`test/mp.mjs`, `test/mpfull.mjs`, `test/mpmodes.mjs`, `test/mpgoals.mjs`, `test/mpknife.mjs`, `test/mpstreaks.mjs`, `test/mpmaps.mjs`, `test/mpload.mjs`, `test/invite.mjs`, `test/dropin.mjs` and `test/handover.mjs` connect real browser pages and need a local MQTT broker (9001),
a PeerServer (9002) and `dist/dev.html` served on port 9003.

## Credits

Most recordings in the game are in the public domain (CC0), their sources stand in the comments of `src/audio/`. These ask for their names, licence [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), here cut and mixed:

- Breaking glass of the Molotov, and in the crack of an armour plate: [Breaking Bottle](https://opengameart.org/content/breaking-bottle) by spookymodem, and from freesound.org [71947](https://freesound.org/people/cmusounddesign/sounds/71947/) by cmusounddesign, [97669](https://freesound.org/people/Tomlija/sounds/97669/) by Tomlija and [88808](https://freesound.org/people/lsprice/sounds/88808/) by lsprice
