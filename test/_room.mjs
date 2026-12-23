// Shared by the multiplayer tests: one browser per person, connected through a local broker (see README).
import { ok, open } from './_page.mjs';
const BROKER = process.argv[2] || 'ws://127.0.0.1:9001',
  people = [];
/** opens the game for one person; only every 400th picture is drawn, software rendering would eat the time */
export async function join(name) {
  const { b, p } = await open({
    url: 'http://127.0.0.1:9003/?broker=' + BROKER,
    w: 320,
    h: 180,
    settings: { name, roomBots: 3 },
    manual: false,
    args: [
      '--disable-features=WebRtcHideLocalIpsWithMdns',
      '--disable-renderer-backgrounding',
      '--disable-background-timer-throttling',
      '--disable-backgrounding-occluded-windows'
    ]
  });
  people.push(b);
  await skipFrames(p);
  return p;
}
export const skipFrames = p =>
  p.evaluate(() => {
    const r = NG.R.render.bind(NG.R);
    let n = 0;
    NG.R.render = d => n++ % 400 || r(d);
  });
/** creates a room; returns its code */
export async function host(p) {
  await p.hover('[data-r=create]');
  await p.click('#bHost');
  await p.waitForFunction(() => /open/.test(document.getElementById('lstat').textContent), null, { timeout: 15000 });
  const code = await p.textContent('#codeB');
  ok(/^[A-Z0-9]{6}$/.test(code), 'room ' + code);
  return code;
}
export async function enter(p, code) {
  await p.hover('[data-r=join]');
  await p.fill('#code', code);
  await p.click('#fJoin button');
}
export const closeAll = () => Promise.all(people.map(b => b.close()));
