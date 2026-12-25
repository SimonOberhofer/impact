// node test/pings.mjs   marking enemies, places and things: who hears of it, how often it may be, and what bots make of it
import { open, solo, ok } from './_page.mjs';
const { b, p } = await open({ settings: { mode: 'tdm', bots: 5, map: 'depot' } });
await solo(p);
const r = await p.evaluate(() => {
  const G = NG.game,
    L = NG.local,
    out = {},
    step = (n, d = 1 / 60) => {
      for (let i = 0; i < n; i++) (NG.world.update(d), NG.step(d, true), NG.hud.draw(d));
    };
  for (const q of G.roster) if (q.bot) q.brain.update = () => {}; // they would mark enemies of their own
  step(30);
  const V = (x, y, z) => new L.mv.pos.constructor(x, y, z),
    mate = G.roster.find(q => q.bot && q.team === G.me.team),
    foe = G.roster.find(q => q.bot && q.team !== G.me.team),
    told = [];
  G.me.safe = 1e9;
  for (const q of G.roster) if (q.bot) q.brain.told = (at, bad) => told.push([q.team, bad]);
  const eye = L.cam.position.clone(),
    look = at => at.clone().sub(eye).normalize();
  // a place on the ground
  const down = G.meant(G.me, eye, V(0.1, -1, 0).normalize());
  out.place = !!down.p;
  G.handle(G.myId, { k: 'ping', ...down });
  out.first = G.pings.length;
  G.handle(G.myId, { k: 'ping', ...down });
  out.tooSoon = G.pings.length;
  // somebody in the open in front of us
  const n = G.nav.good.map(n => V(n.x, n.y, n.z)).find(q => q.distanceTo(eye) > 6 && G.world.col.los(eye, q.clone().setY(q.y + 1.2)));
  foe.s.p.copy(n);
  foe.alive = true;
  const m = G.meant(G.me, eye, look(n.clone().setY(n.y + 1.2)));
  out.somebody = m.t === foe.id;
  step(40);
  G.handle(G.myId, { k: 'ping', ...m });
  out.both = G.pings.map(q => q.foe).join();
  out.told = told.every(([t]) => t === G.me.team) && told.some(([, bad]) => bad) && told.some(([, bad]) => !bad);
  // the enemy hears nothing, and nobody marks a friend
  const had = G.pings.length;
  G.handle(foe.id, { k: 'ping', t: mate.id });
  G.handle(foe.id, { k: 'ping', p: [0, 0, 0] });
  G.handle(G.myId, { k: 'ping', t: mate.id });
  G.handle(G.myId, { k: 'ping', p: [NaN, 0, 0] });
  G.handle(G.myId, { k: 'ping', p: [1e6, 0, 0] });
  out.quiet = G.pings.length === had;
  for (let i = 0; i < 12; i++) (step(24), G.handle(G.myId, { k: 'ping', ...down }));
  out.limit = G.me.pings.length;
  step(60 * 10);
  out.gone = G.pings.length;
  // a bot tells of whoever it sees
  G.toldAt = null;
  mate.alive = foe.alive = true;
  G.tell(mate, foe);
  G.tell(mate, foe);
  out.bot = G.pings.filter(q => q.by === mate && q.foe).length;
  return out;
});
console.log(JSON.stringify(r));
ok(r.place && r.first === 1, 'a place is marked');
ok(r.tooSoon === 1, 'not twice in a moment');
ok(r.somebody && r.both === 'false,true', 'an enemy in the crosshair is meant, and stands beside the place');
ok(r.told, 'bots of the own side hear of both, the others of nothing');
ok(r.quiet, 'marks of the enemy, on friends and out of the world do not show');
ok(r.limit <= 5, 'no more than five within eight seconds');
ok(!r.gone, 'they go away again');
ok(r.bot === 1, 'a bot tells of an enemy, once');
ok(!p.errors.length, 'no errors');
await b.close();
