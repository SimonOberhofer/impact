// node test/handover.mjs [leave|crash|split] [ffa|gun|tdm|zones]   the host goes in the middle of a match: who takes over, and is everything still there?
import { ok } from './_page.mjs';
import { chooseMap, closeAll, enter, host, join, skipFrames } from './_room.mjs';
const how = process.argv[2] || 'leave',
  mode = process.argv[3] || 'ffa';
const [H, C, D] = await Promise.all([join('Hostine'), join('Clemens'), join('Dora')]);
const code = await host(H);
await enter(C, code);
await C.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
await enter(D, code);
await D.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
// clicked by script, the tiny window hides part of the lobby
await chooseMap(H, 'depot');
for (const s of [`[data-k=mode][data-v=${mode}]`, '#bStart']) await H.evaluate(s => document.querySelector(s).click(), s);
const playing = p =>
  p.waitForFunction(() => NG.game.phase === 'play' && !NG.game.hold && !NG.game.wait && NG.game.me?.alive, null, { timeout: 25000 });
await Promise.all([H, C, D].map(playing));
await H.waitForTimeout(3000); // three software renderers on one machine need a moment after loading the map
await Promise.all([H, C, D].map(playing));
const ids = await Promise.all([C, D].map(p => p.evaluate(() => NG.game.myId)));
// a score worth keeping, and nobody who changes it by accident
for (const p of [H, C, D]) await p.evaluate(() => (NG.game.guard = () => {})); // the sentry holds its fire
await H.evaluate(ids => {
  const G = NG.game,
    [c, d] = ids.map(i => G.players.get(i));
  for (const p of G.players.values()) if (p.bot) p.brain.update = () => {};
  Object.assign(c, { k: 5, score: 5, streak: 3, pts: 777 });
  Object.assign(d, { k: 2, score: 2, d: 4, w: 1 });
  // four kills into a life, one streak on the belt and a sentry on the ground
  if (G.tiers) {
    for (let i = 0; i < 4; i++) G.advance(c);
    G.addGadget('sentry', d, d.s.p, 0);
    [...G.gadgets.values()][0].left = 400;
  }
  if (G.zones.length) {
    Object.assign(G.zones[1], { o: 1, c: 1 });
    G.teamScore = [30, 60];
  }
  G.scores();
}, ids);
await H.waitForTimeout(2500); // the host tells what it knows once a second
// D counts the win itself, like everybody does at the end of a match
for (const p of [H, C, D]) await p.evaluate(i => (NG.game.players.get(i).w = 1), ids[1]);
const before = await C.evaluate(() => ({
  left: NG.game.left,
  line: NG.game.kept.heirs,
  t: NG.game.kept.t,
  zones: NG.game.zones
    .slice(0, 2)
    .map(z => z.o)
    .join() // a bot may take the third one meanwhile
}));
ok(before.line.length === 2, 'line of succession ' + before.line);
const heirIs = ids.indexOf(before.line[0]),
  [N, O] = heirIs ? [D, C] : [C, D],
  t0 = Date.now();
if (how === 'leave') await H.evaluate(() => document.getElementById('bQuit').click());
else if (how === 'crash') H.goto('chrome://crash').catch(() => {});
else
  await H.evaluate(() => {
    // cable pulled: no connections, no broker, but the page lives on
    for (const l of NG.net.links.values()) l.pc.close();
    for (const c of NG.net.sig.ch) {
      window.back = window.back || [];
      const o = c.open.bind(c);
      c.open = () => window.back.push(o);
      c.ws.close();
    }
  });
await N.waitForFunction(() => NG.game.isHost, null, { timeout: 40000 });
console.log('  new host after', Date.now() - t0, 'ms');
await Promise.all([playing(N), playing(O)]);
console.log('  match goes on after', Date.now() - t0, 'ms');
// the round goes on with a short countdown, and only then the clock
await N.waitForFunction(t => NG.game.left < t, before.left, { timeout: 5000 }).catch(() => 0);
const state = p =>
  p.evaluate(() => {
    const G = NG.game;
    return {
      host: G.hostId,
      me: G.myId,
      left: G.left,
      pl: G.roster.map(p => [p.name, p.k, p.d, p.score, p.w, p.pts]).sort((a, b) => (a[0] < b[0] ? -1 : 1)),
      bots: G.roster.filter(p => p.bot).length,
      room: NG.net.code
    };
  });
const [n, o] = await Promise.all([state(N), state(O)]);
ok(n.host === before.line[0] && o.host === n.host, 'both agree on the host');
ok(n.room === code && o.room === code, 'the room keeps its code');
const row = (s, name) => JSON.stringify(s.pl.find(p => p[0] === name));
ok(row(n, 'Clemens').startsWith('["Clemens",5') && row(o, 'Clemens').startsWith('["Clemens",5'), 'score kept: ' + row(o, 'Clemens'));
ok(
  [n, o].every(s => JSON.parse(row(s, 'Clemens')).at(-1) >= 777),
  'and the points'
);
ok(row(n, 'Dora').startsWith('["Dora",2,4,2,1') && row(o, 'Dora').startsWith('["Dora",2,4,2,1'), 'score kept: ' + row(o, 'Dora'));
ok(!row(n, 'Hostine') && !row(o, 'Hostine') && n.bots === 3 && o.bots === 3, 'old host gone, three bots');
ok(before.left - n.left < 25 && n.left < before.left, `clock goes on: ${before.left.toFixed(1)} -> ${n.left.toFixed(1)}`);
ok(
  await N.evaluate(i => NG.game.players.get(i).streak !== undefined && NG.game.roster.every(p => !p.bot || p.brain), ids[0]),
  'bots think on the new host'
);
if (mode !== 'gun')
  for (const p of [N, O]) {
    const s = await p.evaluate(ids => {
      const c = NG.game.players.get(ids[0]);
      return [c.run, c.got.filter(Boolean).length, [...NG.game.gadgets.values()].map(g => g.y + (g.owner === NG.game.players.get(ids[1]))).join()];
    }, ids);
    ok(s.join() === '4,1,sentrytrue', 'kills in this life, the streak and the sentry are still there: ' + s);
  }
if (mode === 'gun')
  ok(await N.evaluate(() => NG.game.roster.every(p => !p.bot || p.brain.w === NG.game.rung(p))), 'bots keep the weapon of their rung');
if (mode === 'zones')
  for (const p of [N, O]) {
    const z = await p.evaluate(() => ({ o: NG.game.zones.map(z => z.o), ts: NG.game.teamScore }));
    ok(
      z.o.slice(0, 2).join() === before.zones && z.o[1] === 1 && z.ts[0] >= 30 && z.ts[1] > 60 && z.ts[1] < 80,
      `zones and points kept ${before.zones} -> ${JSON.stringify(z)}`
    );
  }
// both see each other move, and damage counts
await O.evaluate(() => (NG.local.mv.pos.x += 0.4));
const oid = o.me,
  at = await O.evaluate(() => NG.local.mv.pos.toArray());
await N.waitForFunction(([i, a]) => Math.hypot(NG.game.players.get(i).s.p.x - a[0], NG.game.players.get(i).s.p.z - a[2]) < 0.3, [oid, at], {
  timeout: 9000
})
  .then(() => ok(1, 'new host sees the guest move'))
  .catch(() => ok(0, 'new host sees the guest move'));
await O.evaluate(() => {
  const G = NG.game,
    bot = G.roster.find(p => p.bot && p.alive && G.enemy(G.me, p));
  for (let i = 0; i < 6; i++) G.req({ k: 'hit', t: bot.id, d: 200, c: 0, w: 'ak', q: [0, 0, 0] });
});
const kills = o.pl.find(p => p[0] === (heirIs ? 'Clemens' : 'Dora'))[1];
await O.waitForFunction(k => NG.game.me.k > k, kills, { timeout: 9000 })
  .then(() => ok(1, 'guest still scores'))
  .catch(() => ok(0, 'guest still scores'));
await N.waitForFunction(() => NG.game.roster.filter(p => p.bot && p.alive).length === 3, null, { timeout: 15000 });
ok(1, 'the dead come back');
// the old host returns
if (how === 'split')
  await H.evaluate(() => {
    for (const o of window.back) o();
  });
else if (how === 'leave') await enter(H, code);
else {
  const F = await join('Fritz');
  await enter(F, code);
  await playing(F);
  ok((await state(F)).host === n.host, 'somebody new gets in with the old code');
}
if (how !== 'crash') {
  await H.waitForFunction(() => !NG.game.isHost && NG.game.myId === 0 && NG.game.phase === 'play' && !NG.game.hold, null, { timeout: 40000 });
  const h = await state(H);
  ok(h.host === n.host && h.me === 0, 'old host is back as a guest on the old seat');
  await playing(H);
  // reload: the page finds its way back by itself
  await O.reload();
  await O.waitForFunction('window.READY', null, { timeout: 60000 });
  await skipFrames(O);
  await playing(O);
  const r = await state(O);
  ok(r.me === oid && r.pl.find(p => p[0] === (heirIs ? 'Clemens' : 'Dora'))[1] > kills, 'reload leads back to the same seat and score');
}
await closeAll();
