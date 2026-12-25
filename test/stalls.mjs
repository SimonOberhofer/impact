// node test/stalls.mjs [map] [mode]   nothing is made ready in the middle of a match: no shader is compiled and no model built once it runs, with every
// weapon, streak and grenade, dying, the films and the podium. Says what was forgotten in src/stock.js
import { MAPS } from '../src/maps/index.js';
import { open, ok } from './_page.mjs';
const [, , map = 'depot', mode = 'tdm'] = process.argv,
  init = () => {
    const P = WebGL2RenderingContext.prototype,
      { linkProgram, bufferData } = P;
    window.LINKS = window.BYTES = 0;
    P.linkProgram = function (p) {
      window.LINKS++;
      linkProgram.call(this, p);
    };
    P.bufferData = function (...a) {
      window.BYTES += a[1]?.byteLength ?? a[1];
      bufferData.apply(this, a);
    };
  },
  { b, p } = await open({ w: 160, h: 90, settings: { bots: 7, map }, init });
const r = await p.evaluate(
  ([map, mode]) => {
    window.__raf = false;
    const { game: G, R, local: L, input: I } = NG,
      bad = new Set(),
      draw = R.gl.renderBufferDirect;
    let now = 'the start',
      links = 0;
    R.gl.renderBufferDirect = function (cam, scene, geo, mat, ...o) {
      const n = window.LINKS;
      draw.call(this, cam, scene, geo, mat, ...o);
      if (window.LINKS > n) bad.add(`shader ${mat.type} ${mat.customProgramCacheKey().slice(0, 40)} at ${now}`);
      links += window.LINKS - n;
    };
    G.cfg = { ...G.cfg, mode, bots: 7, map, rot: 0 };
    G.openLobby({ name: 'Me', color: NG.S.color, pri: 'm4', spe: 'r870' });
    G.start();
    G.wait = 0;
    NG.show(null);
    document.getElementById('click').hidden = true;
    const play = (what, n, every) => {
      now = what;
      for (let i = 1; i <= n; i++) {
        if (G.me?.alive && G.phase === 'play') G.me.hp = 100;
        NG.world.update(1 / 60);
        NG.step(1 / 60, true);
        NG.fx.update(1 / 60);
        NG.hud.draw(1 / 60);
        if (i % every) continue;
        R.vmVisible = !G.winners.on && (G.replay.clip ? !G.replay.outside : !!G.me?.alive);
        const b = window.BYTES;
        R.render(1 / 60);
        if (window.BYTES - b > 4e5) bad.add(`${Math.round((window.BYTES - b) / 1024)} KB of a model at ${now}`);
      }
    };
    R.vmVisible = false;
    // the map itself, all of it
    NG.world.group.traverse(o => (o.frustumCulled = false));
    R.render(0.01);
    bad.clear();
    links = 0;
    play('the first seconds', 60, 10);
    const bot = () => G.roster.find(q => q.bot && q.alive) || G.roster.find(q => q.bot);
    for (const u of ['uav', 'jam', 'ammo', 'slam', 'strike', 'crate', 'sentry', 'drone', 'drive']) {
      const q = bot(),
        at = q.s.p.clone();
      G.castStreak(q, u, at, 0);
      if (u === 'strike') G.strike(q, at);
      play(u, 40, 20);
    }
    for (const w of [
      'awm',
      'python',
      'r870',
      'mp5',
      'm249',
      'vector',
      'aa12',
      'lever',
      'fal',
      'ak',
      'm16',
      'm79',
      'fusion',
      'beam',
      'rpg',
      'knife',
      'm4'
    ]) {
      L.give(w);
      play(w, 12, 12);
      I.k.add('M0');
      play(w + ' firing', 3, 1);
      I.k.delete('M0');
    }
    G.left = 0.02;
    play('the end of the match', 60 * 20, 100);
    return { bad: [...bad], links, end: G.phase, podium: G.winners.on };
  },
  [map, mode]
);
ok(!r.links, `${map}, ${mode}: ${r.links} shaders compiled during the match`);
ok(!r.bad.length, r.bad.length ? 'came too late: ' + r.bad.join('; ') : 'everything was there before the match');
ok(r.podium, 'got as far as the podium');
// other maps bring other materials, but no new shaders, except the tiny one with which three.js clears the picture of the sky for reflections
const more = await p.evaluate(ids => {
  const out = [];
  for (const id of ids) {
    const n = window.LINKS;
    NG.game.setMap(id);
    NG.R.vmVisible = false;
    NG.R.render(0.01);
    if (window.LINKS > n + 1) out.push(`${id} ${window.LINKS - n}`);
  }
  return out;
}, MAPS.map(m => m.id).filter(id => id !== map).slice(0, 8)); // prettier-ignore
ok(!more.length, `no new shaders on other maps ${more.join(', ')}`);
await b.close();
