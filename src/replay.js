// Killcam, and after the match the kill that ended it and the best one of all. Every machine films the match as it sees it and plays it back through the killer's eyes,
// so nothing extra goes over the wire.
import { V, angDiff, clamp, damp, lerp, smooth, dirFrom, Spring } from './util.js';
import { Avatar } from './avatar.js';
import { AREAS, BLADE_CLIPS, BLAST, HEAVY, LAUNCHER, PUNCH, QUICK, UNMANNED, WEAPONS, WEAPON_IDS } from './weapons/data.js';
import { FEEL } from './weapons/feel.js';
import { SEATS, chestOf, headOf, raySeg, spotOf } from './game/player.js';
import { actOf } from './game/acts.js';
import { clipOf, clipTime } from './weapons/clips.js';
import { FlightCam, along, flies, flightOf, plan } from './flightcam.js';
import { eyeHeight } from './physics.js';
import { paint, planOf } from './weapons/screens.js';
import { CLOSE } from './ui/frame.js';
import { multi, skill } from './game/medals.js';
import { projMesh, tumble } from './game/projectiles.js';
import { show } from './game/points.js';

const EVERY = 1 / 40, // seconds between two pictures
  LEN = 520, // pictures kept, thirteen seconds
  F = 15, // numbers per player: id + 1, position, velocity, yaw, pitch, crouch, flags, weapon, what the hands do, health, shield
  ROW = SEATS * F,
  FLAGS = ['grounded', 'sliding', 'sprint', 'ads'];
/** seconds before and after the kill */
const KILL = { before: 2.2, after: 0.8, longest: 3.6 },
  BEST = { before: 1.8, after: 0.8, longest: 8, gap: 4.2 }, // gap: between two kills that belong together
  FINAL = { before: 3.5, after: 0.8, longest: 5 }; // how the last fight of a match came about
/** seconds for which a blast leaves something behind */
const burnt = e => (e.k === 'boom' && AREAS[BLAST[e.ty]?.leaves]?.dur) || 0;
/** and before something leaves the hand or the barrel */
const LEAD = 0.9;
/** so much of the film is gone through unseen before it starts: a reload or a raised sight is then already on its way */
const UNSEEN = 3;
const HUSH = { handle() {}, lead: () => 0 };
/** longest pause between two bolts of the same pull of a trigger */
const BOLTS = 0.3;
/** time slows down towards the last shot and picks up again after it, and in the best kills a little at every one before that */
const SLOW = {
  cam: { last: { span: 0.4, rate: 0.3 } },
  final: { last: { span: 0.75, rate: 0.2 } },
  best: { last: { span: 0.6, rate: 0.22 }, each: { span: 0.22, rate: 0.5 } }
};
const slowed = (kind, times) => times.map((at, i) => ({ at, ...(i === times.length - 1 ? SLOW[kind].last : SLOW[kind].each) })).filter(s => s.span);
/** Bullets bend a little towards their target, so the aim of others is up to half a metre off when they hit. In the film it goes
 *  there: seconds it takes for that, how far beside the hit is good enough, and what is too far to be the aim at all (radians) */
const DRAWN = { time: 0.3, near: 0.1, most: 0.25 };
/** `slowdown`: seconds until its bass has sunk to nothing, how long before time slows down it begins, and the slowest it may be played */
const SINK = { time: 1.4, early: 0.25, least: 0.78 };
/** how loud the music is under the best kill: while the killer is introduced, in the film, and when time almost stands still */
const BACKING = { hero: 0.85, film: 0.5, slow: 0.28 };
const pace = (t, slow) => Math.min(...slow.map(s => lerp(1, s.rate, smooth(1 - Math.abs(t - s.at) / s.span))));
/** seconds a stretch of film takes on the screen */
function runtime(from, to, slow) {
  let n = 0;
  for (let t = from; t < to; t += pace(t, slow) / 120) n++;
  return n / 120;
}
/** the result stands alone for so long before the films start */
const INTRO = 1.8;
/**
 * The best kill first shows who did it, from outside. They stand there with the weapon low, turn towards the camera, raise it, and then time
 * stands almost still. The camera comes round them quickly and from further away, and drifts on from there.
 * time: seconds; far: metres to the camera, and so many more at the start; round: how far it comes round, and how far it drifts (radians);
 * turn: how far they look past the camera, at first and at last; up, aim: seconds until the weapon comes up and goes on to the eye, before it
 * has stopped at the hip, or it would be two movements; slow: from when to when time slows down, and to what, which is when they settle;
 * breath: how fast everybody else still moves;
 * from: the places it may look from, straight ahead being 0
 */
const HERO = {
  time: 3.4,
  far: 2.5,
  out: 0.7,
  round: [0.75, 0.16],
  turn: [1.5, 0.4],
  up: 0.45,
  aim: 0.85,
  slow: [1.25, 2.2, 0.1],
  breath: 0.12,
  from: [0.55, -0.55, 0.9, -0.9, 0.2, 1.5, -1.5, 2.3, -2.3, 3.1]
};
/** from the death to the start of the killcam */
export const CAM_DELAY = 1;
/** how long people are left with the killcam: whatever flies is shown from the start on */
export const camTime = w => CAM_DELAY + runtime(flies(w) ? -KILL.longest : -KILL.before, KILL.after, slowed('cam', [0]));

export class Replay {
  constructor(ctx) {
    Object.assign(this, ctx); // game, world, fx, sound, vm, cam, R
    this.data = new Float32Array(LEN * ROW);
    this.times = new Float64Array(LEN);
    this.ghosts = new Map();
    this.kick = new Spring(5, 0.6);
    this.punch = new Spring(5, 0.7);
    this.twist = new Spring(4.4, 0.42);
    this.flight = new FlightCam();
    this.clip = null;
    this.hero = 0; // seconds left of the look at the killer
    this.reel = []; // films still to come
    this.reset();
  }
  /** forgets everything, for a new match */
  reset() {
    this.stop();
    this.n = 0;
    this.last = -9;
    this.events = [];
    this.flights = new Map(); // projectile -> its path
    this.runs = new Map(); // player -> the kills of this life that came in quick succession
    this.best = this.next = null; // the best kill so far, and one whose last moments are still being filmed
    this.final = null; // the latest kill, in case it ends the match
  }
  /** a replay is on the screen, or about to be */
  get busy() {
    return !!this.clip || this.wait > 0 || !!this.reel.length;
  }
  /** the camera is not in the eyes of the killer at the moment */
  get outside() {
    return this.hero > 0 || !!this.ride;
  }
  /** how close the film is to the last shot, 0 to 1 */
  get grip() {
    const s = this.clip?.slow.at(-1);
    return s ? smooth(1 - Math.abs(this.t - s.at) / s.span) : 0;
  }
  /** how loud the music goes along with the film, 0 for none */
  get backing() {
    if (this.clip?.kind !== 'best') return 0;
    return this.hero > 0 ? BACKING.hero : lerp(BACKING.film, BACKING.slow, this.grip);
  }
  /** a cut is due within the time the lid of the picture needs to fall shut */
  get closing() {
    const c = this.clip,
      d = this.game.local.dead;
    if (this.hero > 0) return this.hero < CLOSE;
    if (c) return (c.to - this.t) / pace(this.t, c.slow) < CLOSE;
    if (this.wait > 0) return this.wait < CLOSE;
    return !!d && !d.cam && !this.game.me?.alive && d.t > CAM_DELAY - CLOSE;
  }

  // ---------- filming
  note(e) {
    const G = this.game,
      at = G.time;
    this.events.push({ at, e });
    if (e.k === 'kill') this.rate(e, at);
  }
  /** is this the best that anybody has done so far? All kills in quick succession count together, each with what it has to show */
  rate(e, at) {
    this.final = null;
    this.runs.delete(e.v);
    if (e.b === e.v || (e.gh && !flies(e.w)) || UNMANNED.includes(e.w)) return; // nobody sees through the eyes of a sentry, or of the dead
    const old = this.runs.get(e.b) || [],
      run = at - old.at(-1)?.at < BEST.gap ? old.filter(k => at - k.at < BEST.longest - BEST.before) : [];
    const thrown = this.thrown(e, at);
    run.push({ e, at, from: Math.min(at, thrown + BEST.before - LEAD) });
    this.runs.set(e.b, run);
    // somebody falling or an airstrike is nothing to end on, seen through the eyes of the killer
    if (e.w === 'fall' || e.w === 'strike') return;
    this.final = { kind: 'final', e, kill: at, from: Math.max(Math.min(at - FINAL.before, thrown - LEAD), at - FINAL.longest), to: at + FINAL.after };
    const score = run.reduce((n, k) => n + show(k.e), 0);
    if (score < Math.max(this.best?.score ?? 0, this.next?.score ?? 0)) return;
    this.next = {
      kind: 'best',
      score,
      e,
      run: run.map(k => k.e),
      kills: run,
      kill: at,
      from: Math.max(run[0].from - BEST.before, at - BEST.longest),
      to: at + BEST.after
    };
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
      D[o + 13] = p.hp;
      D[o + 14] = p.sh;
      if ((o += F) >= (i + 1) * ROW) break;
    }
    for (const q of G.projs) {
      if (!this.flights.has(q)) this.flights.set(q, { ty: q.ty, by: q.id, path: [] });
      this.flights.get(q).path.push([t, q.p.clone()]);
    }
    if (this.n % 40 === 0) this.forget(t - LEN * EVERY);
    if (this.next && t >= this.next.to + 0.2) this.keep(); // others arrive a little late
  }
  /** when that which killed left the hand or the barrel, Infinity for everything that does not fly */
  thrown(e, kill) {
    return flightOf(this.flights.values(), e, kill)?.path[0][0] ?? Infinity;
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
  cut({ kind = 'cam', e, from, to, kill, score = 0, run = [e], kills = [{ e, at: kill }] }) {
    const at = [];
    for (let i = Math.max(0, this.n - LEN); i < this.n; i++) {
      const t = this.times[i % LEN];
      if (t >= from - UNSEEN && t <= to + 0.3) at.push(i % LEN);
    }
    const data = new Float32Array(at.length * ROW),
      who = new Map(),
      G = this.game;
    at.forEach((i, k) => data.set(this.data.subarray(i * ROW, (i + 1) * ROW), k * ROW));
    for (const p of G.players.values())
      who.set(p.id, { name: p.name, color: p.color, team: p.team, bot: p.bot, big: p.s.big, traits: p.traits, ...p.kit });
    const clip = {
      kind,
      e,
      by: e.b,
      run,
      from,
      to,
      kill,
      score,
      data,
      who,
      times: at.map(i => this.times[i]),
      // fire and smoke from before are still there
      events: this.events.filter(x => x.at >= from - Math.max(UNSEEN, burnt(x.e)) && x.at <= to),
      flights: [...this.flights.values()].filter(f => f.path.at(-1)[0] >= from && f.path[0][0] <= to).map(f => this.landed(f)),
      ...this.lag(e.b)
    };
    clip.rides = plan(kills.filter(k => k.at >= from).map(k => ({ at: k.at, v: k.e.v, f: this.fatal(clip, k) })));
    // whoever is dead by the time their grenade goes off was alive when they threw it
    const seen = Math.min(kill - 0.3, clip.rides.at(-1)?.from ?? Infinity);
    if (at.length <= 8 || !who.has(e.b) || !this.at(clip, e.b, seen, state())) return null;
    clip.start = this.since(clip, seen);
    clip.from = Math.max(from, clip.start);
    clip.slow = slowed(
      kind,
      kills.map(k => k.at)
    );
    const by = clip.events.filter(x => x.e.b === e.b || x.e.id === e.b);
    // when the trigger of a weapon that charges was let go: its bolts leave one after the other
    clip.pulls = by.filter(x => x.e.k === 'fire' && WEAPONS[x.e.w].charge).map(x => x.at);
    clip.pulls = clip.pulls.filter((t, i) => !(t - clip.pulls[i - 1] < BOLTS));
    // the moments in which the aim has to be exact
    clip.exact = by
      .filter(({ e: x }) => x.k === 'kill' || x.k === 'proj' || (x.k === 'fire' && !['auto', 'beam'].includes(WEAPONS[x.w].mode)))
      .map(x => x.at);
    clip.drawn = e.b === G.myId ? [] : this.drawn(clip, by);
    return clip;
  }
  /** a flight up to the very place where it went off: at the last picture before that, a rocket is still a metre away */
  landed(f) {
    const [end, p] = f.path.at(-1),
      boom = this.events.find(
        ({ at, e }) => e.k === 'boom' && e.id === f.by && e.ty === f.ty && at >= end && at < end + 0.1 && p.distanceTo(V(...e.p)) < 6
      );
    return { ...f, path: boom ? [...f.path, [boom.at + 0.001, V(...boom.e.p)]] : f.path };
  }
  /** the flight in a clip that ended in a kill, or null */
  fatal(clip, { e, at }) {
    const s = state();
    return flightOf(clip.flights, e, at, this.at(clip, e.v, at - 0.05, s) && s.p);
  }
  /** by how much the aim has to move at every hit of the killer so that it is on whoever is hit: { at, yaw, pitch } */
  drawn(c, by) {
    const s = state(),
      v = state(),
      L = [];
    for (const { at, e } of by) {
      if (e.k !== 'dmg' || !e.p || !this.steady(c, c.by, at + c.late, s, at)) continue; // measured on the smoothed view, that is the one on screen
      if (!this.at(c, e.t, at - 0.001 - (e.t === this.game.myId ? c.lag : 0), v)) continue;
      const way = spotOf(v, e.p).sub(s.p);
      way.y -= eyeHeight(s.crouch);
      const yaw = angDiff(s.yaw, Math.atan2(-way.x, -way.z)),
        pitch = Math.atan2(way.y, Math.hypot(way.x, way.z)) - s.pitch,
        off = Math.hypot(yaw, pitch),
        k = clamp(1 - DRAWN.near / (off * way.length() || 1), 0, 1);
      if (off < DRAWN.most) L.push({ at, yaw: yaw * k, pitch: pitch * k });
    }
    return L;
  }
  /** the same between the hits: from one to the next, and out of nothing before and after them */
  draw({ drawn }, t, s) {
    const i = drawn.findIndex(h => h.at >= t),
      b = drawn[i],
      a = i < 0 ? drawn.at(-1) : drawn[i - 1],
      ka = a ? smooth(1 - (t - a.at) / (b ? Math.min(DRAWN.time, b.at - a.at) : DRAWN.time)) : 0,
      kb = b ? smooth(1 - (b.at - t) / (a ? Math.min(DRAWN.time, b.at - a.at) : DRAWN.time)) : 0;
    s.yaw += (a?.yaw || 0) * ka + (b?.yaw || 0) * kb;
    s.pitch += (a?.pitch || 0) * ka + (b?.pitch || 0) * kb;
  }
  /** since when the killer has been alive without a break */
  since(c, kill) {
    const a = state(),
      b = state();
    let i = c.times.findIndex(t => t >= kill);
    this.at(c, c.by, c.times[i], a);
    while (i > 0 && this.at(c, c.by, c.times[i - 1], b) && a.p.distanceTo(b.p) < 4) (i--, a.p.copy(b.p));
    return c.times[i];
  }
  /** Everybody else arrives here a little late (`late`), while shots and kills are known at once. And the killer saw me where I
   *  was a moment earlier (`lag`): one way there, one way back, and the smoothing over there */
  lag(by) {
    const G = this.game,
      p = G.players.get(by);
    if (!p || by === G.myId || (G.isHost && p.bot)) return { late: 0, lag: 0 };
    const late = Math.min(0.2, (p.dl || 0) / 1000);
    return { late, lag: Math.min(0.4, late + G.net.rtt(G.isHost ? by : (G.hostId ?? 0)) / 1000) };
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
  /** what is shown after the match: the kill that ended it, if one did and the best one is not the same, and the best */
  programme(byKill) {
    const best = this.next || this.best,
      last = byKill && this.final;
    // a best kill that is the last one as well shows as much of what led up to it
    if (last && this.next?.kill === last.kill) this.next.from = Math.min(this.next.from, last.from);
    return [last && last.kill !== best?.kill && last, best].filter(Boolean);
  }
  /** seconds all of that takes */
  finaleTime(byKill) {
    return this.programme(byKill).reduce(
      (n, c) =>
        n +
        (c.kind === 'best' ? HERO.time : 0) +
        runtime(
          c.from,
          c.to,
          slowed(
            c.kind,
            (c.kills || [{ at: c.kill }]).map(k => k.at)
          )
        ),
      INTRO
    );
  }
  /** the match is over: the films follow once the result has been read */
  finale(byKill) {
    this.stop();
    this.reel = this.programme(byKill).map(c => c.kind);
    this.wait = INTRO;
  }
  /** the next film there is something to see of */
  roll() {
    while (this.reel.length) {
      const clip = this.reel.shift() === 'best' ? this.best : this.cut(this.final);
      if (clip) return this.play(clip);
    }
  }
  play(clip) {
    this.stop(this.reel);
    this.clip = clip;
    this.hero = clip.kind === 'best' ? HERO.time : 0;
    this.t = clip.start;
    this.lying = new Map(); // fire and smoke of this film, by the blast they came from
    this.age = this.ei = 0;
    this.eye = {
      id: null,
      traits: clip.who.get(clip.by).traits,
      ads: 0,
      scoped: 0,
      bloom: 0,
      loose: 1,
      heat: 0,
      charge: 0,
      range: 99,
      rec: [0, 0],
      shake: 0,
      fired: -9,
      row: 0,
      quick: -9,
      full: 1,
      zoomLag: 1,
      aim: null,
      mv: { vel: V(), grounded: true },
      vm: this.vm,
      it: { mag: 3, res: 1 },
      s: state(),
      act: 0,
      roll: 0,
      wide: 0,
      sun: 1,
      hp: 0,
      sh: 0
    };
    this.kick.reset();
    this.punch.reset();
    this.twist.reset();
    this.meshes = [];
    this.vmEvent = this.vm.onEvent;
    this.vmScreen = this.vm.onScreen;
    this.vm.onScreen = (name, t, touch) => paint(name, t, { touch, plan: planOf(this.game.nav, this.world.map.bounds), me: this.eye.s });
    this.vm.onEvent = e => /^done:reload/.test(e) && (this.eye.full = 1); // a knife in the film hits nobody
    this.fx.mute = this.sound.mute = true;
    this.vm.kit = clip.who.get(clip.by);
    const G = this.game,
      by = { ...clip.who.get(clip.by), id: clip.by };
    G.ui.replay({
      kind: clip.kind,
      name: by.name,
      color: G.colorOf(by),
      weapon: clip.e.w,
      medals: this.titles(clip.run),
      kills: clip.run.length,
      hero: this.hero > 0
    });
    for (const [id, w] of clip.who) {
      if (id === clip.by && !clip.rides.length && !this.hero) continue; // seen from outside only while the camera is elsewhere
      if (!this.ghosts.has(id)) {
        this.ghosts.set(id, { av: new Avatar(this.world.scene, w.color), s: state() });
        G.listenTo(this.ghosts.get(id).av);
      }
      this.ghosts.get(id).av.action.kit = w;
      this.ghosts.get(id).av.g.scale.setScalar(w.big || 1);
      const p = { ...w, id };
      this.ghosts.get(id).av.setColor(G.colorOf(p));
      this.ghosts.get(id).av.revive();
    }
    this.warm(clip);
    if (this.hero) this.pose(clip);
  }
  /** everybody as they stand in the first picture, and the side from which there is most room to look at the killer */
  pose(c) {
    for (const [id, g] of this.ghosts) {
      const there = c.who.has(id) && this.at(c, id, this.t, g.s);
      for (let i = 0; there && i < 24; i++) g.av.update(1 / 30, g.s, true);
    }
    const { s } = this.eye,
      { far, out, round, from } = HERO;
    this.at(c, c.by, this.t, s);
    // on their feet, wherever they were running, sliding or flying at that moment
    const floor = this.world.col.ray(V(s.p.x, s.p.y + 0.5, s.p.z), V(0, -1, 0), 12);
    this.star = { ...state(), p: floor ? floor.point : s.p.clone(), weapon: WEAPON_IDS.includes(c.e.w) ? c.e.w : s.weapon, hp: s.hp, sh: s.sh };
    const most = far + out + 0.4,
      // at the height of the chest, and below it, where a table would stand in the picture
      room = a => Math.min(...[0.05, -0.2].map(up => this.world.col.ray(chestOf(this.star), dirFrom(s.yaw + a, up), most)?.dist ?? most)),
      // free all the way that the camera comes round
      L = from.map(a => ({ a, room: Math.min(...[-round[0], -round[0] / 2, 0, round[1]].map(r => room(a + r))) }));
    this.side = L.find(q => q.room >= far + 0.3) || L.reduce((a, b) => (b.room > a.room ? b : a));
    this.side.out = Math.max(0, Math.min(out, room(this.side.a - round[0]) - 0.3 - far));
    for (let i = 0; i < 24; i++) this.perform(1 / 30, 0);
  }
  /** what the killer does in front of the camera, t seconds after it began */
  perform(dt, t) {
    const { star: s, side, clip } = this,
      { turn, up, aim, slow } = HERO;
    s.calm = t < up;
    s.ads = t > aim;
    s.yaw = this.eye.s.yaw + side.a - lerp(turn[0], turn[1], smooth((t - up * 0.5) / (slow[0] - up * 0.5)));
    this.ghosts.get(clip.by).av.update(dt, s, true);
  }
  /** the killer from outside while time stands still */
  introduce(dt, c) {
    this.hero -= dt;
    const { cam, side, eye, star } = this,
      { time, far, out, round, slow, breath } = HERO,
      t = time - this.hero,
      k = t / time;
    for (const [id, g] of this.ghosts) if (id !== c.by) g.av.update(dt * breath, g.s, c.who.has(id) && this.at(c, id, this.t, g.s));
    this.perform(dt * lerp(1, slow[2], smooth((t - slow[0]) / (slow[1] - slow[0]))), t);
    const come = Math.exp(-3.6 * t),
      way = dirFrom(eye.s.yaw + side.a + round[1] * k - round[0] * come, 0),
      at = chestOf(star),
      across = V(way.z, 0, -way.x);
    cam.position.copy(at).addScaledVector(way, Math.max(0.6, Math.min(far - 0.4 * k, side.room - 0.3) + side.out * come));
    cam.position.y += 0.02 - 0.25 * come;
    cam.lookAt(at.setY(at.y + 0.16).addScaledVector(across, -0.62)); // the name stands beside the figure
    this.R.setFov(1.75);
    cam.updateMatrixWorld();
    this.R.final.u.scope.value = 0;
    if (this.hero > 0) return;
    this.hero = 0;
    this.game.ui.replay({ on: true });
  }
  /** what is special about the kills of a clip, the best first */
  titles(run) {
    const L = run.flatMap(skill).sort((a, b) => b.points - a.points);
    return [...new Set([multi(run.length), ...L])].filter(Boolean);
  }
  /** brings hands and weapon to where they were when the film starts */
  warm(c) {
    const { vm } = this,
      { sound } = vm,
      by = c.events.filter(x => x.at < c.from);
    vm.sound = HUSH;
    for (; this.t < c.from; this.t += 1 / 30) {
      while (by[this.ei]?.at <= this.t) this.hand(by[this.ei++].e);
      this.look(1 / 30);
    }
    vm.sound = sound;
    this.t = c.from;
    // what happened before the killer was even alive has no place in the first picture
    while (c.events[this.ei]?.at < c.from) this.ei++;
  }
  /** reel: what is still to come after this */
  stop(reel = []) {
    this.wait = this.hero = 0;
    this.reel = reel;
    if (!this.clip) return;
    this.clip = null;
    this.fx.mute = this.sound.mute = false;
    this.vm.onEvent = this.vmEvent;
    this.vm.onScreen = this.vmScreen;
    for (const g of this.ghosts.values()) g.av.g.visible = false;
    for (const m of this.meshes) this.world.scene.remove(m);
    for (const q of this.game.projs) q.m.visible = true;
    this.R.final.u.scope.value = 0;
    this.game.local.unwatch();
    this.game.ui.replay(null);
  }

  // ---------- playing
  /** the flight that the camera follows at this moment */
  get ride() {
    return this.clip?.rides.find(r => this.t >= r.from && this.t < r.to);
  }
  /** the last shot of a match: a bass sinks along with the time, and is gone when the shot falls */
  sink(c) {
    const { at, span } = c.slow.at(-1);
    if (c.kind === 'cam' || c.sunk || this.hero || this.t >= at) return;
    const rate = clamp(SINK.time / (runtime(at - span, at, c.slow) + SINK.early), SINK.least, 1.2);
    if (at - this.t > SINK.time / rate || runtime(this.t, at, c.slow) > SINK.time / rate) return;
    c.sunk = true;
    this.sound.play('slowdown', { vol: 0.55, wet: 0.1, vary: 0, rate });
  }
  /** one step of the replay; true while it holds the camera */
  step(dt, skip) {
    if (this.wait > 0 && (this.wait -= dt) <= 0) {
      if (this.next) this.keep();
      this.roll();
    }
    const c = this.clip;
    if (!c) return false;
    this.age += dt;
    const step = this.hero ? 0 : dt * pace(this.t, c.slow);
    this.t += step;
    this.sink(c);
    if (this.t >= c.to || skip) {
      this.stop(this.reel);
      this.roll();
      return !!this.clip;
    }
    // the live match goes on unseen
    for (const p of this.game.players.values()) if (p.av) p.av.g.visible = false;
    for (const q of this.game.projs) q.m.visible = false;
    if (this.hero) return (this.introduce(dt, c), this.ground(c, 0), true);
    this.fx.mute = this.sound.mute = false;
    while (this.ei < c.events.length && c.events[this.ei].at <= this.t) this.happen(c.events[this.ei++].e);
    for (const [id, g] of this.ghosts) {
      if (!c.who.has(id) || (id === c.by && !(this.ride && this.flight.k > 0.4))) {
        g.av.g.visible = false;
        continue;
      }
      const there = this.at(c, id, this.t - (id === this.game.myId ? c.lag : 0), g.s);
      // whoever is in pieces stays that way until the next life
      if (there && g.av.debris && g.av.debris.t > 0.6) g.av.revive();
      g.av.update(step, g.s, there);
    }
    this.ground(c, step);
    this.fly(c, step);
    this.look(step);
    this.follow(c, step);
    this.fx.mute = this.sound.mute = true;
    return true;
  }
  /** what lay on the ground at that time: fire and smoke */
  ground(c, dt) {
    const { game: G, lying } = this;
    for (const x of c.events) {
      const { e, at } = x,
        a = e.k === 'boom' && BLAST[e.ty].leaves;
      if (!a || at > this.t) continue;
      if (!lying.has(x)) lying.set(x, G.layArea(a, V(...e.p), e.id));
      const z = lying.get(x);
      if (z) z.t = this.t - at;
    }
    G.showAreas(dt, [...lying.values()].filter(z => z && z.t < z.A.dur), [...this.ghosts.values()].filter(g => g.av.g.visible)); // prettier-ignore
  }
  /** out of the eyes of the killer and after the grenade */
  follow(c, dt) {
    const { ride, cam, flight } = this;
    if (!ride) return void (flight.ride = null);
    const v = this.ghosts.get(ride.v),
      up = v && (v.av.g.visible || v.av.debris) ? chestOf(v.s) : null;
    flight.step(ride, this.t, dt, cam, this.world, up);
    this.R.setFov(lerp(this.R.zoom, 1, flight.k));
    this.R.final.u.scope.value = 0;
    this.sound.listener(cam.position, cam.getWorldDirection(V()));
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
    s.hp = data[a + 13];
    s.sh = data[a + 14];
    return true;
  }
  /** the same, averaged over a few pictures around t: no jitter, and as the film knows the future, no lag either.
   *  Around kills and single shots it narrows down to what really was, or a quick flick would seem to miss */
  steady(c, id, t, s, film = this.t) {
    if (!this.at(c, id, t, s)) return false;
    const q = (this.probe ||= state()),
      p = s.p.clone();
    let n = 1,
      yaw = 0,
      { pitch, crouch } = s;
    const wide = 0.025 * clamp(Math.min(...c.exact.map(x => Math.abs(film - x)), 9) / 0.25, 0, 1);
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
    const { fx, sound, game: G, eye: E } = this,
      by = this.clip.by,
      g = this.ghosts.get(e.id);
    if (e.k === 'boom') {
      G.boomLook(V(...e.p), e.ty);
      if (this.ride?.f.ty === e.ty && this.ride.f.by === e.id) this.flight.shake = 1;
    } else if (e.k === 'fire' && e.id === by) {
      const again = this.hand(e), // a later bolt of the same pull
        w = WEAPONS[e.w],
        through = E.scoped > 0.5,
        way = dirFrom(E.s.yaw, E.s.pitch),
        m = through ? this.cam.position.clone().addScaledVector(way, 0.8) : this.vm.muzzleWorld(this.cam);
      G.shotFx(m, e, again);
      if (!through) fx.gunsmoke(m, way, FEEL[e.w].smoke, Math.min(1, this.vm.fumes / 1.4), this.vm.lit, 1 - 0.45 * E.ads);
    } else if (e.k === 'fire' || (e.k === 'proj' && LAUNCHER[e.ty])) {
      if (e.id === by) {
        this.hand(e);
        sound.play(LAUNCHER[e.ty], { vol: 1 });
        fx.smoke(this.vm.muzzleWorld(this.cam), dirFrom(E.s.yaw, E.s.pitch).negate(), 6, 0.5, 0.9);
      } else if (g?.av.g.visible) {
        g.av.shoot();
        if (e.k === 'fire') G.shotFx(g.av.debris ? chestOf(g.s) : g.av.muzzle(), e);
        else sound.play(LAUNCHER[e.ty], { pos: g.s.p, vol: 1, ref: 9, who: e.id });
      }
    } else if (e.k === 'slap') {
      if (e.id === by) this.hand(e);
      else g?.av.slash(e.s);
    } else if (e.k === 'dmg') {
      this.hand(e);
      const v = this.ghosts.get(e.t);
      if (!v) return;
      const dir = V(...e.q),
        sh = e.sh > 0;
      v.av.hit(sh, e.c, dir, e.d, spotOf(v.s, e.p));
      fx.blood(spotOf(v.s, e.p), dir, e.c, sh);
      if (e.br && e.hp > 0) fx.plateBreak(chestOf(v.s), spotOf(v.s, e.p), dir, e.br > 1);
      if (e.b === by) {
        if (!this.ride) G.local.hud.mark(e.c ? 'crit' : sh ? 'shield' : 'body', clamp(e.d / 90, 0.25, 1));
        sound.play(e.c ? 'crit' : sh ? 'shieldhit' : 'hit', { vol: e.c ? 0.45 : 0.3, wet: 0 });
      }
    } else if (e.k === 'kill') {
      this.hand(e);
      const v = this.ghosts.get(e.v);
      if (!v) return;
      G.fallApart(v.av, v.s, e);
      if (e.b !== by) return;
      G.local.hud.filmed();
      if (!this.ride) G.local.hud.mark(e.c ? 'killc' : 'kill');
      sound.play(e.c ? 'critkill' : 'kill', { vol: 0.8, wet: 0.1 });
    }
  }
  /** the part of an event that the killer has in their hands, the same as in local/gunplay.js. Returns true for one more bolt
   *  of a pull of the trigger that has already been shown */
  hand(e) {
    const { eye: E, vm, clip: c } = this,
      own = (e.id ?? e.b) === c.by;
    if (!own) return;
    if (e.k === 'kill' && e.c) E.quick = this.t + 5;
    if (e.k === 'dmg' && E.w?.mode === 'beam') E.heat += (2.6 * 60) / E.w.rpm / E.w.rampTime;
    if (e.k === 'slap') {
      if (E.id !== 'knife') this.hold('knife');
      vm.play(BLADE_CLIPS[e.s]);
    }
    const id = e.k === 'fire' ? e.w : e.k === 'proj' && LAUNCHER[e.ty];
    if (!id) return;
    const w = WEAPONS[id],
      since = this.t - E.fired;
    if (E.id !== id) this.hold(id);
    E.fired = this.t;
    if (w.charge && since < BOLTS) return true;
    vm.fire();
    if (id === HEAVY) E.full = 0;
    if (c.who.get(c.by).bot) this.kick.kick(w.kick[0] * 0.35); // the recoil of a bot is only for show
    E.row = since > 0.25 ? 0 : E.row + 1;
    if (w.steady) E.loose = lerp(1, w.steadyTo, Math.min(1, E.row / w.steady));
    if (w.mode === 'beam') E.heat -= (1.6 * 60) / w.rpm / w.rampTime;
    else E.bloom = Math.min(w.bloomMax || 0, E.bloom + (w.bloom || 0));
    E.shake = Math.min(1, E.shake + 0.24 * w.shake);
    this.punch.kick(-FEEL[id].punch);
    this.twist.bump(((FEEL[id].twist * Math.PI) / 180) * (E.row % 2 ? 1 : -1));
  }
  hold(id, quiet) {
    const E = this.eye;
    if (E.w) E.zoomLag *= lerp(1, E.w.zoom, smooth(E.ads));
    E.id = id;
    E.w = WEAPONS[id];
    E.ads = E.heat = E.bloom = 0;
    E.loose = 1;
    this.vm.set(id, quiet);
  }
  /** reloads and throws of the killer, as long as they took */
  hands(act) {
    const E = this.eye,
      name = actOf(act);
    E.act = act;
    if (this.vm.waiting && name !== this.vm.main.c.next) this.vm.stop(); // put away again
    if (!clipOf(E.id, name)) return; // free hands, or something that has no picture of its own
    const dur = clipTime(E.id, name),
      c = this.clip;
    let i = c.times.findIndex(t => t > this.t + c.late);
    while (i >= 0 && i < c.times.length && this.at(c, c.by, c.times[i], (this.probe ||= state())) && this.probe.act === act) i++;
    const took = c.times[i] - c.late - this.t;
    // it was faster than usual: which of the reasons for that fits best?
    const { pace, raise } = E.traits,
      off = k => Math.abs(took - dur * k);
    this.vm.play(name, [QUICK.pace, ...(/^plate/.test(name) ? [pace] : name === 'draw' ? [raise] : [])].find(k => off(k) < 0.07) ?? 1);
  }
  /** Is the killer going to aim? The film only knows when the sights were halfway up, so it looks as far ahead as that takes */
  aims(s, w) {
    const q = (this.probe ||= state()),
      c = this.clip,
      ahead = (this.eye.up ? 0.4 : 0.5) * w.ads * this.eye.traits.ads;
    return this.at(c, c.by, this.t + c.late + ahead, q) && q.weapon === s.weapon ? q.ads : s.ads;
  }
  /** the camera in the head of the killer, with the weapon in front of it */
  look(dt) {
    const { eye: E, cam, vm, clip: c, t } = this,
      s = E.s,
      { yaw, pitch } = s,
      u = this.R.final.u;
    if (this.steady(c, c.by, t + c.late, s)) this.draw(c, t, s); // dead in the meantime: the view stays where it was
    if (E.id === null) Object.assign(E, { dy: 0, dp: 0 });
    else Object.assign(E, { dy: angDiff(yaw, s.yaw), dp: s.pitch - pitch });
    if (E.id !== s.weapon) this.hold(s.weapon, E.id === null);
    if (E.act !== s.act) this.hands(s.act);
    const w = E.w,
      idle = t - E.fired;
    E.up = this.aims(s, w);
    if (this.at(c, c.by, t, this.probe)) Object.assign(E, { hp: this.probe.hp, sh: this.probe.sh }); // known without delay, like the shots
    E.ads = clamp(E.ads + ((E.up ? 1 : -1.25) * dt) / (w.ads * E.traits.ads), 0, 1);
    E.scoped = w.scoped ? smooth((E.ads - 0.72) / 0.22) : 0;
    E.bloom = Math.max(0, E.bloom - dt * (w.mode === 'semi' ? 5.5 : 4.2) * (idle > 60 / w.rpm ? 1.4 : 0.4));
    if (idle > 0.3) E.loose = 1;
    E.heat = clamp(E.heat - (idle > 0.15 ? dt * 2.5 : 0), 0, 1);
    this.load(c, w);
    E.mv.vel.copy(s.v);
    E.mv.grounded = s.grounded;
    u.scope.value = E.scoped;
    u.dark.value = w.fullScope ? 1 : 0.9;
    u.sw.value.set(0, 0);
    this.kick.step(dt);
    this.punch.step(dt);
    this.twist.step(dt);
    cam.position.copy(s.p);
    cam.position.y += eyeHeight(s.crouch);
    // leaning, bobbing, jolts and the wider view of a sprint, as in the match
    const sin = Math.sin(s.yaw),
      cos = Math.cos(s.yaw),
      side = s.v.x * cos - s.v.z * sin,
      bob = vm.bobA * (1 - E.ads) * 0.0035;
    E.shake = Math.max(0, E.shake - dt * 2.6);
    const jolt = (E.shake * E.shake * (this.game.local.set.shake ?? 1)) / Math.max(1, this.R.zoom),
      n = f => (Math.sin(t * f) * 0.6 + Math.sin(t * f * 1.7 + 2) * 0.4) * jolt;
    E.roll = damp(E.roll, clamp(-side * 0.0022, -0.02, 0.02) + (s.sliding ? 0.045 : 0), 9, dt);
    E.wide = damp(E.wide, s.sprint ? 1 : s.sliding ? 1.4 : 0, 8, dt);
    E.zoomLag = damp(E.zoomLag, 1, 20, dt);
    cam.rotation.set(
      clamp(s.pitch + this.kick.x * 0.02 + n(71) * 0.02 + Math.cos(vm.phase * 2) * bob * 0.5, -1.55, 1.55),
      s.yaw + n(63) * 0.02,
      E.roll + this.twist.x / Math.max(1, this.R.zoom) + n(55) * 0.03 + Math.sin(vm.phase) * bob,
      'YXZ'
    );
    const wide = 0.07 * E.wide * (1 - E.ads) + this.punch.x * PUNCH * (1 - 0.5 * E.ads);
    // after the match the picture closes in on the last shot
    const near = c.kind === 'cam' ? 0 : 0.14 * this.grip;
    this.R.setFov((lerp(1, w.zoom, smooth(E.ads)) * E.zoomLag * (1 + near)) / (1 + wide));
    cam.updateMatrixWorld();
    this.sound.listener(cam.position, dirFrom(s.yaw, 0));
    this.sights(c, s, w);
    const rate = 1.1 / Math.max(dt, 0.004);
    vm.update(dt, {
      ads: E.ads,
      speed: Math.hypot(s.v.x, s.v.z),
      vx: side,
      vy: s.v.y,
      vz: s.v.x * sin + s.v.z * cos,
      grounded: s.grounded,
      sprint: s.sprint,
      raise: E.traits.raise,
      sliding: s.sliding,
      dx: clamp(E.dy * rate, -8, 8),
      dy: clamp(E.dp * rate, -8, 8),
      sun: E.sun,
      sunDir: this.world.sun,
      over: E.quick > t ? 1 : 0,
      mag: E.full,
      trigger: idle < 0.1 || E.charge > 0,
      charge: E.charge / (w.charge || 1),
      hidden: E.scoped > 0.3
    });
  }
  /** a weapon that charges: the film knows when it is going to fire */
  load(c, w) {
    const E = this.eye,
      { t } = this,
      at = w.charge ? c.pulls.find(x => x > t && x - t < w.charge) : 0;
    if (at && !E.charge) this.sound.play('charge', { vol: 0.8, vary: 0, rate: 0.72 / runtime(t, at, c.slow), pos: this.cam.position });
    E.charge = at ? w.charge - (at - t) : 0;
    if (at) E.shake = Math.max(E.shake, (0.22 * E.charge) / w.charge);
  }
  /** what is under the crosshair, for its colour and for the range finder */
  sights(c, s, w) {
    const { eye: E, world, cam } = this,
      o = cam.position,
      d = dirFrom(s.yaw, s.pitch),
      wall = world.col.ray(o, d, 400)?.dist ?? 999,
      v = this.ghosts.get(c.e.v);
    let hit = null;
    if (v?.av.g.visible && !v.av.debris) hit = raySeg(o, d, v.s.p.clone().setY(v.s.p.y + 0.2), headOf(v.s, V()));
    E.aim = hit && hit.t > 0 && hit.t < wall && hit.dist < 0.35 ? { inR: hit.t < w.r1 * 0.92 } : null;
    E.range = Math.min(wall, E.aim ? hit.t : 999);
    E.sun = world.sunAt(o);
  }

  /** grenades and rockets along the paths they took */
  fly(c, dt) {
    c.flights.forEach((f, i) => {
      const L = f.path,
        m = (this.meshes[i] ||= projMesh(f.ty));
      this.world.scene.add(m);
      m.visible = this.t >= L[0][0] && this.t <= L.at(-1)[0];
      if (!m.visible) return;
      const k = L.findIndex(q => q[0] >= this.t),
        [t1, b] = L[k],
        [t0, a] = L[Math.max(0, k - 1)];
      along(f, this.t, m.position);
      if (t1 > t0) tumble(m, f.ty, b.clone().sub(a), this.t);
      if (t1 > t0)
        this.game.trail(
          Object.assign(f, {
            em: f.em || 0,
            p: m.position,
            v: b
              .clone()
              .sub(a)
              .divideScalar(t1 - t0)
          }),
          dt
        );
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
