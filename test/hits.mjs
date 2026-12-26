// node test/hits.mjs [out.jpg]   a hit shows where it was, shield, body and head each in their own way; every cause of death throws the pieces differently and they come to rest; out.jpg: a sheet of both
import { open, ok, run } from './_page.mjs';
const out = process.argv[2];
const { b, p } = await open({ w: 480, h: 360, settings: { pri: 'm4', spe: 'awm', quality: out ? 'high' : 'low' } });
await p.evaluate(() => {
  window.__raf = false;
  document.getElementById('bRange').click();
  NG.show(null);
  document.getElementById('click').hidden = true;
});
await run(p, 1.2, '', false);
const r = await p.evaluate(draw => {
  const { game: G, local: L, fx } = NG,
    shots = [],
    out = {},
    step = n => {
      for (let i = 0; i < n; i++) (NG.world.update(1 / 60), NG.step(1 / 60, true), NG.fx.update(1 / 60));
    },
    pic = name => {
      if (!draw) return;
      NG.R.vmVisible = false;
      NG.R.render(1 / 60);
      shots.push([name, NG.R.gl.domElement.toDataURL('image/jpeg', 0.9)]);
    },
    foe = [...G.players.values()].find(q => q.bot),
    place = d => {
      L.mv.reset(L.mv.pos.clone().set(-6, 0.05, 30), 0);
      L.yaw = 0;
      L.pitch = -0.06;
      foe.s.p.set(-6, 0.02, 30 - d);
      foe.s.yaw = Math.PI; // face to face
      foe.brain.mv.pos.copy(foe.s.p);
    };
  for (const q of G.players.values())
    if (q.bot) {
      q.brain.update = () => {};
      if (q !== foe) q.s.p.set(12, 0, -30);
    }
  G.me.safe = 1e9;
  const events = [],
    emit = G.emit.bind(G);
  G.emit = (e, not) => (events.push(e), emit(e, not));
  const hit = (d, c, at, w = 'm4') => {
    foe.safe = 0;
    events.length = 0;
    G.handle(0, { k: 'hit', t: foe.id, d, c, w, q: [0, 0, -1], ...(at && { p: at }) });
    return events.find(e => e.k === 'dmg')?.p;
  };
  const fresh = () => {
    while (!foe.alive) {
      foe.respawnAt = 0.001;
      step(1);
    }
    foe.hp = foe.sh = 100;
    foe.av.revive();
    place(2.6);
    step(3);
    L.shake = 0;
  };
  fresh();
  out.kept = hit(10, 0, [0.2, 1.3, 0.1]);
  out.far = hit(10, 0, [40, -9, 7]);
  out.none = hit(10, 0) ?? null;
  // seen from him, his right is at our left: x is -0.2 there
  const zone = (at, c, sh, name) => {
    fresh();
    foe.sh = sh;
    fx.clear();
    foe.av.hit(sh > 0, c, L.dir(), 40, foe.s.p.clone().add({ x: at[0], y: at[1], z: at[2] }));
    fx.blood(foe.s.p.clone().add({ x: at[0], y: at[1], z: at[2] }), L.dir(), c, sh > 0);
    const s = [];
    foe.av.update(1 / 60, foe.s);
    fx.update(1 / 60);
    pic(name);
    for (let i = 0; i < 9; i++) {
      foe.av.update(1 / 60, foe.s);
      s.push([foe.av.twist.x, foe.av.leg.L.x, foe.av.leg.R.x, foe.av.hx.x]);
    }
    return [0, 1, 2, 3].map(k => s.reduce((m, q) => (Math.abs(q[k]) > Math.abs(m) ? q[k] : m), 0));
  };
  out.right = zone([-0.22, 1.35, 0.1], false, 0, 'body, his right');
  out.left = zone([0.22, 1.35, 0.1], false, 0, 'body, his left');
  out.leg = zone([-0.12, 0.45, 0.1], false, 0, 'leg');
  out.head = zone([0, 1.6, 0.1], true, 0, 'head');
  zone([0.05, 1.3, 0.12], false, 60, 'shield');
  fresh();
  foe.sh = 5;
  fx.clear();
  hit(10, 0, [0, 1.3, 0.12]);
  step(4);
  pic('shield breaks');
  // falling apart
  out.falls = {};
  for (const [w, c, at] of [
    ['mp5', 0, [0, 1.3, 0.12]],
    ['ak', 0, [0.1, 1.2, 0.12]],
    ['awm', 1, [0, 1.62, 0.1]],
    ['python', 0, [0.2, 1.3, 0.1]],
    ['r870', 0, [0, 1.25, 0.12]],
    ['knife', 0, null],
    ['grenade', 0, null],
    ['fusion', 0, [0, 1.25, 0.12]]
  ]) {
    fresh();
    fx.clear();
    const o = foe.s.p.clone();
    hit(500, c, at, w);
    foe.respawnAt = G.time + 9;
    step(6);
    pic(w);
    const bits = fx.p.filter(q => q.on).length;
    step(10);
    const D = foe.av.debris,
      chest = D.L.find(d => d.n === 'chest').p.distanceTo(o);
    step(56);
    if (w === 'ak') pic('ak, at rest');
    const low = Math.min(...D.L.map(d => d.p.y)),
      rest = D.L.filter(d => d.g || d.v.length() < 1).length / D.L.length,
      way = D.L.reduce((s, d) => s + d.p.distanceTo(o), 0) / D.L.length;
    step(22);
    if (w === 'ak') pic('ak, burning away');
    out.falls[w] = { chest, low, rest, way, bits };
    step(40);
    out.falls[w].gone = !foe.av.g.visible;
  }
  // every own hit has the same marker and tone, whatever it came from
  const say = (sh, w, c = false) => {
    fresh();
    foe.sh = sh;
    foe.safe = 0;
    const heard = [],
      play = L.sound.play;
    L.sound.play = (n, o = {}) => !o.pos && heard.push([n, o.vol, o.rate?.toFixed(2)].join());
    NG.hud.overlay.marks = [];
    if (w === 'm4') L.predict(foe, 12, w, c);
    G.damage(foe, G.me, 12, c, w, [0, 0, -1]);
    L.sound.play = play;
    return [...heard.sort(), NG.hud.overlay.marks.map(m => m.k)].join(' ');
  };
  out.same = {};
  for (const w of ['m4', 'sentry', 'drone', 'fire']) out.same[w] = [say(0, w), say(60, w)];
  // and so has a machine of the enemy
  const { id } = G.addGadget('sentry', foe, foe.s.p, 0) || [...G.gadgets.values()].pop(),
    foes = G.gadgets.get(id);
  NG.hud.overlay.marks = [];
  G.damage(foes, G.me, 12, false, 'fire', [0, 0, -1]);
  out.machine = NG.hud.overlay.marks.map(m => m.k).join();
  return { ...out, shots };
}, !!out);
ok(
  JSON.stringify(r.kept) === '[0.2,1.3,0.1]' && r.far.every(v => Math.abs(v) <= 2) && r.none === null,
  `the place of a hit goes along and stays on the body: ${r.kept} | ${r.far} | ${r.none}`
);
ok(
  r.right[0] * r.left[0] < 0 && Math.abs(r.right[0]) > 0.06,
  `the shoulders turn away from the side that was hit: ${r.right[0].toFixed(2)} and ${r.left[0].toFixed(2)}`
);
ok(r.leg[1] + r.leg[2] > 0.05 && r.leg[1] * r.leg[2] === 0 && Math.abs(r.leg[0]) < 1e-6, `one leg gives way: ${r.leg.map(v => v.toFixed(2))}`);
ok(Math.abs(r.head[3]) > 2 * Math.abs(r.left[3]), `the head snaps back: ${r.head[3].toFixed(2)}`);
for (const w in r.falls) {
  const f = r.falls[w];
  ok(
    f.gone && f.low > -0.02 && (['fusion', 'grenade'].includes(w) || f.rest > 0.6),
    `${w}: thrown ${f.way.toFixed(1)} m, ${Math.round(f.rest * 100)} % at rest, lowest ${f.low.toFixed(2)}, ${f.gone ? 'gone at the end' : 'still there'}`
  );
}
const bits = Object.values(r.falls).map(f => f.bits);
ok(Math.min(...bits) > 5 && Math.max(...bits) < 200, `every death throws something out, none of them too much: ${bits} particles`);
ok(r.falls.mp5.way < r.falls.python.way && r.falls.r870.way > r.falls.ak.way, 'heavy weapons throw further');
for (const w in r.same) ok(r.same[w].join() === r.same.m4.join() && /body/.test(r.same.m4[0]), `an own hit by ${w}: ${r.same[w].join(' | ')}`);
ok(r.machine === 'body', `fire marks a hit on a sentry: ${r.machine}`);
if (out) {
  await p.setViewportSize({ width: 1600, height: 1200 });
  await p.evaluate(shots => {
    const sheet = document.body.appendChild(document.createElement('div'));
    sheet.style = 'position:fixed;inset:0;display:grid;grid-template-columns:repeat(4,1fr);grid-auto-rows:300px;background:#111;z-index:999';
    sheet.innerHTML = shots
      .map(
        ([n, s]) =>
          `<div style="position:relative"><img src="${s}" style="width:100%;display:block"><b style="position:absolute;left:6px;top:4px;color:#fff;font:15px sans-serif">${n}</b></div>`
      )
      .join('');
  }, r.shots);
  await p.screenshot({ path: out, type: 'jpeg', quality: 86, fullPage: true });
}
await b.close();
if (p.errors.length) process.exitCode = 1;
