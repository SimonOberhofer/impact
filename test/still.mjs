// node test/still.mjs   nobody runs on the spot after the match or during the countdown, and a menu stops a match against bots -> /tmp/still_*.jpg
import { ok, open, run, solo } from './_page.mjs';
const { b, p } = await open({ w: 640, h: 360, settings: { bots: 5, map: 'depot', skill: 2 } });
const get = f => p.evaluate(f),
  shot = n => p.screenshot({ path: `/tmp/still_${n}.jpg`, type: 'jpeg', quality: 85, timeout: 120000 });
/** how fast the bots seem to walk, and how far the one that gets furthest is after half a second */
const bots = async () => {
  await get(() => {
    window.was = [...NG.game.players.values()].filter(q => q.bot && q.alive).map(q => [q, q.d, q.s.p.clone(), q.s.v.length()]);
  });
  await run(p, 0.5, '', false);
  return get(() => {
    const L = was.filter(([q, d]) => q.alive && q.d === d);
    return { n: L.length, speed: Math.max(...L.map(w => w[3])), way: Math.max(...L.map(w => w[2].distanceTo(w[0].s.p))) };
  });
};
await solo(p);
await run(p, 6, 'NG.game.me.hp = 100', false);
const live = await bots();
ok(live.n && live.way > 1, `during the match they run: ${live.way.toFixed(1)} m in half a second`);

// ---------- a menu over the match
const state = () =>
  get(() => {
    const G = NG.game;
    return JSON.stringify([G.time, G.left, G.me.hp, NG.local.t, [...G.players.values()].map(q => [q.k, ...q.s.p.toArray()])]);
  });
for (const s of ['pause', 'sett', 'help', 'loadout']) {
  await p.evaluate(s => (s === 'pause' ? NG.show(s) : NG.menu.go(s)), s);
  const was = await state();
  await run(p, 1, '', false);
  ok((await state()) === was, `nothing moves behind the page ${s}`);
  if (s !== 'pause') await get(() => NG.menu.back());
}
// the real frame loop, through the loadout and back
const frames = async n => {
  await get(() => {
    window.__raf = true;
    window.__f && requestAnimationFrame(window.__f);
  });
  await p.waitForTimeout(1500);
  await get(() => (window.__raf = false));
  await shot(n);
};
const view = () => get(() => [NG.R.vmCamera.fov, ...NG.R.vmCamera.quaternion.toArray(), NG.vm.root.visible].join());
await frames('pause');
const was = await state(),
  hands = await view();
await get(() => NG.menu.go('loadout'));
await frames('loadout');
await get(() => NG.menu.back());
await frames('back');
ok((await state()) === was, 'nor in the real frame loop');
ok((await view()) === hands, 'the hands are back after a look at the loadout');
await get(() => {
  NG.show(null);
  document.getElementById('click').hidden = true;
});
await frames('on');
ok((await state()) !== was, 'afterwards it goes on');
await get(() => NG.menu.quickLoadout());
const quick = await state();
await run(p, 0.5, '', false);
ok((await state()) !== quick, 'the loadout key does not stop it');
await get(() => NG.show('pause'));
await get(() => Object.defineProperty(NG.net, 'alone', { value: false, configurable: true }));
const room = await state();
await run(p, 0.5, '', false);
ok((await state()) !== room, 'nor does a menu in a room with others');
await get(() => (delete NG.net.alone, NG.show(null)));

// ---------- the end
await get(() => {
  const G = NG.game,
    A = [...G.players.values()].filter(q => q.bot && q.alive);
  A[0]?.brain.throws(() => (window.thrown = 1));
  G.replay.best = G.replay.next = null;
  G.left = 0.001;
});
await run(p, 2.5, '', false); // whoever leaps for a Shockwave has to land first
ok(await get(() => NG.game.phase === 'end'), 'the match is over');
const end = await bots();
ok(end.n && end.speed < 0.05 && end.way < 0.02, `everybody stands still: ${end.speed.toFixed(2)} m/s, ${end.way.toFixed(2)} m`);
ok(await get(() => !window.thrown), 'and nobody throws anything any more');
await run(p, 0.1);
await shot('end');
for (let i = 0; i < 60 && (await get(() => NG.game.phase !== 'play')); i++) await run(p, 0.5, '', false);
await run(p, 1, '', false);
const count = await bots();
ok((await get(() => NG.game.wait)) > 0 && count.n && count.speed < 0.05, 'and during the next countdown');
await run(p, 3, '', false);
const next = await bots();
ok(next.way > 1, 'then they run again');
ok(!p.errors.length, 'no errors');
await b.close();
