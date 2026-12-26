// node test/loading.mjs   the headline of the loading screen stands still and exactly where the menu shows it, in windows of any shape; it says what is loading
import { chromium } from 'playwright';
import { DEV, ok } from './_page.mjs';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
/** edges of everything bright above the loading bar */
const edges = (p, png) =>
  p.evaluate(
    async src => {
      const im = new Image();
      im.src = src;
      await im.decode();
      const c = new OffscreenCanvas(im.width, (im.height * 0.22) | 0),
        x = c.getContext('2d');
      x.drawImage(im, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height).data,
        e = [1e9, 1e9, -1, -1];
      for (let i = 0; i < d.length; i += 4)
        if (d[i] > 128) {
          const X = (i / 4) % c.width,
            Y = (i / 4 / c.width) | 0;
          e[0] = Math.min(e[0], X);
          e[1] = Math.min(e[1], Y);
          e[2] = Math.max(e[2], X);
          e[3] = Math.max(e[3], Y);
        }
      return e;
    },
    'data:image/png;base64,' + png.toString('base64')
  );
await Promise.all(
  [
    [1280, 720],
    [1900, 800],
    [800, 900]
  ].map(async ([width, height]) => {
    const p = await b.newPage({ viewport: { width, height } });
    await p.addInitScript(() => localStorage.setItem('impact', JSON.stringify({ quality: 'low', full: false, map: 'depot' })));
    await p.goto(DEV, { waitUntil: 'commit' });
    await p.waitForSelector('#loadS svg');
    const early = await p.screenshot();
    await p.waitForFunction('window.READY', null, { timeout: 90000 });
    await p.waitForSelector('#loadS', { state: 'detached' });
    const icons = await p.evaluate(() => [...document.querySelectorAll('#kit img')].map(i => i.src.slice(0, 14)));
    await p.evaluate(() => {
      for (const id of ['gl', 'shade', 'ov', 'menu']) document.getElementById(id).style.opacity = 0;
    });
    const a = await edges(p, early),
      z = await edges(p, await p.screenshot());
    ok(a[2] > 0 && a.every((v, i) => Math.abs(v - z[i]) <= 2), `${width} x ${height}: loading ${a}, menu ${z}`);
    ok(icons.length === 2 && icons.every(s => s === 'data:image/png'), '  pictures of the weapons have arrived');
    await p.close();
  })
);
// an impatient click on the loading screen: wind and music still start once the sounds are there
const p = await b.newPage(),
  errors = [];
p.on('pageerror', e => errors.push(e.message));
await p.addInitScript(() => {
  window.said = [];
  new MutationObserver(() => {
    const t = document.getElementById('loadT')?.textContent;
    if (t && t !== said.at(-1)) said.push(t);
  }).observe(document, { childList: true, subtree: true });
});
await p.goto(DEV, { waitUntil: 'commit' });
await p.waitForFunction(() => !!document.querySelector('#sett [data-back]')?.onclick, null, { polling: 5, timeout: 60000 });
const soon = await p.evaluate(() => (document.body.click(), !window.READY));
await p.waitForFunction('window.READY', null, { timeout: 90000 });
ok(soon && !errors.length && (await p.evaluate(() => !!NG.game.sound.tunes)), 'a click while loading does not cost the music ' + errors);
const said = await p.evaluate(() => window.said);
ok(
  said.join() === 'Loading game data,Building the map,Building soldiers and weapons,Loading sounds,Preparing graphics',
  'the screen says what is loading: ' + said.join(', ')
);
await b.close();
