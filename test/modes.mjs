// node test/modes.mjs   what a win takes with so many players, Gun Game, Domination, team colours, a random mode every round and edges, stepped by hand
import { open, ok, solo } from './_page.mjs';
import { MODES, SEATS, forHeads } from '../src/game/player.js';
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
    G.kill(B, me, 'm4', false);
    run(0.6);
    check(B.score === 1 && me.score === 2 && L.id === 'r870', 'whoever dies keeps the weapon they have reached');
    G.spawn(B);
    check(B.brain.w === 'm4', 'and comes back with it: ' + B.brain.w);
    NG.input.edge.add('Digit4');
    NG.input.edge.add('KeyE');
    run(0.2);
    check(!me.need.length && !L.tied, 'neither streaks nor grenades');
    G.kill(me, A, 'mp5', false);
    run(G.mode.back + 0.4);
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

const sides = async () => {
  const o = await start('zones', 'northwatch');
  await o.p.evaluate(() => {
    const { game: G } = NG,
      $ = id => document.getElementById(id),
      BLUE = 'rgb(62, 139, 255)',
      RED = 'rgb(229, 72, 77)',
      hex = c => '#' + c.getHexString();
    for (const t of [0, 1]) {
      G.setTeam(G.me.id, t);
      G.zones.forEach((z, i) => Object.assign(z, { o: i % 2, c: (i % 2) * 2 - 1 }));
      for (const q of G.players.values()) if (!q.alive) G.spawn(q);
      run(0.2);
      const right = q => (q.team === t ? '#3e8bff' : '#e5484d'),
        as = `in team ${t} `;
      check(
        G.roster.every(q => G.colorOf(q) === right(q)),
        as + 'the own side is blue, the other one red'
      );
      const seen = G.roster.filter(q => q.av);
      check(seen.length > 1 && seen.every(q => hex(q.av.color) === right(q)), as + 'so are the soldiers: ' + seen.length);
      check(
        G.zones.every(z => hex(z.mat.color) === right({ team: z.o })),
        as + 'and the zones'
      );
      check($('ba').style.backgroundColor === BLUE && $('bb').style.backgroundColor === RED, as + 'and the score');
    }
  });
  await done(o);
};

const moves = async () => {
  const o = await start('ffa', 'skyline');
  await o.p.evaluate(() => {
    const { local: L, input } = NG,
      m = L.mv;
    // a crate of 1.5 m: the plant row on the west roof
    put(NG.game.me, V(-8.8, 0.05, -11.2));
    L.yaw = m.yaw = -Math.PI / 2;
    run(0.2);
    for (let i = 0; i < 30 && L.vm.main; i++) run(0.1); // the weapon it starts with is still on its way up
    input.k.add('KeyW');
    input.edge.add('Space');
    let top = 0,
      busy = false,
      t = 0;
    run(1.2, () => {
      top = Math.max(top, m.pos.y);
      busy ||= L.vm.main?.name || L.tied || L.vm.held.grenade.visible;
      if (!m.grounded || m.pos.y < 1) t++;
      else input.k.clear();
    });
    input.k.clear();
    check(
      m.grounded && Math.abs(m.pos.y - 1.5) < 0.1,
      `one jump at a crate of 1.5 m ends on top of it: ${m.pos.y.toFixed(2)} m after ${(t / 60).toFixed(2)} s`
    );
    check(top < 2 && !busy, 'no higher than needed, with both hands on the weapon: ' + top.toFixed(2) + ' m' + (busy ? ', busy with ' + busy : ''));
  });
  await done(o);
};
/** the limit goes by the head count at the start: with two of them, and then somebody comes and goes */
const few = async () => {
  const all = Object.entries(MODES),
    up = ([id, { limits }]) => {
      const L = limits ? Array.from({ length: SEATS - 1 }, (_, i) => forHeads(limits, i + 2)) : [];
      return id === 'bomb' || L.every((x, i) => Number.isInteger(x) && x >= (L[i - 1] || 1));
    };
  ok(all.every(up), 'more players never need less for a win');
  ok(
    ['ffa', 'tdm', 'tags', 'gun'].every(id => forHeads(MODES[id].limits, 2) === 10),
    'two players need ten'
  );
  ok(forHeads(MODES.tdm.limits, 7) === 45 && forHeads(MODES.tags.limits, 3) === 13, 'between two numbers of the table lies what is in the middle');
  const o = await start('gun', 'depot', 1);
  await o.p.evaluate(() => {
    const { game: G, local: L } = NG,
      { me } = G,
      foe = G.roster.find(q => q.bot),
      goal = () => document.getElementById('goal').textContent,
      way = Array.from({ length: 12 }, (_, i) => G.gunAt(i));
    check(
      G.mode.limit === 10 && new Set(way).size === 10 && way[0] === 'mp5' && way[9] === 'knife',
      'with two the ladder is shorter: ' + way.slice(0, 10)
    );
    G.kill(foe, me, 'mp5', false);
    run(0.6);
    check(L.id === way[1] && goal().startsWith('2 / 10Next'), 'a kill brings the next one of it: ' + goal());
    for (const id of [7, 8]) G.addPlayer(id, { name: 'Late' });
    check(G.mode.limit === 10 && G.rung(me) === way[1], 'and stays as it is when others come');
    for (const id of [7, 8]) G.players.delete(id);
    me.score = 9;
    run(0.1);
    check(goal() === '10 / 10Last weapon', 'the last one is told: ' + goal());
    if (!foe.alive) G.spawn(foe);
    G.kill(foe, me, 'knife', false);
    check(G.phase === 'end', 'and wins');
    const time = n => {
      G.cfg = { ...G.cfg, mode: 'infection', heads: n };
      return [G.mode.time, G.mode.limit, G.mode.desc.match(/\d[\d.]*/)[0]].join();
    };
    check(time(4) === '90,4,1.5' && time(8) === '180,8,3', `Infection is shorter with four: ${time(4)} ${time(8)}`);
  });
  await done(o);
};
const random = async () => {
  const o = await start('', 'terminal'); // Zones only come up on maps for eight
  await o.p.evaluate(() => {
    const { game: G } = NG,
      seen = [];
    let fits = true;
    for (let i = 0; i < 80; i++) {
      if (i) G.start();
      seen.push(G.cfg.mode);
      const n = [0, 1].map(t => G.roster.filter(q => q.team === t).length),
        { team, limit } = G.mode;
      fits &&= limit > 0 && G.zones.length === ({ zones: 3, hot: 1, bomb: 2 }[G.cfg.mode] || 0) && (!team || Math.abs(n[0] - n[1]) < 2);
    }
    check(new Set(seen).size === 9, 'a random mode every round, all of them come up: ' + seen.slice(0, 8));
    check(!seen.some((m, i) => i && m === seen[i - 1]), 'never the same one twice in a row');
    check(fits, 'each with its zones, its limit and even teams');
    const last = G.cfg.mode;
    G.left = 0.01;
    G.wait = 0;
    for (let i = 0; i < 40 && !(G.phase === 'play' && G.cfg.mode !== last); i++) run(1);
    check(G.phase === 'play' && G.cfg.mode !== last, `after a match the next one follows by itself: ${last}, ${G.cfg.mode}`);
  });
  await done(o);
};
await Promise.all([gun(), zones(), sides(), moves(), random(), few()]);
