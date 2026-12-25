// node test/materials.mjs   textures repeat without a line at their edge, every ground has its steps and hits, and what lies on the ground is heard, not what is below it
import { open, ok } from './_page.mjs';
import { MATERIALS } from '../src/theme.js';
import { IMPACTS } from '../src/weapons/feel.js';
import { MOVES } from '../src/audio/movement.js';
// nobody walks on glass for long: it sounds like stone, see step() in src/audio.js
const mute = Object.keys(MATERIALS).filter(
  m => !(MOVES['step' + MATERIALS[m].sound] || MATERIALS[m].sound === 'glass') || !MOVES['on' + MATERIALS[m].sound]
);
ok(!mute.length, `every material has recordings for feet and bullets${mute.length ? ', not ' + mute : ''}`);
const dull = Object.keys(MATERIALS).filter(m => MATERIALS[m].sound !== 'water' && !IMPACTS[MATERIALS[m].sound]);
ok(!dull.length, `and knows what a bullet knocks out of it${dull.length ? ', not ' + dull : ''}`);

const { b, p } = await open({ w: 320, h: 180 }),
  r = await p.evaluate(names => {
    window.__raf = false;
    const { world: W } = NG,
      N = 1024,
      px = new Uint8Array(N * N * 4),
      lines = [],
      seen = new Set();
    for (const name of names) {
      const pair = W.surf.texture(name);
      if (seen.has(pair)) continue;
      seen.add(pair);
      W.gl.readRenderTargetPixels(pair[0], 0, 0, N, N, px);
      // how much one row or column differs from the next; the last one has the first one for its neighbour
      for (const [way, a, c] of [
        ['x', 4, N * 4],
        ['y', N * 4, 4]
      ]) {
        const step = i => {
          let sum = 0;
          for (let k = 0; k < N; k++) for (let q = 0; q < 3; q++) sum += Math.abs(px[i * a + k * c + q] - px[((i + 1) % N) * a + k * c + q]);
          return sum / N / 3;
        };
        let most = 0;
        for (let i = 0; i < N - 1; i++) most = Math.max(most, step(i));
        if (step(N - 1) > most * 1.3 + 0.5) lines.push(`${name} along ${way}: ${step(N - 1).toFixed(1)}, elsewhere ${most.toFixed(1)} at most`);
      }
    }
    // a paved way that is only drawn on the meadow of Mill, and the meadow beside it
    W.load('mill');
    const at = (x, z) => W.ground({ ...W.map.center, x, y: 0.02, z });
    return { lines, n: seen.size, way: at(27, 6), back: at(-27, -6), meadow: at(33, 6) };
  }, Object.keys(MATERIALS));
ok(!r.lines.length, `${r.n} textures repeat without a seam${r.lines.map(l => '\n       ' + l).join('')}`);
ok(r.way === 'stone' && r.back === 'stone' && r.meadow === 'soft', `on the paving of Mill: ${r.way} and ${r.back}, beside it: ${r.meadow}`);
await b.close();
if (p.errors.length) process.exitCode = 1;
