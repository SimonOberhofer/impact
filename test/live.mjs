// node test/live.mjs [mode] [map] [seconds] [seed]   how everything moves in a running match: hands and weapons of the player and of the bots
// Finds what single clips cannot show (motion.mjs): jumps where running, turning, aiming, landing, clips and hits come together, hands
// that lose what they hold, arms torn off their hands, numbers that are none. LOG=1 lists the hardest ones even if they are fine
import { open, ok, solo } from './_page.mjs';
const [, , mode = 'ffa', map = 'depot', sec = '60', seed = '1'] = process.argv,
  { b, p } = await open({ w: 320, h: 180, settings: { bots: 6, map } });
const r = await p.evaluate(
  ([mode, map, sec, seed]) => {
    window.__raf = false;
    let s0 = +seed;
    Math.random = () => {
      s0 = (s0 + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s0 ^ (s0 >>> 15), s0 | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const { game: G, local: L, input: I, S, vm } = NG,
      DT = 1 / 60,
      DEG = 180 / Math.PI,
      list = [],
      bad = {},
      note = (k, v, at) => {
        const o = (bad[k] ||= { n: 0, v: 0 });
        o.n++;
        if (v >= o.v) Object.assign(o, { v, at });
      },
      seen = new Map(),
      /** how much the speed of a thing changes from one picture to the next, in millimetres and degrees */
      look = (who, k, o, ctx) => {
        const key = who + k,
          a = seen.get(key),
          e = { i: look.i, p: o.position.clone(), q: o.quaternion.clone(), v: null, w: 0 };
        if (![...e.p.toArray(), ...e.q.toArray()].every(Number.isFinite)) note('not a number: ' + k, 1, ctx());
        if (a?.i === look.i - 1) {
          e.v = e.p.clone().sub(a.p);
          e.w = a.q.angleTo(e.q) * DEG;
          if (a.v) list.push([e.v.distanceTo(a.v) * 1000, Math.abs(e.w - a.w), k, who.startsWith('me') ? 'me' : 'bot', ctx()]);
        }
        seen.set(key, e);
      };
    // a new life starts somewhere else
    const lives = {},
      on = G.on.bind(G);
    G.on = e => {
      if (e.k === 'sp') lives[e.id] = (lives[e.id] || 0) + 1;
      on(e);
    };
    G.cfg = { ...G.cfg, mode, bots: 6, skill: 1, map, rot: 0 };
    G.openLobby({ name: 'Live', color: S.color, pri: 'm4', spe: 'r870' });
    G.start();
    G.wait = 0;
    NG.show(null);
    document.getElementById('click').hidden = true;
    const PRI = ['m4', 'awm', 'python', 'r870', 'mp5', 'm249', 'vector', 'aa12', 'lever', 'fal', 'ak', 'm16', 'm79', 'fusion', 'beam'],
      STR = [
        ['uav', 'slam', 'sentry'],
        ['jam', 'strike', 'drone'],
        ['ammo', 'crate', 'drive']
      ],
      edges = [
        'KeyR',
        'KeyR',
        'KeyQ',
        'KeyE',
        'KeyF',
        'KeyV',
        'KeyX',
        'Space',
        'Space',
        'Digit1',
        'Digit2',
        'Digit3',
        'Digit4',
        'Digit5',
        'KeyG',
        'M0'
      ];
    let turn = 0;
    const trail = [];
    for (let i = 0; i < +sec * 60 && G.phase === 'play'; i++) {
      look.i = i;
      const q = Math.random();
      if (i % 40 === 0) {
        I.k.clear();
        if (Math.random() < 0.85) I.k.add('KeyW');
        if (Math.random() < 0.3) I.k.add(Math.random() < 0.5 ? 'KeyA' : 'KeyD');
        if (Math.random() < 0.4) I.k.add('ShiftLeft');
        if (Math.random() < 0.15) I.k.add('KeyC');
        turn = (Math.random() - 0.5) * 60;
        I.mb[2] = +(Math.random() < 0.25);
        I.mb[0] = +(Math.random() < 0.3);
      }
      I.dx += turn * (0.5 + 0.5 * Math.sin(i / 7));
      I.dy += Math.sin(i / 23) * 4;
      if (q < 0.035) {
        const e = edges[(Math.random() * edges.length) | 0];
        I.edge.add(e);
        trail.push(`${e}@${i}`);
        if (trail.length > 3) trail.shift();
      }
      if (i % 420 === 0 && G.tiers) {
        const [s1, s2, s3] = STR[(i / 420) % 3];
        G.req({ k: 'load', pri: PRI[(i / 420) % PRI.length], spe: PRI[(i / 420 + 5) % PRI.length], s1, s2, s3 });
        for (const q of G.players.values()) q.got = [q.s1, q.s2, q.s3];
      }
      NG.world.update(DT);
      NG.step(DT, true);
      NG.fx.update(DT);
      NG.hud.draw(DT);
      if (G.me.alive && vm.root.visible && !G.replay.busy) {
        const life = lives[G.myId],
          ctx = () =>
            `${vm.id} ${vm.main?.name || '-'} ${vm.main ? vm.main.t.toFixed(2) : ''} ads ${L.ads.toFixed(2)} run ${vm.sprint.toFixed(2)} hold ${vm.shown} [${trail}] i ${i}`;
        look('me' + life, 'left', vm.hl, ctx);
        look('me' + life, 'right', vm.hr, ctx);
        look('me' + life, 'gun ' + vm.id, vm.gun, ctx);
      }
      for (const p of G.players.values()) {
        const a = p.av;
        if (p === G.me || !p.alive || !a || a.debris || !a.g.visible) continue;
        const who = p.id + '/' + lives[p.id] + '/',
          ctx = () =>
            `${a.gid} ${p.s.sliding ? 'slide' : p.s.grounded ? 'ground' : 'air'} main ${a.action.main?.name || '-'} free ${a.action.free ? a.action.free.t.toFixed(2) + '/' + a.action.free.dur.toFixed(2) : '-'} ${a.arm || ''}${a.action.arm.held} act ${p.s.act & 31} aim ${a.st.aim.toFixed(2)} sprint ${a.st.sprint.toFixed(2)} i ${i} id ${p.id}`;
        for (const k of ['hdL', 'hdR', 'head', 'chest', 'pelvis', 'ftL', 'ftR']) look(who, k, a.b[k], ctx);
        look(who, 'gunH', a.gunH, ctx);
        for (const n of ['L', 'R']) if (a['gap' + n] > 0.03) note('gap' + n, a['gap' + n] * 1000, ctx());
        const to = a.g.position,
          old = seen.get(who + 'at');
        if (old?.i === i - 1 && old.p.distanceTo(to) > 0.6) note('teleport', old.p.distanceTo(to), ctx());
        seen.set(who + 'at', { i, p: to.clone() });
      }
    }
    const top = {};
    for (const [mm, deg, k, who, at] of list) {
      const t = (top[who + ' ' + k.split(' ')[0]] ||= { mm: [], deg: [], n: 0 });
      t.n++;
      t.mm.push([mm, at]);
      t.deg.push([deg, at]);
    }
    for (const t of Object.values(top)) for (const w of ['mm', 'deg']) t[w] = t[w].sort((a, b) => b[0] - a[0]).slice(0, 6);
    return { top, bad };
  },
  [mode, map, sec, seed]
);
const LIMIT = { left: [260, 45], right: [150, 30], gun: [120, 25], hdL: [260, 80], hdR: [150, 30], gunH: [140, 25], head: [90, 25], chest: [40, 24], pelvis: [60, 24], ftL: [200, 60], ftR: [200, 60] }; // prettier-ignore
for (const [k, t] of Object.entries(r.top)) {
  const most = LIMIT[k.split(' ')[1]];
  ok(
    t.mm[0][0] <= most[0] && t.deg[0][0] <= most[1],
    `${k}: speed changes by ${t.mm[0][0].toFixed(0)} mm and ${t.deg[0][0].toFixed(0)} degrees at most`
  );
  for (const [w, n] of [
    ['mm', 0],
    ['deg', 1]
  ])
    for (const [v, at] of t[w]) if (process.env.LOG || v > most[n]) console.log('    ', w, v.toFixed(0), at);
}
// a hand may trail behind for a moment, but nobody sees more than this
ok(!(r.bad.gapL?.v > 120 || r.bad.gapR?.v > 60), 'hands stay on their arms');
delete r.bad.gapL;
delete r.bad.gapR;
for (const [k, o] of Object.entries(r.bad)) ok(false, `${k}, ${o.n} times, ${o.v.toFixed(2)}: ${o.at}`);
ok(!p.errors.length, 'no errors');
await b.close();
