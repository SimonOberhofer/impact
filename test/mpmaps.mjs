// node test/mpmaps.mjs [broker] [map,map]   host and client play every map in turn: same map on both, pickups, rejoin mid-match, rotation
import { ok } from './_page.mjs';
import { closeAll, enter, host, join, skipFrames } from './_room.mjs';
const [H, C] = await Promise.all([join('Hostine'), join('Clemens')]);
const code = await host(H);
const t = Date.now();
await enter(C, code.toLowerCase());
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
    await skipFrames(C);
    // the page finds its way back into the room by itself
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
await closeAll();
