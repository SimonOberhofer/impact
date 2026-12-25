// node test/release.mjs   the packed release: starts, plays, keeps running, logs nothing; the long sounds and the room server may be out of reach here
import { ROOT } from './_page.mjs';
import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const log = [];
p.on('pageerror', e => log.push(e.message));
p.on(
  'console',
  m => /error|warning/.test(m.type()) && !/ReadPixels|GPU stall|sound\/|load resource|WebSocket/.test(m.text()) && log.push(m.text().slice(0, 200))
);
await p.addInitScript(() =>
  localStorage.setItem('nachglut', JSON.stringify({ quality: 'low', full: false, name: 'Old', pri: 'sonntag', map: 'abendwacht', color: '#e8622c' }))
);
await p.goto(`file://${ROOT}/dist/impact.html?code=x`);
await p.waitForSelector('#loadS', { state: 'detached', timeout: 90000 });
console.log('name kept from the old version:', await p.inputValue('#name'));
await p.hover('[data-r=bots]');
await p.click('#bSolo');
await p.waitForFunction(() => /^5:5/.test(document.getElementById('time').textContent), null, { timeout: 60000 });
await p.waitForTimeout(4000);
await p.screenshot({ path: '/tmp/n_release.jpg', type: 'jpeg', quality: 85 });
console.log(await p.textContent('#time'), await p.evaluate(() => typeof window.NG), log.length ? log : 'clean');
console.log('address:', await p.evaluate(() => location.search || 'clean'));
await b.close();
process.exit(log.length ? 1 : 0);
