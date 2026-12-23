// Shared by the browser tests: opens the dev build with its own frame clock.
import { chromium } from 'playwright';
import path from 'path';
export const ROOT = path.resolve(import.meta.dirname, '..');
export const DEV = 'file://' + ROOT + '/dist/dev.html';
export async function open({ url = DEV, w = 1280, h = 720, settings = {}, manual = true, init, arg } = {}) {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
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
      if (manual)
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
  return { b, p };
}
