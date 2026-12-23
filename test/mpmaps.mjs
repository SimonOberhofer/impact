// node test/mpmaps.mjs [broker] [map,map]   host and client play every map in turn: same map on both, pickups, rejoin mid-match, rotation
import { chromium } from 'playwright';
const br = process.argv[2] || 'ws://127.0.0.1:9001';
const args = [
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--disable-features=WebRtcHideLocalIpsWithMdns',
  '--autoplay-policy=no-user-gesture-required',
  '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling',
  '--disable-backgrounding-occluded-windows'
];
const bs = [];
const mk = async n => {
  const b = await chromium.launch({ args });
  bs.push(b);
  const p = await b.newPage({ viewport: { width: 320, height: 180 } });
  p.on('console', m => /ReadPixels|GPU stall|non-indexed/.test(m.text()) || console.log(n, 'LOG', m.text().slice(0, 500)));
  p.on('pageerror', e => console.log(n, 'ERR', e.stack.slice(0, 500)));
  await p.addInitScript(n => localStorage.setItem('impact', JSON.stringify({ quality: 'low', full: false, name: n, mode: 'ffa', roomBots: 3 })), n);
  await p.goto('http://127.0.0.1:9003/?broker=' + br);
  await p.waitForFunction('window.READY', null, { timeout: 60000 });
  await p.evaluate(() => {
    const r = NG.R.render.bind(NG.R);
    let n = 0;
    NG.R.render = d => {
      if (n++ % 400 === 0) r(d);
    };
  });
  return p;
};
const ok = (c, t) => console.log(c ? 'ok  ' : 'FAIL', t);
const [H, C] = await Promise.all([mk('Hostine'), mk('Clemens')]);
await H.hover('[data-r=create]');
await H.click('#bHost');
await H.waitForFunction(() => /open/.test(document.getElementById('lstat').textContent), null, { timeout: 15000 });
const code = await H.textContent('#codeB');
ok(/^[A-Z0-9]{6}$/.test(code), 'room ' + code);
let t = Date.now();
await C.hover('[data-r=join]');
await C.fill('#code', code.toLowerCase());
await C.click('#fJoin button');
await C.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
console.log('join took', Date.now() - t, 'ms');
for (const id of (process.argv[3] || 'moonwell,bazaar,northwatch,depot,overgrowth,skyline,citadel').split(',')) {
  await H.click(`[data-k=msel][data-v=${id}]`);
  await C.waitForFunction(i => NG.game.cfg.map === i, id, { timeout: 5000 });
  await H.click('#bStart');
  await C.waitForFunction(() => NG.game.phase === 'play' && NG.game.me?.alive, null, { timeout: 9000 });
  await H.waitForFunction(() => NG.game.me.alive && NG.game.matchT > 4.5, null, { timeout: 30000 });
  await C.waitForTimeout(300);
  const st = p =>
      p.evaluate(() => ({ m: NG.world.id, br: [...NG.game.picks.values()].filter(k => k.y === 'brick').length, y: +NG.game.me.s.p.y.toFixed(1) })),
    a = await st(H),
    b = await st(C);
  ok(a.m === id && b.m === id && a.br >= 3 && b.br >= 3 && b.y > -3, 'map ' + id + ' ' + JSON.stringify([a, b]));
  if (id === 'northwatch') {
    await C.reload();
    await C.waitForFunction('window.READY', null, { timeout: 60000 });
    await C.hover('[data-r=join]');
    await C.fill('#code', code);
    await C.click('#fJoin button');
    await C.waitForFunction(() => NG.game.me?.alive, null, { timeout: 30000 });
    ok((await C.evaluate(() => NG.world.id)) === id, 'rejoining mid-match loads the right map');
  }
  await H.evaluate(() => NG.game.emit({ k: 'lobby' }));
  await C.waitForSelector('#lobby:not([hidden])', { timeout: 6000 });
}
await H.click('[data-k=msel][data-v=""]');
let prev = null;
for (let i = 0; i < 3; i++) {
  if (!i) await H.click('#bStart');
  else {
    await H.evaluate(() => {
      NG.game.left = 0.05;
    });
    await C.waitForFunction(() => NG.game.phase === 'end', null, { timeout: 8000 });
    await H.evaluate(() => {
      NG.game.endAt = NG.game.time;
    });
  }
  await C.waitForFunction(() => NG.game.phase === 'play' && NG.game.me?.alive, null, { timeout: 12000 });
  const [a, c] = await Promise.all([H, C].map(p => p.evaluate(() => NG.world.id)));
  ok(a && a === c && a !== prev, `rotation ${prev} -> ${a} / ${c}`);
  prev = a;
}
for (const b of bs) await b.close();
