// how strong perks and wildcards are in the hands of bots: node test/balance.mjs [minutes] [skill] [bots] [mode] [set]
// Every life has weapons and grenades at random, one of the three colours or a mix, and a wildcard,
// all of it anew each time, so only the perks make a difference. Prints kills per death for each: 1 is the average, the number after it how
// far chance alone may move it. set: other numbers to try, as in "BONUS.red.does.rush=1.08;PLATES.time=0.8". Run several at a time for more minutes
import { open, solo } from './_page.mjs';
const [, , min = '10', skill = '1', bots = '5', mode = 'ffa', set = ''] = process.argv;
const { b, p } = await open({ w: 320, h: 180, settings: { name: 'S', mode, bots: +bots, skill: +skill } });
await solo(p);
const r = await p.evaluate(
  ([min, set]) => {
    const { game: G, local, input, fx, rules } = NG,
      { PERKS, WILDS, PARTS, randomLoadout, colourOf } = rules,
      st = {},
      count = (key, what) => ((st[key] ||= { k: 0, d: 0, plates: 0, sec: 0 })[what] += 1),
      ids = c => Object.keys(PERKS).filter(id => PERKS[id].col === c),
      any = L => L[Math.floor(Math.random() * L.length)],
      groups = ['red', 'blue', 'green', 'mix'];
    new Function('PERKS', 'WILDS', 'BONUS', 'PLATES', 'TRAITS', 'WEAPONS', set)(PERKS, WILDS, rules.BONUS, rules.PLATES, rules.TRAITS, rules.WEAPONS);
    // a match in fast motion would pile up sounds that never end, and nobody looks at it
    NG.sound.play = () => null;
    const deal = q => {
      const m = randomLoadout(),
        g = any(groups);
      while (g === 'mix' && colourOf(m)) Object.assign(m, randomLoadout());
      if (g !== 'mix') ids(g).forEach((id, i) => (m['p' + (i + 1)] = id));
      for (const { key } of PARTS) q[key] = m[key];
    };
    const of = q => [colourOf(q.kit) || 'mix', q.kit.wild, ...(colourOf(q.kit) ? [] : [q.kit.p1, q.kit.p2, q.kit.p3])];
    for (const q of G.players.values()) if (q.bot) deal(q);
    const on = G.on.bind(G);
    G.on = e => {
      const a = G.players.get(e.b),
        v = G.players.get(e.v);
      if (e.k === 'kill' && v?.bot) {
        for (const key of of(v)) count(key, 'd');
        if (a?.bot && a !== v) for (const key of of(a)) count(key, 'k');
      }
      if (e.k === 'plate') for (const key of of(G.players.get(e.id))) count(key, 'plates');
      on(e);
      if (e.k === 'kill' && v?.bot) deal(v);
      if (e.k === 'kill') for (const q of G.players.values()) q.score = q.kills = 0;
      if (G.mode.team) G.teamScore = [0, 0]; // the match never ends
    };
    for (let i = 0; i < min * 60 * 30; i++) {
      Object.assign(G.me, { alive: false, respawnAt: 1e9 });
      G.left = 300;
      G.update(1 / 30, false);
      local.update(1 / 30, input.poll());
      fx.update(1 / 30);
      if (i % 30 === 0) for (const q of G.players.values()) if (q.bot && q.alive) for (const key of of(q)) count(key, 'sec');
    }
    return st;
  },
  [+min, set]
);
for (const [key, { k, d, plates, sec }] of Object.entries(r).sort((a, b) => b[1].k / b[1].d - a[1].k / a[1].d))
  console.log(
    key.padEnd(10),
    (k / d).toFixed(2),
    '±' + ((k / d) * Math.sqrt(1 / k + 1 / d)).toFixed(2),
    `${k} kills, ${((k / sec) * 60).toFixed(2)} a minute, ${(sec / d).toFixed(1)} s a life, ${((plates / sec) * 60).toFixed(1)} plates by hand a minute`
  );
console.log(JSON.stringify(r));
await b.close();
process.exit(p.errors.length ? 1 : 0);
