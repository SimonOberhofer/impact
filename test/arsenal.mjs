// node test/arsenal.mjs   every weapon in the hands of a player: seconds and shots to a kill, what makes each of them special, Gun Game
import { open, ok, solo } from './_page.mjs';
import { PRIMARY, SPECIAL, WEAPONS } from '../src/weapons/data.js';
import { LADDER } from '../src/game/gungame.js';
const { b, p } = await open({ w: 480, h: 270, settings: { map: 'depot', bots: 2 } });
await solo(p);
/** holds the trigger on somebody who stands still `d` metres away; semi-automatic weapons are tapped */
const fight = (id, d, head, aim = true, sh = 100) =>
  p.evaluate(
    ([id, d, head, aim, sh]) => {
      const { game: G, local: L, input: I, world: W } = NG,
        me = G.me,
        foe = [...G.players.values()].find(q => q.bot),
        step = () => (W.update(1 / 60), NG.step(1 / 60, true), NG.fx.update(1 / 60));
      for (const q of G.players.values()) if (q.brain) q.brain.update = () => {};
      if (!me.alive) G.spawn(me);
      if (!foe.alive) G.spawn(foe);
      // high above the map nothing is in between
      const at = L.mv.pos.clone().set(0, 60, 0),
        dir = at.clone().set(0, 0, -1);
      L.inv[id] = { mag: WEAPONS_MAG[id], res: 99 };
      L.id = 'knife';
      L.equip(id);
      L.next = 0;
      // a press left over from the fight before would hit somebody who is not counted yet
      I.edge.clear();
      L.trig = 0;
      foe.safe = me.safe = 0;
      foe.hp = 100;
      foe.sh = sh;
      me.score = me.k = 0; // or the match is won
      const hold = () => {
        me.hp = me.sh = 100;
        L.mv.pos.copy(at);
        L.mv.vel.set(0, 0, 0);
        foe.s.p.copy(at).addScaledVector(dir, d);
        foe.s.v.set(0, 0, 0);
        foe.s.crouch = 0;
        L.yaw = Math.atan2(-dir.x, -dir.z);
        const from = L.cam.position,
          y = foe.s.p.y + (head ? 1.62 : 1.05);
        L.pitch = Math.atan2(y - from.y, d) - L.rec[0];
        L.yaw -= L.rec[1];
      };
      I.mb = [];
      for (let i = 0; i < 90; i++) (hold(), (I.mb[2] = +aim), step());
      const mag = L.it.mag;
      let t0 = 0,
        shots = 0;
      for (let i = 0; i < 400 && foe.alive; i++) {
        hold();
        if (L.t >= L.next && WEAPONS_SEMI.includes(id)) I.edge.add('M0');
        else if (!WEAPONS_SEMI.includes(id)) I.mb[0] = 1;
        const n = L.it.mag;
        step();
        if (L.it.mag !== n) (shots++, (t0 ||= L.t));
      }
      const r = { t: +(L.t - t0).toFixed(2), shots, mag, dead: !foe.alive };
      I.mb = [];
      return r;
    },
    [id, d, head, aim, sh]
  );
await p.evaluate(
  ([mags, semi]) => Object.assign(window, { WEAPONS_MAG: mags, WEAPONS_SEMI: semi }),
  [Object.fromEntries(Object.entries(WEAPONS).map(([k, w]) => [k, w.mag])), Object.keys(WEAPONS).filter(k => WEAPONS[k].mode === 'semi')]
);
const T = {};
for (const id of [...PRIMARY, ...SPECIAL.filter(k => WEAPONS[k].mode !== 'launch')]) {
  T[id] = { near: await fight(id, 5, false), mid: await fight(id, 12, false), far: await fight(id, 20, false), head: await fight(id, 5, true) };
  const c = r => (r ? `${r.t.toFixed(2)} s/${String(r.shots).padStart(2)}${r.dead ? '' : ' alive'}` : '-');
  console.log(id.padEnd(8), 'body 5 m', c(T[id].near), ' body 20 m', c(T[id].far), ' head 5 m', c(T[id].head));
}
const all = Object.entries(T),
  near = id => (T[id].near.dead ? T[id].near.t : 99);
ok(
  all.every(([, r]) => r.near.dead && r.head.dead),
  'every weapon kills up close with one magazine or less than five seconds'
);
ok(near('vector') < near('mp5') && T.vector.far.t > T.mp5.far.t, 'the Vector beats the MP5 up close and loses at range');
const hip = {};
// luck decides a single fight, so the middle one of three counts
const middle = async (id, d) => {
  const L = [];
  for (let i = 0; i < 3; i++) L.push(await fight(id, d, false, false));
  return L.sort((a, b) => a.t - b.t)[1];
};
for (const id of ['m4', 'ak', 'mp5']) hip[id] = [await middle(id, 5), await middle(id, 20)];
ok(
  Object.entries(hip).every(([id, [a, b]]) => a.dead && a.t < T[id].near.t * 1.6 && (!b.dead || b.t > T[id].far.t * 1.4)),
  'from the hip a fight is only won up close: ' +
    Object.entries(hip).map(([id, [a, b]]) => `${id} ${a.t} s, at 20 m ${b.dead ? b.t + ' s' : 'never'}`)
);
ok(T.fal.head.shots === 3 && T.fal.far.shots === 5, 'FAL: three to the head, five to the body');
ok(T.lever.head.shots === 2 && T.lever.near.shots === 3, 'Model 1894: two to the head, three to the body');
const touch = await fight('r870', 1.5, false),
  worn = await fight('r870', 1.5, false, true, 75);
ok(T.r870.near.shots === 2 && T.r870.mid.shots === 2 && touch.shots === 2 && !T.r870.far.dead, 'the 870 needs two to the body, up to twelve metres');
ok(worn.shots === 2, 'also when a plate is missing');
ok(T.r870.head.shots === 1 && (await fight('r870', 10, true)).shots === 2, 'and one to the head, only up close');
ok(near('aa12') < 0.8 && !T.aa12.far.dead, 'the AA-12 only works in a room');

const r = await p.evaluate(() => {
  const { game: G, local: L, input: I, world: W } = NG,
    out = {},
    step = () => (W.update(1 / 60), NG.step(1 / 60, true), NG.fx.update(1 / 60)),
    wait = s => {
      for (let i = 0; i < s * 60; i++) ((G.me.hp = G.me.sh = 100), step());
    },
    take = (id, mag) => {
      L.inv[id] = { mag, res: 99 };
      L.id = 'knife';
      L.equip(id);
      wait(1.4);
    };
  I.mb = [];
  if (!G.me.alive) G.spawn(G.me);
  L.pitch = 0.5;
  // the machine gun calms down while it fires and starts over after a pause
  take('m249', 100);
  const first = L.loose;
  I.mb[0] = 1;
  wait(1.6);
  const settled = L.loose;
  I.mb[0] = 0;
  wait(0.5);
  out.steady = [first, settled, L.loose];
  // single rounds go into the rifle, and a shot interrupts it
  take('lever', 3);
  L.reload();
  wait(1.4);
  out.some = L.it.mag;
  I.edge.add('M0');
  step();
  wait(0.2);
  out.fired = L.it.mag;
  wait(1.5);
  L.it.mag = 0;
  wait(6);
  out.full = L.it.mag;
  return out;
});
ok(
  r.steady[0] === 1 && r.steady[1] < 0.4 && r.steady[2] === 1,
  'the M249 steadies itself and starts over after a pause: ' + r.steady.map(v => v.toFixed(2))
);
ok(r.some > 4 && r.some < 8 && r.fired === r.some - 1, `Model 1894: rounds one by one (${r.some}), a shot in between`);
ok(r.full === 8, 'Model 1894: an empty one fills up: ' + r.full);
ok([...PRIMARY, ...SPECIAL].every(id => LADDER.includes(id)) && new Set(LADDER).size === LADDER.length, 'Gun Game has every weapon once');
ok(!p.errors.length, 'no errors');
await b.close();
process.exit();
