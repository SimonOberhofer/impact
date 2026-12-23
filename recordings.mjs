// node recordings.mjs <folder>   packs the recordings into src/audio/*.bake.js (needs ffmpeg): the cuts listed in src/audio/handling.js
//                                and the shots listed in src/audio/guns.js, which lie finished in <folder>/shots/<weapon>.wav
import { execFileSync } from 'child_process';
import fs from 'fs';
import { SR, Filter } from './src/audio/synth.js';
import { pack } from './src/audio/recorded.js';
const OUT = n => `src/audio/${n}.bake.js`;
// handling.js and guns.js read the files that are made here
for (const n of ['recordings', 'shots']) if (!fs.existsSync(OUT(n))) fs.writeFileSync(OUT(n), "export default '';\n");
const { CUTS, lengthOf } = await import('./src/audio/handling.js'),
  { SHOTS, samplesOf } = await import('./src/audio/guns.js');

const files = {},
  read = f => {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', `${process.argv[2]}/${f}`, '-ac', '1', '-ar', SR, '-f', 'f32le', '-'], {
      maxBuffer: 1e9
    });
    return new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  },
  /** a whole recording without the rumble below 70 Hz */
  clean = f => {
    const low = new Filter(70);
    return read(f).map(v => (low.go(v), low.high));
  },
  save = (name, list) => {
    const all = Buffer.concat(list);
    fs.writeFileSync(OUT(name), `export default '${all.toString('base64')}';\n`);
    console.log(`${name}: ${list.length}, ${(all.length / SR).toFixed(1)} s, ${(all.length / 1024) | 0} KB`);
  };

save(
  'recordings',
  Object.keys(CUTS).map(c => {
    const [f, from] = CUTS[c],
      n = lengthOf(c),
      at = Math.round(from * SR),
      x = (files[f] ??= clean(f)).slice(at, at + n),
      start = 0.0008 * SR,
      end = n * 0.35;
    if (x.length < n) throw Error(`${f} is too short for ${c}`);
    for (let i = 0; i < n; i++) x[i] *= Math.min(1, i / start) * (i > n - end ? Math.cos(((i - n + end) / end) * (Math.PI / 2)) ** 2 : 1);
    return pack(x);
  })
);
save(
  'shots',
  Object.keys(SHOTS).map(id => {
    const x = read(`shots/${id}.wav`);
    if (Math.abs(x.length - samplesOf(id)) > 1) throw Error(`${id} has ${x.length} samples instead of ${samplesOf(id)}`);
    return pack(Float32Array.from({ length: samplesOf(id) }, (_, i) => x[i] || 0));
  })
);
