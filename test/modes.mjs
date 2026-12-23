// node test/modes.mjs   Gun Game, Zones, ledges and ropes, stepped by hand
import { open, ok, solo } from './_page.mjs';
const start = async (mode, map, bots = 3) => {
  const o = await open({ w: 480, h: 270, settings: { mode, map, bots }, init: () => (window.Worker = undefined) });
  await solo(o.p);
  await o.p.evaluate(() => {
    window.res = [];
    window.check = (c, t) => res.push([!!c, t]);
    window.run = (s, js) => {
      for (let i = 0; i < Math.round(s * 60); i++) {
        js?.(i);
        NG.world.update(1 / 60);
        NG.step(1 / 60, true);
        NG.fx.update(1 / 60);
        NG.hud.draw(1 / 60);
      }
    };
    run(0.6);
    for (const q of NG.game.players.values()) {
      if (q.bot) q.brain.update = () => {};
      q.safe = 0;
    }
    window.V = (x, y, z) => NG.game.me.s.p.clone().set(x, y, z);
    window.put = (q, p) => {
      if (!q.alive) NG.game.spawn(q);
      q.safe = 0;
      if (q.bot) q.brain.mv.pos.copy(p);
      else NG.local.mv.reset(p, 0);
      q.s.p.copy(p);
    };
  });
  return o;
};
const done = async ({ b, p }) => {
  for (const [c, t] of await p.evaluate('res')) ok(c, t);
  ok(!p.errors.length, 'no errors');
  await b.close();
};

const gun = async () => {
  const o = await start('gun', 'depot');
  await o.p.evaluate(() => {
    const { game: G, local: L } = NG,
      me = G.me,
      [A, B] = G.roster.filter(q => q.bot);
    check(L.id === 'mp5' && L.slots.filter(Boolean).length === 1, 'everybody starts with the first weapon only: ' + L.slots);
    check(![...G.picks.values()].length && !G.heavyAt, 'no pickups');
    G.kill(A, me, 'mp5', false);
    run(0.6);
    check(me.score === 1 && L.id === 'm4' && L.it.mag === 30, 'a kill brings the next weapon: ' + L.id);
    G.spawn(A);
    G.kill(A, B, 'mp5', false);
    G.kill(B, me, 'melee', false);
    run(0.6);
    check(B.score === 0 && me.score === 2 && L.id === 'r870', 'melee sends the victim one back');
    G.spawn(B);
    check(B.brain.w === 'mp5', 'the victim comes back with the weapon before: ' + B.brain.w);
    L.sup = 1;
    NG.input.edge.add('KeyF');
    NG.input.edge.add('KeyQ');
    run(0.2);
    check(L.sup === 1 && L.vm.busy !== 'throw', 'neither ultimates nor grenades');
    G.kill(me, A, 'mp5', false);
    run(2.6);
    check(me.alive && L.id === 'r870', 'the rung survives a death: ' + L.id);
    A.score = 4;
    B.score = 3;
    const late = G.addPlayer(7, { name: 'Late' });
    check(
      late.score === Math.min(A.score, B.score, me.score, ...G.roster.filter(q => q !== late).map(q => q.score)),
      'late guests start level with the last one'
    );
    G.players.delete(7);
    me.score = 15;
    G.spawn(A);
    G.kill(A, me, 'python', false);
    run(0.6);
    G.spawn(A);
    check(L.id === 'knife', 'the last weapon is the knife');
    G.kill(A, me, 'knife', false);
    check(G.phase === 'end', 'a kill with the last weapon wins');
    check(me.pri === 'm4' && me.spe === 'r870', 'the own loadout is untouched');
    for (let i = 0; i < 30 && G.phase !== 'play'; i++) run(1);
    run(0.5);
    check(G.phase === 'play' && me.score === 0 && L.id === 'mp5', 'the next round starts at the bottom');
  });
  await done(o);
};

const zones = async () => {
  const o = await start('zones', 'northwatch');
  await o.p.evaluate(() => {
    const { game: G } = NG,
      me = G.me,
      mates = G.roster.filter(q => q !== me && q.team === me.team),
      foes = G.roster.filter(q => q.team !== me.team),
      far = V(28, 0.1, 5),
      [a, b, c] = G.zones,
      t = me.team;
    for (const q of [...mates, ...foes]) put(q, far);
    check(G.zones.length === 3 && G.zones.every(z => z.o < 0), 'three free zones');
    put(me, a.p);
    run(3);
    check(a.o < 0 && Math.abs(a.c) > 0.7, 'taking takes a while');
    run(0.8);
    check(a.o === t && me.score === 2, 'one player takes a zone in 3.5 seconds');
    put(me, far);
    const s0 = G.teamScore[t];
    run(10);
    check(Math.abs(G.teamScore[t] - s0 - 5) <= 1, 'a zone brings a point every two seconds: ' + (G.teamScore[t] - s0));
    put(foes[0], a.p);
    put(me, a.p);
    run(3);
    check(a.x && a.o === t, 'contested zones stand still');
    put(me, far);
    run(4);
    check(a.o < 0, 'the enemy first makes it neutral');
    const st = JSON.parse(JSON.stringify(G.modeState()));
    a.o = b.o = c.o = 1;
    G.setModeState(st);
    check(a.o < 0 && b.o < 0 && Math.abs(a.c - st.z[0][1]) < 0.01, 'state can be handed over');
    run(4);
    check(a.o === 1 - t, 'then takes it');
    G.kill(foes[0], me, 'm4', false);
    check(G.teamScore[t] < 10, 'kills bring no points for the team');
    G.teamScore[t] = 249;
    b.o = t;
    b.c = t * 2 - 1;
    run(2.2);
    check(G.phase === 'end', '250 points win');
  });
  await done(o);
};

const moves = async () => {
  const o = await start('ffa', 'skyline');
  await o.p.evaluate(() => {
    const { local: L, input } = NG,
      m = L.mv,
      r = NG.world.map.zips[0],
      onto = () => {
        put(NG.game.me, V(r.a.x, r.a.y - 2.45, r.a.z));
        L.yaw = m.yaw = Math.atan2(r.a.x - r.b.x, r.a.z - r.b.z);
        run(0.2);
        input.edge.add('Space');
        run(0.5);
      };
    onto();
    check(m.zip && NG.game.me.s.zip, 'jump takes the rope');
    input.edge.add('Space');
    run(0.1);
    check(!m.zip && m.vel.y > 3 && Math.hypot(m.vel.x, m.vel.z) > 10, 'jump again leaps off with the speed of the ride');
    onto();
    input.edge.add('KeyC');
    run(0.05);
    check(!m.zip, 'crouch drops');
    onto();
    m.impulse(V(0, 3, 5));
    check(!m.zip, 'a blast throws you off');
    onto();
    run(2.5);
    check(!m.zip && m.grounded && m.pos.distanceTo(V(r.b.x, r.b.y - 2.5, r.b.z)) < 2.6, 'the ride ends on the other roof');
    // a crate of 1.5 m: the plant row on the west roof
    put(NG.game.me, V(-8.8, 0.05, -11.2));
    L.yaw = m.yaw = -Math.PI / 2;
    run(0.2);
    input.k.add('KeyW');
    input.edge.add('Space');
    let climbed = 0,
      top = 0;
    run(0.75, () => {
      if (m.climb) climbed++;
      top = Math.max(top, m.pos.y);
    });
    input.k.clear();
    check(climbed > 3 && top > 1.45 && top < 1.75, `climbs up in ${(climbed / 60).toFixed(2)} s, to ${top.toFixed(2)} m`);
  });
  await done(o);
};
await Promise.all([gun(), zones(), moves()]);
