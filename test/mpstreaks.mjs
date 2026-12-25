// node test/mpstreaks.mjs [broker]   a guest earns streaks and uses them, everybody sees the same, the switch in the lobby (servers as in mp.mjs)
import { ok } from './_page.mjs';
import { chooseMap, closeAll, enter, host, join } from './_room.mjs';
const [H, C, D] = await Promise.all([join('Hostine'), join('Clemens'), join('Dora')]);
const code = await host(H);
await enter(C, code);
await C.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
// clicked by script, the tiny window hides part of the lobby
const click = s => H.evaluate(s => document.querySelector(s).click(), s);
const lit = p => p.evaluate(() => document.querySelector('[data-k=streaks].on')?.textContent.trim());
ok((await lit(H)) === 'On' && (await lit(C)) === 'On', 'streaks are on in a new room');
await click('[data-k=streaks][data-v="0"]');
await C.waitForFunction(() => NG.game.cfg.streaks === false, null, { timeout: 5000 });
ok((await lit(H)) === 'Off' && (await lit(C)) === 'Off', 'the host turns them off, the guest sees it');
await chooseMap(H, 'depot');
await click('#bStart');
const playing = p => p.waitForFunction(() => NG.game.phase === 'play' && !NG.game.wait && NG.game.me?.alive, null, { timeout: 25000 });
await Promise.all([H, C].map(playing));
const plates = () => C.evaluate(() => ['st0', 'st1', 'st2'].filter(i => document.getElementById(i).checkVisibility()).length);
ok((await C.evaluate(() => NG.game.me.str.length)) === 0 && (await plates()) === 0, 'a match without them: nothing to earn, nothing on the screen');

// ---------- the same match with streaks
const id = await C.evaluate(() => NG.game.myId);
await H.evaluate(id => {
  const G = NG.game;
  G.cfg = { ...G.cfg, streaks: true };
  G.emit({ k: 'cfg', cfg: G.cfg });
  for (const q of G.players.values()) if (q.brain) q.brain.update = () => {};
  const c = G.players.get(id);
  G.kill(c, null, 'fall', false);
  c.respawnAt = 0;
}, id);
await C.evaluate(() => NG.game.req({ k: 'load', pri: 'm4', spe: 'awm', s1: 'uav', s2: 'crate', s3: 'sentry' }));
await H.evaluate(id => NG.game.spawn(NG.game.players.get(id)), id);
await C.waitForFunction(() => NG.game.me.alive && NG.game.me.str.length === 3, null, { timeout: 9000 });
await C.waitForTimeout(300);
ok((await plates()) === 3, 'three plates in the next life');
const kill = n =>
  H.evaluate(
    ([id, n]) => {
      const G = NG.game,
        c = G.players.get(id);
      for (let i = 0; i < n; i++) {
        const q = G.roster.find(q => q.bot && q.alive) || G.roster.find(q => q.bot);
        if (!q.alive) G.spawn(q);
        c.score = 0;
        c.safe = 1e9;
        G.kill(q, c, 'm4', false);
      }
    },
    [id, n]
  );
await kill(3);
await C.waitForFunction(() => NG.game.me.got[0] === 'uav', null, { timeout: 5000 })
  .then(() => ok(1, 'three kills bring the guest its UAV'))
  .catch(() => ok(0, 'three kills bring the guest its UAV'));
await C.evaluate(() => NG.input.edge.add('Digit4'));
await H.waitForFunction(id => NG.game.players.get(id).av?.action.arm.held === 'phone', id, { timeout: 1500 })
  .then(() => ok(1, 'the host sees the phone in the hand of the guest'))
  .catch(() => ok(0, 'the host sees the phone in the hand of the guest'));
await C.waitForFunction(() => !NG.local.calling, null, { timeout: 3000 });
await C.waitForTimeout(300);
ok((await C.evaluate(() => NG.game.radarOf(NG.game.me))) === 'uav' && (await C.evaluate(() => !NG.game.me.got[0])), 'and the key uses it');
ok(await H.evaluate(id => NG.game.radarOf(NG.game.players.get(id)) === 'uav' && !NG.game.players.get(id).got[0], id), 'the host agrees');
await kill(6);
await C.waitForFunction(() => NG.game.me.got[2] === 'sentry', null, { timeout: 5000 });
// somewhere with room in front
await C.evaluate(() => {
  const { game: G, local: L } = NG;
  for (const { p } of G.world.map.spawns)
    for (let a = 0; a < 6.28; a += 0.3)
      if (G.standAt(p, a)) {
        L.mv.reset(p.clone(), a);
        L.yaw = a;
        return;
      }
});
await C.waitForTimeout(600);
await C.evaluate(() => NG.input.edge.add('Digit6'));
await C.waitForTimeout(1800);
const sentry = p => p.evaluate(() => [...NG.game.gadgets.values()].map(g => [g.id, g.y, g.owner.name, ...g.s.p.toArray().map(Math.round)]).join());
const [a, b] = [await sentry(H), await sentry(C)];
ok(a === b && /sentry,Clemens/.test(a), `a sentry of the guest stands at the same place for both: ${a} / ${b}`);
await enter(D, code);
await playing(D);
ok((await sentry(D)) === a, 'and for somebody who comes later');
// it shoots the host, the guest sees that
await H.evaluate(() => {
  const { game: G, local: L } = NG,
    g = [...G.gadgets.values()][0];
  let best = null,
    most = 0;
  for (let r = 0; r < 6.28; r += 0.2)
    for (const d of [3, 5, 8]) {
      const p = g.s.p.clone();
      p.x += Math.sin(r) * d;
      p.z += Math.cos(r) * d;
      p.y += 0.3;
      if (d > most && G.world.col.los(g.eye(), p.clone().setY(p.y + 1.2)) && !G.world.col.ray(p.clone().setY(p.y + 1.6), p.clone().set(0, 1, 0), 0.5))
        [best, most] = [p, d];
    }
  L.mv.reset(best, 0);
  G.me.safe = 0;
  g.left = 60;
});
await H.waitForFunction(() => !NG.game.me.alive, null, { timeout: 12000 })
  .then(() => ok(1, 'it kills the host'))
  .catch(() => ok(0, 'it kills the host'));
// the guest shoots nothing of its own, the late one takes it down
const gid = +a.split(',')[0];
await D.evaluate(i => {
  for (let n = 0; n < 5; n++) NG.game.req({ k: 'hit', t: i, d: 200, c: 0, w: 'm4', q: [0, 0, 1] });
}, gid);
await C.waitForFunction(() => !NG.game.gadgets.size, null, { timeout: 5000 })
  .then(() => ok(1, 'somebody else shoots it down, gone for everybody'))
  .catch(() => ok(0, 'somebody else shoots it down, gone for everybody'));
ok(
  [H, C, D].every(p => !p.errors.length),
  'no errors ' + [H, C, D].flatMap(p => p.errors).join(' ')
);
await closeAll();
process.exit();
