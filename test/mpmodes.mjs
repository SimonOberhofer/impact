// node test/mpmodes.mjs   Zones, Gun Game and a random mode between two real browser pages, with a guest who comes late (servers as in mp.mjs)
import { ok } from './_page.mjs';
import { chooseMap, closeAll, enter, host, join } from './_room.mjs';
const [H, C, D] = await Promise.all([join('Host'), join('Guest'), join('Late')]);
const play = p => p.waitForFunction(() => NG.game.phase === 'play' && NG.game.me?.alive, null, { timeout: 15000 });
const go = p => p.evaluate(() => void (document.getElementById('click').hidden = true));
const code = await host(H);
await enter(C, code);
await C.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
await chooseMap(H, 'skyline');
await H.click('[data-k=mode][data-v=zones]');
await H.click('#bStart');
await Promise.all([play(H), play(C)]);
await Promise.all([go(H), go(C)]);
await H.evaluate(() => {
  for (const q of NG.game.players.values()) if (q.bot) q.brain.update = () => {};
});
// the guest takes a zone
const team = await C.evaluate(() => {
  const m = NG.local.mv;
  m.reset(NG.game.zones[0].p.clone(), 0);
  return NG.game.me.team;
});
await H.waitForFunction(t => NG.game.zones[0].o === t, team, { timeout: 15000 }).catch(() => 0);
await C.waitForFunction(t => NG.game.zones[0].o === t && NG.game.teamScore[t] > 0, team, { timeout: 8000 }).catch(() => 0);
const see = p => p.evaluate(() => ({ o: NG.game.zones.map(z => z.o), ts: NG.game.teamScore, me: NG.game.me?.score }));
const [h, c] = [await see(H), await see(C)];
ok(h.o[0] === team && c.o[0] === team && c.ts[team] > 0, `a guest takes a zone and both see it: ${JSON.stringify(h)} ${JSON.stringify(c)}`);
ok(c.me === 2, 'and gets the points for it');
await enter(D, code);
await play(D);
const d = await see(D);
ok(d.o[0] === team && d.ts[team] > 0, 'who comes late sees the zones as they are ' + JSON.stringify(d));
const id = await C.evaluate(() => NG.game.myId);
await H.evaluate(() => NG.game.emit({ k: 'lobby' }));
// the window is too small to reach every button by mouse
for (const q of ['[data-k=mode][data-v=gun]', '#bStart']) await H.evaluate(q => document.querySelector(q).click(), q);
await Promise.all([play(H), play(C)]);
await H.evaluate(i => {
  for (const q of NG.game.players.values()) if (q.bot) q.brain.update = () => {};
  const bot = NG.game.roster.find(q => q.bot && q.alive) || NG.game.players.get(0);
  NG.game.kill(bot, NG.game.players.get(i), 'mp5', false);
}, id);
await C.waitForFunction(() => NG.local.id === 'm4', null, { timeout: 5000 }).catch(() => 0);
ok(await C.evaluate(() => NG.local.id === 'm4' && NG.game.me.score === 1 && !NG.game.zones.length), 'the guest gets the next weapon after a kill');
// a random mode: the lobby shows what was drawn, and that is what both play
await H.evaluate(() => NG.game.emit({ k: 'lobby' }));
await H.evaluate(() => document.querySelector('[data-k=mode][data-v=""]').click());
await C.waitForFunction(() => document.querySelector('[data-k=mode].on')?.textContent === 'Random', null, { timeout: 5000 }).catch(() => 0);
const drawn = await Promise.all([H, C].map(p => p.evaluate(() => [NG.game.cfg.mode, NG.game.cfg.map].join())));
ok(drawn[0] === drawn[1], 'the guest sees what chance has picked: ' + drawn);
await H.evaluate(() => document.getElementById('bStart').click());
await Promise.all([play(H), play(C)]);
const modes = await Promise.all([H, C].map(p => p.evaluate(() => NG.game.cfg.mode)));
ok(modes[0] === modes[1] && modes[0] === drawn[0].split(',')[0] && modes[0] !== 'gun', 'both play it, and it is not the last one again: ' + modes);
await H.evaluate(() => NG.game.emit({ k: 'lobby' }));
await C.waitForFunction(() => NG.game.phase === 'lobby', null, { timeout: 5000 });
await C.waitForFunction(m => NG.game.cfg.mode !== m, modes[0], { timeout: 5000 }).catch(() => 0);
ok(await C.evaluate(m => NG.game.cfg.anyMode && NG.game.cfg.mode !== m, modes[0]), 'back in the lobby there is another one');
ok(![H, C, D].some(p => p.errors.length), 'no errors');
await closeAll();
process.exit(process.exitCode);
