// node test/steps.mjs   footsteps: faster is louder on every ground, sneaking is next to silent, walls and floors in between can be heard, feet and sounds go together
import { open, ok, run } from './_page.mjs';
import { loudness, otherStep, reach } from '../src/steps.js';
import { MOVE } from '../src/physics.js';
import { V } from '../src/util.js';
const speeds = [MOVE.crouch, MOVE.ads, MOVE.walk, MOVE.sprint],
  row = speeds.map(v => loudness(v, v === MOVE.crouch ? 1 : 0, 'stone'));
ok(
  row.every((v, i) => !i || v > row[i - 1] * 1.3) && row[0] < 0.12,
  `sneaking, aiming, walking, sprinting: ${row.map(v => v.toFixed(2))}, heard up to ${row.map(v => Math.round(reach(v)))} m`
);
ok(
  loudness(5, 0, 'soft') < loudness(5, 0, 'stone') && loudness(5, 0, 'stone') < loudness(5, 0, 'metal'),
  'grass swallows steps, metal gives them away'
);
const at = (x, y, z, open = true, friend = false) => otherStep(1, V(x, y, z), V(0, 1.6, 0), open, 0, friend),
  near = at(5, 0, 0),
  above = at(5, 4, 0, false),
  below = at(5, -4, 0, false);
ok(above.rate < 0.9 && below.rate > 1.04 && above.dull > 0.6 && near.dull === 0 && near.rate === 1, 'the floor above thuds, the one below echoes');
ok(
  at(29, 0, 0).vol < 0.05 && at(15, 0, 0).vol > 0.6 && at(5, 0, 0, true, true).vol < near.vol / 2,
  'it fades out towards its reach, friends are quieter'
);
const { b, p } = await open({ w: 320, h: 180, settings: { pri: 'm4', spe: 'awm' } });
await p.evaluate(() => {
  window.__raf = false;
  document.getElementById('bRange').click();
  NG.show(null);
  document.getElementById('click').hidden = true;
});
await run(p, 1.2, '', false);
const r = await p.evaluate(() => {
  const { game: G, local: L, sound: S, vm } = NG,
    heard = [],
    step = S.step,
    play = S.play,
    out = {};
  S.step = function (g, o) {
    heard.push({ g, ...o });
    return step.call(this, g, o);
  };
  S.play = function (n, o) {
    if (n === 'slide') heard.push({ g: n, ...o });
    return play.call(this, n, o);
  };
  const foe = [...G.players.values()].find(q => q.bot);
  for (const q of G.players.values()) if (q.bot) q.brain.update = () => {};
  L.mv.reset(L.mv.pos.clone().set(-6, 0.05, 30), 0);
  const go = (speed, crouch, slide) => {
    heard.length = 0;
    let feet = 0,
      last = Math.floor(foe.av.phase * 2);
    for (let i = 0; i < 90; i++) {
      Object.assign(foe.s, { grounded: true, sliding: !!slide, crouch });
      foe.s.p.set(-6 + Math.sin(i / 30), 0.02, 22);
      foe.s.v.set(0, 0, speed);
      NG.world.update(1 / 60);
      NG.step(1 / 60, true);
      const f = Math.floor(foe.av.phase * 2);
      if (f !== last) feet++;
      last = f;
    }
    const other = heard.filter(h => h.pos);
    return { n: other.length, feet, vol: Math.max(0, ...other.map(h => h.vol)), g: other[0]?.g };
  };
  out.sprint = go(8.3, 0);
  out.walk = go(5.8, 0);
  out.sneak = go(3.4, 1);
  out.slide = go(7, 1, true);
  foe.s.sliding = false;
  // the own feet
  heard.length = 0;
  const poll = NG.input.poll.bind(NG.input),
    walk = keys => {
      heard.length = 0;
      L.mv.reset(L.mv.pos.clone().set(-6, 0.05, 30), 0);
      L.yaw = 0;
      NG.input.poll = () => ({ ...poll(), z: -1, ...keys });
      for (let i = 0; i < 90; i++) (NG.world.update(1 / 60), NG.step(1 / 60, true));
      const own = heard.filter(h => !h.pos && h.g !== 'slide').slice(1);
      return [own.length, Math.max(0, ...own.map(h => h.vol))];
    };
  out.own = [walk({ sprint: true }), walk({}), walk({ crouch: true })];
  return out;
});
ok(
  r.sprint.n === r.sprint.feet && r.sprint.n >= 5 && r.sprint.n <= 7,
  `a sprinter: ${r.sprint.n} steps in 1.5 s, ${r.sprint.feet} feet on the ground, volume ${r.sprint.vol.toFixed(2)}`
);
ok(r.walk.vol < r.sprint.vol * 0.75 && r.sneak.n === 0, `walking ${r.walk.vol.toFixed(2)}, sneaking eight metres away ${r.sneak.n} steps`);
ok(r.slide.n === 1 && r.slide.g === 'slide', 'one sound for a slide');
ok(
  r.own.every(o => o[0] >= 2 && o[0] <= 7) && r.own[0][1] > r.own[1][1] * 1.3 && r.own[1][1] > r.own[2][1] * 1.8,
  `the own feet, sprinting, walking, sneaking: ${r.own.map(o => o[0] + ' steps at ' + o[1].toFixed(2)).join(', ')}`
);
await b.close();
if (p.errors.length) process.exitCode = 1;
