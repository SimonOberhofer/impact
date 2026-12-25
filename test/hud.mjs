// node test/hud.mjs [out prefix]   a match in stills: start, fight, damage, death, scoreboard, end -> /tmp/h_*.jpg
import { ok, open, run, solo } from './_page.mjs';
const { b, p } = await open({ w: 1440, h: 810, settings: { quality: 'medium', bots: 5, map: process.env.MAP || 'depot', skill: 0 } });
await solo(p);
const shot = async n => {
  await p.evaluate(() =>
    document.getAnimations().forEach(a => {
      a.pause();
      a.currentTime = 600;
    })
  );
  await p.screenshot({ path: `/tmp/h_${n}.jpg`, type: 'jpeg', quality: 85 });
};
await run(p, 0.4);
await shot('start');
// the numbers of the score clear the slanted edges of their plates, up to the 250 points of Zones
const room = await p.evaluate(() => {
  const u = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--u')),
    e = document.getElementById('sa'),
    was = e.textContent;
  const L = ['8', '20', '250'].map(t => {
    e.textContent = t;
    const r = document.createRange();
    r.selectNodeContents(e);
    const a = r.getBoundingClientRect(),
      b = e.getBoundingClientRect();
    return Math.min(a.left - b.left, b.right - a.right) / u;
  });
  e.textContent = was;
  return L;
});
ok(Math.min(...room) > 14, 'room beside the score of one, two and three digits: ' + room.map(x => x.toFixed(1)));
// one marker at a time around a kill: the hit that did it, before or after, does not shine through, the next one does
const marks = await p.evaluate(() => {
  const o = NG.hud.overlay,
    wait = t => (o.hitMarks(t), 0),
    now = () => o.marks.map(m => m.k).join('+');
  o.wipe();
  const L = [];
  for (const k of ['crit', 'break', 'killc', 'crit']) (o.mark(k), L.push(now()));
  wait(0.3);
  o.mark('body');
  L.push(now());
  o.wipe();
  return L.join(' ');
});
ok(marks === 'crit crit+break killc killc body', 'a kill has the crosshair to itself: ' + marks);
await p.evaluate(() => {
  document.getElementById('big').className = '';
  const G = NG.game,
    o = [...G.players.values()].find(x => x !== G.me),
    L = NG.local,
    e = { w: 'm4', c: 1, m: 2, st: 5 };
  G.me.safe = 0;
  G.me.got = ['uav', 'strike', null];
  G.me.run = 6;
  L.bag.t1 = 0.6;
  NG.hud.kill(e, o);
  NG.hud.feed(e, o, G.me);
  NG.hud.feed({ w: 'strike', c: 0 }, G.me, o);
  NG.hud.feed({ w: 'awm', c: 1 }, o, [...G.players.values()].at(-1));
  NG.hud.mark('killc');
  const c = L.cam.position.clone().addScaledVector(L.dir(), 9);
  NG.hud.hit(o, 34, true, c, false);
});
await run(p, 0.02);
await p.evaluate(() => {
  const G = NG.game,
    o = [...G.players.values()].find(x => x !== G.me);
  o.s.p.copy(G.me.s.p);
  o.s.p.x += 6;
  G.damage(G.me, o, 135, false, 'ak', [0, 0, 0]);
});
await run(p, 0.12);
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
await run(p, 0.6);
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
