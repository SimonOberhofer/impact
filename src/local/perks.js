// What perks and plates ask of the local player: the hand that puts plates in, grenades that recharge, and the feeling of being aimed at.
import { V, clamp } from '../util.js';
import { PLATES } from '../weapons/data.js';
import { chestOf, headOf } from '../game/player.js';
import { aimsAt, shieldOf } from '../game/perks.js';

/** seconds for which a plate that is in waits for the host to say so */
const WAIT = 0.6;
/** seconds between two looks, and for which the warning stays */
const SENSE = { every: 0.1, lasts: 0.7 };

export const LocalPerks = {
  /** a plate that is in, but which the host does not know of yet */
  pending() {
    return this.putT > this.t && this.me.sh <= this.putSh;
  },
  /** how far the next plate is, from 0 to 1 */
  going() {
    const { main: m, busy } = this.vm;
    if (this.pending()) return 1;
    return !/^plate/.test(busy) || this.vm.passed('plate') ? 0 : clamp(m.t / m.ev.find(e => e[1] === 'plate')[0], 0, 1);
  },
  /** one plate after the other goes in as long as the key is down. A shot, a reload or whatever else needs the hands ends that; let go of
      the key, and the one in the hand still goes in */
  plating(I, act) {
    const { vm, me } = this,
      { hand, pace } = me.traits;
    const room = hand && me.sh + (this.pending() ? PLATES.hp : 0) < shieldOf(me) - 0.5;
    if (/^plate/.test(vm.busy)) {
      if (I.fire || I.fireEdge || I.reload) this.cancelReload();
      else if (I.plate && room && vm.main.t >= vm.main.c.back * vm.main.dur) vm.play('plate2', pace);
      return;
    }
    if (!I.plate || act || !room || I.fire || this.trig > this.t || this.burst || this.charge) return;
    this.cancelReload();
    if (!vm.busy) vm.play('plate', pace);
  },
  /** it has clicked into place */
  plated() {
    const { me } = this,
      last = me.sh + PLATES.hp > shieldOf(me) - 0.5;
    this.putSh = me.sh;
    this.putT = this.t + WAIT;
    if (last) this.sound.play('shieldup', { vol: 0.5, vary: 0, wet: 0.1 }); // all of them are in
    this.input.rumble(0.3, 0.3, 60);
    this.req({ k: 'plate' });
  },
  /** recharges the grenades by that share of one; a throwing knife out of a kill is no grenade */
  recharge(n) {
    for (const key of ['t1', 't2']) if (this.kit[key]) this.bag[key] = Math.min(1, this.bag[key] + n);
  },
  /** who aims at us from where we cannot see them? */
  feelAim(dt) {
    const { G, watched } = this;
    for (const [p, w] of watched) if (w.till <= this.t || !p.alive) watched.delete(p);
    if (!this.me.traits.sense || (this.lookT = (this.lookT || 0) - dt) > 0) return;
    this.lookT = SENSE.every;
    const me = chestOf(this.me.s),
      view = this.dir(),
      wide = Math.cos((((this.R.hfov / 2) * Math.PI) / 180) * 0.92);
    for (const p of G.players.values()) {
      if (!p.alive || !G.enemy(this.me, p) || headOf(p.s, V()).sub(me).normalize().dot(view) > wide || !aimsAt(G, p, this.me)) continue;
      const till = this.t + SENSE.lasts,
        w = watched.get(p);
      if (w) w.till = till;
      else {
        if (!watched.size) this.sound.play('foe', { vol: 0.5, rate: 0.6, vary: 0, wet: 0, front: true });
        watched.set(p, { t: 0, till });
      }
    }
  }
};
