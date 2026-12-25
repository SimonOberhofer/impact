// node test/mpknife.mjs <broker>   a guest slashes and stabs the host in the back, over WebRTC
import { ok } from './_page.mjs';
import { chooseMap, closeAll, enter, host, join } from './_room.mjs';
const [H, C] = await Promise.all([join('Hostine'), join('Clemens')]);
const code = await host(H);
await enter(C, code);
await C.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
await chooseMap(H, 'depot');
await H.click('#bStart');
await C.waitForFunction(() => NG.game.phase === 'play' && NG.game.me?.alive && !NG.game.wait, null, { timeout: 30000 });
for (const p of [H, C])
  await p.evaluate(() => {
    document.getElementById('click').hidden = true;
    for (const q of NG.game.players.values()) if (q.brain) q.brain.update = () => {};
  });
const id = await C.evaluate(() => NG.game.myId);
const [at, back, yaw] = await H.evaluate(() => {
  const L = NG.local,
    { p } = NG.game.me.s,
    chest = p.clone().setY(p.y + 1.2),
    // with room behind the back: beside some spawns there is a wall
    [way, yaw] = [0, 1, 2, 3]
      .map(i => (i * Math.PI) / 2)
      .map(a => [p.clone().set(Math.sin(a), 0, Math.cos(a)), a])
      .find(([d]) => !NG.world.col.ray(chest, d, 2.5));
  window.ev = [];
  const on = NG.game.on.bind(NG.game);
  NG.game.on = e => (['slap', 'dmg', 'kill'].includes(e.k) && ev.push({ ...e }), on(e));
  L.yaw = yaw;
  NG.game.me.safe = 0;
  return [p.toArray(), way.toArray(), yaw];
});
await C.evaluate(
  ([at, back, yaw]) => {
    NG.local.mv.reset(NG.game.me.s.p.clone().set(at[0] + back[0] * 1.8, at[1] + 0.05, at[2] + back[2] * 1.8), yaw);
    NG.local.yaw = yaw;
    NG.local.pitch = -0.05;
    NG.input.edge.add('KeyF');
  },
  [at, back, yaw]
);
await C.waitForTimeout(1500);
ok(await C.evaluate(() => NG.local.id === 'knife'), 'guest holds the knife');
console.log(
  await H.evaluate(id => {
    const q = NG.game.players.get(id);
    NG.game.me.safe = 0;
    return [q.s.weapon, q.s.p.distanceTo(NG.game.me.s.p), NG.game.me.s.yaw, NG.game.me.hp + NG.game.me.sh];
  }, id)
);
await C.evaluate(yaw => {
  NG.local.yaw = yaw;
  NG.input.edge.add('M0');
}, yaw);
await C.waitForTimeout(1200);
console.log(JSON.stringify(await H.evaluate(() => ev)));
ok(
  await H.evaluate(() => ev.some(e => e.k === 'slap' && e.s === 1) && ev.some(e => e.k === 'dmg' && e.w === 'knife' && e.d === 100 && e.c)),
  'the host sees the slash and loses 100 from behind'
);
await C.evaluate(() => {
  NG.input.edge.add('M2');
});
await C.waitForTimeout(1500);
ok(await H.evaluate(() => !NG.game.me.alive && ev.some(e => e.k === 'kill' && e.w === 'knife' && e.c)), 'and the stab in the back kills');
ok(!H.errors.length && !C.errors.length, 'no errors');
await closeAll?.();
process.exit();
