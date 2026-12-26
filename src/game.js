// Match state, rules and networking roles. Offline play is simply a host without links.
import * as THREE from 'three';
import { V, clamp, finish, rnd, times } from './util.js';
import { loudness, otherStep, reach } from './steps.js';
import { Avatar } from './avatar.js';
import { Nav } from './nav.js';
import { MAPS, mapOf } from './maps/index.js';
import { MODES, SIDES, chestOf, forHeads } from './game/player.js';
import { EVENTS } from './game/events.js';
import { Host } from './game/host.js';
import { Spawns } from './game/spawns.js';
import { Combat } from './game/combat.js';
import { Projectiles } from './game/projectiles.js';
import { Pickups } from './game/pickups.js';
import { Streaks } from './game/streaks.js';
import { Gadgets } from './game/gadgets.js';
import { Areas } from './game/areas.js';
import { Pings } from './game/pings.js';
import { Calls } from './game/calls.js';
import { Planes } from './game/planes.js';
import { GunGame } from './game/gungame.js';
import { Zones } from './game/zones.js';
import { Rules } from './game/rules.js';
import { Perks, tagged } from './game/perks.js';
import { Roles } from './game/roles.js';
import { Vote } from './game/vote.js';
import { Awards } from './game/awards.js';
import { Handover } from './game/handover.js';
import { Arrival } from './game/arrival.js';
import { Range, RANGE_MODE } from './game/range.js';
import { Replication } from './game/replication.js';
import { Replay } from './replay.js';
import { Podium } from './podium.js';
import { spots } from './spot.js';
import { plinths } from './plinths.js';

/** events a replay needs besides the positions; blasts and the own shots are noted where they happen */
const FILMED = new Set(['fire', 'proj', 'kill', 'dmg', 'slap']);
/** metres at which one hears what the hands of others do, and what has its own event in game/events.js or is too soft */
const HANDS = 15,
  TOLD = new Set(['cloth', 'leap', 'slash']);

export class Game {
  constructor(ctx) {
    Object.assign(this, ctx);
    this.players = new Map();
    this.phase = 'menu';
    // rot: 0 a fixed map, 1 a different one every round, 2 a vote. anyMode: a different mode every round. mode and map are always the ones
    // that are played now or next, also when they were drawn; bots see vote.js
    this.cfg = { mode: 'ffa', anyMode: false, bots: 5, skill: 1, map: MAPS[0].id, rot: 1, streaks: true };
    this.myId = 0;
    this.hostId = 0;
    this.isHost = true;
    this.hold = false; // the match stands still while the room changes hands
    this.kept = null; // guests: what the host last told, in case we have to take over
    this.gone = new Map(); // host: people who left during this match
    this.played = []; // maps of the last rounds, the latest first
    this.vote = null; // { m: three maps, by: { player: 0 to 2 } }
    this.upNext = null; // after a match: { mode, map } of the next one
    this.time = 0;
    this.left = 0;
    this.wait = 0; // seconds of countdown left; the match stands still until it is over
    this.nextIn = 0; // seconds until the next round, once this one is over
    this.teamScore = [0, 0];
    this.projs = [];
    this.strikes = []; // airstrikes called from this machine
    this.areas = []; // smoke and fire, see areas.js
    this.pings = []; // marks of the own side, see pings.js
    this.beacons = []; // and the marks everybody sees
    this.flares = [];
    this.planes = new Map(); // UAVs in the sky, see planes.js
    this.picks = new Map();
    this.gadgets = new Map(); // sentries and drones, see gadgets.js
    this.zones = [];
    this.ms = null; // state of the mode, see rules.js
    this.pid = 1; // running numbers for projectiles and pickups
    this.pkid = 1;
    this.voided = new Map(); // grenades that have been caught, by owner and number: their blast does not count
    this.nav = new Nav(this.world.col, this.world.map);
    this.nav.spots = finish(spots(this.world, this.nav));
    finish(plinths(this.world, this.nav.spots.winners));
    this.coming = null; // the map that is being worked out, see setMap()
    this.patient = true; // gets everything ready behind a cover before a match, see arrival.js
    this.loading = null;
    this.late = null; // guests: what the host has told since, in order
    this.awaited = new Set(); // host: people who are still loading
    this.snapT = this.pingT = 0;
    this.replay = new Replay({ ...ctx, game: this });
    this.winners = new Podium({ ...ctx, game: this }); // the best three after a match
  }
  get me() {
    return this.players.get(this.myId);
  }
  get roster() {
    return [...this.players.values()];
  }
  /** the line of the mode, with limit and time for so many players; two of them for themselves are a duel */
  get mode() {
    if (this.practice) return RANGE_MODE;
    const m = MODES[this.cfg.mode];
    if (!m?.limits) return m;
    const heads = this.cfg.heads || this.players.size;
    if (this.mc?.of !== m || this.mc.heads !== heads) {
      // the texts of the line read limit and time from here
      const limit = forHeads(m.limits, heads);
      this.mc = Object.assign(Object.create(m), { of: m, heads, limit }, m.times && { time: forHeads(m.times, heads) });
      if (this.cfg.mode === 'ffa') {
        const duel = heads <= 2;
        Object.assign(this.mc, { duel, desc: `First to ${limit} kills wins.` }, duel && { name: 'Duel', back: 2.5 });
      }
    }
    return this.mc;
  }
  now() {
    return performance.now();
  }
  /** two players, or what they have put up */
  enemy(a, b) {
    a = a.owner || a;
    b = b.owner || b;
    return a !== b && (!this.sided || a.team !== b.team);
  }
  /** are there two teams right now? Where they are uneven, only once the match runs */
  get sided() {
    return !!this.mode.team || (!!this.mode.sides && this.phase !== 'lobby');
  }
  /** does a team win, and not somebody alone? */
  get teamWin() {
    return this.sided && !this.mode.solo;
  }
  /** the team at this machine */
  get own() {
    return this.me?.team ?? 0;
  }
  /** name and colour of team 0 or 1 as seen from this machine */
  side(t) {
    const side = SIDES[t === this.own ? 0 : 1],
      { names } = this.mode;
    return names ? { ...side, name: names[t] } : side;
  }
  colorOf(p) {
    return this.sided ? this.side(p.team).color : p.color;
  }
  /** the same as numbers, for effects */
  rgb(p) {
    return new THREE.Color(this.colorOf(p)).toArray();
  }
  // ---------- maps
  /**
   * Goes to another map. A large one takes a second or two of work. With `soon` work() does a bit of it in every picture, and until it is done the
   * map before stays. With `keep` it is worked out ahead for the next match and waits until somebody asks for it.
   */
  setMap(id, soon = false, keep = false) {
    const def = mapOf(id) || MAPS[0];
    if (this.coming?.id !== def.id) {
      const c = (this.coming = this.world.id === def.id ? null : { id: def.id, at: 0, next: null });
      if (c) c.job = this.travel(def, c);
    }
    if (!this.coming) return;
    this.coming.keep = keep;
    if (!soon) this.arrive(this.coming.next || finish(this.coming.job));
  }
  /** goes on with the next map for so many milliseconds */
  work(ms) {
    const till = performance.now() + ms;
    while (this.coming) {
      const c = this.coming;
      if (c.keep && c.rest) return; // the textures are work for the graphics card, not while there is something to see
      if (c.next) return this.arrive(c.next);
      const { done, value } = c.job.next();
      if (done) c.next = value;
      else if (value === true && c.keep) c.rest = true;
      else if (value === true || performance.now() >= till) return;
    }
  }
  /** c.at says how far it is, by what the parts take on an average map */
  *travel(def, c) {
    const next = yield* this.world.parts(def, c),
      nav = yield* Nav.parts(next.col, next.map);
    c.at = 0.9;
    nav.spots = yield* spots(next, nav);
    yield* plinths(next, nav.spots.winners);
    c.at = 0.97;
    yield true;
    yield* this.world.surf.ahead(next.theme);
    c.at = 1;
    return [next, nav];
  }
  arrive([next, nav]) {
    this.coming = null;
    this.world.enter(next);
    this.fx.clear();
    this.nav = nav;
    nav.col = this.world.col;
    this.R.vmScene.environment = this.world.env;
    for (const p of this.players.values()) if (p.brain) p.brain.path = null;
  }
  // ---------- messaging
  emit(e, except) {
    if (this.net.role === 'host') this.net.all(e, except);
    if (except !== this.myId) this.on(e);
    if (this.phase === 'play' && this.isHost) this.count(e);
  }
  req(m) {
    if (this.isHost) this.handle(this.myId, m);
    else this.net.send(0, m);
  }
  joinAs(id) {
    this.isHost = false;
    this.hold = false;
    this.kept = null;
    this.clear();
    this.myId = id;
    this.phase = 'lobby';
  }
  clear() {
    for (const p of this.players.values()) p.av?.dispose();
    this.players.clear();
    this.arrived();
    this.late = null;
    this.awaited.clear();
    if (this.coming?.keep) this.coming = null;
    this.clearMatch();
  }
  clearMatch() {
    this.replay.reset();
    this.winners.clear();
    this.wait = 0;
    for (const p of this.projs) this.world.scene.remove(p.m);
    this.projs = [];
    this.voided.clear();
    this.strikes = [];
    this.pings = [];
    this.toldAt = null;
    this.beacons = [];
    this.clearFlares();
    for (const k of this.picks.values()) this.world.scene.remove(k.m);
    this.picks.clear();
    this.clearAreas();
    this.clearRules();
    this.clearGadgets();
    this.clearPlanes();
    this.dropZones();
  }
  on(e) {
    if (this.queue(e)) return;
    if (Object.hasOwn(EVENTS, e.k)) EVENTS[e.k].call(this, e);
    if (FILMED.has(e.k)) this.replay.note(e);
  }
  // ---------- looks
  recolor() {
    for (const p of this.players.values()) p.av?.setColor(this.colorOf(p));
  }
  avatar(p) {
    if (!p.av) {
      p.av = new Avatar(this.world.scene, this.colorOf(p));
      this.listenTo(p.av);
    }
    return p.av;
  }
  // ---------- per frame
  update(dt, visual = true) {
    if (this.loading) {
      this.stepLoad();
      return this.sync(dt);
    }
    if (this.hold) {
      if (this.isHost) this.tickHold(dt);
      return this.sync(dt);
    }
    this.time += dt;
    if (this.isHost && this.phase !== 'menu') this.tickHost(dt);
    else if (this.phase === 'play' && !this.wait) this.left = Math.max(0, this.left - dt);
    this.wait = Math.max(0, this.wait - dt);
    this.nextIn = Math.max(0, this.nextIn - dt);
    const active = this.phase === 'play' || this.phase === 'end';
    if (active) {
      for (const p of this.players.values()) {
        if (p.id === this.myId || !p.alive) continue;
        if (!p.bot || !this.isHost) this.interp(p, dt);
        else if (this.phase === 'play' && !this.wait) p.brain.update(dt);
        else p.brain.rest(dt);
      }
      this.stepProj(dt);
      this.stepAreas(dt, visual);
      this.stepPicks(dt);
      this.stepPings(dt);
      this.ask('step', dt);
      this.stepGadgets(dt);
      if (visual) (this.stepPlanes(), this.stepCalls(dt), this.showZones(dt));
      this.replay.film();
    }
    this.sync(dt);
    if (visual && active) for (const p of this.players.values()) if (p.id !== this.myId) this.show(p, dt);
  }
  /** the own state goes out at a steady rate, a little slower in a full room */
  sync(dt) {
    const every = this.net.links.size > 4 ? 1 / 40 : 1 / 62;
    this.snapT += dt;
    if (this.snapT >= every - 0.002) {
      this.snapT = Math.min(Math.max(0, this.snapT - every), every);
      this.sendState();
    }
    this.pingT -= dt;
    if (this.pingT < 0) {
      this.pingT = 1;
      this.net.ping();
      if (this.isHost && this.net.links.size) this.net.all(this.keep());
      if (this.isHost && !this.net.alone && this.phase === 'play') this.scores(); // keeps the pings on the scoreboard fresh
    }
  }
  /** something falls into the water at p; k: how big it is, see fx.splash */
  plunge(p, k = 1) {
    this.fx.splash(this.world.afloat(p), k);
    // the same recording as when wading, only a little louder
    this.sound.play('stepwater', { pos: p, vol: 0.8 + 0.5 * k, ref: 6 });
  }
  /** what the feet of another player sound like: they come down when they do so in the picture */
  steps(p, s, speed, dt) {
    const landed = s.grounded && p.airT > 0.2,
      foot = Math.floor(p.av.phase * 2),
      slid = s.sliding && !p.slid,
      hard = clamp(p.airT * 1.3, 0.35, 1.2);
    p.airT = s.grounded ? 0 : p.airT + dt;
    p.slid = s.sliding;
    const step = foot !== p.foot && s.grounded && !s.sliding && speed > 1;
    p.foot = foot;
    if (!landed && !step && !slid) return;
    const ear = this.R.camera.position,
      ground = this.world.ground(s.p),
      loud = landed ? hard : slid ? 0.8 : loudness(speed, s.crouch, ground);
    if (s.p.distanceTo(ear) > reach(loud)) return;
    const o = otherStep(loud, s.p, ear, this.world.col.los(chestOf(s), ear), this.local.roof, this.sided && p.team === this.me?.team);
    if (slid) this.sound.play('slide', o);
    else this.sound.step(ground, o);
  }
  /** what the hands of a soldier do can be heard close by, dull through a wall: reloading, pumping, a pin that is pulled */
  listenTo(av) {
    av.action.voice = {
      lead: (weapon, name) => this.sound.lead(weapon, name),
      hear: (weapon, name, vol = 0.75) => {
        const pos = av.g.position.clone().add(V(0, 1.2, 0));
        if (TOLD.has(name) || !av.g.visible || this.sound.reach({ pos, quiet: HANDS }) < 0) return;
        const open = this.world.col.los(pos, V(...this.sound.pos));
        this.sound.handle(weapon, name, { pos, vol, quiet: HANDS, ref: 3, wet: 0.2, dull: open ? 0 : 0.5 });
      }
    };
  }
  /** body, footsteps and glow of another player */
  show(p, dt) {
    if (!p.av && !p.alive) return;
    const av = this.avatar(p),
      s = p.s;
    if (p.alive && av.debris) av.revive();
    av.action.kit = p.kit; // which grenades are in its hand
    if (p.alive) av.g.scale.setScalar(s.big || 1); // what falls down stays as large as it was
    av.update(dt, s, p.alive);
    av.through(p.alive && !!this.me?.traits.mark && tagged(this, this.me, p));
    if (!p.alive) return;
    const speed = Math.hypot(s.v.x, s.v.z),
      wet = this.world.col.depth(s.p) > 0;
    if (wet && !p.wet && s.v.y < -3) this.plunge(s.p);
    p.wet = wet;
    this.steps(p, s, speed, dt);
    if (p.glowT > 0) {
      p.glowT -= dt;
      for (let i = times(60 * dt); i > 0; i--)
        this.fx.spawn({
          p: chestOf(s).add(V(rnd(-0.5, 0.5), rnd(-0.8, 0.8), rnd(-0.5, 0.5))),
          life: 0.4,
          r: 3,
          g: 3.4,
          b: 4,
          s0: 0.09,
          s1: 0.01,
          v: V(0, 3, 0)
        });
    }
  }
}
for (const part of [
  Host,
  Spawns,
  Combat,
  Projectiles,
  Pickups,
  Streaks,
  Gadgets,
  Areas,
  Pings,
  Planes,
  Calls,
  GunGame,
  Zones,
  Rules,
  Perks,
  Roles,
  Replication,
  Handover,
  Arrival,
  Vote,
  Awards,
  Range
]) {
  // two parts with the same name for something would silently replace each other
  for (const k of Object.keys(part)) if (Object.hasOwn(Game.prototype, k)) throw new Error('twice in the game: ' + k);
  Object.defineProperties(Game.prototype, Object.getOwnPropertyDescriptors(part));
}
