// What shots and blasts leave behind: bullet holes by material on small squares, burn marks as patches that follow the ground.
import * as THREE from 'three';
import { V, rnd } from './util.js';
import { GLOW } from './blaze.js';

/** the looks, in the order the shader knows them */
const KINDS = ['stone', 'metal', 'wood', 'soft', 'glass', 'scorch', 'crack', 'fuel'];
const HOLES = 320,
  /** burn marks: how many, and corners along one side of each */
  PATCHES = 14,
  SIDE = 8,
  /** seconds until they begin to fade, and until they are gone */
  STAY = [42, 52],
  WIDE = { stone: 1.5, metal: 1.05, wood: 1.6, soft: 1.5, glass: 2.6 }, // how much of the ground around the hole suffers
  Z = V(0, 0, 1),
  q1 = new THREE.Quaternion(),
  m1 = new THREE.Matrix4();

const FRAGMENT = `varying vec2 u;varying vec4 t;uniform float time;
float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
${GLOW}
// t: born, seed, heat (of burning fuel: for how many seconds it burns), kind + light * .9
void main(){
  float kind=floor(t.w),lit=(t.w-kind)/.9,age=time-t.x,r=length(u),a=atan(u.y,u.x),s=t.y*7.,
    rough=n(u*4.+s)*.6+n(u*11.+s)*.4-.5,al=0.,glow=0.;
  vec3 c=vec3(.03);
  if(kind<.5){ // a crater, pale where the surface has chipped off
    float R=r+rough*.42,hole=smoothstep(.2,.1,R),chip=smoothstep(.56,.5,R),line=smoothstep(.05,.0,abs(sin(a*2.5+s+rough*2.)))*smoothstep(.95,.4,r);
    c=mix(vec3(.5,.48,.45)*lit*(.7+.6*n(u*9.+s)),vec3(.035),max(hole,smoothstep(.36,.16,R)*.65));
    al=max(max(chip*.85,hole),line*.5);if(chip<.5)c=mix(vec3(.05),c,chip);
    glow=smoothstep(.22,.05,R)*.6;
  }else if(kind<1.5){ // a clean hole with a bright rim in a dent
    float R=r+rough*.08,hole=smoothstep(.3,.25,R),rim=smoothstep(.09,.02,abs(R-.35)),dent=smoothstep(.85,.35,R);
    c=mix(vec3(.05),vec3(.8,.8,.78)*lit*(.6+.5*sin(a+s)),rim);c=mix(c,vec3(.012),hole);
    al=max(max(rim*.9,hole),dent*.4);glow=smoothstep(.42,.2,R);
  }else if(kind<2.5){ // splintered along the grain
    float R=length(u*vec2(1.9,1.))+(n(vec2(u.x*17.,u.y*2.2)+s)-.5)*.75,hole=smoothstep(.24,.14,length(u*vec2(1.5,1.))+rough*.15),torn=smoothstep(.72,.55,R);
    c=mix(vec3(.62,.44,.26)*lit*(.55+.8*n(vec2(u.x*24.,u.y*3.)+s)),vec3(.03,.02,.015),max(hole,smoothstep(.4,.2,R)*.5));
    al=max(torn*.9,hole);glow=smoothstep(.2,.05,r)*.3;
  }else if(kind<3.5){ // a hollow in something soft, without an edge
    float R=r+rough*.5;c=vec3(.045,.035,.025);al=smoothstep(.75,.1,R)*.75;
  }else if(kind<4.5){ // cracks from the hole outwards, rings between them
    float k=a*2.2+s,ray=smoothstep(.09*(.25+r),.0,abs(sin(a*3.5+s+rough*1.4))*r)*smoothstep(1.,.25,r+h(vec2(floor(k),s))*.4);
    float ring=smoothstep(.022,.0,abs(r-.3-.06*sin(a*5.+s)))*.6+smoothstep(.018,.0,abs(r-.52-.08*sin(a*4.+s*2.)))*.35,hole=smoothstep(.1,.07,r+rough*.05);
    c=mix(vec3(.85,.92,.96)*max(lit,.55),vec3(.02),hole);al=max(max(ray,ring)*.75,max(hole,smoothstep(.28,.05,r)*.35));
  }else if(kind<5.5){ // soot, thrown outwards in streaks, embers for a few seconds
    float streak=n(vec2(a*3.2,r*1.2)+s)*.55+n(vec2(a*9.,r*2.)+s)*.3+rough*.3;
    al=smoothstep(1.,.12,r+(streak-.4)*.75)*(.72+.28*n(u*14.+s))*.88;c=vec3(.017,.015,.013);
    glow=smoothstep(.6,.82,n(u*17.+s)*.75+n(u*39.)*.35)*smoothstep(.62,.1,r)*.9;
  }else if(kind>6.5){ // a pool of fuel: flames lick over it from the middle outwards, soot stays
    float q=n(u*7.+s+vec2(time*.5,-time*.9))*.6+n(u*15.-s+vec2(-time*.8,time*1.3))*.4,
      pool=smoothstep(1.,.72,r+rough*.4)*smoothstep(1.,.8,r),on=smoothstep(r*.45,r*.45+.2,age)*smoothstep(t.z,t.z-1.1-r*.4,age);
    glow=pool*on*smoothstep(.28,.8,q);c=vec3(.017,.014,.012);
    al=max(pool*(.5+.35*n(u*9.+s))*smoothstep(0.,.5+t.z*.4,age),glow);
    float ember=smoothstep(.62,.84,n(u*19.+s)*.7+n(u*43.)*.3)*pool*smoothstep(.4,1.5,age)*exp(-max(0.,age-t.z)*.5);
    c+=glowing(.25+.6*glow)*glow*.8+vec3(2.6,.6,.1)*ember;
  }else{ // the ground has burst
    float k=abs(sin(a*3.5+s+rough*3.2))*max(r,.12)+rough*.05,line=smoothstep(.05*(1.1-r),.0,k)*smoothstep(1.,.55,r+rough*.3),
      ring=smoothstep(.02,.0,abs(r-.42+rough*.22))*.8,mid=smoothstep(.34,.05,r+rough*.4);
    c=mix(vec3(.03),vec3(.42,.4,.38)*lit,mid*.55);al=max(max(line*.85,ring*.6),mid*.65);
  }
  float cool=exp(-age*(kind>4.5?.55:1.9));
  if(kind<6.5)c=mix(c,vec3(5.,1.5,.3)*t.z*cool,clamp(glow*t.z,0.,1.)*cool);
  al*=smoothstep(${STAY[1]}.,${STAY[0]}.,age);
  if(al<.01)discard;gl_FragColor=vec4(c,al);}`;

export class Decals {
  constructor(scene, world) {
    this.world = world;
    this.time = { value: 0 };
    const mat = head =>
      new THREE.ShaderMaterial({
        uniforms: { time: this.time },
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
        polygonOffsetUnits: -4,
        vertexShader: head,
        fragmentShader: FRAGMENT
      });
    const quad = new THREE.PlaneGeometry(1, 1);
    this.data = new THREE.InstancedBufferAttribute(new Float32Array(HOLES * 4).fill(-99), 4);
    quad.setAttribute('b', this.data);
    this.holes = new THREE.InstancedMesh(
      quad,
      mat(
        'attribute vec4 b;varying vec2 u;varying vec4 t;void main(){u=uv*2.-1.;t=b;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}'
      ),
      HOLES
    );
    this.holes.count = 0;
    this.i = this.j = 0;
    // all burn marks in one mesh, every patch has its own part of it
    const N = SIDE * SIDE,
      g = (this.patch = new THREE.BufferGeometry());
    for (const [k, size] of [
      ['position', 3],
      ['at', 2],
      ['b', 4]
    ])
      g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(PATCHES * N * size), size));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(PATCHES * (SIDE - 1) ** 2 * 6), 1));
    this.burns = new THREE.Mesh(
      g,
      mat(
        'attribute vec2 at;attribute vec4 b;varying vec2 u;varying vec4 t;void main(){u=at;t=b;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}'
      )
    );
    this.burns.visible = false;
    for (const m of [this.holes, this.burns]) {
      m.frustumCulled = false;
      scene.add(m);
    }
  }
  clear() {
    this.i = this.j = this.holes.count = 0;
    this.patch.index.array.fill(0);
    this.patch.index.needsUpdate = true;
    this.burns.visible = false;
  }
  look(p, n, kind, heat) {
    const lit = this.world.sunAt(p.clone().addScaledVector(n, 0.05)) ? 1 : 0.36;
    return [this.time.value, rnd(6.28), heat, KINDS.indexOf(kind) + lit * 0.9];
  }
  /** a bullet hole of about s metres; heat: how much it glows at first */
  hole(p, n, s, kind, heat = 1) {
    const w = s * WIDE[kind];
    q1.setFromUnitVectors(Z, n);
    if (kind !== 'wood') q1.multiply(new THREE.Quaternion().setFromAxisAngle(Z, rnd(6.28)));
    this.holes.setMatrixAt(this.i, m1.compose(p.clone().addScaledVector(n, 0.004), q1, V(w, w, w)));
    this.holes.instanceMatrix.needsUpdate = true;
    this.data.setXYZW(this.i, ...this.look(p, n, kind, heat));
    this.data.needsUpdate = true;
    this.holes.count = Math.max(this.holes.count, this.i + 1);
    this.i = (this.i + 1) % HOLES;
  }
  /**
   * A mark of radius r around p on the surface with the normal n. Every corner of its grid is laid on what is really there, and
   * squares that would hang over an edge are left out. `age`: seconds since then, `keep` says whether a
   * place belongs to it; towards one that does not it fades out.
   */
  burn(p, n, r, kind, heat = 1, age = 0, keep = null) {
    const N = SIDE * SIDE,
      at = this.j * N,
      { position: P, at: A, b: B } = this.patch.attributes,
      I = this.patch.index.array,
      x = Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0).cross(n).normalize(),
      y = n.clone().cross(x).normalize(),
      down = n.clone().negate(),
      look = this.look(p, n, kind, heat),
      height = [];
    look[0] -= age;
    x.crossVectors(y, n);
    for (let k = 0; k < N; k++) {
      const a = ((k % SIDE) / (SIDE - 1)) * 2 - 1,
        b = (Math.floor(k / SIDE) / (SIDE - 1)) * 2 - 1,
        o = p
          .clone()
          .addScaledVector(x, a * r)
          .addScaledVector(y, b * r)
          .addScaledVector(n, 0.4),
        h = this.world.col.ray(o, down, 0.9),
        good = h && h.normal.dot(n) > 0.8,
        q = good ? h.point.addScaledVector(h.normal, 0.006) : o;
      const far = !good || !keep || keep(h.point) ? 1 : 1 / Math.min(1, Math.hypot(a, b) || 1); // out to the rim, where nothing is left
      height.push(good ? 0.4 - h.dist : NaN);
      P.setXYZ(at + k, q.x, q.y, q.z);
      A.setXY(at + k, a * far, b * far);
      B.setXYZW(at + k, ...look);
    }
    let i = this.j * (SIDE - 1) ** 2 * 6;
    for (let b = 0; b < SIDE - 1; b++)
      for (let a = 0; a < SIDE - 1; a++) {
        const c = [b * SIDE + a, b * SIDE + a + 1, (b + 1) * SIDE + a + 1, (b + 1) * SIDE + a],
          H = c.map(k => height[k]),
          even = Math.max(...H) - Math.min(...H) < 0.12 + r * 0.08; // false as soon as one of them has no ground
        for (const k of [0, 1, 2, 0, 2, 3]) I[i++] = even ? at + c[k] : at;
      }
    for (const q of [P, A, B, this.patch.index]) q.needsUpdate = true;
    this.burns.visible = true;
    this.j = (this.j + 1) % PATCHES;
  }
}
