// Third-person character: rigid armour pieces on a small IK skeleton.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MODELS } from './weapons/models.js';
import { wearMat } from './weapons/materials.js';
import { anchor } from './weapons/hands.js';
import { solid } from './weapons/builder.js';
import { V, clamp, damp, lerp, rnd, Spring } from './util.js';

const rbox = (w, h, d, b, x = 0, y = 0, z = 0, r) => {
  const c = new THREE.BoxGeometry(w, h, d, 4, 4, 4),
    P = c.attributes.position,
    v = V(),
    H = V(w / 2 - b, h / 2 - b, d / 2 - b),
    nH = H.clone().negate();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    const k = v.clone().clamp(nH, H);
    v.sub(k);
    const l = v.length();
    if (l > 0) v.multiplyScalar(b / l);
    v.add(k);
    P.setXYZ(i, v.x, v.y, v.z);
  }
  c.computeVertexNormals();
  if (r) c.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r)));
  c.translate(x, y, z);
  return c;
};
const cap = (r, l, x = 0, y = 0, z = 0) => {
  const c = new THREE.CapsuleGeometry(r, l, 4, 12);
  c.translate(x, y, z);
  return c;
};
const lat = (p, x = 0, y = 0, z = 0, n = 16) => {
  const c = new THREE.LatheGeometry(
    p.map(q => new THREE.Vector2(q[0], q[1])),
    n
  );
  c.translate(x, y, z);
  return c;
};
/** a limb or torso from [radius, height] rings, squashed front to back */
const tube = (rings, depth = 1, x = 0, y = 0, z = 0, n = 18, arc = 0) => {
  const c = new THREE.LatheGeometry(
    rings.map(q => new THREE.Vector2(q[0], q[1])),
    n,
    arc ? Math.PI + arc : 0,
    arc ? -2 * arc : Math.PI * 2
  );
  c.scale(1, 1, depth);
  c.computeVertexNormals();
  c.translate(x, y, z);
  return c;
};

/** All pieces of the soldier, merged per bone and material. Front is -z, limbs hang along -y. */
let GEO;
function geos() {
  if (GEO) return GEO;
  const B = {},
    add = (bone, mat, ...g) => ((B[bone] ||= {})[mat] ||= []).push(...g.map(solid));
  // hips: trousers, belt, pouches
  add(
    'pelvis',
    'cloth',
    tube(
      [
        [0, -0.085],
        [0.08, -0.08],
        [0.128, -0.045],
        [0.152, 0.02],
        [0.152, 0.08],
        [0.14, 0.14],
        [0, 0.15]
      ],
      0.76
    )
  );
  add(
    'pelvis',
    'gear',
    tube(
      [
        [0.15, 0.05],
        [0.172, 0.052],
        [0.172, 0.098],
        [0.15, 0.1]
      ],
      0.78
    ),
    rbox(0.075, 0.1, 0.05, 0.016, -0.155, 0.03, 0.03, [0, 0.3, 0]),
    rbox(0.07, 0.09, 0.05, 0.016, 0.1, 0.03, 0.115),
    rbox(0.09, 0.085, 0.05, 0.018, -0.03, 0.035, 0.128)
  );
  add('pelvis', 'metal', rbox(0.05, 0.034, 0.014, 0.005, 0, 0.075, -0.136));
  // torso: shirt, plate carrier with magazines in front and a pack on the back
  add(
    'chest',
    'cloth',
    tube(
      [
        [0, -0.04],
        [0.135, -0.03],
        [0.142, 0.06],
        [0.17, 0.2],
        [0.182, 0.3],
        [0.165, 0.37],
        [0.1, 0.42],
        [0.066, 0.44],
        [0.062, 0.5],
        [0, 0.5]
      ],
      0.66,
      0,
      0,
      0,
      24
    )
  );
  add(
    'chest',
    'armor',
    rbox(0.28, 0.3, 0.075, 0.03, 0, 0.235, -0.112, [0.05, 0, 0]),
    rbox(0.3, 0.33, 0.07, 0.03, 0, 0.225, 0.108),
    rbox(0.33, 0.13, 0.19, 0.045, 0, 0.12, 0)
  );
  add(
    'chest',
    'gear',
    ...[-0.083, 0, 0.083].flatMap(x => [rbox(0.072, 0.125, 0.05, 0.012, x, 0.115, -0.148), rbox(0.076, 0.042, 0.056, 0.012, x, 0.17, -0.15)])
  );
  add(
    'chest',
    'gear',
    rbox(0.23, 0.3, 0.12, 0.04, 0, 0.23, 0.19),
    rbox(0.18, 0.1, 0.05, 0.02, 0, 0.16, 0.26),
    rbox(0.05, 0.13, 0.05, 0.014, 0.115, 0.3, 0.175)
  );
  for (const s of [-1, 1]) add('chest', 'gear', rbox(0.055, 0.045, 0.24, 0.016, s * 0.105, 0.392, -0.005, [0, 0, s * -0.18]));
  add('chest', 'metal', new THREE.CylinderGeometry(0.0035, 0.0045, 0.26, 6).translate(0.12, 0.49, 0.185)); // antenna
  add('chest', 'team', rbox(0.12, 0.034, 0.012, 0.004, 0, 0.33, -0.153, [0.05, 0, 0]), rbox(0.16, 0.04, 0.02, 0.006, 0, 0.345, 0.246));
  // head: balaclava, helmet with rails, ear cups and a wide visor
  add(
    'head',
    'gear',
    tube(
      [
        [0, -0.15],
        [0.055, -0.145],
        [0.066, -0.1],
        [0.094, -0.07],
        [0.108, 0],
        [0.106, 0.06],
        [0, 0.14]
      ],
      1.08,
      0,
      0,
      0.004,
      22
    )
  );
  add(
    'head',
    'armor',
    tube(
      [
        [0.123, -0.012],
        [0.134, -0.006],
        [0.137, 0.03],
        [0.13, 0.085],
        [0.104, 0.13],
        [0.06, 0.156],
        [0, 0.163]
      ],
      1.14,
      0,
      0.012,
      0.012,
      28
    ),
    rbox(0.2, 0.075, 0.06, 0.026, 0, -0.012, 0.115),
    rbox(0.215, 0.024, 0.06, 0.01, 0, 0.034, -0.142, [0.16, 0, 0])
  );
  add('head', 'armor', rbox(0.13, 0.075, 0.05, 0.02, 0, -0.078, -0.088, [-0.1, 0, 0])); // jaw guard
  for (const s of [-1, 1])
    add('head', 'gear', rbox(0.034, 0.088, 0.078, 0.014, s * 0.125, -0.018, 0.02), rbox(0.02, 0.022, 0.13, 0.006, s * 0.136, 0.05, 0.006));
  add('head', 'gear', rbox(0.05, 0.05, 0.026, 0.008, 0, 0.082, -0.142, [-0.35, 0, 0]), rbox(0.09, 0.05, 0.03, 0.01, 0, 0.03, 0.16));
  add(
    'head',
    'glow',
    tube(
      [
        [0.111, -0.034],
        [0.119, -0.026],
        [0.119, 0.014],
        [0.111, 0.022]
      ],
      1.12,
      0,
      0,
      -0.004,
      40,
      -0.95
    )
  );
  add('head', 'team', rbox(0.04, 0.02, 0.24, 0.008, 0, 0.17, 0.02));
  for (const [n, s] of [
    ['L', -1],
    ['R', 1]
  ]) {
    // arms: sleeve, shoulder pad, elbow pad, glove
    add(
      'ua' + n,
      'cloth',
      tube(
        [
          [0, 0.06],
          [0.05, 0.045],
          [0.072, -0.02],
          [0.067, -0.12],
          [0.052, -0.24],
          [0.05, -0.29],
          [0, -0.3]
        ],
        1,
        0,
        0,
        0,
        16
      )
    );
    add(
      'ua' + n,
      'team',
      tube(
        [
          [0.0, 0.07],
          [0.05, 0.062],
          [0.077, 0.03],
          [0.083, -0.03],
          [0.079, -0.07],
          [0.073, -0.072]
        ],
        1.05,
        s * 0.012,
        0,
        0,
        18
      )
    );
    add('ua' + n, 'gear', rbox(0.105, 0.018, 0.12, 0.007, s * 0.008, -0.082, 0));
    add(
      'fa' + n,
      'cloth',
      tube(
        [
          [0, 0.03],
          [0.05, 0.02],
          [0.053, -0.05],
          [0.044, -0.15],
          [0.036, -0.22],
          [0, -0.23]
        ],
        1,
        0,
        0,
        0,
        16
      )
    );
    add('fa' + n, 'armor', rbox(0.075, 0.1, 0.05, 0.02, 0, 0.0, 0.034), rbox(0.066, 0.12, 0.03, 0.012, 0, -0.12, 0.034));
    add(
      'fa' + n,
      'gear',
      tube(
        [
          [0.034, -0.2],
          [0.044, -0.21],
          [0.042, -0.245],
          [0.032, -0.25]
        ],
        1,
        0,
        0,
        0,
        14
      ),
      rbox(0.05, 0.095, 0.082, 0.02, 0, -0.29, -0.006),
      rbox(0.056, 0.05, 0.07, 0.02, 0, -0.335, -0.02),
      rbox(0.026, 0.07, 0.028, 0.012, s * -0.02, -0.285, -0.05)
    );
    // legs: trousers, knee pad, thigh rig, boots
    add(
      'th' + n,
      'cloth',
      tube(
        [
          [0, 0.1],
          [0.055, 0.085],
          [0.088, 0.04],
          [0.1, -0.03],
          [0.094, -0.16],
          [0.074, -0.32],
          [0.066, -0.43],
          [0, -0.46]
        ],
        1.04,
        0,
        0,
        0,
        18
      )
    );
    add(
      'sh' + n,
      'cloth',
      tube(
        [
          [0, 0.06],
          [0.064, 0.04],
          [0.07, -0.06],
          [0.066, -0.16],
          [0.056, -0.25],
          [0.058, -0.28],
          [0, -0.29]
        ],
        1.06,
        0,
        0,
        0.008,
        18
      )
    );
    add('sh' + n, 'armor', rbox(0.112, 0.135, 0.055, 0.026, 0, 0.0, -0.062), rbox(0.09, 0.05, 0.04, 0.016, 0, -0.085, -0.056));
    add(
      'sh' + n,
      'boot',
      tube(
        [
          [0.05, -0.24],
          [0.066, -0.25],
          [0.06, -0.33],
          [0.06, -0.41],
          [0, -0.42]
        ],
        1.08,
        0,
        0,
        0.006,
        16
      ),
      rbox(0.1, 0.085, 0.235, 0.036, 0, -0.405, -0.052),
      rbox(0.108, 0.028, 0.262, 0.012, 0, -0.446, -0.05)
    );
  }
  add(
    'thR',
    'gear',
    rbox(0.045, 0.17, 0.085, 0.016, 0.1, -0.14, -0.005),
    rbox(0.03, 0.07, 0.05, 0.012, 0.112, -0.05, 0.03),
    tube(
      [
        [0.08, -0.13],
        [0.1, -0.132],
        [0.1, -0.152],
        [0.08, -0.154]
      ],
      1.04,
      0,
      0,
      0,
      18
    )
  );
  add('thL', 'gear', rbox(0.04, 0.13, 0.11, 0.018, -0.094, -0.17, 0));
  GEO = {};
  for (const b in B) {
    GEO[b] = {};
    for (const m in B[b]) GEO[b][m] = mergeGeometries(B[b][m]);
  }
  return GEO;
}
function rimMat(o, u) {
  const m = wearMat(o, 0.7, 0.3),
    f = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    f(s, r);
    s.uniforms.rim = u.rim;
    s.uniforms.fl = u.fl;
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 rim,fl;')
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n{float q=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.6);totalEmissiveRadiance+=rim*q+fl;}'
      );
  };
  m.customProgramCacheKey = () => 'rim';
  return m;
}
const THIGH = 0.43,
  SHIN = 0.44,
  UA = 0.28,
  FA = 0.29,
  q1 = new THREE.Quaternion(),
  q2 = new THREE.Quaternion(),
  mm = new THREE.Matrix4();
function ik(root, tgt, pole, a, b, A, B) {
  // bones hang along -y
  const d = tgt.clone().sub(root);
  let L = d.length();
  L = clamp(L, 0.08, a + b - 0.003);
  d.normalize();
  const c = clamp((a * a + L * L - b * b) / (2 * a * L), -1, 1),
    s = Math.sqrt(1 - c * c),
    side = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(),
    k = root
      .clone()
      .addScaledVector(d, a * c)
      .addScaledVector(side, a * s),
    e = root.clone().addScaledVector(d, L);
  const set = (o, p, dir) => {
    const y = dir.clone().negate().normalize(),
      z = pole.clone().negate();
    z.addScaledVector(y, -z.dot(y)).normalize();
    const x = y.clone().cross(z);
    o.position.copy(p);
    o.quaternion.setFromRotationMatrix(mm.makeBasis(x, y, z));
  };
  set(A, root, k.clone().sub(root));
  set(B, k, e.clone().sub(k));
}
export class Avatar {
  constructor(scene, color) {
    const G = geos();
    this.scene = scene;
    this.g = new THREE.Group();
    scene.add(this.g);
    this.u = { rim: { value: new THREE.Color() }, fl: { value: new THREE.Color(0, 0, 0) } };
    this.mats = {
      cloth: rimMat({ color: 0x4b5058, metalness: 0, roughness: 0.92 }, this.u),
      armor: rimMat({ color: 0x2c2f34, metalness: 0.15, roughness: 0.52 }, this.u),
      gear: rimMat({ color: 0x1e2023, metalness: 0.05, roughness: 0.75 }, this.u),
      boot: rimMat({ color: 0x141517, metalness: 0.05, roughness: 0.6 }, this.u),
      metal: rimMat({ color: 0x9a9fa6, metalness: 0.9, roughness: 0.35 }, this.u),
      team: rimMat({ color: 0xffffff, metalness: 0.1, roughness: 0.45 }, this.u),
      glow: new THREE.MeshBasicMaterial()
    };
    this.b = {};
    for (const n in G) {
      const o = (this.b[n] = new THREE.Group());
      for (const m in G[n]) {
        const k = new THREE.Mesh(G[n][m], this.mats[m]);
        k.castShadow = true;
        k.receiveShadow = m !== 'glow';
        o.add(k);
      }
      this.g.add(o);
    }
    this.gunH = new THREE.Group();
    this.g.add(this.gunH);
    this.guns = {};
    this.setGun('m4');
    this.setColor(color);
    this.phase = rnd(6);
    this.kick = 0;
    this.st = { spd: 0, crouch: 0, air: 0, slide: 0, sprint: 0, yaw: 0, pitch: 0 };
    this.vel = V();
    this.flash = 0;
    this.debris = null;
    this.slapT = 0;
    this.y = 0;
    this.fx1 = new Spring(5, 0.42);
    this.fz1 = new Spring(5, 0.42);
    this.hx = new Spring(6.5, 0.38);
    this.hz = new Spring(6.5, 0.38);
  }
  setColor(c, rim) {
    const k = new THREE.Color(c);
    this.color = k;
    this.mats.team.color.copy(k);
    this.mats.team.emissive.copy(k).multiplyScalar(0.25);
    const h = k.clone().multiplyScalar(4.2 / Math.max(k.r, k.g, k.b, 0.2));
    this.mats.glow.color.copy(h);
    this.u.rim.value.copy(rim ? new THREE.Color(rim) : k).multiplyScalar(0.5);
  }
  setGun(id) {
    if (this.gid === id) return;
    if (this.gun) this.gun.group.visible = false;
    this.gid = id;
    if (!this.guns[id]) {
      const m = MODELS[id]();
      this.guns[id] = m;
      m.aR = anchor(m.R);
      m.aL = anchor(m.L);
      for (const n of ['loader', 'shell']) if (m.parts[n]) m.parts[n].visible = false;
      m.group.traverse(o => {
        if (o.userData.label) o.visible = false;
      });
      this.gunH.add(m.group);
    }
    this.gun = this.guns[id];
    this.gun.group.visible = true;
    this.swapT = 0.3;
  }
  /** flinch away from the shot; heads snap back on head hits. Purely visual, hit volumes do not move. */
  hit(shield, crit, dir, d = 30) {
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
    }
    this.flash = 1;
    this.fc = shield ? [0.25, 0.9, 1.1] : crit ? [1.6, 0.9, 0.2] : [1.2, 0.35, 0.15];
  }
  shoot() {
    this.kick = 1;
  }
  muzzle(out = V()) {
    return out.copy(this.gun.muzzle).applyMatrix4(this.gun.group.matrixWorld);
  }
  shatter(dir, force, world, crit, fx) {
    // break into tumbling armour pieces
    this.g.updateMatrixWorld(true);
    this.debris = {
      t: 0,
      w: world,
      fx: crit ? fx : null,
      L: Object.entries(this.b).map(([n, o]) => {
        const p = V(),
          q = new THREE.Quaternion(),
          s = V();
        o.matrixWorld.decompose(p, q, s);
        return {
          o,
          n,
          p,
          q,
          v: dir
            .clone()
            .multiplyScalar(force * rnd(0.5, 1.1))
            .add(V(rnd(-1.6, 1.6), rnd(1, 4.2) + (n === 'head' && crit ? 6 : 0), rnd(-1.6, 1.6))),
          w: V(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)).multiplyScalar(n === 'head' && crit ? 2.4 : 1),
          g: false
        };
      })
    };
    this.gunH.visible = false;
    this.g.position.set(0, 0, 0);
    this.g.quaternion.identity();
    this.g.updateMatrixWorld();
  }
  revive() {
    this.debris = null;
    this.gunH.visible = true;
    for (const s of [this.fx1, this.fz1, this.hx, this.hz]) s.reset();
    for (const n in this.b) this.b[n].scale.setScalar(1);
    this.g.visible = true;
  }
  /** s: {p, yaw, pitch, vx, vy, vz, grounded, crouch, sliding, sprint, weapon} */
  update(dt, s, visible = true) {
    this.flash = Math.max(0, this.flash - dt * 7);
    const f = this.flash;
    this.fc ? this.u.fl.value.setRGB(this.fc[0] * f, this.fc[1] * f, this.fc[2] * f) : 0;
    if (this.debris) {
      const D = this.debris;
      D.t += dt;
      const k = clamp(1 - (D.t - 1.1) / 0.6, 0, 1);
      for (const d of D.L) {
        d.v.y -= 15 * dt;
        const L = d.v.length() * dt;
        if (L > 0.0005 && !d.g) {
          const h = D.w.ray(d.p, d.v.clone().normalize(), L + 0.07);
          if (h) {
            d.v.addScaledVector(h.normal, -1.45 * d.v.dot(h.normal)).multiplyScalar(0.55);
            d.w.multiplyScalar(0.5);
            if (d.v.length() < 1) d.g = true;
          }
        }
        if (!d.g) {
          d.p.addScaledVector(d.v, dt);
          q1.setFromEuler(new THREE.Euler(d.w.x * dt, d.w.y * dt, d.w.z * dt));
          d.q.premultiply(q1);
        }
        if (D.fx && d.n === 'head' && !d.g && D.t < 0.9)
          for (let i = 0; i < 2; i++)
            D.fx.spawn({
              p: d.p.clone(),
              v: V(rnd(-0.6, 0.6), rnd(-0.4, 0.8), rnd(-0.6, 0.6)),
              life: rnd(0.2, 0.55),
              r: 6,
              g: 3,
              b: 0.8,
              s0: 0.05,
              s1: 0.005,
              gr: 3
            });
        d.o.position.copy(d.p);
        d.o.quaternion.copy(d.q);
        d.o.scale.setScalar(Math.max(k, 0.001));
      }
      this.g.visible = k > 0;
      return;
    }
    this.g.visible = visible;
    if (!visible) return;
    if (s.weapon) this.setGun(s.weapon);
    const S = this.st,
      D = (k, v, r) => (S[k] = damp(S[k], v, r, dt)),
      sin = Math.sin(s.yaw),
      cos = Math.cos(s.yaw),
      lx = s.vx * cos - s.vz * sin,
      lz = s.vx * sin + s.vz * cos,
      spd = Math.hypot(lx, lz);
    D('spd', s.grounded && !s.sliding ? spd : 0, 14);
    D('crouch', s.crouch, 16);
    D('air', s.grounded ? 0 : 1, 12);
    D('slide', s.sliding ? 1 : 0, 12);
    D('sprint', s.sprint ? 1 : 0, 10);
    S.pitch = s.pitch;
    this.lx = damp(this.lx || 0, lx, 12, dt);
    this.lz = damp(this.lz || 0, lz, 12, dt);
    this.g.position.copy(s.p);
    this.g.rotation.set(0, s.yaw, 0);
    const k = Math.min(1, S.spd / 6),
      dl = Math.hypot(this.lx, this.lz) || 1,
      dx = this.lx / dl,
      dz = this.lz / dl;
    this.phase += dt * (S.spd > 0.2 ? 4.4 + S.spd * 0.95 : 0);
    const ph = this.phase,
      st = Math.min(0.62, 0.16 + S.spd * 0.052) * k;
    const pel = V(0, 0.92 - 0.42 * S.crouch - 0.1 * S.slide + Math.abs(Math.sin(ph)) * 0.045 * k - 0.02 * k, 0.02 + 0.1 * S.crouch),
      lean = 0.06 + 0.16 * S.sprint + 0.1 * S.crouch - 0.5 * S.slide - this.lz * 0.008 * (1 - S.slide),
      roll = -this.lx * 0.018,
      tw = Math.sin(ph) * 0.1 * k;
    const P = this.b.pelvis;
    P.position.copy(pel);
    P.rotation.set(-lean * 0.4, tw, roll);
    const C = this.b.chest;
    C.position.copy(pel).add(V(0, 0.09, 0));
    for (const s of [this.fx1, this.fz1, this.hx, this.hz]) s.step(Math.min(dt, 0.05));
    const fl = clamp(this.fx1.x, -0.45, 0.45);
    C.rotation.set(-lean + S.pitch * 0.35 - fl, -tw - 0.22 * (1 - S.sprint * 0.5), roll + clamp(this.fz1.x, -0.4, 0.4), 'YXZ');
    const H = this.b.head;
    H.position.set(0, 0.56, -0.015).applyQuaternion(q1.setFromEuler(C.rotation)).add(C.position);
    H.rotation.set(S.pitch * 0.8 - clamp(this.hx.x, -0.9, 0.9), 0, clamp(this.hz.x, -0.7, 0.7));
    for (const [n, s2] of [
      ['L', -1],
      ['R', 1]
    ]) {
      // legs
      const hp = V(s2 * 0.1, -0.05, 0)
          .applyQuaternion(P.quaternion)
          .add(pel),
        a = ph + (s2 > 0 ? Math.PI : 0),
        c = Math.cos(a),
        l = Math.max(0, Math.sin(a));
      const t = V(s2 * (0.12 + 0.03 * S.crouch) + dx * c * st, 0.075 + l * 0.2 * k, dz * c * st + (s2 > 0 ? 0.1 : -0.1) * (1 - k) * (1 + S.crouch));
      t.lerp(V(s2 * 0.13, 0.27 + (s2 > 0 ? 0.13 : 0) + clamp(s.vy * 0.015, -0.12, 0.12), s2 > 0 ? 0.22 : -0.12), S.air * 0.9);
      t.lerp(V(s2 * 0.12, 0.1, s2 > 0 ? -0.72 : -0.22), S.slide);
      ik(hp, t, V(s2 * 0.12, 0.15, -1), THIGH, SHIN, this.b['th' + n], this.b['sh' + n]);
    }
    // gun and arms
    this.kick = damp(this.kick, 0, 16, dt);
    this.swapT = Math.max(0, (this.swapT || 0) - dt);
    this.slapT = Math.max(0, this.slapT - dt);
    const hold = V(0.13, 0.36, -0.31 + 0.05 * this.kick)
      .applyQuaternion(q1.setFromEuler(new THREE.Euler(-lean * 0.5, 0, 0)))
      .add(C.position);
    hold.y += S.pitch * 0.14 - 0.1 * S.sprint;
    const gh = this.gunH;
    gh.position.copy(hold);
    gh.rotation.set(S.pitch + this.kick * 0.14 - 0.35 * S.sprint - this.swapT * 2.4, 0.72 * S.sprint, 0.2 * S.sprint, 'YXZ');
    gh.updateMatrix();
    const m = this.gun;
    if (m)
      for (const [n, s2, A] of [
        ['R', 1, m.aR],
        ['L', -1, m.aL]
      ]) {
        const sh = V(s2 * 0.225, 0.33, 0)
            .applyQuaternion(C.quaternion)
            .add(C.position),
          t = A.p.clone().applyMatrix4(gh.matrix);
        t.add(V(s2 * 0.02, -0.03, 0.05));
        if (s2 < 0 && this.slapT > 0) {
          const u = 1 - this.slapT / 0.4;
          t.lerp(V(-0.5 + u * 0.95, 1.35 - 0.42 * S.crouch, -0.5), Math.sin(Math.PI * Math.min(1, u * 1.1)));
        }
        ik(sh, t, V(s2 * 0.6, -1, 0.35), UA, FA, this.b['ua' + n], this.b['fa' + n]);
      }
    this.g.updateMatrixWorld();
  }
  dispose() {
    this.scene.remove(this.g);
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
