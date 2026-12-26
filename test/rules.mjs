// node test/rules.mjs   healing after a kill, Shockwave, Overdrive and Airstrike, resistances and explosive shots, stepped by hand
import { open } from './_page.mjs';
// the menu shows the very map the match is played on, which once left the bots with the paths of another one
const init = () => {
  const r = Math.random;
  Math.random = () => 0.07; // Depot, the second of the maps
  addEventListener('DOMContentLoaded', () => (window.__dice = r));
};
const { b, p } = await open({ w: 480, h: 270, settings: { bots: 2, map: 'depot' }, init });
await p.evaluate(() => {
  Math.random = window.__dice;
  window.__raf = false;
  window.menuMap = NG.world.id;
  document.getElementById('bSolo').click();
  NG.game.wait = 0;
  NG.show(null);
  document.getElementById('click').hidden = true;
});
const out = await p.evaluate(() => {
  const { game: G, local: L } = NG,
    res = [],
    ok = (c, t) => res.push([!!c, t]),
    run = s => {
      for (let i = 0; i < Math.round(s * 60); i++) {
        NG.world.update(1 / 60);
        NG.step(1 / 60, true);
        NG.fx.update(1 / 60);
        NG.hud.draw(1 / 60);
      }
    };
  run(0.3);
  ok(window.menuMap === G.world.id, 'menu and match on the same map: ' + G.world.id);
  ok(
    G.world.map.spawns.every(s => Math.abs(G.nav.near(s.p).y - s.p.y) < 0.4 && G.nav.path(s.p, G.world.map.center)),
    'bots know the paths of this map'
  );
  const me = G.me,
    [A, B] = [...G.players.values()].filter(q => q.bot),
    V = me.s.p.clone().constructor;
  for (const q of [A, B]) q.brain.update = () => {};
  const home = me.s.p.clone();
  const place = (q, d) => {
    if (!q.alive) G.spawn(q);
    q.safe = 0;
    q.hp = q.sh = 100;
    const f = L.dir().setY(0).normalize();
    q.s.p.copy(home).addScaledVector(f, d);
    q.brain.mv.pos.copy(q.s.p);
    q.s.v.set(0, 0, 0);
  };
  const full = q => q.hp + q.sh;
  // face the longest free direction
  let best = [0, 0];
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * 6.283,
      h = G.world.col.ray(home.clone().add(new V(0, 1, 0)), new V(-Math.sin(a), 0, -Math.cos(a)), 60)?.dist ?? 60;
    if (h > best[0]) best = [h, a];
  }
  L.yaw = best[1];
  L.pitch = 0;

  me.wild = 'ghost'; // one grenade, not two
  // a kill brings two plates, and the health begins to come back at once. Plates never come back by themselves
  place(A, 6);
  place(B, 60);
  me.safe = 0;
  me.sh = 0;
  me.hp = 30;
  me.lastHit = G.time;
  G.kill(A, me, 'm4', false);
  const heals = [`${me.hp}+${me.sh}`];
  me.sh = 40;
  for (const sec of [3.8, 1.2, 1.7, 2.2]) {
    run(sec);
    heals.push(`${Math.round(me.hp / 10) * 10}+${Math.round(me.sh / 10) * 10}`);
  }
  ok(heals.join() === '30+50,100+40,100+40,100+40,100+40', 'healing after a kill and without hits: ' + heals);

  // resistance
  const hit = d => {
    me.hp = me.sh = 100;
    G.damage(me, B, d, false, 'm4', [0, 0, 0]);
    return 200 - full(me);
  };
  ok(hit(60) === 60, 'plain damage');
  me.got[2] = 'drive';
  G.castStreak(me, 'drive');
  ok(hit(60) === 39, 'overdrive takes a third off');
  me.hp = 50;
  me.sh = 0;
  me.lastHit = G.time;
  run(1);
  ok(Math.abs(full(me) - 80) < 2.5, 'overdrive heals 30 a second: ' + full(me).toFixed(1));
  me.resistT = me.driveT = 0;

  // casting through the key, one by one
  const cast = u => {
    run(1.6); // the previous animation has to end
    const tier = u === 'drive' ? 2 : 1;
    me.got[tier] = u;
    L.mv.reset(home, best[1]);
    L.yaw = best[1];
    NG.input.edge.add('Digit' + (tier + 3));
    run(1 / 60);
  };
  place(A, 5);
  cast('slam');
  ok(!me.got.some(Boolean), 'the streak is used up');
  run(1);
  ok(!A.alive, 'shockwave kills at five metres');
  cast('drive');
  place(A, 9);
  place(B, 60);
  ok(L.quick < 1 && L.driveT > L.t, 'overdrive runs');
  L.driveT = 0;
  const o = L.cam.position;
  L.pitch = Math.atan2(-1.6, 9);
  cast('strike');
  A.brain.mv.pos.copy(A.s.p.copy(L.calling.at)); // from a raised spawn the crosshair goes over the edge and lands further away
  run(0.8);
  NG.input.edge.add('M0'); // the pointer is out, this picks the place
  run(1.6);
  ok(G.strikes.length === 1 && G.beacons.length === 1, 'airstrike is on its way');
  me.safe = 1e9;
  const was = A.d;
  run(3.5);
  ok(G.strikes.length === 0 && G.projs.length === 0, 'all shells are down');
  ok(A.d > was || full(A) < 200, 'airstrike hurts whoever stands in it: ' + (A.d > was ? 'dead' : full(A))); // may stand somewhere else again by then

  // explosive weapons fly and go off
  for (const id of ['m79', 'rpg']) {
    place(A, 11);
    L.inv[id] = { mag: 1, res: 1 };
    L.slots[id === 'rpg' ? 2 : 1] = id;
    L.equip(id);
    L.mv.reset(home, best[1]);
    run(0.8);
    L.yaw = best[1];
    L.pitch = id === 'm79' ? 0.1 : -0.04;
    NG.input.edge.add('M0');
    run(1.2);
    ok(!A.alive || full(A) < 200, id + ' hits: ' + (A.alive ? full(A) : 'dead'));
  }
  // the beam gets hotter on target
  place(A, 9);
  A.hp = 1e4;
  L.inv.beam = { mag: 60, res: 0 };
  L.slots[1] = 'beam';
  L.equip('beam');
  L.mv.reset(home, best[1]);
  L.yaw = best[1];
  run(0.8);
  L.pitch = Math.atan2(A.s.p.y + 1.1 - o.y, 9);
  NG.input.mb[0] = 1;
  run(0.35);
  const a0 = A.hp;
  run(0.35);
  const a1 = A.hp;
  run(0.7);
  const a2 = A.hp;
  run(0.35);
  NG.input.mb[0] = 0;
  ok(a2 - A.hp > (a0 - a1) * 1.15, `beam ramps up: ${Math.round(a0 - a1)} -> ${Math.round(a2 - A.hp)}, heat ${L.heat.toFixed(2)}`);

  // nothing carries over into the next life or the next match
  const spin = u => {
    me.got[2] = u;
    G.castStreak(me, u);
    G.kill(me, B, 'm4', false);
    G.spawn(me);
    me.safe = 0;
  };
  spin('drive');
  me.hp = 50;
  me.sh = 0;
  me.lastHit = G.time;
  run(0.5);
  ok(me.hp === 50, 'overdrive ends with the life it was cast in: ' + me.hp);
  ok(hit(60) === 60, 'and so does its protection');
  A.brain.supT = 0.5;
  G.kill(A, me, 'm4', false);
  G.spawn(A);
  ok(!A.brain.supT, 'a bot shot down in its shockwave does not land it after respawning');
  L.inv.fusion = { mag: 4, res: 4 };
  L.slots[1] = 'fusion';
  L.equip('fusion');
  L.bolts = 3;
  L.wantR = true;
  L.equip(L.slots[0]);
  ok(!L.bolts && !L.wantR, 'switching weapons drops the rest of the salvo and the planned reload');
  me.spotT = -1e9;
  G.req({ k: 'fire', w: 'm4', h: [[0, 0, 0, 0]] });
  ok(G.now() - me.spotT < 50, 'bots hear the shots of the host');
  let calls = 0;
  const play = G.sound.play;
  G.sound.play = n => void (n === 'm79' && calls++);
  G.launch(B, 'a', home.clone().setY(30), new V(0, -1, 0));
  G.launch(B, 'n', home.clone().setY(30), new V(0, 1, 0));
  G.sound.play = play;
  ok(calls === 1, 'shells of an airstrike do not sound like a grenade launcher');
  NG.game.me.shots = NG.game.me.hits = 0;
  place(A, 5);
  place(B, 6);
  L.shot();
  for (let i = 0; i < 7; i++) L.hitOnce();
  ok(NG.game.me.hits === 1 && NG.game.me.shots === 1, 'seven bolts of one shot count as one hit');

  // what the hands were about to do ends with the life
  const back = () => {
    if (me.alive) G.kill(me, B, 'm4', false);
    G.spawn(me);
    run(0.8);
  };
  back();
  L.bag.t1 = 1;
  NG.input.edge.add('KeyE');
  run(0.05);
  const thrown = G.pid,
    loops = [];
  L.slideS = { stop: () => loops.push('slide') };
  G.kill(me, B, 'm4', false);
  run(1);
  ok(G.pid === thrown && L.bag.t1 === 1, 'a grenade still in the hand of a dead player is not thrown, and not lost either');
  ok(loops.includes('slide'), 'sliding falls silent with the player');
  L.slideS = null;
  // a grenade: up with it, in the hand while the key is down, off with it when that is let go
  back();
  const busy = () => L.vm.busy,
    before = G.pid;
  NG.input.edge.add('KeyE');
  NG.input.k.add('KeyE');
  run(0.3);
  ok(busy() === 'prime' && !L.vm.waiting, 'getting a grenade ready takes a moment');
  run(2);
  ok(busy() === 'prime' && L.vm.waiting && G.pid === before && L.bag.t1 === 1, 'it stays in the hand as long as the key is down');
  ok((me.s.act & 15) === 10, 'and the others see that');
  NG.input.k.delete('KeyE');
  run(0.3);
  ok(G.pid === before + 1 && L.bag.t1 < 1, 'letting go throws it');
  run(0.5);
  ok(!busy(), 'and the hand is back at the weapon');
  L.bag.t1 = 1;
  NG.input.edge.add('KeyE');
  run(0.4);
  ok(G.pid === before + 1, 'a short press readies it first');
  run(1.1);
  ok(G.pid === before + 2, 'and throws it then');
  L.bag.t1 = 1;
  NG.input.edge.add('KeyE');
  NG.input.k.add('KeyE');
  run(1);
  L.equip(L.slots.find(id => id && id !== L.id));
  NG.input.k.delete('KeyE');
  run(1.2);
  ok(G.pid === before + 2 && L.bag.t1 === 1, 'another weapon puts it away again');
  // the streak starts in the very frame in which the empty launcher would be put away
  back();
  L.pickup({ y: 'heavy' });
  L.equip('rpg');
  run(1.2);
  Object.assign(L.it, { mag: 0, res: 0 });
  L.next = L.t;
  me.got[1] = 'slam';
  NG.input.edge.add('Digit4');
  run(1 / 60);
  ok(L.it && L.vm.busy === 'super', 'a shockwave with an empty launcher in hand');
  run(1.5);
  ok(L.id !== 'rpg' && !L.inv.rpg, 'the launcher is put away afterwards');
  // a punch finishes people off: all its damage to the weak, little to somebody untouched, and the number shown is the one that counts
  const punches = [200, 130, 61, 60].map(life => {
    back();
    L.mv.reset(home, (L.yaw = best[1]));
    L.pitch = 0;
    place(A, 1.5);
    A.hp = Math.min(100, life);
    A.sh = life - A.hp;
    let said = 0;
    const hud = NG.hud.hit;
    NG.hud.hit = (q, d) => (said = d);
    L.mel = 1;
    L.meleeCd = 0;
    NG.input.edge.add('KeyV');
    run(0.4);
    NG.hud.hit = hud;
    return [said, A.alive];
  });
  ok(
    punches.map(q => q[0]).join() === '30,45,60,60' && punches.map(q => q[1]).join() === 'true,true,true,false',
    'a punch is a finisher: ' + punches.join(' | ')
  );
  // crouching with a tap: down, up again with the next one or with a jump
  back();
  L.set.crouchToggle = true;
  const tap = key => {
    NG.input.edge.add(key);
    run(0.4);
    return L.mv.crouch;
  };
  const ducks = [tap('KeyC'), tap('KeyC'), tap('KeyC'), tap('Space')];
  L.set.crouchToggle = false;
  ok(ducks.join() === '1,0,1,0', 'crouching with a tap: ' + ducks);
  // one rocket, then the launcher is gone, also for whoever switches away at once
  for (const quick of [false, true]) {
    back();
    L.pickup({ y: 'heavy' });
    L.equip('rpg');
    run(1);
    const one = L.it.mag === 1 && L.it.res === 0;
    NG.input.edge.add('M0');
    run(0.1);
    if (quick) L.equip('knife');
    run(quick ? 0.1 : 1.8);
    ok(one && !L.inv.rpg && !L.slots[3] && L.id !== 'rpg', 'one rocket, then the launcher is gone' + (quick ? ', put away by hand too' : ''));
  }
  // the own punches and slashes are on film
  back();
  G.replay.events.length = 0;
  NG.input.edge.add('KeyV');
  run(1);
  L.equip('knife');
  run(0.8);
  NG.input.edge.add('M0');
  run(0.5);
  ok(G.replay.events.map(x => x.e.k === 'slap' && x.e.id === me.id && !!x.e.s).join() === 'false,true', 'own punches and slashes are on film');
  // whoever comes in during the countdown stays protected for a moment after it
  G.wait = 3;
  place(A, 5);
  G.kill(A, null, 'fall', false);
  G.spawn(A);
  run(3.5);
  let shown = 0;
  const hud = NG.hud.hit;
  NG.hud.hit = (p, d) => (shown = d);
  L.predict(A, 50, 'm4', false);
  NG.hud.hit = hud;
  G.damage(A, me, 50, false, 'm4', [0, 0, 0]);
  ok(shown === 10 && full(A) === 190, `right after the countdown a hit does what it shows: ${shown}, ${200 - full(A)}`);
  // somebody on the network is seen again after any silence, for example after a while in the lobby
  const real = G.now(),
    says = (sec, x) => {
      const packet = { ...A.s, p: new V(x, 0, 0), t: Math.round(real + sec * 1000) & 65535 };
      G.now = () => real + sec * 1000 + 30;
      G.push(A, packet);
      return A.buf.includes(packet);
    };
  A.resync();
  A.spAt = -1e9;
  ok(says(0, 1) && says(0.02, 1.1) && !says(0.01, 1.05), 'packets count in the order in which they were sent');
  ok(
    [5, 40, 90, 160].every(s => says(s, s)),
    'a player is seen again after a long silence'
  );
  delete G.now;
  // what the kill feed and the points say about how it was done
  const how = (w, ads, air) => {
    if (!me.alive) G.spawn(me);
    if (!A.alive) G.spawn(A);
    Object.assign(L, { ads });
    Object.assign(L.mv, { grounded: !air, airT: air });
    A.safe = 0;
    G.handle(me.id, { k: 'hit', t: A.id, d: 400, c: 0, w, q: [0, 0, 1], ...G.style(me) });
    const { e } = G.replay.events.filter(x => x.e.k === 'kill').at(-1);
    return `${e.ns || 0}${e.ai || 0}`;
  };
  const done = [how('awm', 0, 0), how('awm', 1, 0), how('awm', 0, 0.4), how('ak', 0, 0.4), how('ak', 0, 0.1)].join(' ');
  ok(done === '10 00 11 01 00', 'no scope and kills in the air are recognised: ' + done);
  A.resync();
  // what makes a kill special: the first of the match, the first after four deaths
  const emit = G.emit,
    kill = (v, by) => {
      let e;
      G.emit = (x, not) => (x.k === 'kill' && (e = x), emit.call(G, x, not));
      v.alive = by.alive = true;
      G.kill(v, by, 'ak', false);
      G.emit = emit;
      return e;
    };
  for (const q of G.players.values()) q.k = q.score = 0;
  ok(kill(B, A).fb && !kill(B, A).fb, 'First Blood goes to the first kill only');
  A.dry = 4;
  ok(kill(B, A).cb && !kill(B, A).cb, 'Comeback after four deaths without a kill');
  place(A, 5);
  A.safe = G.time + 5;
  G.handle(A.id, { k: 'fire', w: 'ak', h: [] });
  ok(A.safe === 0, 'whoever shoots gives up the protection of the spawn');
  // a new life starts with everything loaded and a grenade
  L.bag.t1 = 0;
  const loaded = ['r870', 'aa12', 'awm', 'm79', 'fusion', 'beam'].filter(id => {
    L.spawn(home, 0, { pri: 'm4', spe: id, t1: 'grenade', t2: 'flash' });
    return Object.entries(L.inv).every(([w, it]) => ((L.id = w), w === 'knife' || it.mag === L.w.mag));
  });
  L.id = 'm4';
  ok(loaded.length === 6 && L.bag.t1 === 1, 'every weapon is loaded at the start of a life: ' + loaded);
  // nobody starts a life with the face to a wall
  const eye = s => s.p.clone().setY(s.p.y + 1.6),
    ahead = NG.world.map.spawns.map(s => {
      const y = G.nav.outlook(s);
      return NG.world.col.ray(eye(s), eye(s).set(-Math.sin(y), 0, -Math.cos(y)), 50)?.dist ?? 50;
    });
  ok(Math.min(...ahead) > 4, 'room in front of every spawn: ' + ahead.map(Math.round));
  // random maps: none of the last few comes again
  G.played = [];
  for (let i = 0; i < 40; i++) {
    const L = G.fitting();
    G.played.unshift(L[Math.floor(Math.random() * L.length)]);
  }
  const again = Math.min(...G.played.map((id, i) => G.played.indexOf(id, i + 1) - i).filter(n => n > 0));
  ok(again > 3 && new Set(G.played).size > 5, 'rounds until a map comes again: ' + again);
  G.strike(me, home);
  G.emit({ k: 'lobby' });
  ok(!G.strikes.length && !G.beacons.length && !G.projs.length, 'no shells left when the match is over');
  return res;
});
let bad = p.errors.length;
for (const [c, t] of out) {
  console.log(c ? 'ok  ' : 'FAIL', t);
  bad += !c;
}
await b.close();
process.exit(bad ? 1 : 0);
