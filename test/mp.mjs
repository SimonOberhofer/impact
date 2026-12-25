// node test/mp.mjs <brokers>   three real browser pages connected through WebRTC
import { ok } from './_page.mjs';
import { chooseMap, closeAll, enter, host, join } from './_room.mjs';
const [H, C, D] = await Promise.all([join('Hostine'), join('Clemens'), join('Dora')]);
await enter(C, 'ZZZZZZ');
await C.waitForFunction(() => /No room/.test(document.getElementById('stat').textContent), null, { timeout: 25000 });
ok(1, 'unknown code gives a clear message');
const code = await host(H);
const t = Date.now();
await enter(C, code.toLowerCase());
await C.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
console.log('join took', Date.now() - t, 'ms');
ok(await H.evaluate(() => [...NG.game.players.values()].filter(p => !p.bot).length === 2), 'host sees two people');
ok(await C.evaluate(() => NG.game.players.size === 5), 'client sees 2 people + 3 bots');
await chooseMap(H, 'citadel');
await H.click('[data-k=skill][data-v="2"]');
await C.waitForFunction(() => NG.game.cfg.skill === 2, null, { timeout: 5000 });
ok(1, 'settings replicate');
await H.click('[data-k=skill][data-v="0"]');
await H.waitForTimeout(200);
await H.click('#bStart');
await C.waitForFunction(() => NG.game.phase === 'play' && NG.game.me?.alive, null, { timeout: 30000 });
ok(1, 'match starts on both');
ok(await C.evaluate(() => NG.game.wait > 0), 'countdown on the client');
await C.waitForFunction(() => !NG.game.wait, null, { timeout: 6000 });
for (const p of [H, C])
  await p.evaluate(() => {
    document.getElementById('click').hidden = true;
  });
await enter(D, code);
await D.waitForFunction(() => NG.game.me?.alive, null, { timeout: 30000 });
ok(1, 'late join spawns into the running match');
await H.waitForTimeout(1500);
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
    ok(0, 'client kill ' + JSON.stringify(await C.evaluate(() => [NG.game.me.hits, NG.game.me.shots, NG.game.players.get(0).hp, NG.local.id])))
  );
ok(await H.evaluate(i => NG.game.players.get(i).k === 1 && NG.game.me.d === 1, cid), 'host score agrees');
// both film the same kill on their own; the killer's crosshair has to be on the target although everything arrives late
const off = await H.evaluate(async () => {
  const G = NG.game,
    r = G.replay;
  let best = 99;
  for (let i = 0; i < 400 && !G.me.alive; i++) {
    if (r.clip && Math.abs(r.t - r.clip.kill) < 0.15) {
      const o = NG.R.camera.position,
        d = r.ghosts
          .get(0)
          .s.p.clone()
          .setY(r.ghosts.get(0).s.p.y + 1.15)
          .sub(o)
          .normalize();
      best = Math.min(best, (Math.acos(Math.min(1, d.dot(NG.R.camera.getWorldDirection(o.clone())))) * 180) / Math.PI);
    }
    await new Promise(f => setTimeout(f, 10));
  }
  return best;
});
ok(off < 6, `killcam through the eyes of the client: ${off.toFixed(1)} degrees off`);
await H.waitForFunction(() => NG.game.me.alive, null, { timeout: 9000 });
ok(1, 'host respawns');
// everybody sees what the hands of the others are doing
const sees = (what, cond) =>
  H.waitForFunction(([i, c]) => new Function('a', 'return ' + c)(NG.game.players.get(i).av.action), [cid, cond], { timeout: 5000 })
    .then(() => ok(1, 'host sees ' + what))
    .catch(() => ok(0, 'host sees ' + what));
await C.evaluate(() => NG.input.edge.add('KeyR'));
await sees('the client reload', '/^reload/.test(a.main?.name)');
// grenade and push reach the other side
await C.evaluate(() => {
  NG.local.bag.t1 = 1;
  NG.input.edge.add('KeyE');
});
await sees('the arm that throws', '!!a.free');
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
const stand = p =>
  p.evaluate(() => {
    const { winners: w, upNext: n } = NG.game;
    return JSON.stringify([w.cast.map(c => [c.id, c.weapon]), w.awards.map(a => [a.id, a.title, a.n]), n.mode, n.map]);
  });
await C.waitForFunction(() => NG.game.upNext, null, { timeout: 5000 });
ok((await stand(H)) === (await stand(C)), 'both see the same podium, awards and next match: ' + (await stand(C)));
ok(1, 'match end replicates');
const tally = p =>
  p.evaluate(() =>
    [...NG.game.players.values()].map(q => [q.id, q.score, q.pts, q.d, Math.round(q.dmg), [...q.vs].filter(([, v]) => v.k).map(([i, v]) => [i, v.k])])
  );
const [tH, tC] = [await tally(H), await tally(C)].map(t => JSON.stringify(t.sort((a, b) => a[0] - b[0])));
ok(tH === tC, 'same scoreboard on both sides' + (tH === tC ? '' : `\n  ${tH}\n  ${tC}`));
ok(await C.evaluate(() => NG.game.nextIn > 5), 'the client knows when the next round starts');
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
await C.waitForFunction(() => NG.game.isHost && NG.game.phase === 'lobby' && !NG.game.hold, null, { timeout: 15000 });
ok(1, 'the guest takes over when the host leaves');
await closeAll();
