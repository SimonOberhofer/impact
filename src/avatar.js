// Third-person character: clothes and armour on a small skeleton. The weapon is placed first, hands and arms follow it.
import * as THREE from 'three';
import { bare, weaponModel } from './weapons/models.js';
import { POSES, anchors, wristAt } from './weapons/hands.js';
import { carry, putIn, tapping } from './weapons/carry.js';
import { BONES as SKELETON, bend, few, mirror } from './weapons/handshape.js';
import { BLADE_CLIPS, HEAVY, WEAPONS } from './weapons/data.js';
import { prop } from './weapons/props.js';
import { FEEL } from './weapons/feel.js';
import { actOf } from './game/acts.js';
import { HAND, geos, rimMat } from './avatar/body.js';
import { BONES, FINGERS, FORE, INVERSE, SHIN, THIGH, UPPER, ik } from './avatar/skeleton.js';
import { holdOf } from './avatar/holds.js';
import { Action, STOW } from './avatar/action.js';
import { clipTime, kindle } from './weapons/clips.js';
import { JOINTS, SLACK, elbowOf, hingeOf, jointOf, outside, relax, settle, shortest, swing, within } from './rig.js';
import { V, angDiff, clamp, damp, ease, lerp, rnd, times, smooth, Spring } from './util.js';
import { Blend, Follow, sway } from './motion.js';

const /** ankle above the ground with the sole flat */
  ANKLE = 0.076,
  X = V(1, 0, 0),
  Y = V(0, 1, 0),
  DOWN = V(0, -1, 0),
  way = V(),
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  q3 = new THREE.Quaternion(),
  q4 = new THREE.Quaternion(),
  mm = new THREE.Matrix4(),
  EU = new THREE.Euler(0, 0, 0, 'YXZ'),
  turned = (x, y, z, out = new THREE.Quaternion()) => out.setFromEuler(EU.set(x, y, z, 'YXZ')),
  wrap = a => angDiff(0, a);

/** a fist at the end of a stretched arm: its back in line with the arm, closed around `post` */
function fist(dir, post, out) {
  const z = dir.clone().negate(),
    y = post.clone().addScaledVector(z, -post.dot(z)).normalize();
  return out.setFromRotationMatrix(mm.makeBasis(y.clone().cross(z), y, z));
}
/**
 * One leg through a step. a: 0..1, on the ground for the first `duty` of it, then swinging forward again.
 * Returns how far the foot is along the way (1 front, -1 back), its height and the angle of the sole.
 */
function stride(a, duty) {
  a -= Math.floor(a);
  const u = (a - duty) / (1 - duty), // through the air
    off = 0.6 * duty, // the heel comes off the ground
    top = duty + 0.2 * (1 - duty), // the toes point down the most
    r =
      a < off
        ? 0.35 * (1 - smooth(a / (0.35 * duty)))
        : a < top
          ? -1.15 * smooth((a - off) / (top - off))
          : lerp(-1.15, 0.35, smooth((a - top) / (1 - top)));
  if (u < 0) return { x: 1 - (2 * a) / duty, y: 0, r };
  // it leaves and lands with some of the speed of the ground, so that it neither stops nor jerks at either end
  const v = (0.9 * (1 - duty)) / duty;
  return { x: -1 + 2 * smooth(u) - v * u * (1 - u) * (1 - 2 * u), y: Math.pow(Math.sin(Math.PI * Math.pow(u, 0.8)), 1.4), r };
}
/** where the shoulder joint sits on the chest */
const SHOULDER = V(0.222, 0.33, 0);
/**
 * A free arm on the run, from the chest: it swings from the shoulder with the elbow bent, more so in front.
 * w: side, a: 1 in front .. -1 behind. p: the place of the fist, dir: where the forearm points, up: how far that is above level
 */
function pump(w, a) {
  const upper = -0.2 + 0.65 * a,
    fore = upper + 1.5 + 0.25 * a,
    dir = V(-w * (0.24 + 0.2 * a), -Math.cos(fore), -Math.sin(fore)).normalize(),
    p = V(w * 0.16, -Math.cos(upper), -Math.sin(upper))
      .setLength(UPPER)
      .addScaledVector(dir, FORE + 0.085);
  return { p: p.add(V(w * SHOULDER.x, SHOULDER.y, 0)), dir, up: fore - Math.PI / 2 };
}
/** the most a shoulder comes out towards a hand that is too far away */
const SHRUG = 0.03;
/**
 * Taking aim is one movement of the whole body, not of the weapon alone: the knees give and the weight goes forward, the stock comes into the
 * shoulder, the muzzle follows, and last the head goes down to the sight. From when to when, as a share of the whole; back it goes the other
 * way round. Each part is heavy (`Follow`), so it runs on a little and settles
 */
const AIM = { body: [0, 0.65], stock: [0.04, 0.8], aim: [0.12, 1], eye: [0.3, 1] };
/** the bones of a hand on their way to the fingers, see bend() */
const bent = Array.from({ length: SKELETON }, () => new THREE.Matrix4());

/** limbs, which hang down from their joint */
const LONG = /^(th|sh|ua|fa)/,
  /** the glow in which the pieces go, the same for everybody: a kill is no firework in the colour of a player */
  ASH = [2.6, 1.5, 0.75],
  /** seconds the pieces lie there, and how long they take to burn away */
  LAST = 1.35,
  FADE = 0.65;
const /** the space a soldier takes up, and how far a piece reaches from its joint */
  WHOLE = new THREE.Sphere(V(0, 0.9, 0), 1.5),
  LIMB = 0.6,
  BOX = new THREE.Box3(),
  BALL = new THREE.Sphere();
/** how bright the edges of a soldier shine from 14 m on, half of it up close (see rimMat): only a hint, the clothes keep their colour */
const GLOW = 0.4,
  WHITE = new THREE.Color(1, 1, 1);

/** size of the soft shadow under the feet, see Space.stand */
const STANDS = 0.5;

/** what bends has a shader of its own in the shadows too. three.js would share one material with everything stiff, and set it up anew for each */
const SHADOW = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });

/** somebody seen through a wall: only where something is in front of them, all in one colour, so nobody shoots at the wall by mistake */
const THROUGH = new THREE.MeshBasicMaterial({ color: '#ff2a2a', depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false });

export class Avatar {
  constructor(scene, color) {
    const G = geos();
    geos(true); // not in the middle of a match
    this.scene = scene;
    this.held = {}; // models in the free hand, see hold()
    this.g = new THREE.Group();
    scene.add(this.g);
    this.g.userData.stands = STANDS;
    this.u = {
      rim: { value: new THREE.Color() },
      fl: { value: new THREE.Color(0, 0, 0) },
      at: { value: new THREE.Vector4() },
      gone: { value: 0 },
      burn: { value: new THREE.Color() }
    };
    this.mats = { body: rimMat({}, this.u), team: rimMat({}, this.u) };
    this.b = {};
    for (const n of BONES) this.b[n] = new THREE.Group();
    for (const n of BONES) (this.b[n.slice(0, 3)] === this.b[n] || !n.startsWith('hd') ? this.g : this.b[n.slice(0, 3)]).add(this.b[n]);
    this.skeleton = new THREE.Skeleton(Object.values(this.b), INVERSE);
    this.far = this.broken = false;
    this.meshes = Object.keys(G).map(m => {
      const k = new THREE.SkinnedMesh(G[m].whole, this.mats[m]);
      k.bind(this.skeleton, new THREE.Matrix4());
      k.boundingSphere = WHOLE.clone();
      k.castShadow = k.receiveShadow = true;
      k.customDepthMaterial = SHADOW;
      k.onBeforeRender = (r, sc, cam) => this.distance(k, cam);
      k.onBeforeShadow = (r, o, cam) => this.distance(k, cam); // whoever is only there as a shadow, too
      this.g.add(k);
      return [k, m];
    });
    this.gunH = new THREE.Group();
    this.g.add(this.gunH);
    this.guns = {};
    this.action = new Action();
    this.act = 0;
    // springs: flinch of the body and the head, kick of the weapon, knees after a landing
    this.fx1 = new Spring(5, 0.42);
    this.fz1 = new Spring(5, 0.42);
    this.hx = new Spring(6.5, 0.38);
    this.hz = new Spring(6.5, 0.38);
    this.back = new Spring(5.5, 0.55);
    this.up = new Spring(5, 0.5);
    this.dip = new Spring(3.2, 0.6);
    // where a shot can also hit: the shoulders are thrown round, the weapon out of line, a leg gives way
    this.twist = new Spring(4.6, 0.4);
    this.knock = new Spring(4.2, 0.45);
    this.leg = { L: new Spring(4, 0.55), R: new Spring(4, 0.55) };
    // the trunk tips when its feet speed up or stop, and the weapon comes after whatever the body does, see motion.js
    this.tip = new Follow(2, 2.4, 0.42);
    this.lag = new Follow(2, 2.8, 0.5);
    this.raise = new Follow(5, 5, 0.62); // the four parts of AIM, and the way round
    this.goL = new Blend(); // the free hand on its way from one thing to the next
    this.goG = new Blend(); // the weapon, when the next one is held another way
    this.next = ''; // the weapon that comes up as soon as this one is down at the hip
    this.hands = Object.fromEntries(
      ['L', 'R'].map(n => [n, { p: V(), q: new THREE.Quaternion(), fingers: Array(21).fill(0), shown: Array(21).fill(99) }])
    );
    this.setGun('m4');
    this.setColor(color);
    this.phase = rnd(6);
    this.seed = rnd(9); // no two of them stand the same way
    this.st = {
      spd: 0,
      turn: 0,
      crouch: 0,
      air: 0,
      slide: 0,
      sprint: 0,
      up: 0, // how far it is on the way to the sight, and with the weapon hanging: at an even pace, what is drawn comes from it
      low: 0,
      body: 0, // see AIM
      stock: 0,
      aim: 0,
      eye: 0,
      calm: 0,
      go: 0,
      lx: 0,
      lz: 0,
      ax: 0,
      az: 0,
      legs: 0,
      back: 1,
      rise: 0,
      first: 0
    };
    this.flash = 0;
    this.debris = null;
    this.t = this.phase * 3;
    this.bent = new THREE.Quaternion(); // how far the weapon gives way to the wrist, see yieldTo()
    this.hot = 0;
    this.shotAt = -1;
    this.feet = null; // the way the feet point in the world while standing
  }
  /** the simple version of the model takes over where nobody can tell; a scope brings the soldier closer */
  distance(mesh, cam) {
    if (this.broken || this.seen === this.t) return; // one piece has answered already
    this.seen = this.t;
    const e = mesh.matrixWorld.elements,
      c = cam.matrixWorld.elements,
      d = (Math.hypot(e[12] - c[12], e[13] - c[13], e[14] - c[14]) * Math.tan((cam.fov * Math.PI) / 360)) / 0.7,
      far = d > (this.far ? 11 : 12.5);
    if (far === this.far) return;
    this.far = far;
    this.dress();
  }
  /** the clothes: simple from afar, torn at the joints once the soldier falls apart */
  dress() {
    const G = geos(this.far);
    for (const [k, m] of this.meshes) {
      k.geometry = G[m][this.broken ? 'torn' : 'whole'];
      if (!this.broken) k.boundingSphere.copy(WHOLE);
    }
  }
  /** shows the soldier through walls: every solid piece has a twin in one colour. The twins are drawn after the map and before the soldier
      itself, who covers them wherever it is in the open */
  through(on) {
    if (!on && !this.shown) return;
    this.shown = on;
    const L = [];
    this.g.traverse(o => o.isMesh && o.material !== THROUGH && !o.material.transparent && L.push(o));
    for (const o of L) {
      o.renderOrder = on ? 2 : 0;
      let k = o.userData.twin;
      if (!k) {
        if (!on) continue;
        k = o.userData.twin = o.isSkinnedMesh ? new THREE.SkinnedMesh(o.geometry, THROUGH) : new THREE.Mesh(o.geometry, THROUGH);
        if (o.isSkinnedMesh) {
          k.bind(this.skeleton, new THREE.Matrix4());
          k.boundingSphere = WHOLE;
        }
        k.renderOrder = 1;
        o.add(k);
      }
      k.geometry = o.geometry; // simpler from afar
      k.visible = on;
    }
  }
  get springs() {
    return [this.fx1, this.fz1, this.hx, this.hz, this.back, this.up, this.dip, this.twist, this.knock, this.leg.L, this.leg.R];
  }
  /** clothes and the light around the edges, in the colour of the player or of the team, see Game.colorOf */
  setColor(c) {
    const k = new THREE.Color(c);
    this.color = k;
    this.mats.team.color.copy(k);
    this.mats.team.emissive.copy(k).multiplyScalar(0.14);
    // dark colours shine as brightly as light ones, and a little white keeps blue and red readable in the shade
    const l = 0.3 * k.r + 0.6 * k.g + 0.1 * k.b;
    this.u.rim.value
      .copy(k)
      .lerp(WHITE, 0.08)
      .multiplyScalar(GLOW / Math.max(0.22, Math.sqrt(l)));
  }
  /** the weapon needs one hand only */
  get single() {
    return this.gid === 'python' || !!this.gun.hold.free;
  }
  /** takes a weapon into the hands at once. low: the hands are down at the hip already, where the last one was put away */
  setGun(id, low = false) {
    this.next = '';
    if (this.gid === id) return;
    if (this.gun) this.gun.group.visible = false;
    if (!this.guns[id]) {
      const m = (this.guns[id] = weaponModel(id)),
        h = (m.hold = holdOf(id, m));
      m.a = anchors(m, id);
      // an arm cannot reach under a long weapon like the gloves of the first person do
      m.a.L.p.add(V(h.L[0], h.L[1], -h.L[2]));
      bare(m);
      this.gunH.add(m.group);
    }
    this.gun = this.guns[id];
    this.gun.group.visible = true;
    this.raise.tune(3 + 0.45 * FEEL[id].push[0], 0.62); // as heavy as it is under its own recoil
    if (!low) this.action.stop();
    this.action.dirty = true;
    this.goG.cut(16);
    if (this.gid) this.action.play(id, 'draw');
    if (low) this.action.main.t = this.action.main.dur * STOW;
    this.gid = id;
  }
  /** another weapon: this one goes down first, and what comes up is the next one */
  change(id, dt) {
    if (id !== (this.next || this.gid)) {
      if (id === this.gid) {
        this.next = '';
        this.action.play(id, 'draw');
        this.action.main.t = this.action.main.dur * STOW;
      } else {
        if (!this.next) this.action.stow(clipTime(id, 'draw'));
        this.next = id;
      }
    }
    if (this.next && this.action.stowed(dt)) this.setGun(this.next, true);
  }
  /**
   * Flinch away from the shot, where it hit: the head snaps back, shoulders and arms are thrown round, a leg gives way.
   * at: the place in the world. Purely visual, hit volumes do not move.
   */
  hit(shield, crit, dir, d = 30, at = null) {
    if (dir) {
      const s = Math.sin(this.g.rotation.y),
        c = Math.cos(this.g.rotation.y),
        f = -(dir.x * s + dir.z * c),
        r = dir.x * c - dir.z * s,
        k = clamp(d / 45, 0.35, 1.7) * (shield ? 0.7 : 1);
      this.fx1.kick(-f * k * (crit ? 3 : 5.5));
      this.fz1.kick(-r * k * 4.5 + rnd(-1, 1) * k);
      this.hx.kick(-f * k * (crit ? 21 : 5));
      this.hz.kick(-r * k * (crit ? 14 : 4) + rnd(-2, 2));
      if (at) {
        const x = (at.x - this.g.position.x) * c - (at.z - this.g.position.z) * s, // to the right of the middle
          y = (at.y - this.g.position.y) / (1 - 0.3 * this.st.crouch),
          arm = clamp(x / 0.2, -1, 1) || 0;
        // a push on one side turns the body around its middle
        if (y > 0.85 && !crit) {
          this.twist.kick(arm * f * k * 9);
          this.knock.kick((arm * f * 5 - r * 3) * k);
        } else if (y <= 0.85) {
          this.leg[x < 0 ? 'L' : 'R'].kick(k * 5.5);
          this.dip.kick(-0.55 * k);
          this.fz1.kick(x < 0 ? k * 1.6 : -k * 1.6);
        }
      }
    }
    this.spot = at ? at.clone().sub(this.g.position) : null;
    this.flash = 1;
    this.fc = shield ? [0.2, 0.75, 0.95] : crit ? [1.7, 0.95, 0.15] : [1.05, 0.98, 0.92];
    this.glow();
  }
  /** the colour of a hit, strongest around the place, or all over the soldier */
  glow() {
    const f = this.flash * this.flash,
      a = this.u.at.value;
    if (this.spot) a.set(this.g.position.x + this.spot.x, this.g.position.y + this.spot.y, this.g.position.z + this.spot.z, 1);
    else a.w = 0;
    if (this.fc) this.u.fl.value.setRGB(...this.fc).multiplyScalar(f);
  }
  shoot() {
    if (this.next) this.setGun(this.next);
    const { vm } = WEAPONS[this.gid],
      z = Math.min(0.085, vm.z),
      up = Math.min(11, vm.up);
    this.hot = 1.1;
    if (this.t - this.shotAt < 0.04) return; // one of several bolts of the same shot
    this.shotAt = this.t;
    this.back.kick(z * 48);
    this.up.kick(up * 1);
    this.fx1.kick(-z * 16);
    this.hx.kick(-z * 30);
    this.action.play(this.gid, 'fire');
    if (this.gid === HEAVY) this.spent = 1.8;
  }
  /** a swing of the knife: `s` as in a `slap` event */
  slash(s) {
    if (this.next) this.setGun(this.next);
    if (this.gid !== 'knife') return;
    this.action.play('knife', BLADE_CLIPS[s]);
    this.hot = 0.8;
  }
  muzzle(out = V()) {
    this.gun.group.updateWorldMatrix(true, false);
    return out.copy(this.gun.muzzle).applyMatrix4(this.gun.group.matrixWorld);
  }
  /**
   * Break into tumbling pieces, after a blink in which the soldier stands still in white: that is where a kill hits home.
   * how: see fallOf() in weapons/feel.js; at: where the last shot hit; drop: called for every piece with its name when it first touches the ground
   */
  shatter(dir, how, { at, crit, world, fx, drop }) {
    this.flash = 1;
    this.fc = crit ? [2.6, 2.6, 2.7] : [1.7, 1.5, 1.4];
    this.spot = null;
    this.glow();
    this.g.updateMatrixWorld(true);
    // a blast comes from below, on the side the push comes from
    const from = how.round
        ? this.b.pelvis
            .getWorldPosition(V())
            .addScaledVector(dir, -0.7)
            .add(V(0, -0.75, 0))
        : at,
      across = V(dir.z, 0, -dir.x); // the axis around which the shot topples things over
    this.g.userData.stands = 0; // the pieces lie somewhere else
    this.debris = {
      t: 0,
      hold: crit ? 0.07 : 0.04,
      w: world,
      fx,
      crit,
      drop,
      weight: how.weight,
      burn: how.burn || ASH,
      burst: how.burst,
      L: [...Object.entries(this.b).filter(([n]) => n.length < 4 || !n.startsWith('hd')), ['gun', this.gunH]].map(([n, o]) => {
        const p = V(),
          q = new THREE.Quaternion(),
          s = V();
        o.matrixWorld.decompose(p, q, s);
        // the joint is at the upper end of a limb, its weight is in the middle
        const mid = V(0, LONG.test(n) ? -0.2 : n === 'chest' ? 0.2 : 0, 0)
            .applyQuaternion(q)
            .add(p),
          far = mid.distanceTo(from),
          k = lerp(how.blow, how.rest, smooth((far - how.near) / 0.45)) * how.force * rnd(0.75, 1.15),
          way = how.round ? mid.clone().sub(from).normalize() : dir,
          top = clamp((mid.y - this.g.position.y) / 1.2, 0, 1.3), // the feet stay behind
          v = way
            .clone()
            .multiplyScalar(k * (how.round ? 1 : 0.35 + 0.65 * top))
            .add(V(rnd(-1, 1), rnd(-0.3, 1), rnd(-1, 1)).multiplyScalar(how.scatter));
        v.y += how.lift * rnd(0.5, 1.2);
        if (n === 'head' && crit) v.add(V(dir.x * 1.5, 4.5, dir.z * 1.5));
        return {
          o,
          n,
          p,
          q,
          v,
          // tumbling over in the direction it flies, the lighter the faster
          w: across
            .clone()
            .multiplyScalar(k * 1.1)
            .add(V(rnd(-5, 5), rnd(-5, 5), rnd(-5, 5)))
            .multiplyScalar(how.spin * (n === 'head' && crit ? 2.2 : n === 'chest' || n === 'pelvis' ? 0.6 : 1)),
          wait: Math.min(0.11, Math.max(0, far - 0.15) * (how.round ? 0.03 : 0.085)), // it runs through the body from where it was hit
          g: false
        };
      })
    };
    this.broken = true;
    this.dress();
    this.g.position.set(0, 0, 0);
    this.g.quaternion.identity();
    this.tumble(0);
    this.g.updateMatrixWorld();
  }
  revive() {
    this.g.userData.stands = STANDS;
    this.debris = null;
    this.broken = false;
    this.dress();
    for (const s of this.springs) s.reset();
    for (const f of [this.tip, this.lag]) f.set([0, 0]);
    this.raise.set([0, 0, 0, 0, 0]);
    this.st.up = this.st.low = 0;
    for (const b of [this.goL, this.goG]) b.reset();
    this.bent.identity();
    this.u.gone.value = 0;
    for (const [k] of this.meshes) k.castShadow = true;
    this.gunH.scale.setScalar(1);
    this.action.stop();
    this.act = -1;
    this.hot = this.st.air = this.st.slide = 0;
    this.feet = null;
    this.g.visible = true;
  }
  /** s: the state of a player, see zero() in game/player.js; `calm` lets the weapon hang while standing in the menu */
  update(dt, s, visible = true) {
    // gone before the next bullet of an automatic weapon arrives, so that every single hit shows
    if (!(this.debris?.t < this.debris?.hold)) this.flash = Math.max(0, this.flash - dt * 11);
    this.glow();
    if (this.debris) return this.tumble(dt);
    this.g.visible = visible;
    if (!visible) return;
    dt = Math.min(dt, 0.1);
    if (s.weapon) this.change(s.weapon, dt);
    this.t += dt;
    this.hot = Math.max(0, this.hot - dt);
    if (this.act !== (s.act || 0)) this.follow(s.act || 0);
    this.action.step(dt, this.gun, s.pitch * 0.65);
    for (const q of this.springs) q.step(Math.min(dt, 0.05));
    const S = this.st,
      D = (k, v, r) => ease(S, k, +v, r, dt),
      sin = Math.sin(s.yaw),
      cos = Math.cos(s.yaw),
      lx = s.v.x * cos - s.v.z * sin,
      lz = s.v.x * sin + s.v.z * cos;
    D('spd', s.grounded && !s.sliding ? Math.hypot(lx, lz) : 0, 14);
    D('crouch', s.crouch, 16);
    D('air', !s.grounded, 14);
    D('slide', !!s.sliding, 12);
    D('sprint', s.sprint && !s.sliding && !this.hot && !this.action.busy, s.sprint ? 9 : 16);
    this.takeAim(dt, s);
    D('ax', s.grounded ? lx - S.lx : 0, 16); // getting going and stopping
    D('az', s.grounded ? lz - S.lz : 0, 16);
    D('lx', lx, 12);
    D('lz', lz, 12);
    D('turn', clamp(angDiff(this.yaw ?? s.yaw, s.yaw) / Math.max(dt, 0.001), -6, 6), 8);
    this.yaw = s.yaw;
    this.tip.step([clamp(S.az * 0.035, -0.12, 0.12), clamp(S.ax * 0.035, -0.12, 0.12)], dt);
    this.lag.step([S.turn * 0.028, clamp(-s.v.y * 0.022, -0.12, 0.12) + clamp(S.speed.crouch * 0.01, -0.08, 0.08)], dt);
    S.go = smooth(S.spd / 2.2); // 0 standing, 1 on the move
    if (s.grounded && this.fell < -3) {
      this.dip.kick(clamp(this.fell * 0.16, -2.4, 0));
      this.hx.kick(clamp(-this.fell * 0.45, 0, 5));
    }
    this.fell = s.grounded ? 0 : Math.min(s.v.y, 0);
    this.g.position.copy(s.p);
    this.g.rotation.set(0, s.yaw, 0);
    this.phase += (dt * S.spd) / (0.75 + 0.42 * S.spd); // in steps: two of them make 1
    this.poseBody(s);
    this.poseLegs(dt, s);
    this.poseGun(dt, s);
    this.poseHead(dt, s);
    this.poseArms(dt, s);
  }
  /** moves everything that has to do with aiming on, see AIM */
  takeAim(dt, s) {
    const S = this.st,
      go = (k, to, time) => (S[k] += clamp(to - S[k], -dt / time, dt / time)),
      fired = this.hot > 0 || s.sliding;
    // as long as the weapon is slow to aim with; whoever fires from the hip has it up at once
    go('up', s.ads ? 1 : fired ? 0.72 : 0, (0.16 + 0.9 * WEAPONS[this.gid].ads) / (fired && !s.ads ? 2 : 1));
    go('low', s.calm ? 1 : 0, 0.5);
    S.calm = smooth(S.low);
    const part = k => smooth((S.up - AIM[k][0]) / (AIM[k][1] - AIM[k][0])),
      // on the way the weapon is pushed ahead and comes back into the shoulder
      round = Math.sin(Math.PI * S.up) ** 2 * (1 - S.sprint);
    [S.body, S.stock, S.aim, S.eye, this.push] = this.raise.step([part('body'), part('stock'), part('aim'), part('eye'), round], dt);
  }
  /** put down somewhere else at once: the feet are there already, nothing steps or swings after them */
  plant() {
    this.feet = null;
    this.st.legs = this.st.turn = 0;
    this.yaw = undefined;
  }
  /** stands there as if it had done so for a while. For soldiers who come into the picture and are not in a match; s as in update() */
  settle(s) {
    this.action.stop();
    if (s.weapon) this.setGun(s.weapon);
    this.action.stop();
    this.plant();
    for (let i = 0; i < 30; i++) this.update(1 / 30, s);
  }
  /** the hands of the player got busy with something else */
  follow(act) {
    const name = actOf(act);
    if (name && this.next) this.setGun(this.next);
    // after coming back to life whatever went on before is over
    if (this.act !== -1) name ? this.action.play(this.gid, name) : this.action.release();
    this.act = act;
  }
  // The height of the head and its lean are part of the hit test, see headOf() in game/player.js: keep them in step.
  poseBody(s) {
    const S = this.st,
      ph = this.phase * Math.PI * 2,
      k = S.go * (1 - S.air),
      stand = (1 - S.go) * (1 - S.air),
      hold = this.gun.hold,
      dip = clamp(this.dip.x, -0.12, 0.04),
      breath = Math.sin(this.t * 1.7) * 0.8 + sway(this.t, this.seed) * 0.3,
      shift = sway(this.t * 0.6, this.seed + 2); // from one leg to the other
    const [ahead, aside] = this.tip.x;
    const brace = S.body * (1 - S.sprint) * (1 - S.slide) * (1 - S.air) * (this.gun.hold.free ? 0 : 1); // behind the sight
    this.lean = 0.06 + 0.035 * brace + 0.16 * S.sprint + 0.1 * S.crouch - 0.5 * S.slide - (S.lz * 0.008 + ahead) * (1 - S.slide);
    // running throws the weight from one leg to the other, a bend is taken leaning in
    const roll = -S.lx * 0.016 - aside + S.turn * S.spd * 0.0016 * k - Math.sin(ph) * 0.03 * S.sprint * k,
      // the arms and the shoulders go against the legs: 1 when the left foot is in front, and the right arm with it
      stroke = Math.cos(ph + 0.35),
      swing = stroke * (0.1 + 0.1 * S.sprint) * k,
      bob = Math.cos(ph * 2) * (0.016 + 0.014 * S.sprint) * k,
      sink = Math.hypot(...this.tip.x) * 0.3 * (1 - S.slide), // knees give when it starts, stops or turns back
      y = 0.92 - 0.42 * S.crouch - 0.1 * S.slide + bob + dip * 0.7 - sink - (0.014 * brace + 0.012 * this.push) * (1 - S.crouch),
      z = 0.02 + 0.1 * S.crouch - 0.015 * brace * stand;
    const P = this.b.pelvis,
      C = this.b.chest;
    this.swing = swing;
    this.stroke = stroke;
    // the hips turn towards the way the legs go and sink a little on the run; the back makes up for it
    P.position.set(shift * 0.016 * stand, y - 0.035 * k * (1 - 2 * S.crouch) + dip * 0.5 - 0.012 * stand - 0.075 * S.slide, z - 0.05 * S.slide);
    turned(-this.lean * 0.45, S.legs * 0.6 - swing, roll + Math.sin(ph) * 0.05 * k + shift * 0.045 * stand, P.quaternion);
    C.position.set(P.position.x * 0.5, y + 0.09 + breath * 0.005 * stand, z);
    this.nod = -Math.cos(ph * 2 - 0.6) * 0.03 * S.sprint * k;
    this.roll = roll;
    this.tilt = clamp(
      -this.lean + this.nod + s.pitch * 0.35 - clamp(this.fx1.x, -0.45, 0.45) + breath * 0.011 * stand + this.action.arm.bend,
      -0.95,
      0.95
    );
    const side = roll + clamp(this.fz1.x, -0.4, 0.4) - shift * 0.01 * stand,
      blade = hold.blade * (1 - 0.45 * S.sprint) * (1 - 0.4 * S.calm);
    turned(this.tilt, -blade + swing * 1.5 + this.action.arm.turn + clamp(this.twist.x, -0.5, 0.5), side, C.quaternion);
    C.as = { p: C.position, q: C.quaternion };
    // the hips come along when the chest turns further than a spine does
    within(P.quaternion, C.quaternion, JOINTS.spine);
    this.trunk = turned(this.tilt, 0, side, this.trunk); // the same without the twist: what the weapon rests on
  }
  poseLegs(dt, s) {
    const S = this.st,
      P = this.b.pelvis,
      moving = S.spd > 0.7;
    // run forwards or backwards with the hips turned, whichever is nearer to the way it goes
    if (moving) {
      const way = Math.atan2(-S.lx, -S.lz);
      if (Math.abs(way) > 1.95) this.reverse = true;
      else if (Math.abs(way) < 1.45) this.reverse = false;
      const to = clamp(this.reverse ? wrap(way + Math.PI) : way, -0.95, 0.95) * (1 - 0.6 * S.slide);
      S.legs += clamp(wrap(to - S.legs), -1.5, 1.5) * (1 - Math.exp(-11 * dt));
      this.feet = null;
    } else if (!s.grounded || s.sliding) {
      S.legs = damp(S.legs, 0, 9, dt);
      this.feet = null;
    } else {
      // standing: the feet stay where they are until the body has turned too far, then they step after it
      if (!this.feet) this.feet = { yaw: s.yaw + S.legs, from: 0, turn: 0, t: 1 };
      const F = this.feet,
        off = angDiff(s.yaw, F.yaw);
      if (F.t >= 1 && (Math.abs(off) > 0.75 || (Math.abs(off) > 0.12 && (F.rest = (F.rest || 0) + dt) > 0.5)))
        Object.assign(F, { from: F.yaw, t: 0, rest: 0 });
      if (F.t < 1) {
        F.t = Math.min(1, F.t + dt / 0.34);
        F.yaw = F.from + angDiff(F.from, s.yaw) * smooth(F.t);
      }
      S.legs = clamp(angDiff(s.yaw, F.yaw), -1.3, 1.3);
    }
    // turning back on the spot the way goes through nothing: the feet come together there instead of changing places
    const speed = Math.max(Math.hypot(S.lx, S.lz), S.spd, 0.01),
      dx = S.lx / speed,
      dz = S.lz / speed,
      back = ease(S, 'back', this.reverse ? -1 : 1, 14, dt),
      cr = S.crouch,
      kneel = cr * (1 - S.go) * (1 - S.air) * (1 - S.slide),
      duty = lerp(0.62, 0.38, smooth((S.spd - 1.5) / 4.5)),
      reach = Math.min(0.46 - 0.15 * cr, S.spd * 0.075 + 0.06),
      lift = (0.1 + 0.018 * S.spd) * (1 - 0.3 * cr),
      cl = Math.cos(S.legs),
      sl = Math.sin(S.legs),
      put = (x, y, z) => V(x * cl + z * sl, y, -x * sl + z * cl), // from the frame of the legs to the frame of the body
      first = ease(S, 'first', +(this.tip.v[0] > 0), 12, dt), // the foot that goes first
      rise = ease(S, 'rise', clamp(s.v.y / 7, -1, 1), 16, dt); // a second jump turns it round at once
    for (const [n, w] of [
      ['L', -1],
      ['R', 1]
    ]) {
      const right = w > 0,
        hip = V(w * 0.1, -0.05, 0)
          .applyQuaternion(P.quaternion)
          .add(P.position),
        g = stride(this.phase + (right ? 0.5 : 0), duty),
        F = this.feet;
      // on the spot: the left foot in front, the right one turned out behind; one after the other when turning
      const step = F && F.t < 1 ? Math.sin(Math.PI * clamp(F.t * 2 - (right ? 1 : 0), 0, 1)) : 0,
        wide = 0.125 + 0.03 * cr,
        t = put(w * wide, ANKLE + step * 0.07, right ? 0.13 : -0.13);
      let pitch = -step * 0.3,
        out = right ? -0.42 : 0.06;
      // down on one knee
      if (kneel > 0.01) {
        t.lerp(right ? put(0.15, 0.115, 0.42) : put(-0.13, ANKLE, -0.24), kneel);
        if (right) pitch = lerp(pitch, -1.15, kneel);
        out = lerp(out, right ? -0.2 : 0.1, kneel);
      }
      // walking and running
      const m = put(w * lerp(0.1, 0.07, S.sprint), ANKLE + g.y * lift, 0.01).add(V(dx * g.x * reach, 0, dz * g.x * reach)),
        roll = g.r * back * Math.min(1, S.spd / 5);
      t.lerp(m, S.go);
      pitch = lerp(pitch, roll, S.go);
      out = lerp(out, -w * 0.07, S.go);
      // in the air: one knee up on the way up, legs reaching for the ground on the way down
      if (S.air > 0.01) {
        const up = (rise + 1) / 2;
        t.lerp(right ? put(0.12, lerp(0.2, 0.46, up), lerp(0.06, -0.2, up)) : put(-0.12, lerp(0.13, 0.24, up), lerp(-0.1, 0.24, up)), S.air);
        pitch = lerp(pitch, right ? -0.35 : -0.35 - 0.6 * up, S.air);
      }
      if (S.slide > 0.01) {
        t.lerp(right ? V(0.13, 0.11, -0.8) : V(-0.14, 0.09, -0.3), S.slide);
        pitch = lerp(pitch, right ? 0.75 : 0.1, S.slide);
      }
      // the feet push off behind the body and brake in front of it; what still has to find its place is lifted, not dragged
      const firm = (1 - S.air) * (1 - S.slide) * 1.1;
      t.add(V(-this.tip.x[1] * firm, 0, -this.tip.x[0] * firm));
      t.y += Math.sin(Math.PI * S.go) * lerp(0.015, 0.055, right ? first : 1 - first) * firm;
      // a shot in the leg: the knee gives way and the foot slips back
      const weak = clamp(this.leg[n].x, 0, 0.3);
      t.add(put(0, weak * 0.28, weak * 0.75));
      pitch -= weak * 1.6;
      // a tilted sole lifts the ankle over the toes or the heel
      t.y += (Math.max(0, -Math.sin(pitch)) * 0.12 + Math.max(0, Math.sin(pitch)) * 0.05) * (1 - S.air) * (1 - (right ? kneel : 0));
      const pole = put(w * (0.16 + 0.12 * cr) + (right ? 0.1 : 0) * (1 - S.go), 0.12, -1);
      if (!right) pole.lerp(V(-0.8, 0.75, -0.5), S.slide);
      const ankle = ik(hip, t, pole, THIGH, SHIN, this.b['th' + n], this.b['sh' + n], -1),
        foot = this.b['ft' + n];
      foot.position.copy(ankle);
      turned(pitch, S.legs * (1 - S.slide) + out, 0, foot.quaternion);
    }
  }
  /** places the weapon: at the shoulder, in front of the eye, or carried */
  poseGun(dt, s) {
    const S = this.st,
      A = this.action,
      h = this.gun.hold,
      G = this.gunH,
      base = this.b.chest.position,
      ph = this.phase * Math.PI * 2,
      aim = S.aim,
      work = A.work,
      p = G.position,
      q = G.quaternion;
    // it turns around the point at the shoulder, so the stock stays put wherever the soldier looks
    const rest = V(h.x, h.y - h.drop * (1 - S.stock), h.z - 0.035 * this.push)
      .applyQuaternion(this.trunk)
      .add(base);
    const off = clamp(this.knock.x, -0.3, 0.3);
    // it is heavy: when the soldier turns or drops the muzzle comes a moment later, behind the sight only a little
    const loose = 1 - 0.75 * aim,
      [late, low] = this.lag.x,
      still = (1 - S.go) * loose;
    turned(
      s.pitch - h.dip * (1 - aim) - Math.abs(off) * 0.5 + low * loose + sway(this.t, this.seed + 5) * 0.014 * still,
      0.07 * (1 - aim) + off - late * loose + sway(this.t, this.seed + 7) * 0.016 * still,
      off * 0.4 - late * 0.5 * loose - 0.13 * this.push,
      q
    );
    p.set(0, h.y - h.gy, h.butt)
      .applyQuaternion(q)
      .negate()
      .add(rest);
    const lead = ([x, y, z, rx, ry, rz], k, look) => {
      if (k < 0.004) return;
      p.lerp(V(x, y, z).applyQuaternion(this.trunk).add(base), k);
      q.slerp(turned(rx + s.pitch * look, ry, rz, q1), k);
    };
    if (h.low) lead(h.low, 1 - S.aim, 0.5);
    lead(h.rest, S.calm * (1 - work), 0);
    if (S.sprint > 0.004) {
      const [x, y, z, rx, ry, rz] = h.run,
        a = this.stroke,
        b = Math.cos(ph * 2);
      if (this.single) {
        // one hand is enough for it, so the arms run along
        const { p: at, up } = pump(1, a),
          k = S.sprint;
        p.lerp(at.applyQuaternion(this.b.chest.quaternion).add(base), k);
        q.slerp(turned(rx + up, ry, rz, q1), k);
      } else lead([x - a * 0.03, y + b * 0.018, z, rx + b * 0.04, ry + a * 0.1, rz + a * 0.05], S.sprint, 0.25);
    }
    lead(h.work, work * 0.85, 0.5);
    // the other hand is busy: this one keeps the weapon at the side
    if (h.one) lead(h.one, A.arm.one * (1 - S.sprint) * (1 - S.calm), 0.2);
    // walking makes it sway a little, less behind the sight
    const step = S.go * (1 - 0.7 * S.aim) * (1 - S.sprint);
    p.add(V(Math.sin(ph) * 0.008 * step, Math.cos(ph * 2 + 0.6) * 0.007 * step + low * 0.12 * loose, 0));
    // recoil: straight back into the shoulder, then the muzzle climbs
    const kick = clamp(this.back.x, -0.02, 0.1),
      butt = V(0, 0, h.butt);
    p.add(butt.clone().applyQuaternion(q));
    q.multiply(q1.setFromAxisAngle(X, clamp(this.up.x, -0.06, 0.5)));
    p.add(butt.setZ(kick - h.butt).applyQuaternion(q));
    // what the running clip does with it
    const o = A.gun;
    p.add(V(o[0], o[1], o[2]).applyQuaternion(q));
    q.multiply(turned((o[3] * Math.PI) / 180, (o[4] * Math.PI) / 180, (o[5] * Math.PI) / 180, q1));
    this.goG.step(p, q, dt);
    G.updateMatrix();
    const m = this.gun;
    if (this.spent > 0) {
      this.spent -= dt;
      if (m.parts.mag && !A.busy) m.parts.mag.visible = this.spent <= 0;
    }
  }
  /** the head follows the view, comes down behind the sight and looks after the hands when they are busy */
  poseHead(dt, s) {
    const S = this.st,
      C = this.b.chest,
      H = this.b.head,
      N = this.b.neck,
      work = this.action.work,
      near = S.eye * (1 - S.sprint) * (1 - work) * (1 - this.action.low),
      idle = Math.sin(this.t * 0.7) * Math.sin(this.t * 0.31 + 1) * (1 - S.go) * (1 - S.aim),
      loose = 1 - near;
    // it sits on the chest: leaning, swinging and nodding go through to it, the neck only takes back a part
    turned(
      s.pitch * 0.78 - clamp(this.hx.x, -0.9, 0.9) - 0.3 * work - this.action.arm.look - 0.1 * near + (this.nod - this.lean * 0.4) * loose,
      0.12 * work + idle * 0.3 * (0.4 + S.calm) + this.swing * loose,
      clamp(this.hz.x, -0.7, 0.7) - 0.17 * near + this.roll * loose,
      H.quaternion
    );
    within(H.quaternion, C.quaternion, JOINTS.neck);
    // the neck bends half as far, and the head turns on top of it
    N.quaternion.copy(this.trunk).slerp(H.quaternion, 0.5);
    N.position.set(0, 0.41, 0).applyQuaternion(this.trunk).add(C.position);
    H.position
      .set(0, 0.085, 0.005)
      .applyQuaternion(N.quaternion)
      .add(N.position)
      .add(V(0, 0.065, -0.02).applyQuaternion(H.quaternion));
    if (near < 0.001) return;
    // Nobody bends the neck down to a sight: it only leans over a little, as above, and the weapon comes up to the eye. The way is
    // worked out from where the sight rests, not from where it is right now, or the weapon would hold still under recoil and sway
    const { sight, hold } = this.gun,
      along = turned(s.pitch, 0, 0, q1),
      to = V(0.034, -0.008, -0.1).applyQuaternion(H.quaternion).add(H.position);
    to.sub(V(hold.x, hold.y, hold.z).applyQuaternion(this.trunk).add(C.position)).applyQuaternion(q2.copy(along).invert());
    to.x -= sight.x;
    to.y -= sight.y - hold.y + hold.gy;
    this.gunH.position.add(to.setZ(0).clampLength(0, hold.meet).multiplyScalar(near).applyQuaternion(along)); // prettier-ignore
    this.gunH.updateMatrix();
  }
  /** the shoulder of a side: 1 right, -1 left */
  shoulder(w) {
    const C = this.b.chest;
    return V(w * SHOULDER.x, SHOULDER.y + (w > 0 ? 0.015 : 0.01) * this.st.aim, 0)
      .applyQuaternion(C.quaternion)
      .add(C.position);
  }
  /**
   * The hand at the grip leads the weapon: where its wrist cannot go, the weapon does not go either. Only behind the sight the
   * weapon points where the soldier looks, whatever that means for the wrist
   */
  yieldTo(dt, s) {
    const free = this.gid === 'knife' ? 1 : 1 - this.st.aim * (1 - this.action.work),
      hand = this.hands.R,
      G = this.gunH;
    this.give = free * 25; // what the wrist does not have to do on its own
    const bent = this.bent;
    if (free < 0.01 || !hand.live || this.action.moved & 2) return void bent.identity();
    const sh = this.shoulder(1),
      C = this.b.chest;
    q3.copy(G.quaternion);
    q4.identity();
    G.updateMatrix();
    const p = hand.p.clone().applyMatrix4(G.matrix);
    for (let i = 0; i < 2; i++) {
      const q = q3.clone().multiply(hand.q),
        goal = wristAt(1, p, q, HAND),
        e = hand.e || elbowOf(1, sh, goal, q, V(0.62, -1, 0.12), UPPER, FORE, C.as, null, SLACK + this.give);
      if (!settle(1, goal.clone().sub(jointOf(sh, goal, e, UPPER, FORE)).normalize(), hingeOf(e, sh, goal), q, undefined, q2)) break; // prettier-ignore
      q1.identity().slerp(q2, free);
      q3.premultiply(q1);
      q4.premultiply(q1);
    }
    // bit by bit: past the end of a joint the way out can be on the other side from one moment to the next
    const far = bent.angleTo(q4);
    if (far > 1e-4) bent.slerp(q4, Math.min(1 - Math.exp(-28 * dt), (14 * dt) / far));
    G.position.sub(p).applyQuaternion(bent).add(p);
    G.quaternion.premultiply(bent);
    G.updateMatrix();
  }
  poseArms(dt, s) {
    const S = this.st,
      A = this.action,
      C = this.b.chest,
      G = this.gunH,
      guard = this.gun.hold.free,
      run = this.single ? S.sprint * (1 - A.work) : 0,
      free = guard ? 1 : run,
      { p: fistAt, dir: fistTo } = pump(-1, -this.stroke);
    fistAt.applyQuaternion(C.quaternion);
    fistTo.applyQuaternion(C.quaternion);
    if (guard) {
      const at = V(guard[0], guard[1] - 0.24 * S.calm, guard[2] + 0.18 * S.calm).applyQuaternion(this.trunk);
      fistTo.lerp(
        at
          .clone()
          .sub(V(-SHOULDER.x, SHOULDER.y - 0.2, 0.05).applyQuaternion(C.quaternion))
          .normalize(),
        1 - run
      );
      fistAt.lerp(at, 1 - run);
    }
    fistAt.add(C.position);
    this.yieldTo(dt, s);
    for (const [n, w] of [
      ['L', -1],
      ['R', 1]
    ]) {
      const right = w > 0,
        hand = this.hands[n],
        at = right ? A.rh : A.lh,
        k = hand.live ? 1 - Math.exp(-(A.moved & (right ? 2 : 1) ? 45 : 22) * dt) : 1,
        sh = this.shoulder(w);
      hand.live = true;
      hand.p.lerp(at.p, k);
      hand.q.slerp(at.q, k);
      const p = hand.p.clone().applyMatrix4(G.matrix),
        q = G.quaternion.clone().multiply(hand.q),
        elbow = V(w * (right ? 0.62 : 0.5), -1, right ? 0.12 : 0.05);
      // standing around, the supporting hand lies around the weapon in another way than behind the sight
      const { lay, steep } = this.gun.hold,
        hold = (1 - A.work) * (1 - Math.min(1, A.arm.k)) * (1 - S.sprint),
        idle = S.calm * hold,
        low = (1 - S.calm) * hold * clamp(-s.pitch / 1.2, 0, 1);
      if (!right && idle + low > 0.004) {
        const mid = V(0.03, 0, 0).applyQuaternion(q).add(p), // the middle of what it holds
          about = q1
            .setFromAxisAngle(V(0, 0, 1).applyQuaternion(G.quaternion), lay[0] * idle + steep[0] * low)
            .multiply(q2.setFromAxisAngle(V(1, 0, 0).applyQuaternion(q), lay[1] * idle + steep[1] * low));
        p.sub(mid).applyQuaternion(about).add(mid);
        q.premultiply(about);
      }
      // where the elbow hangs: below the hand, and out to the side when that is above the shoulder
      const hang = to => elbow.lerp(V(w * 0.55, -1, 0.12).lerp(V(w, -0.35, 0.35), smooth((to.y - sh.y) / 0.2)), A.arm.k),
        // away from the weapon, as for throwing. Without `dir` the hand continues the forearm
        go = (k, to, post, dir) => {
          if (k < 0.01) return;
          p.lerp(to, k);
          dir ||= to.clone().sub(jointOf(sh, to, elbow, UPPER, FORE + 0.08)); // prettier-ignore
          q.slerp(fist(dir.normalize(), post, q2), k);
        };
      if (!right) {
        go(free, fistAt, V(0.35, 1, 0), fistTo);
        const to = A.arm.p.clone().applyQuaternion(this.trunk).add(C.position),
          [ahead, post] = (A.arm.way || []).map(v => v && V(...v).applyQuaternion(this.trunk));
        if (A.arm.k >= 0.01) hang(to);
        if (A.arm.on && A.arm.own) {
          p.copy(to);
          q.copy(this.trunk).multiply(A.arm.q);
        } else if (A.arm.on) {
          go(1, to, post || (A.arm.held ? Y : V(0.3, 1, 0)), ahead || undefined);
          // straight up or down there is no telling where the thumb belongs: the hand must not turn over at once there
          const last = (hand.was ||= new THREE.Quaternion());
          if (A.arm.cut) last.copy(q);
          q.copy(last.slerp(q, 1 - Math.exp(-33 * dt)));
        }
        if (A.arm.cut) this.goL.cut(A.arm.on ? 26 : 18);
        this.goL.step(p, q, dt);
      }
      // on the way to the belt or anywhere else it goes around the body, not through it
      if (!right && (A.moved & 1 || A.arm.k > 0.01)) outside(p, C.as);
      // the shoulder follows when the arm is too short
      const goal = wristAt(w, p, q, HAND),
        way = goal.clone().sub(sh),
        L = way.length(),
        over = Math.max(0, L - (UPPER + FORE) * 0.95),
        out = Math.min(over, SHRUG + 0.06 * Math.max(0, s.pitch) * (1 - A.work)),
        bring = (over - out) * A.work;
      way.divideScalar(L);
      sh.addScaledVector(way, out - Math.max(0, shortest(UPPER, FORE) - L)); // and gives way to a hand that comes too close
      if (!right && bring > 0) {
        // no arm is long enough for this: the weapon comes to the hand, the left one goes first
        G.position.addScaledVector(way, -bring);
        G.updateMatrix();
        p.addScaledVector(way, -bring);
        goal.addScaledVector(way, -bring);
      } else if (!right && A.arm.k > 0.01) {
        // a hand without a weapon stays where the arm still gets to
        const far = Math.max(0, over - out - (UPPER + FORE) * 0.045);
        p.addScaledVector(way, -far);
        goal.addScaledVector(way, -far);
      }
      elbow.lerp(V(w * 0.3, -0.5, 1), run); // behind the body while the arms swing
      // the elbow swings round, it does not jump from one side of the arm to the other
      const off = right ? 0 : Math.max(A.arm.k, free),
        slack = A.moved & (right ? 2 : 1) ? 60 : SLACK + (right ? 30 * S.aim * Math.abs(s.pitch) : 15 * A.work),
        to = elbowOf(w, sh, goal, q, elbow, UPPER, FORE, C.as, hand.e, off < 0.5 ? slack + (right ? this.give : 0) : 0),
        e = (hand.e = hand.e ? swing(hand.e, to, sh, goal, 1 - Math.exp(-18 * dt), 16 * dt) : to);
      // before a joint goes too far the hand gives way: a free one with what is in it, the others around their grip. Turned like
      // that its wrist is somewhere else, so it takes a second look
      if (off > 0.01) q3.copy(q);
      for (let i = 0; i < 2; i++) {
        const fore = goal.clone().sub(jointOf(sh, goal, e, UPPER, FORE)).normalize(), // prettier-ignore
          hinge = hingeOf(e, sh, goal);
        q2.copy(q);
        if (off > 0.01 && relax(w, fore, hinge, q2)) q.slerp(q2, off);
        if (off > 0.99) break;
        settle(w, fore, hinge, q2.copy(q), slack > 50 ? 180 : i ? 0 : slack);
        q.slerp(q2, 1 - off);
        goal.copy(wristAt(w, p, q, HAND));
      }
      const fix = (hand.fix ||= new THREE.Quaternion());
      if (off > 0.01) {
        // it gives way bit by bit, or a hand that comes past the end of a joint would snap round
        q2.copy(q).multiply(q4.copy(q3).invert());
        const far = fix.angleTo(q2);
        fix.slerp(q2, Math.max(1 - Math.exp(-28 * dt), far < 0.9 ? 1 - 0.4 / far : 0));
        q.slerp(q2.copy(fix).multiply(q3), off);
        goal.copy(wristAt(w, p, q, HAND));
      } else fix.identity();
      const end = ik(sh, goal, e, UPPER, FORE, this.b['ua' + n], this.b['fa' + n], 1),
        o = this.b['hd' + n];
      o.quaternion.copy(q);
      o.position.copy(end).sub(wristAt(w, V(), q, HAND));
      this['gap' + n] = end.distanceTo(goal);
      let P = at.fingers;
      if (!right) {
        const it = A.arm.held && carry(A.arm.held);
        if (free > 0.5) P = POSES.fist;
        if (A.arm.k > 0.3) P = it?.pose || (A.arm.fist ? POSES.fist : POSES.open);
        if (it?.above && P === it.pose) P = tapping(it, A.arm.thumb, this.t);
      }
      this.bend(n, P, hand, k);
    }
    this.hold(A.arm.held, A.arm.lit);
  }
  /** moves the fingers of a hand towards a pose; k: how far in this frame */
  bend(n, P, { fingers: F, shown }, k) {
    let off = 0;
    for (let i = 0; i < 21; i++) {
      F[i] = lerp(F[i], P[i], k);
      off = Math.max(off, Math.abs(F[i] - shown[i]));
    }
    if (off < 1) return;
    F.forEach((v, i) => (shown[i] = v));
    bend(F, bent);
    FINGERS[n].forEach((name, i) => {
      const o = this.b[name],
        m = bent[few(i + 1)];
      (n === 'L' ? mirror(m) : m).decompose(o.position, o.quaternion, o.scale);
      o.position.multiplyScalar(HAND);
    });
  }
  /** what the free hand holds, by its name in props.js: a grenade before it flies, or a streak. '' for nothing */
  hold(id, lit = 1) {
    if (id && !this.held[id]) {
      this.b.hdL.add((this.held[id] = prop(id)));
    }
    if (id) {
      putIn(this.held[id], carry(id), this.b.hdL.quaternion, DOWN, HAND);
      kindle(this.held[id], lit);
    }
    for (const q in this.held) this.held[q].visible = q === id;
  }
  /** the pieces of a fallen soldier: they bounce, come to lie flat and burn away */
  tumble(dt) {
    const D = this.debris;
    D.t += dt;
    if (D.t < D.hold) dt = 0;
    const gone = clamp((D.t - LAST) / FADE, 0, 1);
    this.u.gone.value = gone;
    this.u.burn.value.setRGB(...D.burn);
    if (gone > 0.3) for (const [k] of this.meshes) k.castShadow = false;
    for (const d of D.L) {
      if (dt && D.t > D.hold + d.wait && !d.g) this.toss(d, D, dt);
      if (gone > 0 && gone < 0.9 && D.fx && d.n !== 'gun')
        for (let i = times(9 * dt); i > 0; i--) {
          const cold = Math.random() < 0.5; // flakes of ash between the glowing ones
          D.fx.spawn({
            p: d.p.clone().add(V(rnd(-0.1, 0.1), rnd(-0.3, 0.1), rnd(-0.1, 0.1)).applyQuaternion(d.q)),
            v: V(rnd(-0.25, 0.25), rnd(0.3, 1.1), rnd(-0.25, 0.25)),
            life: rnd(0.35, 0.8),
            r: cold ? 0.05 : D.burn[0] * 1.6,
            g: cold ? 0.05 : D.burn[1] * 1.6,
            b: cold ? 0.05 : D.burn[2] * 1.6,
            a: cold ? 0.8 : 0,
            s0: rnd(0.01, 0.022),
            s1: 0.003,
            drag: 0.6
          });
        }
      if (dt && D.fx && D.burst) this.trail(d, D, dt);
      if (D.crit && d.n === 'head' && !d.g && D.t < 0.9 && D.fx)
        for (let i = times(45 * dt); i > 0; i--)
          D.fx.spawn({
            p: d.p.clone(),
            v: V(rnd(-0.6, 0.6), rnd(-0.4, 0.8), rnd(-0.6, 0.6)),
            life: rnd(0.2, 0.45),
            r: 2.6,
            g: 2.7,
            b: 2.8,
            s0: 0.018,
            s1: 0.004,
            gr: 3
          });
      d.o.position.copy(d.p).divideScalar(this.g.scale.x); // somebody huge is one because of this scale, see roles.js
      d.o.quaternion.copy(d.q);
    }
    // all of them, for whoever asks what is in the picture
    BOX.setFromPoints(D.L.map(d => d.o.position)).getBoundingSphere(BALL).radius += LIMB;
    for (const [k] of this.meshes) k.boundingSphere.copy(BALL);
    this.gunH.scale.setScalar(Math.max(1 - gone, 0.001)); // its materials are shared with all the others
    this.g.visible = gone < 1;
  }
  /** what a piece leaves behind on its way: dust while it is fast, embers after a blast, arcs from a weapon with energy */
  trail(d, D, dt) {
    const { trail, embers, arcs } = D.burst,
      p = d.p;
    if (d.n === 'gun') return;
    if (D.t < trail && !d.on && d.v.lengthSq() > 12)
      for (let i = times(18 * dt); i > 0; i--)
        D.fx.spawn({
          p,
          v: d.v.clone().multiplyScalar(0.12),
          life: rnd(0.3, 0.55),
          r: 0.11,
          g: 0.105,
          b: 0.1,
          a: 0.55,
          s0: 0.07,
          s1: 0.3,
          k: 2,
          drag: 3,
          gr: -0.4
        });
    if (embers && !d.g && D.t < 1)
      for (let i = times(9 * dt); i > 0; i--)
        D.fx.spawn({
          p,
          v: V(rnd(-0.5, 0.5), rnd(0, 0.9), rnd(-0.5, 0.5)),
          life: rnd(0.4, 0.9),
          r: 6,
          g: 1.9,
          b: 0.4,
          a: 0.6,
          s0: rnd(0.014, 0.026),
          s1: 0.003,
          drag: 1,
          gr: 1
        });
    if (arcs && D.t < 0.9)
      for (let i = times(16 * dt); i > 0; i--) {
        const v = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
        const [r, g, b] = D.burn.map(c => c * 3);
        D.fx.spawn({
          p: p.clone().addScaledVector(v, 0.08),
          v: v.multiplyScalar(1.4),
          life: rnd(0.06, 0.14),
          r,
          g,
          b,
          a: 0.7,
          s0: 0.014,
          s1: 0.003,
          len: 0.6,
          k: 1
        });
      }
  }
  /** one piece on its way */
  toss(d, D, dt) {
    const thick = d.n === 'chest' || d.n === 'pelvis' ? 0.12 : d.n === 'head' ? 0.1 : 0.06;
    d.v.y -= 15 * D.weight * dt;
    // the ground it has touched counts as even for the next half metre
    if (d.on && d.on.distanceTo(d.p) > 0.5) d.on = null;
    const L = d.v.length() * dt,
      h = !d.on && L > 0.0005 ? D.w.ray(d.p, d.v.clone().normalize(), L + thick) : null;
    if (h && h.normal.y > 0.7) {
      d.on = h.point;
      d.flat = h.normal.clone();
      if (!d.rang) D.drop?.(d.n, d.p, h);
      d.rang = true;
    } else if (h) d.v.addScaledVector(h.normal, -1.4 * d.v.dot(h.normal)).multiplyScalar(0.8);
    if (!h) d.p.addScaledVector(d.v, dt);
    const deep = d.on ? thick - d.p.clone().sub(d.on).dot(d.flat) : -1,
      hit = d.on ? -d.v.dot(d.flat) : 0;
    if (deep >= 0) {
      d.p.addScaledVector(d.flat, deep);
      if (hit > 0) d.v.addScaledVector(d.flat, hit * (hit > 1.6 ? 1.38 : 1));
      d.v.multiplyScalar(hit > 1.6 ? 0.6 : Math.exp(-9 * dt));
      // it rolls the way it slides
      const roll = V(d.v.z, 0, -d.v.x).multiplyScalar(d.n === 'head' ? 8 : 2.5);
      d.w.lerp(roll, 1 - Math.exp(-14 * dt));
      if (d.v.length() < 0.35) d.g = true;
    }
    const a = d.w.length();
    if (a > 0.01) d.q.premultiply(q1.setFromAxisAngle(d.w.clone().divideScalar(a), a * dt));
    // long pieces do not stay on their ends
    if (deep >= 0 && d.n !== 'head') {
      const along = (d.n === 'gun' ? V(0, 0, 1) : Y.clone()).applyQuaternion(d.q),
        lie = along.clone().projectOnPlane(d.flat);
      if (lie.length() > 0.05) d.q.premultiply(q2.identity().slerp(q1.setFromUnitVectors(along, lie.normalize()), 1 - Math.exp(-18 * dt)));
    }
  }
  dispose() {
    this.scene.remove(this.g);
    for (const m of Object.values(this.mats)) m.dispose();
    this.skeleton.dispose();
  }
}
