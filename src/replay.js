// Killcam and the best kill of a round. Every machine films the match as it sees it and plays it back through the killer's eyes,
// so nothing extra goes over the wire.
import { V, angDiff, clamp, damp, lerp, smooth, dirFrom, Spring } from './util.js';
import { Avatar } from './avatar.js';
import { BLADE_CLIPS, UNMANNED, WEAPONS, WEAPON_IDS, clipTime } from './weapons/data.js';
import { FOE, FRIEND, chestOf } from './game/player.js';
import { actOf } from './game/acts.js';
import { clipOf } from './weapons/clips.js';
import { eyeHeight } from './physics.js';
import { CLOSE } from './ui/frame.js';
import { medals } from './game/medals.js';
import { worth } from './game/points.js';

const EVERY = 1 / 40, // seconds between two pictures
  LEN = 480, // pictures kept, twelve seconds
  SEATS = 8,
  F = 13, // numbers per player: id + 1, position, velocity, yaw, pitch, crouch, flags, weapon, what the hands do
  ROW = SEATS * F,
  FLAGS = ['grounded', 'sliding', 'sprint', 'ads', 'climb'];
/** seconds before and after the kill */
const KILL = { before: 2.2, after: 0.8, longest: 3.6 },
  BEST = { before: 1.8, after: 0.8, longest: 6.5 };
/** and before a grenade leaves the hand */
const LEAD = 0.7;
/** time slows down towards the last shot and picks up again after it */
const SLOW = { span: 0.4, rate: 0.3 };
const pace = (t, kill) => lerp(1, SLOW.rate, smooth(1 - Math.abs(t - kill) / SLOW.span));
/** seconds a stretch of film takes on the screen */
function runtime(from, to, kill) {
  let n = 0;
  for (let t = from; t < to; t += pace(t, kill) / 120) n++;
  return n / 120;
}
/** the result stands alone for so long before the best kill starts */
export const INTRO = 1.8;
/** from the death to the start of the killcam */
export const CAM_DELAY = 1;
/** how long people are left with the killcam: a grenade is shown from the throw on */
export const camTime = w => CAM_DELAY + runtime(w === 'grenade' ? -KILL.longest : -KILL.before, KILL.after, 0);

export class Replay {
  constructor(ctx) {
    Object.assign(this, ctx); // game, world, fx, sound, vm, cam, R
    this.data = new Float32Array(LEN * ROW);
    this.times = new Float64Array(LEN);
    this.ghosts = new Map();
    this.kick = new Spring(5, 0.6);
    this.clip = null;
    this.reset();
  }
  /** forgets everything, for a new match */
  reset() {
    this.stop();
    this.n = 0;
    this.last = -9;
    this.events = [];
    this.flights = new Map(); // projectile -> its path
    this.chain = new Map(); // when the running multi-kill of a player began
    this.best = this.next = null; // the best kill so far, and one whose last moments are still being filmed
    this.wait = 0;
  }
  /** a replay is on the screen, or about to be */
  get busy() {
    return !!this.clip || this.wait > 0;
  }
  /** a cut is due within the time the lid of the picture needs to fall shut */
  get closing() {
    const c = this.clip,
      d = this.game.local.dead;
    if (c) return (c.to - this.t) / pace(this.t, c.kill) < CLOSE;
    if (this.wait > 0) return this.wait < CLOSE;
    return !!d && !d.cam && !this.game.me?.alive && d.t > CAM_DELAY - CLOSE;
  }

  // ---------- filming
  note(e) {
    const G = this.game,
      at = G.time;
    this.events.push({ at, e });
    if (e.k !== 'kill' || e.b === e.v) return;
    if (!(e.m > 1) || !this.chain.has(e.b)) this.chain.set(e.b, Math.min(at, this.thrown(e, at) + BEST.before - LEAD));
    // somebody falling, an airstrike or a sentry is nothing to look at through the eyes of the killer
    if (e.w === 'fall' || e.w === 'strike' || UNMANNED.includes(e.w) || e.gh) return;
    const score = worth(e);
    if (score < Math.max(this.best?.score ?? 0, this.next?.score ?? 0)) return;
    this.next = { score, e, kill: at, from: Math.max(this.chain.get(e.b) - BEST.before, at - BEST.longest), to: at + BEST.after };
  }
  film() {
    const G = this.game,
      t = G.time;
    if (t - this.last < EVERY - 0.002) return;
    this.last = t;
    const i = this.n++ % LEN,
      D = this.data;
    this.times[i] = t;
    let o = i * ROW;
    D.fill(0, o, o + ROW);
    for (const p of G.players.values()) {
      if (!p.alive) continue;
      const s = p.s;
      D[o] = p.id + 1;
      s.p.toArray(D, o + 1);
      s.v.toArray(D, o + 4);
      D[o + 7] = angDiff(0, s.yaw);
      D[o + 8] = s.pitch;
      D[o + 9] = s.crouch;
      D[o + 10] = FLAGS.reduce((f, k, b) => f | (s[k] ? 1 << b : 0), 0);
      D[o + 11] = WEAPON_IDS.indexOf(s.weapon);
      D[o + 12] = s.act;
      if ((o += F) >= (i + 1) * ROW) break;
    }
    for (const q of G.projs) {
      if (!this.flights.has(q)) this.flights.set(q, { ty: q.ty, by: q.id, path: [] });
      this.flights.get(q).path.push([t, q.p.clone()]);
    }
    if (this.n % 40 === 0) this.forget(t - LEN * EVERY);
    if (this.next && t >= this.next.to) this.keep();
  }
  /** when the grenade of this kill left the hand, Infinity for every other weapon */
  thrown(e, kill) {
    let at = Infinity;
    if (e.w === 'grenade')
      for (const f of this.flights.values()) if (f.ty === 'g' && f.by === e.b && Math.abs(f.path.at(-1)[0] - kill) < 0.3) at = f.path[0][0];
    return at;
  }
  forget(t) {
    const i = this.events.findIndex(x => x.at >= t);
    this.events.splice(0, i < 0 ? this.events.length : i);
    for (const [q, f] of this.flights) if (f.path.at(-1)[0] < t) this.flights.delete(q);
  }
  keep() {
    this.best = this.cut(this.next) || this.best;
    this.next = null;
  }
  /** copies a stretch out of the film; null if the killer is not in it */
  cut({ e, from, to, kill, score = 0 }) {
    const at = [];
    for (let i = Math.max(0, this.n - LEN); i < this.n; i++) {
      const t = this.times[i % LEN];
      if (t >= from - EVERY && t <= to + EVERY) at.push(i % LEN);
    }
    const data = new Float32Array(at.length * ROW),
      who = new Map(),
      G = this.game;
    at.forEach((i, k) => data.set(this.data.subarray(i * ROW, (i + 1) * ROW), k * ROW));
    for (const p of G.players.values()) who.set(p.id, { name: p.name, color: p.color, team: p.team });
    const clip = {
      e,
      by: e.b,
      from,
      to,
      kill,
      score,
      data,
      who,
      times: at.map(i => this.times[i]),
      events: this.events.filter(x => x.at >= from && x.at <= to),
      flights: [...this.flights.values()].filter(f => f.path.at(-1)[0] >= from && f.path[0][0] <= to),
      lag: this.lag(e.b)
    };
    return at.length > 8 && who.has(e.b) && this.at(clip, e.b, kill - 0.3, state()) ? clip : null;
  }
  /** the killer saw me where I was a moment earlier: one way there, one way back, and the smoothing on both sides */
  lag(by) {
    const G = this.game,
      p = G.players.get(by);
    if (!p || by === G.myId || (G.isHost && p.bot)) return 0;
    return clamp((2 * (p.dl || 0) + G.net.rtt(G.isHost ? by : (G.hostId ?? 0))) / 1000, 0, 0.4);
  }

  // ---------- starting and stopping
  /** shows how I died; false if there is nothing to show */
  killcam(e, kill) {
    const first = this.times[Math.max(0, this.n - LEN) % LEN],
      from = Math.max(Math.min(kill - KILL.before, this.thrown(e, kill) - LEAD), kill - KILL.longest, first),
      clip = this.cut({ e, kill, from, to: kill + KILL.after });
    if (clip) this.play(clip);
    return !!clip;
  }
  /** seconds the best kill of this round takes with everything around it, 0 without one */
  get finaleTime() {
    const c = this.next || this.best;
    return c ? INTRO + runtime(c.from, c.to, c.kill) : 0;
  }
  /** the match is over: the best kill follows after the result has been read */
  finale() {
    this.stop();
    if (this.finaleTime) this.wait = INTRO;
  }
  play(clip) {
    this.stop();
    this.clip = clip;
    this.t = clip.from;
    this.age = this.ei = 0;
    this.eye = {
      id: null,
      ads: 0,
      scoped: 0,
      bloom: 0,
      loose: 1,
      heat: 0,
      charge: 0,
      range: 99,
      rec: [0, 0],
      aim: null,
      mv: { vel: V(), grounded: true },
      vm: this.vm,
      it: { mag: 3, res: 1 },
      s: state(),
      act: 0,
      roll: 0,
      wide: 0,
      sun: 1
    };
    this.kick.reset();
    this.meshes = [];
    this.vmEvent = this.vm.onEvent;
    this.vm.onEvent = () => {}; // a punch in the film hits nobody
    this.fx.mute = this.sound.mute = true;
    const G = this.game,
      best = clip === this.best;
    this.game.ui.replay({ best, name: clip.who.get(clip.by).name, weapon: clip.e.w, medals: medals(clip.e).map(m => m[0]) });
    for (const [id, w] of clip.who) {
      if (id === clip.by) continue;
      if (!this.ghosts.has(id)) this.ghosts.set(id, { av: new Avatar(this.world.scene, w.color), s: state() });
      const p = { ...w, id };
      this.ghosts.get(id).av.setColor(G.colorOf(p), G.enemy(clip.who.get(clip.by), p) ? FOE : FRIEND);
      this.ghosts.get(id).av.revive();
    }
  }
  stop() {
    this.wait = 0;
    if (!this.clip) return;
    this.clip = null;
    this.fx.mute = this.sound.mute = false;
    this.vm.onEvent = this.vmEvent;
    for (const g of this.ghosts.values()) g.av.g.visible = false;
    for (const m of this.meshes) this.world.scene.remove(m);
    for (const q of this.game.projs) q.m.visible = true;
    this.R.final.u.scope.value = 0;
    this.game.local.unwatch();
    this.game.ui.replay(null);
  }

  // ---------- playing
  /** one step of the replay; true while it holds the camera */
  step(dt, skip) {
    if (this.wait > 0 && (this.wait -= dt) <= 0) {
      if (this.next) this.keep();
      if (this.best) this.play(this.best);
    }
    const c = this.clip;
    if (!c) return false;
    this.age += dt;
    const step = dt * pace(this.t, c.kill);
    this.t += step;
    if (this.t >= c.to || skip) {
      this.stop();
      return false;
    }
    // the live match goes on unseen
    for (const p of this.game.players.values()) if (p.av) p.av.g.visible = false;
    for (const q of this.game.projs) q.m.visible = false;
    this.fx.mute = this.sound.mute = false;
    while (this.ei < c.events.length && c.events[this.ei].at <= this.t) this.happen(c.events[this.ei++].e);
    for (const [id, g] of this.ghosts) {
      if (!c.who.has(id) || id === c.by) {
        g.av.g.visible = false;
        continue;
      }
      const there = this.at(c, id, this.t - (id === this.game.myId ? c.lag : 0), g.s);
      // whoever is in pieces stays that way until the next life
      if (there && g.av.debris && g.av.debris.t > 0.6) g.av.revive();
      g.av.update(step, g.s, there);
    }
    this.fly(c);
    this.look(step);
    this.fx.mute = this.sound.mute = true;
    return true;
  }
  /** fills s with the state of a player at a time; false if there was nobody */
  at({ times, data }, id, t, s) {
    let i = times.length - 2;
    while (i > 0 && times[i] > t) i--;
    const seat = j => {
      for (let o = j * ROW; o < (j + 1) * ROW; o += F) if (data[o] === id + 1) return o;
      return -1;
    };
    let a = seat(i),
      b = seat(i + 1);
    if (a < 0) return false;
    // no gliding from the place of death to the next spawn
    if (b < 0 || Math.hypot(data[a + 1] - data[b + 1], data[a + 2] - data[b + 2], data[a + 3] - data[b + 3]) > 4) b = a;
    const k = clamp((t - times[i]) / (times[i + 1] - times[i] || 1), 0, 1),
      f = n => lerp(data[a + n], data[b + n], k);
    s.p.set(f(1), f(2), f(3));
    s.v.set(f(4), f(5), f(6));
    s.yaw = data[a + 7] + angDiff(data[a + 7], data[b + 7]) * k;
    s.pitch = f(8);
    s.crouch = f(9);
    FLAGS.forEach((n, bit) => (s[n] = !!(data[a + 10] & (1 << bit))));
    s.weapon = WEAPON_IDS[data[a + 11]] || s.weapon;
    s.act = data[a + 12];
    return true;
  }
  /** the same, averaged over a few pictures around t: no jitter, and as the film knows the future, no lag either.
   *  Around the kill it narrows down to what really was, or a quick flick would seem to miss */
  steady(c, id, t, s) {
    if (!this.at(c, id, t, s)) return false;
    const q = (this.probe ||= state()),
      p = s.p.clone();
    let n = 1,
      yaw = 0,
      { pitch, crouch } = s;
    const wide = 0.025 * clamp(Math.abs(t - c.kill) / 0.25, 0, 1);
    for (const d of [-3, -2, -1, 1, 2, 3]) {
      if (!this.at(c, id, t + d * wide, q) || q.p.distanceTo(s.p) > 2) continue;
      n++;
      p.add(q.p);
      yaw += angDiff(s.yaw, q.yaw);
      pitch += q.pitch;
      crouch += q.crouch;
    }
    s.p.copy(p.divideScalar(n));
    s.yaw += yaw / n;
    s.pitch = pitch / n;
    s.crouch = crouch / n;
    return true;
  }
  happen(e) {
    const { fx, sound, vm, game: G, eye: E } = this,
      by = this.clip.by,
      g = this.ghosts.get(e.id);
    if (e.k === 'fire') {
      if (e.id !== by) {
        if (!g?.av.g.visible) return;
        g.av.shoot();
        return G.shotFx(g.av.debris ? chestOf(g.s) : g.av.muzzle(), e);
      }
      const w = WEAPONS[e.w];
      if (E.id !== e.w) this.hold(e.w);
      vm.fire();
      this.kick.kick(w.kick[0] * 0.35);
      E.rec[0] += w.kick[0] * 0.012;
      G.shotFx(E.scoped > 0.5 ? this.cam.position.clone().addScaledVector(dirFrom(E.s.yaw, E.s.pitch), 0.8) : vm.muzzleWorld(this.cam), e);
    } else if (e.k === 'boom') G.boomLook(V(...e.p), e.ty);
    else if (e.k === 'slap') {
      if (e.id !== by) g?.av.punch(e.s);
      else {
        if (e.s && E.id !== 'knife') this.hold('knife');
        vm.play(BLADE_CLIPS[e.s] || 'melee');
      }
    } else if (e.k === 'dmg') {
      const v = this.ghosts.get(e.t);
      if (!v) return;
      const dir = V(...e.q),
        sh = e.sh > 0;
      v.av.hit(sh, e.c, dir, e.d);
      fx.blood(chestOf(v.s), dir, e.c, sh);
      if (e.b === by) {
        G.local.hud.mark(e.c ? 'crit' : sh ? 'shield' : 'body', clamp(e.d / 90, 0.25, 1));
        sound.play(e.c ? 'crit' : sh ? 'shieldhit' : 'hit', { vol: 0.45, wet: 0 });
      }
    } else if (e.k === 'kill') {
      const v = this.ghosts.get(e.v);
      if (!v) return;
      G.fallApart(v.av, v.s, this.clip.who.get(e.v), e);
      if (e.b !== by) return;
      G.local.hud.mark(e.c ? 'killc' : 'kill');
      sound.play(e.c ? 'critkill' : 'kill', { vol: 0.8, wet: 0.1 });
    }
  }
  hold(id, quiet) {
    this.eye.id = id;
    this.eye.w = WEAPONS[id];
    this.eye.ads = 0;
    this.vm.set(id, quiet);
  }
  /** reloads and throws of the killer, as long as they took */
  hands(act) {
    const E = this.eye,
      w = E.w,
      name = actOf(act);
    E.act = act;
    if (!clipOf(E.id, name)) return; // free hands, or something that has no picture of its own
    this.vm.play(name, clipTime(w, name));
  }
  /** the camera in the head of the killer, with the weapon in front of it */
  look(dt) {
    const { eye: E, cam, vm, clip: c } = this,
      s = E.s,
      yaw = s.yaw,
      pitch = s.pitch,
      u = this.R.final.u;
    this.steady(c, c.by, this.t, s); // dead in the meantime: the view stays where it was
    if (E.id === null) Object.assign(E, { dy: 0, dp: 0, act: s.act });
    else Object.assign(E, { dy: angDiff(yaw, s.yaw), dp: s.pitch - pitch });
    if (E.id !== s.weapon) this.hold(s.weapon, E.id === null);
    if (E.act !== s.act) this.hands(s.act);
    const w = E.w;
    E.ads = clamp(E.ads + ((s.ads ? 1 : -1.25) * dt) / w.ads, 0, 1);
    E.scoped = w.scoped ? smooth((E.ads - 0.72) / 0.22) : 0;
    E.rec[0] = damp(E.rec[0], 0, 8, dt);
    E.mv.vel.copy(s.v);
    E.mv.grounded = s.grounded;
    const v = this.ghosts.get(c.e.v);
    E.range = v ? v.s.p.distanceTo(s.p) : 99;
    u.scope.value = E.scoped;
    u.dark.value = w.fullScope ? 1 : 0.9;
    u.sw.value.set(0, 0);
    this.kick.step(dt);
    cam.position.copy(s.p);
    cam.position.y += eyeHeight(s.crouch);
    // leaning, bobbing and the wider view of a sprint, as in the match
    const sin = Math.sin(s.yaw),
      cos = Math.cos(s.yaw),
      side = s.v.x * cos - s.v.z * sin,
      bob = vm.bobA * (1 - E.ads) * 0.0035;
    E.roll = damp(E.roll, clamp(-side * 0.0022, -0.02, 0.02) + (s.sliding ? 0.045 : 0), 9, dt);
    E.wide = damp(E.wide, s.sprint ? 1 : s.sliding ? 1.4 : 0, 8, dt);
    cam.rotation.set(
      clamp(s.pitch + this.kick.x * 0.02 + Math.cos(vm.phase * 2) * bob * 0.5, -1.55, 1.55),
      s.yaw,
      E.roll + Math.sin(vm.phase) * bob,
      'YXZ'
    );
    this.R.setFov(lerp(1, w.zoom, smooth(E.ads)) / (1 + 0.07 * E.wide * (1 - E.ads)));
    cam.updateMatrixWorld();
    this.sound.listener(cam.position, dirFrom(s.yaw, 0));
    const rate = 1.1 / Math.max(dt, 0.004);
    vm.update(dt, {
      ads: E.ads,
      speed: Math.hypot(s.v.x, s.v.z),
      vx: side,
      vy: s.v.y,
      vz: s.v.x * sin + s.v.z * cos,
      grounded: s.grounded,
      sprint: s.sprint,
      sliding: s.sliding,
      climb: s.climb,
      dx: clamp(E.dy * rate, -8, 8),
      dy: clamp(E.dp * rate, -8, 8),
      sun: 1,
      sunDir: this.world.sun,
      over: 0,
      mag: 1,
      trigger: false,
      charge: 0,
      hidden: E.scoped > 0.3
    });
  }
  /** grenades and rockets along the paths they took */
  fly(c) {
    c.flights.forEach((f, i) => {
      const L = f.path,
        m = (this.meshes[i] ||= this.game.projMesh[f.ty].clone());
      this.world.scene.add(m);
      m.visible = this.t >= L[0][0] && this.t <= L.at(-1)[0];
      if (!m.visible) return;
      const k = L.findIndex(q => q[0] >= this.t),
        [t1, b] = L[k],
        [t0, a] = L[Math.max(0, k - 1)];
      m.position.lerpVectors(a, b, t1 > t0 ? (this.t - t0) / (t1 - t0) : 1);
      if (f.ty === 'g') m.rotation.set(this.t * 9, this.t * 5, 0);
      else if (t1 > t0) m.lookAt(m.position.clone().sub(b).add(a));
    });
  }
}
const state = () => ({
  p: V(),
  v: V(),
  yaw: 0,
  pitch: 0,
  grounded: true,
  sliding: false,
  sprint: false,
  ads: false,
  crouch: 0,
  act: 0,
  weapon: WEAPON_IDS[0]
});
