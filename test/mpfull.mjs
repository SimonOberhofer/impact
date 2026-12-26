// node test/mpfull.mjs   a full room of people: one real host and guests that are nothing but a connection. All of them get in and hear of
// everybody, one more is told that it is full, and what all that takes out of the line of the host. Needs the servers named in the README
import { ok } from './_page.mjs';
import { closeAll, host, join } from './_room.mjs';
const [H, C] = await Promise.all([join('Hostine'), join('Clemens')]);
const code = await host(H),
  seats = await H.evaluate(() => {
    NG.game.setRules({ bots: 0, mode: 'tdm', anyMode: false, map: 'highvale', rot: 0 });
    return +document.querySelector('#cfg [data-k=bots]:last-child').dataset.v + 1;
  });
const came = await C.evaluate(
  async ([code, n]) => {
    const Net = NG.net.constructor,
      come = async i => {
        const net = new Net(),
          g = { net, id: 0, states: 0, bytes: 0, most: 0 };
        net.onMsg = (_, m) => {
          if (m.k === 'init') g.id = m.you;
          if (m.k === 'load' || m.k === 'start') net.send(0, { k: 'ready' }); // nobody gets a life who has not said so
        };
        net.onState = (_, b) => (g.states++, (g.bytes += b.byteLength), (g.most = Math.max(g.most, new DataView(b).getUint8(3))));
        net.onLeave = () => (g.left = 1);
        await net.join(code);
        net.send(0, { k: 'hello', name: 'Guest ' + i });
        return g;
      };
    window.guests = [];
    for (let i = 1; i < n; i += 4) guests.push(...(await Promise.all(Array.from({ length: Math.min(4, n - i) }, (_, k) => come(i + k)))));
    const more = await come(n).then(() => 'let in', e => e.message); // prettier-ignore
    // like in the game: each of them says where it is
    const { write } = NG.game;
    setInterval(() => {
      for (const { net, id } of guests) {
        const b = new ArrayBuffer(25),
          s = {
            ...NG.game.players.values().next().value?.s,
            p: { x: id, y: 1, z: 0 },
            v: { x: 0, y: 0, z: 0 },
            yaw: 0,
            pitch: 0,
            crouch: 0,
            weapon: 'm4'
          };
        write(new DataView(b), 0, { id, alive: true, hp: 100, sh: 100 }, s, Math.round(performance.now()));
        net.allU(b);
      }
      for (const { net } of guests) net.ping();
    }, 25);
    return { ids: guests.map(g => g.id), more };
  },
  [code, seats]
);
ok(seats === 12 && new Set(came.ids).size === seats - 1 && !came.ids.includes(0), `${seats - 1} guests get in, each with a number of their own`);
ok(came.more === 'full', 'one more: ' + came.more);
const room = await H.evaluate(() => {
  const L = NG.game.roster;
  return {
    n: L.length,
    colors: new Set(L.map(p => p.color)).size,
    sides: [0, 1].map(t => L.filter(p => p.team === t).length).join(':'),
    limit: NG.game.mode.limit
  };
});
ok(
  room.n === seats && room.colors === seats && room.sides === '6:6' && room.limit === 70,
  'as many colours as people, even teams, a longer match: ' + JSON.stringify(room)
);
await H.click('#bStart');
await H.waitForFunction(() => NG.game.phase === 'play' && NG.game.roster.every(p => p.alive), null, { timeout: 40000 });
const load = () =>
  H.evaluate(async () => {
    let sent = 0;
    for (const l of NG.net.links.values()) for (const s of (await l.pc.getStats()).values()) if (s.type === 'transport') sent += s.bytesSent;
    return { sent, at: performance.now() };
  });
await H.waitForTimeout(2000);
await C.evaluate(() => guests.forEach(g => (g.states = g.bytes = g.most = 0)));
const a = await load();
await H.waitForTimeout(6000);
const b = await load(),
  got = await C.evaluate(() => guests.map(g => [g.states, g.most, !!g.left]));
ok(
  got.every(([n, most, left]) => n > 60 && most === seats && !left),
  'everybody hears of everybody: ' + got.map(g => Math.round(g[0] / 6)).join(' ') + ' times a second'
);
const mbit = ((b.sent - a.sent) * 8) / (b.at - a.at) / 1000;
ok(mbit > 0.1 && mbit < 2.5, `the host sends ${mbit.toFixed(2)} Mbit/s`);
await closeAll();
