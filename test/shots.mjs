// node test/shots.mjs [dir]   shots as the game puts them together: no two alike, a burst gets softer and only its last shot rings out, the echo depends on the
// place. With a directory it also writes a burst of every weapon in the open field and under a roof as WAV files
import fs from 'fs';
import { open, ok } from './_page.mjs';
const { b, p } = await open(),
  dir = process.argv[2];
await p.waitForFunction('NG.sound.loaded', null, { timeout: 60000 });
await p.evaluate(() => {
  /** shots at these seconds through all of the sound engine, faster than one can listen */
  window.record = async (id, times, { roof = 0, open = 1, pos, wet = 0.2, vol = 0.95 } = {}) => {
    const C = new OfflineAudioContext(2, Math.ceil((times.at(-1) + 1.8) * 44100), 44100),
      was = window.AudioContext,
      s = new NG.sound.constructor();
    Object.defineProperty(C, 'state', { value: 'running' });
    window.AudioContext = function () {
      return C;
    };
    s.init();
    window.AudioContext = was;
    s.buf = NG.sound.buf;
    s.stand(roof, open);
    for (const delay of times) s.play(id, { delay, wet, vol, vary: 0.025, ...(pos && { pos: { x: pos, y: 0, z: 0 }, ref: 9 }) });
    const r = await C.startRendering();
    return [0, 1].map(c => r.getChannelData(c));
  };
  /** level of a stretch in dB */
  window.level = ([l, r], from, sec) => {
    let e = 0;
    const n = Math.round(sec * 44100),
      at = Math.round(from * 44100);
    for (let i = at; i < at + n; i++) e += l[i] ** 2 + r[i] ** 2;
    return 10 * Math.log10(e / n / 2 + 1e-12);
  };
});
const r = await p.evaluate(async () => {
  // the compressor of the browser is only itself after a moment, so nothing starts at once
  const out = { same: [], soft: {}, rings: {} },
    burst = rpm => Array.from({ length: 10 }, (_, i) => 1 + (i * 60) / rpm);
  for (const [id, rpm] of [
    ['fal', 260],
    ['m4', 650],
    ['mp5', 800]
  ]) {
    const t = burst(rpm),
      x = await record(id, t),
      // two shots far apart, so that nothing of the one is left under the other: how much of them is the same?
      y = await record(id, [1, 3, 5, 7, 9]),
      part = i => y[0].subarray((1 + 2 * i) * 44100, (1 + 2 * i) * 44100 + 4410),
      dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
    for (let i = 1; i < 5; i++) {
      const [a, c] = [part(i - 1), part(i)];
      out.same.push(dot(a, c) / Math.sqrt(dot(a, a) * dot(c, c)));
    }
    out.soft[id] =
      (level(x, t[6], 0.04) + level(x, t[7], 0.04) + level(x, t[8], 0.04)) / 3 - (level(y, 1, 0.04) + level(y, 3, 0.04) + level(y, 5, 0.04)) / 3;
    out.rings[id] = level(x, t[9] + 0.2, 0.3) - (await window.level(await record(id, t, { roof: 1, wet: 0 }), t[9] + 0.2, 0.3));
  }
  const three = [1, 3, 5], // softly, so that the compressor leaves them alone
    near = await record('fal', three, { pos: 5, vol: 0.05 }),
    far = await record('fal', three, { pos: 60, vol: 0.05 }),
    echo = x => three.reduce((s, t) => s + level(x, t + 0.3, 0.3) - level(x, t, 0.06), 0) / 3;
  out.far = echo(far) - echo(near);
  return out;
});
ok(Math.max(...r.same) < 0.97, `no two shots in a row are the same, at most ${(100 * Math.max(...r.same)).toFixed(0)} % alike`);
ok(r.soft.m4 < 0.5 && r.soft.mp5 < 0.5, `a long burst does not get louder: ${JSON.stringify(r.soft, (k, v) => (v.toFixed ? +v.toFixed(1) : v))} dB`);
ok(
  Object.values(r.rings).every(v => v > 3),
  `the echo of the field is gone under a roof: ${Object.values(r.rings).map(v => v.toFixed(1))} dB less`
);
ok(r.far > 2, `from afar there is more echo than shot: ${r.far.toFixed(1)} dB`);
if (dir) {
  fs.mkdirSync(dir, { recursive: true });
  const { WEAPONS } = await import('../src/weapons/data.js'),
    { LAYERS } = await import('../src/audio/guns.js'),
    { ringing } = await import('../src/weapons/feel.js');
  for (const id in LAYERS)
    for (const [place, at] of [
      ['field', { roof: 0, open: 1 }],
      ['roof', { roof: 1, open: 0 }]
    ]) {
      const w = WEAPONS[id],
        gap = 60 / (w.burstRpm || w.rpm),
        n = gap < 0.15 ? 12 : gap < 0.4 ? 6 : 3,
        s = await p.evaluate(
          async ([id, times, at]) => {
            const [l, r] = await record(id, times, at),
              o = new Int16Array(l.length * 2);
            for (let i = 0; i < l.length; i++) for (let c = 0; c < 2; c++) o[2 * i + c] = Math.max(-1, Math.min(1, [l, r][c][i])) * 32767;
            let t = '';
            const u = new Uint8Array(o.buffer);
            for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768));
            return btoa(t);
          },
          [id, Array.from({ length: n }, (_, i) => 1 + i * gap), { ...at, wet: ringing(id, at.roof) }]
        ),
        d = Buffer.from(s, 'base64'),
        h = Buffer.alloc(44);
      h.write('RIFF', 0);
      h.writeUInt32LE(36 + d.length, 4);
      h.write('WAVEfmt ', 8);
      h.writeUInt32LE(16, 16);
      h.writeUInt16LE(1, 20);
      h.writeUInt16LE(2, 22);
      h.writeUInt32LE(44100, 24);
      h.writeUInt32LE(176400, 28);
      h.writeUInt16LE(4, 32);
      h.writeUInt16LE(16, 34);
      h.write('data', 36);
      h.writeUInt32LE(d.length, 40);
      fs.writeFileSync(`${dir}/${id}.${place}.wav`, Buffer.concat([h, d]));
    }
}
await b.close();
