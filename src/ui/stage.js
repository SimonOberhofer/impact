// The 3D side of the menus: your soldier, the line-up of a lobby, and the weapon on display.
import * as THREE from 'three';
import { V, clamp, damp, rnd, smooth } from '../util.js';
import { Avatar } from '../avatar.js';
import { LINEUP } from '../spot.js';
import { STREAKS, WEAPONS } from '../weapons/data.js';
import { deviceOf } from '../weapons/clips.js';
import { SCREENS, VIEW, paint, planOf } from '../weapons/screens.js';
import { bare, weaponModel } from '../weapons/models.js';
import { prop } from '../weapons/props.js';
import { kitOf } from '../game/loadout.js';
import { $, font } from './dom.js';
const UP = V(0, 1, 0),
  STILL = V(),
  GAP = 0.08, // between a streak and its device
  { places: PLACES, eyes: EYES } = LINEUP;

export class Stage {
  constructor({ R, world, vm, cam, game, set, fx }) {
    Object.assign(this, { R, world, vm, cam, game, set, fx });
    this.soldiers = new Map();
    this.rack = new THREE.Group();
    this.wall = backdrop();
    this.rack.add(this.wall);
    this.lamp = backlight();
    this.rack.add(this.lamp);
    R.vmScene.add(this.rack);
    this.t = this.gunT = 0;
    this.close = false;
    this.zoom = 1;
    this.look = { x: 0, y: 0 };
    this.spin = { yaw: 0, pitch: 0 };
    addEventListener('pointermove', e => {
      this.mx = e.clientX / innerWidth - 0.5;
      this.my = e.clientY / innerHeight - 0.5;
      if (e.buttons & 1 && this.onGun && !e.target.closest('section, button')) {
        this.spin.yaw += e.movementX * 0.008;
        this.spin.pitch = clamp(this.spin.pitch + e.movementY * 0.005, -1.2, 1.2);
      }
    });
    addEventListener('wheel', e => this.close && (this.zoom = clamp(this.zoom * Math.exp(-e.deltaY * 0.001), 0.7, 2.2)), { passive: true });
    this.mx = this.my = 0;
  }
  /** a weapon, streak or piece of equipment for the rack on the loadout screen */
  show(id) {
    if (this.gunId === id) return;
    this.gunId = id;
    this.filmed = false;
    if (this.gun) this.rack.remove(this.gun);
    this.gun = null;
    if (!id) return; // something without a model
    this.gun = new THREE.Group();
    const device = STREAKS[id] && deviceOf(id),
      things = [this.thing(id)];
    if (device) {
      // a streak and what it is called with, side by side at sizes that suit each other: a plane is not twenty phones wide here
      things.push(this.thing(device));
      const [a, b] = things.map(({ room: { w, h } }, i) => Math.min(...(i ? [0.55 / w, 0.72 / h] : [1.25 / w, 0.9 / h]))),
        [A, B] = [things[0].room.w * a, things[1].room.w * b],
        all = A + GAP + B;
      things[0].scale.setScalar(a);
      things[1].scale.setScalar(b);
      things[0].position.x = (A - all) / 2;
      things[1].position.x = (all - B) / 2;
      this.room = { w: all, h: Math.max(things[0].room.h * a, things[1].room.h * b) };
      this.screen = SCREENS[id] ? id : '';
    } else {
      this.room = things[0].room;
      this.screen = '';
    }
    this.gun.add(...things);
    this.rack.add(this.gun);
    this.gunT = 0;
    this.spin.yaw = this.spin.pitch = 0;
  }
  /** one model that turns around its middle. room: what it takes while it turns; side: the one it shows first */
  thing(id) {
    const gun = WEAPONS[id] && weaponModel(id),
      model = gun ? gun.group : prop(id),
      g = new THREE.Group();
    if (gun) bare(gun);
    const box = new THREE.Box3().setFromObject(model),
      size = box.getSize(V());
    model.position.sub(box.getCenter(V()));
    g.add(model);
    const flat = size.z < size.x * 0.4 && size.z < size.y * 0.4; // a phone shows its screen, everything else its corner
    g.room = gun ? { w: size.z, h: size.y } : { w: Math.hypot(size.x, size.z), h: size.y + Math.min(size.x, size.z) * 0.35 };
    g.side = gun ? 1.35 : flat ? -0.3 : 0.65;
    return g;
  }
  /** what runs on the screen of a device: the call goes out again and again, on the map you are on */
  watch() {
    const { game: G, world } = this,
      t = (this.gunT % 5) - 0.8;
    if (this.screen === 'drone' && !this.filmed) {
      // the drone looks over the map from where its picture is taken, one shot is enough
      const [eye, to] = world.def.view.map(p => V(...p)),
        d = to.clone().sub(eye).normalize();
      this.R.inset(VIEW, eye, Math.atan2(-d.x, -d.z), Math.asin(d.y));
      this.filmed = true;
    }
    paint(this.screen, t, { plan: G.nav && planOf(G.nav, world.map.bounds) });
  }
  /** a part of the page that shows what is on the rack, in front of a dark wall that lets `through` some of what is behind; or null */
  inFrame(el, through = 0) {
    this.frame = el;
    this.through = through;
  }
  /** up close in front of a dark wall, or on the rack beside the cards */
  near(on) {
    this.close = on;
    this.zoom = 1;
    this.spin.yaw = this.spin.pitch = 0;
  }
  /** where the soldiers stand on this map */
  get spot() {
    return this.game.nav.spots.lineup;
  }
  clear() {
    for (const { a } of this.soldiers.values()) a.dispose();
    this.soldiers.clear();
  }
  /** who stands there: you alone at home, everybody in a lobby */
  cast(screen) {
    if (screen === 'lobby') {
      const G = this.game,
        L = G.roster.sort((a, b) => (b === G.me) - (a === G.me) || a.bot - b.bot || a.id - b.id).slice(0, PLACES.length),
        places = PLACES.slice(0, L.length);
      // teams stand apart, the own one on the left, as in the row of seats below
      if (G.mode.team) {
        const own = L.filter(p => p.team === G.own).length,
          front = (a, b) => a[1] - b[1];
        L.sort((a, b) => (b.team === G.own) - (a.team === G.own));
        places.sort((a, b) => a[0] - b[0]);
        places.push(...places.splice(0, own).sort(front), ...places.splice(0).sort(front));
      }
      return L.map((p, i) => ({ key: p.id, color: G.colorOf(p), weapon: p.pri, name: p.name, at: places[i] }));
    }
    return [{ key: 'me', color: this.set.color, weapon: kitOf(this.set).pri, at: PLACES[0] }];
  }
  /** the whole map from the place its picture is taken from; the camera sways a little and follows the pointer */
  survey(dt) {
    this.clear();
    this.t += dt;
    this.look.x = damp(this.look.x, this.mx, 4, dt);
    this.look.y = damp(this.look.y, this.my, 4, dt);
    const { cam } = this,
      [eye, to] = this.world.def.view.map(p => V(...p)),
      side = to.clone().sub(eye).cross(UP).normalize();
    cam.position
      .copy(eye)
      .addScaledVector(side, Math.sin(this.t * 0.35) * 0.35 + this.look.x * 0.5)
      .add(V(0, Math.sin(this.t * 0.27) * 0.12 - this.look.y * 0.3, 0));
    this.R.setFov(Math.tan((this.R.hfov * Math.PI) / 360) / Math.tan((50 * Math.PI) / 180)); // 100 degrees whatever the setting
    cam.lookAt(to);
    cam.updateMatrixWorld();
  }
  /** camera and soldiers while no match is running */
  scene(dt, screen, overlay) {
    this.t += dt;
    if (!this.spot) return;
    const { feet, f, r } = this.spot,
      cam = this.cam,
      lobby = screen === 'lobby',
      guns = screen === 'loadout';
    this.look.x = damp(this.look.x, this.mx, 4, dt);
    this.look.y = damp(this.look.y, this.my, 4, dt);
    this.dist = damp(this.dist ?? 6, EYES[screen], 5, dt);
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
    this.fx.lamp(0, this.spot, [-1.8, 2.6, 2.6], [1, 0.97, 0.92], 26, 9);
    this.fx.lamp(1, this.spot, [1.6, 2.4, -1.9], [0.8, 0.9, 1], 22, 9);
    const cast = guns ? [] : this.cast(screen),
      keep = new Set(cast.map(c => c.key));
    for (const [k, { a }] of this.soldiers)
      if (!keep.has(k)) {
        a.dispose();
        this.soldiers.delete(k);
      }
    const column = lobby ? $('rules').getBoundingClientRect().right : 0; // no names across the menu
    cast.forEach((c, i) => {
      const [sx, sz] = c.at,
        p = feet.clone().addScaledVector(r, sx).addScaledVector(f, -sz),
        yaw = Math.atan2(-f.x, -f.z) + (sx ? sx * 0.12 : 0.28),
        s = { p, yaw, pitch: -0.05, v: STILL, grounded: true, crouch: 0, sliding: 0, sprint: 0, calm: true, weapon: c.weapon };
      let who = this.soldiers.get(c.key);
      if (!who) {
        // in: seconds since they came, look: when they look at the weapon next. Kept beside the soldier, who has names like these too
        this.soldiers.set(c.key, (who = { a: new Avatar(this.world.scene, c.color), color: c.color, p, yaw, in: 0, look: 4 + i * 3 }));
        who.a.settle(s);
      }
      const { a } = who;
      if (who.color !== c.color) a.setColor((who.color = c.color));
      // another place, after a change of teams or of the map: they stand there, nobody walks
      if (who.yaw !== yaw || who.p.distanceTo(p) > 0.01) a.plant();
      Object.assign(who, { p, yaw });
      who.in += dt;
      // now and then somebody has a look at the weapon
      if (who.in > who.look) {
        a.action.play(c.weapon, 'inspect');
        who.look = who.in + rnd(9, 15);
      }
      a.update(dt, s);
      if (c.name) overlay.label(p.clone().add(V(0, 2.12, 0)), c.name, font(700, 15), column + 8);
    });
  }
  /** the camera of the hands as it was before the rack took it: a paused match does not set it again */
  giveBack() {
    const { R, vm, lent } = this;
    this.lent = null;
    if (!lent || R.vmCamera.fov !== 40) return;
    R.vmCamera.fov = lent.fov;
    R.vmCamera.quaternion.copy(lent.turn);
    R.vmCamera.updateProjectionMatrix();
    vm.root.visible = lent.hands;
  }
  /** what is on the rack, also usable on top of a running match */
  rackUp(dt, on) {
    const panel = $('show').getBoundingClientRect(),
      frame = this.frame?.isConnected && this.frame.getBoundingClientRect(),
      W = innerWidth,
      H = innerHeight;
    this.onGun = on = on && !!this.gun && (frame || panel).width > 0;
    this.rack.visible = on;
    this.vm.loose.visible = !on; // what was still falling when the match was left or paused hangs in the air here
    if (!on) {
      this.at = null;
      this.giveBack();
      return;
    }
    const { R, cam, gun, room, close: near } = this;
    this.gunT += dt;
    R.vmVisible = true;
    if (R.vmCamera.fov !== 40) this.lent = { fov: R.vmCamera.fov, turn: R.vmCamera.quaternion.clone(), hands: this.vm.root.visible };
    this.vm.root.visible = false;
    R.vmCamera.quaternion.copy(cam.quaternion);
    if (R.vmCamera.fov !== 40) {
      R.vmCamera.fov = 40;
      R.vmCamera.updateProjectionMatrix();
    }
    this.rack.quaternion.copy(cam.quaternion);
    // the parts of the screen that are free for it, in pixels: beside the panel and above it. It takes the one where it gets bigger
    const far = 1.25,
      px = (2 * far * Math.tan((20 * Math.PI) / 180)) / H,
      fit = (l, r, t, b) => ({ x: (l + r) / 2, y: (t + b) / 2, s: Math.min(((r - l) * 0.9) / room.w, ((b - t) * 0.84) / room.h) }),
      over = near ? fit(W * 0.04, W * 0.96, H * 0.17, panel.top) : fit(W * 0.57, W * 0.98, 0, panel.top),
      beside = near && panel.left > W * 0.3 ? fit(W * 0.04, panel.left, H * 0.17, H * 0.86) : over,
      best = frame ? fit(frame.left, frame.right, frame.top, frame.bottom) : beside.s > over.s ? beside : over,
      goal = {
        x: (best.x - W / 2) * px,
        y: (H / 2 - best.y) * px,
        s: best.s * px * (near ? this.zoom : 1),
        wall: near ? 1 : frame ? 1 - this.through : 0
      };
    this.at ||= { ...goal };
    for (const k in goal) this.at[k] = damp(this.at[k], goal[k], 14, dt);
    const k = smooth(this.gunT / 0.3);
    gun.position.set(this.at.x, this.at.y + (1 - k) * 0.1, -far);
    gun.scale.setScalar(this.at.s * (0.86 + 0.14 * k));
    for (const g of gun.children)
      g.rotation.set(
        0.1 + this.spin.pitch + Math.sin(this.gunT * 0.6) * 0.04,
        g.side - (1 - k) * 0.8 + this.spin.yaw + Math.sin(this.gunT * 0.35) * 0.35,
        0
      );
    if (this.screen) this.watch();
    this.wall.visible = this.at.wall > 0.01;
    this.wall.material.opacity = this.at.wall;
    this.wall.scale.set(8 * Math.max(1, W / H), 8, 1);
    // dark metal in front of a dark card: a light on the wall behind it draws its outline
    this.lamp.visible = !!frame && !near;
    if (this.lamp.visible) {
      const back = this.lamp.position.z / -far;
      this.lamp.position.set(this.at.x * back, this.at.y * back, this.lamp.position.z);
      this.lamp.scale.set(frame.width * px * back, frame.height * px * back, 1);
    }
    // lit from above the left shoulder, on every map alike
    this.vm.sun.position.set(-0.7, 1.1, 1.2).applyQuaternion(cam.quaternion);
    this.vm.sun.intensity = frame && !near ? 9 : 5;
  }
}
/** a light on the wall that is gone at the edges of its plane */
function backlight() {
  const c = document.createElement('canvas'),
    x = c.getContext('2d');
  c.width = c.height = 128;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, a] of [
    [0, 0.62],
    [0.35, 0.44],
    [0.7, 0.13],
    [1, 0]
  ])
    g.addColorStop(at, `rgba(184, 190, 200, ${a})`);
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  m.position.z = -4;
  m.renderOrder = 1; // after the wall
  m.visible = false;
  return m;
}
/** the wall behind something up close: a little light in the middle, almost black at the edges */
function backdrop() {
  const c = document.createElement('canvas'),
    x = c.getContext('2d');
  c.width = c.height = 128;
  const g = x.createRadialGradient(60, 58, 0, 64, 64, 90);
  g.addColorStop(0, '#3a3e45');
  g.addColorStop(0.55, '#1a1c20');
  g.addColorStop(1, '#0b0b0c');
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }));
  m.position.z = -5;
  m.visible = false;
  return m;
}
