// node test/mpgoals.mjs [bomb|infection|juggernaut]   the modes with a goal of their own between two real browser pages, with a guest who comes late (servers as in mp.mjs)
import { ok } from './_page.mjs';
import { chooseMap, closeAll, enter, host, join } from './_room.mjs';
const [H, C, D] = await Promise.all([join('Host'), join('Guest'), join('Late')]);
const until = (p, f, a, ms = 15000) =>
  p.waitForFunction(f, a, { timeout: ms }).then(
    () => true,
    () => false
  );
const code = await host(H);
await enter(C, code);
await C.waitForSelector('#lobby:not([hidden])', { timeout: 20000 });
await chooseMap(H, 'depot');
const id = await C.evaluate(() => NG.game.myId);
/** a match of this mode, with bots that stand still */
const start = async mode => {
  await H.evaluate(() => NG.game.phase === 'lobby' || NG.game.emit({ k: 'lobby' }));
  await H.evaluate(m => document.querySelector(`[data-k=mode][data-v=${m}]`).click(), mode);
  await H.evaluate(() => document.getElementById('bStart').click());
  const there = m => NG.game.phase === 'play' && NG.game.cfg.mode === m && !!NG.game.me && !NG.game.wait;
  await Promise.all([H, C].map(p => until(p, there, mode)));
  await H.evaluate(() => {
    for (const q of NG.game.players.values()) if (q.bot) q.brain.update = () => {};
  });
  for (const p of [H, C]) await p.evaluate(() => void (document.getElementById('click').hidden = true));
};

const only = process.argv[2],
  part = name => !only || only === name;
if (part('bomb')) {
  // the guest attacks, holds the key and has planted the bomb; who comes late hears it tick
  await start('bomb');
  await H.evaluate(i => {
    const G = NG.game;
    G.rule.round.call(G, G.players.get(i).team);
  }, id);
  await until(C, () => NG.game.ms?.atk === NG.game.me.team && NG.game.me.alive && !NG.game.wait);
  await C.evaluate(() => {
    NG.local.mv.reset(NG.game.zones[0].p.clone(), 0);
    NG.input.k.add('KeyG');
  });
  const busy = await until(H, i => NG.game.ms.who === i, id);
  const set = await until(C, () => NG.game.ms.ph === 'set', null, 9000);
  await C.evaluate(() => NG.input.k.clear());
  const planted = await H.evaluate(i => [NG.game.ms.ph, NG.game.ms.by === i, NG.game.players.get(i).score], id);
  ok(busy && set && planted.join() === 'set,true,1', `a guest plants the bomb, the host decides it: ${busy} ${set} ${planted}`);
  await enter(D, code);
  const late = await until(D, () => NG.game.ms?.ph === 'set' && !!NG.game.bomb && !NG.game.me.alive);
  ok(late, 'who comes late sees the bomb and waits for the next round: ' + (await D.evaluate(() => JSON.stringify([NG.game.ms, NG.game.me?.alive]))));
  await H.evaluate(() => (NG.game.left = 0.2));
  const next = await Promise.all([H, C, D].map(p => until(p, () => NG.game.me.alive && NG.game.teamScore.includes(1) && NG.game.ms.ph === 'go')));
  ok(next.every(Boolean), 'it goes off, and everybody is there for the next round: ' + next);

  // a lie of the guest: the key held far away from the places
  await C.evaluate(() => NG.game.req({ k: 'use', on: 1 }));
  await C.waitForTimeout(600);
  ok(await H.evaluate(i => NG.game.ms.who !== i, id), 'nobody plants anywhere else');
} else await enter(D, code);
if (part('infection')) {
  // the guest goes down and turns, on every screen
  await start('infection');
  await until(H, () => NG.game.roster.some(p => p.role === 'infected'), null, 20000);
  await H.evaluate(i => {
    const G = NG.game,
      p = G.players.get(i),
      by = G.roster.find(q => q.role === 'infected');
    if (by && by !== p) G.kill(p, by, 'knife', false);
  }, id);
  const turned = await Promise.all([H, C, D].map(p => until(p, i => NG.game.players.get(i)?.role === 'infected', id)));
  const hands = await until(C, () => NG.game.me.alive && NG.local.id === 'knife');
  ok(turned.every(Boolean) && hands, `the guest is infected and has nothing but the knife: ${turned} ${await C.evaluate(() => NG.local.id)}`);
}
if (part('juggernaut')) {
  // the guest is the Juggernaut: big and tough for everybody
  await start('juggernaut');
  await H.evaluate(i => {
    const G = NG.game,
      p = G.players.get(i),
      by = G.roster.find(q => q.role === 'juggernaut');
    if (by !== p) (by && G.kill(by, p, 'm4', false), by || G.become(p, 'juggernaut'));
  }, id);
  const big = await Promise.all(
    [H, C, D].map(p => until(p, i => NG.game.players.get(i)?.role === 'juggernaut' && NG.game.players.get(i).s.big > 1, id))
  );
  const gun = await until(C, () => NG.local.id === 'm249');
  // a rocket's worth of damage is little to it, and the guest sees the same as the host
  await H.evaluate(i => {
    const G = NG.game,
      p = G.players.get(i);
    G.damage(
      p,
      G.roster.find(q => q !== p && q.alive && G.enemy(p, q)),
      100,
      false,
      'm4',
      [0, 0, 0]
    );
  }, id);
  await C.waitForTimeout(500);
  const left = await Promise.all([H, C].map(p => p.evaluate(i => (p => Math.round(p.hp + p.sh))(NG.game.players.get(i)), id)));
  ok(
    big.every(Boolean) && gun && left[0] > 160 && left[0] < 200 && left[0] === left[1],
    `the guest is the Juggernaut on every screen: ${big} ${gun} ${left}`
  );
}
// the host goes: whoever takes over knows the state of the mode, and the match goes on to its end
const was = await H.evaluate(() => [NG.game.cfg.mode, NG.game.roster.map(p => p.role).filter(Boolean)[0] || '']);
await H.waitForTimeout(2200); // the host tells what it knows once a second
await H.evaluate(() => document.getElementById('bQuit').click());
await Promise.any([C, D].map(p => p.waitForFunction(() => NG.game.isHost, null, { timeout: 25000 }))).catch(() => 0);
const kept = await Promise.all(
  [C, D].map(p =>
    until(p, ([m, r]) => !NG.game.hold && NG.game.phase === 'play' && NG.game.cfg.mode === m && (!r || NG.game.roster.some(p => p.role === r)), was)
  )
);
const [N, O] = (await C.evaluate(() => NG.game.isHost)) ? [C, D] : [D, C];
const goes = await until(N, () => ((window.t0 ??= NG.game.left), NG.game.left < window.t0 - 1), null, 12000);
ok(kept.every(Boolean) && goes, `the next host goes on with ${was}: ${kept} ${goes}`);
if (was[0] === 'bomb') {
  const n = await N.evaluate(() => ((NG.game.left = 0.2), NG.game.ms.n));
  ok(await until(O, n => NG.game.ms.n === n + 1 && NG.game.me.alive, n), 'and the next round comes');
}
ok(![H, C, D].some(p => p.errors.length), 'no errors ' + [H, C, D].flatMap(p => p.errors).slice(0, 3));
await closeAll();
process.exit(process.exitCode);
