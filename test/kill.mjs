// node test/kill.mjs   the rhythm of shooting and killing: handling times, one flash per bullet, the blink before a soldier falls apart, recoil that repeats
import { open, ok, run, solo } from './_page.mjs';
import { reloadTime } from '../src/weapons/clips.js';
import { fallOf } from '../src/weapons/feel.js';
const { b, p } = await open({ w: 320, h: 180, settings: { pri: 'ak', spe: 'awm', map: 'depot', bots: 2 }, init: () => (window.Worker = undefined) });
await solo(p);
await run(p, 0.5, 'NG.game.wait=0', false);
const r = await p.evaluate(fall => {
  const { game: G, local: L, input: I, fx, vm, world: W, R } = NG,
    out = {},
    step = (dt = 1 / 60) => {
      W.update(dt);
      NG.step(dt, true);
      fx.update(dt);
    },
    wait = s => {
      for (let i = 0; i < Math.round(s * 60); i++) step();
    },
    foe = [...G.players.values()].find(q => q.bot);
  for (const q of G.players.values()) if (q.bot) q.brain.update = () => {};
  G.wait = 0;
  if (!G.me.alive) G.spawn(G.me);
  G.me.safe = 1e9;
  L.pitch = 0.6; // into the sky
  wait(1.5);

  // how long after pressing the key the next weapon shoots, and how long an empty magazine takes
  I.edge.add('Digit2');
  step();
  const mag = L.it.mag;
  let t = 0;
  while (L.it.mag === mag && t < 3) {
    I.edge.add('M0');
    step();
    t += 1 / 60;
  }
  out.swap = [t, L.w.equip];
  I.edge.add('Digit1');
  wait(1.5);
  L.it.mag = 0;
  t = 0;
  while (L.it.mag === 0 && t < 5) {
    step();
    t += 1 / 60;
  }
  while (vm.busy && t < 5) {
    step();
    t += 1 / 60;
  }
  out.reload = t;

  // the same burst twice: the way of the muzzle, without the chance in it
  const chance = Math.random,
    burst = seed => {
      Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      wait(1.5);
      const way = [];
      I.mb[0] = 1;
      for (let i = 0; i < 70; i++) {
        step();
        way.push(L.rec[1] * 57.3);
      }
      I.mb[0] = 0;
      L.it.mag = 30;
      return way;
    },
    [a, c] = [burst(11), burst(977)],
    mean = f => a.reduce((n, _, i) => n + f(i), 0) / a.length;
  out.same = mean(i => a[i] * c[i]) / Math.sqrt(mean(i => a[i] ** 2) * mean(i => c[i] ** 2));
  out.wide = Math.max(...a.map(Math.abs));
  // and the barrel smokes after it
  fx.clear();
  step(1 / 60);
  wait(0.4);
  out.smoke = fx.p.filter(q => q.on && q.k === 4).length;
  Math.random = chance;
  wait(3);
  fx.clear();
  wait(0.3);
  out.cold = fx.p.filter(q => q.on && q.k === 4).length;

  // one flash per bullet, also for the fastest weapon
  foe.alive || G.spawn(foe);
  foe.s.p.copy(L.mv.pos).add({ x: 0, y: 0, z: -6 });
  step();
  const glow = () => foe.av.u.fl.value.r + foe.av.u.fl.value.g + foe.av.u.fl.value.b;
  foe.av.hit(false, false, L.dir(), 15);
  out.flash = [glow()];
  for (let i = 0; i < 5; i++) foe.av.update(0.075 / 5, foe.s);
  out.flash.push(glow());

  // the blink before the pieces fly, longer for a headshot
  out.still = [false, true].map(crit => {
    foe.av.revive();
    foe.av.update(1 / 240, foe.s);
    foe.av.shatter(L.dir(), fall, { at: foe.s.p.clone().setY(foe.s.p.y + 1.2), crit, world: W.col, fx });
    const from = foe.av.debris.L.map(d => d.p.clone());
    let n = 0;
    while (n < 60 && foe.av.debris.L.every((d, i) => d.p.distanceTo(from[i]) < 1e-6)) {
      foe.av.update(1 / 240, foe.s);
      n++;
    }
    return (n - 1) / 240;
  });
  foe.av.revive();

  // a second kill right after the first is felt more
  const punch = run => {
    L.fovK.reset();
    L.shake = 0;
    L.killFeel(false, run);
    const s = [L.shake, Math.abs(L.fovK.v)];
    wait(1);
    return s;
  };
  out.run = [punch(0), punch(3)];
  return out;
}, fallOf('ak'));
ok(r.swap[0] > r.swap[1] * 0.75 && r.swap[0] < r.swap[1], `the next weapon shoots ${r.swap[0].toFixed(2)} s after the key`);
ok(Math.abs(r.reload - reloadTime('ak')) < 0.3, `an empty AK-47 is ready again after ${r.reload.toFixed(2)} s`);
ok(r.same > 0.6 && r.wide < 1.6, `recoil sways the same way every time (${r.same.toFixed(2)}), ${r.wide.toFixed(2)} degrees at most`);
ok(r.smoke > 3 && r.cold === 0, `the barrel smokes after a long burst (${r.smoke}) and cools down (${r.cold})`);
ok(r.flash[0] > 0.8 && r.flash[1] < r.flash[0] * 0.1, `a hit flashes at once and is gone before the next one: ${r.flash.map(x => x.toFixed(2))}`);
ok(
  r.still[0] > 0.03 && r.still[1] > r.still[0] + 0.02 && r.still[1] < 0.1,
  `a soldier stands still for ${r.still.map(x => Math.round(x * 1000))} ms before falling apart`
);
ok(r.run[1][0] > r.run[0][0] * 1.2 && r.run[1][1] > r.run[0][1] * 1.2, 'kills in a row are felt more and more');
await b.close();
if (p.errors.length) process.exitCode = 1;
