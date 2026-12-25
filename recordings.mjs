// node recordings.mjs <folder>   packs the recordings into src/audio/*.bake.js (needs ffmpeg): the cuts listed in src/audio/handling.js,
//                                and what lies finished in <folder>: the shots of src/audio/guns.js, the steps of src/audio/movement.js and
//                                the sounds of src/audio/designed.js and src/audio/found.js. The long ones in <folder>/tracks become the MP3 files in sound/ (src/audio/tracks.js)
// node recordings.mjs <folder> found   the same for one of these lists alone, without the originals of the others
import { execFileSync } from 'child_process';
import fs from 'fs';
import { SR, Filter } from './src/audio/synth.js';
import { pack, samplesOf as samplesIn } from './src/audio/recorded.js';
const OUT = n => `src/audio/${n}.bake.js`;
// the code reads the files that are made here
for (const n of ['recordings', 'shots', 'movement', 'designed', 'found'])
  if (!fs.existsSync(OUT(n))) fs.writeFileSync(OUT(n), "export default '';\n");
const { CUTS, lengthOf } = await import('./src/audio/handling.js'),
  { SHOTS, samplesOf } = await import('./src/audio/guns.js'),
  { MOVES } = await import('./src/audio/movement.js'),
  { DESIGNS } = await import('./src/audio/designed.js'),
  { FOUND } = await import('./src/audio/found.js'),
  only = process.argv[3];

const files = {},
  read = (f, less = 1) => {
    const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', `${process.argv[2]}/${f}`, '-ac', '1', '-ar', SR / less, '-f', 'f32le', '-'], {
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

if (!only)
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
for (const [folder, list, length] of [
  ['shots', SHOTS, samplesOf],
  ['movement', MOVES, n => samplesIn(MOVES[n])],
  ['designed', DESIGNS, n => samplesIn(DESIGNS[n])],
  ['found', FOUND, n => samplesIn(FOUND[n])]
].filter(([n]) => !only || n === only))
  save(
    folder,
    Object.keys(list).map(n => {
      const x = read(`${folder}/${n}.wav`, list[n][3]);
      if (Math.abs(x.length - length(n)) > 1) throw Error(`${n} has ${x.length} samples instead of ${length(n)}`);
      return pack(Float32Array.from({ length: length(n) }, (_, i) => x[i] || 0));
    })
  );
if (only) process.exit();
fs.mkdirSync('sound', { recursive: true });
for (const f of fs.readdirSync(`${process.argv[2]}/tracks`))
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${process.argv[2]}/tracks/${f}`, '-b:a', '128k', `sound/${f.replace(/\.\w+$/, '.mp3')}`]);
