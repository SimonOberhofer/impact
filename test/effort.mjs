// node test/effort.mjs   resolution and quality follow what the machine can take: down until it is smooth, up again when there is room, never back and
// forth, and the next visit starts with what was found
import { ok } from './_page.mjs';
import { Effort } from '../src/effort.js';
const kept = {};
globalThis.localStorage = { getItem: k => kept[k] ?? null, setItem: (k, v) => (kept[k] = v) };
/** a machine that needs so many milliseconds for a picture in full resolution and high quality, on a monitor with 60 */
const machine = (ms, set = { quality: 'high' }) => {
  const M = { ms, changes: 0, said: 0 },
    R = { quality: set.quality, scale: 1, resize: () => M.changes++, setQuality: q => (R.quality = q) },
    E = new Effort({ R, set, pace: { slow: 48 }, note: () => M.said++ });
  M.changes = 0;
  return Object.assign(M, {
    R,
    E,
    play(sec) {
      for (let t = 0; t < sec;) {
        const dt = Math.max(1 / 60, (M.ms * (0.2 + 0.8 * R.scale ** 2) * { high: 1, medium: 0.6, low: 0.3 }[R.quality]) / 1000);
        E.tick(dt);
        t += dt;
      }
    }
  });
};
let m = machine(12);
m.play(120);
ok(m.R.scale === 1 && !m.changes, 'a fast machine is left alone');
m = machine(26);
m.play(12);
ok(m.R.quality === 'high' && m.R.scale < 0.95 && m.R.scale > 0.7, `a little too slow: only the resolution, ${m.R.scale.toFixed(2)}, within 12 s`);
m.play(300);
const before = m.changes;
m.play(300);
ok(m.changes === before, 'it settles instead of going back and forth');
const again = machine(26);
ok(Math.abs(again.R.scale - m.R.scale) < 1e-3, 'the next visit starts with it');
again.play(60);
again.ms = 12;
again.play(400);
ok(again.R.scale > m.R.scale, 'and gets the picture back when there is room');
m = machine(26, { quality: 'medium' });
ok(m.R.scale === 1, 'another setting starts from the top');
m = machine(70);
m.play(30);
ok(m.R.quality !== 'high' && m.said, `much too slow: ${m.R.quality}, and it says so`);
m.E.chosen();
ok(m.R.quality === 'high' && m.R.scale === 1, 'choosing the setting again starts from the top');
m = machine(12);
for (let i = 0; i < 40; i++) (m.play(1), m.E.tick(0.6));
ok(!m.changes, 'single hitches do not count');
