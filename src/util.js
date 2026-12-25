import * as THREE from 'three';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
/**
 * Like damp(), but it also sets off softly: o[k] goes to v and keeps its speed in between, without overshooting.
 * For everything the eye follows, where damp() shows a jerk at the start.
 */
export function ease(o, k, v, rate, dt) {
  const V = (o.speed ||= {}),
    w = rate * 1.7,
    d = o[k] - v,
    c = ((V[k] || 0) + w * d) * dt,
    e = Math.exp(-w * dt);
  V[k] = ((V[k] || 0) - w * c) * e;
  return (o[k] = v + (d + c) * e);
}
export const smooth = t => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};
export const rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
/** how many times something happens this frame if it averages x, so effects look the same at any frame rate */
export const times = x => Math.floor(x + Math.random());
/** Work that stops for a moment between its parts is written as a generator, so that a menu can do a bit of it in every picture. This does all of it at once */
export const finish = work => {
  let r;
  do r = work.next();
  while (!r.done);
  return r.value;
};
export const pick = a => a[Math.floor(Math.random() * a.length)];
/** up to n of them in a random order, none of them twice */
export function* drawn(list, n = list.length) {
  const left = [...list];
  for (let i = 0; i < n && i < left.length; i++) {
    const j = i + Math.floor(Math.random() * (left.length - i));
    [left[i], left[j]] = [left[j], left[i]];
    yield left[i];
  }
}
export const angDiff = (a, b) => {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
};
export const dirFrom = (yaw, pitch, out = V()) => out.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Damped spring (semi-implicit, sub-stepped so it stays stable at any frame rate). */
export class Spring {
  constructor(freq = 8, ratio = 0.6) {
    this.f = freq;
    this.z = ratio;
    this.x = 0;
    this.v = 0;
    this.t = 0;
  }
  kick(i) {
    this.v += i;
  }
  /** a kick that makes it swing out by x */
  bump(x) {
    this.v += x / this.swing;
  }
  /** how far a kick of 1 makes it swing */
  get swing() {
    const { f, z } = this,
      a = Math.min(z, 0.99);
    return Math.exp((-a / Math.sqrt(1 - a * a)) * Math.acos(a)) / (f * Math.PI * 2);
  }
  step(dt) {
    const w = this.f * Math.PI * 2,
      n = Math.max(1, Math.ceil(dt * 240)),
      h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (w * w * (this.t - this.x) - 2 * this.z * w * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  reset() {
    this.x = this.v = this.t = 0;
  }
}
export class Spring3 {
  constructor(f, z) {
    this.x = new Spring(f, z);
    this.y = new Spring(f, z);
    this.z = new Spring(f, z);
    this.first = this.x.swing;
    this.gain = 1;
  }
  /** another rhythm; kicks still swing it out as far as before */
  tune(f, z) {
    for (const s of [this.x, this.y, this.z]) Object.assign(s, { f, z });
    this.gain = this.first / this.x.swing;
  }
  kick(x, y, z) {
    this.x.kick(x * this.gain);
    this.y.kick(y * this.gain);
    this.z.kick(z * this.gain);
  }
  step(dt) {
    this.x.step(dt);
    this.y.step(dt);
    this.z.step(dt);
  }
  reset() {
    this.x.reset();
    this.y.reset();
    this.z.reset();
  }
}
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
