// xvfb-run -s "-screen 0 1280x800x24" sh -c 'openbox & node test/capture.mjs [page.html]'
// Mouse and full screen in a real browser window with a real mouse and keyboard (needs xdotool): starting, pausing, resuming, the loadout key.
import { execSync } from 'child_process';
import { chromium } from 'playwright';
import { DEV, ok } from './_page.mjs';
const b = await chromium.launch({
    headless: false,
    args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--window-size=1100,720', '--window-position=20,20']
  }),
  p = await b.newPage({ viewport: null }),
  errors = [];
p.on('pageerror', e => errors.push(e.stack) && console.log('ERR', e.stack.slice(0, 500)));
await p.addInitScript(() => localStorage.setItem('impact', JSON.stringify({ quality: 'low', name: 'Simon', bots: 1, map: 'depot', full: true })));
await p.goto(process.argv[2] ? 'file://' + process.argv[2] : DEV);
await p.waitForFunction('window.READY', null, { timeout: 60000 });
await p.evaluate(() => (NG.R.render = () => {})); // drawing in software would hold everything up
const x = s => execSync('xdotool ' + s),
  key = k => x('key ' + k),
  /** puts the pointer on something, and presses it if asked to */
  point = async (sel, press = '') => {
    const at = await p.evaluate(s => {
      const r = document.querySelector(s).getBoundingClientRect();
      return [screenX + (outerWidth - innerWidth) / 2 + r.x + r.width / 2, screenY + outerHeight - innerHeight + r.y + r.height / 2].map(Math.round);
    }, sel);
    x(`mousemove ${at.join(' ')} ${press}`);
  },
  click = sel => point(sel, 'click 1'),
  is = async (text, want, ms = 700) => {
    await p.waitForTimeout(ms);
    const now = await p.evaluate(() => ({
      full: !!document.fullscreenElement,
      mouse: !!document.pointerLockElement,
      page: NG.menu.screen,
      asks: !document.getElementById('click').hidden
    }));
    ok(
      Object.entries({ asks: false, ...want }).every(([k, v]) => now[k] === v),
      `${text}: ${JSON.stringify(now)}`
    );
  };
// the row opens under the pointer, then its button stands still
for (let i = 0; i < 12; i++) {
  await point(':is([data-r=bots], [data-r=play]) .rh');
  await p.waitForTimeout(400);
  if (
    await p.evaluate(
      () => document.querySelector('.rw.on .rd').offsetHeight > 60 && document.querySelector('.rw.on').contains(document.getElementById('bSolo'))
    )
  )
    break;
}
await p.waitForTimeout(400);
await click('#bSolo');
await p.waitForFunction(() => NG.game.phase === 'play' && !NG.game.loading, null, { timeout: 30000 }); // behind the cover Esc does nothing
await is('one click starts the match in full screen, with the mouse', { full: true, mouse: true, page: null }, 2500);
key('Escape');
await is('Esc pauses and stays in full screen', { full: true, mouse: false, page: 'pause' });
key('Escape');
await is('Esc again goes on', { full: true, mouse: true, page: null });
key('7');
await is('7 opens the loadout', { full: true, mouse: false, page: 'loadout' });
key('3');
await is('3 picks the third one and goes on', { full: true, mouse: true, page: null });
ok(
  (await p.evaluate(() => NG.S.kit)) === 2 && (await p.evaluate(() => NG.local.id !== 'knife')),
  'the third loadout is chosen, and the key does not draw the knife'
);
key('7');
await is('7 again', { page: 'loadout' });
key('7');
await is('and 7 closes it', { full: true, mouse: true, page: null });
key('Escape');
await p.waitForTimeout(500);
await click('#bRes');
await is('Resume with the mouse', { full: true, mouse: true, page: null });
key('Escape');
await p.waitForTimeout(500);
await p.evaluate(() => NG.menu.go('sett'));
await click('[data-tab=picture]');
await p.waitForTimeout(500);
await click('[data-k=full][data-v="0"]');
await is('the switch in the settings leaves full screen at once', { full: false, page: 'sett' });
key('Escape');
await is('Esc leads back to the pause menu', { page: 'pause' });
await click('#bRes');
await is('on in the window', { full: false, mouse: true, page: null });
key('Escape');
await is('in the window the browser frees the mouse, the match pauses', { full: false, mouse: false, page: 'pause' }, 400);
await click('#bRes');
await is('Resume right after Esc waits for the browser instead of asking for another click', { mouse: true, page: null }, 2200);
key('7');
await is('7 in the window', { page: 'loadout', mouse: false });
key('Escape');
await is('Esc closes the loadout', { page: null }, 1800);
await b.close();
console.log(errors.length || process.exitCode ? 'FAILED' : 'capture ok');
process.exit(errors.length ? 1 : undefined);
