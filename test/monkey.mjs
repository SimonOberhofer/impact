// node test/monkey.mjs [seed] [minutes] [mode] [map,map]   somebody hammers random keys through whole matches; fails on errors and impossible states
// The same seed always gives the same fingerprint, so a clean-up that must not change the game can be checked against the version before it.
import { open } from './_page.mjs';
const [, , seed = '1', minutes = '2', mode = 'ffa', maps = 'depot,skyline'] = process.argv;
/** own dice and own clock from the first line of code on; time stands still until the test moves it */
const init = seed => {
  let s = seed;
  window.__reseed = () => (s = seed);
  window.__clock = 1e5;
  Math.random = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  performance.now = () => window.__clock;
  const o = requestAnimationFrame.bind(window);
  window.requestAnimationFrame = f => o(() => f(window.__clock));
};
const { b, p } = await open({ w: 320, h: 180, settings: { bots: 5, map: maps.split(',')[0], adsToggle: +seed % 2 === 1 }, init, arg: +seed });
const r = await p.evaluate(
  ([minutes, mode, maps]) => {
    window.__raf = false;
    let hash = 2166136261;
    const { game: G, local: L, input: I, S } = NG,
      bad = new Set(),
      seen = {},
      mix = x => (hash = Math.imul(hash ^ Math.round(x * 100), 16777619) >>> 0),
      guns = [
        ['m4', 'r870', 'uav', 'slam', 'sentry'],
        ['mp5', 'awm', 'jam', 'strike', 'drone'],
        ['ak', 'm79', 'ammo', 'crate', 'drive'],
        ['m16', 'fusion', 'uav', 'slam', 'drone'],
        ['python', 'beam', 'jam', 'crate', 'sentry']
      ],
      edges = [
        'Space',
        'KeyR',
        'KeyV',
        'KeyQ',
        'KeyF',
        'KeyE',
        'KeyG',
        'KeyZ',
        'KeyX',
        'KeyC',
        'M0',
        'M2',
        'Digit1',
        'Digit2',
        'Digit3',
        'Digit4',
        'Digit5',
        'Digit6'
      ],
      held = ['KeyW', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'KeyC'];
    // no pointer lock without a person, so keep the overlay out of the way
    const play = () => {
      NG.show(null);
      document.getElementById('click').hidden = true;
    };
    const on = G.on.bind(G);
    G.on = e => {
      seen[e.k] = (seen[e.k] || 0) + 1;
      on(e);
    };
    let n = 0;
    for (const map of maps) {
      __reseed(); // before and after loading, which takes a changing number from the dice: every object of three.js gets a random name
      G.cfg = { mode, bots: 5, skill: n % 3, map, rot: 0 };
      G.openLobby({ name: 'Monkey', color: S.color, pri: 'm4', spe: 'r870' });
      G.start();
      G.wait = 0;
      __reseed();
      play();
      const N = (minutes * 3600) / maps.length;
      for (let i = 0; i < N; i++, n++) {
        const q = Math.random();
        if (q < 0.1) I.edge.add(edges[(Math.random() * edges.length) | 0]);
        else if (q < 0.16) I.k.add(held[(Math.random() * held.length) | 0]);
        else if (q < 0.18) I.k.clear();
        else if (q < 0.2) I.mb[0] ^= 1;
        else if (q < 0.21) I.mb[2] ^= 1;
        else if (q < 0.4) {
          I.dx += (Math.random() - 0.5) * 300;
          I.dy += (Math.random() - 0.5) * 60;
        }
        // every other ten seconds the monkey remembers what a shooter is about
        if (i % 1200 > 600 && G.me.alive) {
          const o = NG.R.camera.position,
            foe = [...G.players.values()].find(q => q.alive && G.enemy(G.me, q) && G.world.col.los(o, q.s.p.clone().setY(q.s.p.y + 1.3)));
          I.mb[0] = foe ? 1 : 0;
          if (foe) {
            const { x, y, z } = foe.s.p;
            L.yaw = Math.atan2(o.x - x, o.z - z);
            L.pitch = Math.atan2(y + 1.3 - o.y, Math.hypot(x - o.x, z - o.z));
            if (i % 12 === 0) I.edge.add('M0');
          }
        }
        if (i % 600 === 0) {
          const [pri, spe, s1, s2, s3] = guns[((n / 600) % guns.length) | 0];
          G.req({ k: 'load', pri, spe, s1, s2, s3 });
          for (const q of G.players.values()) if (G.tiers && (q === G.me || Math.random() < 0.3)) q.got = [q.s1, q.s2, q.s3];
        }
        const dt = i % 7 ? 1 / 60 : 1 / 25;
        window.__clock += dt * 1000;
        NG.world.update(dt);
        NG.step(dt, true);
        NG.fx.update(dt);
        NG.hud.draw(dt);
        if (i % 30) continue;
        for (const p of G.players.values()) {
          const { x, y, z } = p.s.p;
          if (![x, y, z, p.hp, p.sh, p.s.yaw, p.s.pitch].every(Number.isFinite)) bad.add('not a number: ' + p.name);
          if (p.hp < 0 || p.hp > 100 || p.sh < 0 || p.sh > 100) bad.add(`health out of range: ${p.hp} ${p.sh}`);
          if (p.alive && (Math.abs(x) > 90 || Math.abs(z) > 90 || y > 60)) bad.add(`${p.name} outside at ${[x, y, z].map(Math.round)}`);
          mix(x + y * 3 + z * 7 + p.hp + p.sh * 2 + p.score * 11);
        }
        for (const [id, it] of Object.entries(L.inv)) if (it.mag < 0 || it.res < 0) bad.add(`${id} below zero: ${it.mag} ${it.res}`);
        if (G.projs.length > 60 || G.picks.size > 60) bad.add(`pile-up: ${G.projs.length} projectiles, ${G.picks.size} pickups`);
      }
      G.emit({ k: 'lobby' });
      if (G.projs.length + G.picks.size + G.strikes.length + G.beacons.length + G.gadgets.size)
        bad.add('something survives the way back to the lobby');
    }
    return { hash: hash.toString(16), seen, bad: [...bad], me: [G.me.k, G.me.d], hits: [NG.game.me.hits, NG.game.me.shots] };
  },
  [+minutes, mode, maps.split(',')]
);
console.log(`seed ${seed} ${mode} ${maps} fingerprint ${r.hash} hits/shots ${r.hits.join('/')} events ${JSON.stringify(r.seen)}`);
for (const t of r.bad) console.log('FAIL', t);
await b.close();
process.exit(r.bad.length || p.errors.length ? 1 : 0);
