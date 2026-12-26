// Weapon animations seen from outside. They are the same clips as in the first person: the hands follow the weapon,
// magazines leave it and come back, pumps and bolts move.
import * as THREE from 'three';
import { drawClip } from '../weapons/moves.js';
import { POCKET, PUT, THROW, clipOf, clipTime, gripAt, heldAt, inHand, litAt, reached, thumbAt, track, Z } from '../weapons/clips.js';
import { carry } from '../weapons/carry.js';
import { cues } from '../weapons/cues.js';
import { trackFingers, trackHand } from '../weapons/hands.js';
import { FEEL } from '../weapons/feel.js';
import { V, ease } from '../util.js';
import { Follow } from '../motion.js';

const D = Math.PI / 180,
  at = V(),
  off = V(),
  turn = new THREE.Quaternion(),
  o = [...Z];
const CHANGE = new Set(['stow', 'draw']);
/** clips that need the weapon in front of the chest instead of at the shoulder */
const WORK = new Set(['reload', 'reloadE', 'rin', 'rshell', 'rout', 'routp', 'inspect']);
const /** a small turn of the chest towards what the hand does */
  CALM = [
    [0, 0],
    [0.3, -0.12],
    [0.75, -0.12],
    [1, 0]
  ],
  /** where the eyes are, from the base of the chest */
  EYES = V(0, 0.53, -0.1),
  /** further down than this only the eyes look, or the hand would have to go into the belly */
  LOW = -0.7,
  E = new THREE.Euler(0, 0, 0, 'YXZ'),
  gaze = new THREE.Quaternion();
/**
 * What the body does while the free hand is busy. The hand itself goes where the clip of the first person has it, in front of the
 * eyes, so a new clip works here without a line. bend: how far the back goes along, below 0 to the front; look: how far the head
 * and the hand with it go down; turn: how far the chest turns.
 * What takes the whole arm has a path of its own: [t, x, y, z] from the base of the chest. The first and the last place are left
 * to the weapon. way: where the arm and the thumb point, without it along the arm with the thumb up
 */
const PLAIN = { look: 0.24, turn: CALM },
  /** something else came up: what the hand still holds goes back to the belt */
  STASH = { cam: [[0, ...POCKET]], back: 1 },
  stash = id => ({ ...PLAIN, c: STASH, held: [id, 0, 2], dur: PUT, t: 0, on: true, ev: [], ei: 0 });
/** changing weapons: down with the old one in this share of the time, and the next one comes up from the same place */
export const STOW = 0.24;
const DOWN = { gun: [[0, ...Z], [1, ...drawClip.gun[0].slice(1), 's']] }, // prettier-ignore
  /** no arm gets to a weapon down there: the free hand lets go, waits in front of the belly and takes hold of the next one on its way up */
  LOOSE = {
    loose: true,
    until: 0.56,
    path: [
      [0, -0.12, 0.14, -0.38],
      [0.3, -0.17, 0.05, -0.33],
      [0.56, -0.1, 0.16, -0.4]
    ],
    turn: [
      [0, 0],
      [1, 0]
    ],
    ev: [],
    ei: 0
  };
const ARM = {
  ammo: {
    bend: [
      [0, 0],
      [0.42, -0.06],
      [0.56, -0.08],
      [1, 0]
    ],
    look: 0.3,
    turn: CALM
  },
  // close to the chest and with the eyes on it: the whole back goes along with the push. Times as in the clip
  plate: {
    bend: [
      [0, 0],
      [0.32, -0.04],
      [0.57, 0.05],
      [0.65, -0.16],
      [0.8, -0.05],
      [1, 0]
    ],
    look: 0.6,
    far: 0.75,
    turn: [
      [0, 0],
      [0.25, -0.1],
      [0.57, -0.02],
      [0.65, -0.2],
      [1, 0]
    ]
  },
  // it points where the eyes look
  strike: {
    look: 0,
    far: 1.35,
    turn: [
      [0, 0],
      [1, -0.3]
    ]
  },
  mark: {
    look: 0,
    far: 1.35,
    turn: [
      [0, -0.3],
      [0.5, -0.3],
      [1, 0]
    ]
  },
  crate: {
    bend: [
      [0, 0],
      [0.5, 0],
      [0.63, 0.12],
      [0.74, -0.18],
      [1, 0]
    ],
    path: [
      [0, -0.2, 0.2, -0.3],
      [0.27, -0.16, 0.4, -0.38, 'o'],
      [0.33, -0.08, 0.28, -0.42, 'i'],
      [0.44, -0.22, 0.46, -0.32, 'o'],
      [0.62, -0.36, 0.66, 0.1],
      [0.72, -0.12, 0.68, -0.48, 'i'],
      [0.8, -0.04, 0.26, -0.52, 'o'],
      [1, -0.1, 0.2, -0.35]
    ],
    turn: [
      [0, 0],
      [0.44, 0.15],
      [0.62, 0.55],
      [0.74, -0.45],
      [1, 0]
    ],
    held: [
      ['flare', 0.08, 0.33],
      ['torch', 0.33, 0.72]
    ]
  },
  sentry: {
    bend: [
      [0, 0],
      [0.26, 0.06],
      [0.5, -0.2],
      [0.65, -0.2],
      [1, 0]
    ],
    look: 0.3,
    path: [
      [0, -0.34, 0.0, -0.1],
      [0.26, -0.28, 0.08, -0.34, 'o'],
      [0.5, -0.14, -0.2, -0.46, 'i'],
      [0.62, -0.14, -0.2, -0.46],
      [1, -0.1, 0.2, -0.35]
    ],
    turn: [
      [0, 0],
      [0.5, -0.35],
      [1, 0]
    ],
    held: ['case', 0.04, 0.5],
    way: [
      [0.1, -0.9, -0.3],
      [1, 0, 0]
    ]
  },
  melee: {
    dur: 0.46,
    path: [
      [0, -0.3, 0.3, -0.2],
      [0.18, -0.42, 0.4, -0.02, 'o'],
      [0.42, 0.12, 0.44, -0.6, 'i'],
      [0.56, 0.2, 0.36, -0.46, 'o'],
      [1, -0.1, 0.2, -0.35]
    ],
    turn: [
      [0, 0],
      [0.18, 0.35],
      [0.42, -0.48],
      [0.6, -0.42],
      [1, 0]
    ]
  },
  melee2: {
    dur: 0.46,
    path: [
      [0, -0.3, 0.3, -0.2],
      [0.18, -0.6, 0.42, -0.1, 'o'],
      [0.42, 0.1, 0.5, -0.5, 'i'],
      [0.56, 0.3, 0.46, -0.36, 'o'],
      [1, -0.1, 0.2, -0.35]
    ],
    turn: [
      [0, 0],
      [0.18, 0.45],
      [0.42, -0.48],
      [0.6, -0.52],
      [1, 0]
    ]
  },
  melee3: {
    dur: 0.46,
    path: [
      [0, -0.3, 0.2, -0.2],
      [0.18, -0.32, 0.02, -0.16, 'o'],
      [0.42, 0.02, 0.6, -0.48, 'i'],
      [0.56, 0.04, 0.72, -0.4, 'o'],
      [1, -0.1, 0.2, -0.35]
    ],
    turn: [
      [0, 0],
      [0.18, 0.3],
      [0.42, -0.4],
      [0.6, -0.45],
      [1, 0]
    ]
  },
  prime: {
    dur: THROW.prime,
    stay: true, // until the throw
    path: [
      [0, -0.2, 0.2, -0.3],
      [0.35, -0.12, 0.36, -0.4],
      [0.62, -0.14, 0.38, -0.4],
      [1, -0.36, 0.64, 0.08]
    ],
    turn: [
      [0, 0],
      [0.55, 0.05],
      [1, 0.5]
    ],
    held: ['t1', 0.2, 2]
  },
  // the whole body throws: the hips turn first, then the chest, then the arm, and it swings through to the other side
  throw: {
    bend: [
      [0, 0.06],
      [0.12, 0.14],
      [0.32, -0.26],
      [0.5, -0.22],
      [1, 0]
    ],
    dur: 0.62,
    path: [
      [0, -0.36, 0.64, 0.08],
      [0.11, -0.38, 0.7, 0.14],
      [0.25, -0.12, 0.7, -0.48, 'i'],
      [0.42, 0.06, 0.2, -0.46, 'o'],
      [0.6, 0.06, 0.04, -0.34],
      [1, -0.1, 0.2, -0.35]
    ],
    turn: [
      [0, 0.5],
      [0.11, 0.6],
      [0.28, -0.46],
      [0.55, -0.46],
      [1, 0]
    ],
    held: ['t1', 0, THROW.release / 0.62]
  },
  super: {
    bend: [
      [0, 0],
      [0.4, 0.16],
      [0.53, -0.45],
      [0.66, -0.4],
      [1, 0]
    ],
    path: [
      [0, -0.3, -0.05, -0.2],
      [0.18, -0.26, 0.8, -0.18, 'o'],
      [0.36, -0.24, 0.86, -0.1],
      [0.43, -0.24, 0.84, 0.0, 'o'],
      [0.53, -0.22, 0.0, -0.52, 'i'],
      [0.64, -0.24, 0.06, -0.5, 'o'],
      [0.76, -0.24, 0.04, -0.48],
      [1, -0.1, 0.2, -0.35]
    ],
    turn: [
      [0, 0],
      [0.2, 0.2],
      [0.55, -0.2],
      [1, 0]
    ],
    held: ['slam', 0.05, 0.54],
    // the handle leans towards the head, or the wrist could not follow over the shoulder
    way: [null, [0.4, 1, 0]]
  },
  boost: {
    bend: [
      [0, 0],
      [0.3, 0.04],
      [0.52, -0.12],
      [1, 0]
    ],
    look: 0.25,
    path: [
      [0, -0.2, 0.2, -0.3],
      [0.32, -0.26, 0.34, -0.36, 'o'],
      [0.5, -0.22, -0.12, -0.2, 'i'],
      [0.64, -0.22, -0.12, -0.2],
      [1, -0.1, 0.2, -0.35]
    ],
    turn: [
      [0, 0],
      [0.5, -0.12],
      [1, 0]
    ],
    held: ['drive', 0.1, 0.68]
  }
};

ARM.plate2 = ARM.plate;
// the other grenade of the loadout and an extra knife move the same way
for (const n of ['prime', 'throw'])
  for (const [i, id] of [
    [2, 't2'],
    [3, 'dagger']
  ])
    ARM[n + i] = { ...ARM[n], held: [id, ...ARM[n].held.slice(1)] };

/** a track of single numbers in the shape track() wants */
const wide = keys => keys.map(([t, v]) => [t, v, 0, 0, 0, 0, 0]);

export class Action {
  /** voice: { lead(weapon, name), hear(weapon, name, volume) } for what the hands do, if anybody listens */
  constructor() {
    this.voice = null;
    this.gun = [...Z]; // offset of the weapon and its turn, like in the clips
    this.lh = { p: V(), q: new THREE.Quaternion(), fingers: [] }; // place, turn and what the fingers do
    this.rh = { p: V(), q: new THREE.Quaternion(), fingers: [] };
    // the free hand and what is in it. q: how it is turned, if the clip says so; one: how far the weapon is left to the other hand
    this.arm = {
      p: V(),
      q: new THREE.Quaternion(),
      own: false,
      on: false, // is the hand away from the weapon? k follows it softly, for the elbow and the fingers
      cut: false, // from this picture on it goes by something else
      k: 0,
      turn: 0,
      held: '',
      way: null,
      fist: false,
      bend: 0,
      look: 0,
      thumb: thumbAt(),
      one: 0
    };
    this.work = 0;
    this.low = 0; // the weapon is down at the hip while another one takes its place
    // the clips say where things go, these give them their weight, see motion.js
    this.heft = new Follow(6, 4.5, 0.6);
    this.reach = new Follow(3, 5.5, 0.62);
    this.body = new Follow(3, 3.6, 0.72); // turn, bend and look: the trunk swings on after the arm
    this.stop();
  }
  stop() {
    this.main = this.fire = this.free = null;
  }
  /** the sounds of a clip that is just beginning */
  begin(id, c, dur) {
    const { voice } = this,
      ev = voice && c?.ev ? cues(c, dur, name => voice.lead(id, name), c.hold && inHand(heldAt(c.hold, 0), this.kit)).filter(e => e[1] === 's') : [];
    return { id, ev, ei: 0 };
  }
  /** what has become due by now */
  hear(r) {
    while (r.ev[r.ei]?.[0] <= r.t) this.voice?.hear(r.id, ...r.ev[r.ei++].slice(2));
  }
  /** the hands are done: whatever has not finished by now is broken off */
  release() {
    if (this.free && !this.free.loose) this.putBy();
    if (this.main && !CHANGE.has(this.main.name) && this.main.t < this.main.dur * 0.8) this.main = null;
  }
  /** the weapon goes down to the hip; dur: how long the whole change takes */
  stow(dur) {
    const { held } = this.arm;
    this.free = held ? stash(held) : { ...LOOSE, dur, t: 0 };
    this.main = { c: DOWN, name: 'stow', t: 0, dur: dur * STOW, ev: [], ei: 0 };
  }
  /** is it down there? */
  stowed(dt) {
    const m = this.main;
    return m?.name !== 'stow' || m.t + dt >= m.dur;
  }
  get busy() {
    return !!this.main;
  }
  /** a clip that is broken off before its end: the thing in the hand does not vanish, it is put away */
  putBy() {
    const { arm, free: f } = this;
    if (!f || f.c === STASH || (!f.stay && f.t > f.dur * 0.75)) return;
    this.free = arm.held ? stash(arm.held) : null;
  }
  play(id, name) {
    this.heft.tune(2.7 + 0.42 * FEEL[id].push[0], 0.58);
    if (name === 'melee') name = ['melee', 'melee2', 'melee3'][(this.punches = (this.punches || 0) + 1) % 3];
    const free = clipOf(id, name),
      on = this.free?.c?.next === name; // the second half of what it is doing
    if (!on && name !== 'fire' && !(name === 'draw' && this.free?.loose)) this.putBy();
    if (ARM[name] || free?.cam) {
      this.free = {
        dur: clipTime(id, name),
        stay: free?.stay,
        held: free?.hold,
        c: free,
        ...(ARM[name] || PLAIN),
        ...this.begin(id, free, ARM[name]?.dur || clipTime(id, name)),
        one: !name.startsWith('melee'),
        on,
        t: 0
      };
      if (!name.startsWith('melee')) this.main = null;
      return;
    }
    const c = clipOf(id, name);
    if (!c) return;
    const dur = clipTime(id, name),
      r = { c, name, t: 0, dur, ...this.begin(id, c, dur) };
    if (name === 'fire') this.fire = r;
    else this.main = r;
    if (name === 'draw' && id !== 'knife') this.free ||= { ...LOOSE, dur, t: 0 };
  }
  /** moves the parts of the weapon m (with its anchors in m.a) and works out where the hands belong */
  step(dt, m, pitch = 0) {
    const g = this.gun,
      P = m.parts;
    g.fill(0);
    if (this.dirty) {
      for (const n in P) {
        P[n].position.copy(P[n].userData.rest);
        P[n].rotation.set(0, 0, 0);
        P[n].visible = n !== 'loader' && n !== 'shell';
      }
      this.dirty = false;
    }
    this.lh.p.copy(m.a.L.p);
    this.lh.q.copy(m.a.L.q);
    this.rh.p.copy(m.a.R.p);
    this.rh.q.copy(m.a.R.q);
    this.lh.fingers = m.a.L.pose;
    this.rh.fingers = m.a.R.pose;
    this.moved = 0; // 1 left, 2 right hand away from its resting place
    for (const key of ['fire', 'main']) {
      const r = this[key];
      if (!r) continue;
      const { c } = r,
        t = Math.min(1, (r.t += dt) / r.dur);
      this.hear(r);
      this.dirty = true;
      if (c.gun) {
        track(c.gun, t, o);
        // made to be seen through the eyes of the player; from outside a reload needs less than that
        const k = !WORK.has(r.name) ? 1 : r.name === 'inspect' ? 0.55 : 0.4;
        for (let i = 0; i < 6; i++) g[i] += o[i] * k;
      }
      for (const n in c.parts) {
        if (!P[n]) continue;
        track(c.parts[n], t, o);
        P[n].position.add(V(o[0], o[1], o[2]));
        P[n].rotation.set(P[n].rotation.x + o[3] * D, P[n].rotation.y + o[4] * D, P[n].rotation.z + o[5] * D);
      }
      for (const n in c.vis) if (P[n]) P[n].visible = !!c.vis[n].findLast(k => t >= k[0])?.[1];
      for (const [keys, h, side] of [
        [c.lh, this.lh, 1],
        [c.rh, this.rh, 2]
      ]) {
        // prettier-ignore
        if (!keys) continue;
        trackHand(m, keys, t, h.p, h.q);
        h.fingers = trackFingers(m, keys, t, h.p, []);
        this.moved |= side;
      }
      // the clip stays on its last picture until the next one or stop() if that comes soon
      if (r.t >= r.dur + (key === 'main' && r.name !== 'draw' ? 0.1 : 0)) this[key] = null;
    }
    // one clip breaks into another: the weapon takes the difference along and loses it bit by bit instead of jumping
    if (this.last !== this.main) this.heft.cut([0, 0, 0, 1, 1, 1]);
    this.last = this.main;
    this.heft.step(g, dt).forEach((v, i) => (g[i] = v));
    ease(this, 'work', this.main && WORK.has(this.main.name) ? 1 : 0, 11, dt);
    ease(this, 'low', CHANGE.has(this.main?.name) && (this.main.name === 'stow' || this.main.t < this.main.dur * 0.5) ? 1 : 0, 14, dt);
    this.stepArm(dt, pitch);
  }
  /** pitch: how far the soldier looks up, beyond what the back does of it */
  stepArm(dt, pitch) {
    const a = this.arm,
      f = this.free;
    a.held = '';
    ease(a, 'one', f?.one && (f.stay || f.t < f.dur * 0.75) ? 1 : 0, 10, dt);
    const swing = (turn, bend, look) => ([a.turn, a.bend, a.look] = this.body.step([turn, bend, look], dt));
    a.cut = this.lately !== f;
    this.lately = f;
    if (!f) {
      a.on = false;
      ease(a, 'k', 0, 14, dt);
      return swing(0, 0, 0);
    }
    const t = f.stay ? Math.min(1, (f.t += dt) / f.dur) : (f.t += dt) / f.dur,
      on = f.stay || t < (f.until ?? (f.path ? 0.8 : (f.c?.back ?? 0.8)));
    this.hear(f);
    a.cut ||= on !== a.on;
    if (t >= 1 && !f.stay) {
      // what it held is back at the belt, and the next weapon is still on its way up
      const m = f.c === STASH && CHANGE.has(this.main?.name) && this.main.id !== 'knife' && this.main,
        dur = m && (m.name === 'stow' ? m.dur / STOW : m.dur);
      this.free = m && m.t < dur * LOOSE.until ? { ...LOOSE, dur, t: m.t } : null;
    }
    a.own = !f.path;
    const from = f.on ? t : reached(t, f.dur);
    if (f.path) {
      track(
        f.path.map(([k, x, y, z, e]) => [k, x, y, z, 0, 0, 0, e]),
        f.held ? from : t,
        o
      );
      at.set(o[0], o[1], o[2]);
    } else {
      track(f.c.cam, f.held ? from : t, o);
      this.before(o, inHand(gripAt(f.held, t), this.kit), Math.max(LOW, pitch - (f.look || 0)), f.far || 1);
      a.q.slerp(turn, !a.on || a.cut ? 1 : 1 - Math.exp(-30 * dt));
    }
    const to = [at.x, at.y, at.z];
    if (a.cut) this.reach.set(to); // the way there is up to the blend of the avatar
    a.on = on;
    a.p.fromArray(this.reach.step(to, dt));
    a.thumb = thumbAt(f.c, t, f.dur);
    swing(track(wide(f.turn), t, o)[0], f.bend ? track(wide(f.bend), t, o)[0] : 0, f.look && t < 0.75 ? f.look : 0);
    a.held = on && (f.on || t * f.dur > 0.16) ? inHand(heldAt(f.held, t), this.kit) : '';
    a.lit = litAt(f.c, t);
    a.way = f.way;
    a.fist = !!f.c?.fist;
    ease(a, 'k', on ? 1 : 0, 26, dt);
  }
  /** from in front of the eyes to the chest: `at` and `turn` of the hand for a key of the first person. far: for a longer arm */
  before([x, y, z, ...r], grip, pitch, far) {
    turn.setFromEuler(E.set(r[0] * D, r[1] * D, r[2] * D));
    at.set(x, y, z * far);
    if (grip) {
      const { hand } = carry(grip);
      at.add(off.copy(hand.p).applyQuaternion(turn));
      turn.multiply(hand.q);
    }
    gaze.setFromEuler(E.set(pitch, 0, 0));
    turn.premultiply(gaze);
    at.applyQuaternion(gaze).add(EYES);
  }
}
