// Shared by the multiplayer tests: one browser per person, connected through a local broker (see README).
import { ok, open } from './_page.mjs';
const BROKER = process.argv.find(a => /^(ws|peer):/.test(a)) || 'ws://127.0.0.1:9001',
  people = [];
/** opens the game for one person, without drawing it */
export async function join(name) {
  const { b, p } = await open({
    url: 'http://127.0.0.1:9003/?broker=' + BROKER,
    w: 1000,
    h: 640,
    settings: { name, roomBots: 3, vote: false }, // as saved before the vote was on by default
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
    NG.R.render = () => {}; // drawing in software would stop the page for seconds at a time
    document.head.insertAdjacentHTML('beforeend', '<style>canvas { visibility: hidden !important }</style>'); // nobody looks
    const next = requestAnimationFrame.bind(window);
    window.requestAnimationFrame = f => setTimeout(() => next(f), 25); // half the frames: several browsers share one machine
  });
/** creates a room; returns its code */
export async function host(p) {
  await p.hover('[data-r=create]');
  await p.click('#bHost');
  await p.waitForFunction(() => /open/.test(document.getElementById('lstat').textContent), null, { timeout: 15000 });
  const code = await p.evaluate(() => NG.net.code);
  ok(/^[A-Z0-9]{6}$/.test(code), 'room ' + code);
  return code;
}
/** the host fixes the map on the map screen */
export async function chooseMap(p, id) {
  await p.click('#cfg [data-k=msel][data-v=pick]');
  await p.click(`#grid [data-map=${id}]`);
  await p.click('#maps [data-back]');
}
export async function enter(p, code) {
  await p.hover('[data-r=join]');
  await p.fill('#code', code);
  await p.click('#fJoin button');
}
export const closeAll = () => Promise.all(people.map(b => b.close()));
