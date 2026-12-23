// node test/mp.mjs <brokers>   three real browser pages connected through WebRTC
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
const [H, C, D] = await Promise.all([mk('Hostine'), mk('Clemens'), mk('Dora')]);
await C.hover('[data-r=join]');
await C.fill('#code', 'ZZZZZZ');
await C.click('#fJoin button');
await C.waitForFunction(() => /No room/.test(document.getElementById('stat').textContent), null, { timeout: 25000 });
ok(1, 'unknown code gives a clear message');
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
ok(await H.evaluate(() => [...NG.game.players.values()].filter(p => !p.bot).length === 2), 'host sees two people');
ok(await C.evaluate(() => NG.game.players.size === 5), 'client sees 2 people + 3 bots');
await H.click('[data-k=msel][data-v=citadel]');
await H.click('[data-k=skill][data-v="2"]');
await C.waitForFunction(() => NG.game.cfg.skill === 2, null, { timeout: 5000 });
ok(1, 'settings replicate');
await H.click('[data-k=skill][data-v="0"]');
await H.waitForTimeout(200);
await H.click('#bStart');
await C.waitForFunction(() => NG.game.phase === 'play' && NG.game.me?.alive, null, { timeout: 8000 });
ok(1, 'match starts on both');
for (const p of [H, C])
  await p.evaluate(() => {
    document.getElementById('click').hidden = true;
  });
const D2 = (async () => {
  await D.hover('[data-r=join]');
  await D.fill('#code', code);
  await D.click('#fJoin button');
  await D.waitForFunction(() => NG.game.me?.alive, null, { timeout: 30000 });
  ok(1, 'late join spawns into the running match');
})();
await D2;
await H.waitForTimeout(1500);
// a log of deaths helps when something below fails
await H.evaluate(() => {
  const k = NG.game.kill.bind(NG.game);
  NG.game.kill = (v, by, w, ...r) => {
    console.log('kill', v.name, 'by', by?.name, w);
    k(v, by, w, ...r);
  };
});
// freeze bots, line players up, compare replicated positions
await H.evaluate(() => {
  NG.game.strikes.length = 0;
  for (const q of [...NG.game.projs]) NG.game.rmProj(q);
  for (const p of NG.game.players.values())
    if (p.bot) {
      p.brain.update = () => {};
      p.s.p.set(-29, 2.5, 0);
      p.brain.mv.pos.copy(p.s.p);
      p.s.v.set(0, 0, 0);
    }
  const m = NG.local.mv;
  m.reset(m.pos.clone().set(10, 0.05, 6), Math.PI / 2);
  NG.local.yaw = Math.PI / 2;
  NG.game.me.hp = 100;
  NG.game.me.sh = 100;
});
await C.waitForFunction(() => NG.game.me?.alive, null, { timeout: 9000 });
await C.evaluate(() => {
  const m = NG.local.mv;
  m.reset(m.pos.clone().set(3, 0.05, 6), -Math.PI / 2);
  NG.local.yaw = -Math.PI / 2;
  NG.local.pitch = 0;
});
const cid = await C.evaluate(() => NG.game.myId);
await H.waitForFunction(i => Math.abs(NG.game.players.get(i).s.p.x - 3) < 0.05, cid, { timeout: 9000 }).catch(() => 0);
await C.waitForFunction(() => Math.abs(NG.game.players.get(0).s.p.x - 10) < 0.05, null, { timeout: 9000 }).catch(() => 0);
console.log(
  '  frames/s',
  await H.evaluate(async () => {
    let n = 0;
    const o = NG.world.time.value;
    await new Promise(r => setTimeout(r, 1000));
    return NG.world.time.value - o;
  })
);
const seen = await H.evaluate(i => NG.game.players.get(i).s.p.toArray(), cid),
  seenH = await C.evaluate(() => NG.game.players.get(0).s.p.toArray());
ok(Math.hypot(seen[0] - 3, seen[2] - 6) < 0.1, 'host sees client at ' + seen.map(x => x.toFixed(2)));
ok(Math.hypot(seenH[0] - 10, seenH[2] - 6) < 0.1, 'client sees host at ' + seenH.map(x => x.toFixed(2)));
// client shoots host dead with the hand cannon
await C.evaluate(() => {
  window.iv = setInterval(() => {
    const h = NG.game.players.get(0),
      o = NG.R.camera.position;
    if (!h.alive) return clearInterval(iv);
    NG.local.yaw = Math.atan2(-(h.s.p.x - o.x), -(h.s.p.z - o.z));
    NG.local.pitch = Math.atan2(h.s.p.y + 1.15 - o.y, 7);
    NG.input.edge.add('M0');
  }, 60);
});
await C.waitForFunction(() => NG.game.me.k >= 1, null, { timeout: 15000 })
  .then(() => ok(1, 'client kills host, credited on client'))
  .catch(async () =>
    ok(0, 'client kill ' + JSON.stringify(await C.evaluate(() => [NG.hud.hits, NG.hud.shots, NG.game.players.get(0).hp, NG.local.id])))
  );
ok(await H.evaluate(i => NG.game.players.get(i).k === 1 && NG.game.me.d === 1, cid), 'host score agrees');
await H.waitForFunction(() => NG.game.me.alive, null, { timeout: 9000 });
ok(1, 'host respawns');
// grenade and push reach the other side
await C.evaluate(() => {
  NG.local.gren = 1;
  NG.input.edge.add('KeyQ');
});
await H.waitForFunction(() => NG.game.projs.length > 0, null, { timeout: 5000 })
  .then(() => ok(1, 'grenade replicates'))
  .catch(() => ok(0, 'grenade replicates'));
await H.waitForFunction(() => NG.game.projs.length === 0, null, { timeout: 5000 })
  .then(() => ok(1, 'grenade explodes'))
  .catch(() => ok(0, 'grenade cleanup'));
await C.evaluate(() => {
  NG.local.mv.pos.set(0, -5, 23);
  NG.local.mv.vel.set(0, -5, 0);
});
await C.waitForFunction(() => !NG.game.me.alive, null, { timeout: 5000 });
ok(1, 'falling kills');
await C.waitForFunction(() => NG.game.me.alive, null, { timeout: 9000 });
ok(1, 'client respawns');
await C.evaluate(() => NG.game.req({ k: 'chat', t: '<b>hi</b>' }));
await H.waitForFunction(() => /<b>hi/.test(document.getElementById('chl').textContent), null, { timeout: 3000 });
ok(1, 'chat arrives, escaped');
console.log(
  'interval',
  await C.evaluate(() => Math.round(NG.game.players.get(0).iv)),
  'jitter',
  await C.evaluate(() => Math.round(NG.game.players.get(0).jit)),
  'ping',
  await C.evaluate(() => NG.net.rtt()),
  'interp delay',
  await C.evaluate(() => Math.round(NG.game.players.get(0).dl || 0))
);
const tl = Date.now();
await D.close();
await H.waitForFunction(() => ![...NG.game.players.values()].some(p => p.name === 'Dora'), null, { timeout: 30000 })
  .then(() => ok(Date.now() - tl < 16000, 'leaver is removed after ' + (Date.now() - tl)))
  .catch(() => ok(0, 'leaver is removed'));
// end of match and rematch
await H.evaluate(() => {
  NG.game.left = 0.05;
});
await C.waitForFunction(() => NG.game.phase === 'end', null, { timeout: 5000 });
ok(1, 'match end replicates');
await H.evaluate(() => {
  NG.game.cfg = { ...NG.game.cfg, rot: 1 };
});
await H.evaluate(() => {
  NG.game.endAt = NG.game.time;
});
await C.waitForFunction(() => NG.game.phase === 'play' && NG.game.me.alive, null, { timeout: 8000 });
ok(1, 'rematch');
await H.evaluate(() => NG.game.emit({ k: 'lobby' }));
await C.waitForSelector('#lobby:not([hidden])', { timeout: 4000 });
ok(1, 'back to lobby');
await H.click('#bLeave');
await C.waitForFunction(() => /host/.test(document.getElementById('stat').textContent) && NG.game.phase === 'menu', null, { timeout: 9000 });
ok(1, 'host leaving is explained');
for (const b of bs) await b.close();
