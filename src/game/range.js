// The Shooting Range: a match without an end, alone, against targets that keep to their posts. Everything else is the real thing,
// so weapons, hits and kills feel as they do in a match.
import { V, clamp } from '../util.js';
import { Mover } from '../physics.js';

/** stands in for one of the MODES */
export const RANGE_MODE = {
  name: 'Shooting Range',
  limit: Infinity,
  team: false,
  time: Infinity,
  unit: 'Kills',
  desc: 'Practise with every weapon.'
};
/** how many times faster grenade and melee charge, and seconds until a target is back */
export const PRACTICE = { charge: 5, back: 1.4 };

export const Range = {
  get practice() {
    return this.cfg.mode === 'range';
  },
  /** the place of a target; the map names it by its distance */
  postOf(p) {
    const { posts } = this.world.map;
    return posts[this.roster.filter(q => q.bot).indexOf(p) % posts.length];
  }
};

/** the brain of a target: goes back to its post when a blast has thrown it, and counts what it takes to bring it down */
export class Target {
  constructor(G, p) {
    this.G = G;
    this.p = p;
    this.mv = new Mover(G.world.col);
  }
  spawn(at, yaw) {
    this.mv.reset(at, yaw);
    this.post = this.G.postOf(this.p);
    this.goal = this.post.p;
    this.first = null;
    this.hits = 0;
    this.p.safe = 0; // the first bullet counts in full
  }
  give() {}
  got() {}
  update(dt) {
    const { mv, post, goal } = this,
      way = V().subVectors(goal, mv.pos).setY(0),
      L = way.length();
    if (post.to && L < 0.3) this.goal = goal === post.p ? post.to : post.p;
    const k = L > 0.15 ? clamp(L * 2, 0.3, 1) : 0,
      sin = Math.sin(mv.yaw),
      cos = Math.cos(mv.yaw);
    way.multiplyScalar(k / (L || 1));
    // the keys somebody would press who looks at the shooter all the time
    const inp = { x: way.x * cos - way.z * sin, z: way.x * sin + way.z * cos, jump: false, sprint: false, crouch: !!post.crouch, ads: false };
    mv.advance(inp, dt);
    mv.ev.length = 0;
    mv.show(this.p.s);
  }
  rest(dt) {
    this.update(dt);
  }
  /** called by the host for every hit; tells how long it took once the target is down */
  worn(d, down) {
    const { time, ui } = this.G;
    this.first ??= time;
    this.hits++;
    if (down) ui.note(`${this.p.name}: ${this.hits} hit${this.hits > 1 ? 's' : ''} in ${(time - this.first).toFixed(2)} s`);
  }
}
