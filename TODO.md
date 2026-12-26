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

What there is: 9 modes, 6 grenades, 9 streaks, 17 weapons, 9 perks with a bonus for each of 3 colours, 3 wildcards, 20 maps. Not built, because Simon did not want them yet: gadgets, the relay server. Planned and approved, not begun: [Accounts, levels and skins](#accounts-levels-and-skins).

What one has to know to work on a part, and how to add a mode, grenade, streak, map or something for the hand, is in [docs/guide.md](docs/guide.md). Only what is open belongs here.

**To try with friends (so far only checked with bots and scripts)**

- **Balance of the new things:** among bots the survivors win about 2 of 7 rounds of Infection. The knobs are `speed` and `tough` in `ROLES` (`src/game/roles.js`), for the Juggernaut `tough` and `traits`.
- **Plates:** is the time for each right, and are two for a kill enough? The knobs are `PLATES` and `kill` and `help` in `TRAITS` (`src/weapons/data.js`).
- **Perks:** among bots the three colours are even in full matches and with teams; in a small Free for All Bulwark is ahead of Bloodrush (`test/balance.mjs`). A mix without a bonus is about a tenth behind, more so with teams. If Bulwark is too strong: `pace`, it reacts to it the most. What bots do not show: what a player makes of seeing somebody through walls, and how much calmer the aim with Unshaken is. If Bloodrush is too strong: first shorten its speed (`RUSH`, `rush`), then `load`. Quickdraw also speeds up changing weapons, because the way out of a sprint alone is too short to feel.
- **Molotov and Remington 870:** too strong? The 870 kills a full life with one shot only to the head and only within about five metres. The knobs are `r` and `dmg` of `fire` in `AREAS` and the line `r870` in `WEAPONS` (`src/weapons/data.js`).
- **Sticky Bomb:** too strong? The knobs are `fuse`, `dmg`, `r` and `reach` (how close it has to pass to stick to somebody) of `sticky` in `BLAST` (`src/weapons/data.js`).
- **Throwing back:** key G within just under three metres (`CATCH`), everything with `back: true` in `BLAST`: frag, flash and smoke. Too easy or too hard?
- **Search and Destroy:** 3.5 s to plant, 5 s to defuse, 35 s to the explosion (top of `src/game/rules/bomb.js`).
- **Leaves on High:** they cost 3 to 13 % of a frame in software, not yet measured on a graphics card. The knobs are `near` and `thin` of `SHOWN` in `src/flora.js`.
- **Performance:** measured in software, smoke costs 1 %, standing in it 11 %, fire about 2 %, right in front of it.
- **Furnished maps:** is cover missing somewhere, does something stand in the way?
- **Twelve players:** Funfair, Foundry, Mill, Library, Northwatch and Highvale are made for up to 12, Terminal and Citadel for up to 10. Too crowded or too empty? The knob is `players` in the map. Limits with more than eight: `limits` in `MODES` (Team Deathmatch 60, Kill Confirmed 55 with twelve).
- **Frame rate with twelve:** not yet measured on a real laptop. After a match "Report a bug" says under `Pace` how it ran and whether the processor or the graphics card holds it up. The default stays at 5 bots.

**Open edge cases**

- Who joins during the podium sees only the map until the next match.
- Picture and flow are checked with scripts and pictures, not yet by real players in a round with friends.
- The intro of the Play of the Game has no sound of its own yet, see [Sounds for ChatGPT](#sounds-for-chatgpt).

### Handcrafted maps

Asked for by Simon, the plan is by Claude. **Not begun, no map is changed yet.** Names of functions, options and tests that do not exist yet are proposals.

**What it is for:** every map looks as if one person had built it by hand. Where two things meet, somebody has thought about it: an edge ends at a post, boards run the way a carpenter would lay them, stone meets grass at a kerb. [Furnishing](docs/guide.md#furnishing) says where things stand; this is about how they are joined.

#### What is wrong, and why it keeps coming back

The spot in Simon's picture is on Funfair, where the roof of the bumper cars meets the boardwalk. It shows three of the causes at once. They are in the way maps are built, so repairing single spots does not help.

| Cause                             | What one sees                                                                                                                                                                      | Where                                                                                                                                                             |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Floors out of single blocks**   | Every `flat`, `mass` and `box` has a bevel of its own. Two side by side leave a groove of 10 to 20 cm: the slot in the picture, a ditch through the snow                           | about 80 grooves on 15 maps; the longest on Northwatch, Citadel, Quarry, Ferry                                                                                    |
| **Overlaps moved by millimetres** | `U - 0.004` keeps `test/zfight.mjs` quiet and leaves a line across the floor where the boards break off                                                                            | Funfair, Foundry, Mill, Orbit                                                                                                                                     |
| **Trim with numbers of its own**  | A strip, rail or stair side does not know the edge it belongs to. It runs past it, stops short, or two posts stand side by side in a corner                                        | the red strip on Funfair, the frame of the shaft on Moonwell, the corners of the railings on Gallery, the stairs out of the track on Terminal                     |
| **Boards always run along x**     | `boxUv()` (`src/world.js`) only asks which side a face looks to. Posts look like a stack of short boards, beams along z are sawn across, and treads have boards from front to back | about 600 upright pieces, most on Library, Canals, Highvale and Mill, some of them shutters where it is right; about 150 beams; 10 of 16 wooden flights of stairs |
| **Patterns ignore the thing**     | The pattern is fixed to the world and not to the piece: joints run through the middle of treads, slabs end as slivers at an edge, the ornament on the floor is cut by the shaft    | stairs of stone, worst on Terminal and Overgrowth; the shaft on Moonwell, pillars on Quarry                                                                       |
| **Materials without a border**    | Paving stops in the grass, planks in asphalt, and walls stand on the ground without a foot                                                                                         | paths on Highvale, Mill, Suburb, Blossom; Skyline, Bazaar, Gallery                                                                                                |

Counted by a script and looked at in about 80 pictures. The numbers are candidates and not all of them are mistakes. Script, full list with coordinates and pictures are in the project folder under `map-joints`; the scripts run from `test/`.

#### The rules, to go into the guide as "Joints" beside "Furnishing"

1. **One floor is one piece,** however many corners it has. Bevels are only on its outer edge.
2. **Two floors meet in one of three ways:** at the same height with a border between them, with a step of at least 8 cm, or below a wall. Never with a difference of millimetres.
3. **Every edge one can fall from has the same finish all the way round,** and it ends at a post, at a wall or at the next edge. Corners are closed, a corner has one post.
4. **Wood runs lengthwise:** posts upright, beams and rails along themselves, treads from side to side. Decks lie across the direction one walks, floors of rooms along the longer wall. Where the direction changes lies a board as a border.
5. **Patterns begin at the thing:** a tread is one slab, a pillar has whole blocks, a floor is laid from its middle or from its main edge. What is left over is hidden below the border and never narrower than half a slab.
6. **Another material needs a reason and a border:** kerb between path and grass, threshold in a door, foot along a wall. One kind of each per map.
7. **Everything rests on something:** a deck on posts or beams below its edge, a beam on a post, a roof on a wall.
8. **The same joint looks the same everywhere on a map.** So it is a function and not a handful of numbers.

#### Step 1: the tools, with Funfair as the trial

- [ ] **`deck()`** in `src/maps/parts.js`: one floor out of several rectangles, with holes, in one piece like `panel()`. It takes the place of every group of `flat` that touch.
- [ ] **`edging()`** follows the outline of a deck: fascia, kerb or border board, corners closed, open where stairs, a bridge or a wall join. It takes its numbers from the deck and has none of its own. `railing()` runs along the same outline with one post in each corner, and the sides of `ramp()` end at a post or a wall.
- [ ] **Direction of boards:** an option `run` on a piece (`x`, `y`, `z`), and without it a sensible one: lengthwise for posts and beams, from side to side for treads. The way is there, `grain` in `MATERIALS` does it for lying bark. It is worked out while loading, so the baked light stays valid.
- [ ] **Beginning of a pattern:** an option that lays it from an edge or the middle of the piece, and `ramp()` gives every step one slab.
- [ ] **Foot of a wall** as an option of `panel()`, `wall()` and `facade()`, open at doors.
- [ ] **`test/joints.mjs`** finds on every map: grooves, differences of millimetres, strips that end in the open, two posts in one corner, borders that are missing, boards across a post or beam. It says where, and what is on purpose is marked at the piece with a reason. From then on it belongs to the tests for every changed map, so the mistakes cannot come back.
- [ ] **`test/closeup.mjs`** takes a sheet of pictures of one map at eye height: every joint the test lists, both ends of all stairs, all corners of decks. A script does not see whether something is beautiful.
- [ ] **Funfair completely,** by the steps below. Simon looks at it before the next map begins.

**The limit:** `test/nav.mjs` allows 130,000 points per map because of the baked light, and Highvale, Funfair, Library and Mill are less than 1,100 below it. Borders have to be paid for there: a deck in one piece saves the sides nobody sees, thin trim goes without a bevel (`b: 0`), and only then a coarser grid (`seg`) on large calm walls. The limit is not raised.

#### Step 2: map by map

For every map, in this order:

1. Take the "before" sheet with `test/closeup.mjs` and write down what is wrong, also what only the eye finds.
2. Decide once per map what its border, its kerb, its foot of a wall and its edge of a deck are, from materials it already has.
3. Floors and decks first, then edges and railings, then stairs, then walls and their feet, then furniture and small things.
4. Go through it once more by eye: could one say of every piece why it is there and what holds it?
5. `test/joints.mjs` and the checks from the [guide](docs/guide.md#11-maps), bake with 160, "after" sheet beside the "before".

**What stays:** layout, cover, ways and lines of sight. Borders are flat or at most 2 cm high, so nobody stumbles and no bot goes another way. No new cover, no new decoration for its own sake.

| Round | Maps                                              | Why together, and what weighs most                                                                         |
| ----- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1     | Funfair                                           | trial of all tools: decks, edges, stairs, boards                                                           |
| 2     | Mill, Highvale, Library                           | most of the wood, paths in the grass, and all of them at the limit of points                               |
| 3     | Northwatch, Citadel, Quarry, Moonwell             | large grounds out of several blocks, grooves through snow and marble, the frame and floor around the shaft |
| 4     | Canals, Bazaar, Blossom, Suburb                   | posts and stalls, feet of walls, kerbs                                                                     |
| 5     | Foundry, Terminal, Skyline, Ferry                 | metal walkways, stairs of stone, the change from one floor to the next, the ground of the car deck         |
| 6     | Gallery, Orbit, Overgrowth, Depot, shooting range | the least to do: corners of railings, stairs, single edges                                                 |

Every map goes live by itself. After each round Simon gets the sheets and says what still looks wrong; what he finds becomes a rule and, if a script can see it, a line in `test/joints.mjs`, also for the maps that are done.

#### Done when

- [ ] `test/joints.mjs` finds nothing on any map that is not marked with a reason
- [ ] Simon has seen every map in a before and after
- [ ] "Joints" is in the guide, `docs/map-overhaul.md` asks for it for every map to come, and this section is gone

### Custom match rules

Asked for by Simon, the design is by Claude. **Not begun.** Names of files, tables and keys that do not exist yet are proposals, all values are starting values.

**What it is for:** the host decides in the lobby how a match is played, for everybody in the room: Standard, or Custom with many settings. Whoever does not care never opens it, and a new room begins with Standard.

#### In the lobby

- One row **Rules** with `Standard` and `Custom` takes the place of the rows Streaks and Difficulty, so the lobby gets shorter. Mode, map and number of bots stay where they are and are not on the custom page (Simon).
- `Custom` brings back the custom rules of last time and opens their page, the way `Choose` opens the maps. `Standard` is one click back and forgets nothing.
- Below the row stands what differs from Standard, in a few words: "Snipers only · No streaks · Hard bots", after four of them "+3 more". Guests read the same line and can open the page, but not change anything (`seg()` with `may` false).
- The same line stands on the loading screen (`src/ui/veil.js`) and the scoreboard, so whoever joins late knows what is played.
- With nothing changed Custom is Standard, and the row says so.

#### The page

- **Everything on one screen,** no tabs and no sliders: four blocks in two columns, each setting one row with `seg()`. Only in a small window it scrolls.
- **Presets** on top, one click fills in the rows: Guns only (no grenades, perks, streaks), Tactical (less health, no minimap, no streaks), Snipers, Revolvers, Low gravity, Headshots. One is lit as long as the rows are exactly its own. These are the "crazy rounds" Simon wanted.
- What differs from Standard is marked at its name, and a click on the mark puts this one row back. **Reset** puts back all of them, **Done** leads to the lobby. Every click counts at once, there is nothing to save.
- What the mode does not use is grey and says why, for example the loadout in Gun Game. With a random mode everything can be set, and what does not fit is left out in that match.
- The rules stay for all matches of the room until the host changes them in the lobby, never in the middle of a match.

| Block   | Setting            | Choices, Standard in bold                                                               |
| ------- | ------------------ | --------------------------------------------------------------------------------------- |
| Loadout | Weapons            | **Own loadout**, Random every life, Snipers, Shotguns, Revolvers, Knives                |
|         | Grenades           | **All**, Lethal only, Tactical only, Off                                                |
|         | Grenades come back | Slow, **Normal**, Fast, Once a life                                                     |
|         | Perks              | **On**, Off                                                                             |
|         | Wildcards          | **On**, Off                                                                             |
|         | Streaks            | **On**, Off                                                                             |
|         | Kills for streaks  | 2 4 6, **3 6 9**, 5 10 15                                                               |
|         | RPG on the map     | **On**, Off                                                                             |
| Players | Health             | 1, 50, **100**, 150, 200                                                                |
|         | Health comes back  | Off, Slow, **Normal**, Fast                                                             |
|         | Plates             | Off, 2, **4**, 6                                                                        |
|         | Plates come back   | **By hand and kills**, Kills only, Off                                                  |
|         | Headshots only     | On, **Off**                                                                             |
|         | Speed              | Slow, **Normal**, Fast, Double                                                          |
|         | Gravity            | Low, **Normal**                                                                         |
| Match   | Score to win       | half, **normal**, one and a half, double; the buttons show the real numbers of the mode |
|         | Time               | half, **normal**, double; shown in minutes                                              |
|         | Respawn            | Fast, **Normal**, Slow                                                                  |
|         | Friendly fire      | On, **Off**; only in modes with teams                                                   |
|         | Enemies on minimap | **When they are loud**, Only with a UAV, Never                                          |
|         | Killcam            | **On**, Off; off for everybody, on still leaves it to the setting of each player        |
| Bots    | Difficulty         | Easy, **Normal**, Hard, Mixed (each bot its own)                                        |
|         | Bots use           | **Everything**, No streaks, Guns only                                                   |

#### How it is built

- **One table** `CUSTOM` (`src/game/custom.js`): key, block, name, choices, the standard value, the words for the summary, and in which modes it counts. Page, summary, presets, storage and checks all come from it; another setting is one more line and the place that reads it.
- **`cfg.rules` holds only what differs,** so Standard is `{}`. It travels with `cfg` in `cfg`, `start` and `init`, so latecomers and the next host have it. `cleanRules()` lets only known keys and values through, from storage and from the network. `cfg.streaks` and `cfg.skill` go into it, `streaks` in `DEFAULTS` (`src/settings.js`) becomes the saved custom rules.
- **No question for a setting in the middle of the code,** the numbers that are read anyway change:
  - Plates, health and what brings them back are one more layer in `traitsOf()` (`src/game/perks.js`), below the role, which keeps the last word. The most health becomes a number in `TRAITS`: 100 is written out in `mend()`, `recover()`, `src/game/events.js`, `player.js`, `roles.js`, `pickups.js`, `streaks.js`, `src/ui/vitals.js` and `overlay.js`.
  - Score, time and `back` in `Game.mode`, which already lays the limit over the line in `MODES`.
  - Weapons, grenades, perks and wildcards in `gear()` on the host, after `cleanLoadout()`, which would fill the gaps again. The loadout a player has chosen stays as it is. Without wildcards the slot that Gunrunner or Grenadier opened gets something that belongs there.
  - Kills for streaks in `streakGear()`, friendly fire in `enemy()` or `damage()`: bots, pings and name tags must still know who is a friend.
  - Speed beside `haste()`, gravity in `MOVE` as a number of the `Mover`, for players and bots alike.
- **To check while building:** with low gravity and more speed nobody may get out of a map or onto a roof that was not meant for it, and the paths of `Nav` still have to work; Headshots only needs a word for grenades, streaks and the knife (proposal: they do nothing, so the preset turns them off).
- A match against bots from the front page is always Standard and keeps its Difficulty there. The row of the front page for a room shows Rules in place of Difficulty.

#### In this order, each step goes live by itself

- [ ] **1. Row, page, summary and table,** with what is only a switch or a number today: streaks, difficulty, grenades, perks, wildcards, RPG, score, time, respawn, plates, and the presets that need no more than that.
- [ ] **2. What needs changes in the match:** health, headshots only, weapons for everybody, speed, gravity, friendly fire, minimap, killcam, the rest of the bots.
- [ ] **3. Banned things:** single weapons, grenades, perks and streaks that nobody may use, chosen on cards like those of the loadout ("no AWM"). In the loadout they are grey with the word Banned, and whoever has one gets the standard part in its place.
- [ ] **Tests:** one script goes through every line of `CUSTOM` and checks that it does what it says, for a player, a bot and a guest who joins late, and that Standard is the same as without any rules. `test/lobby.mjs` and `test/layout.mjs` learn the row and the page.

### Accounts, levels and skins

Approved by Simon, in this order. **Nothing of it is built until Simon says so.** Each package goes live by itself; 1 and 2 belong together. All numbers are starting values, to be set with real matches. Names of files, tables and functions that do not exist yet are proposals.

**What it is for:** a reason to come back, for those who want one. Whoever just wants a quick match notices nothing: no sign-in before playing, no message during a match, no extra click between two matches.

**Settled by Simon**

- **Levels open up the loadout, kills with a weapon earn its camos, prestige is for showing off.**
  - A strong start: one good weapon of each kind, frag and flash, a streak for each step. One can win with that from the first match.
  - Something new at almost every level, everything open by about level 20. It plays differently and is not stronger.
  - Levels 20 to 50 and prestige give looks only: skins, emblems, poses.
  - The host can switch on "Everything unlocked" in the lobby.
- Matches against bots give half the XP, the shooting range gives none.
- After level 50 one can start again at level 1 with a prestige emblem and keeps everything, the open loadout too.
- Level-up, unlocks and prestige get animations with great effort: they are the reward.
- The account page is the one place for level, statistics, medals, skins, player card and friends.
- Each prestige has an emblem of its own, more elaborate every time. It stands beside the name on the account page, in the lobby and on the scoreboard.
- There is a friends list, but no leaderboard.
- **Not wanted:** challenges, leaderboards, real money. Shop, loot boxes, currency and attachments are only [loose ideas](#loose-ideas), nothing here prepares for them.

**Guest and account,** settled by Simon

| Guest                                                                                                                              | Needs an account                                          |
| ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| every mode, map and room, XP and levels, unlocking the loadout, all of it saved in the browser and moved over at the first sign-in | friends, skins, the player card, all statistics, prestige |

What is locked is seen in its place with a small lock and one line, and the button to sign in. No window asks for it by itself. Kills for camos are counted for a guest too, so the first sign-in gives them at once.

**How it becomes one piece with the game**

- It uses what is there: XP are the `POINTS` (`src/game/points.js`) and `MEDALS` (`src/game/medals.js`) of the match, no second system of points. Tables decide (ranks, skins, card parts), as everywhere else.
- No menu of its own beside the others: skins are chosen on the weapon's page in the loadout, the soldier and the card where name and colour are chosen, XP appear beside the podium. The only new page is the account. All of them with `seg()`, `sound.ui()` and the look from the guide, chapter 16.
- Skins and armour follow "Models" in [CLAUDE.md](CLAUDE.md). Own side blue, other side red, and the shape of a soldier stay as easy to read as without them.
- A match never waits for the database, and nothing is sent to it during one.

#### Set up by Simon (Supabase, free plan)

- Project `https://ovfshohdtigctkalrxnd.supabase.co`, region Ireland. Publishable key, public by design: `sb_publishable_Wf8hsxIzrmhQZN1GzEU-RQ_oj0Nlh03`.
- Google is the only sign-in, e-mail is switched off.
- **Never in the repository, which is public:** the client secret of Google, the database password, the `service_role` key. Simon has them; what a workflow needs is a secret of the repository.
- **To check first in package 1:** a full sign-in from start to end, the Site URL and the list of allowed addresses (`https://simonoberhofer.github.io/trigger-impact/`), whether the Google app is published and not only open to test users, and whether the GitHub integration is active.
- **A folder `supabase/` on `main` is live:** with the integration active, every push applies new files in `supabase/migrations/` to the real database. So the folder comes with package 1 and not before. A migration that has been pushed is never edited, a correction is a further one, and each is tried on a local database first.
- **Limits of the free plan:** 500 MB of data, 5 GB of traffic a month, no backups, and a pause after about a week with little use. Simon gets an e-mail before that and wakes it up in the dashboard, the data stays.

#### Package 1: account and saving

- [ ] **Account button** on the front page: name, level and emblem, or "Sign in" for a guest. It leads to the account page, which has sign-in, sign-out and saving in this package and gets its other parts with the next ones.
- [ ] **Sign in with Google** in the menu, never needed for playing.
  - Redirect with PKCE: it comes back with `?code=` in the address and leaves the part behind `#` to the room code (`src/room.js`). Two traps: the redirect reloads the page, so it is offered only outside a room, and an invitation in the address is noted before leaving (`tab` in `src/storage.js`) and used after coming back. `?code=` is read before anything calls `clearAddress()`, which removes it.
  - Only on the website. The file on a disk, the dev build and the tests have no button and never call the database; tests get an answer made up by the test.
  - One module for everything that talks to Supabase (`src/account.js`). Signing in and refreshing by the official `@supabase/auth-js`, the rest by `fetch`. Compare the size of `dist/impact.html` before and after.
- [ ] **What follows the player:** name, colour, the five loadouts, keys, sensitivity and habits. What belongs to the computer stays there: quality, frame rate, full screen, volume, size of the minimap. One list beside `DEFAULTS` in `src/settings.js` says which is which. `localStorage` stays the copy the game reads, the later change wins, and what comes from the database goes through `settingsFrom()` like what comes from storage.
- [ ] **Tables**, each with row level security, so that everybody reads only their own rows:

  | Table      | Holds                                                                        |
  | ---------- | ---------------------------------------------------------------------------- |
  | `profiles` | name, colour, settings, XP, prestige, chosen skins and card                  |
  | `weapons`  | per weapon: kills, headshots                                                 |
  | `modes`    | per mode: matches, wins, kills, deaths, time                                 |
  | `matches`  | the last 50 of each player: mode, map, result, own numbers. No other players |

  Rights are given one by one, by default nobody has any. Players may write name, colour, settings and what they have chosen, all of it by functions that check it. XP and counts are only written by `report_match()`.

- [ ] **`report_match()`**: the browser sends what happened (points, kills, medals, result, seconds), never XP. The database works out the XP, with a limit per minute of play and no more play than time has passed. Each match has an id made by the browser, so one that is sent twice counts once.
  - Somebody can still invent plausible matches, because the match runs on the computers of the players. That is accepted: only choice and looks can be won with it, nothing stronger, and nobody is compared with anybody.
- [ ] **One queue for guests, bad lines and a paused database:** a finished match goes into a list in `localStorage` and is sent when there is an account and an answer. So a guest's progress moves over at the first sign-in by sending the list, and nothing is lost when Supabase does not answer.
- [ ] **Delete account** (with everything in the tables, after a second click) and **sign out** on the account page, and a short privacy page on the website: what is stored, where, what for, how to delete it. Only the id of the Google account is used; address and name from Google stay in the sign-in table of Supabase, the game neither shows nor copies them, and the page says so.
- [ ] **Backup** once a week by a workflow, encrypted before it is stored, because anybody can load the files of a public repository's workflows. The key to open it is only with Simon. Try once whether it can be restored.
- [ ] **Tests:** one player cannot read or write the rows of another, `report_match()` refuses what is impossible and counts nothing twice, and the game starts and plays with the database out of reach.

#### Package 2: XP, levels, unlocking and statistics

- [ ] **XP** = the points of the match, plus something for playing to the end and for winning. Half without another human in the match, none on the shooting range (`practice`). Whoever leaves early keeps the points without the bonus.
- [ ] **50 levels**, quick at first, level 50 after roughly 150 matches. Measure first what a match gives in every mode, then draw the curve, so that no mode is the best one for collecting. Curve and bonus stand in one table in the code; the database has the same numbers, and a test compares the two.
- [ ] **Unlocking the loadout:** a `level` for each entry that `PARTS` (`src/game/loadout.js`) offers. Menu, checks and the announcement after a match follow from it, and a new weapon only needs its number.
  - Everybody starts with the parts of `DEFAULT_LOADOUT` (`src/weapons/data.js`): M4A1, Remington 870, frag, sticky bomb, UAV, Airstrike, Attack Drone, and the perks and the wildcard in it, a mix of all colours. The other 31 parts are spread over levels 2 to 20, so that weapon, grenade, streak and perk take turns and a different way to play comes early (a submachine gun, the sniper rifle).
  - **Perks and wildcards are unlocked by the level too** (Simon). The last perk of a colour also opens its bonus, so space the three colours out: one is complete early, about level 6, the others by about 12 and 18. Everything stays open for everybody until this package is built.
  - The five loadouts from `KITS` use weapons and perks that are locked at first. They get others, and a loadout with a locked part plays the starting one in its place until it is open. What the player had chosen is not deleted.
  - In the loadout page a locked part stays visible, with its level. It can be looked at up close and tried on the shooting range.
  - **"Everything unlocked"** is a switch in the lobby and part of `cfg`, so guests of the room see it. With the [custom match rules](#custom-match-rules) it is a line of their table. Gun Game, the shooting range, what lies on the map and the bots do not care about levels.
  - The host cannot check a level. It is a rule among friends and not a protection.
  - Everybody who plays already starts at level 1 as well.
- [ ] **Prestige:** a button on the account page at level 50, never by itself.
- [ ] **Emblems of prestige:** one for each time, ten to begin with, each richer than the last, so that one sees from afar how far somebody has come. Drawn in code like the medals (`src/ui/emblems.js`), of the same metal, but a family of its own that nobody takes for a medal. Beside the name on the account button, the account page, in the lobby and on the scoreboard; it has to be clear at 16 px and beautiful at 300. Simon sees all of them in one picture before they go in.
- [ ] **Counting:** every machine sees the events, so each counts for its own player: kills by weapon, headshots, medals, with one more listener beside `COUNT` in `src/game/awards.js`, which only runs on the host. Shots and hits for the accuracy are in `Player.shots` and `hits`, only on the machine of the player (`src/local/gunplay.js`). It has to survive a change of host and a reload.
- [ ] **After a match:** beside the podium (`src/ui/finish.js`) a bar fills up. It comes with the awards and never delays the next match. Nothing about XP during the match.
- [ ] **Animations of level-up, unlock and prestige**, a piece of work of its own and not a line at the end:
  - Three steps that grow: the bar fills and counts up by where the XP came from, a level-up strikes, prestige is the biggest moment outside a match and has the screen for itself.
  - From the language that is there: the badge comes down like a medal with a shine over the metal (`src/ui/medals.js`, `src/ui/emblems.js`), headlines break and form out of splinters (`src/ui/shards.js`), slanted cuts, the width of the font. Movement by the rules of [docs/animation.md](docs/animation.md): getting ready, the thing itself, following through, nothing stops dead.
  - What was unlocked is shown as it is: the real weapon, later in its new skin, turns on the stage of the menu (`src/ui/stage.js`), with one button to put it into the loadout.
  - Several level-ups in one match become one movement, any key skips it, and what was missed because the next match began waits on the account page.
  - Every step has a sound that lands with the picture. First free recordings, else a line under [Sounds for ChatGPT](#sounds-for-chatgpt).
  - Pictures of every step for Simon before the package is called done.
- [ ] **Account page:** everything about oneself in one place, with tabs like the loadout: overview (name, emblem, level, what comes next), statistics (K/D, wins, accuracy, favourite weapon, best match, by weapon and mode), medals. The collection of skins comes with package 3 (what one has, what is missing and how to get it; a click leads to the weapon in the loadout, where it is put on), the card with package 4, friends with package 5. A guest sees the overview, the rest is locked.
- [ ] **Level in the lobby and on the scoreboard**, small beside the name; bots have none.

#### Package 3: weapon skins

- [ ] **Earned with the weapon:** simple camos at 25, 75 and 150 kills, a special one for headshots, then Gold. The knife has tasks of its own. Gold on all weapons unlocks one moving top skin for every weapon.
- [ ] **Earned by level,** between 20 and 50, when the loadout is open: about 12 more, for example carbon, worn steel, desert, neon.
- [ ] **How a skin is made:** a line in a table `SKINS` (`src/weapons/skins.js`): colours, pattern, roughness, wear. It replaces only the main colour of a weapon (polymer, wood); `dark`, `steel`, brass, markings and glass stay, so the weapon remains the same thing in another finish, with the same worn edges.
  - Pattern as one more kind of `wearMat()` (`src/weapons/materials.js`), its numbers as uniforms: all skins then share one shader, which `Stock` (`src/stock.js`) makes ready at the start like the others.
  - `weaponModel(id, ownGlow)` (`src/weapons/models.js`) gives out copies that share geometry; a skin only changes the material of a copy. Each model says which of its materials is the main colour.
  - A skin does not glow with a whole face (rule 4 under "Models"). The neon one has thin lines, the top skin moves its pattern and its shine, not its light.
- [ ] **Everyone sees them:** first person, soldiers, killcam, Play of the Game, podium, lobby, loadout. The choice travels with the loadout in `hello` and `pub()`; whoever receives it checks that the skin exists, an unknown one is the plain weapon. Only the database knows whether it was earned.
- [ ] **Bots** carry plain weapons, so a skin always means a person has earned it.
- [ ] **Check:** every skin on every weapon in one picture, `test/solid.mjs`, frame time with twelve different skins.

#### Package 4: soldier and player card

- [ ] **Soldier:** helmets, visors, patterns of the armour, poses for the podium, unlocked by levels and medals. Parts are built with `Build` and fitted in `src/avatar/body.js`; the size of head and body for hits stays the same whatever is worn. No part in the blue or red of the sides (`SIDES`).
- [ ] **Card:** emblem, title and level, for example "Headhunter" for 100 headshots. Emblems are drawn like the medals (`src/ui/emblems.js`).
- [ ] **Where it shows:** lobby, killcam and Play of the Game (`src/ui/frame.js`), where the name stands already. Not during the fight.

#### Package 5: friends

- [ ] **Friends list** as a tab of the account page: name, card, level, and whether somebody is in a room one can join. One click joins, instead of sending a link. The link stays for everybody else.
- [ ] **Adding:** by a short friend code on the account page, or from the lobby and the scoreboard for people one has just played with. The other side has to accept. Removing somebody works at once and for both.
- [ ] **No comparison:** no ranks, no order by level or K/D. Those who are there come first, then by name.
- [ ] **What friends see** comes from one function in the database and is only name, colour, card, level and an open room, nothing else from `profiles`. The code of a room is a way in, so only accepted friends get it, and a switch in the settings turns it off.
- [ ] **Being there** is written when a room opens, fills up or closes, and runs out by itself if a browser just disappears. Not during a fight.

#### Open questions, to be asked when the package begins

- Package 1: volume and size of the minimap stay on the computer. Right for Simon?
- Package 2: is "Everything unlocked" on or off when a room opens? Proposal: off, and the room remembers it.
- Package 2: do matches with [custom rules](#custom-match-rules) give XP? Proposal: yes, like any other, the limit per minute holds there too.
- Package 3: do kills of bots count fully for the camos, or half like the XP? Proposal: half.
- Package 3: the RPG is only found in a match. Does "Gold on all weapons" include it? Proposal: no.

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
- [ ] **More perks and wildcards:** the nine there are were picked by Simon, more only when he asks for them.
- [ ] 🗺️ **More streaks** (9 so far)
  - The steps at 3, 6 and 9 kills stay, humans reach the big ones too.
  - Ideas by Simon, **only written down, not to be built yet:**
    - **Heavy plates:** more plates than four until death. Nearly there: a streak that raises `plates` in `p.traits` for this life. Rules, health bar and bots go by that number; `pop` in `src/ui/vitals.js` has room for eight. A model on the vest should show it, so that others know why somebody stands so long. Fits 6 kills, two plates more that are on at once.
    - **Hand cannon:** a special weapon out of a streak that kills with one hit anywhere, with a single magazine of about five and no more. The weapon is a line in `WEAPONS` with a slot like the RPG-7, `STREAKS` puts it into the hand. It lives from its feeling: a line of its own in `FEEL` (slow, a hard kick, a long tail, smoke), a heavy recording for the shot, and a sound for others that says from afar what is coming. The Python must not look like its little brother. Fits 9 kills.
    - **Cruise missile:** steered by hand, the camera follows it into the map. **Realistic, about as much work as the drone:** the machine of the caller flies it like every projectile, position and direction go to the others about 20 times a second like those of a gadget, `FlightCam` already follows things in the air and `strikeSpot()` knows where the sky is open. To solve: the maps are only built to be seen from the ground, so it starts high and steep and is short (4 to 6 s); the own soldier stands there defenceless meanwhile, which is its price; maps with a roof need a way in or do not get it (`airspace()`); it can be shot down or at least be heard. It would be a fourth choice at 9 kills.

### Modes

- [ ] **1 against 1 tournament:** everybody in the lobby plays short duels, the others watch, until one is left

### During the match

- [ ] **Better bots**, for example with character: one camps, one rushes, one keeps throwing grenades
- [ ] **Dynamic music:** when it gets close at the end, the music picks up

### Balancing

- [ ] **Balancing**, important. Simon says when; change nothing before that. All in all it is already quite good.
  - [ ] Bots on Normal sometimes kill with one shot. Still to find out with what, for example AWM, grenades, M79 or RPG. Bots throw and fire explosives only in some fights (`KEEN` in `src/botarm.js`).
    - Only read from `src/weapons/data.js`, not checked in the game: with 100 health and four plates one hit is enough from the AWM in the head (300), RPG (290), Fusion Rifle with all seven bolts (252), stab in the back (250), direct hit of the M79 (80 + 130) or a close frag grenade (205).

### Code and engine

- [ ] **Keep an eye on performance**, above all with new effects, without lowering the quality. First look for what can be faster without a visible difference.

### Later

- [ ] **Relay server for multiplayer:** joining can fail in strict networks, a relay would solve it. Can wait, says Simon.

## Sounds for ChatGPT

Sounds without a good free recording. Each gets a line with purpose, length and finished prompt. Simon makes them, Claude builds them in.

| Purpose                                                                                | Length | Prompt                                                                                                                                                                                                                                                                                     |
| -------------------------------------------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Intro of the Play of the Game, the player stands in the picture. So far a deep whoosh. | 3.4 s  | An epic sports broadcast sting of exactly 3.4 seconds, one heavy low drum hit with a tight brass and synth stab, a second lighter hit after 1.6 seconds, then a rising airy swell that ends in a clean cut, powerful and confident, modern shooter game, no voice, no melody, no long tail |

## Loose ideas

Collected, nothing decided.

- **Far at the back, only vague ideas by Simon** for some time after [accounts, levels and skins](#accounts-levels-and-skins), never with real money:
  - A currency that one earns by playing
  - A shop where it buys skins and other looks
  - Loot boxes, opened with a big animation
  - Attachments for weapons. To think about then: they may make a weapon different, but not stronger ([CLAUDE.md](CLAUDE.md#what-the-game-is))
- 🗺️ **Special gadgets on a key of their own**, like in Call of Duty: one place in the loadout for a gadget that recharges after a while, the way the grenade does.
  - By Simon:
    - Mine: on doors or on the ground, beeps shortly before it goes off
  - By Claude:
    - C4: throw it and set it off yourself, also on walls
    - Mobile cover: a small shield wall that lasts a few seconds
    - Trophy system: stops grenades and rockets that fly in
    - Grappling hook: pulls you quickly to edges and roofs (a lot of fun, but the hardest to make fair)
    - Heartbeat sensor: shows enemies close to you for a moment
    - Decoy: makes the noise of shots and shows up on the radar
    - Portable jump pad: put it down and the whole team can jump

## Proposals by Claude

### Graphics, next steps

- **Check on real machines:** frame rate on Overgrowth, Citadel, Northwatch, Highvale and Library for Simon and his friends (counter in the settings). If a map is too slow, fewer leaves first.
- **Measured on Simon's machine (RTX 3090, 2560 × 1440, High):** a frame of the empty map takes 1.0 to 1.4 ms, thin ornaments cost nothing measurable, all plants together 13 % at most (Mill). Simon wants to keep every detail. If it stutters for friends: half the plants on Medium and Low, that gains roughly a tenth.
- **Still open:** local reflections on metal and water, so far they only reflect the sky.
- **Left out on purpose:** ray tracing, motion blur, strong depth of field, and TAA because it blurs enemies that move. SSAO neither, the contact shadows from `src/space.js` look similar and cost less.

### From the critique of the game

- **Phone:** the menu overlaps and there are no touch controls.

### Around the game

- **Settings for everybody:** colours for the colour-blind, a crosshair of one's own. Less camera shake is already in the settings.
