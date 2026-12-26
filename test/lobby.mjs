// node test/lobby.mjs [pics]   the lobby: what chance may draw for how many players, bots only where the host wants them, seats, and nothing moves under the pointer or while a room opens; pics: -> /tmp/lobby_*.jpg
import { ok, open } from './_page.mjs';
const { b, p } = await open({ w: 1440, h: 810, settings: { quality: 'medium', roomBots: 0, mode: '', map: '', mapVote: false } });
const js = (f, a) => p.evaluate(f, a);
await js(() => {
  NG.R.draw = NG.R.render;
  NG.R.render = () => {};
  NG.net.host = async () => ((NG.net.role = 'host'), (NG.net.sig = { up: true, close() {} }), (NG.net.code = 'K7PQ2M')); // a room without the network
});
await p.click('#bHost');
await p.waitForSelector('#lobby:not([hidden])');
await js(() => {
  window.come = n => {
    for (let i = 1; i <= n; i++) {
      const id = Math.max(...NG.game.players.keys(), 0) + 1;
      NG.game.addPlayer(id > 90 ? id - 90 : id, { name: 'Guest ' + id });
    }
    NG.game.fillBots();
  };
  window.go = id => (NG.game.drop(id), NG.game.fillBots());
  window.count = () => NG.game.roster.filter(q => q.bot).length;
  window.press = (k, v) => document.querySelector(`#cfg [data-k=${k}][data-v="${v}"]`).click();
});
ok(
  await js(() => NG.game.players.size === 1 && !count() && document.getElementById('bStart').disabled),
  'a new room is empty: no bot nobody asked for'
);

// ---------- the draw
const draws = await js(() => {
  const G = NG.game,
    out = [];
  for (let n = 2; n <= 12; n++) {
    come(1);
    const seen = new Set();
    let fits = true;
    for (let i = 0; i < 60; i++) {
      const C = G.cfg,
        d = i ? G.draw(C) : { mode: C.mode, map: C.map };
      if (i) fits &&= d.map !== C.map;
      G.cfg = { ...C, ...d };
      seen.add(d.mode);
      fits &&= G.suits(d.map, d.mode) && !(d.mode === 'zones' && d.map === 'moonwell');
    }
    out.push({ n, fits, team: seen.has('tdm') || seen.has('zones'), many: seen.size });
  }
  return out;
});
ok(
  draws.every(d => d.fits),
  'every map that comes up suits the players and the mode, and is not the one before'
);
ok(
  draws.every(d => d.team === (d.n > 3 && d.n % 2 === 0)),
  'teams only come up for even numbers from four on: ' + draws.map(d => `${d.n}:${d.many}`)
);
const odd = await js(() => {
  const G = NG.game,
    team = () => G.mode.team;
  while (!team()) G.cfg = { ...G.cfg, ...G.draw(G.cfg) };
  const { mode } = G.cfg;
  go(11);
  const now = G.cfg.mode,
    sides = team();
  press('mode', 'tdm');
  const chosen = G.cfg.mode,
    vs = document.querySelector('.vs p').textContent;
  come(1);
  return { mode, now, sides, chosen, vs, stays: G.cfg.mode };
});
ok(!odd.sides, `one of twelve leaves, so ${odd.mode} makes room for ${odd.now}`);
ok(
  odd.chosen === 'tdm' && odd.stays === 'tdm' && /^(6 against 5|5 against 6)$/.test(odd.vs),
  'what the host chooses is played, and the lobby says ' + odd.vs
);
const start = await js(() => {
  const G = NG.game,
    seen = [];
  while (G.players.size > 5) go(G.roster.at(-1).id);
  press('mode', '');
  for (let i = 0; i < 12; i++) {
    const { mode, map } = G.cfg;
    G.start();
    seen.push(G.cfg.mode === mode && G.cfg.map === map && !G.mode.team && G.world.id === map);
    G.emit({ k: 'lobby' });
  }
  return { n: G.players.size, seen };
});
ok(start.n === 5 && start.seen.every(Boolean), 'five players: the match is what the lobby has shown, never teams of two and three');

// ---------- bots
const bots = await js(() => {
  const G = NG.game,
    out = {};
  press('bots', -1);
  press('mode', 'ffa');
  out.alone = count();
  press('mode', 'zones');
  out.odd = count();
  const n = [0, 1].map(t => G.roster.filter(q => q.team === t).length);
  out.sides = n.join(':');
  come(1);
  out.even = count();
  go(G.roster.filter(q => !q.bot).at(-1).id);
  out.again = count();
  press('mode', 'ffa');
  press('bots', 3);
  out.three = count();
  out.off = [...document.querySelectorAll('#cfg [data-k=bots]:disabled')].map(q => q.textContent).join();
  const name = G.roster.filter(q => q.bot)[1].name;
  document.querySelector(`[data-out="${G.roster.filter(q => q.bot)[1].id}"]`).click();
  out.less = [count(), G.cfg.bots, G.roster.some(q => q.name === name)].join();
  document.querySelector('[data-add]').click();
  out.more = [count(), G.cfg.bots, NG.S.roomBots].join();
  press('bots', 0);
  out.none = [count(), !!document.querySelector('#cfg [data-k=skill]')].join();
  return out;
});
ok(
  bots.alone === 0 && bots.odd === 1 && bots.sides === '3:3' && bots.even === 0 && bots.again === 1,
  'even teams: a bot only where one is missing ' + JSON.stringify(bots)
);
ok(bots.three === 3 && bots.off === '8,9,10,11', 'no more bots than free seats');
ok(bots.less === '2,2,false' && bots.more === '3,3,3', 'the host sends away the very bot, and calls another one');
ok(bots.none === '0,false', 'without bots nobody asks how good they are');

// ---------- teams
const swap = await js(() => {
  press('mode', 'tdm');
  const was = NG.game.me.team;
  document.querySelector('[data-side]').click();
  return NG.game.me.team !== was && document.querySelector('.half .me') !== null;
});
ok(swap, 'switching the team');

// ---------- the line-up stands: nobody lands, steps or lifts a foot, neither on arrival nor when teams or the map change places
const steps = await js(() => {
  const { game: G, stage: S } = NG,
    out = {},
    { scene } = S;
  S.scene = () => {}; // only this test moves the time
  press('bots', 5);
  const watch = (name, f) => {
    f();
    let far = 0;
    const from = new Map();
    for (let i = 0; i < 90; i++) {
      scene.call(S, 1 / 60, 'lobby', { label() {} });
      for (const [id, { a }] of S.soldiers)
        for (const n of ['ftL', 'ftR']) {
          const at = a.b[n].position;
          if (!i) from.set(id + n, at.clone());
          far = Math.max(far, from.get(id + n).distanceTo(at));
        }
      for (const { a } of S.soldiers.values()) far = Math.max(far, Math.abs(a.g.position.y - S.spot.feet.y));
    }
    out[name] = S.soldiers.size + ' soldiers, ' + (far * 1000).toFixed(0) + ' mm';
    out.worst = Math.max(out.worst || 0, far);
  };
  watch('arrival', () => S.clear());
  watch('other team', () => document.querySelector('[data-side]').click());
  watch('back again', () => document.querySelector('[data-side]').click());
  watch('no teams', () => press('mode', 'ffa'));
  watch('teams', () => press('mode', 'tdm'));
  delete S.scene;
  press('bots', 0);
  return out;
});
ok(steps.worst < 0.03, 'everybody in the lobby keeps both feet on the ground: ' + JSON.stringify(steps));

// ---------- nothing moves
const boxes = () =>
  js(() => [...document.querySelectorAll('#invite > *, #lobby .acts > *')].map(e => [e.offsetLeft, e.offsetWidth].join()).join(' '));
await p.waitForTimeout(400);
const was = await boxes();
let still = true;
for (const id of ['codeC', 'linkC', 'codeB']) {
  await p.hover('#' + id);
  await p.waitForTimeout(350);
  still &&= (await boxes()) === was;
  await p.click('#' + id);
  await p.waitForTimeout(100);
  still &&= (await boxes()) === was;
}
ok(still, 'the way in keeps its place whatever the pointer is on');
if (process.argv.includes('pics'))
  for (const [name, f] of Object.entries({
    teams: () => (press('bots', 3), press('msel', '')),
    vote: () => (press('mode', ''), press('msel', 'vote')),
    guest: () => ((NG.game.isHost = false), (NG.game.hostId = 1), NG.ui.lobby())
  })) {
    await js(f);
    await p.waitForTimeout(1500);
    await js(() => (window.__raf = false));
    for (let i = 0; i < 90; i++) await js(() => NG.menu.frame(1 / 60));
    await js(() => (NG.R.draw(0.01), (window.__raf = true), window.__f && requestAnimationFrame(window.__f)));
    await p.screenshot({ path: `/tmp/lobby_${name}.jpg`, type: 'jpeg', quality: 85 });
  }
// ---------- opening a room: the code and every broker that answers draw the page once more
for (const [mode, bots] of [
  ['tdm', 5],
  ['ffa', -1]
]) {
  const moved = await js(
    async ([mode, bots]) => {
      document.getElementById('bLeave').click();
      Object.assign(NG.S, { mode, roomBots: bots });
      const wait = ms => new Promise(r => setTimeout(r, ms)),
        N = NG.net;
      N.host = async () => {
        N.role = 'host';
        N.sig = { up: false, close() {} };
        await wait(100);
        return (N.code = 'K7PQ2M');
      };
      document.getElementById('bHost').click();
      const out = new Set(),
        first = {},
        t = performance.now();
      for (let calls = 0, ms = 0; ms < 900; ms = performance.now() - t) {
        if (ms > 250 * (calls + 1)) {
          N.sig.up = true;
          N.onSignal(true);
          calls++;
        }
        [...document.querySelectorAll('#lobby *, #invite *')].forEach((e, i) => {
          if (e.closest('#codeB, svg') || !e.checkVisibility()) return;
          const { x, y, width } = e.getBoundingClientRect(),
            at = [x, y, width].map(Math.round).join();
          if ((first[i] ??= at) !== at) out.add(`${e.closest('[id]').id} ${e.className || e.tagName} ${first[i]} > ${at}`);
        });
        await new Promise(requestAnimationFrame);
      }
      return [...out];
    },
    [mode, bots]
  );
  ok(!moved.length, `nothing moves while a room opens, ${mode}: ${moved.slice(0, 4).join('; ')}`);
}
const slide = await js(async () => {
  const now = () => [...document.querySelectorAll('.seat.in')].map(e => +e.dataset.p),
    before = now(),
    old = [...NG.game.players.keys()];
  await new Promise(r => setTimeout(r, 100));
  come(1);
  NG.game.setRules({ bots: 4 });
  return { before, came: now(), want: [...NG.game.players.keys()].filter(id => !old.includes(id)) };
});
ok(
  !slide.before.length && slide.want.length > 1 && `${slide.came}` === `${slide.want}`,
  'only whoever is new slides into a seat: ' + JSON.stringify(slide)
);
ok(!p.errors.length, 'no errors');
await b.close();
