// node test/knife.mjs [out.jpg]   the knife in a real match: slashes, stab, backs, walls, slots, V next to it, bots
import { open, ok, run, solo } from './_page.mjs';
const out = process.argv[2],
  { b, p } = await open({ settings: { map: 'citadel', quality: 'medium' } });
await solo(p);
await run(p, 0.6, '', false);
await p.evaluate(() => {
  const { game: G, local: L } = NG,
    bots = [...G.players.values()].filter(q => q.bot);
  window.T = bots[0];
  window.think = T.brain.update;
  window.log = [];
  window.sounds = [];
  const emit = G.emit.bind(G),
    play = NG.game.sound.play.bind(NG.game.sound);
  G.emit = (e, ...a) => (log.push({ ...e }), emit(e, ...a));
  G.sound.play = (n, o) => (sounds.push(n), play(n, o));
  /** d metres apart, the enemy looks at us (face) or away */
  window.setup = (d, face) => {
    for (const q of bots) {
      q.brain.update = () => {};
      if (!q.alive) G.spawn(q);
      q.safe = 0;
      q.hp = q.sh = 100;
      q.brain.mv.pos.set(-29, 2.5, 0);
      q.s.p.copy(q.brain.mv.pos);
    }
    G.me.safe = 1e9;
    L.mv.reset(L.mv.pos.clone().set(10, 0.05, 6), Math.PI / 2);
    L.mv.vel.set(0, 0, 0);
    L.yaw = Math.PI / 2;
    L.pitch = -0.1;
    T.brain.mv.pos.set(10 - d, 0.02, 6);
    T.brain.mv.yaw = T.s.yaw = face ? -Math.PI / 2 : Math.PI / 2;
    T.s.p.copy(T.brain.mv.pos);
    log.length = sounds.length = 0;
  };
  window.left = () => (T.alive ? T.hp + T.sh : 0);
});
const key = k => run(p, 1 / 60, `NG.input.edge.add('${k}')`, false),
  get = js => p.evaluate(js);
await get('setup(1.9, true)');
await key('KeyG');
await run(p, 0.9, '', false);
ok((await get('NG.local.id')) === 'knife', 'F draws the knife');
await key('M0');
await run(p, 0.45, '', false);
ok((await get('left()')) === 130, 'a slash takes 70: ' + (await get('left()')));
ok(await get(`log.some(e => e.k === 'slap' && e.s === 1) && sounds.includes('cut')`), 'others see the slash, the hit is heard');
await get('setup(1.9, true)');
await run(p, 1.5, `NG.input.mb[0] = true`, false);
await get(`NG.input.mb[0] = false`);
await run(p, 0.6, '', false);
const swings = await get(`log.filter(e => e.k === 'slap').map(e => e.s).join('')`);
ok(/^(12){2,3}$|^(21){2,3}$|^(12)+1$|^(21)+2$/.test(swings), 'held down the slashes take turns: ' + swings);
ok(!(await get('T.alive')), 'three slashes kill from the front');
await get('setup(1.9, false)');
await key('M0');
await run(p, 0.45, '', false);
ok((await get('left()')) === 100, 'a slash in the back takes 100: ' + (await get('left()')));
await get('setup(3, true)');
await run(p, 0.5, '', false);
await key('M2');
await run(p, 1, '', false);
ok((await get('left()')) === 70, 'a stab carries the last step and takes 130: ' + (await get('left()')));
await get('setup(1.9, false)');
await key('M2');
await run(p, 0.6, '', false);
const kill = await get(`log.find(e => e.k === 'kill')`);
ok(kill?.w === 'knife' && kill.c === 1, 'a stab in the back kills at once: ' + JSON.stringify(kill));
await run(p, 0.3);
if (out) await p.screenshot({ path: out, type: 'jpeg', quality: 88 });
await run(p, 0.5, '', false);
await get('setup(6, true)');
await key('M0');
await run(p, 0.5, '', false);
ok((await get('left()')) === 200, 'nothing happens out of reach');
await run(p, 0.1, `NG.input.edge.add('KeyV')`, false);
ok((await get('NG.vm.busy')) === 'melee', 'V still hits with the fist: ' + (await get('NG.vm.busy')));
await run(p, 1.2, '', false);
await key('KeyZ');
await run(p, 1.5);
ok((await get('NG.vm.busy')) === 'inspect', 'the key next to X looks at the knife');
if (out) await p.screenshot({ path: out.replace('.jpg', '2.jpg'), type: 'jpeg', quality: 88 });
await key('M0');
await run(p, 0.05, '', false);
ok(/slash/.test(await get('NG.vm.busy')), 'a slash cuts the inspection short');
await run(p, 0.6, '', false);
await key('Digit1');
await run(p, 0.6, '', false);
ok(await get('NG.local.id === NG.local.slots[0]'), 'and 1 goes back to the rifle');
const wheel = [];
for (const k of ['WD', 'WD', 'WU', 'KeyG', 'WD', 'KeyG', 'WU']) {
  await key(k);
  await run(p, 0.6, '', false);
  wheel.push(await get('NG.local.id === "knife" ? "knife" : NG.local.slots.indexOf(NG.local.id)'));
}
ok(wheel.join() === '1,0,1,knife,1,knife,1', 'the wheel passes over the knife and leads back from it: ' + wheel);
ok(!/knife/i.test(await get(`document.getElementById('oth').innerHTML`)), 'and the list of weapons does not show it');
// how fast it runs
const pace = {};
for (const [k, id] of [
  ['KeyG', 'knife'],
  ['Digit1', 'm4']
]) {
  await get('setup(20, true); NG.local.mv.pos.set(10, 0.05, 6); NG.input.mb[0] = false');
  await key(k);
  await run(p, 0.8, '', false);
  await get(`NG.input.k.add('KeyW'); NG.input.k.add('ShiftLeft')`);
  let top = 0;
  for (let i = 0; i < 8; i++) {
    await run(p, 0.1, '', false);
    top = Math.max(top, await get('Math.hypot(NG.local.mv.vel.x, NG.local.mv.vel.z)'));
  }
  await get('NG.input.k.clear()');
  pace[id] = top;
}
ok(
  pace.knife > pace.m4 * 1.07 && pace.knife < pace.m4 * 1.13,
  `sprint with the knife ${pace.knife.toFixed(2)} m/s, with the rifle ${pace.m4.toFixed(2)} m/s`
);
// a bot without a round left in front of somebody
await get(
  `setup(1.9, true); T.brain.update = think; T.brain.cd = 0; T.brain.ammo[T.pri] = 0; NG.game.me.safe = 0; T.brain.res = 0; for (const k of Object.keys(T.brain.ammo)) if (k !== 'knife') T.brain.ammo[k] = 0`
);
await run(p, 3, `NG.game.me.hp = NG.game.me.sh = 100; NG.game.me.alive && NG.local.mv.pos.set(10, 0.05, 6)`, false);
ok(await get(`log.some(e => e.k === 'dmg' && e.w === 'knife' && e.t === NG.game.me.id)`), 'an empty bot draws the knife and uses it');
ok(!p.errors.length, 'no errors');
await b.close();
