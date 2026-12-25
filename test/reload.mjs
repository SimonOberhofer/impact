// node test/reload.mjs   every weapon shoots again when its reload is over to the eye, not sooner and not later, however hard the trigger is pulled
import { ok, open, run, solo } from './_page.mjs';
import { WEAPONS, WEAPON_IDS, QUICK } from '../src/weapons/data.js';
import { reloadTime } from '../src/weapons/clips.js';
const { b, p } = await open({ w: 480, h: 270, settings: { bots: 1, map: 'depot' } });
await solo(p);
await run(p, 0.5, '', false);
const guns = WEAPON_IDS.filter(id => WEAPONS[id].mode !== 'blade');
/**
 * Seconds from the start of the reload to the first shot and to the full magazine. tap: the trigger is
 * pulled again and again from then on, else held down. cut: a punch after that many seconds */
const measure = (id, left, { tap, quick, cut }) =>
  p.evaluate(
    ([id, left, tap, quick, cut]) => {
      const { game: G, local: L, input: I } = NG,
        d = 1 / 120,
        out = { shot: 0, full: 0 };
      for (const q of G.players.values()) if (q.bot) q.brain.update = () => {};
      G.launch = () => {}; // nobody blows himself up
      I.mb = [0, 0, 0];
      L.inv = { [id]: { mag: left, res: 500 } };
      L.slots = [id, null, null, null];
      L.vm.set((L.id = id), true);
      L.quickT = quick ? L.t + 99 : 0;
      L.next = L.trig = L.charge = L.burst = L.bolts = L.meleeCd = 0;
      L.reload();
      I.mb[0] = +(tap === undefined && !cut);
      for (let t = d; t < (cut ? cut + 0.1 : 9) && !(out.shot && out.full); t += d) {
        if (t >= tap) I.edge.add('M0');
        if (cut && t >= cut && !out.cut) (I.edge.add('KeyV'), (out.cut = true));
        NG.world.update(d);
        NG.step(d, true);
        if (!out.full && L.it.mag === L.w.mag) out.full = t;
        if (out.full && (L.it.mag < L.w.mag || L.charge > 0)) out.shot ||= t;
      }
      I.mb[0] = 0;
      return { ...out, mag: L.it.mag, busy: L.vm.busy };
    },
    [id, left, tap, quick, cut]
  );
const near = (a, b) => Math.abs(a - b) < 0.05;
for (const id of guns) {
  const { shell, mode } = WEAPONS[id],
    T = reloadTime(id),
    // rounds that go in one by one can be broken off by a shot at any time, so that one waits until they are all in
    tap = ['charge', 'beam'].includes(mode) ? undefined : shell ? T - 0.1 : 0,
    r = await measure(id, 0, { tap });
  ok(near(r.shot, T) && (shell || near(r.full, T)), `${id}: ${T.toFixed(2)} s to look at, shoots after ${r.shot.toFixed(2)} s`);
  if (shell) continue;
  const fast = await measure(id, 0, { tap, quick: true });
  ok(near(fast.shot, T * QUICK.pace), `${id}: ${fast.shot.toFixed(2)} s in a hurry`);
}
const T = reloadTime('m4', 5),
  early = await measure('m4', 5, { cut: T * 0.4 }),
  late = await measure('m4', 5, { cut: T * 0.75 });
ok(early.mag === 5 && early.busy === 'melee', 'a punch before the new magazine is in: nothing gained');
ok(late.mag === 30 && late.busy === 'melee', 'a punch after that: the magazine stays in');
ok(!p.errors.length, 'no errors ' + p.errors);
await b.close();
