// UAV and Counter-UAV: while one lasts, its plane circles above the map for everybody to see, blue lamps for a friend and red ones
// for an enemy. It only shows what the players carry in uavT and jamT, so there is nothing to send and nothing to hand over.
import { smooth } from '../util.js';
import { STREAKS } from '../weapons/data.js';
import { prop } from '../weapons/props.js';

const TILL = Object.fromEntries(
    Object.entries(STREAKS)
      .filter(([, S]) => S.air)
      .map(([u, S]) => [u, S.air])
  ),
  HEIGHT = 40,
  BEYOND = 4, // metres between the corner of the map and the circle: farther out the walls hide it from most places
  SIZE = 9,
  TURN = 0.4, // radians a second
  WAY = 2.5; // seconds to arrive and to leave

export const Planes = {
  stepPlanes() {
    const seen = new Set();
    for (const p of this.players.values())
      for (const u in TILL) {
        const left = p[TILL[u]] - this.time;
        if (!(left > 0)) continue;
        const key = p.id + u;
        seen.add(key);
        if (!this.planes.has(key)) this.launchPlane(key, u, p);
        this.flyPlane(this.planes.get(key), left, STREAKS[u].dur - left, p.id + (u === 'jam' ? 0.5 : 0));
      }
    for (const key of this.planes.keys()) if (!seen.has(key)) this.landPlane(key);
  },
  launchPlane(key, u, p) {
    const m = prop(u, !!this.me && this.enemy(this.me, p));
    m.scale.setScalar(SIZE);
    m.traverse(o => (o.castShadow = false)); // it is outside of the area that has shadows
    this.world.scene.add(m);
    this.planes.set(key, m);
  },
  /** nr keeps several of them apart. They come from far away and vanish there again */
  flyPlane(m, left, flown, nr) {
    const { x, z } = this.world.map.bounds,
      far = 1 - smooth(Math.min(left, flown) / WAY),
      r = Math.hypot(x, z) + BEYOND + far * 260,
      a = this.time * TURN + nr * 2.4;
    m.position.set(Math.cos(a) * r, HEIGHT + (nr % 3) * 4 + far * 30, Math.sin(a) * r);
    m.rotation.set(0, Math.PI - a, -0.32, 'YXZ');
    m.visible = !this.replay.clip;
  },
  landPlane(key) {
    this.world.scene.remove(this.planes.get(key));
    this.planes.delete(key);
  },
  clearPlanes() {
    for (const key of this.planes.keys()) this.landPlane(key);
  }
};
