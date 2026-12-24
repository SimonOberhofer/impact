// node test/feel.mjs   screenshots of hit, headshot, kill and scope feedback in the real game, clock stepped by hand
import { open, run, solo } from './_page.mjs';
const { b, p } = await open({ settings: { quality: 'medium', pri: 'python', spe: 'awm', map: 'citadel' }, init: () => (window.Worker = undefined) });
await solo(p);
const shot = async n => {
  await p.waitForTimeout(260);
  await p.screenshot({ path: `/tmp/f_${n}.jpg`, type: 'jpeg', quality: 88 });
};
await run(p, 0.6, '', 0);
await p.evaluate(() => {
  NG.R.vmScene.children.forEach(c => {
    if (c !== NG.vm.root && c.type === 'Group') c.visible = false;
  });
});
// one still target 9 m ahead, everyone else parked
const setup = d =>
  p.evaluate(d => {
    const G = NG.game,
      L = NG.local,
      m = L.mv;
    const bots = [...G.players.values()].filter(q => q.bot);
    window.T = bots[0];
    for (const q of bots) {
      q.brain.update = () => {};
      q.safe = 0;
      if (!q.alive) G.spawn(q);
      q.safe = 0;
      q.hp = q.sh = 100;
      q.s.v.set(0, 0, 0);
      q.s.p.set(-29, 2.5, 0);
      q.brain.mv.pos.copy(q.s.p);
    }
    G.me.safe = 1e9;
    m.reset(m.pos.clone().set(10, 0.05, 6), Math.PI / 2);
    T.s.p.set(10 - d, 0.02, 6);
    T.brain.mv.pos.copy(T.s.p);
    T.s.yaw = -Math.PI / 2;
    L.yaw = Math.PI / 2;
    L.pitch = 0;
  }, d);
const aim = h =>
  `const L=NG.local,o=NG.R.camera.position,q=window.T;L.yaw=Math.atan2(-(q.s.p.x-o.x),-(q.s.p.z-o.z));L.pitch=Math.atan2(q.s.p.y+${h}-o.y,Math.hypot(q.s.p.x-o.x,q.s.p.z-o.z))-L.rec[0];`;
await setup(9);
await run(p, 0.5, aim(1.1));
await run(p, 1 / 60, aim(1.1) + `NG.input.edge.add('M0')`);
await run(p, 3 / 60, aim(1.1));
await shot('body');
await run(p, 0.5, aim(1.66), 0);
await run(p, 1 / 60, aim(1.66) + `NG.input.edge.add('M0')`);
await run(p, 3 / 60, aim(1.66));
await shot('crit');
await run(p, 0.45, aim(1.66), 0);
await run(p, 1 / 60, aim(1.66) + `NG.input.edge.add('M0')`);
await run(p, 4 / 60);
await shot('kill0');
await run(p, 0.2);
await shot('kill1');
await run(p, 0.8);
await shot('kill2');
console.log(
  JSON.stringify(
    await p.evaluate(() => ({
      k: NG.game.me.k,
      over: NG.local.quickT - NG.local.t,
      quick: NG.local.quick,
      sup: NG.local.sup,
      pt: document.getElementById('points').innerText
    }))
  )
);
// second kill while the first badge is still up, empty the gun, watch the empty reload at overcharge speed
await run(p, 1, aim(1.1), 0);
await setup(26);
await run(p, 0.1, '', 0);
await p.evaluate(() => {
  NG.input.edge.add('Digit2');
});
await run(p, 0.9, aim(1.4), 0);
await p.evaluate(() => {
  NG.input.mb[2] = 1;
});
await run(p, 0.7, aim(1.66));
await shot('scope');
await run(p, 0.12, aim(1.4) + `NG.local.yaw+=i*.012`);
await shot('scopemove');
await run(p, 0.4, aim(1.66), 0);
await run(p, 1 / 60, aim(1.66) + `NG.input.edge.add('M0')`);
await run(p, 5 / 60);
await shot('scopekill');
await p.evaluate(() => {
  NG.input.mb[2] = 0;
});
await run(p, 0.5);
await shot('bolt');
await run(p, 3, '', 0);
// enemy sniper glint
await setup(24);
await p.evaluate(() => {
  T.s.weapon = 'awm';
  T.s.ads = true;
  T.brain.update = function () {};
  T.s.pitch = 0;
});
await run(p, 0.4, aim(1.3) + `T.s.ads=true;T.s.weapon='awm';T.s.yaw=-Math.PI/2`);
await shot('glint');
console.log(await p.evaluate(() => NG.game.me.k));
await b.close();
process.exit(p.errors.length ? 1 : 0);
