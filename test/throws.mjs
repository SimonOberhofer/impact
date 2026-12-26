// node test/throws.mjs [out.jpg]   everything a hand can throw: what each does, the one that is sent back, smoke, fire and the flash
import { open, solo, ok, run } from './_page.mjs';
import { AREAS, BLAST } from '../src/weapons/data.js';
const { b, p } = await open({ settings: { mode: 'ffa', bots: 3, map: 'depot', kits: undefined } });
await solo(p);
const r = await p.evaluate(() => {
  const G = NG.game,
    L = NG.local,
    d = 1 / 60,
    V = (x, y, z) => new L.mv.pos.constructor(x, y, z),
    bots = G.roster.filter(q => q.bot),
    [A] = bots,
    out = {},
    step = n => {
      for (let i = 0; i < n; i++) (NG.world.update(d), NG.step(d, true), NG.fx.update(d), NG.hud.draw(d));
    },
    kills = [],
    on = G.on.bind(G);
  G.on = e => (e.k === 'kill' && kills.push(e), on(e));
  // a long free stretch: two places that see each other, twelve metres apart
  const good = G.nav.good.map(n => V(n.x, n.y, n.z)),
    eye = V(0, 1.4, 0);
  let me, foe;
  for (const a of good) {
    foe = good.find(
      b =>
        Math.abs(b.y - a.y) < 0.05 &&
        Math.abs(a.distanceTo(b) - 12) < 0.8 &&
        G.world.col.los(a.clone().add(eye), b.clone().add(eye)) &&
        G.world.col.los(a.clone().setY(a.y + 0.3), b.clone().setY(b.y + 0.3))
    );
    if (foe) {
      me = a;
      break;
    }
  }
  // the bots stand still and do nothing
  for (const q of bots) {
    q.brain.update = function () {
      this.mv.pos.copy(q === A ? foe : me.clone().add(V(0, 60, 0)));
      this.mv.vel.set(0, 0, 0);
      this.mv.show(q.s);
      q.s.yaw = Math.atan2(foe.x - me.x, foe.z - me.z);
      q.safe = 0;
    };
  }
  const place = () => {
      for (const q of [A, G.me]) if (!q.alive) G.spawn(q);
      step(2);
      A.hp = A.sh = G.me.hp = G.me.sh = 100;
      A.traits = NG.rules.TRAITS; // it may have drawn a perk against explosions
      G.me.safe = A.safe = 0;
      L.mv.reset(me.clone(), Math.atan2(me.x - foe.x, me.z - foe.z));
      step(2);
      kills.length = 0;
    },
    at = (ty, back) => {
      const o = me.clone().add(eye),
        t = foe
          .clone()
          .add(V(0, 1.1, 0))
          .sub(o);
      G.launch(
        G.me,
        ty,
        o,
        t
          .normalize()
          .multiplyScalar(30)
          .add(V(0, 1, 0)),
        back
      );
    };
  out.dist = me.distanceTo(foe);
  for (const ty of ['g', 'sticky', 'fire', 'dagger', 'flash', 'smoke']) {
    G.clearAreas();
    place();
    at(ty);
    step(75); // it is there, has come off them and its fuse is over
    const o = (out[ty] = {
      areas: G.areas.map(z => z.a).join(),
      flames: G.blaze.n,
      life: A.alive ? A.hp + A.sh : 0,
      blind: A.blindT - G.time,
      picks: [...G.picks.values()].filter(k => k.y === 'dagger').length
    });
    if (ty === 'fire') {
      // how far it burns towards us without a gap
      const [z] = G.areas,
        way = me.clone().sub(z.p).setY(0).normalize();
      for (o.wide = 0; G.burns(z.p.clone().addScaledVector(way, o.wide));) o.wide += 0.1;
    }
    if (ty === 'smoke') {
      step(110);
      o.sees = G.inSight(me.clone().add(eye), foe.clone().add(eye));
    }
    step(ty === 'fire' ? 190 : 120);
    o.kill = kills.find(e => e.v === A.id);
  }
  // straight at somebody: what bounces comes off them and goes off when its fuse is over, not at the touch
  out.bump = {};
  for (const ty of ['g', 'flash', 'smoke']) {
    G.clearAreas();
    place();
    at(ty);
    const [q] = G.projs;
    let touched = -1,
      gone = -1;
    for (let i = 0; i < 160 && gone < 0; i++) {
      step(1);
      if (touched < 0 && q.fuse >= 0) [touched, out.bump[ty]] = [i, { off: q.p.distanceTo(foe), back: q.v.dot(foe.clone().sub(me)) < 0 }];
      if (!G.projs.includes(q)) gone = i;
    }
    out.bump[ty].after = (gone - touched) * d;
  }
  // through the keys: both of the loadout, and the ammunition for them comes back
  place();
  for (const [key, action] of [
    ['t1', 'grenade'],
    ['t2', 'tactical']
  ]) {
    L.bag[key] = 1;
    const poll = NG.input.poll.bind(NG.input);
    let n = 0;
    const before = G.pid;
    NG.input.poll = () => {
      const I = poll();
      n++;
      I[action] = n < 70;
      I[action + 'Edge'] = n === 1;
      return I;
    };
    step(130);
    NG.input.poll = poll;
    out['key ' + key] = { flew: G.pid - before, left: L.bag[key] };
    step(260);
  }
  // sent back: a grenade of the enemy at our feet
  place();
  G.clearAreas();
  G.launch(A, 'g', me.clone().add(V(0.6, 0.6, 0)), V(0, 0, 0));
  step(9);
  out.catchable = !!G.catchable(G.me);
  L.yaw = Math.atan2(me.x - foe.x, me.z - foe.z);
  L.pitch = -0.3;
  A.hp = 60;
  A.sh = 0;
  NG.input.edge.add('KeyG');
  step(1);
  out.caught = L.catch;
  step(150);
  out.back = kills.find(e => e.v === A.id);
  out.left = L.catch;
  out.pid = G.projs.length;
  // a sticky bomb that misses and lands right beside somebody
  place();
  G.clearAreas();
  const toFoe = foe.clone().sub(me).setY(0).normalize();
  G.launch(
    G.me,
    'sticky',
    foe
      .clone()
      .addScaledVector(toFoe, -0.8)
      .add(V(0, 1.2, 0)),
    V(0, -8, 0)
  );
  step(20);
  out.beside = { on: !!G.projs[0]?.on };
  step(70);
  out.beside.kill = kills.find(e => e.v === A.id);
  // a weak flash after a strong one, and a sticky bomb on somebody who dies and is back before it goes off
  place();
  const flash = s => (G.emit({ k: 'blind', t: A.id, b: G.myId, s }), A.blindT - G.time);
  out.dazed = [flash(3), flash(0.5)];
  at('sticky');
  for (let i = 0; i < 90 && !G.projs[0]?.on; i++) step(1);
  const [stuck] = G.projs,
    // on the skin, on the side it came from, and it turns with them
    side = () => {
      const o = stuck.p.clone().sub(A.s.p).setY(0),
        from = me.clone().sub(foe).setY(0);
      return [o.length(), (o.angleTo(from) * 180) / Math.PI];
    },
    turn = [side()];
  A.s.yaw += Math.PI / 2;
  G.cling(stuck);
  turn.push(side());
  out.skin = turn;
  G.kill(A, G.me, 'm4', false);
  step(1);
  G.spawn(A);
  step(1);
  out.freed = !!stuck && !stuck.on;
  // the killcam shows the fire that burned at that time, and the fire of the match is still the only one that counts
  G.clearAreas();
  place();
  A.hp = 1e4; // there is no film out of the eyes of the dead
  at('fire');
  step(90);
  G.kill(G.me, A, 'm4', false);
  for (let i = 0; i < 240 && !(G.replay.clip && G.replay.age > 1.6); i++) step(1);
  out.film = { on: !!G.replay.clip, flames: G.blaze.n, areas: G.areas.length };
  G.replay.stop();
  G.clearAreas();
  step(40); // whoever stood in it burns a moment longer
  out.out = G.blaze.n;
  return out;
});
ok(r.g.life < 60, `a frag at the body leaves hardly anything of a full life (${Math.round(r.g.life)} of 200)`);
ok(r.sticky.kill?.on, 'the one that sticks to somebody kills');
ok(!r.beside.on && r.beside.kill?.w === 'sticky', 'and it also kills whoever stands right beside it');
ok(r.dagger.kill?.w === 'dagger' && r.dagger.picks === 1, 'the throwing knife kills and lies there to be picked up');
ok(r.fire.areas === 'fire' && r.fire.kill?.w === 'fire', 'fire on the ground burns whoever stays in it');
ok(r.fire.flames > 20 && !r.g.flames && !r.out, `and it is there to see (${r.fire.flames} flames)`);
ok(r.fire.wide > AREAS.fire.r - 0.5, `it burns without a gap out to its edge (${r.fire.wide.toFixed(1)} m)`);
ok(r.film.on && r.film.flames > 20 && r.film.areas === 1, 'also in the killcam');
ok(!r.flash.kill && r.flash.blind > 0.5, `the flash blinds for a while (${r.flash.blind.toFixed(1)} s left)`);
ok(!r.smoke.kill && r.smoke.areas === 'smoke' && !r.smoke.sees, 'nobody sees through the smoke');
for (const [ty, { off, back, after }] of Object.entries(r.bump))
  ok(
    off < 2 && back && Math.abs(after - BLAST[ty].fuse) < 0.05,
    `${ty} bounces off somebody (${off.toFixed(1)} m from their feet) and goes off ${after.toFixed(2)} s later`
  );
for (const k of ['key t1', 'key t2']) ok(r[k].flew === 1 && r[k].left < 0.3, `${k}: one is thrown and used up`);
ok(r.catchable && r.caught === 'grenade' && r.back?.bk && !r.left && !r.pid, 'a grenade of the enemy goes back to where it came from');
ok(r.dazed[1] === r.dazed[0], 'a weaker flash does not end a stronger one');
ok(
  r.skin.every(([d]) => Math.abs(d - 0.2) < 0.02) && r.skin[0][1] < 30 && Math.abs(r.skin[1][1] - 90) < 30,
  `it holds on to the outside of the body and turns with it: ${r.skin.map(q => q.map(x => x.toFixed(1)))}`
);
ok(r.freed, 'a bomb stays with the body and does not follow into the next life');
// the rag of the Molotov burns from the moment in which the lighter is heard
const rag = await p.evaluate(() => {
  const { vm, sound, game: G } = NG;
  // dead since the killcam: coming back in the middle of it would put the weapon into the hands and end the lighting
  G.spawn(G.me);
  for (let i = 0; i < 90; i++) NG.step(1 / 60, true);
  const was = vm.kit,
    play = sound.play,
    out = [];
  let heard = false;
  sound.play = (n, o) => ((heard ||= n === 'lighter'), play.call(sound, n, o));
  vm.kit = { ...was, t1: 'fire' };
  vm.play('prime');
  for (let i = 0; i < 48; i++) {
    NG.step(1 / 60, true);
    out.push([vm.main?.t ?? -1, vm.held.fire.getObjectByName('flames').children[0].visible, heard]);
  }
  sound.play = play;
  vm.stop();
  vm.kit = was;
  return out;
});
const caught = rag.findLastIndex((q, i) => i && q[1] && !rag[i - 1][1]),
  strike = rag.findIndex(q => q[2]);
ok(
  strike > 0 && Math.abs(rag[caught]?.[0] - rag[strike][0]) < 0.05,
  `its rag catches fire with the lighter, ${rag[caught]?.[0].toFixed(2)} s after the key`
);
ok(!p.errors.length, 'no errors');
await b.close();
