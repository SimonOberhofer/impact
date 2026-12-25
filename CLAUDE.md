# TRIGGER//IMPACT

Fast arena shooter in the browser, up to twelve players, bots, no game server. Plain JavaScript (ES modules) with three.js, bundled by esbuild into one HTML file.
Simon decides, his friends test. Everything in the project is English: answers, documents, code, comments, commits and the game, also when he writes German.

- What is where, how to build, every test: [README.md](README.md). Open work, ideas and the handover between packages: [TODO.md](TODO.md) and nowhere else.
- How everything is built and why, and recipes for adding to it: [docs/guide.md](docs/guide.md). Read the chapter of a part before changing it, and correct it in the same commit.
- How a map gets its look: [docs/map-overhaul.md](docs/map-overhaul.md).

## Working

- Commit straight to `main`, no pull requests, in small steps that run. Every push goes live, that is fine while people play.
- `npm run dev` builds `dist/dev.html` for the tests, `window.NG` is the way into the running game. `npx prettier --check src test *.mjs` has to pass.
- Test features with scripts in `test/`, only the ones that fit. By hand and with pictures once after a large package. No test twice.
- When a package is done: tick it off in `TODO.md` and update the handover there.

## Conventions

- Rules come from data, not from special cases. A new weapon, material or streak has to work by its numbers, also for bots.
- Balance is in `src/weapons/data.js`. Change it only when Simon asks for it.
- Only the host decides (`src/game/host.js`); everybody else sees events (`src/game/events.js`). Whatever comes from the network is checked.
- Materials are one table, `MATERIALS` in `src/theme.js`: look, transparency, sound. `water` is never a colour, only `water()` and `fall()` make it.
- `MATS` is stored in the baked light in this order: only append, and bake maps again whose geometry or slots change (`node bake.mjs <map> 160`).
- Comments say why, in plain words. Settings are few; a new one needs a reason.

## Models

Everything that exists in the game looks as if one person had built it. The weapons set the standard; held next to the M4A1, nothing may look simpler, cleaner or more like a toy.

1. **Shape:** real things in their real size and proportions, thin parts a little thicker so they read from afar. First the big outline, then the parts that do something (hinge, latch, screw, seam, cable). Nothing that is only decoration.
2. **Edges:** no knife-sharp edge and no bare box. Everything is made with `Build` (`src/weapons/builder.js`), bevels of 1.5 mm and more show the worn edge. Round things have at least 20 sides. `node test/geometry.mjs` and `node test/floating.mjs` find flickering faces and loose pieces.
   Nothing is see-through from one side: a thing one can look into has an inside and a lid at both ends. `shell()` in `src/maps/parts.js` gives cloth and bowls a back, `node test/solid.mjs` finds what is missing.
3. **Material:** only from `MAT` (`src/weapons/materials.js`), on maps only from `MATERIALS`. One main colour per thing (olive, black, grey, tan or wood), `dark` for metal that does something, `steel` where it rubs. Red, white and brass only for small markings, cartridges and what is red in real life, like a flare.
4. **Light:** `glow` is a lamp or a thin line and says something: whose it is, or that it is on. Never a whole face. Only the Fusion Rifle, the Beam Rifle and what lies around as a goal may shine more.
5. **Once:** the same thing has one model everywhere, by `prop()` or `weaponModel()`. What belongs together shares parts: all fuzes, all crates, all screens.

## Sounds

1. Real recordings that are free to use, best CC0. Name the source in a comment.
2. If there is nothing good: leave the sound out and add a line under "Sounds for ChatGPT" in `TODO.md`. Simon makes those.
3. Never settle for a poor synthetic sound.

## No-gos

- Nothing copied from Call of Duty or other games: no graphics, sounds or names. Inspiration is fine. The names of the game modes are the exception: Simon wants the ones players know (25.12.2026).
- No work on controllers, no tutorials or hints for beginners.
- No names, room codes or addresses in logs or reports.
- No effect without a look at the frame rate, and no loss of quality for speed without asking.
