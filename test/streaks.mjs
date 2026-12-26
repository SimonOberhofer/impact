// node test/streaks.mjs [out prefix]   counting towards a streak, what each of the nine does, the rules that keep them fair; with a prefix also pictures
import { open } from './_page.mjs';
const PICS = process.argv[2],
  { b, p } = await open({ w: PICS ? 1440 : 480, h: PICS ? 810 : 270, settings: { bots: 3, map: 'depot', quality: PICS ? 'medium' : 'low' } });
await p.evaluate(() => {
  window.__raf = false;
  document.getElementById('bSolo').click();
  NG.game.wait = 0;
  NG.show(null);
  document.getElementById('click').hidden = true;
});
// a part that breaks off still shows what came before it
process.on('uncaughtException', async e => {
  for (const [c, t] of await p.evaluate(() => T.res)) console.log(c ? 'ok  ' : 'FAIL', t);
  console.log(e.message);
  await b.close();
  process.exit(1);
});
const shot = async n =>
  PICS && (await p.evaluate(() => NG.frame(1 / 60)), await p.screenshot({ path: `${PICS}${n}.jpg`, type: 'jpeg', quality: 88 }));
/** tools for all parts below */
await p.evaluate(() => {
  const { game: G, local: L } = NG,
    T = (window.T = { res: [] });
  T.ok = (c, t) => T.res.push([!!c, t]);
  T.run = s => {
    for (let i = 0; i < Math.round(s * 60); i++) {
      NG.world.update(1 / 60);
      NG.step(1 / 60, true);
      NG.fx.update(1 / 60);
      NG.hud.draw(1 / 60);
    }
  };
  T.run(0.3);
  T.bots = G.roster.filter(q => q.bot);
  T.brains = T.bots.map(q => q.brain.update);
  for (const q of T.bots) q.brain.update = () => {};
  // the spawn with the longest view, and with the sky above the first metres of it
  T.V = G.me.s.p.clone().constructor;
  let far = 0;
  for (const { p } of G.world.map.spawns)
    for (let a = 0; a < 6.28; a += 0.2) {
      const d = new T.V(-Math.sin(a), 0, -Math.cos(a)),
        at = m => p.clone().addScaledVector(d, m),
        h = G.world.col.ray(at(0).setY(p.y + 1), d, 60)?.dist ?? 60;
      if (h > far && [0, 2, 3, 4, 5, 6].every(m => G.openSky(at(m)) && G.world.col.ray(at(m).setY(p.y + 1), new T.V(0, -1, 0), 1.2))) {
        far = h;
        T.home = p.clone();
        T.yaw = a;
      }
    }
  T.ok(far > 15, `an open place to stand, ${far.toFixed(0)} m of view`);
  /** a bot d metres ahead; out of the world without d */
  T.place = (q, d) => {
    if (!q.alive) G.spawn(q);
    q.safe = 0;
    q.hp = q.sh = 100;
    q.s.p.copy(T.home).addScaledVector(new T.V(-Math.sin(T.yaw), 0, -Math.cos(T.yaw)), d ?? 0);
    if (d === undefined) q.s.p.y = 200;
    q.brain.mv.pos.copy(q.s.p);
    q.s.v.set(0, 0, 0);
  };
  T.stand = (pitch = 0) => {
    if (!G.me.alive) G.spawn(G.me);
    G.me.safe = 1e9;
    L.mv.reset(T.home, T.yaw);
    L.yaw = T.yaw;
    L.pitch = pitch;
    for (const q of T.bots) T.place(q);
    T.run(0.1);
  };
  T.kill = (w = 'm4', n = 1) => {
    for (let i = 0; i < n; i++) {
      const q = T.bots[i % 3];
      T.place(q, 6);
      G.me.score = 0; // the match must not end
      G.kill(q, G.me, w, false);
    }
  };
  T.life = () => {
    if (G.me.alive) G.kill(G.me, T.bots[0], 'm4', false);
    G.spawn(G.me);
    T.stand();
  };
  T.cast = u => {
    const i = ['s1', 's2', 's3'].findIndex(k => G.me[k] === u);
    T.free();
    G.me.got[Math.max(0, i)] = u;
    NG.input.edge.add('Digit' + (Math.max(0, i) + 3));
    T.run(1 / 60);
  };
  /** until the hands have nothing to do, and until the call has gone out: seconds */
  T.free = () => T.until(() => !L.tied);
  T.out = () => T.until(() => !L.calling);
  T.until = done => {
    let t = 0;
    while (!done() && t < 3) (T.run(1 / 60), (t += 1 / 60));
    return t;
  };
});

// ---------- counting
await p.evaluate(() => {
  const { game: G, local: L } = NG,
    { ok, run, kill, life } = T,
    me = G.me;
  G.req({ k: 'load', pri: 'm4', spe: 'awm', s1: 'uav', s2: 'strike', s3: 'drone' });
  life();
  ok(me.need.join() === '3,6,9' && me.str.join() === 'uav,strike,drone', 'three tiers: ' + me.str + ' at ' + me.need);
  kill('m4', 2);
  ok(me.run === 2 && !me.got.some(Boolean), 'two kills are not enough');
  document
    .getElementById('big')
    .getAnimations()
    .forEach(a => a.finish()); // the toast waits for the big words of the start
  kill();
  ok(me.got[0] === 'uav' && /UAV ready/.test(document.getElementById('toast').textContent), 'the third kill brings the first: ' + document.getElementById('toast').textContent); // prettier-ignore
  for (const w of ['strike', 'slam', 'sentry', 'drone', 'crate']) kill(w);
  me.crated = true;
  kill('rpg');
  ok(me.run === 3, 'kills by streaks and with the weapon out of a crate do not count');
  me.crated = false;
  kill('rpg');
  kill('m4', 2);
  ok(me.got[1] === 'strike' && L.readyTier() === 1, 'the sixth brings the second');
  L.nextStreak();
  ok(L.readyTier() === 0, 'a controller can go to the other one');
  NG.input.edge.add('Digit5');
  run(1 / 60);
  ok(me.got[0] && me.got[1] && !L.calling, '5 does nothing before the ninth');
  NG.input.edge.add('Digit3');
  run(0.2);
  ok(me.got[0] === 'uav' && L.calling && NG.vm.held.phone.visible && !(me.uavT > G.time), 'a phone comes up first, nothing is used yet');
  L.equip('awm');
  run(1.5);
  ok(me.got[0] === 'uav' && !L.calling && !(me.uavT > G.time) && L.id === 'awm', 'another weapon puts it away, the streak is still there');
  NG.input.edge.add('Digit3');
  run(1 / 60);
  const took = T.out();
  ok(took > 1 && took < 1.8, `the second time it is called after ${took.toFixed(2)} s`);
  run(1 / 60);
  ok(!me.got[0] && me.got[1] && me.uavT > G.time && G.radarOf(me) === 'uav', '3 uses the first and only that: the radar shows everybody');
  run(1 / 60);
  ok(G.planes.get(me.id + 'uav')?.visible, 'and its plane is in the sky');
  const seen = (v, uav) => {
    const e = T.bots[0],
      was = [e.s.p.clone(), e.s.v.clone(), e.spotT, me.uavT, e.alive];
    e.alive = true; // the kills above were his
    e.traits = { ...e.traits, ghost: false }; // whatever wildcard this bot has drawn
    e.s.p.copy(me.s.p).x += 8;
    e.s.v.set(v, 0, 0);
    e.spotT = -1e9;
    e.rad = 0;
    if (!uav) me.uavT = 0;
    NG.hud.overlay.radar.draw(NG.hud.overlay.x, NG.hud.overlay.view, me);
    e.s.p.copy(was[0]);
    e.s.v.copy(was[1]);
    [, , e.spotT, me.uavT, e.alive] = was;
    return !!e.rad;
  };
  ok(!seen(5.8) && seen(8.3) && seen(0, true), 'without one it shows who sprints, not who walks: ' + [seen(5.8), seen(8.3), seen(0, true)]);
  G.castStreak(me, 'uav');
  G.req({ k: 'sup', u: 'drone', p: [0, 0, 0] });
  ok(!G.gadgets.size, 'nobody gets what has not been earned');
  life();
  ok(me.run === 0 && me.got[1] === 'strike', 'a death starts the count again, what is earned stays');
  kill('m4', 12);
  ok(me.got.join() === 'uav,strike,drone' && me.run === 12, 'each comes once per life: ' + me.got);
  me.got = [null, null, null];
  G.req({ k: 'load', pri: 'm4', spe: 'awm', s1: 'jam', s2: 'crate', s3: 'sentry' });
  ok(me.str[0] === 'uav', 'another loadout waits for the next life');
  life();
  ok(me.str.join() === 'jam,crate,sentry', 'and is there then');
  for (let i = 0; i < 3; i++) life();
  ok(me.need[0] === 2, 'after three lives without a kill two are enough: ' + me.need);
  kill('m4', 2);
  ok(me.got[0] === 'jam', 'and they are');
  life();
  ok(me.need[0] === 3, 'then it is three again');
  G.advance(me);
  ok(me.run === 1, 'zones count through the same door');
  // ending a streak pays
  T.bots[0].streak = 6;
  const was = me.pts;
  me.multi = 0;
  me.lastKill = -99;
  T.place(T.bots[0], 6);
  me.vs.clear();
  G.kill(T.bots[0], me, 'm4', false);
  ok(me.pts - was >= 175, 'ending a streak of six pays extra: ' + (me.pts - was));
  me.got = [null, null, null];
});
// ---------- the first tier
await p.evaluate(() => {
  const { game: G, local: L } = NG,
    { ok, run, cast, bots, stand } = T,
    me = G.me;
  stand();
  me.uavT = 0;
  me.got[0] = null;
  bots[0].got[0] = 'jam';
  G.castStreak(bots[0], 'jam');
  ok(G.radarOf(me) === 'jam' && G.radarOf(bots[0]) === '', 'an enemy Counter-UAV scrambles the radar, not the one of its owner');
  cast('uav');
  T.out();
  ok(me.uavT > G.time && G.radarOf(me) === 'jam', 'and beats a UAV');
  run(1 / 60);
  ok([...G.planes.keys()].sort().join() === [me.id + 'uav', bots[0].id + 'jam'].sort().join(), 'a plane for each of them');
  // one of a kind for each side
  T.free();
  cast('uav');
  run(0.3);
  ok(me.got[0] === 'uav' && !L.calling && !L.tied && /Airspace occupied/.test(document.getElementById('toast').textContent), 'no second UAV while one is up, and it is kept'); // prettier-ignore
  const up = me.uavT;
  G.castStreak(me, 'uav');
  ok(me.got[0] === 'uav' && me.uavT === up, 'the host does not let it through either');
  bots[1].got[0] = 'uav';
  ok(G.airspace(bots[1], 'uav') === 0 && G.airspace(bots[0], 'jam') > 0, 'the sky of an enemy is another one');
  cast('jam');
  T.out();
  ok(me.jamT > G.time && me.uavT > G.time, 'a Counter-UAV goes beside a UAV');
  me.jamT = 0;
  bots[1].got[0] = null;
  bots[0].jamT = 0;
  run(1 / 60);
  ok(!G.planes.has(bots[0].id + 'jam'), 'which leaves with it');
  Object.assign(L.it, { mag: 1 });
  Object.assign(L.inv.awm, { mag: 0, res: 0 });
  L.bag.t1 = 0;
  L.bag.spare = 1; // a throwing knife out of a kill
  L.kit.spare = 'dagger';
  L.inv.rpg = { mag: 0, res: 0 };
  me.hp = me.sh = 20;
  me.lastHit = G.time;
  cast('ammo');
  T.out();
  ok(L.it.mag === 30 && L.inv.awm.mag === 4 && L.inv.awm.res === 10 && L.bag.t1 > 0.99 && me.hp + me.sh === 200, 'Resupply fills everything');
  ok(L.inv.rpg.mag === 1 && L.inv.rpg.res === 0 && L.bag.spare === 1, 'one rocket for the launcher, and the extra knife stays');
  delete L.inv.rpg;
  L.bag.spare = 0;
  delete L.kit.spare;
  run(0.5);
});
// ---------- Airstrike
await p.evaluate(() => {
  const { game: G, local: L } = NG,
    { ok, run, cast, stand } = T,
    me = G.me,
    { edge } = NG.input;
  stand(-0.12);
  G.strikes = [];
  me.s2 = 'strike';
  cast('strike');
  run(1.5);
  ok(L.calling && NG.vm.waiting && G.shines(me) && me.got[1], 'the key only gets out the laser pointer, and it stays');
  L.pitch = -0.3;
  run(0.5);
  ok(!G.beacons.length && !me.lock, 'looking around calls nothing');
  const { mag } = L.it,
    at = L.aimPoint(70);
  edge.add('M0');
  run(0.1);
  const picked = me.lock?.at.clone();
  L.yaw += 1; // the place does not move any more
  let off = 0,
    shone = 0;
  const { laser } = G;
  G.laser = function (eye, d, from) {
    const hit = G.world.col.ray(eye, d, 70)?.point;
    shone++;
    off = Math.max(off, hit ? hit.distanceTo(picked) : 99);
    return laser.call(this, eye, d, from);
  };
  run(0.25);
  delete G.laser;
  L.yaw -= 1;
  ok(picked && shone > 3 && off < 0.6, `the trigger picks the place, and the dot stays on it: ${off.toFixed(2)} m`);
  T.out();
  ok(!me.got[1] && G.beacons[0].at.distanceTo(picked) < 0.01 && picked.distanceTo(G.skySpot(at) || at) < 1.5, 'then the shells come down there');
  ok(L.it.mag === mag, 'and the weapon has not fired');
  T.free();
  G.strikes = [];
  L.pitch = 1.4;
  cast('strike');
  run(1);
  edge.add('M0');
  run(0.5);
  ok(me.got[1] === 'strike' && L.vm.busy === 'strike', 'into the sky it calls nothing, and the pointer stays');
  edge.add('Digit4');
  run(0.5);
  ok(me.got[1] === 'strike' && !L.vm.busy && !L.calling, 'its key puts it away again, and the streak is kept');
  G.beacons = [];
});
// ---------- Supply Drop
await p.evaluate(() => {
  const { game: G, local: L } = NG,
    { ok, run, cast, bots, stand, place } = T,
    me = G.me;
  stand(-0.35);
  const at = L.aimPoint(40);
  T.sky = at && G.openSky(at);
  cast('crate');
  T.out();
  run(0.1);
  ok(G.flares.length === 1, 'the flare flies');
  run(0.3);
  const k = [...G.picks.values()].find(k => k.y === 'crate');
  ok(T.sky && k && k.fall > 0, 'a crate is on its way');
  if (!k) return;
  T.crate = k;
  place(bots[1], 5);
  bots[1].s.p.copy(k.p);
  G.take(me, k.i);
  ok(G.picks.has(k.i), 'nobody takes it out of the air');
  run(1);
});
await shot('crate');
await p.evaluate(() => {
  const { game: G, local: L } = NG,
    { ok, run, bots } = T,
    k = T.crate,
    me = G.me,
    before = me.k;
  bots[1].traits = NG.rules.TRAITS; // three perks of Bulwark would save it
  run(1.8);
  ok(!bots[1].alive && me.k === before + 1, 'it crushes whoever stands under it');
  ok(!L.inv.rpg, 'and lies there');
  me.hp = me.sh = 20;
  me.lastHit = G.time;
  L.inv.awm.res = L.bag.t1 = 0;
  L.mv.reset(k.p.clone(), T.yaw);
  run(0.6);
  ok(L.inv.rpg && me.crated && !G.picks.has(k.i), 'the rocket launcher is in it');
  ok(L.inv.awm.res === 10 && L.bag.t1 === 1 && me.hp + me.sh === 200, 'and ammunition, a grenade and full health');
  G.addPick('crate', T.home, 60, -1, { b: me.id, f: 0.01 });
  L.mv.reset(T.home.clone().setY(150), 0);
  run(0.05);
  const c = [...G.picks.values()].find(k => k.y === 'crate');
  bots[2].s.p.copy(c.p);
  G.take(bots[2], c.i);
  ok(bots[2].crated && bots[2].brain.heavy === 1, 'anybody can steal it');
});
// ---------- Sentry Gun
await p.evaluate(() => {
  const { game: G, local: L } = NG,
    { ok, run, cast, bots, stand, place } = T,
    me = G.me;
  stand();
  me.got = [null, null, null];
  cast('sentry');
  T.out();
  run(0.1);
  const box = [...G.gadgets.values()][0];
  ok(box?.box && box.head.parent.scale.y < 0.9, 'its case opens');
  run(1);
  const g = (T.g = [...G.gadgets.values()][0]);
  ok(g?.y === 'sentry' && g.owner === me, 'it stands');
  if (!g) return;
  place(bots[0], 14);
  T.t = 0;
  while (bots[0].alive && T.t < 12) (run(0.1), (T.t += 0.1));
  ok(!bots[0].alive && T.t > 1.5 && T.t < 9, `it kills somebody at fourteen metres in ${T.t.toFixed(1)} s`);
  ok(me.dead === undefined && me.alive, 'and spares its owner');
  place(bots[0], 12);
  run(0.9);
});
await shot('sentry');
await p.evaluate(() => {
  const { game: G, local: L } = NG,
    { ok, run, bots, place, V } = T,
    me = G.me,
    g = T.g;
  G.kill(me, null, 'fall', false);
  place(bots[0], 12);
  const hp = bots[0].hp + bots[0].sh;
  run(1.5);
  ok(bots[0].hp + bots[0].sh < hp || !bots[0].alive, 'it goes on while its owner is dead');
  // somebody shoots back
  const q = bots[1],
    o = g.s.p.clone().add(new V(0, 0.6, 0));
  T.stand();
  // from a side without a wall
  const from = [2.5, 3.8, 1.2, 0, 5]
      .map(a => o.clone().addScaledVector(new V(Math.sin(T.yaw + a), 0, Math.cos(T.yaw + a)), 1.5))
      .find(f => G.world.col.los(f, o)),
    s = G.scan(q, from, o.clone().sub(from).normalize());
  ok(s.hit?.p === g, 'bullets hit it');
  ok(G.scan(me, from, o.clone().sub(from).normalize()).hit?.p !== g, 'those of its owner pass');
  const was = q.pts;
  G.handle(q.id, { k: 'hit', t: g.id, d: 200, c: 0, w: 'm4', q: [0, 0, 1] });
  G.handle(me.id, { k: 'hit', t: g.id, d: 200, c: 0, w: 'm4', q: [0, 0, 1] });
  ok(Math.round(g.hp) === 350, 'damage counts, but not from its owner: ' + g.hp);
  G.area(q, g.s.p.clone().add(new V(0.5, 0.3, 0)), { r: 6, dmg: 400, cause: 'grenade' });
  ok(!G.gadgets.size && q.pts === was + 50, 'an explosion ends it and pays points');
});
// ---------- Attack Drone
await p.evaluate(() => {
  const { game: G, local: L } = NG,
    { ok, run, cast, bots, stand, place } = T,
    me = G.me;
  stand();
  const spots = [...G.world.map.spawns].sort((a, b) => b.p.distanceTo(T.home) - a.p.distanceTo(T.home));
  const q = bots[2];
  place(q, 5);
  q.s.p.copy(spots[0].p);
  for (const o of bots) if (o !== q) place(o);
  cast('drone');
  T.out();
  run(1);
  const g = (T.g = [...G.gadgets.values()][0]);
  ok(g?.y === 'drone', 'it takes off');
  if (!g) return;
  const far = g.s.p.distanceTo(q.s.p);
  T.t = 0;
  let inside = 0,
    n = 0;
  while (q.alive && T.t < 28) {
    run(0.1);
    T.t += 0.1;
    n++;
    if (G.world.col.ray(g.s.p.clone().add(new T.V(0, 0.75, 0)), new T.V(0, 1, 0), 60)?.back) inside++;
    if (g.tgt && !T.near) {
      T.near = 1;
      ok(g.s.p.distanceTo(q.s.p) < 21, 'it finds somebody ' + Math.round(far) + ' m away after ' + T.t.toFixed(1) + ' s');
      break;
    }
  }
  run(0.8);
  T.q = q;
});
await p.evaluate(() => {
  // next to the drone, for the picture
  const { local: L, game: G } = NG,
    g = T.g,
    c = g.s.p.clone();
  T.cam = [c, L.yaw];
  L.mv.reset(c.clone().add(new T.V(2.2, -1.2, 2.2)), 0);
  L.yaw = Math.PI / 4;
  L.pitch = 0.1;
});
await shot('drone');
await p.evaluate(() => {
  const { game: G, local: L } = NG,
    { ok, run, bots, q } = T,
    me = G.me;
  L.mv.reset(T.home, T.yaw);
  while (q.alive && T.t < 28) (run(0.1), (T.t += 0.1));
  ok(!q.alive, `and gets them after ${T.t.toFixed(1)} s`);
  T.g.left = 0.05;
  run(0.2);
  ok(!G.gadgets.size, 'its time runs out');
  // in the way of the whole field
  for (const u of ['sentry', 'drone']) G.addGadget(u, me, T.home, 0);
  G.addGadget('drone', me, T.home, 0);
  ok(G.gadgets.size === 2, 'one of a kind for each player');
  const copy = JSON.stringify(G.gadgetState());
  G.clearGadgets();
  for (const e of JSON.parse(copy)) G.mkGadget(e);
  ok(JSON.stringify(G.gadgetState()) === copy, 'who comes late gets them as they are');
  G.emit({ k: 'lobby' });
  ok(!G.gadgets.size, 'nothing is left in the lobby');
});
// ---------- modes, the switch in the lobby
await p.evaluate(() => {
  const { game: G } = NG,
    { ok } = T;
  const need = cfg => {
    G.emit({ k: 'lobby' });
    G.cfg = { ...G.cfg, streaks: true, bots: 3, ...cfg };
    G.start();
    G.wait = 0;
    T.run(0.5);
    return G.me.need.length + ' ' + getComputedStyle(document.getElementById('st0')).display.replace('flex', 'on');
  };
  ok(need({ mode: 'ffa' }) === '3 on', 'free for all: three');
  ok(need({ mode: 'ffa', bots: 1 }) === '1 on', 'a duel: only the first');
  ok(need({ mode: 'gun' })[0] === '0', 'Gun Game: none');
  ok(need({ mode: 'tdm', streaks: false }) === '0 none', 'turned off: none');
  G.advance(G.me);
  ok(G.me.run === 0, 'and nothing is counted');
  const [a, c] = G.roster.filter(q => q.bot);
  need({ mode: 'tdm' });
  const me = G.me,
    friend = G.roster.find(q => q !== me && q.team === me.team);
  if (friend) {
    friend.uavT = G.time + 5;
    ok(G.radarOf(me) === 'uav', 'a UAV works for the whole team');
    const foe = G.roster.find(q => q.team !== me.team);
    ok(G.airspace(me, 'uav') > 0 && !G.airspace(me, 'jam') && !G.airspace(foe, 'uav'), 'and takes the sky for all of them, but not for the others');
    G.addGadget('sentry', friend, me.s.p, 0);
    ok(!G.enemy(me, [...G.gadgets.values()][0]), 'and a sentry spares it');
  } else ok(0, 'no friend');
  return [a, c].length;
});
const out = await p.evaluate(() => T.res);
let bad = p.errors.length;
for (const [c, t] of out) {
  console.log(c ? 'ok  ' : 'FAIL', t);
  bad += !c;
}
await b.close();
process.exit(bad ? 1 : 0);
