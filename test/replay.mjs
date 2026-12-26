// node test/replay.mjs [same|cam|skip|throw|end] [map]   the film of every weapon against the original (same), countdown and killcam (cam), skipping it (skip), a grenade in it and none from the last life (throw), tally, scoreboard and best kill of the round (end), with pictures -> /tmp/r_*.jpg
import { ok, open, run, solo } from './_page.mjs';
import { THROW } from '../src/weapons/clips.js';
const { b, p } = await open({
  w: 1440,
  h: 810,
  settings: { quality: 'medium', bots: process.argv[2] === 'end' ? 5 : 1, map: process.argv[3] || 'depot', skill: 2 }
});
const part = process.argv[2];
const shot = async n => {
  await p.evaluate(() =>
    document.getAnimations().forEach(a => {
      if (a.playState !== 'running') return;
      a.pause();
      a.currentTime = 400;
    })
  );
  await p.screenshot({ path: `/tmp/r_${n}.jpg`, type: 'jpeg', quality: 85 });
  await p.evaluate(() => document.getAnimations().forEach(a => a.effect.getComputedTiming().endTime < Infinity && a.finish()));
};
const get = f => p.evaluate(f);
/** plays until the condition holds; draws the last picture */
const until = async (cond, sec = 30, js = '') => {
  for (let t = 0; t < sec; t += 0.1) {
    if (await p.evaluate(c => new Function('G', 'L', `return ${c}`)(NG.game, NG.local), cond)) return true;
    await run(p, 0.1, js, false);
  }
  return false;
};
/** puts a bot in the open in front of me and waits for the inevitable */
const die = async () => {
  await until('G.me.alive && [...G.players.values()].some(q => q.bot && q.alive)', 9);
  await get(() => {
    const G = NG.game;
    for (const q of G.roster) if (q.bot) q.t1 = q.kit.t1 = 'grenade'; // there is no killcam of somebody who burns
    const me = G.me.s.p,
      A = [...G.players.values()].find(q => q.bot && q.alive),
      V = me.clone().constructor;
    let best = [0];
    for (let a = 0; a < 6.28; a += 0.1) {
      const d = new V(Math.sin(a), 0, Math.cos(a)),
        r = G.world.col.ray(me.clone().setY(me.y + 0.6), d, 14)?.dist ?? 14;
      if (r > best[0]) best = [r, d];
    }
    A.s.p.copy(me).addScaledVector(best[1], best[0] - 1);
    A.brain.mv.pos.copy(A.s.p);
  });
  return until('!G.me.alive', 60);
};
const cam = async () => {
  // ---------- countdown
  await solo(p, true);
  const from = await get(() => NG.game.left);
  await run(p, 0.5, 'NG.input.k.add("KeyW")');
  await shot('count');
  const at = await get(() => NG.game.me.s.p.toArray());
  await run(p, 2.2, 'NG.input.k.add("KeyW")');
  ok((await get(() => NG.game.wait)) > 0 && (await get(() => NG.game.left)) === from, 'the clock waits for the countdown');
  ok(
    await p.evaluate(a => NG.game.me.alive && Math.hypot(NG.game.me.s.p.x - a[0], NG.game.me.s.p.z - a[2]) < 0.05, at),
    'nobody walks during the countdown'
  );
  ok(
    await get(() => (NG.game.damage(NG.game.me, [...NG.game.players.values()][1], 90, false, 'm4', [0, 0, 0]), NG.game.me.sh === 100)),
    'nor gets hurt'
  );
  await run(p, 0.9, 'NG.input.k.add("KeyW")');
  ok(await p.evaluate(a => Math.hypot(NG.game.me.s.p.x - a[0], NG.game.me.s.p.z - a[2]) > 0.5, at), 'then it goes');
  await get(() => NG.input.k.clear());
  // ---------- killcam: stand still until a bot does it
  await get(() => {
    const { game: G } = NG,
      on = G.on.bind(G);
    G.on = e => {
      const eye = e.k === 'kill' && e.v === G.myId && G.players.get(e.b)?.brain?.mv;
      if (eye) {
        const flat = Math.cos(eye.pitch);
        window.aim = G.me.s.p.clone().set(-Math.sin(eye.yaw) * flat, Math.sin(eye.pitch), -Math.cos(eye.yaw) * flat);
        aim.w = e.w;
      }
      on(e);
    };
  });
  ok(await die(), 'a bot kills me');
  await run(p, 0.5);
  await shot('dead');
  ok(await until('G.replay.clip', 1), 'the killcam starts');
  ok(await get(() => NG.hud.frame.lid > 0.5 && NG.hud.frame.bars === 1), 'from behind closed bars');
  // the picture closest to the kill, and which way its camera looks
  const watch = `const { replay: r } = NG.game, gap = r.clip ? Math.abs(r.t - r.clip.kill) : 9;
    if (gap < (window.gap ?? 9)) { window.gap = gap; window.rode = !!r.ride; window.view = NG.R.camera.getWorldDirection(NG.game.me.s.p.clone()); }`;
  for (let i = 0; i < 32; i++) {
    await run(p, 0.1, watch, i === 8 || i === 25);
    if (i === 8) await shot('killcam');
    if (i === 25) await shot('killcam-end');
  }
  const { off, w, rode } = await get(() => ({ off: (view.angleTo(aim) * 180) / Math.PI, w: aim.w, rode }));
  if (rode) ok(['grenade', 'm79', 'rpg'].includes(w), `the killcam follows what flew (${w})`);
  else ok(off < 4, `the killcam looks where the killer (${w}) looked when it happened: ${off.toFixed(1)} degrees off`);
  ok(await until('G.me.alive', 3), 'back in the match afterwards');
  ok(await get(() => !NG.game.replay.busy && !NG.fx.mute && !NG.sound.mute), 'nothing left of the replay');
  // every weapon can show whatever hands may be busy with
  ok(
    await get(() => {
      const { replay: r, players } = NG.game,
        used = new Set();
      r.killcam({ b: [...players.keys()].find(id => id !== NG.game.myId), v: NG.game.myId, w: 'm4' }, NG.game.time);
      for (const id of Object.keys(NG.vm.models)) {
        r.hold(id);
        for (let act = 0; act < 16; act++) {
          r.vm.stop();
          r.hands(act);
          if (r.vm.busy) used.add(r.vm.busy);
        }
      }
      r.stop();
      return used.size > 7;
    }),
    'reloads and throws are shown'
  );
};
const skipping = async () => {
  await solo(p);
  const skip = async key => {
    await die();
    await until('G.replay.clip', 2);
    await run(p, 0.4);
    await p.evaluate(k => NG.input.edge.add(k), key);
    const t = await get(() => NG.game.time);
    await run(p, 0.05);
    const off = await get(() => !NG.game.replay.clip);
    await until('G.me.alive', 5);
    const e = await get(() => NG.game.time);
    ok(off && e - t < 1.3, `${key} skips the killcam, back after ${(e - t).toFixed(2)} s`);
  };
  await get(() => (NG.game.me.safe = 0));
  await skip('Space');
  await skip('M0');
  await get(() => (NG.S.killcam = false));
  await die();
  await run(p, 1.2);
  ok(await get(() => !NG.game.replay.clip), 'switched off in the settings it stays away');
  await get(() => (NG.S.killcam = true));
};
/** a bot throws a grenade: the arm goes back first, and the killcam starts early enough to show it */
const throwing = async () => {
  await solo(p);
  await run(p, 2.5, '', false);
  const r = await get(() => {
    const G = NG.game,
      A = [...G.players.values()].find(q => q.bot),
      d = 1 / 60,
      step = () => (NG.world.update(d), NG.step(d, true), NG.hud.draw(d)),
      mine = () => G.projs.find(q => q.ty === 'g' && q.id === A.id);
    A.brain.t1 = A.brain.t2 = 99;
    A.brain.throws(eye => A.brain.hurl(eye, { ty: 'g', speed: 17 }, G.me.s));
    let wait = 0,
      fly = 0;
    while (!mine() && wait < 1) (step(), (wait += d));
    // it goes off late: longer ago than an ordinary killcam reaches back
    const g = mine();
    while (g && fly < 2.3) {
      g.fuse = -1;
      g.v.set(0, 0.1, 0);
      G.me.safe = A.brain.sup = 9;
      Object.assign(A.brain, { t1: 99, t2: 99, cd: 1, slap: 9 });
      step();
      fly += d;
    }
    G.me.safe = 0;
    G.damage(G.me, A, 400, false, 'grenade', [0, 0, 0]);
    for (let t = 0; !G.replay.clip && t < 2; t += d) step();
    const c = G.replay.clip,
      at = c?.flights.find(f => f.by === A.id)?.path[0][0];
    let seen = false;
    while (G.replay.clip && G.replay.t < at) (step(), (seen ||= NG.vm.busy === 'prime'));
    return { wait, seen, lead: at - c?.from };
  });
  ok(Math.abs(r.wait - THROW.prime - THROW.release) < 0.05, `a bot has the grenade in its hand for ${r.wait.toFixed(2)} s before the grenade flies`);
  ok(r.lead > 0.5, `the killcam starts ${r.lead.toFixed(2)} s before the throw`);
  ok(r.seen, 'and shows it through the eyes of the bot');
  // it dies with the next one in its hand, comes back and shoots: nothing of it is left, neither in its hand nor in the film
  const q = await get(() => {
    const G = NG.game,
      A = [...G.players.values()].find(q => q.bot),
      d = 1 / 60,
      step = () => (NG.world.update(d), NG.step(d, true), NG.hud.draw(d)),
      calm = n => {
        for (let i = 0; i < n; i++) (Object.assign(A.brain, { t1: 99, t2: 99, cd: 1, slap: 9, wait: 9 }), step());
      };
    G.replay.stop();
    for (const x of [A, G.me]) if (!x.alive) G.spawn(x);
    calm(30);
    A.brain.throws(() => {});
    for (let i = 0; i < 40; i++) step();
    G.kill(A, G.me, 'm4', false);
    calm(5);
    G.spawn(A);
    calm(150);
    const held = A.av.action.arm.held;
    G.me.safe = 0;
    G.damage(G.me, A, 400, false, 'm4', [0, 0, 0]);
    for (let t = 0; !G.replay.clip && t < 2; t += d) step();
    const film = !!G.replay.clip,
      busy = new Set();
    for (let i = 0; i < 400 && G.replay.clip; i++) (step(), busy.add(NG.vm.busy));
    return { held, film, busy: [...busy].filter(Boolean) };
  });
  ok(
    q.film && !q.held && !q.busy.some(n => /prime|throw/.test(n)),
    `a grenade from the last life is not in the killcam (${q.busy.join() || 'free hands'})`
  );
};
const end = async () => {
  await solo(p);
  await run(p, 0.5);
  // ---------- tally
  const tally = await get(() => {
    const G = NG.game,
      [A] = [...G.players.values()].filter(q => q.bot),
      seen = [],
      on = G.replay.note.bind(G.replay);
    G.replay.note = e => (e.k === 'kill' && seen.push([e.run, e.rv]), on(e));
    A.vs.clear();
    G.me.vs.clear();
    for (let i = 0; i < 3; i++) {
      G.kill(G.me, A, 'm4', false);
      G.spawn(G.me);
    }
    if (!A.alive) G.spawn(A);
    G.kill(A, G.me, 'awm', true);
    G.replay.note = on;
    return JSON.stringify(seen);
  });
  ok(tally === '[[1,0],[2,0],[3,0],[1,3]]', 'unanswered kills are counted and paid back: ' + tally);
  await run(p, 0.35);
  await shot('revenge');
  await p.evaluate(() => {
    window.__raf = true;
    NG.input.k.add('Tab');
    window.__f && requestAnimationFrame(window.__f);
  });
  await p.waitForFunction(() => !document.getElementById('board').hidden, null, { timeout: 8000 }).catch(() => 0);
  ok(await get(() => !document.getElementById('board').hidden), 'Tab opens the scoreboard');
  await shot('board');
  await p.evaluate(() => {
    NG.input.k.delete('Tab');
    window.__raf = false;
  });
  await get(() => (document.getElementById('board').hidden = true));
  // ---------- which one is the best
  const best = await get(() => {
    const G = NG.game,
      r = G.replay,
      [A, B, C] = [...G.players.keys()],
      t = G.time,
      out = [],
      kill = (b, v, more) => r.rate({ k: 'kill', b, v, w: 'm4', ds: 10, ...more }, G.time);
    const play = f => {
      r.best = r.next = null;
      r.runs.clear();
      G.time = t;
      f();
      out.push(
        `${r.next.e.b}:${r.next.run.length}:${r
          .titles(r.next.run)
          .map(m => m.name)
          .join('/')}`
      );
    };
    play(() => (kill(A, B, { w: 'awm', ns: 1, c: 1 }), (G.time += 9), kill(B, C, { st: 8, m: 1 })));
    play(() => (kill(A, B, { c: 1 }), kill(B, C), (G.time += 2), kill(B, C), (G.time += 2), kill(B, C)));
    play(() => (kill(A, B), (G.time += 2), kill(B, A), kill(A, C, { gh: 1 }), (G.time += 1), kill(B, C, { ai: 1 })));
    r.best = r.next = null;
    r.runs.clear();
    G.time = t;
    return [out.join(' '), `${A}:1:No Scope/Headshot Kill ${B}:3:Triple Kill ${B}:2:Double Kill/Airborne`];
  });
  ok(best[0] === best[1], 'a no scope beats a plain kill in a long streak, three kills beat a headshot: ' + best[0]);
  // ---------- best kill
  await until('G.replay.best', 40);
  const s = await get(() => {
    NG.game.left = 0.01;
    return NG.game.replay.finaleTime();
  });
  await run(p, 0.1);
  ok(await get(() => NG.game.phase === 'end' && NG.game.replay.busy), `the round ends with its best kill, ${s.toFixed(1)} s`);
  await run(p, 0.5);
  await shot('result');
  ok(await until('G.replay.clip', 3), 'it starts');
  ok(await get(() => /^Play of the Game/.test(document.getElementById('cam').textContent)), 'titled Play of the Game');
  await until('G.replay.t > G.replay.clip.kill - 0.05', 9);
  await run(p, 0.1);
  await shot('best');
  ok(await until('!G.replay.busy', 5), 'it ends');
  await p.evaluate(() => {
    window.__raf = true;
    window.__f && requestAnimationFrame(window.__f);
  });
  await p.waitForTimeout(2500);
  await p.screenshot({ path: '/tmp/r_end.jpg', type: 'jpeg', quality: 85 });
  await get(() => (window.__raf = false));
  ok(await until('G.phase === "play" && G.wait > 0', 14), 'the next round begins with a countdown');
};
/** everything a weapon does, played by me and then compared with the film of it, picture by picture */
const same = async () => {
  await solo(p);
  await run(p, 0.5);
  const all = await get(() => {
    const { game: G, local: L, vm, input: I } = NG,
      r = G.replay,
      d = 1 / 60,
      B = [...G.players.values()].find(q => q.bot),
      out = {},
      step = () => (NG.world.update(d), NG.step(d, true), NG.hud.draw(d)),
      look = (eye, dir) => ({
        dir,
        fov: NG.R.camera.fov,
        ads: eye.ads,
        charge: eye.charge || 0,
        heat: eye.heat || 0,
        loose: eye.loose,
        gun: vm.gun.position.clone(),
        hands: vm.busy || '',
        way: vm.main ? vm.main.t / vm.main.dur : 0,
        bolt: vm.fireC?.t ?? -1
      });
    B.brain.update = () => {};
    G.wait = 0;
    L.set.killcam = true;
    for (const id of Object.keys(vm.models)) {
      const live = [];
      if (!G.me.alive) G.spawn(G.me);
      G.me.hp = 100;
      I.k.clear();
      L.inv = { ...L.inv, [id]: { mag: 99, res: 99 } };
      L.slots = [id, null, null, null];
      L.equip(id);
      Object.assign(L.it, { mag: id === 'rpg' || id === 'm79' ? 1 : L.w.mag });
      L.next = 0;
      let kill = 0;
      for (let i = 0; i < 300; i++) {
        const t = i * d;
        I.k[t < 0.7 ? 'add' : 'delete']('KeyW');
        I.mb[2] = +(t > 0.9 && t < 2.6);
        const pull = t > 1.4 && t < 2.5;
        I.mb[0] = +pull;
        if (pull && i % 12 === 0) I.edge.add('M0');
        if (Math.abs(t - 2.8) < d / 2) I.edge.add('KeyR');
        L.yaw += 0.004;
        step();
        live.push({ t: G.time, ...look(L, L.dir()) });
        if (Math.abs(t - 3.4) < d / 2) kill = G.time;
      }
      const e = { k: 'kill', b: G.myId, v: B.id, w: id };
      r.play(r.cut({ e, kill, from: kill - 3, to: kill + 0.8 }));
      const o = { aim: 0, fov: 0, ads: 0, charge: 0, heat: 0, loose: 0, gun: 0, way: 0, bolt: 0, hands: 0, n: 0 };
      while (r.clip) {
        step();
        if (!r.clip) break;
        const f = look(r.eye, L.dir.call({ yaw: r.eye.s.yaw, pitch: r.eye.s.pitch, rec: [0, 0] })),
          near = live.filter(x => Math.abs(x.t - r.t) < 0.021);
        if (!near.length) continue;
        // a picture may be up to one frame off
        const min = g => Math.min(...near.map(g));
        o.n++;
        const aim = (min(x => x.dir.angleTo(f.dir)) * 180) / Math.PI;
        o.aim = Math.max(o.aim, aim);
        for (const k of ['fov', 'ads', 'charge', 'heat', 'loose'])
          o[k] = Math.max(
            o[k],
            min(x => Math.abs(x[k] - f[k]))
          );
        o.gun = Math.max(
          o.gun,
          min(x => x.gun.distanceTo(f.gun))
        );
        if (!near.some(x => x.hands === f.hands)) o.hands++;
        else if (f.hands)
          o.way = Math.max(
            o.way,
            min(x => (x.hands === f.hands ? Math.abs(x.way - f.way) : 9))
          );
        o.bolt = Math.max(
          o.bolt,
          min(x => Math.abs(x.bolt - f.bolt))
        );
      }
      o.shown = o.n && live.some(x => x.ads === 1 || x.hands) && live.some(x => x.bolt >= 0 || x.hands === 'slash' || x.charge > 0.5);
      out[id] = o;
    }
    return out;
  });
  const limit = { aim: 1.6, ads: 0.25, charge: 0.05, heat: 0.1, loose: 0.1, gun: 0.08, bolt: 0.05, hands: 14 };
  for (const [id, o] of Object.entries(all)) {
    const bad = Object.keys(limit).filter(k => !(o[k] <= limit[k]));
    ok(o.shown && !bad.length, `${id}: the film shows what I saw, aim within ${o.aim.toFixed(1)} degrees ${bad.map(k => `${k} ${o[k]}`)}`);
  }
};
if (!part || part === 'same') await same();
if (!part || part === 'cam') await cam();
if (!part || part === 'skip') await skipping();
if (!part || part === 'throw') await throwing();
if (!part || part === 'end') await end();
ok(!p.errors.length, 'no errors');
await b.close();
