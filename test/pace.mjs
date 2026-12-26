// node test/pace.mjs [out.jpg]   frame rate: measures the monitor, leaves out whole refreshes, never mistakes the limit for a slow machine
import { ok, open } from './_page.mjs';
const { Pace, Tally } = await import('../src/pace.js');
/** plays `sec` seconds on a monitor with `hz`; busy(i) says which refreshes the machine misses */
const play = (hz, pace, sec = 4, busy = () => false, p = new Pace({ pace })) => {
  let at = (p.end ?? 5000) + 1000 / hz;
  const shown = [];
  for (let i = 0; i < hz * sec; i++, at += 1000 / hz) if (!busy(i) && p.tick(at + Math.sin(i * 7) * 0.4)) shown.push(i);
  p.end = at;
  const late = shown.slice(hz >> 1).map((v, i, a) => (i ? v - a[i - 1] : 0));
  return { p, gaps: [...new Set(late.slice(1))] };
};
for (const [hz, pace, fps] of [
  [60, 1, 60],
  [60, 2, 30],
  [144, 2, 72],
  [165, 3, 55],
  [240, 4, 60],
  [60, 4, 30],
  [59.94, 1, 60]
]) {
  const { p, gaps } = play(hz, pace);
  ok(
    p.rate === Math.round(hz) && Math.abs(p.fps - fps) <= 1 && gaps.length === 1,
    `${hz} Hz, every ${pace}: measured ${p.rate} Hz, ${p.fps} FPS, evenly spaced: ${gaps.length === 1}`
  );
  ok(p.fps >= p.slow, `  counts as keeping up (limit for slow: ${p.slow.toFixed(0)})`);
}
const tired = play(144, 2).p;
play(144, 2, 4, i => i % 4 > 0, tired); // three of four refreshes missed
ok(tired.rate === 144 && tired.fps < tired.slow, `a machine that really is slow is noticed: ${tired.fps} FPS`);
ok(play(20, 1).p.choices()[0][1] === 'Full', 'a machine too slow to measure the monitor sees no invented numbers');
const busy = play(60, 2, 8, i => i % 15 === 7);
ok(busy.p.rate === 0 && busy.p.every === 2 && busy.p.fps < 31, `the limit holds while the machine is too busy to measure: ${busy.p.fps} FPS`);
ok(new Pace({ pace: 1 }).choices().length === 4 && play(60, 1).p.choices().length === 2, 'offers nothing below 30 FPS');

// what the bug report says about it
const tally = new Tally();
ok(!tally.text, 'no words about a match that has hardly begun');
for (let i = 0; i < 1000; i++) tally.add(i % 50 === 7 ? 40 : i === 500 ? 250 : 16.7, i % 10 ? 4 : 9);
ok(
  /^5\d FPS for 17 s\. A picture stays 17 ms, 1 in 20 over 17, 1 in 100 over 40\. Processor 4 ms, 1 in 20 over 9, .* 1 over 100 ms, the longest 250$/.test(
    tally.text
  ),
  tally.text
);

// in the game
const { b, p } = await open({ w: 1280, h: 720, manual: false, settings: { pace: 2, showFps: true } });
const r = await p.evaluate(async () => {
  NG.R.render = () => {}; // software rendering is not what this is about
  const { pace } = NG;
  await new Promise(r => setTimeout(r, 2500));
  const half = pace.fps;
  NG.show('sett');
  const all = [...document.querySelectorAll('[data-k=pace]')],
    texts = all.map(b => b.textContent),
    chosen = all.find(b => b.className === 'on').dataset.v;
  all[0].click();
  await new Promise(r => setTimeout(r, 1500));
  return {
    rate: pace.rate,
    half,
    full: pace.fps,
    texts,
    chosen,
    saved: JSON.parse(localStorage.impact).pace,
    shown: document.getElementById('fps').textContent
  };
});
ok(r.half <= r.rate / 2 + 2 && r.full > r.half, `half ${r.half}, full ${r.full} of ${r.rate}`);
ok(r.chosen === '2' && r.saved === 1 && / FPS$/.test(r.shown), `settings: ${r.texts.join(' | ')}, counter "${r.shown}"`);
if (process.argv[2]) await p.screenshot({ path: process.argv[2], type: 'jpeg', quality: 85 });
await b.close();
if (p.errors.length) process.exitCode = 1;
