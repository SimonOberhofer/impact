// node test/sounds.mjs [dir]   no sound is dull, clicks, clips or falls out of the mix; with a directory it also writes every sound as a WAV file
import fs from 'fs';
import { SR, Filter, seed } from '../src/audio/synth.js';
import { GUNS, LAYERS, SHOTS } from '../src/audio/guns.js';
import { EFFECTS } from '../src/audio/effects.js';
import { HANDLING } from '../src/audio/handling.js';
import { MOVEMENT } from '../src/audio/movement.js';
import { DESIGNED } from '../src/audio/designed.js';
import { FOUNDS } from '../src/audio/found.js';
import { ABLE, clipOf } from '../src/weapons/clips.js';
import { WEAPONS } from '../src/weapons/data.js';
import { ok } from './_page.mjs';
const BANK = { ...GUNS, ...EFFECTS, ...HANDLING, ...MOVEMENT, ...DESIGNED, ...FOUNDS },
  dir = process.argv[2],
  db = x => 10 * Math.log10(x + 1e-12);
/** what the body does: always behind the weapons */
const SOFT = ['cloth', 'slash', 'unsheath', 'whoosh', 'whoosh2', 'throw', 'jump', 'land', 'slide', 'wind'],
  LOOPS = ['wind', 'beam', 'drone', 'torch'];

/** loudest 50 ms, and how much of the energy lies above 3 kHz: without it everything sounds as if under water */
function measure(b) {
  const f1 = new Filter(3000, 0.54),
    f2 = new Filter(3000, 1.3),
    ear = new Filter(420, 0.5),
    w = (0.05 * SR) | 0,
    pw = new Float32Array(b.length);
  let all = 0,
    treble = 0,
    e = 0,
    loud = 0,
    peak = 0,
    bad = 0;
  for (let i = 0; i < b.length; i++) {
    if (!Number.isFinite(b[i])) bad++;
    peak = Math.max(peak, Math.abs(b[i]));
    all += b[i] * b[i];
    f1.go(b[i]);
    f2.go(f1.high);
    treble += f2.high * f2.high;
    ear.go(b[i]);
    e += pw[i] = ear.high * ear.high;
    if (i >= w) e -= pw[i - w];
    loud = Math.max(loud, e);
  }
  return { bad, peak, loud: db(loud / w), treble: db(treble / all), end: Math.abs(b[b.length - 1]) };
}
function wav(b) {
  const o = Buffer.alloc(44 + b.length * 2);
  o.write('RIFF', 0);
  o.writeUInt32LE(36 + b.length * 2, 4);
  o.write('WAVEfmt ', 8);
  o.writeUInt32LE(16, 16);
  o.writeUInt16LE(1, 20);
  o.writeUInt16LE(1, 22);
  o.writeUInt32LE(SR, 24);
  o.writeUInt32LE(SR * 2, 28);
  o.writeUInt16LE(2, 32);
  o.writeUInt16LE(16, 34);
  o.write('data', 36);
  o.writeUInt32LE(b.length * 2, 40);
  b.forEach((x, i) => o.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2));
  return o;
}
const M = {};
// every take is made of fresh noise and differs by a decibel or so: levels are averages, so the order of the bank does not matter
const mean = L => L.reduce((a, b) => a + b, 0) / L.length;
for (const n in BANK) {
  seed(n);
  const takes = [0, 1, 2, 3, 4, 5].map(() => BANK[n]()),
    m = takes.map(measure);
  M[n] = {
    bad: m.some(x => x.bad),
    peak: Math.max(...m.map(x => x.peak)),
    loud: mean(m.map(x => x.loud)),
    treble: mean(m.map(x => x.treble)),
    end: Math.max(...m.map(x => x.end))
  };
  if (dir) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(`${dir}/${n}.wav`, wav(takes[0]));
  }
}
const all = Object.keys(M),
  list = f =>
    all
      .filter(f)
      .map(n => `${n} (${M[n].loud.toFixed(1)} dB, treble ${M[n].treble.toFixed(0)} dB, peak ${M[n].peak.toFixed(2)})`)
      .join(', '),
  none = (f, text) => ok(!list(f), text + (list(f) && ': ' + list(f)));
none(n => M[n].bad, 'every sample is a number');
none(n => M[n].peak > 1.2, 'nothing clips');
none(n => !LOOPS.includes(n) && M[n].end > 0.005, 'every sound ends in silence');
/** what follows a shot is duller than the shot, as in the open field */
const AFTER = Object.values(LAYERS).map(l => 'echo.' + l.echo[0]);
none(n => n in GUNS && ![...AFTER, 'm79', 'slam', 'beam'].includes(n) && M[n].treble < -17, 'shots and blasts are not dull');
none(n => n in HANDLING && M[n].treble < -14, 'steel sounds like steel, not like wood');
none(n => SOFT.includes(n) && !['wind', 'land'].includes(n) && M[n].treble < -26, 'movement is not dull');
/** how far two takes are apart, in dB on average over the bands and the time in which one of them is heard */
function apart(a, b) {
  const [A, B] = [a, b].map(x =>
    [120, 250, 500, 1000, 2000, 4000, 8000].flatMap(f => {
      const band = new Filter(f, 1.4),
        out = [];
      for (let i = 0; i + 441 <= Math.min(a.length, b.length, 0.12 * SR); i += 441) {
        let e = 0;
        for (let k = i; k < i + 441; k++) {
          band.go(x[k]);
          e += band.band ** 2;
        }
        out.push(db(e));
      }
      return out;
    })
  );
  const top = Math.max(...A, ...B) - 35,
    heard = A.map((v, i) => [v, B[i]]).filter(p => Math.max(...p) > top);
  return mean(heard.map(([p, q]) => Math.abs(p - q)));
}
const alike = Object.keys(LAYERS).filter(id => {
  if (['m79', 'rpg'].includes(id)) return false; // one shot to a magazine
  const takes = Array.from({ length: SHOTS[id][0] }, () => GUNS[id]());
  // the same recording a little higher or lower is 0.5 to 0.9 apart
  return (
    takes.length < 4 ||
    takes.some((t, i) => takes.some((o, k) => k > i && apart(t, o) < 0.6)) ||
    mean(takes.map((t, i) => apart(t, takes[(i + 1) % takes.length]))) < 1.1
  );
});
ok(!alike.length, `every weapon has at least four takes of its shot, and one hears that they differ${alike.length ? ', but not ' + alike : ''}`);
const guns = Object.keys(WEAPONS).filter(id => !['blade', 'beam', 'charge'].includes(WEAPONS[id].mode)),
  bare = guns.filter(id => !LAYERS[id] || !GUNS['echo.' + LAYERS[id].echo[0]]);
ok(!bare.length, `every weapon has an echo${bare.length ? ', but not ' + bare : ''}`);
ok(M.wind.loud < -30, 'the wind stays in the background');
none(n => SOFT.includes(n) && M[n].loud > M.mp5.loud - 2, 'nothing that moves is as loud as a shot');
const jump = b => Math.abs(b[0] - b[b.length - 1]),
  step = b => b.reduce((m, v, i) => (i ? Math.max(m, Math.abs(v - b[i - 1])) : m), 0.02);
none(n => LOOPS.includes(n) && (b => jump(b) > step(b))(BANK[n]()), 'what goes on loops without a seam');

// what the game asks for by name has to exist: `play('name'` in the code and the sounds in the animations of every weapon
const asked = new Set();
for (const f of fs.readdirSync(new URL('../src', import.meta.url), { recursive: true }))
  if (f.endsWith('.js') && !f.endsWith('.bake.js'))
    for (const m of fs
      .readFileSync(new URL('../src/' + f, import.meta.url), 'utf8')
      .matchAll(/ound\.(?:play|hold)\((?:[\w'`]+, )?(?:[^'(),]+\? )?'([\w.]+)'(?: : '(\w+)')?/g))
      for (const n of m.slice(1)) if (n && n !== 'on') asked.add(n);
for (const n of ['stone', 'metal', 'wood', 'soft', 'glass', 'water']) asked.add('on' + n);
for (const n of ['stone', 'wood', 'soft', 'metal']) asked.add('step' + n);
for (const n of ['frag', 'boom', 'slam', 'strike', 'bounce', 'turned', 'tags']) asked.add(n);
// lists in the code: the hands at the bomb, the pieces of a soldier, spent cases
for (const [f, list] of [
  ['game/rules/bomb', /\[[\d.]+, '([\w.]+)', [\d.]+\]/g],
  ['game/combat', /: \['([\w.]+)', [\d.]+, [\d.]+\]/g],
  ['litter', /ring: \['([\w.]+)'/g]
])
  for (const [, n] of fs.readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8').matchAll(list)) asked.add(n);
for (const w in WEAPONS)
  for (const clip of ['reload', 'reloadE', 'rin', 'rshell', 'rout', 'routp', 'fire', 'inspect', 'draw', 'melee', ...ABLE])
    for (const [, kind, n] of clipOf(w, clip)?.ev || []) {
      const name = kind === 's' ? n : { case: 'casing', dropmag: 'magdrop' }[kind];
      if (name) asked.add([`${w}.${name}`, `all.${name}`].find(x => BANK[x]) || name);
    }
const missing = [...asked].filter(n => !BANK[n]);
ok(asked.size > 40 && !missing.length, `all ${asked.size} sounds the game asks for exist${missing.length ? ', but not ' + missing : ''}`);
const maps = fs.readdirSync(new URL('../src/maps/', import.meta.url)).flatMap(f => {
    const text = fs.readFileSync(new URL(`../src/maps/${f}`, import.meta.url), 'utf8'),
      [, id] = text.match(/^ {2}id: '(\w+)'/m) || [];
    return id ? [[id, text.match(/^ {2}sounds: '(\w+)'/m)?.[1] || id]] : [];
  }),
  still = maps.filter(([, file]) => !fs.existsSync(new URL(`../sound/${file}.mp3`, import.meta.url)));
ok(maps.length > 20 && !still.length, `every one of ${maps.length} maps has a background${still.length ? ', but not ' + still.map(m => m[0]) : ''}`);
