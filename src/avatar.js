// Third-person character: rigid armour pieces on a small IK skeleton.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MODELS, MAT, wearMat, anchor } from './models.js';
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
let GEO;
function geos() {
  if (GEO) return GEO;
  const B = {},
    add = (bone, mat, ...g) => {
      ((B[bone] ||= {})[mat] ||= []).push(
        ...g.map(q => {
          const k = q.index ? q.toNonIndexed() : q;
          k.deleteAttribute('uv');
          return k;
        })
      );
    };
  add('pelvis', 'under', rbox(0.3, 0.2, 0.2, 0.07));
  add('pelvis', 'armor', rbox(0.34, 0.07, 0.24, 0.03, 0, 0.07, 0));
  add('pelvis', 'plate', rbox(0.1, 0.09, 0.03, 0.012, 0, 0.06, -0.125));
  for (const s of [-1, 1]) add('pelvis', 'armor', rbox(0.05, 0.2, 0.19, 0.02, s * 0.185, -0.06, 0.0, [0, 0, s * 0.16]));
  add('pelvis', 'cloth', rbox(0.17, 0.34, 0.018, 0.008, 0, -0.17, -0.118, [-0.08, 0, 0]));
  add('chest', 'under', rbox(0.32, 0.4, 0.22, 0.09, 0, 0.16, 0));
  add('chest', 'armor', rbox(0.4, 0.25, 0.27, 0.07, 0, 0.27, -0.005), rbox(0.3, 0.1, 0.235, 0.04, 0, 0.1, -0.003));
  add(
    'chest',
    'plate',
    rbox(0.15, 0.2, 0.04, 0.018, -0.085, 0.27, -0.135, [0.1, 0.16, 0]),
    rbox(0.15, 0.2, 0.04, 0.018, 0.085, 0.27, -0.135, [0.1, -0.16, 0]),
    rbox(0.24, 0.26, 0.1, 0.035, 0, 0.25, 0.15)
  );
  add('chest', 'glow', rbox(0.026, 0.085, 0.02, 0.008, 0, 0.285, -0.155), rbox(0.1, 0.015, 0.02, 0.006, 0, 0.33, 0.2));
  add(
    'chest',
    'under',
    lat([
      [0.075, 0.36],
      [0.085, 0.42],
      [0.1, 0.46]
    ])
  );
  add('chest', 'plate', new THREE.TorusGeometry(0.115, 0.024, 8, 22).rotateX(Math.PI / 2 - 0.2).translate(0, 0.4, 0.01));
  add(
    'head',
    'armor',
    lat(
      [
        [0.0, 0.175],
        [0.06, 0.168],
        [0.11, 0.13],
        [0.132, 0.06],
        [0.133, 0],
        [0.118, -0.07],
        [0.09, -0.115],
        [0.0, -0.12]
      ],
      0,
      0,
      0,
      22
    ).scale(0.95, 1, 1.08)
  );
  add(
    'head',
    'plate',
    rbox(0.034, 0.1, 0.27, 0.015, 0, 0.125, 0.012),
    rbox(0.17, 0.055, 0.07, 0.022, 0, -0.085, -0.095),
    rbox(0.045, 0.13, 0.13, 0.018, -0.125, -0.01, 0.015),
    rbox(0.045, 0.13, 0.13, 0.018, 0.125, -0.01, 0.015)
  );
  add('head', 'under', rbox(0.2, 0.085, 0.1, 0.035, 0, 0.015, -0.098));
  add('head', 'glow', rbox(0.17, 0.024, 0.035, 0.011, 0, 0.022, -0.14));
  for (const [n, s] of [
    ['L', -1],
    ['R', 1]
  ]) {
    add('ua' + n, 'under', cap(0.052, 0.2, 0, -0.13, 0));
    add('ua' + n, 'armor', rbox(0.15, 0.13, 0.18, 0.055, s * 0.025, -0.01, 0, [0, 0, s * -0.12]));
    add('ua' + n, 'plate', rbox(0.155, 0.035, 0.19, 0.016, s * 0.03, -0.075, 0, [0, 0, s * -0.12]));
    add('fa' + n, 'under', cap(0.044, 0.18, 0, -0.12, 0), rbox(0.075, 0.1, 0.06, 0.026, 0, -0.3, 0));
    add(
      'fa' + n,
      'armor',
      lat([
        [0.05, -0.05],
        [0.064, -0.07],
        [0.056, -0.22],
        [0.045, -0.23]
      ])
    );
    add('th' + n, 'under', cap(0.078, 0.28, 0, -0.2, 0));
    add('th' + n, 'armor', rbox(0.13, 0.23, 0.11, 0.04, s * 0.015, -0.2, -0.035));
    add('sh' + n, 'under', cap(0.056, 0.3, 0, -0.2, 0), rbox(0.105, 0.075, 0.25, 0.03, 0, -0.425, -0.045));
    add('sh' + n, 'armor', rbox(0.12, 0.28, 0.1, 0.035, 0, -0.2, -0.032), rbox(0.112, 0.05, 0.14, 0.02, 0, -0.405, -0.1));
    add('sh' + n, 'plate', rbox(0.11, 0.1, 0.06, 0.026, 0, -0.02, -0.062));
  }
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
      armor: rimMat({ color: 0xffffff, metalness: 0.3, roughness: 0.42 }, this.u),
      plate: rimMat({ color: 0xded4c2, metalness: 0.15, roughness: 0.42 }, this.u),
      under: rimMat({ color: 0x24242a, metalness: 0.1, roughness: 0.8 }, this.u),
      cloth: rimMat({ color: 0xffffff, metalness: 0, roughness: 0.9, side: THREE.DoubleSide }, this.u),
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
    this.cape = [];
    let par = this.b.chest;
    for (let i = 0; i < 4; i++) {
      const c = new THREE.Group();
      c.position.set(0, i ? -0.24 : 0.36, i ? 0 : 0.2);
      const w0 = 0.34 + i * 0.035,
        w1 = w0 + 0.035,
        s = new THREE.Shape();
      s.moveTo(-w0 / 2, 0);
      s.lineTo(w0 / 2, 0);
      s.lineTo(w1 / 2, -0.245);
      if (i === 3) s.lineTo(0, -0.18);
      s.lineTo(-w1 / 2, -0.245);
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s), this.mats.cloth);
      m.castShadow = true;
      c.add(m);
      par.add(c);
      par = c;
      this.cape.push({ g: c, a: 0, v: 0 });
    }
    this.gunH = new THREE.Group();
    this.g.add(this.gunH);
    this.guns = {};
    this.setGun('sonntag');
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
    this.mats.armor.color.copy(k);
    this.mats.cloth.color.copy(k).multiplyScalar(0.75);
    const h = k.clone().multiplyScalar(4.2 / Math.max(k.r, k.g, k.b, 0.2));
    this.mats.glow.color.copy(h);
    this.u.rim.value.copy(rim ? new THREE.Color(rim) : k).multiplyScalar(0.85);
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
    // cape follows with a lag
    const tgt = clamp(-this.lz * 0.11 + 0.06 + clamp(-s.vy, 0, 14) * 0.1 + S.crouch * 0.25 + S.slide * 0.7, 0.02, 1.5) + Math.sin(ph * 2) * 0.04 * k;
    this.cape.forEach((c, i) => {
      const w = 90 - i * 14,
        g = (i ? tgt * 0.24 : tgt) + Math.sin(this.phase * 0.7 + performance.now() * 0.002 - i) * 0.035;
      c.v += ((g - c.a) * w - c.v * (9 - i)) * Math.min(dt, 0.033);
      c.a += c.v * Math.min(dt, 0.033);
      c.g.rotation.x = -clamp(c.a, i ? -0.4 : 0, 1.6);
      if (i === 0) c.g.rotation.x += lean;
    });
    this.g.updateMatrixWorld();
  }
  dispose() {
    this.scene.remove(this.g);
    for (const m of Object.values(this.mats)) m.dispose();
  }
}
