// Streaks as the local player triggers them: which one a key uses, and what happens at this machine. Numbers live in weapons/data.js,
// the count and everything the others see in game/streaks.js.
import { V, dirFrom } from '../util.js';
import { CASTS } from '../keys.js';
import { BLAST, STREAKS, WEAPONS } from '../weapons/data.js';

/** what the key does, called with the local player as `this`. Whatever needs a place leaves the hand first, see callIn() */
const CAST = {
  uav() {
    this.use('uav');
  },
  jam() {
    this.use('jam');
  },
  ammo() {
    for (const id in this.inv) this.refill(id);
    this.gren = 1;
    this.sound.play('pickup', { vol: 1 });
    this.use('ammo');
  },
  strike() {
    // under a roof the shells come down beside it, if there is open sky anywhere near
    const at = this.aimPoint(STREAKS.strike.range);
    this.throwTo('strike', at && (this.G.skySpot(at) || at), 'No target', 'Aim at the ground');
  },
  crate() {
    const at = this.aimPoint(STREAKS.crate.range);
    this.throwTo('crate', at && this.G.skySpot(at), 'No room', 'Aim at the ground under open sky');
  },
  sentry() {
    this.throwTo('sentry', this.G.standAt(this.mv.pos, this.yaw), 'No room', 'It needs level ground in front of you');
  },
  drone() {
    this.throwTo('drone', this.mv.pos.clone().add(V(0, 1.1, 0)));
  },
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
    this.cancelReload();
    this.charge = 0;
    CAST[this.me.got[tier]].call(this);
  },
  throwTo(u, at, title, hint) {
    if (!at) return this.hud.toast(title, hint);
    this.calling = { u, at };
    this.vm.play('prime');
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
  /** it has left the hand */
  callIn() {
    const { u, at } = this.calling;
    this.calling = null;
    this.use(u, at);
    if (u === 'strike') this.G.strike(this.me, at);
  },
  /** all the ammunition a weapon can take */
  refill(id) {
    const w = WEAPONS[id],
      i = this.inv[id];
    i.mag = w.mag;
    if (i.res !== Infinity) i.res = w.reserveMax;
  },
  /** ground under the crosshair, also when aiming at a wall */
  aimPoint(range) {
    const col = this.world.col,
      d = this.dir(),
      h = col.ray(this.cam.position, d, range);
    if (!h) return null;
    const p = h.point.clone().addScaledVector(h.normal, 0.3),
      g = col.ray(p, V(0, -1, 0), 14);
    return g ? g.point.clone() : p;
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
