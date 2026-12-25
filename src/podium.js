// The best three of a match, standing in front of what their map is known for. They stay there until the next match starts, while the
// camera goes round them slowly. What stands beside them on the screen is in ui/finish.js.
import * as THREE from 'three';
import { Avatar } from './avatar.js';
import { findSpot } from './spot.js';
import { V, clamp, rnd, smooth, times } from './util.js';

/** first, second, third: [to the side, back, height of the block] */
const PLACES = [
  [0, 0, 0.5],
  [-1.3, 0.3, 0.3],
  [1.3, 0.3, 0.16]
];
const /** metres to the camera, and how far it goes round to each side (radians) */
  FAR = 5.7,
  ARC = 0.2,
  /** seconds for the way from one side to the other, and for the first steps towards them */
  ROUND = 22,
  NEAR = 3,
  /** width and depth of a block */
  BLOCK = [1.12, 0.92],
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
  /** looks for the place while the map is loading anyway: at the end of the match it would be a hitch */
  scout() {
    const { def, col } = this.world,
      [at, behind] = (def.podium || []).map(p => V(...p)), // where the map says so itself: on this spot, with that in the back
      g = at && col.ray(at, V(0, -1, 0), 4);
    if (g) {
      const f = at.sub(behind).setY(0).normalize();
      this.spot = { feet: g.point, f, r: V(0, 1, 0).cross(f) };
    } else this.spot = findSpot(this.world, this.game.nav, { places: PLACES, far: FAR, arc: ARC });
  }
  build() {
    this.on = true;
    this.t = 0;
    this.g = new THREE.Group();
    this.world.scene.add(this.g);
    const { feet, f, r } = this.spot,
      turn = Math.atan2(f.x, f.z);
    this.cast.forEach((c, i) => {
      const [x, z, h] = PLACES[i],
        at = feet.clone().addScaledVector(r, x).addScaledVector(f, -z),
        color = new THREE.Color(c.color);
      const block = new THREE.Mesh(
          new THREE.BoxGeometry(BLOCK[0], h, BLOCK[1]),
          (this.stone ||= new THREE.MeshStandardMaterial({ color: '#17181b', roughness: 0.42, metalness: 0.35 }))
        ),
        edge = new THREE.Mesh(
          new THREE.BoxGeometry(BLOCK[0] + 0.012, 0.022, BLOCK[1] + 0.012),
          new THREE.MeshBasicMaterial({ color: color.clone().multiplyScalar(i ? 1.1 : 1.9) })
        );
      block.position.copy(at).setY(at.y + h / 2);
      edge.position.copy(at).setY(at.y + h - 0.03);
      for (const m of [block, edge]) {
        m.rotation.y = turn;
        m.castShadow = m.receiveShadow = m === block;
        this.g.add(m);
      }
      Object.assign(c, { av: new Avatar(this.world.scene, c.color), p: at.setY(at.y + h), rgb: color, look: rnd(-0.06, 0.06), next: 5 + i * 3.4 });
      // settled before anybody sees them
      for (let k = 0; k < 30; k++) this.pose(c, i, 1 / 30);
    });
  }
  pose(c, i, dt) {
    const { f } = this.spot;
    c.av.update(dt, {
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
    });
  }
  /** takes the camera once the films are over; true while it holds it */
  step(dt) {
    const { game: G, cam, fx } = this;
    if (G.phase !== 'end' || !this.cast?.length || !this.spot) return false;
    if (!this.on) this.build();
    this.t += dt;
    for (const p of G.players.values()) if (p.av) p.av.g.visible = false;
    const { feet, f, r } = this.spot,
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
    const lamp = (i, side, up, front, c, v) => {
      const L = fx.lights[i];
      L.l.position.copy(feet).addScaledVector(r, side).addScaledVector(f, front);
      L.l.position.y += up;
      L.l.color.setRGB(...c);
      L.l.distance = 10;
      L.v = v;
    };
    const { rgb } = this.cast[0];
    lamp(0, -2.4, 3.2, 3.2, [1, 0.96, 0.9], 38);
    lamp(1, 2, 2.9, -2.1, [0.8, 0.9, 1], 26);
    lamp(2, 0, 1.3, -1.2, [rgb.r, rgb.g, rgb.b], 16); // the winner has the light of their colour behind them
    this.cast.forEach((c, i) => {
      if ((c.next -= dt) < 0) {
        c.av.action.play(c.weapon, 'inspect');
        c.next = rnd(11, 16);
      }
      this.pose(c, i, dt);
      // embers in the colour of the player, more of them around the first
      for (let k = times((i ? 5 : 16) * dt); k > 0; k--) {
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
      .addScaledVector(f, BLOCK[1] / 2)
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
    for (const m of this.g.children) {
      m.geometry.dispose();
      if (m.material !== this.stone) m.material.dispose();
    }
    this.g = null;
  }
}
