// node test/range.mjs [out.jpg ...]   the Shooting Range: targets on their posts and back again, every weapon without end, streaks again and again
import { open, ok, run } from './_page.mjs';
const { b, p } = await open({ w: 640, h: 360, settings: { pri: 'm4', spe: 'awm' } });
await p.evaluate(() => {
  window.__raf = false;
  document.getElementById('bRange').click();
  NG.show(null);
  document.getElementById('click').hidden = true;
});
await run(p, 1.5, '', false);
const r = await p.evaluate(() => {
  const { game: G, local: L, input: I } = NG,
    step = n => {
      for (let i = 0; i < n; i++) (NG.world.update(1 / 60), NG.step(1 / 60, true), NG.fx.update(1 / 60));
    },
    out = {},
    bots = G.roster.filter(q => q.bot);
  out.names = bots.map(q => q.name);
  out.dist = bots.map(q => L.mv.pos.distanceTo(q.s.p));
  out.clock = G.left;
  out.slots = [...L.slots];
  out.endless = L.slots.every(s => L.inv[s].res === Infinity || s === 'knife');
  // everybody can be hit from the line
  out.seen = bots.filter(q => {
    q.s.crouch; // the one who ducks shows the head
    const eye = G.R.camera.position.clone().setZ(34),
      head = q.s.p.clone().setY(q.s.p.y + 1.55 - 0.5 * q.s.crouch);
    return [-6, -3, 0, 3, 6].some(x => G.world.col.los(eye.clone().setX(x), head));
  }).length;
  // a blast throws one, it walks back
  const v = bots[4],
    home = v.s.p.clone();
  v.brain.mv.impulse(v.s.p.clone().set(6, 5, 0));
  step(12);
  out.thrown = v.s.p.distanceTo(home);
  step(240);
  out.back = v.s.p.distanceTo(home);
  // nine kills, all three streaks, and the first one again after three more
  const got = [];
  for (let i = 0; i < 12; i++) {
    const q = bots[i % 4];
    while (!q.alive) step(10);
    G.handle(0, { k: 'hit', t: q.id, d: 400, c: 0, w: 'm4', q: [0, 0, -1] });
    got.push(G.me.got.map(x => +!!x).join(''));
    if (i === 8) G.me.got = [null, null, null];
    step(40);
  }
  out.got = got;
  out.kills = G.me.k;
  out.phase = G.phase;
  // a new loadout counts at once
  G.req({ k: 'load', pri: 'ak', spe: 'fusion' });
  step(1);
  out.now = L.id + ' ' + L.slots[1];
  return out;
});
console.log(JSON.stringify(r.names), r.dist.map(x => x.toFixed(0)).join(' '));
ok(
  r.names.length === 7 && r.names.every(n => / m$/.test(n)) && r.seen === 7,
  'seven targets, named by their distance, all of them in reach of a shot from the line'
);
ok(r.endless && r.slots.length === 4 && r.slots[3] === 'rpg', `no weapon runs dry: ${r.slots}`);
ok(r.clock === null || r.clock === Infinity, 'no clock');
ok(r.thrown > 0.6 && r.back < 0.6, `a target that is thrown ${r.thrown.toFixed(1)} m comes back`);
ok(r.got[8] === '111' && r.got[11] === '100' && r.phase === 'play', `streaks come again: ${r.got}`);
ok(r.now === 'ak fusion', 'another loadout is in the hands at once');
const shots = process.argv.slice(2);
if (shots.length) {
  await p.setViewportSize({ width: 1280, height: 720 });
  for (const [i, [x, z, yaw, pitch]] of [
    [0, 38, 0, 0],
    [2, 24, -1.4, -0.05]
  ].entries()) {
    if (!shots[i]) continue;
    await run(p, 0.3, `NG.local.mv.pos.set(${x},0.05,${z});NG.local.mv.prev.copy(NG.local.mv.pos);NG.local.yaw=${yaw};NG.local.pitch=${pitch}`);
    await p.screenshot({ path: shots[i], type: 'jpeg', quality: 85 });
  }
}
await b.close();
if (p.errors.length) process.exitCode = 1;
