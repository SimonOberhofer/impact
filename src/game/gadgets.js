// Sentry Gun and Attack Drone. The host decides whom they shoot at and where the drone flies; everybody shows them.
// They look like a player to everything that aims and hits: position in `s`, health, and `owner` for friend or foe.
import * as THREE from 'three';
import { V, angDiff, clamp, damp, dirFrom, rnd, smooth } from '../util.js';
import { GADGETS, STREAKS } from '../weapons/data.js';
import { BOOMS } from '../weapons/feel.js';
import { prop } from '../weapons/props.js';
import { POINTS } from './points.js';
import { chestOf, r2, r3 } from './player.js';

const FIRST = 200, // ids stay clear of those of the players and fit into a byte
  LAST = 250,
  TURN = 6.283,
  UNFOLD = 0.75, // seconds a sentry takes to climb out of its case, less than it needs for its first shot
  HEAR = 34; // metres at which the rotors are heard

class Gadget {
  constructor({ i, y, p, yaw, hp, left }, owner, mesh) {
    Object.assign(this, { id: i, y, owner, hp, left, m: mesh, gadget: true, alive: true, sh: 0, safe: 0, resistT: 0 });
    // what moves by itself: head and gun turn, rotors spin
    this.head = mesh.getObjectByName('head');
    this.gun = mesh.getObjectByName('gun');
    this.gunZ = this.gun.position.z;
    this.rotors = this.head.children.filter(o => o.name.startsWith('rotor'));
    this.G = GADGETS[y];
    this.name = STREAKS[y].name;
    this.s = { p: V(...p), v: V(), yaw, pitch: 0, crouch: 1, grounded: true, sliding: false, sprint: false };
    this.goal = this.s.p.clone();
    this.home = yaw;
    this.tgt = null;
    this.t = rnd(9);
    this.cd = this.lock = this.look = this.route = this.tell = 0;
  }
  get team() {
    return this.owner.team;
  }
  /** the line its body stands on, for hit tests */
  core() {
    const { x, y, z } = this.s.p,
      [lo, hi] = this.G.core;
    return [V(x, y + lo, z), V(x, y + hi, z)];
  }
  eye() {
    return V(this.s.p.x, this.s.p.y + this.G.eye, this.s.p.z);
  }
}

export const Gadgets = {
  /** everything a shot can hit: players first, then what they have put up */
  *targets() {
    yield* this.players.values();
    yield* this.gadgets.values();
  },
  target(id) {
    return this.players.get(id) || this.gadgets.get(id);
  },
  /** host: a sentry on the ground at `at`, or a drone that starts there */
  addGadget(y, p, at, yaw) {
    // one of a kind per player, a new one replaces the old
    for (const g of [...this.gadgets.values()]) if (g.owner === p && g.y === y) this.emit({ k: 'gx', i: g.id, b: -1 });
    let i = FIRST;
    while (this.gadgets.has(i) && i < LAST) i++;
    this.emit({ k: 'g+', i, y, b: p.id, p: r3(at), yaw: r2(yaw), hp: GADGETS[y].hp, left: STREAKS[y].dur });
  },
  /** for guests who come later */
  gadgetState() {
    return [...this.gadgets.values()].map(g => ({ i: g.id, y: g.y, b: g.owner.id, p: r3(g.s.p), yaw: r2(g.s.yaw), hp: g.hp, left: g.left }));
  },
  mkGadget(e) {
    const owner = this.players.get(e.b);
    if (!owner) return;
    const m = prop(e.y, !!this.me && this.enemy(this.me, owner)),
      g = new Gadget(e, owner, m);
    m.position.copy(g.s.p);
    if (e.y === 'sentry') g.box = this.openCase(m, e.yaw);
    this.world.scene.add(m);
    this.gadgets.set(e.i, g);
    return g;
  },
  /** the case it came in: it stands on its edge, falls open to both sides and stays there under the gun */
  openCase(m, yaw) {
    const box = new THREE.Group(),
      c = prop('case');
    c.position.y = -new THREE.Box3().setFromObject(c).min.y;
    c.traverse(o => (o.castShadow = false)); // it lies flat, under something that has one
    box.rotation.order = 'YXZ';
    box.rotation.y = yaw;
    box.add(c);
    m.add(box);
    return box;
  },
  unfold(g) {
    const t = (STREAKS[g.y].dur - g.left) / UNFOLD,
      body = g.head.parent;
    if (g.open) return;
    g.open = t >= 1;
    const flat = (1 - Math.pow(1 - clamp(t / 0.45, 0, 1), 2)) * (Math.PI / 2),
      up = clamp((t - 0.2) / 0.8, 0, 1) - 1,
      high = 1 + 2.4 * up * up * up + 1.4 * up * up; // a little too far, and back
    g.box.rotation.x = flat;
    g.box.position.y = Math.sin(flat) * 0.085;
    g.box.getObjectByName('lid').rotation.x = -2 * flat;
    body.visible = t > 0.2;
    body.scale.set(0.35 + 0.65 * smooth((t - 0.2) / 0.5), Math.max(0.08, high), 0.35 + 0.65 * smooth((t - 0.2) / 0.5));
  },
  rmGadget(g) {
    this.world.scene.remove(g.m);
    this.gadgets.delete(g.id);
  },
  clearGadgets() {
    for (const g of [...this.gadgets.values()]) this.rmGadget(g);
  },
  /** host: damage to one of them */
  wear(g, by, d, w) {
    if (!g.alive || this.wait || this.phase !== 'play' || !this.enemy(by, g)) return;
    d = Math.round(d);
    if (d <= 0) return;
    const hp = Math.max(0, g.hp - d);
    this.emit({ k: 'gd', i: g.id, b: by.id, d, hp, w });
    if (hp <= 0) this.emit({ k: 'gx', i: g.id, b: by.id });
  },

  // ---------- every frame
  stepGadgets(dt) {
    const film = !!this.replay.clip || this.winners.on;
    for (const g of [...this.gadgets.values()]) {
      g.t += dt;
      const on = this.phase === 'play' && !this.wait;
      if (on) g.left -= dt;
      if (this.isHost && on) {
        if (g.left <= 0) {
          this.emit({ k: 'gx', i: g.id, b: -1 });
          continue;
        }
        if (g.y === 'drone') this.flyDrone(g, dt);
        this.guard(g, dt);
      } else if (g.y === 'drone') {
        g.s.v.copy(g.goal).sub(g.s.p).multiplyScalar(8);
        g.s.p.lerp(g.goal, 1 - Math.exp(-8 * dt));
      }
      this.pose(g, dt);
      g.m.visible = !film;
    }
  },
  /** turns towards the target, or looks around */
  pose(g, dt) {
    const s = g.s,
      T = g.tgt?.alive ? g.tgt : null,
      eye = g.eye(),
      { head, gun } = g;
    let yaw = g.home + Math.sin(g.t * 0.8) * 0.9,
      pitch = -0.04;
    if (T) {
      const d = chestOf(T.s).sub(eye);
      yaw = g.home = Math.atan2(-d.x, -d.z);
      pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    } else if (g.y === 'drone' && Math.hypot(s.v.x, s.v.z) > 1) yaw = g.home = Math.atan2(-s.v.x, -s.v.z);
    const most = g.G.turn * (T ? 1 : 0.4) * dt;
    s.yaw += clamp(angDiff(s.yaw, yaw), -most, most);
    s.pitch += clamp(pitch - s.pitch, -most, most);
    g.m.position.copy(s.p);
    if (g.y === 'drone') {
      const sin = Math.sin(s.yaw),
        cos = Math.cos(s.yaw),
        side = s.v.x * cos - s.v.z * sin,
        ahead = -s.v.x * sin - s.v.z * cos;
      g.m.position.y += 0.75 + Math.sin(g.t * 2.7) * 0.05;
      head.rotation.set(
        damp(head.rotation.x, clamp(-ahead * 0.05, -0.35, 0.35), 6, dt),
        s.yaw,
        damp(head.rotation.z, clamp(-side * 0.05, -0.35, 0.35), 6, dt),
        'YXZ'
      );
      for (const r of g.rotors) r.rotation.y = g.t * 41;
      this.sound.hold(g, 'drone', { pos: s.p, vol: 0.5, quiet: HEAR, ref: 4, wet: 0.1 });
    } else {
      head.rotation.y = s.yaw;
      this.unfold(g);
    }
    gun.rotation.x = s.pitch;
    gun.position.z = damp(gun.position.z, g.gunZ, 18, dt);
    // one in ruins smokes before it goes
    if (g.hp < g.G.hp * 0.4 && Math.random() < dt * 12) this.fx.smoke(g.eye(), V(0, 1, 0), 1, 0.25, 0.9, [0.2, 0.2, 0.2], 0.3);
  },

  // ---------- what they do (host)
  sees(g, p) {
    const c = chestOf(p.s),
      eye = g.eye();
    return c.distanceTo(eye) < g.G.range && this.inSight(eye, c);
  },
  /** picks a target, waits a moment, then fires as long as it is in sight */
  guard(g, dt) {
    const G = g.G;
    g.cd -= dt;
    if ((g.look -= dt) <= 0) {
      g.look = 0.12;
      let best = null,
        bd = 1e9;
      for (const p of this.players.values()) {
        if (!p.alive || !this.enemy(g, p) || this.unseen(p) || !this.sees(g, p)) continue;
        const d = p.s.p.distanceTo(g.s.p) * (p === g.tgt ? 0.6 : 1); // stays with one
        if (d < bd) [best, bd] = [p, d];
      }
      if (best !== g.tgt) {
        g.lock = 0;
        this.emit({ k: 'gt', i: g.id, t: best ? best.id : -1 });
      }
    }
    if (!g.tgt?.alive) return;
    g.lock += dt;
    const eye = g.eye(),
      to = chestOf(g.tgt.s).sub(eye).normalize();
    if (g.lock < G.react || g.cd > 0 || dirFrom(g.s.yaw, g.s.pitch).dot(to) < 0.985) return;
    g.cd = 60 / G.rpm;
    const a = rnd(TURN),
      r = Math.tan((G.spread * Math.sqrt(Math.random()) * Math.PI) / 180),
      right = V(to.z, 0, -to.x).normalize(),
      up = right.clone().cross(to),
      d = to
        .clone()
        .addScaledVector(right, Math.cos(a) * r)
        .addScaledVector(up, Math.sin(a) * r)
        .normalize(),
      s = this.scan(g, eye, d, 0, G.range * 1.4);
    this.emit({ k: 'gf', i: g.id, h: [...r3(s.end), s.hit ? -1 : s.wall ? s.wall.mat : -1] });
    if (s.hit) this.damage(s.hit.p, g.owner, G.dmg, false, g.y, d.toArray(), { p: s.end.clone().sub(s.hit.p.s.p).toArray() });
  },
  /** towards the nearest enemy along the ways people take, a little above their heads; keeps its distance once it sees somebody */
  flyDrone(g, dt) {
    const s = g.s,
      { speed, keep } = g.G,
      want = V();
    if (!g.prey?.alive || !this.players.has(g.prey.id) || g.t > g.till) {
      g.prey = null;
      for (const p of this.players.values())
        if (p.alive && this.enemy(g, p) && !this.unseen(p) && (!g.prey || p.s.p.distanceTo(s.p) < g.prey.s.p.distanceTo(s.p))) g.prey = p;
      g.till = g.t + 5;
      g.route = 0;
    }
    if (g.tgt?.alive) {
      // circles whoever it is shooting at
      const d = g.tgt.s.p.clone().sub(s.p).setY(0),
        L = d.length() || 1;
      d.divideScalar(L);
      want.addScaledVector(d, clamp(L - keep, -1.5, 1.5) * 1.6).add(V(d.z, 0, -d.x).multiplyScalar(Math.sin(g.t * 0.9) * 2.2));
      g.route = 0;
    } else if (g.prey) {
      if ((g.route -= dt) <= 0) {
        g.route = 1;
        g.path = this.nav.path(s.p.clone().add(V(0, -1.2, 0)), g.prey.s.p);
        g.pi = 1;
      }
      let n = g.path?.[g.pi];
      while (n && Math.hypot(n.x - s.p.x, n.z - s.p.z) < 0.7) n = g.path[++g.pi];
      if (n) {
        want
          .set(n.x - s.p.x, 0, n.z - s.p.z)
          .normalize()
          .multiplyScalar(speed);
        g.floor = n.y;
      }
    }
    s.v.x = damp(s.v.x, want.x, 7, dt);
    s.v.z = damp(s.v.z, want.z, 7, dt);
    // no drifting into walls while it circles; on its way the path knows better
    const c = chestOf(s),
      flat = V(s.v.x, 0, s.v.z);
    if (g.tgt?.alive && flat.lengthSq() > 0.01 && this.world.col.ray(c, flat.clone().normalize(), 0.9)) s.v.x = s.v.z = 0;
    s.p.x += s.v.x * dt;
    s.p.z += s.v.z * dt;
    // two metres above the ground, lower where there is a ceiling
    const roof = this.world.col.ray(V(s.p.x, (g.floor ?? s.p.y) + 1, s.p.z), V(0, 1, 0), 2),
      y = (g.floor ?? s.p.y) + (roof ? Math.min(2.3, 0.55 + roof.dist) : 2.3) - 0.75,
      was = s.p.y;
    s.p.y = damp(s.p.y, y, 5, dt);
    s.v.y = (s.p.y - was) / Math.max(dt, 1e-3);
    if ((g.tell -= dt) <= 0) {
      g.tell = 0.1;
      if (this.net.role === 'host') this.net.all({ k: 'gp', i: g.id, p: r3(s.p) });
    }
  }
};

/** called with the game as `this`, see events.js */
export const GADGET_EVENTS = {
  'g+'(e) {
    const g = this.mkGadget(e);
    if (!g) return;
    if (g.box) this.sound.handle('all', 'caseopen', { pos: g.s.p, vol: 1 });
    else this.fx.spawnIn(g.s.p, [0.8, 0.9, 1]);
    this.sound.play('deploy', { pos: g.s.p, vol: 1, delay: g.box ? 0.25 : 0 });
  },
  gp(e) {
    this.gadgets.get(e.i)?.goal.set(...e.p);
  },
  gt(e) {
    const g = this.gadgets.get(e.i);
    if (!g) return;
    g.tgt = this.players.get(e.t) || null;
    if (g.tgt) this.sound.play('beep', { pos: g.s.p, vol: 1, rate: 1.9, quiet: 40, ref: 10 });
  },
  gf(e) {
    const g = this.gadgets.get(e.i);
    if (!g) return;
    const { gun } = g,
      m = g.eye().addScaledVector(dirFrom(g.s.yaw, g.s.pitch), 0.6);
    gun.position.z = g.gunZ + 0.05;
    this.shotFx(m, { w: g.G.gun, h: [e.h] });
  },
  gd(e) {
    const g = this.gadgets.get(e.i);
    if (!g) return;
    g.hp = e.hp;
    if (e.b === this.myId) this.local.confirm(e, g);
    else this.fx.sparks(chestOf(g.s), V(0, 1, 0), 5, [4, 2.6, 1.2], 5);
  },
  /** b: who shot it down, -1 when its time is up */
  gx(e) {
    const g = this.gadgets.get(e.i);
    if (!g) return;
    g.alive = false;
    this.rmGadget(g);
    const at = chestOf(g.s),
      by = this.players.get(e.b);
    if (!by) {
      this.fx.spawnIn(at, [0.8, 0.9, 1]);
      return;
    }
    this.fx.explosion(at, 1.8, BOOMS.m);
    this.sound.play('wreck', { pos: at, vol: 0.8, ref: 8 });
    by.earn('wreck', POINTS.wreck);
    if (by.id === this.myId) this.ui.points('Destroyed', g.name, POINTS.wreck);
    else if (g.owner.id === this.myId) this.ui.note(`${by.name} destroyed your ${g.name}`);
  }
};
