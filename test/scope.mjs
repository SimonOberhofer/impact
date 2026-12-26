// node test/scope.mjs [url]   shooting through a scope: nothing may fill the view behind low cover, no jumps in zoom, kills you can feel
import { open, ok, run, solo } from './_page.mjs';
const { b, p } = await open({
  ...(process.argv[2] ? { url: process.argv[2] } : {}),
  w: 480,
  h: 270,
  settings: { quality: 'medium', pri: 'm16', spe: 'awm', map: 'depot' },
  init: () => (window.Worker = undefined)
});
await solo(p);
await run(p, 0.4, '', false);

// ---------- behind low cover
/** a place right behind a block that reaches up to just below the eyes; all bots are parked out of sight */
const spot = await p.evaluate(() => {
  const { game: G, local: L, world: W } = NG,
    V = (x, y, z) => L.mv.pos.clone().set(x, y, z),
    down = V(0, -1, 0);
  for (const q of G.players.values())
    if (q.bot) {
      q.brain.update = () => {};
      q.s.p.set(0, -30, 0);
    }
  G.me.safe = 1e9;
  for (let x = -W.map.bounds.x; x < W.map.bounds.x; x += 0.2)
    for (let z = -W.map.bounds.z; z < W.map.bounds.z; z += 0.2)
      for (let i = 0; i < 4; i++) {
        const yaw = (i * Math.PI) / 2,
          d = V(-Math.sin(yaw), 0, -Math.cos(yaw)),
          g = W.col.ray(V(x, 9, z), down, 12);
        if (!g || g.normal.y < 0.95 || Math.abs(g.point.y) > 0.1) continue;
        const y = g.point.y,
          wall = W.col.ray(V(x, y + 0.9, z), d, 0.6);
        if (!wall || wall.dist < 0.45 || W.col.ray(V(x, y + 1.6, z), d, 12)) continue;
        const top = W.col.ray(V(x, y + 1.64, z).addScaledVector(d, wall.dist + 0.15), down, 0.5);
        if (top && y + 1.64 - top.point.y < 0.3) return { x, y, z, yaw, pitch: Math.atan2(top.point.y - y - 1.64, wall.dist) - 0.03 };
      }
});
ok(spot, 'found low cover to hide behind');
/** the round view as brightness values 0..255 */
const look = () =>
  p.evaluate(() => {
    const { R } = NG,
      c = document.createElement('canvas'),
      x = c.getContext('2d'),
      s = 128;
    c.width = c.height = s;
    R.vmVisible = true;
    R.render(1 / 60);
    const h = R.gl.domElement.height * 0.5,
      w = R.gl.domElement.width;
    x.drawImage(R.gl.domElement, (w - h) / 2, h / 2, h, h, 0, 0, s, s);
    const d = x.getImageData(0, 0, s, s).data;
    return Array.from({ length: s * s }, (_, i) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]));
  });
const share = (a, f) => a.filter(f).length / a.length;
for (const [gun, key] of [
  ['m16', 'Digit1'],
  ['awm', 'Digit2']
]) {
  await p.evaluate(
    ([s, key]) => {
      const L = NG.local;
      NG.fx.clear();
      L.mv.reset(L.mv.pos.clone().set(s.x, s.y + 0.02, s.z), s.yaw);
      L.yaw = s.yaw;
      L.pitch = s.pitch;
      NG.input.mb[2] = 1;
      NG.input.edge.add(key);
    },
    [spot, key]
  );
  const still = 'NG.local.rec=[0,0];NG.local.recT=[0,0];NG.local.shake=0;';
  await run(p, 1, still, false);
  const before = await look(),
    was = await p.evaluate(() => [NG.local.id, NG.local.scoped, NG.local.range]);
  ok(was[0] === gun && was[1] === 1 && was[2] < 1.3, `${gun}: aiming at the own cover, ${was[2].toFixed(2)} m away`);
  await run(p, 1 / 60, still + `NG.input.edge.add('M0')`, false);
  const flash = await look();
  await run(p, 0.35, still, false);
  const after = await look(),
    white = share(flash, v => v > 245) - share(before, v => v > 245),
    left = share(after, (v, i) => Math.abs(v - before[i]) > 40);
  ok(white < 0.1, `${gun}: the shot whites out ${(white * 100).toFixed(1)} % of the view`);
  ok(left < 0.12, `${gun}: a moment later ${(left * 100).toFixed(1)} % of the view is still covered`);
}

// ---------- sights and scopes turn at a speed of their own, with mouse and controller
const turn = await p.evaluate(() => {
  const { local: L, S } = NG,
    was = [L.id, L.ads, S.adsSens, S.scopeSens],
    speed = (id, ads, I) => {
      L.id = id;
      L.ads = ads;
      return Math.abs(L.look(1 / 60, { lx: 0, ly: 0, px: 0, py: 0, ...I }).yaw);
    },
    // how much faster a weapon turns once both settings are changed
    factor = (id, ads, I) => {
      S.adsSens = S.scopeSens = 1;
      const a = speed(id, ads, I);
      S.adsSens = 2;
      S.scopeSens = 0.5;
      return speed(id, ads, I) / a;
    },
    assist = L.assist;
  L.assist = () => ({ yaw: 0, pitch: 0, slow: 1 });
  const all = [{ lx: 10 }, { pad: true, px: 1 }].map(I => [
    factor('m4', 1, I),
    factor('m16', 1, I),
    factor('awm', 1, I),
    factor('m4', 0, I),
    factor('awm', 0, I)
  ]);
  L.assist = assist;
  [L.id, L.ads, S.adsSens, S.scopeSens] = was;
  return all;
});
turn.forEach((q, i) =>
  ok(
    q.map(x => x.toFixed(2)).join() === '2.00,0.50,0.50,1.00,1.00',
    `${i ? 'controller' : 'mouse'}: sight, two scopes, and from the hip twice: ${q.map(x => x.toFixed(2))}`
  )
);

// ---------- zoom, eyepiece, kills, glints
const r = await p.evaluate(() => {
  const { local: L, input: I, game: G, fx, R, world: W } = NG,
    out = {},
    step = (dt = 1 / 60) => {
      W.update(dt);
      NG.step(dt, true);
      fx.update(dt);
    },
    wait = n => {
      for (let i = 0; i < n; i++) step();
    },
    foe = [...G.players.values()].find(q => q.bot);
  // scoped with one weapon, then the other: how far does the zoom move within one frame
  let last = R.zoom,
    jump = 1;
  I.edge.add('Digit1');
  for (let i = 0; i < 40; i++) {
    step();
    jump = Math.max(jump, last / R.zoom, R.zoom / last);
    last = R.zoom;
  }
  out.jump = jump;
  // while the eyepiece opens, the weapon may only vanish once the surroundings are dark
  I.mb[2] = 0;
  wait(40);
  I.mb[2] = 1;
  out.bare = 0;
  for (let i = 0; i < 60; i++) {
    step(1 / 240);
    if (!NG.vm.root.visible && R.final.u.scope.value < 0.3) out.bare++;
  }
  // the punch of a headshot kill
  const z = R.zoom;
  L.killFeel(true, 0);
  out.rim = R.final.u.kill.value;
  let punch = 0;
  for (let i = 0; i < 12; i++) {
    step();
    punch = Math.max(punch, R.zoom / z - 1);
  }
  out.punch = punch;
  wait(60);
  out.rest = Math.abs(R.zoom / z - 1);
  // an enemy sniper looking at you is as bright at 240 frames a second as at 60
  foe.alive = true;
  Object.assign(foe.s, { weapon: 'awm', ads: true, yaw: 0, pitch: 0 });
  // a clear line is needed, so the wall test is out of the way for this one
  const los = W.col.los;
  W.col.los = () => true;
  out.glint = [60, 240].map(hz => {
    fx.clear();
    let n = 0;
    for (let i = 0; i < hz / 10; i++) {
      foe.s.p.set(L.cam.position.x, L.cam.position.y - 1.6, L.cam.position.z + 20);
      L.glints();
      fx.update(1 / hz);
      n = fx.g.instanceCount;
    }
    return n;
  });
  W.col.los = los;
  // so are the marks of an airstrike
  out.marks = [60, 240].map(hz => {
    // sparks come by chance, so it takes the mean of a few
    let n = 0;
    for (let k = 0; k < 12; k++) {
      fx.clear();
      G.mark(L.mv.pos.clone());
      for (let i = 0; i < hz / 2; i++) {
        G.stepStrikes(1 / hz);
        fx.update(1 / hz);
      }
      G.beacons = [];
      n += fx.g.instanceCount / 12;
    }
    return Math.round(n);
  });
  // an explosion nearby shakes the picture through the scope no more than without it
  const jolt = down => {
    I.mb[2] = down;
    wait(60);
    let most = 0;
    for (let i = 0; i < 30; i++) {
      L.shake = 1;
      L.rec = [0, 0];
      L.recT = [0, 0];
      step();
      most = Math.max(most, Math.abs(L.cam.rotation.x - L.pitch) * R.zoom);
    }
    return most;
  };
  out.jolt = [jolt(0), jolt(1)];
  // on a client: the state that already contains a hit arrives before its confirmation
  const feel = L.killFeel,
    host = G.isHost,
    buf = new ArrayBuffer(29),
    d = new DataView(buf);
  let kills = 0;
  L.killFeel = () => kills++;
  G.isHost = false;
  Object.assign(foe, { hp: 100, sh: 100, pend: 0, preK: 0, safe: 0, resistT: 0 });
  const state = (hp, sh) => {
    d.setUint8(3, 1);
    G.write(d, 4, { id: foe.id, alive: true, hp, sh }, foe.s, 0);
    G.gotState(0, buf);
  };
  L.predict(foe, 90, 'awm', false);
  state(100, 10);
  L.predict(foe, 90, 'awm', false);
  out.early = kills;
  L.confirm({ d: 90 }, foe);
  L.confirm({ d: 90 }, foe);
  Object.assign(foe, { hp: 20, sh: 0 });
  L.predict(foe, 30, 'awm', false);
  out.sure = kills;
  L.confirm({ d: 30 }, foe);
  state(90, 0);
  out.healed = foe.hp;
  L.killFeel = feel;
  G.isHost = host;
  return out;
});
ok(r.jump < 1.35, `changing weapons while scoped moves the zoom by at most ${((r.jump - 1) * 100).toFixed(0)} % per frame`);
ok(r.bare === 0, 'the weapon stays until the eyepiece covers it');
ok(r.rim === 1 && r.punch > 0.004 && r.punch < 0.03, `a headshot kill lights the rim and pushes in by ${(r.punch * 100).toFixed(2)} %`);
ok(r.rest < 0.001, 'and the zoom comes back to where it was');
ok(r.glint[0] > 0 && r.glint[0] === r.glint[1], `sniper glint draws ${r.glint} sprites at 60 and 240 frames a second`);
ok(Math.abs(r.marks[0] / r.marks[1] - 1) < 0.25, `airstrike marks draw ${r.marks} sprites at 60 and 240 frames a second`);
ok(r.jolt[1] < r.jolt[0] * 1.4, `a jolt moves the scope picture ${(r.jolt[1] / r.jolt[0]).toFixed(1)} times as far as the open view`);
ok(r.early === 0 && r.sure === 1 && r.healed === 90, `kills are felt early on a client, but only real ones (${r.early}, ${r.sure})`);
await b.close();
if (p.errors.length) process.exitCode = 1;
