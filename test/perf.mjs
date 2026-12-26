// node test/perf.mjs [map,map]   where the time of a picture goes in a match with twelve: milliseconds on the processor, and what the graphics card gets to
// do. Fails when that is a quarter more than in USUAL. I stand at every marked place of the map in turn, or the numbers would depend on where chance leads me. The milliseconds depend on the machine: compare
// them only with another version on the same one and with nothing else running
import { open, ok } from './_page.mjs';
const [, , maps = 'depot,mill'] = process.argv,
  SEC = 8,
  MATCHES = 5,
  /** for each picture: draw calls, corners in thousands, uploads and rubbish in KB. Mill is the heaviest map, Depot one of the lightest */
  USUAL = { depot: [167, 1280, 41, 575], mill: [274, 2460, 60, 635] };
const init = () => {
  const P = WebGL2RenderingContext.prototype,
    C = (window.COUNT = { calls: 0, corners: 0, uploads: 0 }),
    watch = (name, f) => {
      const was = P[name];
      P[name] = function (...a) {
        f(a);
        return was.apply(this, a);
      };
    },
    drawn = n => (C.calls++, (C.corners += n / 1000));
  watch('drawElements', a => drawn(a[1]));
  watch('drawArrays', a => drawn(a[2]));
  watch('drawElementsInstanced', a => drawn(a[1] * a[4]));
  watch('drawArraysInstanced', a => drawn(a[2] * a[3]));
  watch('bufferData', a => (C.uploads += (a[1]?.byteLength ?? a[1]) / 1024));
  watch('bufferSubData', a => (C.uploads += (a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : a[2].byteLength) / 1024));
};
const { b, p } = await open({
  w: 320,
  h: 180,
  settings: { bots: 11, quality: 'high' },
  init,
  args: ['--enable-precise-memory-info', '--js-flags=--expose-gc']
});
for (const map of maps.split(',')) {
  const r = await p.evaluate(
    async ([map, sec, matches]) => {
      window.__raf = false;
      let s = 1,
        rubbish = 0,
        n = 0;
      Math.random = () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = Math.imul(s ^ (s >>> 15), s | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const { game: G, R, world, local, hud, fx } = NG,
        heap = () => performance.memory.usedJSHeapSize,
        ms = { match: [], effects: [], display: [], picture: [] },
        time = (k, f) => {
          const t = performance.now();
          f();
          ms[k].push(performance.now() - t);
        };
      const sum = { calls: 0, corners: 0, uploads: 0 };
      let stop = 0; // the places so far, each of them with another way to look
      for (let k = 1; k <= matches; k++) {
        s = k * 7919;
        if (G.phase !== 'menu') G.clear();
        G.cfg = { ...G.cfg, mode: 'tdm', bots: 11, skill: 1, map, rot: 0 };
        // the perks that draw most on the screen
        G.openLobby({ name: 'Me', color: NG.S.color, pri: 'm4', spe: 'r870', p1: 'sense', p2: 'spotter', p3: 'supplier' });
        G.start();
        G.wait = 0;
        NG.show(null);
        document.getElementById('click').hidden = true;
        for (const _ of hud.plans()); // the game does this behind the cover before a match
        R.vmVisible = true;
        R.render(1 / 60); // draws the shadow of the whole map
        for (const c in COUNT) COUNT[c] = 0;
        let was = heap();
        for (let i = 1; i <= sec * 60; i++) {
          if (G.me) G.me.hp = 100;
          local.yaw += 0.004;
          time('match', () => (world.update(1 / 60), NG.step(1 / 60, true)));
          time('effects', () => fx.update(1 / 60));
          time('display', () => hud.draw(1 / 60));
          rubbish += Math.max(0, heap() - was);
          was = heap();
          if (i % 25 === 20 && G.me?.alive) {
            const S = world.map.spawns;
            local.mv.reset(S[stop % S.length].p.clone(), 0);
            local.yaw = ((stop + Math.floor(stop / S.length)) * Math.PI) / 2;
            stop++;
          }
          if (i % 25) continue; // drawing is slow without a graphics card
          R.vmVisible = !!G.me?.alive;
          time('picture', () => R.render(1 / 60));
          n++;
          R.gl.getContext().finish();
          await new Promise(f => setTimeout(f));
          was = heap();
        }
        for (const c in COUNT) sum[c] += COUNT[c];
      }
      const at = (l, x) => l.sort((a, b) => a - b)[Math.floor((l.length - 1) * x)].toFixed(1);
      return {
        ms: Object.entries(ms).map(([k, l]) => `${k} ${at(l, 0.5)}, ${at(l, 0.95)}, ${at(l, 0.99)}`),
        each: [sum.calls / n, sum.corners / n, sum.uploads / n, rubbish / 1024 / sec / 60 / matches].map(Math.round)
      };
    },
    [map, SEC, MATCHES]
  );
  console.log(`${map}: ms (half of all, 1 in 20, 1 in 100 take longer): ${r.ms.join(' | ')}`);
  const was = USUAL[map] || [];
  ['draw calls', 'thousand corners', 'KB uploaded', 'KB of rubbish'].forEach((k, i) =>
    ok(!was[i] || r.each[i] < was[i] * 1.25, `  ${r.each[i]} ${k} for each picture${was[i] ? `, usually ${was[i]}` : ''}`)
  );
}
ok(!p.errors.length, 'no errors');
await b.close();
