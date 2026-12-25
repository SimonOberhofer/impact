// node test/water.mjs   wading, splashing and shooting into water, and airstrikes and supply drops through the open roof of Gallery
import { open, ok } from './_page.mjs';
const { b, p } = await open({ w: 480, h: 270, settings: { bots: 1, map: 'canals', quality: 'low' } });
const start = () =>
  p.evaluate(() => {
    window.__raf = false;
    document.getElementById('bSolo').click();
    const { game: G, local: L, sound: S } = NG;
    G.wait = 0;
    NG.show(null);
    document.getElementById('click').hidden = true;
    window.T = {
      V: G.world.sun.clone().constructor,
      heard: [],
      run(s) {
        for (let i = 0; i < s * 60; i++) {
          NG.world.update(1 / 60);
          NG.step(1 / 60, true);
        }
      }
    };
    const play = S.play;
    S.play = function (n, o) {
      T.heard.push(n);
      return play.call(this, n, o);
    };
    T.run(0.2);
    for (const q of G.roster) if (q.bot) q.brain.update = () => {};
    G.me.safe = 1e9;
  });
await start();
const wet = await p.evaluate(() => {
  const { game: G, local: L } = NG,
    { V } = T,
    mv = L.mv,
    speed = at => {
      mv.reset(at, 0);
      for (let i = 0; i < 90; i++) mv.step({ x: 1, z: 0 }, 1 / 120);
      return Math.hypot(mv.vel.x, mv.vel.z);
    },
    r = { water: speed(new V(-2, 0.05, 2.6)), land: speed(new V(3, 2.45, 5)) };
  mv.reset(new V(3.4, 3, 1), 0);
  T.heard.length = 0;
  const plunge = G.plunge;
  r.jump = 0;
  G.plunge = (...a) => (r.jump++, plunge.apply(G, a));
  T.run(1);
  G.plunge = plunge;
  r.sound = T.heard.includes('stepwater');
  r.deep = mv.depth;
  r.ground = G.world.ground(mv.pos);
  // the bed of the canal is a stone, but a bullet never gets there
  const ends = (...a) => {
    T.heard.length = 0;
    G.struck(...a, 1, [1, 50]);
    return T.heard.join();
  };
  r.shot = ends(new V(2, 3, 2), new V(4, 0, 2), { point: new V(4, 0, 2), normal: new V(0, 1, 0), mat: 0 });
  r.dry = ends(new V(-6, 4, 5), new V(-6, 2.4, 5.2), { point: new V(-6, 2.4, 5.2), normal: new V(0, 1, 0), mat: 0 });
  // everything that goes off does so in the water as well
  r.blasts = [];
  for (const ty of ['g', 'sticky', 'fire', 'flash', 'smoke', 'n', 'r', 's', 'a', 'bomb'])
    try {
      G.boomLook(new V(3.4, 0.3, 1), ty);
    } catch (e) {
      r.blasts.push(`${ty}: ${e.message}`);
    }
  return r;
});
ok(!wet.blasts.length, `every blast works in the water ${wet.blasts.join(', ')}`);
ok(wet.water < wet.land * 0.85 && wet.water > wet.land * 0.6, `wading is slower: ${wet.water.toFixed(1)} instead of ${wet.land.toFixed(1)} m/s`);
ok(wet.jump === 1 && wet.sound && wet.deep > 0.4, `one splash when somebody jumps in, with the sound of wading, ${wet.deep.toFixed(2)} m deep`);
ok(wet.ground === 'water' && wet.shot === 'onwater' && wet.dry === 'onstone', 'steps and bullets sound like water in it and only there');

const roof = await p.evaluate(() => {
  const { game: G, local: L, world: W } = NG;
  W.load('gallery');
  const { V } = T,
    col = W.col,
    up = new V(0, 1, 0),
    r = {};
  r.sky = G.openSky(new V(-16.5, 0, -8.6));
  L.mv.reset(new V(12.4, 6, 0), 0);
  L.mv.vel.set(0, 24, 0);
  let top = 0;
  for (let i = 0; i < 200; i++) {
    L.mv.step({ x: 0, z: 0 }, 1 / 120);
    top = Math.max(top, L.mv.pos.y);
  }
  r.top = top;
  const under = G.skySpot(new V(6.5, 0, -11));
  r.spot = !!under && !col.ray(under.clone().add(new V(0, 0.3, 0)), up, 40);
  // shells of an airstrike on the hall in the middle
  const at = new V(3, 0, 0),
    fell = [],
    boom = G.boomLook;
  G.boomLook = function (p, ty) {
    fell.push(p.y);
    return boom.call(this, p, ty);
  };
  for (let i = 0; i < 4; i++) G.strike(G.me, at);
  T.run(6);
  G.boomLook = boom;
  r.shells = fell.length;
  r.inside = fell.filter(y => y < 8).length;
  return r;
});
ok(roof.sky, 'open sky above the floor of Gallery');
ok(roof.top < 7.6, `nobody gets out through the roof, feet no higher than ${roof.top.toFixed(1)} m`);
ok(roof.spot, 'below the upper floor it finds the nearest open spot');
ok(roof.shells === 32 && roof.inside > 16, `${roof.inside} of ${roof.shells} shells come through the roof`);
await b.close();
