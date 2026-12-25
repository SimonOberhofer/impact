// bots only, many minutes of simulated play per mode: node test/bots.mjs ffa|gun|tdm|zones|hot|tags|bomb|infection|juggernaut minutes skill map
import { open, solo } from './_page.mjs';
const [, , mode = 'ffa', min = '4', skill = '1', map = ''] = process.argv;
const { b, p } = await open({ w: 320, h: 180, settings: { name: 'S', mode, bots: 7, skill: +skill, map } });
await solo(p);
const r = await p.evaluate(min => {
  const G = NG.game,
    st = { cause: {}, streaks: {}, thrown: {}, back: 0, blind: 0, dist: [], ends: 0, still: 0, n: 0, caps: 0, len: [], final: [] };
  let began = 0;
  const on = G.on.bind(G);
  G.on = e => {
    if (e.k === 'kill') {
      st.cause[e.w] = (st.cause[e.w] || 0) + 1;
      if (e.ds) st.dist.push(e.ds);
      const a = G.players.get(e.b),
        v = G.players.get(e.v);
      if (G.mode.team && a && v && a !== v && a.team === v.team) st.friendly = (st.friendly || 0) + 1;
    }
    if (e.k === 'cap') st.caps++;
    if (e.k === 'proj') st.thrown[e.ty] = (st.thrown[e.ty] || 0) + 1;
    if (e.k === 'grab') st.back++;
    if (e.k === 'held' || e.k === 'news') st.goal = { ...st.goal, [e.w || 'held']: (st.goal?.[e.w || 'held'] || 0) + 1 };
    if (e.k === 'pk-' && G.picks.get(e.i)?.y === 'tag')
      st.goal = { ...st.goal, [e.b < 0 ? 'lost' : 'tag']: (st.goal?.[e.b < 0 ? 'lost' : 'tag'] || 0) + 1 };
    if (e.k === 'ms' && e.s.won && (st.rounds ||= []).at(-1) !== e.s) st.rounds.push(`${e.s.won[0] === e.s.atk ? 'atk' : 'def'} ${e.s.won[1]}`);
    if (e.k === 'blind') st.blind++;
    if (e.k === 'sup') st.streaks[e.u] = (st.streaks[e.u] || 0) + 1;
    if (e.k === 'start') began = G.time;
    if (e.k === 'end') {
      st.ends++;
      st.len.push(Math.round(G.time - began));
      st.final.push(G.mode.team ? G.teamScore.join(':') : G.roster.map(p => p.score).join(' '));
    }
    on(e);
  };
  const N = min * 60 * 30,
    prev = new Map();
  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    if (G.mode.rounds || G.mode.sides) {
      // in the way of these rules somebody who cannot die would be: out of it
      Object.assign(G.me, { alive: false, respawnAt: 0 });
      if (G.mode.names && G.roster.some(q => q.bot && q.team)) G.me.team = 1;
    } else if (G.me.alive) {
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
