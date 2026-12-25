// Shared by the browser tests: opens the dev build with its own frame clock.
import { chromium } from 'playwright';
import path from 'path';
export const ROOT = path.resolve(import.meta.dirname, '..');
export const DEV = 'file://' + ROOT + '/dist/dev.html';
export async function open({ url = DEV, w = 1280, h = 720, settings = {}, manual = true, init, arg, args = [] } = {}) {
  const b = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', ...args]
  });
  const p = await b.newPage({ viewport: { width: w, height: h } });
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.stack.slice(0, 600)) && console.log('ERR', e.stack.slice(0, 600)));
  p.on('console', m => m.type() === 'error' && p.errors.push(m.text()) && console.log('CONSOLE', m.text().slice(0, 400)));
  if (init) await p.addInitScript(init, arg);
  await p.addInitScript(
    ([s, manual]) => {
      localStorage.setItem('impact', JSON.stringify({ quality: 'low', full: false, name: 'Simon', bots: 3, ...s }));
      const o = requestAnimationFrame.bind(window);
      window.__raf = true;
      if (!manual) return;
      window.Worker = undefined; // it would keep the match going while the test takes its time
      window.requestAnimationFrame = f =>
        o(t => {
          if (window.__raf) f(t);
          else window.__f = f;
        });
    },
    [settings, manual]
  );
  await p.goto(url);
  await p.waitForFunction('window.READY', null, { timeout: 90000 });
  if (manual) await p.evaluate(() => (NG.game.patient = false)); // a match starts at once instead of getting ready behind the cover
  return { b, p };
}
/** prints a check; one failed check makes the whole test fail */
export function ok(good, text) {
  console.log(good ? 'ok  ' : 'FAIL', text);
  if (!good) process.exitCode = 1;
}
/** starts a match against bots with the clock in the hands of the test, past the countdown unless asked for */
export const solo = (p, countdown = false) =>
  p.evaluate(countdown => {
    window.__raf = false;
    document.getElementById('bSolo').click();
    if (!countdown) NG.game.wait = 0;
    NG.show(null);
    document.getElementById('click').hidden = true;
  }, countdown);
/** plays so many seconds, js runs before every step (i, NG); draws the last frame unless told not to */
export const run = (p, sec, js = '', draw = true) =>
  p.evaluate(
    ([sec, js, draw]) => {
      const f = new Function('i', 'NG', js),
        n = Math.max(1, Math.round(sec * 60)),
        dt = 1 / 60;
      for (let i = 0; i < n; i++) {
        f(i, NG);
        if (draw && i === n - 1) return NG.frame(dt);
        NG.world.update(dt);
        NG.step(dt, true);
        NG.fx.update(dt);
        NG.hud.draw(dt);
      }
    },
    [sec, js, draw]
  );
