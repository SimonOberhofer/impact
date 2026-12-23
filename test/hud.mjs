// node test/hud.mjs   duel start, toast + kill lines together, death with kill lines, scoreboard, end screen, lobby -> /tmp/h_*.jpg
import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)));
await p.addInitScript(() => {
  localStorage.setItem('nachglut', JSON.stringify({ quality: 'low', full: false, name: 'Simon', bots: 1 }));
  const o = requestAnimationFrame.bind(window);
  window.__raf = true;
  window.requestAnimationFrame = f =>
    o(t => {
      if (window.__raf) f(t);
    });
});
await p.goto('file://' + process.cwd() + '/dist/dev.html');
await p.waitForFunction('window.READY', null, { timeout: 60000 });
const shot = async n => {
  await p.evaluate(() =>
    document.getAnimations().forEach(a => {
      a.pause();
      a.currentTime = 600;
    })
  );
  await p.screenshot({ path: `/tmp/h_${n}.jpg`, type: 'jpeg', quality: 85 });
};
await p.evaluate(() => {
  document.getElementById('bSolo').click();
  window.__raf = false;
  NG.show(null);
  document.getElementById('click').hidden = true;
});
const run = s =>
  p.evaluate(s => {
    const N = NG;
    for (let i = 0; i < s * 60; i++) {
      N.world.update(1 / 60);
      N.step(1 / 60, true);
      N.fx.update(1 / 60);
    }
    N.hud.draw(1 / 60);
    N.R.vmVisible = !!N.game.me?.alive;
    N.R.render(1 / 60);
  }, s);
await run(0.3);
await shot('start');
console.log(await p.evaluate(() => JSON.stringify({ n: NG.game.players.size, limit: NG.game.cfg.limit, mode: NG.game.mode?.name || NG.game.mode })));
await p.evaluate(() => {
  document.getElementById('big').className = '';
});
await p.evaluate(() => {
  const H = NG.hud;
  H.award([
    ['Erledigt', 100, 'Opa Horst'],
    ['Kopfschuss', 50],
    ['Doppelpack', 50],
    ['Rechnung beglichen', 25]
  ]);
  H.toast('Matchball', 'Einer noch!');
});
await p.evaluate(() => {
  for (let i = 0; i < 30; i++) NG.hud.draw(1 / 60);
});
await shot('toast');
await p.evaluate(() => {
  const G = NG.game,
    o = [...G.players.values()].find(x => x !== G.me);
  G.me.alive = false;
  document.getElementById('toast').className = '';
  NG.hud.award([
    ['Erledigt', 100, 'Opa Horst'],
    ['Kopfschuss', 50]
  ]);
  NG.hud.died({ w: 'tuer', c: 1, hp: 3, rs: 1.5 }, o);
});
await p.evaluate(() => {
  for (let i = 0; i < 30; i++) NG.hud.draw(1 / 60);
});
await shot('dead');
await b.close();
