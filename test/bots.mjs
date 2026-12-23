// bots only, many minutes of simulated play per mode: node test/bots.mjs ffa|tdm minutes skill map
import { open, solo } from './_page.mjs';
const [, , mode = 'ffa', min = '4', skill = '1', map = ''] = process.argv;
const { b, p } = await open({ w: 320, h: 180, settings: { name: 'S', mode, bots: 7, skill: +skill, map } });
await solo(p);
if (mode === 'tdm')
  await p.evaluate(() => {
    const G = NG.game;
    G.cfg = { ...G.cfg, mode: 'tdm' };
    [...G.players.values()].forEach((q, i) => (q.team = i % 2));
  });
const r = await p.evaluate(min => {
  const G = NG.game,
    st = { cause: {}, dist: [], ends: 0, still: 0, n: 0 };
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
    on(e);
  };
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
    NG.local.update(1 / 30, NG.input.poll());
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
process.exit(p.errors.length || r.nan || r.friendly ? 1 : 0);
