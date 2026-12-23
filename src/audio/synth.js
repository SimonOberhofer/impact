// Building blocks for the synthesised sounds. Every sound is a buffer that layers are added to: falling tones, struck
// objects, air that moves, grit. Plain noise only appears for a few milliseconds or behind a steep filter, because
// anything longer sounds like a badly tuned radio.
export const SR = 44100;
const TAU = 2 * Math.PI;
/** white noise from a dice of its own: the sounds are the same at every start and the match keeps its luck */
let dice = 0x2f6e2b1;
export const noise = () => {
  dice ^= dice << 13;
  dice ^= dice >>> 17;
  dice ^= dice << 5;
  return dice / 0x80000000;
};
export const among = (a, b) => a + (b - a) * (noise() * 0.5 + 0.5);
const buffer = s => new Float32Array(Math.ceil(s * SR));

/** two-pole filter that may be retuned while it runs; `go` returns the lows, `band` and `high` hold the rest */
export class Filter {
  constructor(f = 1000, q = 0.7, rate = SR) {
    this.rate = rate;
    this.k = 1 / q;
    this.s1 = this.s2 = this.band = this.high = 0;
    this.tune(f);
  }
  tune(f) {
    const g = Math.tan(Math.PI * Math.min(0.45, f / this.rate));
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
  }
  go(x) {
    const v3 = x - this.s2,
      v1 = this.a1 * this.s1 + this.a2 * v3,
      v2 = this.s2 + this.a2 * this.s1 + this.a3 * v3;
    this.s1 = 2 * v1 - this.s1;
    this.s2 = 2 * v2 - this.s2;
    this.band = v1 * this.k;
    this.high = x - this.band - v2;
    return v2;
  }
}
/** adds fn(sample, seconds since `at`) to the buffer from `at` on, for `len` seconds or until the buffer ends */
function each(b, at, len, fn) {
  const from = Math.round(at * SR),
    n = Math.min(b.length - from, Math.ceil(len * SR));
  for (let i = 0; i < n; i++) b[from + i] += fn(i, i / SR);
}

// ---------- layers
/** a tone gliding from f0 to f1 (`drop`: how fast) and dying away within d */
export function tone(b, at, f0, f1, drop, d, v) {
  if (f0 === f1) {
    // a steady tone needs no sine per sample: each one follows from the two before it
    const r = Math.exp(-1 / (d * SR)),
      c = 2 * r * Math.cos((f1 * TAU) / SR);
    let y = 0,
      before = (-v * Math.sin((f1 * TAU) / SR)) / r;
    return each(b, at, d * 9, i => {
      const next = c * y - r * r * before;
      before = y;
      y = next;
      return before * Math.min(1, i / 24);
    });
  }
  let ph = 0,
    e = v,
    glide = f0 - f1;
  const fade = Math.exp(-1 / (d * SR)),
    slow = Math.exp(-drop / SR);
  each(b, at, d * 9, i => {
    ph += ((f1 + glide) * TAU) / SR;
    glide *= slow;
    e *= fade;
    return Math.sin(ph) * e * Math.min(1, i / 24);
  });
}
/** something solid gets struck: its resonances as [frequency, decay, volume], never twice exactly the same */
export function knock(b, at, modes, v = 1) {
  const size = among(0.97, 1.03);
  for (const [f, d, mv] of modes) tone(b, at, f * size, f * size, 0, d, mv * v * among(0.85, 1.15));
}
/** the first contact: a few milliseconds of noise between two edges */
export function tick(b, at, lo, hi, d, v) {
  const low = new Filter(hi),
    cut = new Filter(lo),
    fade = Math.exp(-1 / (d * SR));
  let e = v;
  each(b, at, d * 8, () => {
    cut.go(low.go(noise()));
    return cut.high * (e *= fade);
  });
}
/**
 * Moving air: a narrow band whose pitch follows `path`, a list of frequencies spread over the length. The volume swells
 * up to `peak` (0 to 1) and falls again. This hums and breathes where filtered noise would hiss.
 */
export function air(b, at, len, path, v, { q = 2, peak = 0.5 } = {}) {
  const f1 = new Filter(path[0], q),
    f2 = new Filter(path[0], 0.8);
  each(b, at, len, (i, t) => {
    const k = t / len;
    if (i % 32 === 0) {
      const x = k * (path.length - 1),
        j = Math.min(path.length - 2, x | 0),
        f = path[j] * Math.pow(path[j + 1] / path[j], x - j);
      f1.tune(f);
      f2.tune(f * 1.6);
    }
    const e = Math.sin((Math.PI / 2) * (k < peak ? k / peak : (1 - k) / (1 - peak)));
    f1.go(noise());
    return f2.go(f1.band) * e * e * v * 4;
  });
}
/** grit: `n` tiny taps spread over the length, thinning out as `thin` grows, each with a pitch between lo and hi */
export function grit(b, at, len, n, lo, hi, d, v, thin = 1) {
  for (let i = 0; i < n; i++) {
    const k = Math.pow(among(0, 1), thin),
      f = lo * Math.pow(hi / lo, among(0, 1));
    tone(b, at + k * len, f, f * 0.9, 60, d * among(0.6, 1.4), v * among(0.3, 1) * (1 - 0.7 * k));
  }
}

// ---------- finishing
/**
 * Mixes layers into a finished sound. `loud` is the level of the loudest 50 ms in dB as the ear weighs it, so a sound
 * keeps its place in the mix whatever its layers add up to. `drive` thickens it by overdriving the sum.
 */
export function sound(len, loud, layers, drive = 0) {
  const b = buffer(len);
  layers(b);
  if (drive) for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * drive);
  return level(b, Math.pow(10, loud / 20), 0.05, true);
}
/** scales a buffer so its loudest moment reaches the given level, peaks rounded off, the end faded out */
function level(b, want, window, ear) {
  const w = (window * SR) | 0,
    pw = new Float32Array(b.length),
    f = new Filter(ear ? 420 : 20, 0.5);
  let e = 0,
    max = 0;
  for (let i = 0; i < b.length; i++) {
    f.go(b[i]);
    pw[i] = f.high * f.high;
    e += pw[i];
    if (i >= w) e -= pw[i - w];
    if (e > max) max = e;
  }
  const g = want / Math.sqrt(max / w || 1) / (ear ? 1.15 : 1);
  for (let i = 0; i < b.length; i++) b[i] = soft(b[i] * g);
  return fadeOut(b);
}
/** ends on silence, so that no sound stops with a click */
export function fadeOut(b, len = 0.012) {
  const n = Math.min(b.length, (len * SR) | 0);
  for (let i = 1; i <= n; i++) b[b.length - i] *= (i - 1) / n;
  return b;
}
/** leaves everything below 0.6 alone and bends the rest so that it never reaches 1 */
const soft = x => {
  const a = Math.abs(x);
  return a < 0.6 ? x : Math.sign(x) * (0.6 + 0.38 * Math.tanh((a - 0.6) / 0.38));
};

/** what walls send back: the sound itself, again and again, duller every time */
function echo(b, decay, v) {
  const size = [1493, 2377, 3491, 4871],
    lines = size.map(n => new Float32Array(n)),
    dull = size.map(() => new Filter(1700, 0.6)),
    keep = size.map(n => Math.exp(-n / (decay * SR))),
    into = new Filter(1900),
    at = [0, 0, 0, 0],
    y = [0, 0, 0, 0],
    wet = new Float32Array(b.length);
  let dry = 0,
    most = 0;
  for (let i = 0; i < b.length; i++) {
    const x = into.go(b[i]);
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += y[k] = lines[k][at[k]];
    wet[i] = y[0] - y[1] + y[2] - y[3];
    for (let k = 0; k < 4; k++) {
      lines[k][at[k]] = dull[k].go(x + (y[k] - sum * 0.5) * keep[k]);
      if (++at[k] === size[k]) at[k] = 0;
    }
    dry = Math.max(dry * 0.9995, Math.abs(b[i]));
    most = Math.max(most, Math.abs(wet[i]));
  }
  let peak = 0;
  for (let i = 0; i < b.length; i++) peak = Math.max(peak, Math.abs(b[i]));
  const g = (v * peak) / (most || 1);
  for (let i = 0; i < b.length; i++) b[i] += wet[i] * g;
}

/**
 * A gunshot in layers: the crack (first milliseconds, bright), the body (a burst that closes quickly from `hi` to `lo`),
 * the bark (`mid`: the resonance that gives a weapon its voice), the thump (a falling sine, felt more than heard), the
 * action (metal cycling behind it) and the echo off the walls. `roar` lets the burst of a blast flutter like fire,
 * `rubble` drops debris after it. `loud` is the level of the loudest 30 ms, so weapons stay in proportion.
 */
export function shot(o) {
  const b = buffer(o.len),
    top = new Filter(2600),
    b1 = new Filter(o.hi),
    b2 = new Filter(o.hi, 0.9),
    [mf, mq, mv] = o.mid,
    mid = new Filter(mf, mq),
    flutter = new Filter(o.roar ? 38 : 20),
    zap = o.zap;
  let ph = 0,
    fm = 0;
  each(b, 0, Math.min(o.len, o.body * 9), (i, t) => {
    if (i % 16 === 0) {
      const f = o.lo + (o.hi - o.lo) * Math.exp(-t * o.sweep);
      b1.tune(f);
      b2.tune(f);
    }
    const n = noise(),
      e = Math.exp(-t / o.body);
    let s = 0;
    if (t < 0.06) {
      top.go(n);
      s = top.high * Math.exp(-t / (o.crackT || 0.004)) * o.crack;
    }
    const soft = b1.go(n);
    mid.go(soft);
    let burst = b2.go(soft) * 2.2 * (o.bodyV ?? 1) + mid.band * mv * 1.2;
    if (o.roar) burst *= 1 + o.roar * Math.min(1, t * 20) * Math.max(-0.9, flutter.go(noise()) * 14);
    return s + burst * e;
  });
  tone(b, 0, o.f0, o.f1, o.drop, o.thump, o.thumpV);
  if (zap)
    each(b, 0, zap[3] * 9, (i, t) => {
      const z = zap[1] + (zap[0] - zap[1]) * Math.exp(-t * zap[2]);
      fm += (z * 1.51) / SR;
      ph += (z * (1 + 0.8 * Math.sin(fm * TAU))) / SR;
      return Math.sin(ph * TAU) * Math.exp(-t / zap[3]) * zap[4];
    });
  for (const [f, d, v, at = 0] of o.metal || []) tone(b, at, f, f, 0, d, v);
  if (o.act) tick(b, o.act[0], 700, 5200, 0.004, o.act[1] * 1.5);
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * o.drive);
  echo(b, o.tail, o.tailV);
  if (o.rubble) grit(b, 0.12, o.len * 0.7, o.rubble[0], 260, 1500, 0.012, o.rubble[1], 1.6);
  const low = new Filter(o.cut || 30);
  for (let i = 0; i < b.length; i++) {
    low.go(b[i]);
    b[i] = low.high;
  }
  return level(b, o.loud, 0.03);
}
/** mechanical click: contact, plate resonances, low knock, once for every [time, volume] in `at` */
export const clack = o =>
  sound(
    o.len || 0.16,
    o.loud,
    b => {
      for (const [at, v] of o.at || [[0, 1]]) {
        tick(b, at, o.hp || 1100, 5600, o.nd || 0.0025, v * 0.9);
        knock(b, at, [...o.f.map((f, i) => [f, (o.d || 0.016) * (1 - i * 0.15), 0.26]), [o.k || 160, 0.022, o.kv ?? 0.5]], v);
      }
    },
    1.3
  );

// ---------- tones written as a formula of time
export function make(len, fn, gain = 1) {
  const b = buffer(len);
  for (let i = 0; i < b.length; i++) {
    const t = i / SR;
    b[i] = fn(t, i) * gain * Math.min(1, (len - t) / 0.02);
  }
  return b;
}
export const ping = (t, f, d, v = 1) => (t < 0 || t > d * 10 ? 0 : Math.sin(t * f * TAU) * Math.exp(-t / d) * v);

// ---------- space
/** a loop without a seam: `fn(b)` fills one second more than needed, which is blended into the start */
export function loop(len, fn) {
  const long = buffer(len + 1),
    b = buffer(len);
  fn(long);
  for (let i = 0; i < b.length; i++) {
    const k = Math.min(1, i / SR);
    b[i] = long[i] * Math.sqrt(k) + (k < 1 ? long[b.length + i] * Math.sqrt(1 - k) : 0);
  }
  return b;
}
/** one channel of the reverb: single reflections that crowd together and lose their treble within a moment */
export function room(rate, len = 1.9) {
  const d = new Float32Array(Math.ceil(rate * len)),
    f1 = new Filter(3600, 0.6, rate),
    f2 = new Filter(3600, 0.6, rate);
  for (let t = among(0.006, 0.012); t < len; t += among(0.2, 1.8) / (120 + 5200 * Math.min(1, t * 5))) d[(t * rate) | 0] = noise() < 0 ? -1 : 1;
  for (let i = 0; i < d.length; i++) {
    const t = i / rate;
    if (i % 32 === 0) {
      const f = 260 + 3400 * Math.exp(-t * 5);
      f1.tune(f);
      f2.tune(f);
    }
    d[i] = f2.go(f1.go(d[i])) * Math.exp(-t / 0.36);
  }
  return d;
}
