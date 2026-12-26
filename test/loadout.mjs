// node test/loadout.mjs   five loadouts, the key during a match, when a change arrives, and the points on the scoreboard
import { ok, open, run, solo } from './_page.mjs';
const { b, p } = await open({ w: 640, h: 360, settings: { bots: 3, map: 'depot', pri: 'ak', spe: 'awm', ult: 'strike' } });
await p.evaluate(() => (NG.R.render = () => {}));
const js = f => p.evaluate(f),
  gun = () => js(() => NG.local.slots.slice(0, 2).join()),
  press = async c => {
    await p.keyboard.press(c);
    await run(p, 0.05, '', false);
  };
ok((await js(() => { const k = NG.S.kits; return k.length + k[0].name + k[0].pri + k[0].spe + k[0].s2; })) === '5Customakawmstrike', 'the single loadout of older versions becomes the first of five'); // prettier-ignore
await solo(p, true);
await run(p, 0.5, '', false);
ok((await gun()) === 'ak,awm', 'the match starts with it');
await press('Digit7');
ok((await js(() => NG.menu.screen)) === 'loadout', '7 opens the loadouts');
await press('Digit2');
const [pri, spe] = await js(() => [NG.S.kits[1].pri, NG.S.kits[1].spe]);
ok((await js(() => NG.menu.screen)) === null && (await gun()) === `${pri},${spe}`, 'before the start a loadout arrives at once: ' + (await gun()));
ok((await js(() => NG.local.id)) === pri, 'and the 2 does not draw the second weapon');
await js(() => (NG.game.wait = 0));
await run(p, 0.2, '', false);
await press('Digit7');
ok(
  await js(() => document.querySelectorAll('#sum [data-slot]').length === 11 && document.getElementById('load').hidden),
  'the page begins with everything that is carried'
);
await js(() => document.querySelector('#sum [data-slot="0"]').click());
await press('KeyE');
await js(() => document.querySelector('.look[data-id=r870]').click());
const now = () => js(() => NG.S.kits[1].spe + (document.getElementById('view').hidden ? '' : ' up close'));
ok((await now()) === 'r870', 'a click on a weapon equips it');
await js(() => document.querySelector('.insp[data-id=awm]').click());
ok((await now()) === 'r870 up close', 'Inspect only shows it up close');
await press('Enter');
ok((await now()) === 'awm', 'Enter equips it there and leads back');
await js(() => document.querySelector('.look[data-id=r870]').click());
await js(() => document.querySelector('.insp[data-id=awm]').click());
await press('Digit7');
await p.waitForFunction(() => document.getElementById('toast').textContent, null, { timeout: 8000, polling: 100 }).catch(() => {}); // it waits for a headline to go
ok(
  (await gun()) === `${pri},${spe}` && /next life/.test(await p.textContent('#toast')),
  'during a life it waits: ' + (await p.textContent('#toast'))
);
await js(() => NG.game.kill(NG.game.me, NG.game.roster[1], 'ak', false));
await run(p, 0.2, '', false);
await press('Digit7');
ok((await js(() => NG.menu.screen)) === 'loadout', 'the key also works while you are dead');
await press('Digit7');
await run(p, 5, 'if (i === 60) NG.input.edge.add("Space")', false);
ok((await gun()) === `${pri},r870`, 'and it is there in the next life');
const kept = await js(() => JSON.parse(localStorage.getItem('impact')));
ok(kept.kit === 1 && kept.kits[1].spe === 'r870', 'the choice is stored');

// ---------- the ways between the pages, and what perks do to the choice
const ways = await js(() => {
  const L = NG.menu.loadout,
    out = [],
    see = () => out.push(L.near ? 'near' : L.slot < 0 ? 'all' : L.slot),
    take = id => document.querySelector(`.look[data-id=${id}]`).click();
  NG.menu.go('loadout');
  see();
  L.open(0);
  L.inspect('mp5');
  see();
  for (let i = 0; i < 2; i++) (NG.menu.back(), see());
  L.open(4);
  const { p1, p2 } = L.kit;
  take(p2); // it is in the next slot: the two change places
  out.push(L.kit.p1 === p2 && L.kit.p2 === p1);
  take(p2); // once more: that is it
  see();
  Object.assign(L.kit, { p1: 'sense', p2: 'spotter', p3: 'supplier' });
  L.open(-1);
  out.push(document.querySelector('#bonus .all b').textContent);
  L.open(7);
  take('both');
  L.open(1);
  out.push(document.querySelectorAll('#load .look').length);
  take('m4');
  out.push(L.kit.spe, L.kit.pri !== 'm4');
  L.open(7);
  take('ghost');
  out.push(L.kit.spe !== 'm4'); // without its wildcard a second primary weapon is gone
  NG.menu.back();
  NG.menu.back();
  out.push(NG.menu.screen !== 'loadout');
  return out;
});
ok(
  ways.join() === 'all,near,0,all,true,all,Overwatch,' + ways[7] + ',m4,true,true,true' && ways[7] > 12,
  'back leads out step by step, perks and wildcards: ' + ways
);

// ---------- every choice up close
const odd = await js(() => {
  const L = NG.menu.loadout,
    CALLED = ['uav', 'jam', 'ammo', 'strike', 'crate', 'sentry', 'drone'], // these also show their device
    out = [];
  NG.menu.go('loadout');
  L.open(0);
  const n = document.querySelectorAll('#tabs [data-slot]').length;
  for (let slot = 0; slot < n; slot++) {
    L.open(slot);
    for (const { dataset } of document.querySelectorAll('#load .insp')) {
      const { id } = dataset;
      L.inspect(id);
      const lines = [...document.querySelectorAll('#shB b')].map(b => b.textContent),
        bars = [...document.querySelectorAll('#shB i')].map(i => +i.style.getPropertyValue('--v'));
      const fine = NG.stage.gun.children.length === (CALLED.includes(id) ? 2 : 1) && NG.stage.room.w > 0.05 && bars.every(v => v > 0 && v <= 1);
      if (!lines.length || !fine || /NaN|undefined/.test(lines.join())) out.push(id + ' ' + lines);
    }
    L.inspect(null);
  }
  NG.menu.back();
  NG.menu.back();
  return out;
});
ok(!odd.length, 'every weapon, streak and grenade has a model and figures ' + odd);

// a match left in the middle of a shot: nothing hangs in front of the rack
await p.setViewportSize({ width: 1280, height: 720 }); // a small window has no room for the rack
await js(() => {
  NG.vm.eject(3);
  NG.vm.dropMag();
  NG.menu.go('loadout');
  NG.stage.rackUp(1 / 60, true);
});
const strays = await js(() => {
  const { vm, stage, R } = NG,
    out = [];
  R.vmScene.traverseVisible(o => o.isMesh && out.push(o));
  let mine = 0;
  stage.rack.traverseVisible(o => (mine += o.isMesh ? 1 : 0));
  return [out.length - mine, mine > 0, vm.cases.filter(c => c.m.visible).length];
});
ok(strays[0] === 0 && strays[1] && strays[2] > 0, 'cases still in the air when a match is left do not hang in front of the loadout: ' + strays);
await js(() => {
  NG.menu.back();
  NG.stage.rackUp(1 / 60, false);
});
await p.setViewportSize({ width: 640, height: 360 });

// ---------- points
const pts = await js(() => {
  const G = NG.game;
  G.emit({ k: 'start', cfg: G.cfg, left: 300 });
  const [me, a, c] = G.roster;
  for (const q of G.roster) Object.assign(q, { alive: true, hp: 100, sh: 100, safe: 0, streak: 0, multi: 0, brain: q.brain });
  G.wait = 0;
  me.s.p.set(0, 0, 0);
  a.s.p.set(3, 0, 0);
  G.damage(a, c, 60, false, 'm4', [0, 0, 0]);
  G.damage(a, me, 200, true, 'm4', [0, 0, 0]);
  return [me.pts, c.pts, me.from.kill, me.from.medal, c.from.assist, me.pub().pts];
});
ok(pts.join() === '250,40,100,150,40,250', 'First Blood with a headshot 250, assist 40: ' + pts);
await js(() => NG.game.on({ k: 'cap', z: 0, t: 0, by: [NG.game.myId] }));
ok((await js(() => NG.game.me.pts)) === 350, 'a zone brings 100');
await js(() => NG.input.k.add('Tab'));
await js(() => {
  window.__raf = true;
  requestAnimationFrame(window.__f);
});
await p.waitForFunction(() => /Medals/.test(document.getElementById('board').textContent), null, { timeout: 8000 }).catch(() => 0);
const board = await js(() => document.getElementById('board').textContent);
ok(
  /Score/.test(board) && /350/.test(board) && /Medals 150/.test(board),
  'the scoreboard shows them and where they came from: ' + board.slice(0, 400)
);
await js(() => (NG.game.cfg.mode = 'gun'));
await js(() => (window.__raf = false));
await p.waitForTimeout(100);
await js(() => NG.input.k.clear());
await press('Digit7');
ok((await js(() => NG.menu.screen)) === null, 'no loadouts in Gun Game');
ok(!p.errors.length, 'no errors');
await b.close();
