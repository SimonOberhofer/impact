// Building blocks for the synthesised sounds: noise filters, gunshots, clicks and scrapes.
export const SR = 44100;
const N = s => new Float32Array(Math.ceil(s * SR));
export const noise = () => Math.random() * 2 - 1;
/** two-pole lowpass whose cutoff may move with every sample */
export class LP {
  constructor() {
    this.a = 0;
    this.b = 0;
  }
  go(x, f) {
    const k = 1 - Math.exp((-6.2832 * f) / SR);
    this.a += (x - this.a) * k;
    this.b += (this.a - this.b) * k;
    return this.b;
  }
}
/**
 * A gunshot in layers: the crack (first milliseconds, bright), the body (noise that darkens quickly), the thump
 * (a falling sine, felt more than heard), the action (metal cycling behind it) and the tail (echo off the walls).
 * `loud` is the level of the loudest 30 ms, so weapons stay in proportion whatever the layers add up to.
 */
export function shot(o) {
  const L = o.len || 1.1,
    b = N(L),
    body = new LP(),
    air = new LP(),
    echo = new LP(),
    low = new LP(),
    top = new LP();
  let ph = 0,
    ph2 = 0,
    fm = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / SR,
      n = noise();
    let s = (n - top.go(n, 2600)) * Math.exp(-t / (o.crackT || 0.004)) * (o.crack ?? 1.5);
    s += body.go(n, o.lo + (o.hi - o.lo) * Math.exp(-t * o.sweep)) * Math.exp(-t / o.body) * 2.6 * (o.bodyV ?? 1);
    ph += (o.f1 + (o.f0 - o.f1) * Math.exp(-t * o.drop)) / SR;
    s += Math.sin(ph * 6.2832) * Math.exp(-t / o.thump) * o.thumpV;
    if (o.zap) {
      const z = o.zap[1] + (o.zap[0] - o.zap[1]) * Math.exp(-t * o.zap[2]);
      fm += (z * 1.51) / SR;
      ph2 += (z * (1 + 0.8 * Math.sin(fm * 6.2832))) / SR;
      s += Math.sin(ph2 * 6.2832) * Math.exp(-t / o.zap[3]) * o.zap[4];
    }
    for (const [mf, md, mv, mt = 0] of o.metal || []) if (t > mt) s += Math.sin((t - mt) * mf * 6.2832) * Math.exp(-(t - mt) / md) * mv;
    if (o.act && t > o.act[0]) s += n * Math.exp(-(t - o.act[0]) / 0.004) * o.act[1];
    s = Math.tanh(s * o.drive);
    let tail = air.go(n, 700 + 1900 * Math.exp(-t * 7)) * Math.exp(-t / o.tail) * o.tailV * Math.min(1, t * 40);
    for (const [dt, v] of [
      [0.075, 0.5],
      [0.15, 0.34],
      [0.24, 0.2]
    ])
      if (t > dt) tail += echo.go(n, 1500) * Math.exp(-(t - dt) / 0.05) * v * o.tailV * 0.7;
    s += tail;
    b[i] = s - low.go(s, o.cut || 30);
    if (t > L - 0.05) b[i] *= (L - t) / 0.05;
  }
  return level(b, o.loud ?? 0.5);
}
/** scales a buffer so its loudest 30 ms reach the given level, peaks rounded off */
function level(b, want) {
  const w = (0.03 * SR) | 0;
  let e = 0,
    max = 0;
  for (let i = 0; i < b.length; i++) {
    e += b[i] * b[i];
    if (i >= w) e -= b[i - w] * b[i - w];
    if (e > max) max = e;
  }
  const g = (want * 1.35) / Math.sqrt(max / w || 1);
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * g * 0.8) * 1.12;
  return b;
}
export function make(len, fn, gain = 1) {
  const b = N(len);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] = fn(t, i) * gain * Math.min(1, (len - t) / 0.02);
  }
  return b;
}
export const ping = (t, f, d, v = 1) => (t < 0 ? 0 : Math.sin(t * f * 6.2832) * Math.exp(-t / d) * v);
/** mechanical click: noise transient, plate resonances, low knock */
export function clack(o) {
  const l = new LP(),
    h = new LP();
  return make(
    o.len || 0.16,
    t => {
      let s = 0;
      for (const [at, v] of o.at || [[0, 1]]) {
        const u = t - at;
        if (u < 0) continue;
        const n = noise();
        let q = (n - h.go(n, o.hp || 1200)) * Math.exp(-u / (o.nd || 0.006)) * 0.8;
        for (const f of o.f) q += ping(u, f, o.d || 0.018, 0.22);
        q += ping(u, o.k || 160, 0.02, o.kv ?? 0.5);
        s += q * v;
      }
      return Math.tanh(s * 1.6);
    },
    o.g || 0.6
  );
}
export const scrape = (len, f0, f1, g) => {
  const a = new LP(),
    b = new LP();
  return make(
    len,
    t => {
      const n = noise(),
        f = f0 + ((f1 - f0) * t) / len,
        x = a.go(n, f);
      return (x - b.go(x, f * 0.35)) * Math.sin(Math.PI * Math.min(1, t / len)) * 3;
    },
    g
  );
};
