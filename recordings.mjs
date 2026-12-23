// node recordings.mjs <folder>   cuts the recordings listed in src/audio/handling.js into src/audio/recordings.bake.js (needs ffmpeg)
import { execFileSync } from 'child_process';
import fs from 'fs';
import { SR, Filter } from './src/audio/synth.js';
const OUT = 'src/audio/recordings.bake.js';
// handling.js reads the file that is made here
if (!fs.existsSync(OUT)) fs.writeFileSync(OUT, "export default '';\n");
const { CUTS, lengthOf } = await import('./src/audio/handling.js'),
  files = {},
  /** a whole recording without the rumble below 70 Hz */
  read = f => {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', `${process.argv[2]}/${f}`, '-ac', '1', '-ar', SR, '-f', 'f32le', '-'], {
        maxBuffer: 1e9
      }),
      x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)),
      cut = new Filter(70);
    return x.map(v => (cut.go(v), cut.high));
  },
  out = [];
for (const c in CUTS) {
  const [f, from] = CUTS[c],
    n = lengthOf(c),
    at = Math.round(from * SR),
    x = (files[f] ??= read(f)).slice(at, at + n),
    start = 0.0008 * SR,
    end = n * 0.35;
  if (x.length < n) throw Error(`${f} is too short for ${c}`);
  for (let i = 0; i < n; i++) x[i] *= Math.min(1, i / start) * (i > n - end ? Math.cos(((i - n + end) / end) * (Math.PI / 2)) ** 2 : 1);
  const peak = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  // 127 steps, close together where it is quiet: a third of the size and nothing to hear of it
  out.push(Uint8Array.from(x, v => 64 + Math.round((63 * Math.sign(v) * Math.log1p((255 * Math.abs(v)) / peak)) / Math.log(256))));
}
const all = Buffer.concat(out);
fs.writeFileSync(OUT, `export default '${all.toString('base64')}';\n`);
console.log(`${Object.keys(CUTS).length} cuts, ${(all.length / SR).toFixed(1)} s, ${(all.length / 1024) | 0} KB`);
