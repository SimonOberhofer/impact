// The 3D side of the menus: your soldier, the line-up of a lobby, and the weapon on display.
import * as THREE from 'three';
import { V, clamp, damp, rnd, smooth } from '../util.js';
import { Avatar } from '../avatar.js';
import { bare, weaponModel } from '../weapons/models.js';
import { kitOf } from '../game/loadout.js';
import { $, font } from './dom.js';
const UP = V(0, 1, 0),
  STILL = V();
/** places in the line-up: [to the side, back], best ones first */
const PLACES = [
  [0, 0],
  [-1, 0.45],
  [1, 0.45],
  [-0.5, 1.5],
  [0.55, 1.5],
  [-1.6, 1.7],
  [1.65, 1.7],
  [0, 2.5]
];

export class Stage {
  constructor({ R, world, vm, cam, game, set, fx }) {
    Object.assign(this, { R, world, vm, cam, game, set, fx });
    this.soldiers = new Map();
    this.rack = new THREE.Group();
    R.vmScene.add(this.rack);
    this.t = this.gunT = 0;
    this.look = { x: 0, y: 0 };
    this.spin = { yaw: 0, pitch: 0, v: 0 };
    addEventListener('pointermove', e => {
      this.mx = e.clientX / innerWidth - 0.5;
      this.my = e.clientY / innerHeight - 0.5;
      if (e.buttons & 1 && this.onGun && !e.target.closest('section')) {
        this.spin.yaw += e.movementX * 0.008;
        this.spin.pitch = clamp(this.spin.pitch + e.movementY * 0.005, -0.7, 0.7);
      }
    });
    this.mx = this.my = 0;
  }
  /** open ground with a clear view for the camera and as much of the map behind it as possible */
  findSpot() {
    const { map, col, sun } = this.world;
    let best = -1;
    for (const s of map.spawns) {
      const p = V(s.p.x, s.p.y + 0.3, s.p.z),
        g = col.ray(p, V(0, -1, 0), 4);
      if (!g) continue;
      const feet = g.point,
        eye = feet.clone().add(V(0, 1.3, 0));
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2,
          f = V(Math.sin(a), 0, Math.cos(a)), // from the soldier to the camera
          r = V().crossVectors(UP, f),
          free = (o, d, max) => col.ray(o, d, max)?.dist ?? max;
        if (free(eye, f, 6.5) < 6.4) continue;
        // every place in the line-up needs level floor and a clear view, and nothing may hide the feet
        const lens = eye.clone().addScaledVector(f, 5.4),
          places = PLACES.filter(([x, z]) => {
            const o = eye.clone().addScaledVector(r, x).addScaledVector(f, -z),
              h = col.ray(o, V(0, -1, 0), 1.6),
              to = lens.clone().sub(o),
              far = to.length();
            return h && Math.abs(h.point.y - feet.y) < 0.12 && free(o, to.normalize(), far) > far - 0.1;
          }).length;
        if (free(feet.clone().add(V(0, 0.45, 0)), f, 5) < 4.9) continue;
        // nor may the post of a rope stand between the soldiers and the camera
        const post = ({ x, y, z }) => {
          const o = V(x, y, z).sub(eye),
            ahead = o.dot(f);
          return Math.abs(o.y) < 4 && ahead > -2 && ahead < 6 && Math.abs(o.dot(r)) < 2;
        };
        if (map.zips.some(z => post(z.a) || post(z.b))) continue;
        const side = Math.min(free(eye, r, 3), free(eye, r.clone().negate(), 3)),
          back = free(eye, f.clone().negate(), 40),
          lit = f.dot(sun.clone().setY(0).normalize());
        const score = side * 4 + Math.min(back, 28) + (back < 3 ? -20 : 0) + lit * 9 + places * 9;
        if (score > best) {
          best = score;
          this.spot = { feet, f, r };
        }
      }
    }
    this.mapId = this.world.def.id;
  }
  /** weapon for the rack on the loadout screen */
  show(id) {
    if (this.gunId === id) return;
    this.gunId = id;
    this.rack.clear();
    const m = weaponModel(id),
      { group, len } = m;
    bare(m);
    group.position.sub(new THREE.Box3().setFromObject(group).getCenter(V()));
    this.gun = new THREE.Group();
    this.gun.add(group);
    this.gun.userData.len = len;
    this.rack.add(this.gun);
    this.gunT = 0;
  }
  clear() {
    for (const a of this.soldiers.values()) a.dispose();
    this.soldiers.clear();
  }
  /** who stands there: you alone at home, everybody in a lobby */
  cast(screen) {
    if (screen === 'lobby') {
      const G = this.game,
        L = G.roster.sort((a, b) => (b === G.me) - (a === G.me) || a.bot - b.bot || a.id - b.id);
      return L.slice(0, 8).map(p => ({ key: p.id, color: G.colorOf(p), weapon: p.pri, name: p.name }));
    }
    return [{ key: 'me', color: this.set.color, weapon: kitOf(this.set).pri }];
  }
  /** camera and soldiers while no match is running */
  scene(dt, screen, overlay) {
    this.t += dt;
    if (this.mapId !== this.world.def.id) this.findSpot();
    if (!this.spot) return;
    const { feet, f, r } = this.spot,
      cam = this.cam,
      lobby = screen === 'lobby',
      guns = screen === 'loadout';
    this.look.x = damp(this.look.x, this.mx, 4, dt);
    this.look.y = damp(this.look.y, this.my, 4, dt);
    this.dist = damp(this.dist ?? 6, lobby ? 5.6 : guns ? 5.2 : 3.7, 5, dt);
    const D = this.dist,
      eye = feet
        .clone()
        .addScaledVector(f, D)
        .addScaledVector(r, this.look.x * 0.5 + Math.sin(this.t * 0.23) * 0.06)
        .add(V(0, 1.42 - this.look.y * 0.25 + Math.sin(this.t * 0.31) * 0.03, 0));
    cam.position.copy(eye);
    this.R.setFov(Math.tan((this.R.hfov * Math.PI) / 360) / 0.64); // the same view whatever the field of view setting
    // turned aside so that the line-up stands right of the menu column
    const wide = innerWidth > 900 ? 0.46 : 0,
      turn = Math.atan(wide * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect),
      to = feet
        .clone()
        .add(V(0, lobby ? 1.05 : 1.12, 0))
        .sub(eye)
        .applyAxisAngle(UP, turn);
    cam.lookAt(eye.add(to));
    cam.updateMatrixWorld();
    // two lamps from the effects pool: a warm key from the camera side, a cool edge from behind
    const lamp = (i, side, up, front, c, v) => {
      const L = this.fx.lights[i];
      L.l.position.copy(feet).addScaledVector(r, side).addScaledVector(f, front);
      L.l.position.y += up;
      L.l.color.setRGB(...c);
      L.l.distance = 9;
      L.v = v;
    };
    lamp(0, -1.8, 2.6, 2.6, [1, 0.97, 0.92], 26);
    lamp(1, 1.6, 2.4, -1.9, [0.8, 0.9, 1], 22);
    const cast = guns ? [] : this.cast(screen),
      keep = new Set(cast.map(c => c.key));
    for (const [k, a] of this.soldiers)
      if (!keep.has(k)) {
        a.dispose();
        this.soldiers.delete(k);
      }
    const column = lobby ? $('lobby').getBoundingClientRect().right : 0; // no names across the menu
    cast.forEach((c, i) => {
      let a = this.soldiers.get(c.key);
      if (!a) this.soldiers.set(c.key, (a = Object.assign(new Avatar(this.world.scene, c.color), { in: 0, next: 4 + i * 3 })));
      if (a.shown !== c.color) a.setColor((a.shown = c.color));
      a.in += dt;
      // now and then somebody has a look at the weapon
      if (a.in > a.next) {
        a.action.play(c.weapon, 'inspect');
        a.next = a.in + rnd(9, 15);
      }
      const [sx, sz] = PLACES[i],
        p = feet.clone().addScaledVector(r, sx).addScaledVector(f, -sz),
        drop = Math.max(0, 1 - a.in / 0.22);
      p.y += drop * drop * 2.2; // everyone lands with a thud
      const yaw = Math.atan2(-f.x, -f.z) + (sx ? sx * 0.12 : 0.28);
      a.update(dt, {
        p,
        yaw,
        pitch: -0.05,
        v: STILL,
        grounded: true,
        crouch: a.in < 0.5 ? smooth(1 - Math.abs(a.in - 0.3) / 0.2) * 0.4 : 0,
        sliding: 0,
        sprint: 0,
        calm: true,
        weapon: c.weapon
      });
      if (c.name) overlay.label(p.clone().add(V(0, 2.12, 0)), c.name, font(700, 15), column + 8);
    });
  }
  /** weapon on the rack, also usable on top of a running match */
  rackUp(dt, on) {
    this.onGun = on;
    this.rack.visible = on;
    if (!on || !this.gun) return;
    const { R, cam, gun } = this;
    this.gunT += dt;
    R.vmVisible = true;
    this.vm.root.visible = false;
    R.vmCamera.quaternion.copy(cam.quaternion);
    if (R.vmCamera.fov !== 40) {
      R.vmCamera.fov = 40;
      R.vmCamera.updateProjectionMatrix();
    }
    this.rack.quaternion.copy(cam.quaternion);
    const k = smooth(this.gunT / 0.3),
      wide = innerWidth / innerHeight,
      len = gun.userData.len;
    // in the middle of what the panel below leaves free; half the picture is `half` high at this distance
    const far = 1.25,
      half = far * Math.tan((20 * Math.PI) / 180),
      y = half * (1 - (1.1 * $('show').offsetTop) / innerHeight);
    gun.position.set(innerWidth > 900 ? 0.215 * wide : 9, y + (1 - k) * 0.1, -far);
    gun.scale.setScalar(Math.min(1.1, (0.5 * Math.min(1, wide / 1.7)) / len) * (0.86 + 0.14 * k));
    gun.rotation.set(
      0.1 + this.spin.pitch + Math.sin(this.gunT * 0.6) * 0.04,
      1.35 - (1 - k) * 0.8 + this.spin.yaw + Math.sin(this.gunT * 0.35) * 0.35,
      0
    );
    this.vm.sun.position.copy(this.world.sun);
    this.vm.sun.intensity = 6;
  }
}
