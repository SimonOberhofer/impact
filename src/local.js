// The local player: input to movement, weapon handling, camera and immediate feedback.
import { V, clamp, lerp, damp, smooth, rnd, dirFrom, Spring } from './util.js';
import { Mover, STEP } from './physics.js';
import { WEAPONS, HEAVY, ABILITIES, BLAST, DEFAULT_LOADOUT, PUNCH, QUICK, STREAKS, THROWS, UNMANNED, punch } from './weapons/data.js';
import { loudness, ownStep } from './steps.js';
import { chestOf, headOf } from './game/player.js';
import { roleOf } from './game/roles.js';
import { PRACTICE } from './game/range.js';
import { setAct } from './game/acts.js';
import { ABLE } from './weapons/clips.js';
import { CAM_DELAY } from './replay.js';
import { Gunplay } from './local/gunplay.js';
import { Aim } from './local/aim.js';
import { LocalStreaks } from './local/streaks.js';
import { LocalPerks } from './local/perks.js';
const D = Math.PI / 180,
  UP = V(0, 1, 0);
/** hands and weapon while you are dead */
const UNSEEN = { ads: 0, speed: 0, vx: 0, vy: 0, vz: 0, grounded: true, dx: 0, dy: 0, sun: 1, mag: 1, hidden: true };
/** what the hand throws: its place in the kit, the clip that readies it, and its key. A knife out of a kill goes before the grenade */
const HANDS = [
  ['spare', 'prime3', 'grenade'],
  ['t1', 'prime', 'grenade'],
  ['t2', 'prime2', 'tactical']
];
/** seconds for which the key to throw back waits for a grenade in reach, and the hands for being free */
const GRASP = 0.45;
/** sound and camera for what the body does, called with the local player as `this` */
const FEEL = {
  jump() {
    this.sound.play('jump', { vol: 0.5 });
    this.dip.kick(0.35);
  },
  jump2(mv) {
    this.sound.play('jump', { vol: 0.5 });
    this.dip.kick(0.6);
    for (let i = 0; i < 10; i++)
      this.fx.spawn({
        p: mv.pos.clone().add(V(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3))),
        v: V(rnd(-1.5, 1.5), rnd(-3, -1), rnd(-1.5, 1.5)),
        life: 0.35,
        r: 2,
        g: 2.2,
        b: 2.4,
        s0: 0.05,
        s1: 0.01
      });
  },
  land(mv) {
    const q = clamp((mv.landV - 2) / 14, 0, 1.4);
    if (q <= 0.02) return;
    this.sound.step(this.world.ground(mv.pos), { vol: 0.7 + q * 0.5, wet: 0.12 });
    // from high up the body comes down behind the feet
    if (q > 0.7) this.sound.play('land', { vol: 0.7 * q });
    this.dip.kick(-1.9 * q - 0.3);
    this.vm.sPos.kick(0, -0.35 * q, 0);
    this.vm.sRot.kick(-60 * q, 0, rnd(-20, 20) * q);
    if (q > 0.5) this.input.rumble(0.4 * q, 0.2, 90);
  },
  splash(mv) {
    this.G.plunge(mv.pos);
  },
  slide() {
    this.slideS?.stop();
    this.slideS = this.sound.play('slide', { vol: 0.8 });
    this.fovK.kick(9);
    this.dip.kick(-0.5);
  }
};
export class Local {
  constructor(ctx) {
    Object.assign(this, ctx);
    this.mv = new Mover(this.world.col);
    this.t = 0;
    this.yaw = this.pitch = 0;
    this.rec = [0, 0];
    this.recT = [0, 0];
    this.ads = 0;
    this.bloom = 0;
    this.loose = 1;
    this.shake = 0;
    this.dip = new Spring(3.6, 0.5);
    this.roll = 0;
    this.fovK = new Spring(5, 0.7);
    this.quake = 0; // the ground trembles after a blast, slower and longer than the jolt of a shot
    this.deaf = 0;
    this.rollK = new Spring(4.4, 0.42);
    this.inv = {};
    this.id = DEFAULT_LOADOUT.pri;
    this.kit = {}; // the grenades of this life, by their place in the loadout
    this.stock();
    this.mel = 1;
    this.putT = this.putSh = 0; // see pending()
    this.watched = new Map(); // who aims at us from out of view: seconds since then, and until when it is shown
    this.catch = ''; // a grenade out of the air that is about to fly back
    this.useT = this.glare = this.glareN = 0;
    this.pick = 0; // tier of the streak the controller uses, as long as that one is ready
    this.dead = null;
    this.vm.onEvent = e => this.vmEvent(e);
    this.vm.onCase = c => this.fx.dropCase(c.case, c.m.position.clone().add(this.cam.position), c.v.clone().add(this.mv.vel), c.m.quaternion);
    this.vm.onScreen = (name, t, touch) => this.watch(name, t, touch);
    this.seenT = -9; // the last picture from the drone
    this.killV = 0;
    this.quickT = 0;
    this.camR = 0;
    this.sw = [new Spring(2.2, 0.5), new Spring(2.2, 0.5)];
    this.range = 0;
    this.hurtV = 0;
    this.lowV = 0;
    this.flash = 0;
    this.sunT = 0;
    this.sun = 1;
    this.roof = 0; // 1 inside a building
    this.walls = 12; // metres to them, on average all around
    this.turn = 0;
    this.zoomLag = 1; // left-over zoom of the weapon just put away
    this.recHold = this.heart = this.foot = this.sprF = this.scoped = 0;
  }
  get w() {
    return WEAPONS[this.id];
  }
  get it() {
    return this.inv[this.id];
  }
  get G() {
    return this.game;
  }
  get me() {
    return this.G.me;
  }
  /** the hands or the whole body are busy with something that nothing else may interrupt */
  get tied() {
    return ABLE.has(this.vm.busy);
  }
  /** few rounds left, more in the pocket and the hands free */
  get low() {
    return this.it.mag <= this.w.mag * 0.25 && this.it.res > 0 && !this.vm.busy;
  }
  reset() {
    this.stock();
    this.mel = 1;
  }
  /** all the grenades there is room for; what is not whole is how far the next one is */
  stock() {
    this.bag = { t1: 1, t2: 1, spare: 0 };
  }
  /** e: what the hands get, `pri`, `spe`, `t1` and `t2`; only the first one in Gun Game */
  spawn(p, yaw, e) {
    this.G.replay.stop();
    this.mv.reset(p, yaw);
    this.yaw = yaw;
    this.pitch = 0;
    this.dead = null;
    this.rec = [0, 0];
    this.recT = [0, 0];
    this.quake = this.deaf = 0;
    this.fell = false;
    this.leapT = this.superT = this.driveT = 0;
    this.useT = this.glare = this.putT = 0;
    this.watched.clear();
    this.stock();
    this.sprintLock = this.meleeCd = 0;
    this.arm(e);
    this.hud.spawned();
  }
  /** fresh weapons in both hands, and nothing left of what the old ones were doing */
  arm({ pri, spe, t1, t2 }) {
    this.vm.kit = this.kit = { t1, t2, ...(this.me.traits.spare && { spare: 'dagger' }) };
    this.calling = null;
    this.catch = '';
    this.ads = 0;
    this.zoomLag = 1;
    this.bloom = 0;
    this.loose = 1;
    this.next = this.burst = this.bolts = this.charge = this.trig = 0;
    this.wantR = this.adsOn = this.ducked = false;
    this.quickT = 0;
    this.gift = null;
    const all = this.G.practice; // no end of ammunition, and the heavy weapon belongs to it
    this.inv = { [pri]: { mag: WEAPONS[pri].mag, res: Infinity } };
    if (spe) this.inv[spe] = { mag: WEAPONS[spe].mag, res: all ? Infinity : (WEAPONS[spe].reserve ?? Infinity) };
    if (all) this.inv[HEAVY] = { mag: WEAPONS[HEAVY].mag, res: Infinity };
    this.inv.knife = { mag: 1, res: Infinity };
    this.heat = this.stabT = 0;
    this.slots = [pri, spe || null, spe ? 'knife' : null, all ? HEAVY : null];
    this.id = pri;
    this.vm.set(pri);
    this.lastId = spe || pri;
  }
  /** Gun Game: this weapon replaces the one in hand, as soon as the hands are free */
  give(id) {
    this.gift = id;
  }
  unwrap() {
    const id = this.gift;
    this.gift = null;
    this.cancelReload();
    this.inv = { [id]: { mag: WEAPONS[id].mag, res: Infinity } };
    this.slots = [id, null, null, null];
    this.equip(id);
    this.lastId = id;
    this.sound.play('pickup', { vol: 0.7 });
  }
  needsAmmo() {
    const s = this.slots?.[1];
    return s && this.inv[s].res < WEAPONS[s].reserveMax;
  }
  /** is there room for what lies there? */
  wants(y) {
    if (y === 'brick') return this.needsAmmo();
    if (y === 'tag') return true;
    return !THROWS[y] || !!this.free(y);
  }
  /** the place in the kit where there is room for one more y */
  free(y) {
    return Object.keys(this.kit).find(k => this.kit[k] === y && this.bag[k] < 1);
  }
  pickup(k) {
    this.sound.play(k.y === 'tag' ? 'tags' : THROWS[k.y]?.ready || 'pickup', { vol: 0.8 });
    if (k.y === 'tag') return;
    if (THROWS[k.y]) {
      const key = this.free(k.y);
      if (key) this.bag[key] = Math.min(1, this.bag[key] + 1);
    } else if (k.y === 'brick') {
      const s = this.slots[1],
        i = this.inv[s],
        w = WEAPONS[s];
      if (!i) return; // another life since asking for it, see roles.js
      i.res = Math.min(w.reserveMax, i.res + w.brick);
      this.hud.toast('Ammo', `${w.name} +${w.brick}`);
    } else {
      this.inv[HEAVY] = { mag: WEAPONS[HEAVY].mag, res: WEAPONS[HEAVY].reserve };
      this.slots[3] = HEAVY;
      this.hud.toast(WEAPONS[HEAVY].name, this.input.press('heavy'));
      if (k.y === 'crate') {
        for (const s of this.slots.slice(0, 2)) if (s) this.refill(s);
        this.stock();
      }
    }
  }
  /** a headshot kill gives five seconds of faster reloads */
  get quick() {
    return Math.max(this.quickT, this.driveT) > this.t ? QUICK.pace : 1;
  }
  dir() {
    return dirFrom(this.yaw + this.rec[1], clamp(this.pitch + this.rec[0], -1.55, 1.55));
  }
  // ---------- frame
  update(dt, I) {
    this.t += dt;
    const me = this.me,
      G = this.G,
      mv = this.mv;
    this.pain(dt, me);
    if (G.replay.step(dt, I.jump || I.fireEdge)) return;
    if (!G.replay.busy && G.winners.step(dt)) return;
    if (!me?.alive) {
      this.comeBack(I.jump);
      this.R.final.u.scope.value = this.scoped = 0;
      this.deathCam(dt);
      this.vm.update(dt, { ...UNSEEN, sunDir: this.world.sun });
      return;
    }
    // after the match and during the countdown you can still look around
    if (G.wait) I = { ...this.input.idle(I), lx: I.lx, ly: I.ly, px: I.px, py: I.py, ads: I.ads, adsEdge: I.adsEdge, slot: I.slot, swap: I.swap };
    else if (G.phase !== 'play') I = { ...this.input.idle(I), lx: I.lx, ly: I.ly, px: I.px, py: I.py };
    const deed = !!(I.use && !this.catch && G.ask('deed', me) && !G.catchable(me));
    if (deed !== this.deed) this.req({ k: 'use', on: +(this.deed = deed) });
    if (deed) I = { ...this.input.idle(I), lx: I.lx, ly: I.ly, px: I.px, py: I.py, crouch: true }; // on one knee, both hands on it
    const S = this.set;
    let act = this.tied;
    if (I.adsEdge && S.adsToggle && this.w.mode !== 'blade') this.adsOn = !this.adsOn;
    const wantAds = this.w.mode !== 'blade' && (S.adsToggle && !I.pad ? this.adsOn : I.ads),
      still = /^plate/.test(this.vm.busy) && !me.traits.run, // both hands are at the vest
      sprint = (I.sprint || (S.autoSprint && I.z < -0.5)) && !wantAds && !I.fire && this.t > this.sprintLock && !act && !still && !this.charge,
      turned = this.look(dt, I);
    if (this.gift && !act) this.unwrap();
    this.walk(dt, { ...I, crouch: S.crouchToggle ? this.duck(I) : I.crouch, ads: this.ads > 0.4, sprint });
    this.abilities(G.phase === 'play' && !G.wait ? dt : 0, dt, I, act);
    act = this.tied; // a streak may have started just now
    this.plating(I, act);
    this.feelAim(dt);
    const { busy: does } = this.vm,
      free = !act || /^prime/.test(does) || does === 'mark' || !!STREAKS[does]; // what is only in the hand can be put away again
    if (free && I.slot >= 0) this.equip(this.slots[I.slot]);
    else if (free && I.swap) {
      // the knife has its own key; from there the wheel leads back to what was in hand before
      const L = this.slots.filter(s => s && s !== 'knife');
      this.equip(this.id === 'knife' ? this.lastId : L[(L.indexOf(this.id) + (I.swap > 0 ? 1 : -1) + L.length) % L.length]);
    }
    const w = this.w,
      it = this.it,
      busy = this.vm.busy;
    if (I.ping && !G.wait) {
      const m = G.meant(me, this.cam.position, this.dir());
      if (m) this.req({ k: 'ping', ...m });
    }
    if (I.reload || this.wantR) this.reload();
    if (it.mag <= 0 && it.res > 0 && this.t > this.next + 0.12 && !I.fireEdge && !busy) this.reload();
    if (I.inspect && !busy && this.ads < 0.1) this.vm.play('inspect');
    if (busy === 'inspect' && (I.fire || wantAds || sprint)) this.cancelReload();
    this.sights(dt, wantAds && !act && (!busy || busy === 'inspect' || busy === 'draw') && this.vm.sprint < 0.6 && !mv.sprinting);
    this.shootLogic(dt, I, act, busy);
    this.smoulder(dt);
    this.bloom = Math.max(0, this.bloom - dt * (w.mode === 'semi' ? 5.5 : 4.2) * (this.t > this.next ? 1.4 : 0.4));
    if (this.t - this.kickT > 0.3) this.loose = 1;
    // recoil: quick rise, eased return
    for (let i = 0; i < 2; i++) {
      this.recT[i] = damp(this.recT[i], 0, this.t < this.recHold ? 0 : w.kickRet, dt);
      this.rec[i] = damp(this.rec[i], this.recT[i], 48, dt);
    }
    const sinY = Math.sin(this.yaw),
      cosY = Math.cos(this.yaw),
      side = mv.vel.x * cosY - mv.vel.z * sinY;
    this.camera(dt, side);
    this.scope(dt, turned);
    this.glints();
    const perSec = 1.1 / Math.max(dt, 0.004);
    this.vm.update(dt, {
      ads: this.ads,
      speed: Math.hypot(mv.vel.x, mv.vel.z),
      vx: side,
      vy: mv.vel.y,
      vz: mv.vel.x * sinY + mv.vel.z * cosY,
      grounded: mv.grounded,
      sprint: mv.sprinting,
      raise: me.traits.raise,
      sliding: mv.sliding,
      dx: clamp(turned.yaw * perSec, -8, 8),
      dy: clamp(turned.pitch * perSec, -8, 8),
      sun: this.sun,
      sunDir: this.world.sun,
      over: Math.max(this.quickT, this.driveT) > this.t ? 1 : 0,
      mag: it.mag,
      trigger: I.fire,
      charge: this.charge / (w.charge || 1),
      hidden: this.scoped > 0.3
    });
    mv.show(me.s);
    // others and the film see where the weapon points, not where it would without its recoil
    me.s.yaw += this.rec[1];
    me.s.pitch = clamp(me.s.pitch + this.rec[0], -1.55, 1.55);
    me.s.ads = this.ads > 0.5;
    me.s.weapon = this.id;
    if (this.shown !== this.vm.main) setAct(me.s, (this.shown = this.vm.main)?.name);
    if (G.shines(me)) G.point(me, this.cam.position, this.dir(), this.vm.thingWorld(this.cam, 'pointer', 0, 0.056, -0.085));
    this.lockOn();
    // the launcher is thrown away once it is empty, in the hand or not
    const tube = this.inv[HEAVY];
    if (tube && tube.mag <= 0 && tube.res <= 0 && !act && (this.id !== HEAVY || this.t > this.next)) {
      if (this.id === HEAVY) this.equip(this.lastId === HEAVY || !this.inv[this.lastId] ? this.slots[0] : this.lastId);
      this.slots[3] = null;
      delete this.inv[HEAVY];
    }
  }
  /** colour at the edges, muffled sound and heartbeat when hurt; the short flash after a kill */
  pain(dt, me) {
    const u = this.R.final.u;
    this.hurtV = damp(this.hurtV, 0, 3.5, dt);
    this.killV = damp(this.killV, 0, 5.5, dt);
    this.flash = damp(this.flash, 0, 9, dt);
    this.lowV = damp(this.lowV, me?.alive && me.sh <= 0 && me.hp < 60 ? 1 - me.hp / 75 : 0, 5, dt);
    u.kill.value = this.killV;
    u.hurt.value = this.hurtV;
    u.low.value = this.lowV;
    u.flash.value = this.flash;
    this.glare = Math.max(0, this.glare - dt);
    u.white.value = this.glare && me?.alive ? smooth(clamp(this.glare / Math.min(1.6, this.glareN * 0.7), 0, 1)) : 0;
    if (this.driveT && this.t >= this.driveT) {
      this.driveT = 0;
      this.sound.play('driveend', { vol: 0.8, wet: 0.1 });
    }
    this.deaf = Math.max(0, this.deaf - dt * 0.42);
    this.sound.setLow(this.dead ? 0.55 : Math.max(this.lowV * 0.35, smooth(this.deaf * 1.4) * 0.72));
    if (this.lowV > 0.2 && (this.heart -= dt) < 0) {
      this.heart = 0.75;
      this.sound.play('heart', { vol: this.lowV, wet: 0 });
    }
  }
  /** mouse and stick turn the view, less so through a sight; returns by how much */
  look(dt, I) {
    const S = this.set,
      up = S.invert ? -1 : 1,
      aimed = this.w.scoped ? S.scopeSens : S.adsSens,
      zs = lerp(1, aimed / Math.pow(this.w.zoom, 0.92), smooth(this.ads));
    let yaw = -I.lx * S.sens * 0.00115 * zs,
      pitch = -I.ly * S.sens * 0.00115 * zs * up;
    if (I.pad) {
      const a = this.assist(I),
        curve = x => Math.sign(x) * Math.pow(Math.abs(x), 1.7),
        q = (S.padSens ?? 5) * 0.62 * zs * a.slow;
      yaw += -curve(I.px) * q * dt + a.yaw;
      pitch += -curve(I.py) * q * 0.72 * dt * up + a.pitch;
    }
    // pulling down against the recoil uses it up first
    if (pitch < 0 && this.recT[0] > 0) {
      const c = Math.min(this.recT[0], -pitch);
      this.recT[0] -= c;
      this.rec[0] -= c;
      pitch += c;
    }
    this.mv.yaw = this.yaw += yaw;
    this.mv.pitch = this.pitch = clamp(this.pitch + pitch, -1.53, 1.53);
    return { yaw, pitch };
  }
  /** crouching with a key that is tapped: until the next tap, a jump, a sprint or the end of a slide */
  duck(I) {
    const { mv } = this,
      slid = this.slid && !mv.sliding;
    this.slid = mv.sliding;
    if (I.crouchEdge) this.ducked = !this.ducked;
    else if (I.jump || slid || (I.sprint && mv.crouch >= 1 && !mv.sliding)) this.ducked = false;
    return this.ducked;
  }
  walk(dt, inp) {
    const mv = this.mv,
      map = this.world.map;
    mv.speedMul = this.w.move * (this.driveT > this.t ? STREAKS.drive.speed : 1) * (roleOf(this.me).speed || 1) * this.G.haste(this.me, this.id);
    const moved = mv.advance(inp, dt, h => {
      if (this.superT <= 0) return;
      this.superT -= h;
      if (this.superT < 0.3) mv.vel.set(mv.vel.x * 0.98, -30, mv.vel.z * 0.98);
      if (this.superT <= 0) this.landSlam();
    });
    // a key press between two steps waits for the next one
    if (!moved) {
      if (inp.jump) mv.jumpBuf = 0.13;
      if (inp.crouchEdge) mv.wantSlide = true;
    }
    const pad = mv.launch(map.pads);
    if (pad) {
      this.sound.play('pad', { vol: 0.9 });
      this.fovK.kick(14);
      this.dip.kick(-1);
      for (let i = 0; i < 18; i++)
        this.fx.spawn({
          p: pad.a.clone().add(V(rnd(-0.8, 0.8), 0.2, rnd(-0.8, 0.8))),
          v: V(pad.v.x * 0.2, rnd(3, 9), pad.v.z * 0.2),
          life: 0.6,
          r: 2.4,
          g: 2.6,
          b: 2.8,
          s0: 0.04,
          s1: 0.01,
          len: 0.1,
          k: 1
        });
    }
    for (const e of mv.ev) FEEL[e].call(this, mv);
    mv.ev.length = 0;
    if (this.slideS && !mv.sliding) {
      this.slideS.stop();
      this.slideS = null;
    }
    if (mv.sliding && Math.random() < dt * 40) this.fx.smoke(mv.pos.clone(), V(0, 1, 0), 1, 0.35, 0.5);
    const speed = Math.hypot(mv.vel.x, mv.vel.z);
    // a foot comes down whenever the weapon is at the lowest point of its bob
    const foot = Math.floor(this.vm.phase / Math.PI);
    if (foot !== this.foot && mv.grounded && !mv.sliding && speed > 1) {
      const ground = this.world.ground(mv.pos);
      this.sound.step(ground, ownStep(loudness(speed, mv.crouch, ground)));
    }
    this.foot = foot;
    if (mv.pos.y < map.killY) {
      if (!this.fell) this.req({ k: 'fall' });
      this.fell = true;
      mv.vel.set(0, 0, 0);
      mv.pos.y = map.killY + 0.01;
    }
  }
  /** grenade, melee and streaks; the first two charge only while the match runs */
  abilities(charge, dt, I, act) {
    if (this.G.practice) charge *= PRACTICE.charge;
    for (const k of ['t1', 't2']) if (this.kit[k]) this.bag[k] = Math.min(1, this.bag[k] + charge / THROWS[this.kit[k]].cd);
    this.mel = Math.min(1, this.mel + charge / ABILITIES.melee.cd);
    this.meleeCd -= dt;
    // a grenade stays in the hand as long as the key is down, and so it does after the match
    if (this.calling?.u === 'strike') this.point(charge, I);
    else if (this.vm.waiting && charge && !I[HANDS.find(h => h[1] === this.vm.busy)?.[2]]) this.vm.play(this.vm.main.c.next, this.vm.main.pace);
    if (I.useEdge) this.useT = this.t + GRASP;
    if (act) return;
    if (this.useT > this.t && charge && this.throwBack()) return;
    if (I.streak) this.nextStreak();
    const tier = I.super ? this.readyTier() : I.cast;
    if (charge && this.me.got[tier]) this.castStreak(tier);
    else if (I.melee && this.meleeCd <= 0) {
      this.handsFree();
      this.meleeCd = 0.75;
      const t = this.near(5.8, 22);
      this.vm.play('melee');
      this.swing();
      if (t) this.lunge(t);
    } else
      for (const [key, clip, action] of HANDS)
        if (I[action + 'Edge'] && this.kit[key] && this.bag[key] >= 1) {
          this.handsFree();
          return this.vm.play(clip, THROWS[this.kit[key]].pace);
        }
  }
  /** a grenade of the enemy within reach: asks the host for it; true if there is one */
  throwBack() {
    const q = this.G.catchable(this.me);
    if (!q) return false;
    this.useT = 0;
    this.req({ k: 'grab', o: q.id, n: q.n });
    return true;
  }
  /** the host says it is ours: off with it, where the player looks */
  caught(ty) {
    if (!this.me?.alive) return;
    this.handsFree();
    this.calling = null;
    this.catch = BLAST[ty].cause;
    this.vm.kit = { ...this.kit, t1: this.catch };
    this.sound.play('cloth', { vol: 0.8 });
    this.vm.play('throw');
  }
  /** the hand is empty again */
  putBack() {
    this.catch = '';
    this.vm.kit = this.kit;
  }
  /** a caught grenade that cannot fly any more falls to the ground */
  dropCaught() {
    if (!this.catch) return;
    this.G.launch(this.me, THROWS[this.catch].ty, chestOf(this.me.s), V(rnd(-1, 1), 1, rnd(-1, 1)), true);
    this.putBack();
  }
  /** a flash right in front of the eyes: nothing but white for most of s seconds */
  blinded(s) {
    this.glare = this.glareN = Math.max(this.glare, s);
    if (s > this.deaf * 2) this.sound.play('tinnitus', { vol: 0.3 * Math.min(1, s / 2), wet: 0, vary: 0.02, front: true });
    this.deaf = Math.max(this.deaf, Math.min(1.1, s / 2));
  }
  /** something sticks to us */
  glued() {
    this.sound.play('sticky', { vol: 1, wet: 0 });
    this.vm.sRot.kick(60, rnd(-40, 40), rnd(-60, 60));
  }
  /** tells everybody, and the own film, about a punch or a swing of the knife (s: see BLADE_CLIPS) */
  swing(s) {
    this.req({ k: 'slap', s });
    this.G.replay.note({ k: 'slap', id: this.G.myId, s });
  }
  handsFree() {
    this.cancelReload();
    this.charge = this.burst = 0;
  }
  lunge(t) {
    const mv = this.mv,
      d = t.s.p.clone().sub(mv.pos),
      L = d.length();
    if (L > 1.6) {
      d.y *= 0.6;
      mv.pullT = 0;
      mv.vel.copy(d.normalize().multiplyScalar(Math.min(15, 5 + L * 2)));
      mv.grounded = false;
      mv.pos.y += 0.02;
    }
    this.fovK.kick(8);
  }
  /** raising and lowering the sights */
  sights(dt, up) {
    const w = this.w;
    this.ads = clamp(this.ads + ((up ? 1 : -1.25) * dt) / (w.ads * this.me.traits.ads), 0, 1);
    if (up && this.ads < 0.15 && !this.adsS) {
      this.sound.play('cloth', { vol: 0.35, rate: 1.4 });
      if (w.scoped) this.sound.play('scopein', { vol: 0.6, delay: w.ads * 0.5, wet: 0 });
      this.adsS = true;
    }
    if (!up && this.scoped > 0.5 && this.adsS) this.sound.play('scopein', { vol: 0.35, rate: 0.75, wet: 0 });
    this.adsS &&= up;
  }
  camera(dt, side) {
    const { cam, mv, vm, t } = this;
    this.dip.step(dt);
    this.fovK.step(dt);
    this.rollK.step(dt);
    this.camR = damp(this.camR, clamp(vm.camRoll || 0, -0.05, 0.05), 12, dt);
    this.shake = Math.max(0, this.shake - dt * 2.6);
    this.quake = Math.max(0, this.quake - dt * 1.15);
    this.roll = damp(this.roll, clamp(-side * 0.0022, -0.02, 0.02) + (mv.sliding ? 0.045 : 0), 9, dt);
    this.sprF = damp(this.sprF, mv.sprinting ? 1 : mv.sliding ? 1.4 : 0, 8, dt);
    this.eyeH = damp(this.eyeH || mv.eye, mv.eye, 30, dt);
    cam.position.lerpVectors(mv.prev, mv.pos, mv.acc / STEP);
    cam.position.y += this.eyeH * (this.me.s.big || 1) + this.dip.x * 0.09 * (1 - 0.5 * this.ads);
    const sh = this.shake * this.shake * (this.set.shake ?? 1),
      n = f => Math.sin(t * f) * 0.6 + Math.sin(t * f * 1.7 + 2) * 0.4,
      calm = 1 / Math.max(1, this.R.zoom), // a scope would magnify the jolts and pull the picture off the aim
      deep = this.quake * this.quake * (this.set.shake ?? 1),
      sway = (f, o) => Math.sin(t * f + o) * 0.65 + Math.sin(t * f * 1.63 + o * 2) * 0.35,
      bob = vm.bobA * (1 - this.ads) * 0.0035;
    cam.position.y += sway(23, 1) * 0.035 * deep;
    cam.rotation.set(
      clamp(this.pitch + this.rec[0], -1.55, 1.55) +
        (n(71) * 0.02 * sh + sway(19, 0) * 0.011 * deep + this.dip.v * 0.0016) * calm +
        Math.cos(vm.phase * 2) * bob * 0.5,
      this.yaw + this.rec[1] + (n(63) * 0.02 * sh + sway(16, 2) * 0.008 * deep) * calm,
      this.roll + this.camR + this.rollK.x * calm + n(55) * 0.03 * sh + sway(13, 4) * 0.028 * deep + Math.sin(vm.phase) * bob,
      'YXZ'
    );
    this.zoomLag = damp(this.zoomLag, 1, 20, dt);
    const wide = this.sprF * 0.07 * (1 - this.ads) + this.fovK.x * PUNCH * (1 - 0.5 * this.ads);
    this.R.setFov((lerp(1, this.w.zoom, smooth(this.ads)) * this.zoomLag) / (1 + wide));
    cam.updateMatrixWorld();
    this.sound.listener(cam.position, dirFrom(this.yaw, 0));
    this.sunT -= dt;
    if (this.sunT < 0) {
      this.sunT = 0.08;
      this.sun = this.world.sunAt(cam.position);
      this.roof += ((this.world.col.ray(cam.position, UP, 14) ? 1 : 0) - this.roof) * 0.3;
      // one look at a time, each in another direction
      this.turn += 2.4;
      this.walls += ((this.world.col.ray(cam.position, V(Math.sin(this.turn), 0.08, Math.cos(this.turn)), 40)?.dist ?? 40) - this.walls) * 0.12;
      this.sound.stand(this.roof, clamp((this.walls - 4) / 20, 0, 1));
    }
  }
  /** the round view through a scope, with its shadow and range finder */
  scope(dt, turned) {
    const w = this.w,
      u = this.R.final.u,
      [sx, sy] = this.sw;
    this.scoped = w.scoped ? smooth((this.ads - 0.72) / 0.22) : 0;
    u.scope.value = this.scoped;
    u.dark.value = w.fullScope ? 1 : 0.9; // around a combat scope you still see something move
    // the lens shadow follows fast turns a little, never enough to hide what you aim at
    const lag = v => clamp((v / Math.max(dt, 0.004)) * 0.012, -0.035, 0.035);
    sx.t = lag(turned.yaw) + Math.sin(this.t * 0.9) * 0.003;
    sy.t = lag(-turned.pitch) + Math.sin(this.t * 1.7) * 0.003;
    sx.step(dt);
    sy.step(dt);
    u.sw.value.set(clamp(sx.x, -0.06, 0.06), clamp(sy.x, -0.06, 0.06));
    if (this.scoped <= 0.5) return;
    const p = this.cam.position,
      h = this.world.col.ray(p, this.dir(), 400);
    this.range = Math.min(h ? h.dist : 999, this.aim?.p ? this.aim.p.s.p.distanceTo(p) : 999);
  }
  strike() {
    const t = this.near(ABILITIES.melee.range, 42);
    this.shake = Math.min(1, this.shake + 0.25);
    if (!t) {
      const h = this.world.col.ray(this.cam.position, this.dir(), 2);
      if (h) {
        this.sound.play('thunk');
        this.fx.impact(h.point, h.normal, h.mat, 1);
        this.vm.impact();
      }
      return;
    }
    const ch = this.mel >= 1,
      { dmg, base } = ABILITIES.melee,
      hit = ch ? dmg : base,
      d = this.dir();
    if (ch) this.mel = 0;
    const c = chestOf(t.s);
    this.sound.play('punch', { vol: 1 });
    this.vm.impact();
    this.predict(t, t.gadget ? hit : punch(hit, t.hp + t.sh - (this.awaits(t) ? t.pend : 0)), 'melee', false, c);
    this.shake = Math.min(1, this.shake + 0.45);
    this.input.rumble(0.8, 0.6, 120);
    this.fx.ball(c, 0.9, ch ? [2.6, 2.8, 3.2] : [1.2, 1.2, 1.3], 0.22);
    const f = V(d.x, 0, d.z).normalize();
    this.req({ k: 'hit', t: t.id, d: hit, c: 0, w: 'melee', q: [f.x, 0.35, f.z], ...this.G.style(this.me) });
    if (ch) this.req({ k: 'push', t: t.id, v: [f.x * 12, 5.5, f.z * 12] });
    this.mv.vel.multiplyScalar(0.35);
  }

  shakeAt(p, r) {
    const d = this.cam.position.distanceTo(p),
      open = this.world.col.los(p.clone().setY(p.y + 0.3), this.cam.position) ? 1 : 0.55,
      near = clamp(1.1 - d / (r * 1.5), 0, 1) * open;
    this.shake = Math.min(1, this.shake + clamp(1.1 - d / (r * 3.2), 0, 0.9) * open);
    this.quake = Math.max(this.quake, clamp(1.15 - d / (r * 4.5), 0, 1) * (0.5 + 0.5 * open));
    // right beside it the ears ring and everything else sounds dull for a while
    if (near > 0.25 && !this.dead) {
      if (near > this.deaf) this.sound.play('tinnitus', { vol: 0.3 * near, wet: 0, vary: 0.02, front: true });
      this.deaf = Math.max(this.deaf, near);
    }
    if (d < r) this.flash = Math.max(this.flash, 0.5 * (1 - d / r));
  }
  /** taking damage has to be felt at once: sound, a jolt of the view, colour at the edges, splinters from that side */
  hurt(e, b) {
    const shield = e.sh > 0,
      k = clamp(e.d / 60, 0.3, 1.2) * (shield || e.br ? this.me.traits.jolt : 1);
    this.hurtV = Math.min(1, Math.max(this.hurtV, 0.35) + e.d / 100);
    this.shake = Math.min(1, this.shake + (0.1 + e.d / 200) * Math.min(1, k * 2));
    this.sound.play(shield ? 'hurtshield' : 'hurt', { vol: clamp(0.8 + e.d / 120, 0, 1.3), wet: 0, vary: 0.06 });
    if (e.br) this.sound.play('platebreak', { vol: e.br > 1 ? 1 : 0.7, wet: 0.1 });
    if (e.br > 1) this.sound.play('shieldbreak', { vol: 1, wet: 0.1 });
    this.hud.hurt(e.d, b && b !== this.me ? b.s.p : null);
    this.recT[0] += rnd(0.5, 1) * D * k;
    this.recT[1] += rnd(-0.7, 0.7) * D * k;
    this.input.rumble(0.4 + 0.5 * k, 0.5, 110);
    this.vm.sRot.kick(rnd(-90, 90) * k, rnd(-60, 60) * k, rnd(-120, 120) * k);
  }
  die(e, b) {
    for (const s of [this.ch, this.slideS]) s?.stop();
    this.dropCaught();
    // whatever has not left the hand yet stays there, and its charge with it
    this.vm.stop();
    this.calling = null;
    const p = this.cam.position.clone(),
      dir = this.dir();
    this.dead = { t: 0, e, at: this.G.time, by: b && b.id !== this.G.myId ? b : null, p, dir, look: p.clone().addScaledVector(dir, 6) };
    this.sound.play(e.c ? 'critkill' : 'kill', { vol: 0.5, rate: 0.6 });
    if (!this.dead.by || !this.set.killcam || UNMANNED.includes(e.w)) this.dead.cam = 'over';
    this.hud.died(e, b);
    this.bolts = 0;
    this.superT = 0;
    this.input.rumble(1, 1, 250);
  }
  /** dead: first the killcam, then back into the match; a jump or a click skips it */
  comeBack(skip) {
    const d = this.dead;
    if (!d || d.went || this.G.phase !== 'play') return;
    if (skip && d.t > 0.4) d.cam = 'over';
    if (!d.cam && d.t > CAM_DELAY) d.cam = this.G.replay.killcam(d.e, d.at) ? 'on' : 'over';
    if (d.cam !== 'over') return;
    if (this.G.mode.rounds) return void this.follow(skip);
    d.went = true;
    this.req({ k: 'go' });
  }
  /** no way back in this round: the camera goes to somebody of the own team, a jump or a click changes to the next one */
  follow(next) {
    const d = this.dead,
      L = this.G.roster.filter(p => p.alive && p.team === this.me.team);
    if (d.t < 1.4) return;
    if (!d.mate?.alive || (next && this.t - d.since > 0.3)) {
      d.mate = L[(L.indexOf(d.mate) + 1) % L.length];
      d.since = this.t;
    }
  }
  /** a replay has given the camera back */
  unwatch() {
    if (this.dead?.cam === 'on') this.dead.cam = 'over';
    this.vm.kit = this.kit;
    this.vm.set(this.id, true);
  }
  deathCam(dt) {
    const c = this.cam,
      d = this.dead;
    if (!d) {
      const t = this.t * 0.05;
      c.position.set(Math.sin(t) * 26, 12, Math.cos(t) * 26);
      c.lookAt(0, 3, 0);
      this.R.setFov(1);
      c.updateMatrixWorld();
      return;
    }
    d.t += dt;
    if (d.mate?.alive) {
      // over the shoulder
      const s = d.mate.s,
        head = headOf(s),
        way = dirFrom(s.yaw, clamp(s.pitch, -0.6, 0.5)),
        eye = head
          .clone()
          .addScaledVector(way, -2.6)
          .add(V(way.z * -0.5, 0.35, way.x * 0.5)),
        from = eye.clone().sub(head),
        L = from.length(),
        wall = this.world.col.ray(head, from.normalize(), L + 0.2);
      if (wall) eye.copy(head).addScaledVector(from, Math.max(0.1, wall.dist - 0.25));
      const cut = d.since === this.t || !d.eye;
      d.eye = cut ? eye : d.eye.lerp(eye, 1 - Math.exp(-14 * dt));
      c.position.copy(d.eye);
      c.up.set(0, 1, 0);
      c.lookAt(d.look.copy(head).addScaledVector(way, 12));
      this.R.setFov(1);
      c.updateMatrixWorld();
      return this.sound.listener(c.position, way);
    }
    const k = smooth(d.t / 1.2),
      back = V(d.dir.x, 0, d.dir.z)
        .normalize()
        .multiplyScalar(-3.2 * k);
    const base = d.p.clone();
    if (base.y < -8) base.y = -8;
    const to = base
        .clone()
        .add(back)
        .add(V(0, 0.9 * k, 0)),
      v = to.clone().sub(base),
      L = v.length();
    if (L > 0.05) {
      const h = this.world.col.ray(base, v.normalize(), L + 0.2);
      if (h) to.copy(base).addScaledVector(v, Math.max(0, h.dist - 0.25));
    }
    c.position.copy(to);
    const target =
      d.by?.alive && d.t > 0.5
        ? chestOf(d.by.s)
        : base
            .clone()
            .addScaledVector(d.dir, 4)
            .add(V(0, -0.8 * k, 0));
    d.look.lerp(target, 1 - Math.exp(-4 * dt));
    c.up.set(0, 1, 0);
    c.lookAt(d.look);
    this.R.setFov(1.05);
    c.updateMatrixWorld();
    this.sound.listener(c.position, d.look.clone().sub(c.position).normalize());
  }
  req(m) {
    this.G.req(m);
  }
}
Object.assign(Local.prototype, Gunplay, Aim, LocalStreaks, LocalPerks);
