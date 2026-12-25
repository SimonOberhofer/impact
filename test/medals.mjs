// node test/medals.mjs [out]   strong bullets go through enemies and only those, the medals of every kill, their order on the screen; out: pictures of a full screen -> out/m_*.jpg
import fs from 'fs';
import { ok, open, run, solo } from './_page.mjs';
import { MEDALS, medals } from '../src/game/medals.js';
const [out] = process.argv.slice(2);

// ---------- what a kill is worth and in which order
const ids = e =>
  medals(e)
    .map(m => m.id)
    .join(' ');
ok(ids({ w: 'm4', c: 1, ai: 1, m: 3 }) === 'multi3 headshot airborne', 'the best medal comes first: ' + ids({ w: 'm4', c: 1, ai: 1, m: 3 }));
ok(ids({ w: 'awm', c: 1, ns: 1, co: 2, ds: 50, rv: 3, run: 1 }) === 'collateral noscope revenge headshot longshot', 'five at once: ' + ids({ w: 'awm', c: 1, ns: 1, co: 2, ds: 50, rv: 3, run: 1 })); // prettier-ignore
ok(ids({ w: 'm4', m: 9 }) === 'multi6' && !ids({ w: 'm4', m: 1 }), 'the row of kills ends with Annihilation, a plain kill has no medal');
ok(new Set(Object.values(MEDALS).map(m => m.name)).size >= 28, `${Object.keys(MEDALS).length} medals`);

const { b, p } = await open({ settings: { bots: 4, map: 'depot' } });
await solo(p);
await run(p, 0.5, '', false);
// ---------- through one body after the other
const shots = await p.evaluate(() => {
  const G = NG.game,
    B = [...G.players.values()].filter(q => q.bot).slice(0, 3),
    V = G.me.s.p.clone().constructor,
    kills = [],
    res = {},
    on = G.on.bind(G);
  for (const q of G.players.values()) if (q.brain) q.brain.update = () => {};
  G.on = e => (e.k === 'kill' && kills.push(e), on(e));
  const ray = G.world.col.ray;
  G.world.col.ray = () => null; // no walls for now
  const line = hp => {
    B.forEach((q, i) => {
      if (!q.alive) G.spawn(q);
      Object.assign(q, { hp, sh: 0, safe: 0 });
      Object.assign(q.s, { crouch: 0, pitch: 0, yaw: 0, sliding: false, sprint: false });
      q.s.p.copy(G.me.s.p).add(new V(0, 0, -6 - 4 * i));
    });
    kills.length = 0;
  };
  const fire = (id, hp, by = G.me) => {
    line(hp);
    const o = G.me.s.p.clone().add(new V(0, 1.2, 0)),
      r = G.shoot(by, o, new V(0, 0, -1), id);
    G.sendShot(by, id, r);
    return { n: r.hits.length, d: r.hits.map(h => Math.round(h.d)), kills: kills.map(e => e.co || 0), far: r.ends[0][2] < B[2].s.p.z };
  };
  for (const id of ['awm', 'fal', 'python', 'lever', 'm4', 'r870']) res[id] = fire(id, 12);
  res.weak = fire('awm', 100);
  G.world.col.ray = ray;
  line(100);
  G.on = on;
  return res;
});
for (const id of ['awm', 'fal', 'python', 'lever'])
  ok(
    shots[id].n === 3 && shots[id].far && shots[id].kills.join() === '0,2,3',
    `${id} goes through three, with less force every time: ${shots[id].d}`
  );
for (const id of ['m4', 'r870']) ok(shots[id].n === 1 && shots[id].kills.length === 1, `${id} ends at the first one`);
ok(shots.weak.kills.length === 2 && shots.weak.kills[1] === 2, `only who really dies counts: ${shots.weak.d}`);

// ---------- on the screen
const show = await p.evaluate(() => {
  const M = NG.hud.overlay.medals,
    v = [...NG.game.players.values()][1],
    seen = [],
    at = [];
  let t = 0;
  const step = () => {
    NG.hud.draw(1 / 60);
    t += 1 / 60;
    if (M.now && seen.at(-1) !== M.now.m.id) (seen.push(M.now.m.id), at.push(t));
  };
  M.clear();
  NG.hud.kill({ w: 'awm', c: 1, m: 3, co: 2, ds: 52, rv: 3, run: 1 }, v);
  const small = M.row.map(r => r.m.id + (r.t < -0.4 ? '' : ' at once')).join();
  while (t < 12 && M.busy) step();
  const row = seen.join(' '),
    all = t,
    gaps = at.map((x, i) => x - (at[i - 1] ?? 0));
  // a kill while the last medal is still there: the new one waits its time as well
  const v2 = { w: 'm4', ai: 1 };
  NG.hud.kill({ w: 'm4', c: 1 }, v);
  for (let i = 0; i < 120; i++) step();
  const kill = t;
  NG.hud.kill(v2, v);
  while (t < kill + 3 && seen.at(-1) !== 'airborne') step();
  const later = t - kill;
  M.clear();
  // far more than anybody can read: ordinary ones go straight to the row
  for (let i = 0; i < 6; i++) NG.hud.kill({ w: 'm4', c: 1, ai: 1, lo: 1, m: i + 1 }, v);
  const waiting = M.queue.length;
  NG.hud.hush();
  return { row, small, all, gaps, later, waiting, left: M.queue.length };
});
ok(
  show.row === 'headshot revenge multi3 collateral' && show.small === 'longshot' && show.all < 7,
  `the best one comes last, all over after ${show.all.toFixed(1)} s: ${show.row}`
);
ok(
  show.gaps[0] > 0.45 && show.gaps[0] < 0.7 && show.gaps.slice(1).every(g => g > 0.9 && g < 1.4),
  `the kill first, then one medal after the other: ${show.gaps.map(g => g.toFixed(2)).join(', ')} s apart`
);
ok(show.later > 0.45 && show.later < 0.7, `the medal of the next kill waits as well: ${show.later.toFixed(2)} s`);
ok(show.waiting <= 4 && !show.left, 'never more than four wait, and nothing stays for the scoreboard');
const cost = await p.evaluate(() => {
  const v = [...NG.game.players.values()][1],
    o = NG.hud.overlay,
    T = [];
  for (let i = 0; i < 240; i++) {
    if (i % 60 === 0) NG.hud.kill({ w: 'awm', c: 1, m: 5, co: 2, rv: 3, ai: 1 }, v);
    o.medals.step(1 / 60);
    const t = performance.now();
    o.medals.draw(o.x, o.view, o.d, 62 * o.view.u);
    T.push(performance.now() - t);
  }
  NG.hud.hush();
  T.sort((a, b) => a - b);
  return [T[120], T[236]];
});
ok(cost[0] < 1, `drawing them takes ${cost[0].toFixed(2)} ms, ${cost[1].toFixed(2)} at worst`);

ok(!p.errors.length, 'no errors');
await b.close();

/** a page of its own for every picture: one after the other in the same page takes the software renderer minutes */
const picture = async (name, mode, map, js) => {
  const { b, p } = await open({ w: 1440, h: 810, settings: { quality: 'medium', bots: mode === 'zones' ? 5 : 4, map } });
  await p.evaluate(mode => (NG.game.cfg.mode = mode), mode);
  await solo(p);
  await p.evaluate(mode => {
    const G = NG.game;
    if (G.cfg.mode !== mode) ((G.cfg.mode = mode), G.start(), (G.wait = 0));
  }, mode);
  await run(p, 0.6, 'for (const q of NG.game.players.values()) if (q.brain) q.brain.update = () => {};', false);
  await js(p);
  await p.evaluate(() => (document.getElementById('big').className = '')); // the name of the map at the start
  await p.evaluate(() => document.getAnimations().forEach(a => (a.pause(), (a.currentTime = 600))));
  await p.screenshot({ path: `${out}/m_${name}.jpg`, type: 'jpeg', quality: 88 });
  ok(!p.errors.length, `picture of ${name}`);
  await b.close();
};
/** everything that can be on the screen at the same time */
const full = async p => {
  await p.evaluate(() => {
    const G = NG.game,
      me = G.me,
      O = G.roster.filter(q => G.enemy(me, q)),
      V = me.s.p.clone().constructor;
    me.got = ['uav', null, null];
    me.run = 4;
    if (G.zones.length) (me.s.p.copy(G.zones[1].p), NG.local.mv.pos.copy(G.zones[1].p));
    const f = NG.local.dir();
    O.slice(0, 2).forEach((q, i) =>
      q.brain.mv.pos.copy(
        q.s.p
          .copy(me.s.p)
          .addScaledVector(f, 8 + i * 3)
          .add(new V(i * 1.2, 0, 0))
      )
    );
    G.addProj('g', O[0].id, 99, me.s.p.clone().add(new V(2, 0.2, 0)), new V(), false);
    NG.hud.kill({ w: 'awm', c: 1, m: 3, co: 2, rv: 3, hp: 180 }, O[0]);
    NG.hud.hurt(40, O[1].s.p);
    NG.hud.toast('UAV ready', 'Press 4');
    for (const [v, k] of [[O[0], me], [me, O[1]], [O[1], O[0]], [O[0], me], [O[1], me]]) NG.hud.feed({ w: 'awm', c: 1, ns: 1 }, v, k); // prettier-ignore
    for (let i = 0; i < 2; i++) NG.ui.note('Enemy airstrike incoming');
    NG.ui.chat(O[0], 'does anybody know where they come from');
  });
  await run(p, 2, '', false);
  await p.evaluate(() => {
    const G = NG.game,
      O = G.roster.filter(q => G.enemy(G.me, q));
    NG.hud.hit(O[0], 92, true, O[0].s.p.clone().setY(O[0].s.p.y + 1.6), false);
    NG.hud.kill({ w: 'python', c: 1, m: 4, hp: 180 }, O[1]);
    NG.hud.toast('UAV ready', 'Press 4');
    NG.hud.hurt(40, O[1].s.p);
    NG.hud.mark('killc');
  });
  await run(p, 0.3);
};
const dead = async p => {
  await p.evaluate(() => {
    const G = NG.game,
      A = G.roster[1];
    A.vs.clear();
    for (let i = 0; i < 3; i++) {
      G.spawn(G.me);
      G.kill(G.me, A, 'ak', true);
    }
  });
  await run(p, 0.7);
};
if (out) {
  fs.mkdirSync(out, { recursive: true });
  await Promise.all([picture('ffa', 'ffa', 'depot', full), picture('zones', 'zones', 'quarry', full)]);
  await Promise.all([picture('gun', 'gun', 'citadel', full), picture('dead', 'ffa', 'depot', dead)]);
}
