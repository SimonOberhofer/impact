// Building blocks for the synthesised sounds. Every sound is a buffer that layers are added to: falling tones, struck
// objects, bursts, air that moves. Two rules keep them clear: treble is never filtered away, it only dies sooner
// than the rest (or everything sounds as if under water), and few layers beat many: crackle on top is only in the way.
export const SR = 44100;
const TAU = 2 * Math.PI;
/** white noise from a dice of its own: the sounds are the same at every start and the match keeps its luck */
let dice = 0x2f6e2b1;
/** starts the dice for one sound by its name, so that a new sound changes nothing about the others */
export const seed = name => void (dice = [...name].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 0x2f6e2b1) || 1);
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
/** two gentle lowpasses in a row, rounder than Filter */
export class Soft {
  a = 0;
  b = 0;
  go(x, f) {
    const k = 1 - Math.exp((-TAU * f) / SR);
    this.a += (x - this.a) * k;
    this.b += (this.a - this.b) * k;
    return this.b;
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
/** a burst of noise between two edges that dies within d; `rough` breaks it up so that it tears instead of hissing */
export function burst(b, at, lo, hi, d, v, rough = 0, attack = 0.0004) {
  const low = new Filter(hi),
    cut = new Filter(lo),
    fade = Math.exp(-1 / (d * SR)),
    jag = new Filter(170, 0.6);
  let e = v;
  each(b, at, d * 8, (i, t) => {
    cut.go(low.go(noise()));
    e *= fade;
    const tear = rough ? 1 + rough * Math.max(-1, jag.go(noise()) * 14) : 1;
    return cut.high * e * tear * Math.min(1, t / attack);
  });
}
/** how loud something is that swells up to `peak` (0 to 1) and falls again */
const swell = (k, peak) => Math.pow(Math.sin((Math.PI / 2) * (k < peak ? k / peak : (1 - k) / (1 - peak))), 2);
/** air around something that swings past: a wide band whose pitch follows `path`, with a finer edge above it */
export function swish(b, at, len, path, v, { peak = 0.5, edge = 0.09 } = {}) {
  const f1 = new Filter(path[0], 0.9),
    f2 = new Filter(path[0], 0.9),
    f3 = new Filter(path[0], 0.8),
    soft = new Filter(path[0], 0.6),
    wave = new Filter(45, 0.6);
  each(b, at, len, (i, t) => {
    const k = t / len;
    if (i % 32 === 0) {
      const x = k * (path.length - 1),
        j = Math.min(path.length - 2, x | 0),
        f = path[j] * Math.pow(path[j + 1] / path[j], x - j);
      f1.tune(f);
      f2.tune(f * 1.7);
      f3.tune(f * 3.4);
      soft.tune(f * 2.6);
    }
    const n = noise(),
      e = swell(k, peak) * (1 + Math.max(-0.7, wave.go(noise()) * 9));
    const x = soft.go(n);
    f1.go(x);
    f2.go(x);
    f3.go(n);
    return (f1.band + f2.band * 0.6 + f3.band * edge * swell(k, peak)) * e * v;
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
  return level(b, Math.pow(10, loud / 20), 0.05);
}
/** scales a buffer so its loudest moment reaches the given level, peaks rounded off, the end faded out */
function level(b, want, window) {
  const w = (window * SR) | 0,
    pw = new Float32Array(b.length),
    f = new Filter(420, 0.5);
  let e = 0,
    max = 0;
  for (let i = 0; i < b.length; i++) {
    f.go(b[i]);
    pw[i] = f.high * f.high;
    e += pw[i];
    if (i >= w) e -= pw[i - w];
    if (e > max) max = e;
  }
  const g = want / Math.sqrt(max / w || 1) / 1.15;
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

/** what walls send back: the shot again, a few times, a little thinner every time and without the bass that would blur it */
function echo(b, decay, v) {
  const dry = b.slice(),
    walls = [0.029, 0.052, 0.083, 0.119, 0.171, 0.238, 0.327, 0.44, 0.58];
  walls.forEach((at, i) => {
    const g = v * Math.exp(-at / decay) * (i % 2 ? -1 : 1);
    if (Math.abs(g) < 0.004) return;
    const low = new Filter(5200 * Math.exp(-at * 4) + 1500, 0.6),
      cut = new Filter(240, 0.6),
      // no wall is flat: three copies close together
      late = [0, among(0.002, 0.005), among(0.006, 0.012)].map(x => ((at + x) * SR) | 0);
    for (let k = late[0]; k < b.length; k++) {
      const x = dry[k - late[0]] + 0.7 * (dry[k - late[1]] || 0) + 0.5 * (dry[k - late[2]] || 0);
      cut.go(low.go(x));
      b[k] += cut.high * g;
    }
  });
}

/**
 * A gunshot in layers: `bands` of noise as [from, to, decay, volume], where the high ones die first, a falling tone for
 * the punch, metal that cycles behind it and the echo off the walls. `rough` makes the bands tear, `rubble` drops debris
 * after a blast. `loud` is the level of the loudest 30 ms in dB as the ear weighs it.
 */
export function shot(o) {
  const b = buffer(o.len),
    zap = o.zap;
  for (const [lo, hi, d, v] of o.bands) burst(b, 0, lo, hi, d, v * 2, d > 0.02 ? (o.rough ?? 0.5) : 0, 0.0001);
  tone(b, 0, ...o.thump);
  if (zap) {
    let ph = 0,
      fm = 0;
    each(b, 0, zap[3] * 9, (i, t) => {
      const z = zap[1] + (zap[0] - zap[1]) * Math.exp(-t * zap[2]);
      fm += (z * 1.51) / SR;
      ph += (z * (1 + 0.8 * Math.sin(fm * TAU))) / SR;
      return Math.sin(ph * TAU) * Math.exp(-t / zap[3]) * zap[4];
    });
  }
  for (const [f, d, v, at = 0] of o.metal || []) tone(b, at, f, f, 0, d, v);
  if (o.act) tick(b, o.act[0], 900, 11000, 0.004, o.act[1] * 1.6);
  for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * o.drive);
  echo(b, o.tail, o.tailV);
  if (o.rubble) grit(b, 0.12, o.len * 0.7, o.rubble[0], 400, 4200, 0.008, o.rubble[1], 1.6);
  const low = new Filter(o.cut || 30);
  for (let i = 0; i < b.length; i++) {
    low.go(b[i]);
    b[i] = low.high;
  }
  return level(b, Math.pow(10, o.loud / 20), 0.03);
}
/** mechanical click: contact, plate resonances, low knock, once for every [time, volume] in `at` */
export const clack = o =>
  sound(
    o.len || 0.16,
    o.loud,
    b => {
      for (const [at, v] of o.at || [[0, 1]]) {
        tick(b, at, o.hp || 1200, 12000, o.nd || 0.0025, v * 1.7);
        knock(b, at, [...o.f.map((f, i) => [f, (o.d || 0.016) * (1 - i * 0.15), 0.26]), [o.k || 160, 0.022, o.kv ?? 0.5]], v);
      }
    },
    1.3
  );

/** one plain mechanical sound: a short contact, two resonances and a knock underneath */
export const click = (loud, f, k = 160, kv = 0.6) =>
  sound(0.14, loud, b => {
    burst(b, 0, 700, 7500, 0.004, 1.2);
    knock(b, 0, [
      [f, 0.014, 0.4],
      [f * 1.73, 0.01, 0.25],
      [k, 0.022, kv]
    ]);
  });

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
/** one channel of the reverb: single reflections that crowd together; the treble goes first, but not at once */
export function room(rate, len = 1.5) {
  const d = new Float32Array(Math.ceil(rate * len)),
    low = new Filter(9000, 0.6, rate),
    cut = new Filter(180, 0.6, rate);
  for (let t = among(0.004, 0.009); t < len; t += among(0.2, 1.8) / (160 + 7000 * Math.min(1, t * 6))) d[(t * rate) | 0] = noise();
  for (let i = 0; i < d.length; i++) {
    const t = i / rate;
    if (i % 32 === 0) low.tune(900 + 8000 * Math.exp(-t * 4.5));
    cut.go(low.go(d[i]));
    d[i] = cut.high * Math.exp(-t / 0.27);
  }
  return d;
}
