// node test/perks.mjs   plates by hand and by kills, every perk, the bonus of each colour and every wildcard, stepped by hand
import { open, ok, solo } from './_page.mjs';
const { b, p } = await open({ w: 480, h: 270, settings: { bots: 3, map: 'depot' } });
await solo(p);
const out = await p.evaluate(() => {
  const { game: G, local: L, rules, hud } = NG,
    { PERKS, PLATES, plateTime, lacks, tagged, colourOf } = rules,
    res = [],
    is = (c, t) => res.push([!!c, t]),
    keys = {},
    poll = NG.input.poll.bind(NG.input),
    run = (s, each) => {
      for (let i = 0; i < Math.round(s * 60); i++) {
        NG.world.update(1 / 60);
        NG.step(1 / 60, true);
        NG.fx.update(1 / 60);
        hud.draw(1 / 60);
        each?.();
      }
    };
  NG.input.poll = () => ({ ...poll(), ...keys });
  const me = G.me,
    bots = [...G.players.values()].filter(q => q.bot),
    [A, B, C] = bots,
    V = me.s.p.clone().constructor,
    think = A.brain.update;
  for (const q of bots) q.brain.update = () => {};
  const home = me.s.p.clone(),
    // the longest free direction
    f = Array.from({ length: 32 }, (_, i) => new V(-Math.sin(i / 5.1), 0, -Math.cos(i / 5.1)))
      .map(d => [G.world.col.ray(home.clone().add(new V(0, 1, 0)), d, 60)?.dist ?? 60, d])
      .sort((a, b) => b[0] - a[0])[0][1],
    PLAIN = { p1: 'butcher', p2: 'spotter', p3: 'suit', wild: 'more' };
  /** another life for q with these perks */
  const life = (q, what = {}) => {
    Object.assign(q, rules.cleanLoadout({ ...PLAIN, pri: 'm4', spe: 'r870', t1: 'grenade', t2: 'flash', ...what }));
    if (q.alive) G.kill(q, q === C ? B : C, 'm4', false);
    G.time += 1;
    G.spawn(q);
    if (!q.alive) for (let i = 0; i < 200 && !q.alive; i++) run(0.1);
    q.safe = 0;
    q.lastHit = G.time;
  };
  const place = (q, d) => {
      q.safe = 0;
      q.s.p.copy(home).addScaledVector(f, d);
      q.brain.mv.pos.copy(q.s.p);
      q.s.v.set(0, 0, 0);
    },
    three = (...ids) => ({ p1: ids[0], p2: ids[1], p3: ids[2] }),
    RED = three('butcher', 'quickdraw', 'snap'),
    BLUE = three('sense', 'spotter', 'supplier'),
    GREEN = three('move', 'unshaken', 'suit');

  // ---------- plates
  life(me);
  for (const q of bots) life(q);
  is(me.hp === 100 && me.sh === 100 && colourOf(me) === undefined && me.traits.hand, 'a life begins with four plates, a mix has no bonus');
  me.sh = 0;
  run(8);
  is(me.sh === 0, 'plates never come back by themselves');
  keys.plate = true;
  const at = [],
    t0 = G.time;
  let had = me.sh;
  run(4.6 * PLATES.time, () => {
    if (me.sh !== had) at.push(+(G.time - t0).toFixed(2));
    had = me.sh;
  });
  is(at.length === 4 && at[3] < 4.2 * PLATES.time && me.sh === 100 && !L.vm.busy, 'the key puts in one after the other, four without a pause: ' + at);
  me.sh = 50;
  run(0.4);
  Object.assign(keys, { fire: true, fireEdge: true });
  run(0.2);
  is(me.sh === 50 && !L.vm.busy && L.it.mag < 30, 'a shot breaks it off at once, and what was in stays in');
  Object.assign(keys, { fire: false, fireEdge: false });
  run(0.3);
  keys.plate = false;
  run(1);
  is(me.sh === 75, 'let go of the key and the one in the hand still goes in: ' + me.sh);
  me.sh = 0;
  me.plateT = 0;
  for (let i = 0; i < 6; i++) G.handle(me.id, { k: 'plate' });
  is(me.sh === 25, 'the host allows no more than one at a time');
  me.sh = 0;
  me.hp = 40;
  place(A, 5);
  G.damage(A, B, 50, false, 'm4', [0, 0, 1]);
  B.sh = 0;
  G.damage(A, me, 400, false, 'm4', [0, 0, 1]);
  is(me.sh === 50 && B.sh === 25, 'a kill brings two plates and an assist one: ' + [me.sh, B.sh]);
  run(1.7);
  is(me.hp === 100, 'and the health comes back at once');

  // ---------- red
  life(me, RED);
  life(A);
  is(colourOf(me) === 'red' && me.sh === 100 && !me.traits.hand, 'three red perks: Bloodrush, and the life begins with all plates');
  me.sh = 0;
  G.handle(me.id, { k: 'plate' });
  is(me.sh === 0 && !lacks(me), 'no hand puts plates in');
  L.it.mag = 3;
  G.damage(A, me, 400, false, 'm4', [0, 0, 1]);
  is(me.sh === 100 && L.it.mag === 30 && G.haste(me, 'm4') > 1, 'a kill brings all of it: ' + [me.sh, L.it.mag, G.haste(me, 'm4')]);
  run(3.2);
  is(G.haste(me, 'm4') === 1, 'and the speed is over soon');
  life(A);
  const lethal = L.bag.t1;
  G.damage(A, me, 400, false, 'knife', [0, 0, 1]);
  is(L.bag.spare === 1 && G.haste(me, 'knife') > 1, 'Butcher: a throwing knife for a kill with the knife');
  NG.hud.draw(0.016);
  const tile = id => document.getElementById(id).className;
  const own = rules.cleanLoadout({ ...PLAIN, t1: 'dagger', t2: 'grenade' }),
    second = rules.cleanLoadout({ ...PLAIN, t1: 'grenade', t2: 'dagger' }),
    without = rules.cleanLoadout({ ...PLAIN, p1: 'snap', t1: 'dagger', t2: 'grenade' });
  is(
    own.t1 !== 'dagger' && own.t2 === 'grenade' && second.t2 !== 'dagger' && second.t1 === 'grenade' && without.t1 === 'dagger',
    'and none in the loadout, everything else stays: ' + [own.t1, own.t2, second.t1, second.t2, without.t1]
  );
  is(!/none/.test(tile('ak')) && /under/.test(tile('ag')), 'it lies above the grenade, which waits');
  run(1);
  NG.input.edge.add(NG.input.keys.of('grenade'));
  let thrown = '';
  run(1.2, () => (thrown ||= G.projs.map(q => q.ty).join()));
  is(
    L.bag.spare === 0 && L.bag.t1 === lethal && thrown === 'dagger',
    'which is thrown before the grenade: ' + [L.bag.spare, L.bag.t1, lethal, thrown]
  );
  // a tap on the trigger in the middle of a sprint, without holding it: ms until the shot
  const shot = id => {
    L.inv[id] = { mag: 9, res: 9 };
    L.equip(id);
    run(1.5);
    Object.assign(keys, { sprint: true, z: -1 });
    run(0.6);
    const ran = L.mv.sprinting;
    Object.assign(keys, { fire: true, fireEdge: true });
    let n = 1;
    NG.step(1 / 240, true);
    Object.assign(keys, { fire: false, fireEdge: false });
    while (L.it.mag === 9 && n++ < 200) NG.step(1 / 240, true);
    Object.assign(keys, { sprint: false, z: 0 });
    return ran && L.it.mag === 8 ? Math.round((n * 1000) / 240) : NaN;
  };
  const ready = (what, ...ids) => {
    life(me, what);
    run(0.5);
    L.vm.set('m4', true);
    let n = 0;
    keys.ads = true;
    while (L.ads < 0.95 && n++ < 60) run(1 / 60);
    keys.ads = false;
    run(0.5);
    L.equip('r870');
    let m = 0;
    while (L.vm.busy !== undefined && L.vm.busy !== '' && m++ < 120) run(1 / 60);
    run(0.6);
    return [n, m, ids.map(shot)];
  };
  const [slow, quick] = [ready({ p1: 'sense', p2: 'spotter', p3: 'suit' }, 'mp5', 'm4', 'm249'), ready(RED, 'm4')],
    after = [...slow[2], ...quick[2]];
  is(quick[0] < slow[0] * 0.85, 'Snap Aim: sooner behind the sight, frames: ' + [slow[0], quick[0]]);
  is(after[0] < after[1] && after[1] < after[2] && after[2] < 250, 'after a sprint a light weapon fires sooner than a heavy one, ms: ' + after);
  is(after[3] < after[1] * 0.75, 'Quickdraw: sooner after a sprint');

  // ---------- blue
  life(me, BLUE);
  life(A);
  life(B);
  place(A, 5);
  G.damage(A, me, 30, false, 'm4', [0, 0, 1]);
  is(tagged(G, me, A) && !tagged(G, me, B), 'Overwatch: whoever is hit can be seen');
  run(0.05);
  const red = q => {
    const L = [];
    q.av.g.traverse(o => o.userData.twin?.visible && L.push(o));
    return L.length;
  };
  is(red(A) > 5 && !red(B), 'as the whole soldier with the weapon: ' + red(A) + ' pieces');
  run(0.1);
  me.sh = 0;
  G.damage(A, B, 400, false, 'm4', [0, 0, 1]);
  is(me.sh === 75, 'and brings plates when somebody else finishes them: ' + me.sh);
  life(A);
  G.damage(A, me, 30, false, 'm4', [0, 0, 1]);
  run(me.traits.mark + 0.1);
  is(!tagged(G, me, A) && !red(A), 'not for ever');
  L.bag.t1 = L.bag.t2 = 0;
  G.supplied(me);
  is(L.bag.t1 === me.traits.supply && L.bag.t2 === me.traits.supply, 'Supplier: an assist recharges both grenades');
  const aimed = d => {
    L.mv.pos.copy(home);
    run(0.05);
    place(A, d);
    A.s.weapon = 'm4';
    A.s.yaw = Math.atan2(A.s.p.x - me.s.p.x, A.s.p.z - me.s.p.z);
    A.s.pitch = 0;
    L.watched.clear();
    L.yaw = Math.atan2(-f.x, -f.z);
    run(0.3);
    return L.watched.has(A);
  };
  L.pitch = 0;
  is(!aimed(6), 'Sixth Sense: silent for somebody one can see');
  const free = G.inSight(A.s.p.clone().setY(home.y + 1.5), home.clone().setY(home.y + 1.5));
  L.yaw += Math.PI;
  const turned = () => {
    L.watched.clear();
    run(0.3, () => {
      L.yaw = Math.atan2(f.x, f.z);
      place(A, 6);
      A.s.yaw = Math.atan2(A.s.p.x - me.s.p.x, A.s.p.z - me.s.p.z);
    });
    return L.watched.has(A);
  };
  is(turned(), 'and warns of an aim from behind: ' + [free, rules.aimsAt(G, A, me), L.dir().dot(f), me.traits.sense, A.alive]);
  let drawn = 0;
  const { overlay } = hud,
    scale = overlay.x.scale.bind(overlay.x);
  G.launch(B, 'g', home.clone().add(new V(0, 300, 0)), new V(0, 1, 0));
  const sight = G.inSight;
  G.inSight = () => false;
  overlay.project = () => [100, 100];
  overlay.x.scale = (...a) => (drawn++, scale(...a));
  overlay.behind(me);
  delete overlay.x.scale;
  delete overlay.project;
  G.inSight = sight;
  is(drawn >= 1, 'Spotter: a grenade behind a wall gets its sign');

  // ---------- green
  life(me, GREEN);
  me.sh = 10;
  G.damage(me, B, 150, false, 'm4', [0, 0, 1]);
  is(me.hp === 100 && me.sh === 0 && me.alive, 'Bulwark: the last plate takes the rest of the hit');
  me.sh = 10;
  G.damage(me, B, 60, false, 'm4', [0, 0, 1]);
  is(me.hp === 50, 'but not again at once: ' + me.hp);
  is(plateTime(me) < 0.9 * PLATES.time, 'plates go in faster');
  run(1); // the weapon is up
  me.sh = 0;
  keys.plate = true;
  run(plateTime(me) * 4.3);
  keys.plate = false;
  is(me.sh === 100, 'all four in ' + (plateTime(me) * 4.3).toFixed(1) + ' s: ' + me.sh);
  const hurt = what => {
    life(me, what);
    G.damage(me, B, 100, false, 'grenade', [0, 0, 1]);
    return 200 - me.hp - me.sh;
  };
  is(hurt(three('suit', 'sense', 'snap')) < hurt(three('butcher', 'sense', 'snap')), 'Blast Suit: explosions do less');

  // ---------- wildcards
  life(me, { wild: 'more', t1: 'grenade', t2: 'sticky' });
  run(1);
  NG.input.edge.add(NG.input.keys.of('tactical'));
  thrown = '';
  run(1.2, () => (thrown ||= G.projs.map(q => q.ty).join()));
  is(
    L.kit.t1 === 'grenade' && thrown === 'sticky' && L.bag.t2 < 1 && L.bag.t1 === 1,
    'Grenadier: a second lethal grenade on the other key: ' + thrown
  );
  is(rules.withPart(me.kit, 't1', 'sticky').t2 === 'grenade', 'never the same one twice');
  is(rules.withPart(me.kit, 'wild', 'ghost').t2 === 'flash', 'and with another wildcard it is a tactical one again');
  life(me, { wild: 'both', spe: 'ak' });
  is(L.slots[1] === 'ak' && L.inv.ak.res === Infinity && !L.needsAmmo(), 'Gunrunner: a second primary weapon');
  life(me, { wild: 'ghost', spe: 'ak' });
  is(L.slots[1] !== 'ak', 'without it there is none');
  me.s.v.set(0, 0, 0);
  me.spotT = 0;
  const still = G.unseen(me);
  me.s.v.set(5, 0, 0);
  const moving = G.unseen(me);
  me.spotT = G.now();
  is(!still && moving && !G.unseen(me), 'Phantom: only on the move, and not after a shot');

  // ---------- bots
  life(A, { ...three('move', 'spotter', 'snap'), wild: 'ghost' });
  A.sh = 0;
  for (const q of [me, B, C]) q.alive = false;
  for (const q of [me, B, C]) q.respawnAt = 1e9;
  A.brain.update = think;
  A.brain.ammo.m4 = 30;
  for (let i = 0; i < 60 * 7; i++) G.update(1 / 60, false);
  is(A.sh === 100, 'a bot nobody bothers puts its plates in: ' + A.sh);

  // a role is not touched by perks
  is(
    Object.values(PERKS).every(q => Object.keys(q.does).every(k => k in rules.TRAITS)),
    'every perk only changes what there is'
  );
  return res;
});
for (const [c, t] of out) ok(c, t);
ok(!p.errors.length, 'no errors');
await b.close();
