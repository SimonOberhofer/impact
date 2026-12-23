// bots only, many minutes of simulated play per mode: node test/bots.mjs ffa|tdm minutes skill map
import { chromium } from 'playwright';
const [, , mode = 'ffa', min = '4', skill = '1', map = ''] = process.argv;
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 320, height: 180 } });
p.on('console', m => /ReadPixels|GPU stall|non-indexed/.test(m.text()) || console.log('LOG', m.text().slice(0, 400)));
p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 500)));
await p.addInitScript(
  ([m, s, map]) => {
    localStorage.setItem('impact', JSON.stringify({ quality: 'low', full: false, name: 'S', mode: m, bots: 7, skill: +s, map }));
    const o = requestAnimationFrame.bind(window);
    window.__raf = true;
    window.requestAnimationFrame = f =>
      o(t => {
        if (window.__raf) f(t);
      });
  },
  [mode, skill, map]
);
await p.goto('file://' + process.cwd() + '/dist/dev.html');
await p.waitForFunction('window.READY', null, { timeout: 60000 });
await p.evaluate(() => {
  window.__raf = false;
  document.getElementById('bSolo').click();
});
if (mode === 'tdm')
  await p.evaluate(() => {
    const G = NG.game;
    G.cfg = { ...G.cfg, mode: 'tdm' };
    [...G.players.values()].forEach((q, i) => (q.team = i % 2));
  });
const r = await p.evaluate(min => {
  const G = NG.game,
    st = { cause: {}, dist: [], heavy: 0, spark: 0, ends: 0, still: 0, n: 0, below: 0, ttk: [] };
  const on = G.on.bind(G);
  G.on = e => {
    if (e.k === 'kill') {
      st.cause[e.w] = (st.cause[e.w] || 0) + 1;
      if (e.ds) st.dist.push(e.ds);
      const a = G.players.get(e.b),
        v = G.players.get(e.v);
      if (G.mode.team && a && v && a !== v && a.team === v.team) st.friendly = (st.friendly || 0) + 1;
    }
    if (e.k === 'end') st.ends++;
    if (e.k === 'pk-' && e.b >= 0) st[e.b] = 0;
    on(e);
  };
  NG.show(null);
  const N = min * 60 * 30,
    prev = new Map();
  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    if (G.me.alive) {
      G.me.hp = 100;
      NG.local.mv.pos.set(0, 25, 0);
      NG.local.mv.vel.set(0, 0, 0);
    }
    G.update(1 / 30, false);
    NG.local.update(1 / 30, NG.input.poll(1 / 30));
    NG.fx.update(1 / 30);
    if (i % 30 === 0)
      for (const q of G.players.values())
        if (q.bot && q.alive) {
          const o = prev.get(q.id);
          if (o) {
            st.n++;
            if (o.distanceTo(q.s.p) < 0.4) st.still++;
          }
          prev.set(q.id, q.s.p.clone());
          if (!isFinite(q.s.p.x)) st.nan = 1;
        }
  }
  st.ms = (performance.now() - t0) / N;
  st.dist = st.dist.reduce((a, b) => a + b, 0) / st.dist.length;
  st.kpm = Object.values(st.cause).reduce((a, b) => a + b, 0) / min;
  st.sc = G.teamScore;
  return st;
}, +min);
console.log(mode, skill, JSON.stringify(r));
await b.close();
