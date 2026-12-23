// The three ultimates as the local player triggers them. Numbers live in weapons/data.js.
import { V, dirFrom } from '../util.js';
import { BLAST, ULTS } from '../weapons/data.js';

/** what the key does, called with the local player as `this`. Each one calls spent() once the charge is really used */
const CAST = {
  strike() {
    this.calling = this.aimPoint();
    if (this.calling) this.vm.play('throw');
    else this.hud.toast('No target', 'Aim at the ground');
  },
  drive() {
    this.driveT = this.t + ULTS.drive.dur;
    this.sound.play('superup', { vol: 0.8, rate: 1.4 });
    this.req({ k: 'sup', u: 'drive' });
    this.flash = 0.35;
    this.fovK.kick(16);
    this.spent();
  },
  slam() {
    this.superT = 0.72;
    this.vm.play('super');
    this.req({ k: 'sup', u: 'slam' });
    const f = dirFrom(this.yaw, 0),
      mv = this.mv;
    mv.impulse(V(f.x * 4, 10.5, f.z * 4));
    mv.launched = 0;
    mv.jumps = 2;
    this.fovK.kick(20);
    this.spent();
  }
};

export const Ultimate = {
  chargeUlt(dt) {
    if (!this.ult) return;
    const U = ULTS[this.ult],
      was = this.sup;
    this.sup = Math.min(1, this.sup + dt / U.cd);
    if (was >= 1 || this.sup < 1) return;
    this.sound.play('heavy', { vol: 0.5, rate: 1.5 });
    this.hud.toast(`${U.name} ready`, this.input.press('super'));
  },
  castUlt() {
    this.cancelReload();
    this.charge = 0;
    CAST[this.ult].call(this);
  },
  spent() {
    this.sup = 0;
    this.input.rumble(0.5, 0.8, 400);
  },
  /** ground under the crosshair, also when aiming at a wall */
  aimPoint() {
    const col = this.world.col,
      d = this.dir(),
      h = col.ray(this.cam.position, d, ULTS.strike.range);
    if (!h) return null;
    const p = h.point.clone().addScaledVector(h.normal, 0.3),
      g = col.ray(p, V(0, -1, 0), 14);
    return g ? g.point.clone() : p;
  },
  callStrike() {
    const at = this.calling;
    this.calling = null;
    this.spent();
    this.req({ k: 'sup', u: 'strike', p: [at.x, at.y, at.z] });
    this.G.strike(this.me, at);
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
