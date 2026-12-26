// Hardpoint: one zone at a time, and it moves on. A team that has it for itself gets a point every second.
import { pick } from '../../util.js';
import { LETTERS, crewOf } from '../zones.js';

/** seconds before the zone moves in which the next one is known, seconds held for the points of a player */
const SOON = 12,
  PAY = 5;

const nextOf = (G, i) => pick(G.world.map.zones.map((_, n) => n).filter(n => n !== i));

const rules = {
  /** ms: i the zone that counts, n the one after it, t: seconds left here */
  begin() {
    const i = nextOf(this, -1);
    this.say({ i, n: nextOf(this, i), t: this.mode.every });
  },
  spots() {
    return [{ p: this.world.map.zones[this.ms?.i ?? 0], l: LETTERS[this.ms?.i ?? 0] }];
  },
  changed(old) {
    if (!old || old.i !== this.ms.i) this.setZones();
    if (old?.i !== undefined && old.i !== this.ms.i) this.ui.news('New hardpoint', `It is at ${LETTERS[this.ms.i]} now`);
  },
  step(dt) {
    if (this.ms && !this.wait) this.ms.t = Math.max(0, this.ms.t - dt);
  },
  tick(dt) {
    const { ms } = this,
      [z] = this.zones;
    if (!z || !ms) return;
    if (ms.t <= 0) return this.say({ i: ms.n, n: nextOf(this, ms.n), t: this.mode.every });
    const crew = crewOf(this, z),
      n = crew.map(c => c.length),
      t = n[0] && !n[1] ? 0 : n[1] && !n[0] ? 1 : -1;
    z.x = n[0] && n[1] ? 1 : 0;
    z.o = t;
    z.c = t < 0 ? 0 : t * 2 - 1;
    if (t < 0) return;
    this.hotT = (this.hotT || 0) + dt;
    if (this.hotT < 1) return;
    this.hotT -= 1;
    this.teamScore[t]++;
    for (const p of crew[t]) {
      p.score++;
      if (p.score % PAY === 0) {
        this.emit({ k: 'held', id: p.id });
        this.helped(p);
      }
      if (p.score % (PAY * 3) === 0) this.advance(p); // as good as a kill
    }
  },
  aim(p, brain) {
    const { ms } = this,
      to = ms.t < SOON - 4 && brain.calm > 0.45 ? this.world.map.zones[ms.n] : this.zones[0]?.p;
    return brain.mem && brain.mem.p.distanceTo(brain.mv.pos) < 12 ? undefined : to && brain.around(to, 2.4);
  },
  marks() {
    const { ms } = this;
    return ms && ms.t < SOON ? [{ p: this.world.map.zones[ms.n], letter: LETTERS[ms.n], text: `Next in ${Math.ceil(ms.t)}`, up: 2.7 }] : [];
  },
  under() {
    return this.ms ? `Moves in ${Math.ceil(this.ms.t)}` : '';
  }
};
export { rules as HOT };
