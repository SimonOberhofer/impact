// Streaks as the local player triggers them: which one a key uses, and what happens at this machine. Numbers live in weapons/data.js,
// the count and everything the others see in game/streaks.js.
import { V, dirFrom } from '../util.js';
import { CASTS } from '../keys.js';
import { BLAST, STREAKS, WEAPONS } from '../weapons/data.js';
import { VIEW, paint, planOf } from '../weapons/screens.js';

/**
 * Most streaks are called with a device: the hand has it for about a second, and the call goes out in the middle of that, see
 * callIn(). Until then a change of weapon puts it away and nothing is lost. These two act on the body at once instead
 */
const CAST = {
  drive() {
    this.driveT = this.t + STREAKS.drive.dur;
    this.vm.play('boost');
    this.flash = 0.35;
    this.fovK.kick(16);
    this.use('drive');
  },
  slam() {
    this.superT = 0.72;
    this.vm.play('super');
    const f = dirFrom(this.yaw, 0),
      mv = this.mv;
    mv.impulse(V(f.x * 4, 10.5, f.z * 4));
    mv.launched = 0;
    mv.jumps = 2;
    this.fovK.kick(20);
    this.use('slam');
  }
};

/** where it goes, for those that need a place; null if there is none */
const PLACE = {
    strike() {
      return this.G.strikeSpot(this.cam.position, this.dir());
    },
    crate() {
      const at = this.aimPoint(STREAKS.crate.range);
      return at && this.G.skySpot(at);
    },
    sentry() {
      return this.G.standAt(this.mv.pos, this.yaw);
    },
    drone() {
      return this.mv.pos.clone().add(V(0, 1.1, 0));
    }
  },
  /** what the player reads without a place */
  NOWHERE = {
    strike: ['No target', 'Aim at the ground'],
    crate: ['No room', 'Aim at the ground under open sky'],
    sentry: ['No room', 'It needs level ground in front of you']
  },
  /** what happens at this machine when the call goes out */
  OUT = {
    ammo() {
      for (const id in this.inv) this.refill(id);
      this.stock(this.bag.spare);
      this.sound.play('pickup', { vol: 1 });
    },
    strike(at) {
      this.G.strike(this.me, at);
    },
    crate(at) {
      this.G.throwFlare(this.vm.thingWorld(this.cam, 'torch'), at);
    }
  };

export const LocalStreaks = {
  /** the tier the controller uses: the one picked last, else the best one that is ready; -1 without any */
  readyTier() {
    const { got } = this.me;
    return got[this.pick] ? this.pick : got.findLastIndex(Boolean);
  },
  /** the host has counted enough kills for a streak */
  earned(tier) {
    const S = STREAKS[this.me.got[tier]];
    this.pick = tier;
    this.sound.play('heavy', { vol: 0.5, rate: 1.5 });
    this.hud.toast(`${S.name} ready`, this.input.press(this.input.usingPad ? 'super' : CASTS[tier]));
  },
  /** the one the other button goes to, -1 unless several are ready */
  otherTier() {
    const { got } = this.me,
      now = this.readyTier();
    for (let i = 1; i < got.length; i++) if (got[(now + i) % got.length]) return now < 0 ? -1 : (now + i) % got.length;
    return -1;
  },
  /** the controller chooses another one of those that are ready */
  nextStreak() {
    const i = this.otherTier();
    if (i < 0) return;
    this.pick = i;
    this.sound.play('cloth', { vol: 0.5 });
  },
  castStreak(tier) {
    const u = this.me.got[tier];
    this.cancelReload();
    this.charge = this.burst = 0;
    if (CAST[u]) return CAST[u].call(this);
    if (this.skyFull(u)) return;
    const at = PLACE[u]?.call(this);
    // the pointer can still look for its target
    if (PLACE[u] && !at && u !== 'strike') return this.hud.toast(...NOWHERE[u]);
    this.calling = { u, at };
    this.vm.play(u);
  },
  /** one of a kind for each side: says so if the sky is taken, and the streak is kept */
  skyFull(u) {
    const left = this.G.airspace(this.me, u);
    if (left) this.hud.toast('Airspace occupied', `${STREAKS[u].name} still up for ${Math.ceil(left)} s`);
    return left > 0;
  },
  /** the laser pointer is out: the trigger picks the place, the key of any streak puts it away again */
  point(charge, I) {
    const c = this.calling;
    if (this.vm.busy !== 'strike') return;
    if (I.cast >= 0 && this.vm.waiting) {
      this.calling = null;
      this.sound.play('cloth', { vol: 0.5 });
      return this.vm.stop();
    }
    c.go ||= I.fireEdge; // also while it is still on its way up
    if (!c.go || !charge || !this.vm.waiting) return;
    c.go = false;
    c.at = PLACE.strike.call(this);
    if (c.at) this.vm.play('mark');
    else this.hud.toast(...NOWHERE.strike);
  },
  /** tells the host and takes it off the belt at once; what comes back a moment later says the same */
  use(u, at) {
    const { got } = this.me,
      i = got.indexOf(u);
    if (!['slam', 'ammo'].includes(u)) this.sound.play('superup', { vol: 0.8, rate: 1.4 });
    this.G.req({ k: 'sup', u, ...(at && { p: at.toArray(), y: this.yaw }) });
    if (i >= 0) got[i] = null;
    this.input.rumble(0.5, 0.8, 400);
  },
  /** the button is pressed, or it has left the hand: to where the player looks by now, if that is a place */
  callIn() {
    const { u, at: first } = this.calling,
      at = PLACE[u] ? (u !== 'strike' && PLACE[u].call(this)) || first : undefined; // that place is picked already
    this.calling = null;
    if (this.G.phase !== 'play') return;
    if (this.skyFull(u)) return; // somebody else of the team was faster
    if (PLACE[u] && !at) return this.hud.toast(...NOWHERE[u]);
    OUT[u]?.call(this, at);
    this.use(u, at);
  },
  /** what the screen in the hand shows, t: seconds since the call, touch: what the thumb did, see touches() */
  watch(name, t, touch) {
    const { G, mv, yaw } = this,
      foes = name === 'uav' && t > 0 ? [...G.players.values()].filter(p => p.alive && G.enemy(this.me, p) && !G.unseen(p)).map(p => p.s.p) : [];
    paint(name, t, { plan: planOf(G.nav, this.world.map.bounds), me: { p: mv.pos, yaw }, foes, touch });
    if (name === 'drone') this.flyAlong(t);
  },
  /** the picture of the drone: from above the own head at first, then from wherever it is. A camera like this sends 15 a second */
  flyAlong(t) {
    if (t > -0.1 && this.t - this.seenT < 1 / 15) return;
    if (this.t - this.seenT < 0.15 && t <= -0.1) return; // nothing moves yet
    this.seenT = this.t;
    const g = [...this.G.gadgets.values()].find(g => g.y === 'drone' && g.owner === this.me),
      yaw = g ? g.s.yaw : this.yaw,
      p = g ? g.m.position.clone() : this.mv.pos.clone().add(V(0, 2 + 0.6 * Math.max(0, t + 0.4), 0));
    p.addScaledVector(dirFrom(yaw, 0), 0.35);
    this.R.inset(VIEW, p, yaw, -0.22);
  },
  /** all the ammunition a weapon can take */
  refill(id) {
    const w = WEAPONS[id],
      i = this.inv[id];
    i.mag = w.mag;
    if (i.res !== Infinity) i.res = w.reserveMax ?? w.reserve; // the heavy weapon carries nothing but what is in it
  },
  /** ground under the crosshair, also when aiming at a wall */
  aimPoint(range) {
    return this.G.groundAt(this.cam.position, this.dir(), range);
  },
  landSlam() {
    const p = this.mv.pos.clone().add(V(0, 0.2, 0)),
      h = this.world.col.ray(p, V(0, -1, 0), 12);
    if (h) p.copy(h.point).add(V(0, 0.2, 0));
    this.G.boomFx(p, 's', this.G.myId);
    this.req({ k: 'boom', ty: 's', n: -1, p: [p.x, p.y, p.z] });
    this.G.area(this.me, p, BLAST.s);
    this.shake = 1;
    this.flash = 0.8;
    this.input.rumble(1, 1, 400);
  }
};
