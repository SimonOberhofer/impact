// node test/fit.mjs <map id>   finds pieces that do not fit together: cracks, little lips in a floor, edges that miss each other, things in mid-air
import { makeKit } from '../src/mapkit.js';
const id = process.argv[2],
  def = (await import(`../src/maps/${id}.js`)).default,
  kit = makeKit(def.detail),
  all = [];
/** every piece with its bounds, twice when the kit repeats it across the middle */
const note = (x0, x1, y0, y1, z0, z1, mat, o = {}, straight = true) => {
  const p = { lo: [x0, y0, z0], hi: [x1, y1, z1], mat, solid: o.solid !== false, straight };
  if (o.only !== 1) all.push(p);
  if (o.sym !== false && o.only !== 0) all.push({ ...p, lo: [-x1, y0, -z1], hi: [-x0, y1, -z0], twin: 1 });
};
const bounds = (g, mat, o) => {
  g.computeBoundingBox();
  const { min: a, max: b } = g.boundingBox;
  note(a.x, b.x, a.y, b.y, a.z, b.z, mat, o, false);
};
def.build({
  ...kit,
  add: (g, mat, o) => bounds(g, mat, o),
  box: (x, y, z, w, h, d, mat, o = {}) => {
    const t = Math.abs(o.ry || 0) + Math.abs(o.rx || 0) + Math.abs(o.rz || 0),
      r = t ? Math.hypot(w, d, o.rx || o.rz ? h : 0) / 2 : 0;
    t ? note(x - r, x + r, y, y + h, z - r, z + r, mat, o, false) : note(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, mat, o);
  },
  glow: (x, y, z, w, h, d, o = {}) =>
    note(x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, 'glow', { solid: false, ...o }, !o.ry && !o.rx && !o.rz),
  cyl: (x, y, z, r0, r1, h, n, mat, o = {}) => {
    const r = Math.max(r0, r1) + (o.rx || o.rz ? h / 2 : 0);
    note(x - r, x + r, y - (o.rx || o.rz ? r : 0), y + h, z - r, z + r, mat, o, false);
  },
  ramp: (x0, z0, y0, x1, z1, y1, w, mat, o = {}) =>
    note(
      Math.min(x0, x1) - w / 2 - 0.2,
      Math.max(x0, x1) + w / 2 + 0.2,
      y0 - 0.1,
      y1 + 0.5,
      Math.min(z0, z1) - w / 2 - 0.2,
      Math.max(z0, z1) + w / 2 + 0.2,
      mat,
      o,
      false
    )
});
const f = v => v.map(x => +x.toFixed(2)).join(','),
  say = p => `${p.mat}[${f(p.lo)} .. ${f(p.hi)}]`,
  lap = (a, b, k) => Math.min(a.hi[k], b.hi[k]) - Math.max(a.lo[k], b.lo[k]),
  found = { crack: [], lip: [], edge: [], air: [] },
  S = all.filter(p => p.straight && p.solid),
  axes = [0, 1, 2];
const near = p => Math.abs(p.lo[0] + p.hi[0]) / 2 < (def.fit || 60) && Math.abs(p.lo[2] + p.hi[2]) / 2 < 60;
S.forEach((a, i) => {
  if (a.twin) return;
  S.forEach((b, j) => {
    if (a === b || (!b.twin && j < i)) return;
    for (const k of axes) {
      const [u, v] = axes.filter(q => q !== k),
        gap = -lap(a, b, k);
      if (gap < 0.004 || gap > 0.16 || lap(a, b, u) < 0.25 || lap(a, b, v) < 0.25) continue;
      const m = [0, 0, 0];
      for (const q of axes) m[q] = q === k ? Math.min(a.hi[k], b.hi[k]) + gap / 2 : (Math.max(a.lo[q], b.lo[q]) + Math.min(a.hi[q], b.hi[q])) / 2;
      if (all.some(p => p !== a && p !== b && axes.every(q => p.lo[q] <= m[q] + 0.002 && p.hi[q] >= m[q] - 0.002))) continue;
      found.crack.push(`${gap.toFixed(3)} at ${f(m)}  ${say(a)} ${say(b)}`);
    }
    const flat = p => (p.hi[0] - p.lo[0]) * (p.hi[2] - p.lo[2]) > 1,
      step = Math.abs(a.hi[1] - b.hi[1]);
    if (a.mat === b.mat && flat(a) && flat(b) && step > 0.003 && step < 0.05 && lap(a, b, 0) > -0.01 && lap(a, b, 2) > -0.01)
      found.lip.push(`${step.toFixed(3)}  ${say(a)} ${say(b)}`);
    // two long pieces in one line whose sides miss each other by a little
    if (a.mat === b.mat && lap(a, b, 1) > 0.1)
      for (const [k, w] of [
        [0, 2],
        [2, 0]
      ]) {
        const touch = lap(a, b, k);
        if (touch < -0.02 || touch > 1.5 || lap(a, b, w) < 0.1 || step > 0.05) continue;
        for (const e of ['lo', 'hi']) {
          const d = Math.abs(a[e][w] - b[e][w]);
          if (d > 0.015 && d < 0.6 && Math.min(a.hi[k] - a.lo[k], b.hi[k] - b.lo[k]) > 0.8) found.edge.push(`${d.toFixed(2)}  ${say(a)} ${say(b)}`);
        }
      }
  });
});
for (const a of all)
  if (!a.twin && a.mat !== 'leaf' && near(a) && !all.some(b => b !== a && axes.every(k => lap(a, b, k) > -0.025))) found.air.push(say(a));
for (const [k, L] of Object.entries(found)) if (L.length) console.log(`${id} ${k} ${L.length}\n  ` + L.slice(0, +process.argv[3] || 40).join('\n  '));
