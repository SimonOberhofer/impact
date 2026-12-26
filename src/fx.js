import * as THREE from 'three';
import { V, rnd, clamp, lerp, times } from './util.js';
import { FLASHCOL, WEAPONS } from './weapons/data.js';
import { FEEL, FLASH, IMPACTS, flames } from './weapons/feel.js';
import { surfaceOf } from './theme.js';
import { Decals } from './decals.js';
import { RUBBLE } from './litter.js';
import { CLOCK, GLOW, NOISE } from './blaze.js';
const MAX = 2600,
  /** what breaks off a soldier: painted armour, and the bare metal under it */
  PLATE = [0.06, 0.063, 0.07],
  BARE = [0.34, 0.34, 0.35],
  UP = V(0, 1, 0);
export class FX {
  constructor(scene, world, cam) {
    this.scene = scene;
    this.cam = cam;
    this.world = world;
    this.col = world.col;
    this.n = 0;
    this.p = Array.from({ length: MAX }, () => ({ on: false, p: V(), v: V(), d: V() }));
    this.i = 0;
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.a = { ip: new Float32Array(MAX * 3), id: new Float32Array(MAX * 3), ic: new Float32Array(MAX * 4), is: new Float32Array(MAX * 4) };
    for (const [k, s] of [
      ['ip', 3],
      ['id', 3],
      ['ic', 4],
      ['is', 4]
    ]) {
      const b = new THREE.InstancedBufferAttribute(this.a[k], s);
      b.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(k, b);
    }
    const m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { noise: NOISE },
      vertexShader: `attribute vec3 ip,id;attribute vec4 ic,is;varying vec2 u;varying vec4 c;varying float k;varying float sd;varying float up;
      void main(){up=9.;u=position.xy;c=ic;k=is.z;sd=is.w;vec4 mv=viewMatrix*vec4(ip,1.);if(is.y>0.){vec3 d=(viewMatrix*vec4(id,0.)).xyz;vec3 s=cross(d,normalize(mv.xyz));float l=length(s);s=l>.001?s/l:vec3(1,0,0);float w=max(is.x,-mv.z*.0009);mv.xyz+=d*position.y*is.y+s*position.x*w;}else{float a=is.w*6.2832;mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));vec2 o=r*position.xy*is.x;mv.xy+=o;if(is.z>4.9)up=ip.y-id.y+o.y*viewMatrix[1][1];}c*=clamp((-mv.z-.12)/((is.z>1.5&&is.z<2.5)||is.z>4.9?1.4:.35),0.,1.);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform sampler2D noise;${GLOW}varying vec2 u;varying vec4 c;varying float k;varying float sd;varying float up;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      // a ball of fire: bright where it is thick, dark smoke as soon as it has cooled down
      vec4 fire(){float r=length(u),t=(k-5.)/.45;vec2 w=texture2D(noise,u*.16+sd*7.+t*.07).rg-.5,p=u*.24+w*.3+sd*3.;
      float q=texture2D(noise,p-t*.1).r*.6+texture2D(noise,p*2.3+t*.16).g*.4,a=smoothstep(0.,.34,1.-r*.92-(1.-q)*(.45+.4*t))*smoothstep(0.,.45,up),heat=clamp((1.25-1.75*t)*(.22+q*1.05)-r*(.12+.35*t),0.,1.);
      return vec4(glowing(heat)*c.r*a+c.g*(.6+.8*q)*a*smoothstep(.55,.2,heat),c.a*a*mix(1.,.6,heat));}
      void main(){if(k>4.9){gl_FragColor=fire();if(gl_FragColor.a<.004)discard;return;}float a,q=1.;if(k<.5){a=pow(max(0.,1.-length(u)),1.6);}else if(k<1.5){a=smoothstep(1.,.0,abs(u.x));a*=a;a*=smoothstep(1.,.6,abs(u.y));}else if(k<2.5||k>3.5){float r=length(u),t=(k<3.?k-2.:k-4.)/.45;vec2 w=vec2(n(u*1.7+sd*17.+t),n(u*1.7-sd*23.-t*1.3))-.5;q=n((u+w*.8)*2.2+sd*40.)*.52+n((u+w*1.2)*5.+sd*80.-t)*.32+n(u*11.+sd*60.)*.16;a=smoothstep(1.,.15,r+q*(.5+t*.4))*.9;q=.72+.56*q;}else{float r=length(u);a=smoothstep(.08,.0,abs(r-.88))*smoothstep(1.,.95,r);}
      gl_FragColor=vec4(c.rgb*a*q,c.a*a);if(a<.003)discard;}`
    });
    const mesh = new THREE.Mesh(g, m);
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    scene.add(mesh);
    this.decals = new Decals(scene, world);
    this.du = { time: this.decals.time };
    this.lights = Array.from({ length: 3 }, () => {
      const l = new THREE.PointLight(0xff8840, 0, 16, 1.7);
      scene.add(l);
      return { l, v: 0, k: 10 };
    });
    this.li = 0;
    this.balls = Array.from({ length: 5 }, () => {
      const m2 = new THREE.Mesh(
        new THREE.IcosahedronGeometry(1, 4),
        new THREE.ShaderMaterial({
          uniforms: { a: { value: 0 }, c: { value: new THREE.Color() } },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          vertexShader:
            'varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);vec3 n=normalize(normalMatrix*normal);f=1.-abs(dot(n,normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
          fragmentShader: 'varying float f;uniform float a;uniform vec3 c;void main(){gl_FragColor=vec4(c*(pow(max(f,0.),2.5)*1.2+.10)*a,1.);}'
        })
      );
      m2.visible = false;
      scene.add(m2);
      return { m: m2, t: 9 };
    });
    this.bi = 0;
  }
  /** k is the look: 0 soft dot, 1 streak, 2 smoke that thins out near the eye, 3 ring, 4 smoke of the own muzzle, which is always near,
   *  5 fire that turns into smoke: r how bright it burns, g how bright its smoke is, a how much it covers */
  spawn(o) {
    const q = this.p[(this.i = (this.i + 1) % MAX)];
    q.on = !this.mute; // while a replay runs, the live match leaves no sparks in it
    q.p.copy(o.p);
    o.v ? q.v.copy(o.v) : q.v.set(0, 0, 0);
    if (o.d) q.d.copy(o.d);
    else q.d.set(0, 0, 0);
    q.fd = !!o.d;
    q.t = 0;
    q.life = o.life || 0.4;
    q.r = o.r ?? 1;
    q.g = o.g ?? 1;
    q.b = o.b ?? 1;
    q.al = o.a ?? 0;
    q.s0 = o.s0 ?? 0.05;
    q.s1 = o.s1 ?? q.s0;
    q.len = o.len || 0;
    q.k = o.k ?? 0;
    q.gr = o.gr || 0;
    q.drag = o.drag || 0;
    q.floor = o.floor ?? -1e3;
    q.rot = Math.random();
    q.col = !!o.col;
    q.fade = o.fade ?? 1;
    q.once = !!o.once;
    return q;
  }
  /**
   * 1 for anything far enough away, less the closer it is to the eye, measured through the current zoom. Effects shrink by it,
   * otherwise a bullet that hits your own cover fills the whole scope.
   */
  near(p) {
    return clamp(p.distanceTo(this.cam.position) / (0.8 * this.cam.projectionMatrix.elements[5]), 0.1, 1);
  }
  clear() {
    this.litter?.clear();
    for (const q of this.p) q.on = false;
    this.decals.clear();
  }
  light(p, r, g, b, v, k = 12, dist = 14) {
    if (this.mute) return;
    const L = this.lights[this.li++ % 3];
    L.l.position.copy(p);
    L.l.color.setRGB(r, g, b);
    L.v = v;
    L.k = k;
    L.l.distance = dist;
  }
  /** one of the lights stands still beside soldiers who pose, away from the spot in metres. Set it anew in every frame */
  lamp(i, { feet, f, r }, [side, up, front], c, v, dist) {
    const L = this.lights[i];
    L.l.position.copy(feet).addScaledVector(r, side).addScaledVector(f, front);
    L.l.position.y += up;
    L.l.color.setRGB(...c);
    L.l.distance = dist;
    L.v = v;
  }
  sparks(p, n, count, col, sp = 6, len = 0.05, k = 1) {
    for (let i = 0; i < count; i++) {
      const v = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1))
        .normalize()
        .addScaledVector(n, 1.1)
        .multiplyScalar(rnd(0.3, 1) * sp);
      this.spawn({
        p,
        v,
        life: rnd(0.12, 0.5),
        r: col[0],
        g: col[1],
        b: col[2],
        s0: 0.009 * k,
        s1: 0.003 * k,
        len: len * k,
        k: 1,
        gr: 12,
        drag: 1.5,
        col: 1
      });
    }
  }
  /** a thread of smoke that rises from the muzzle and curls; `hot` from 0 to 1, `lit` how bright the place is, `from` is where the muzzle was a frame ago */
  wisp(p, from, hot, lit, dt) {
    const t = this.du.time.value,
      n = times((45 + 45 * hot) * dt),
      a = (0.2 + 0.24 * hot) * (0.7 + 0.3 * Math.sin(t * 7.3) * Math.sin(t * 2.9));
    for (let i = 0; i < n; i++)
      this.spawn({
        p: from.clone().lerp(p, (i + 1) / n),
        v: V(
          Math.sin(t * 3.1) * 0.05 + Math.sin(t * 7.7 + 1) * 0.03 + rnd(-0.012, 0.012),
          rnd(0.26, 0.32) + 0.1 * hot,
          Math.cos(t * 2.6) * 0.05 + Math.sin(t * 6.1) * 0.03 + rnd(-0.012, 0.012)
        ),
        life: (0.7 + 0.8 * hot) * rnd(0.75, 1.15),
        r: 0.95 * lit * a,
        g: 0.97 * lit * a,
        b: lit * a,
        a,
        s0: 0.006,
        s1: rnd(0.03, 0.05) + 0.05 * hot,
        k: 4,
        drag: 0.5
      });
  }
  /**
   * Smoke of a shot along d: a cloud in front of the muzzle and two jets to the sides. The longer the weapon has been firing
   * (hot from 0 to 1), the thicker it gets and the longer it hangs in the air.
   */
  gunsmoke(p, d, size, hot, lit, thin = 1) {
    const side = V(-d.z, 0, d.x).normalize(),
      a = (0.22 + 0.2 * hot) * thin,
      c = 0.85 * lit,
      puff = (v, s, life, k = 1) =>
        this.spawn({
          p,
          v,
          life: life * rnd(0.7, 1.2),
          r: c * a * k,
          g: c * a * k,
          b: c * a * k * 1.03,
          a: a * k,
          s0: s * 0.3,
          s1: s * rnd(1, 1.6),
          k: 4,
          drag: 4.5,
          gr: -0.35
        });
    for (let i = times(size * (1 + 1.2 * hot)); i > 0; i--)
      puff(
        d
          .clone()
          .multiplyScalar(rnd(0.4, 2.4) * Math.sqrt(size))
          .add(V(rnd(-0.25, 0.25), rnd(-0.05, 0.3), rnd(-0.25, 0.25))),
        (0.06 + 0.04 * hot) * Math.sqrt(size),
        0.4 + 0.7 * hot + 0.1 * size
      );
    for (const s of [-1, 1])
      if (Math.random() < 0.35 + 0.3 * size) puff(side.clone().multiplyScalar(s * rnd(0.7, 1.5)).addScaledVector(d, 0.4), 0.045 * Math.sqrt(size), 0.28 + 0.2 * hot, 0.8); // prettier-ignore
  }
  /** the muzzle flash of somebody else at p along d, in the shape of that weapon; what it throws out, too */
  flash(p, d, id) {
    const w = WEAPONS[id],
      { flash, smoke, case: brass } = FEEL[id],
      f = FLASH[flash],
      [r, g, b] = FLASHCOL[w.tracer],
      far = p.distanceTo(this.cam.position),
      z = w.flash * rnd(0.85, 1.15),
      L = 0.26 * z * f.tongue,
      life = f.last + 0.01;
    if (far < 1.3) return; // the weapon in the own hands has a better one
    this.spawn({ p, life, r, g, b, s0: 0.38 * z * (0.45 + f.core), s1: 0.12 });
    this.spawn({ p: p.clone().addScaledVector(d, L), d, life, r, g, b, s0: 0.16 * z * f.fat, s1: 0.05 * z, len: L, k: 1 });
    if (far > 24) return; // too small to see
    const side = V(-d.z, 0, d.x).normalize(),
      up = side.clone().cross(d),
      turn = Array.isArray(f.rays) ? 0 : rnd(6.28);
    for (const a of flames(f).slice(0, 6)) {
      const way = side
          .clone()
          .multiplyScalar(Math.cos(a + turn))
          .addScaledVector(up, Math.sin(a + turn))
          .addScaledVector(d, 0.25),
        l = 0.13 * z * f.out;
      this.spawn({ p: p.clone().addScaledVector(way, l), d: way, life, r, g, b, s0: 0.12 * z * f.thin, s1: 0.02, len: l, k: 1 });
    }
    if (smoke) this.smoke(p.clone().addScaledVector(d, 0.15), d, times(0.5 * smoke), 0.12 + 0.05 * smoke, 0.45 + 0.12 * smoke, [0.6, 0.6, 0.6], 0.14);
    if (brass?.[2] && far < 14)
      this.dropCase(
        brass,
        p.clone().addScaledVector(d, -0.45),
        side
          .clone()
          .multiplyScalar(rnd(1.2, 2))
          .add(V(rnd(-0.3, 0.3), rnd(1, 1.8), rnd(-0.3, 0.3)))
      );
  }
  /** a spent case at p with speed v, see litter.js */
  dropCase(kind, p, v, q) {
    if (!this.mute) this.litter?.drop(kind, p, v, q);
  }
  smoke(p, n, count, s, life = 0.8, tint = [0.42, 0.41, 0.4], a = 0.35) {
    for (let i = 0; i < count; i++)
      this.spawn({
        p: p.clone().add(V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).multiplyScalar(s * 0.2)),
        v: V(rnd(-1, 1), rnd(0, 1), rnd(-1, 1))
          .multiplyScalar(s * 0.8)
          .addScaledVector(n, rnd(0.5, 1.6) * s * 1.6),
        life: life * rnd(0.6, 1.2),
        r: tint[0] * a,
        g: tint[1] * a,
        b: tint[2] * a,
        a,
        s0: s * 0.35,
        s1: s * rnd(1, 1.7),
        k: 2,
        drag: 3,
        gr: -0.4
      });
  }
  /** a bullet hits a wall: what flies off and what stays depends on what it is made of */
  impact(p, n, mat, w = 1) {
    const ground = surfaceOf(this.world.theme, mat),
      { sparks, dust, bits, tint, splinters } = IMPACTS[ground] || IMPACTS.stone,
      metal = ground === 'metal',
      k = this.near(p);
    this.sparks(p, n, Math.round(sparks * w), metal ? [6, 3, 1] : [4, 2.2, 0.9], metal ? 8 : 5, 0.05, k);
    if (sparks) this.spawn({ p: p.clone().addScaledVector(n, 0.02), life: 0.07, r: 4 * k, g: 2 * k, b: 0.8 * k, s0: 0.16 * w * k, s1: 0.05 * k });
    if (dust) this.smoke(p, n, Math.ceil(dust * w), 0.24 * w * k, 0.8, tint, 0.38);
    const [r, g, b] = tint.map(c => c * 0.62);
    for (let i = 0; i < bits * w; i++)
      this.spawn({
        p,
        v: V(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).multiplyScalar(2.2).addScaledVector(n, rnd(1, 3.4)),
        life: rnd(0.3, 0.7),
        r,
        g,
        b,
        a: 0.9,
        s0: (splinters ? 0.008 : 0.022) * k,
        s1: (splinters ? 0.005 : 0.012) * k,
        ...(splinters && { k: 1, len: 0.05 }),
        gr: 14,
        col: 1
      });
    if (!this.mute) this.decals.hole(p, n, 0.12 * Math.min(1.5, w) * rnd(0.85, 1.2) * Math.pow(k, 0.7), IMPACTS[ground] ? ground : 'stone', k * k);
  }
  /** water thrown up at p; k: 0.4 a bullet, 1 somebody who jumps in, 2 a blast */
  splash(p, k = 1) {
    this.spawn({ p: p.clone().add(V(0, 0.1 * k, 0)), life: 0.3, r: 0.5, g: 0.56, b: 0.6, a: 0.5, s0: 0.12 * k, s1: 0.7 * k, k: 2 });
    for (let i = Math.round(10 + 16 * k); i > 0; i--) {
      const a = rnd(6.28),
        out = rnd(0.3, 1.5) * k,
        c = rnd(0.55, 0.95);
      this.spawn({
        p: p.clone().add(V(Math.cos(a) * 0.2 * k, 0.03, Math.sin(a) * 0.2 * k)),
        v: V(Math.cos(a) * out, rnd(1.6, 5) * Math.sqrt(k), Math.sin(a) * out),
        life: rnd(0.3, 0.6),
        r: c * 0.92,
        g: c,
        b: c * 1.04,
        a: 0.8,
        s0: rnd(0.02, 0.05) * (0.6 + k * 0.5),
        s1: 0.01,
        gr: 13,
        col: 1
      });
    }
  }
  /** a hit on somebody: no gore. The shield throws off a blue ring and splinters, the body puffs of cloth and dust, the head a bright star */
  blood(p, dir, crit, shield) {
    const k = this.near(p),
      back = dir.clone().multiplyScalar(-1);
    if (shield) {
      this.spawn({ p, life: 0.2, r: 0.5, g: 1.9, b: 2.8, s0: 0.1 * k, s1: 0.42 * k, k: 3 });
      this.sparks(p, back, 7, [0.8, 3, 4.6], 4.5, 0.05, k);
      this.spawn({ p, life: 0.1, r: 0.6, g: 2.2, b: 3.4, s0: 0.26 * k, s1: 0.1 * k });
    } else {
      this.sparks(p, back.clone().multiplyScalar(0.6), 5, [3.4, 3.1, 2.8], 4.5, 0.05, k);
      this.spawn({ p, life: 0.08, r: 3, g: 2.9, b: 2.8, s0: 0.17 * k, s1: 0.06 * k });
      // most of the dust leaves where the bullet comes out
      this.smoke(p, back, 1, 0.13 * k, 0.45, [0.5, 0.48, 0.46], 0.4);
      this.smoke(p.clone().addScaledVector(dir, 0.22), dir, 2, 0.2 * k, 0.55, [0.42, 0.4, 0.39], 0.42);
    }
    if (!crit) return;
    this.sparks(p, back.multiplyScalar(0.5), 12, [6.5, 3.6, 0.9], 7.5, 0.06, k);
    this.spawn({ p, life: 0.12, r: 5, g: 3.2, b: 1, s0: 0.32 * k, s1: 0.06 * k });
    this.spawn({ p, life: 0.18, r: 2.4, g: 1.4, b: 0.35, s0: 0.08 * k, s1: 0.5 * k, k: 3 });
  }
  /** a plate of the armour breaks where it was hit, at p: chips of ceramic and dust. With the last one the whole armour goes, c is its middle */
  plateBreak(c, p, dir, last) {
    this.smoke(p, dir, last ? 5 : 3, 0.16, 0.5, [0.62, 0.62, 0.6], 0.3);
    for (let i = last ? 22 : 12; i > 0; i--)
      this.spawn({
        p,
        v: V(rnd(-2.4, 2.4), rnd(-0.6, 3), rnd(-2.4, 2.4)).addScaledVector(dir, rnd(-2.6, 0.6)),
        life: rnd(0.3, 0.7),
        r: 0.9,
        g: 1.5,
        b: 2,
        s0: rnd(0.01, 0.024),
        s1: 0.005,
        len: 0.02,
        k: 1,
        gr: 13,
        drag: 0.8,
        col: 1
      });
    if (last) this.shieldBreak(c, p, dir);
    else this.light(p, 0.5, 0.8, 1, 9, 9, 4);
  }
  /** the shield of somebody bursts: a shell flares up around the chest c, its splinters fly on with the shot that hit it at p */
  shieldBreak(c, p, dir) {
    this.ball(c, 1.05, [0.25, 1.2, 1.9], 0.26);
    this.light(c, 0.35, 0.8, 1, 26, 12, 7);
    this.spawn({ p: c, life: 0.3, r: 0.5, g: 1.7, b: 2.5, s0: 0.35, s1: 1.35, k: 3 });
    for (let i = 0; i < 30; i++) {
      const out = V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize();
      this.spawn({
        p: i % 3 ? c.clone().add(V(out.x * 0.42, out.y * 0.75, out.z * 0.42)) : p,
        v: out.clone().multiplyScalar(rnd(1.5, 4.5)).addScaledVector(dir, rnd(0.5, 4)),
        life: rnd(0.3, 0.85),
        r: 0.7,
        g: 2.6,
        b: 4,
        s0: rnd(0.012, 0.03),
        s1: 0.004,
        len: 0.05,
        k: 1,
        gr: 9,
        drag: 1.2,
        col: 1
      });
    }
  }
  tracer(a, b, kind) {
    const d = b.clone().sub(a),
      L = d.length();
    if (L < 0.5) return;
    d.multiplyScalar(1 / L);
    const c = FLASHCOL[kind] || FLASHCOL[''];
    if (kind === 'beam') {
      const m = a.clone().lerp(b, 0.5);
      this.spawn({ p: m, d, life: 0.11, r: c[0], g: c[1], b: c[2], s0: 0.02, s1: 0.012, len: L / 2, k: 1 });
      this.spawn({ p: m, d, life: 0.13, r: c[0] * 0.18, g: c[1] * 0.18, b: c[2] * 0.18, s0: 0.075, s1: 0.05, len: L / 2, k: 1 });
      this.spawn({ p: b, life: 0.09, r: c[0], g: c[1], b: c[2], s0: 0.14, s1: 0.05 });
      return;
    }
    if (kind === 'sniper') {
      const m = a.clone().lerp(b, 0.5),
        w = this.near(a);
      this.spawn({ p: m, d, life: 0.38, r: c[0] * 0.8, g: c[1] * 0.8, b: c[2] * 0.8, s0: 0.022 * w, s1: 0.002, len: L / 2, k: 1 });
      this.spawn({ p: m, d, life: 0.9, r: 0.1, g: 0.13, b: 0.16, a: 0.12, s0: 0.02 * w, s1: 0.09 * w, len: L / 2, k: 1 });
      return;
    }
    const sp = kind === 'fusion' ? 130 : kind === 'pellet' ? 220 : 260,
      len = Math.min(L * 0.3, kind === 'pellet' ? 1.2 : kind === 'fusion' ? 1.6 : 2.6),
      k = kind === 'pellet' ? 0.5 : kind === 'fusion' ? 1.4 : 0.9;
    this.spawn({
      p: a.clone().addScaledVector(d, len),
      v: d.clone().multiplyScalar(sp),
      d,
      life: Math.max(0.016, (L - len * 2) / sp),
      r: c[0] * k,
      g: c[1] * k,
      b: c[2] * k,
      s0: kind === 'fusion' ? 0.035 : 0.013,
      s1: kind === 'fusion' ? 0.03 : 0.012,
      len,
      k: 1,
      fade: 0
    });
  }
  ball(p, r, c, dur = 0.35) {
    if (this.mute) return;
    const b = this.balls[this.bi++ % 5];
    b.t = 0;
    b.dur = dur;
    b.r = r;
    b.m.position.copy(p);
    b.m.material.uniforms.c.value.setRGB(...c);
    b.m.visible = true;
  }
  /** a cloud of flame that rises and cools down to smoke, from s0 to s1 metres. floor: the height of the ground, where it ends softly */
  fire(p, v, life, s0, s1, soot = 0.05, drag = 4, floor) {
    this.spawn({ p, v, life, r: 1.5, g: soot, a: 0.85, s0, s1, k: 5, drag, gr: -2.2, floor });
  }
  /** burning fuel and broken glass that a bottle throws out, for what has `drops` and `shards` */
  spill(p, { drops = 0, shards = 0 }, k) {
    const out = (lo, hi, up) => {
      const a = rnd(6.28),
        s = rnd(lo, hi) * Math.sqrt(k);
      return V(Math.cos(a) * s, rnd(0.6, up), Math.sin(a) * s);
    };
    for (let i = 0; i < drops; i++) {
      const v = out(2, 9, 6.5);
      this.spawn({ p, v, life: rnd(0.4, 0.9), r: 7, g: 2.6, b: 0.4, s0: rnd(0.025, 0.05), s1: 0.012, len: 0.12, k: 1, gr: 14, col: 1 });
      if (i % 2) this.fire(p, v.multiplyScalar(0.8), rnd(0.25, 0.5), 0.09, 0.26, 0.03, 1);
    }
    for (let i = 0; i < shards; i++) {
      const c = rnd(0.35, 1);
      this.spawn({
        p,
        v: out(1.5, 6, 5),
        life: rnd(0.5, 1),
        r: 0.55 * c,
        g: 0.75 * c,
        b: 0.5 * c,
        a: 0.5,
        s0: 0.011,
        s1: 0.008,
        len: 0.04,
        k: 1,
        gr: 14,
        col: 1
      });
    }
  }
  /** look: one of BOOMS, what spills fuel bursts without a shock wave; wet: in the water, which leaves nothing to see on its ground */
  explosion(p, r, look, wet) {
    const k = r / 6,
      col = this.world.col,
      up = p.clone().add(V(0, 0.3, 0)),
      g = wet ? null : col.ray(up, V(0, -1, 0), 2.6),
      [clouds, grey] = look.smoke,
      hot = look.fire > 0;
    this.light(p, ...(hot ? [1, 0.5, 0.2] : [0.6, 0.8, 1]), 130 * (1 + k * 0.5), 7, r * 4);
    if (!look.drops) this.ball(p, r, hot ? [0.7, 0.5, 0.32] : [0.8, 1.1, 1.5], 0.36);
    if (hot) this.spawn({ p, life: 0.1, r: 9, g: 5, b: 2, s0: r * 0.62, s1: r * 0.3 });
    this.spill(up, look, k);
    this.smoke(up, UP, clouds, 2.3 * k, 2.5, [grey, grey, grey * 1.04], 0.72);
    // after the smoke, so that it lies in front of it
    for (let i = 0; i < look.fire; i++) {
      const v = V(rnd(-1, 1), rnd(-0.3, 1), rnd(-1, 1))
        .normalize()
        .multiplyScalar(rnd(3, 14) * k);
      this.fire(p, v, rnd(0.45, 1.05), 0.7 * k, rnd(1.6, 2.7) * k, grey * 0.4, 4, g?.point.y);
    }
    this.sparks(p, UP, look.sparks, hot ? [7, 3, 0.8] : [3, 4, 5], 16, 0.12);
    // embers that sail down slowly
    for (let i = 0; i < look.fire; i++)
      this.spawn({
        p: up,
        v: V(rnd(-1, 1), rnd(0.4, 1.4), rnd(-1, 1)).multiplyScalar(5 * k),
        life: rnd(0.9, 2),
        r: 6,
        g: 2.4,
        b: 0.5,
        s0: rnd(0.014, 0.03),
        s1: 0.004,
        gr: 2.2,
        drag: 1.4
      });
    const roof = col.ray(up, UP, 7);
    if (roof) this.crumble(roof.point, r);
    if (!g) return;
    const ground = surfaceOf(this.world.theme, g.mat),
      { tint } = IMPACTS[ground] || IMPACTS.stone,
      [cr, cg, cb] = tint,
      at = g.point.clone().add(V(0, 0.15, 0));
    // the ground goes up: a column, a ring of dust along the floor and solid pieces
    for (let i = 0; i < 12 * look.dirt; i++)
      this.spawn({
        p: at,
        v: V(rnd(-3, 3), rnd(5, 15) * Math.sqrt(k), rnd(-3, 3)),
        life: rnd(0.9, 1.8),
        r: cr * 0.36,
        g: cg * 0.36,
        b: cb * 0.36,
        a: 0.66,
        s0: 0.4 * k,
        s1: rnd(1.3, 2.3) * k,
        k: 2,
        drag: 2.6,
        gr: 5
      });
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 6.283;
      this.spawn({
        p: at,
        v: V(Math.cos(a), 0.06, Math.sin(a)).multiplyScalar(13 * k),
        life: rnd(0.6, 0.95),
        r: cr * 0.42,
        g: cg * 0.42,
        b: cb * 0.42,
        a: 0.56,
        s0: 0.4,
        s1: 1.9 * k,
        k: 2,
        drag: 4.5
      });
    }
    if (this.mute || !look.mark) return;
    for (let i = 0; i < look.chunks; i++) {
      const a = rnd(6.28),
        out = rnd(1.5, 6) * Math.sqrt(k);
      this.litter?.drop(['chunk', rnd(0.5, 2.2)], at, V(Math.cos(a) * out, rnd(3, 8.5), Math.sin(a) * out), null, RUBBLE[ground] || RUBBLE.stone);
    }
    // the mark on the ground, and on a wall right beside it
    const [mark, wide] = look.mark,
      heat = hot ? 1 : 0;
    this.decals.burn(g.point, g.normal, r * wide * rnd(0.92, 1.08), mark, heat);
    for (let i = 0; i < 4; i++) {
      const d = V(Math.sin((i * Math.PI) / 2), 0, Math.cos((i * Math.PI) / 2)),
        w = hot && col.ray(up, d, r * 0.3);
      if (w && Math.abs(w.normal.y) < 0.3) this.decals.burn(w.point, w.normal, r * wide * 0.8, mark, heat * 0.6);
    }
  }
  /** dust and grains come down from a ceiling around p */
  crumble(p, r) {
    for (let i = 0; i < 16; i++) {
      const at = p.clone().add(V(rnd(-0.5, 0.5) * r, -0.04, rnd(-0.5, 0.5) * r));
      this.spawn({
        p: at,
        v: V(0, rnd(-0.9, -0.2), 0),
        life: rnd(1, 2),
        r: 0.16,
        g: 0.155,
        b: 0.145,
        a: 0.3,
        s0: 0.1,
        s1: rnd(0.4, 0.8),
        k: 2,
        gr: 0.7,
        drag: 0.8
      });
      for (let j = 0; j < 3; j++)
        this.spawn({
          p: at,
          v: V(rnd(-0.3, 0.3), 0, rnd(-0.3, 0.3)),
          life: rnd(0.5, 1.1),
          r: 0.2,
          g: 0.19,
          b: 0.18,
          a: 0.9,
          s0: rnd(0.008, 0.02),
          s1: 0.006,
          gr: 9,
          col: 1
        });
    }
  }
  /**
   * Somebody goes down: a bright blow where the last shot hit, and on the far side dust, glowing splinters and pieces of armour.
   * Nothing in it has the colour of the player. at: where the last shot hit, dir: where it was going, how: from fallOf()
   */
  death(at, crit, dir, { burst, burn }) {
    const k = this.near(at),
      { jet, streaks, chips, wide, speed, heat = 0 } = burst,
      hot = burn ? burn.map(c => c * 2.2) : [7, 3, 0.9],
      /** a way along the shot, fanned out as wide as this death is */
      way = v =>
        V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1))
          .normalize()
          .multiplyScalar(wide)
          .addScaledVector(dir, 1 - 0.6 * wide)
          .multiplyScalar(v),
      out = at.clone().addScaledVector(dir, 0.2);
    this.spawn({ p: at, life: 0.12, r: 6, g: 5.6, b: 5, s0: (crit ? 0.6 : 0.45) * k, s1: 0.08 });
    this.light(at, ...(burn ? hot.map(c => c / Math.max(...hot)) : [1, 0.9, 0.76]), crit ? 22 : 15, 13, 6);
    if (burn) {
      // energy: it lights up from inside and a wave of it runs out
      const [r, g, b] = burn.map(c => c * 1.6);
      this.spawn({ p: at, life: 0.3, r, g, b, a: 0.5, s0: 0.75 * k, s1: 0.2 * k });
      this.spawn({ p: at, life: 0.32, r, g, b, a: 0.5, s0: 0.15 * k, s1: 0.75 * k, k: 3 });
    }
    // the first clouds are fast and thin, the last ones stay where he stood
    for (let i = 0; i < jet; i++) {
      const slow = i / jet,
        g = rnd(0.13, 0.24) * 0.8;
      this.spawn({
        p: out,
        v: way(speed * (1 - 0.75 * slow)),
        life: rnd(0.5, 0.75) + 0.3 * slow,
        r: g,
        g: g * 0.96,
        b: g * 0.91,
        a: 0.95,
        s0: 0.2 * k,
        s1: rnd(0.5, 0.8) * (1 + 0.4 * wide) * k,
        k: 2,
        drag: 4.5,
        gr: -0.3
      });
    }
    for (let i = 0; i < heat; i++) this.fire(out, way(speed * rnd(0.3, 0.9)), rnd(0.2, 0.34), 0.12 * k, rnd(0.4, 0.62) * k, 0.04, 5);
    for (let i = 0; i < streaks; i++) {
      const c = rnd(0.5, 1);
      this.spawn({
        p: at,
        v: way(speed * rnd(0.5, 1.3)).add(V(0, rnd(0, 2), 0)),
        life: rnd(0.2, 0.6),
        r: hot[0] * c,
        g: hot[1] * c * c,
        b: hot[2] * c * c,
        a: 0.8, // solid, or a bright wall behind them swallows them
        s0: rnd(0.01, 0.018) * k,
        s1: 0.005 * k,
        len: rnd(0.07, 0.14),
        k: 1,
        gr: 11,
        drag: 1.6,
        col: 1
      });
    }
    if (!this.mute)
      for (let i = 0; i < chips; i++)
        this.litter?.drop(['chunk', rnd(0.3, 0.75)], out, way(speed * rnd(0.25, 0.6)).add(V(0, rnd(1, 3), 0)), null, i % 4 ? PLATE : BARE);
    if (crit) this.visor(at, dir, k);
  }
  /** a shot through the head: a thin line where it went, the glass of the visor and a small ring */
  visor(p, dir, k) {
    this.spawn({ p: p.clone().addScaledVector(dir, 0.35), v: dir, life: 0.11, r: 6, g: 6, b: 6, s0: 0.016 * k, s1: 0.003, len: 1.1, k: 1 });
    this.spawn({ p, life: 0.2, r: 2, g: 1.95, b: 1.85, s0: 0.12 * k, s1: 0.6 * k, k: 3 });
    for (let i = 0; i < 16; i++) {
      const c = i % 4 ? rnd(0.5, 0.9) : 3.2; // every fourth one catches the light
      this.spawn({
        p,
        v: V(rnd(-1, 1), rnd(-0.2, 1), rnd(-1, 1)).multiplyScalar(2.6).addScaledVector(dir, rnd(-1.5, 4.5)),
        life: rnd(0.4, 0.85),
        r: 0.86 * c,
        g: 0.95 * c,
        b: c,
        a: i % 4 ? 0.7 : 0,
        s0: rnd(0.012, 0.022) * k,
        s1: 0.008 * k,
        len: 0.05,
        k: 1,
        gr: 12,
        col: 1
      });
    }
  }
  /** a piece of a soldier comes down there, h: where the ray met the ground */
  thud(h, heavy) {
    const { tint } = IMPACTS[surfaceOf(this.world.theme, h.mat)] || IMPACTS.stone;
    this.smoke(h.point, h.normal, heavy ? 2 : 1, heavy ? 0.42 : 0.24, 0.7, tint, 0.55);
  }
  spawnIn(p, c) {
    for (let i = 0; i < 26; i++) {
      const a = rnd(6.28),
        h = rnd(2);
      this.spawn({
        p: p.clone().add(V(Math.cos(a) * 0.6, h, Math.sin(a) * 0.6)),
        v: V(-Math.cos(a) * 0.7, 1.6, -Math.sin(a) * 0.7),
        life: rnd(0.3, 0.8),
        r: c[0] * 3,
        g: c[1] * 3,
        b: c[2] * 3,
        s0: 0.03,
        s1: 0.005
      });
    }
    this.light(p.clone().add(V(0, 1, 0)), c[0], c[1], c[2], 30, 5, 6);
  }
  update(dt) {
    this.du.time.value += dt;
    CLOCK.value = (CLOCK.value + dt) % 1000;
    this.litter?.update(dt);
    let n = 0;
    const { ip, id, ic, is } = this.a,
      tmp = V();
    for (const q of this.p) {
      if (!q.on) continue;
      q.t += dt;
      if (q.t >= q.life || q.once === 2) {
        q.on = false;
        continue;
      }
      if (q.once) {
        // drawn in exactly one frame, for things that are renewed every frame
        q.t = 0;
        q.once = 2;
      }
      if (q.gr) q.v.y -= q.gr * dt;
      if (q.drag) q.v.multiplyScalar(Math.exp(-q.drag * dt));
      if (q.col && q.v.y < 0 && n & 1) {
        const L = q.v.length() * dt + 0.02;
        const h = this.col.ray(q.p, tmp.copy(q.v).normalize(), L);
        if (h) q.v.addScaledVector(h.normal, -1.5 * q.v.dot(h.normal)).multiplyScalar(0.6);
      }
      q.p.addScaledVector(q.v, dt);
      const t = q.t / q.life,
        smoky = q.k === 2 || q.k >= 4,
        f = q.fade ? (q.k === 5 ? Math.min(1, t * 10) * (1 - t * t) : smoky ? Math.min(1, t * 8) * (1 - t) : 1 - t * t) : 1;
      ip[n * 3] = q.p.x;
      ip[n * 3 + 1] = q.p.y;
      ip[n * 3 + 2] = q.p.z;
      let l = q.len;
      if (q.k === 5) id[n * 3 + 1] = q.floor;
      if (l) {
        if (q.fd) {
          id[n * 3] = q.d.x;
          id[n * 3 + 1] = q.d.y;
          id[n * 3 + 2] = q.d.z;
        } else {
          const s = q.v.length() || 1;
          id[n * 3] = q.v.x / s;
          id[n * 3 + 1] = q.v.y / s;
          id[n * 3 + 2] = q.v.z / s;
          l = Math.min(l * s * 0.25, 0.4) + 0.01;
        }
      }
      ic[n * 4] = q.r * f;
      ic[n * 4 + 1] = q.g * f;
      ic[n * 4 + 2] = q.b * f;
      ic[n * 4 + 3] = q.al * f;
      is[n * 4] = lerp(q.s0, q.s1, q.k === 3 || smoky ? 1 - (1 - t) * (1 - t) : t);
      is[n * 4 + 1] = l;
      is[n * 4 + 2] = smoky ? q.k + 0.45 * t : q.k; // smoke frays as it ages
      is[n * 4 + 3] = q.rot + (smoky ? t * 0.02 : 0);
      n++;
    }
    this.g.instanceCount = n;
    if (n)
      for (const k in this.a) {
        const a = this.g.attributes[k];
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * a.itemSize);
        a.needsUpdate = true;
      }
    for (const L of this.lights) {
      L.v *= Math.exp(-L.k * dt);
      L.l.intensity = L.v < 0.02 ? 0 : L.v;
    }
    for (const b of this.balls)
      if (b.m.visible) {
        b.t += dt;
        const t = b.t / b.dur;
        if (t >= 1) b.m.visible = false;
        else {
          b.m.scale.setScalar(b.r * (1 - Math.pow(1 - t, 3)));
          b.m.material.uniforms.a.value = (1 - t) * (1 - t) * 2;
        }
      }
  }
}
