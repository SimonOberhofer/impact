// node test/mpmodes.mjs   Zones and Gun Game between two real browser pages, with a guest who comes late (servers as in mp.mjs)
import { ok } from './_page.mjs';
import { closeAll, enter, host, join } from './_room.mjs';
const [H, C, D] = await Promise.all([join('Host'), join('Guest'), join('Late')]);
const play = p => p.waitForFunction(() => NG.game.phase === 'play' && NG.game.me?.alive, null, { timeout: 15000 });
const go = p => p.evaluate(() => void (document.getElementById('click').hidden = true));
const code = await host(H);
await enter(C, code);
await C.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
await H.click('[data-k=msel][data-v=skyline]');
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
// rides on ropes are visible for the others
const id = await C.evaluate(() => NG.game.myId),
  seen = H.waitForFunction(i => NG.game.players.get(i).s.zip, id, { timeout: 8000, polling: 20 }).then(
    () => 1,
    () => 0
  );
await C.evaluate(() => {
  const m = NG.local.mv,
    r = NG.world.map.zips[0];
  m.reset(r.a.clone().setY(r.a.y - 2.45), Math.atan2(r.a.x - r.b.x, r.a.z - r.b.z));
  NG.local.yaw = m.yaw;
  m.grab(m.ropeNear());
});
ok(await seen, 'the host sees the guest on the rope');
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
ok(![H, C, D].some(p => p.errors.length), 'no errors');
await closeAll();
process.exit(process.exitCode);
