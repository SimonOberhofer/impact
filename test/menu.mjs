// node test/menu.mjs [folder]   silence in the background, the link to report a bug, the settings, the glow in the colour of a player.
// With a folder it also takes pictures of the settings and the pause menu
import { ok, open, run, solo } from './_page.mjs';
import { WEAPON_IDS } from '../src/weapons/data.js';
const out = process.argv[2],
  { b, p } = await open({ settings: { map: 'gallery', bots: 2, mode: 'ffa' } });
const picture = async name => out && (await p.screenshot({ path: `${out}/${name}.png` }));

// ---------- sound
const loud = () => p.evaluate(() => new Promise(r => setTimeout(() => r(NG.sound.master.gain.value), 400)));
await p.evaluate(() => {
  window.__front = true;
  document.hasFocus = () => window.__front;
  NG.sound.init();
});
const front = on =>
  p.evaluate(on => {
    window.__front = on;
    dispatchEvent(new Event(on ? 'focus' : 'blur'));
  }, on);
const sounds = [await loud()];
await front(false);
sounds.push(await loud());
await p.evaluate(() => NG.sound.setVol(0.5)); // nothing may wake it up meanwhile
sounds.push(await loud());
await front(true);
sounds.push(await loud());
await p.evaluate(() => document.querySelector('[data-k=muteAway][data-v="0"]').click());
await front(false);
sounds.push(await loud());
await front(true);
const [a, away, still, back, off] = sounds.map(v => Math.round(v * 100) / 100);
ok(a > 0.6 && away === 0 && still === 0 && back === 0.5, `silent in the background: ${sounds.map(v => v.toFixed(2))}`);
ok(off === 0.5, 'and not if the settings say so');

// ---------- the small click: a step from one choice to the next, never a button the mouse only passes over
const clicks = await p.evaluate(async () => {
  const { menu: M, sound: S } = NG,
    ui = S.ui,
    said = [],
    wait = ms => new Promise(r => setTimeout(r, ms)),
    count = async f => ((said.length = 0), await f(), said.join()),
    pass = root => {
      for (const b of document.querySelectorAll(`${root} button`)) b.dispatchEvent(new PointerEvent('pointerover', { bubbles: true }));
    };
  S.ui = k => said.push(k);
  const was = M.screen,
    o = {};
  for (const s of ['loadout', 'maps', 'sett']) {
    M.show(s);
    await wait(50);
    o[s] = await count(() => pass(`#${s}`));
  }
  const slider = document.querySelector('#setl [data-k=vol]');
  o.slider = await count(() => {
    for (let i = 0; i < 9; i++) slider.dispatchEvent(new Event('input'));
    slider.dispatchEvent(new Event('change'));
  });
  M.show('home');
  o.buttons = await count(() => pass('#home'));
  const rows = [...document.querySelectorAll('.rw')];
  M.row(rows.at(-1).dataset.r);
  o.rows = (await count(() => rows.forEach(r => r.dispatchEvent(new PointerEvent('pointerenter'))))).split(',').length - rows.length;
  M.show(was);
  S.ui = ui;
  return o;
});
const { slider, rows: opened, ...passed } = clicks;
ok(
  Object.values(passed).every(v => !v),
  `no sound from passing over buttons and cards: ${JSON.stringify(passed)}`
);
ok(slider === 'move' && opened === 0, 'one for a slider that is let go and for every row that opens');

// ---------- the soldier in the menu: whatever the weapon, both hands are on it and nothing is left half done
const hands = await p.evaluate(ids => {
  const { stage: S } = NG,
    { cast } = S,
    bad = [];
  for (const weapon of ids) {
    S.cast = () => [{ key: 'me', color: '#e5484d', weapon, at: [0, 0] }];
    S.clear();
    const look = when => {
      const { a } = S.soldiers.get('me'),
        far = ['L', 'R'].map(n =>
          a.gun.a[n].p
            .clone()
            .applyMatrix4(a.gunH.matrix)
            .distanceTo(a.b['hd' + n].position)
        );
      if (a.gid !== weapon || a.action.main || far[1] > 0.08 || (far[0] > 0.08 && !a.gun.hold.free))
        bad.push(`${weapon} ${when}: ${a.action.main?.name || ''} hands ${far.map(v => v.toFixed(2))} m off`);
    };
    const run = s => {
      for (let t = 0; t < s; t += 1 / 30) S.scene(1 / 30, 'home', NG.hud.overlay);
    };
    run(1 / 30);
    look('on arrival');
    run(2);
    look('standing');
    S.soldiers.get('me').look = 0;
    run(6);
    look('after a look at it');
  }
  // changed on the loadout page
  S.cast = () => [{ key: 'me', color: '#e5484d', weapon: ids[0], at: [0, 0] }];
  for (let t = 0; t < 2; t += 1 / 30) S.scene(1 / 30, 'home', NG.hud.overlay);
  const { a } = S.soldiers.get('me');
  if (a.gid !== ids[0] || a.action.main) bad.push('a change of weapon does not end');
  S.cast = cast;
  S.clear();
  return bad;
}, WEAPON_IDS);
ok(!hands.length, 'the soldier in the menu holds every weapon in both hands: ' + hands.slice(0, 5).join('; '));

// ---------- settings
await p.evaluate(() => (NG.menu.go('sett'), NG.frame(0.5)));
const rows = await p.evaluate(() => {
  // every tab once, with the key that leads to the next one
  const shown = new Set();
  for (const _ of document.querySelectorAll('[data-tab]')) {
    for (const e of document.querySelectorAll('#setl .set')) if (e.offsetParent) shown.add(e);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', bubbles: true }));
  }
  return {
    n: shown.size,
    pad: [...shown].some(e => /Controller/.test(e.textContent)),
    empty: [...shown].some(e => !e.querySelector('input, .seg .on'))
  };
});
ok(rows.n === 18 && !rows.pad && !rows.empty, `${rows.n} settings, none for a controller that is not there`);
await picture('settings');

// ---------- report a bug
await p.evaluate(() => {
  NG.show('home');
  window.open = (url, ...rest) => (window.__url = [url, ...rest]);
});
const report = () =>
  p.evaluate(() => {
    document.getElementById('bBug').click();
    const u = new URL(window.__url[0]);
    return { at: u.origin + u.pathname, body: u.searchParams.get('body'), title: u.searchParams.get('title'), rest: window.__url.slice(1).join() };
  });
const home = await report();
ok(/^https:\/\/github\.com\/[^/]+\/[^/]+\/issues\/new$/.test(home.at) && home.rest === '_blank,noopener', 'opens ' + home.at);
await picture('home');
await solo(p);
await run(p, 0.5);
await p.evaluate(
  () => (setTimeout(() => dispatchEvent(new ErrorEvent('error', { message: 'broken in file:///C:/Users/me/x.html' }))), NG.show('pause'))
);
await p.waitForTimeout(700);
await picture('pause');
const { body, title } = await report();
ok(title === 'Gallery: ' && /Map: Gallery/.test(body) && /Mode: Free for All/.test(body), 'map and mode are filled in');
ok(/Version: \S+/.test(body) && /Browser: Mozilla/.test(body) && /2 bots \(Normal\)/.test(body), 'so are version, browser and bots');
ok(/Error: broken in/.test(body) && !/Users|Simon/.test(body), 'errors come along, names and paths do not');

// ---------- glow
const glow = await p.evaluate(() => {
  const G = NG.game,
    hue = c => {
      const h = {};
      c.getHSL(h);
      return h.h;
    },
    all = () =>
      G.roster
        .filter(q => q.id !== G.myId)
        .map(q => {
          const r = q.av.u.rim.value,
            c = r.clone().set(G.colorOf(q)),
            d = Math.abs(hue(r) - hue(c));
          return { off: Math.min(d, 1 - d), light: Math.max(r.r, r.g, r.b), team: q.team, colour: G.colorOf(q) };
        }),
    ffa = all();
  G.cfg = { ...G.cfg, mode: 'tdm' };
  G.roster.forEach((q, i) => (q.team = i % 2));
  G.recolor();
  return { ffa, team: all(), own: G.own };
});
ok(
  [...glow.ffa, ...glow.team].every(g => g.off < 0.03 && g.light > 0.3),
  'everybody shines in the own colour: ' + glow.ffa.map(g => g.colour)
);
ok(
  glow.team.every(g => g.colour === (g.team === glow.own ? '#3e8bff' : '#e5484d')),
  'and in the colour of the team in team modes'
);
ok(!p.errors.filter(e => !/broken in/.test(e)).length, 'no errors');
await b.close();
