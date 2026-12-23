// node test/screens.mjs   lobby, scoreboard and end screen from the dev build (/tmp/n_*.jpg), then a smoke test of the release build
import { chromium } from 'playwright';
const args = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'];
const b = await chromium.launch({ args });
const open = async (f, w = 1280, h = 720) => {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.on('pageerror', e => console.log(f, 'ERR', e.stack.slice(0, 500)));
  p.on('console', m => m.type() === 'error' && console.log(f, 'CONSOLE', m.text().slice(0, 300)));
  await p.addInitScript(() => localStorage.setItem('nachglut', JSON.stringify({ quality: 'low', full: false, name: 'Simon', bots: 1 })));
  await p.goto(f);
  return p;
};
const p = await open('http://127.0.0.1:9003/?broker=ws://127.0.0.1:9001');
await p.waitForFunction('window.READY', null, { timeout: 60000 });
await p.evaluate(() => {
  const r = NG.R.render.bind(NG.R);
  NG.R.render = d => {
    if (window.__draw) {
      window.__draw = 0;
      r(d);
    }
  };
});
const shot = async n => {
  await p.evaluate(() => {
    window.__draw = 1;
  });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `/tmp/n_${n}.jpg`, type: 'jpeg', quality: 85 });
};
await p.click('#bHost');
await p.waitForFunction(() => /offen/.test(document.getElementById('lstat').textContent), null, { timeout: 15000 });
await shot('lobby');
await p.click('#bLeave');
await p.click('#bSolo');
await p.waitForFunction(() => NG.game.phase === 'play');
await p.evaluate(() => {
  NG.show(null);
  document.getElementById('click').hidden = true;
  const G = NG.game;
  G.me.k = 9;
  G.me.score = 9;
  G.left = 0.5;
});
await p.waitForFunction(() => NG.game.phase === 'end', null, { timeout: 15000 });
await p.waitForTimeout(500);
await shot('end');
await p.close();
const q = await open('file://' + process.cwd() + '/dist/nachglut.html');
await q.waitForFunction(
  () => {
    const e = document.getElementById('bSolo');
    return e && e.offsetWidth > 0 && document.elementFromPoint(e.getBoundingClientRect().x + 20, e.getBoundingClientRect().y + 10)?.closest('#bSolo');
  },
  null,
  { timeout: 60000 }
);
await q.click('#bSolo');
await q.waitForFunction(
  () => /[0-5]:\d\d/.test(document.getElementById('top').textContent) && !/6:00/.test(document.getElementById('top').textContent),
  null,
  { timeout: 40000 }
);
await q.screenshot({ path: '/tmp/n_release.jpg', type: 'jpeg', quality: 85 });
console.log('release', await q.evaluate(() => [document.getElementById('top').textContent, typeof window.NG].join(' | ')));
await b.close();
