// node test/hud.mjs [out prefix]   a match in stills: start, fight, damage, death, scoreboard, end -> /tmp/h_*.jpg
import { open } from './_page.mjs';
const { b, p } = await open({ w: 1440, h: 810, settings: { quality: 'medium', bots: 5, map: process.env.MAP || 'depot', skill: 0 } });
await p.evaluate(() => {
  window.__raf = false;
  document.getElementById('bSolo').click();
  NG.show(null);
  document.getElementById('click').hidden = true;
});
const run = s =>
  p.evaluate(s => {
    const N = NG,
      n = Math.max(1, Math.round(s * 60));
    for (let i = 0; i < n - 1; i++) {
      N.world.update(1 / 60);
      N.step(1 / 60, true);
      N.fx.update(1 / 60);
      N.hud.t += 1 / 60;
    }
    N.frame(1 / 60);
  }, s);
const shot = async n => {
  await p.evaluate(() =>
    document.getAnimations().forEach(a => {
      a.pause();
      a.currentTime = 600;
    })
  );
  await p.screenshot({ path: `/tmp/h_${n}.jpg`, type: 'jpeg', quality: 85 });
};
await run(0.4);
await shot('start');
await p.evaluate(() => {
  document.getElementById('big').className = '';
  const G = NG.game,
    o = [...G.players.values()].find(x => x !== G.me),
    L = NG.local,
    e = { w: 'm4', c: 1, m: 2, st: 5 };
  G.me.safe = 0;
  L.sup = 1;
  L.gren = 0.6;
  NG.hud.kill(e, o);
  NG.hud.feed(e, o, G.me);
  NG.hud.feed({ w: 'strike', c: 0 }, G.me, o);
  NG.hud.feed({ w: 'awm', c: 1 }, o, [...G.players.values()].at(-1));
  NG.hud.mark('killc');
  const c = L.cam.position.clone().addScaledVector(L.dir(), 9);
  NG.hud.hit(o, 34, true, c, false);
});
await run(0.02);
await p.evaluate(() => {
  const G = NG.game,
    o = [...G.players.values()].find(x => x !== G.me);
  o.s.p.copy(G.me.s.p);
  o.s.p.x += 6;
  G.damage(G.me, o, 135, false, 'ak', [0, 0, 0]);
});
await run(0.12);
await shot('hurt');
await p.evaluate(() => {
  const G = NG.game;
  G.kill(
    G.me,
    [...G.players.values()].find(x => x !== G.me),
    'r870',
    true
  );
});
await run(0.6);
await shot('dead');
await p.evaluate(() => {
  NG.game.left = 0.01;
  window.__raf = true;
  window.__f && requestAnimationFrame(window.__f);
});
await p.waitForTimeout(5000);
await p.screenshot({ path: '/tmp/h_end.jpg', type: 'jpeg', quality: 85 });
console.log(p.errors.length ? 'FAILED' : 'hud ok');
await b.close();
