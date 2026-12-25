# TRIGGER//IMPACT

Fast arena shooter in the browser, up to eight players, bots, no game server. Plain JavaScript (ES modules) with three.js, bundled by esbuild into one HTML file.
Simon decides, his friends test. He writes German, so answers and `TODO.md` are German; code, comments, commits and everything in the game are English.

- What is where, how to build, every test: [README.md](README.md). Open work, ideas and the handover between packages: [TODO.md](TODO.md) and nowhere else.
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

## Sounds

1. Real recordings that are free to use, best CC0. Name the source in a comment.
2. If there is nothing good: leave the sound out and add a line under "Sounds für ChatGPT" in `TODO.md`. Simon makes those.
3. Never settle for a poor synthetic sound.

## No-gos

- Nothing copied from Call of Duty or other games: no graphics, sounds or names. Inspiration is fine.
- No work on controllers, no tutorials or hints for beginners.
- No names, room codes or addresses in logs or reports.
- No effect without a look at the frame rate, and no loss of quality for speed without asking.
