// node test/menu.mjs [folder]   silence in the background, the link to report a bug, the settings, the glow in the colour of a player.
// With a folder it also takes pictures of the settings and the pause menu
import { ok, open, run, solo } from './_page.mjs';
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

// ---------- settings
await p.evaluate(() => (NG.menu.go('sett'), NG.frame(0.5)));
const rows = await p.evaluate(() => {
  const shown = [...document.querySelectorAll('#setl .set')].filter(e => e.offsetParent);
  return { n: shown.length, pad: shown.some(e => /Controller/.test(e.textContent)), empty: shown.some(e => !e.querySelector('input, .seg .on')) };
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
    [...document.querySelectorAll('[data-bug]')].find(e => e.offsetParent).click();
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
