// The best three of a match, standing in front of what their map is known for, on plinths.js. They stay there until the next match starts, while the
// camera goes round them slowly. What stands beside them on the screen is in ui/finish.js.
import * as THREE from 'three';
import { Avatar } from './avatar.js';
import { HEIGHTS, SIZE } from './plinths.js';
import { WINNERS } from './spot.js';
import { V, clamp, rnd, smooth, times } from './util.js';

const { places: PLACES, far: FAR, arc: ARC } = WINNERS,
  /** seconds for the way from one side to the other, and for the first steps towards them */
  ROUND = 22,
  NEAR = 3,
  STILL = V();

export class Podium {
  constructor(ctx) {
    Object.assign(this, ctx); // game, world, fx, sound, cam, R
    this.on = false;
    this.cast = null;
  }
  /** the match is over; top: [player, weapon], awards: [player, title, number]. Names are kept, somebody may leave */
  gather(top, awards) {
    const G = this.game,
      who = id => {
        const p = G.players.get(id);
        return p && { id, name: p.name, color: G.colorOf(p), score: p.score, pts: p.pts, me: id === G.myId };
      };
    this.clear();
    this.cast = (top || []).map(([id, weapon]) => ({ ...who(id), weapon })).filter(c => c.name);
    this.awards = (awards || []).map(([id, title, n]) => ({ ...who(id), title, n })).filter(a => a.name);
  }
  /** where they stand on this map */
  get spot() {
    return this.game.nav.spots.winners;
  }
  build() {
    this.on = true;
    this.t = 0;
    const { world } = this,
      { feet, f, r, stand } = this.spot,
      { mats, surf } = world,
      put = (g, m) => {
        const mesh = new THREE.Mesh(g, m);
        mesh.castShadow = mesh.receiveShadow = true;
        this.g.add(mesh);
      };
    this.g = new THREE.Group();
    world.scene.add(this.g);
    world.stand(stand);
    for (const [slot, g] of stand.parts) put(g, mats[slot]);
    for (const { mesh, slot, sort, m } of stand.leaves) {
      mesh.material = surf.plant(slot, sort);
      mesh.geometry.instanceCount = m;
      this.g.add(mesh);
    }
    this.cast.forEach((c, i) => {
      const [x, z] = PLACES[i],
        at = feet.clone().addScaledVector(r, x).addScaledVector(f, -z),
        color = new THREE.Color(c.color);
      put(stand.lines[i], surf.paint(color));
      Object.assign(c, {
        av: new Avatar(world.scene, c.color),
        p: at.setY(at.y + HEIGHTS[i]),
        rgb: color,
        look: rnd(-0.06, 0.06),
        next: 5 + i * 3.4
      });
      // settled before anybody sees them
      c.av.settle(this.pose(c, i));
    });
  }
  pose(c, i) {
    const { f } = this.spot;
    return {
      p: c.p,
      yaw: Math.atan2(-f.x, -f.z) - PLACES[i][0] * 0.14 + c.look,
      pitch: -0.04,
      v: STILL,
      grounded: true,
      crouch: 0,
      sliding: 0,
      sprint: 0,
      calm: true,
      weapon: c.weapon
    };
  }
  /** takes the camera once the films are over; true while it holds it */
  step(dt) {
    const { game: G, cam, fx } = this;
    if (G.phase !== 'end' || !this.cast?.length || !this.spot) return false;
    if (!this.on) this.build();
    this.t += dt;
    for (const p of G.players.values()) if (p.av) p.av.g.visible = false;
    const { feet, f } = this.spot,
      angle = -ARC * Math.cos((this.t / ROUND) * Math.PI) * 0.95,
      way = f.clone().applyAxisAngle(V(0, 1, 0), angle),
      far = FAR + 0.55 * (1 - smooth(this.t / NEAR)) - 0.35 * smooth(this.t / 20);
    cam.position.copy(feet).addScaledVector(way, far);
    cam.position.y += 1.02;
    this.R.setFov(1.42);
    cam.lookAt(feet.x, feet.y + 1.16, feet.z);
    cam.updateMatrixWorld();
    this.R.final.u.scope.value = this.R.final.u.low.value = this.R.final.u.hurt.value = 0;
    this.sound.listener(cam.position, way.negate());
    const { rgb } = this.cast[0];
    fx.lamp(0, this.spot, [-2.4, 3.2, 3.2], [1, 0.96, 0.9], 20, 10);
    fx.lamp(1, this.spot, [2, 2.9, -2.1], [0.8, 0.9, 1], 18, 10);
    fx.lamp(2, this.spot, [0, 1.3, -1.2], [rgb.r, rgb.g, rgb.b], 4, 8); // a hint of their colour behind the winner
    this.cast.forEach((c, i) => {
      if ((c.next -= dt) < 0) {
        c.av.action.play(c.weapon, 'inspect');
        c.next = rnd(11, 16);
      }
      c.av.update(dt, this.pose(c, i));
      // embers in the colour of the player, more of them around the first
      for (let k = times((i ? 2 : 6) * dt); k > 0; k--) {
        const a = rnd(6.28),
          d = rnd(0.35, 0.62);
        fx.spawn({
          p: c.p.clone().add(V(Math.cos(a) * d, rnd(0, 0.5), Math.sin(a) * d)),
          v: V(rnd(-0.05, 0.05), rnd(0.25, 0.6), rnd(-0.05, 0.05)),
          life: rnd(1.4, 2.6),
          r: 0.25 + 2.2 * c.rgb.r,
          g: 0.25 + 2.2 * c.rgb.g,
          b: 0.25 + 2.2 * c.rgb.b,
          s0: 0.016,
          s1: 0.004
        });
      }
    });
    return true;
  }
  /** where the plate of one of them belongs on the screen: the front of their block, 0 to 1 */
  plate(i, out) {
    const { p } = this.cast[i],
      { f, feet } = this.spot;
    out
      .copy(p)
      .setY((p.y + feet.y) / 2)
      .addScaledVector(f, SIZE[1] / 2)
      .project(this.cam);
    return [clamp(out.x * 0.5 + 0.5, 0, 1), clamp(0.5 - out.y * 0.5, 0, 1)];
  }
  clear() {
    this.on = false;
    for (const c of this.cast || []) c.av?.dispose();
    this.cast = null;
    this.awards = [];
    if (!this.g) return;
    this.world.scene.remove(this.g);
    this.world.stand(null);
    // off the graphics card; the shapes stay with the map for the next time
    for (const m of this.g.children) m.geometry.dispose();
    this.g = null;
  }
}
