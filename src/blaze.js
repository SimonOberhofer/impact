// Fire: the tongues of flame on burning ground and on whoever stands in it, one draw call for all of them, the light they throw, and the
// small flame on something in a hand. The look is worked out per pixel from one little picture of noise that rises through a shape.
import * as THREE from 'three';
import { V, clamp, lerp, rng, smooth } from './util.js';

const MAX = 420,
  UP = V(0, 1, 0),
  /** seconds in which a fire runs out to its edge, and in which it goes out at the end */
  SPREAD = 0.4,
  DYING = 1.3,
  /** metres above the ground, brightness and reach of the light */
  LAMP = { up: 0.9, v: 26, dist: 11 };

/** noise that repeats without a seam, two different ones in red and green */
function noise(S = 128) {
  const r = rng(7),
    P = Array.from({ length: 2048 }, r),
    data = new Uint8Array(S * S * 4),
    at = (i, j, n, k) => P[((j % n) * n + (i % n) + k) % 2048],
    layer = (u, v, n, k) => {
      const i = Math.floor(u * n),
        j = Math.floor(v * n),
        a = smooth(u * n - i),
        b = smooth(v * n - j);
      return lerp(lerp(at(i, j, n, k), at(i + 1, j, n, k), a), lerp(at(i, j + 1, n, k), at(i + 1, j + 1, n, k), a), b);
    };
  for (let i = 0; i < S * S; i++) {
    const u = (i % S) / S,
      v = Math.floor(i / S) / S;
    for (const c of [0, 1]) {
      const q = layer(u, v, 4, 11 + c * 900) * 0.5 + layer(u, v, 8, 97 + c * 700) * 0.3 + layer(u, v, 17, 311 + c * 500) * 0.2;
      data[i * 4 + c] = 255 * clamp((q - 0.5) * 1.7 + 0.5, 0, 1); // the sum of layers crowds around the middle
    }
    data[i * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, S, S);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}
export const NOISE = { value: noise() },
  /** seconds, for the flames in hands and menus; fx.js counts them */
  CLOCK = { value: 0 };
/** the colour of something that glows, h from 0 (dark) to 1 (nearly white) */
export const GLOW = 'vec3 glowing(float h){return vec3(4.4*pow(h,1.25),2.15*pow(h,2.2),.75*pow(h,5.));}';
/** a tongue of flame: u.x from -1 to 1, u.y from 0 at the foot to 1 at the tip, t: time, s: seed, split: how much it is torn into
 * strands, foot: up to where it fades in. Colour in rgb, cover in a */
const TONGUE = `uniform sampler2D noise;${GLOW}
  vec4 tongue(vec2 u,float t,float s,float split,float foot){
    float bend=texture2D(noise,vec2(s,u.y*.35-t*.42)).r-.5,
      x=u.x+bend*1.5*u.y,
      n=texture2D(noise,vec2(x*split+s*3.,u.y*.42-t*.95)).g*.62+texture2D(noise,vec2(x*split*2.2-s*5.,u.y*.85-t*1.55)).r*.38,
      wide=.86*pow(max(1.-u.y,0.),.6),
      d=(1.-abs(x)/max(wide,.02))*(1.-u.y*.35)-n*(.42+1.3*u.y)+.2,
      a=smoothstep(.0,.16,d),h=clamp(.3+d*.86-u.y*.2,0.,1.);
    a*=smoothstep(1.,.75,abs(u.x))*smoothstep(1.,.86,u.y)*smoothstep(-.02,foot,u.y);
    return vec4(glowing(h)*a,a*.5);
  }`;
const LOOK = {
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor
};
const QUAD = new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]);

let small;
/** a flame of its own, h metres high, that always points up however its owner is turned. tint: what its colour is multiplied with */
export function flameMesh(h, tint = [1, 1, 1]) {
  if (!small) {
    small = new THREE.BufferGeometry();
    small.setAttribute('position', new THREE.BufferAttribute(QUAD, 3));
    small.setIndex([0, 1, 2, 0, 2, 3]);
  }
  const m = new THREE.Mesh(
    small,
    new THREE.ShaderMaterial({
      ...LOOK,
      uniforms: { noise: NOISE, time: CLOCK, tint: { value: new THREE.Vector3(...tint) } },
      vertexShader: `varying vec2 u;varying float s;
      void main(){u=position.xy;s=.37;vec4 mv=modelViewMatrix*vec4(0.,0.,0.,1.);float k=length(modelMatrix[1].xyz);
      vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz+vec3(0.,.3,0.)),side=normalize(cross(up,-mv.xyz));mv.xyz+=(side*u.x*.27+up*(u.y-.06))*k;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `varying vec2 u;varying float s;uniform float time;uniform vec3 tint;${TONGUE}
      void main(){vec4 c=tongue(vec2(u.x*mix(2.1,1.,smoothstep(0.,.36,u.y)),u.y),time,s,.3,.2); // round at its foot
     if(c.a<.004)discard;gl_FragColor=vec4(c.rgb*tint*1.25,c.a);}`
    })
  );
  m.scale.setScalar(h);
  m.renderOrder = 5;
  m.frustumCulled = false;
  return m;
}

export class Blaze {
  constructor(scene, cam) {
    this.cam = cam;
    this.time = { value: 0 };
    const g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(QUAD, 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new Float32Array(MAX * 4); // foot and height
    this.look = new Float32Array(MAX * 4); // seed, width, strength, how far it is pulled towards the eye
    for (const k of ['at', 'look']) g.setAttribute(k, new THREE.InstancedBufferAttribute(this[k], 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        ...LOOK,
        uniforms: { noise: NOISE, time: this.time },
        // upright, but leaning back a little for whoever looks down on it; gone right in front of the eye, where it would hide everything
        vertexShader: `attribute vec4 at,look;varying vec2 u;varying float s,k;
        void main(){u=position.xy;s=look.x;vec4 mv=viewMatrix*vec4(at.xyz,1.);mv.xyz-=normalize(mv.xyz)*look.w;
        vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz+vec3(0.,.3,0.)),side=normalize(cross(up,-mv.xyz));mv.xyz+=side*u.x*look.y+up*(u.y-.05)*at.w;
        k=look.z*smoothstep(.35,1.5,-mv.z);gl_Position=projectionMatrix*mv;}`,
        fragmentShader: `varying vec2 u;varying float s,k;uniform float time;${TONGUE}
        void main(){vec4 c=tongue(u,time*(.85+.3*fract(s*7.)),s,.42,.22)*k;if(c.a<.004)discard;gl_FragColor=c;}`
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    this.lamp = new THREE.PointLight(0xff7a2c, 0, LAMP.dist, 1.6);
    scene.add(this.mesh, this.lamp);
    this.n = 0;
  }
  /** the tongues of a burning area z: two or three at every place that burns, high in the middle and low at the edge */
  lay(z) {
    const r = rng(Math.round((z.p.x * 13 + z.p.z * 7) * 100)),
      L = [];
    for (const s of z.spots) {
      const out = Math.hypot(s.x - z.p.x, s.z - z.p.z) / z.A.r;
      for (let i = out < 0.75 ? 3 : 2; i > 0; i--) {
        const h = lerp(1.6, 0.75, out) * lerp(0.55, 1.15, r());
        L.push({ p: s.clone().add(V(r() - 0.5, 0, r() - 0.5)), h, w: lerp(0.45, 0.78, r()) * lerp(1, 0.75, out), seed: r(), out });
      }
    }
    return L;
  }
  /** how strongly the tongue q of the area z burns: they catch fire from the middle outwards and die the other way round */
  strength({ t, A }, { out, seed }) {
    const left = A.dur - t - out * 0.35 - seed * 0.25;
    return smooth((t - out * SPREAD) / 0.25) * smooth(clamp(left / (DYING - 0.6), 0, 1));
  }
  /** one tongue for this frame */
  put(p, h, w, seed, k, pull = 0) {
    if (this.n >= MAX || k <= 0.01) return;
    this.at.set([p.x, p.y, p.z, h], this.n * 4);
    this.look.set([seed, w, k, pull], this.n++ * 4);
  }
  /** flames on somebody whose feet are at p, k from 0 to 1 */
  wear(p, tall, k) {
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4,
        h = (0.75 - 0.05 * i) * (0.5 + 0.5 * k);
      this.put(V(Math.cos(a) * 0.16, tall * (0.1 + 0.125 * i), Math.sin(a) * 0.16).add(p), h, h * 0.42, i * 0.17, k, 0.24);
    }
  }
  /** areas: what burns, worn: [feet, height, strength] of everybody who is on fire */
  update(dt, areas, worn) {
    this.time.value = (this.time.value + dt) % 1000;
    this.n = 0;
    let near = null,
      best = 0;
    for (const z of areas) {
      if (!z.tongues) continue;
      for (const q of z.tongues) {
        const k = this.strength(z, q);
        this.put(q.p, q.h * (0.35 + 0.65 * k), q.w, q.seed, k);
      }
      // there is one light, it belongs to the fire that matters most to the eye
      const v = this.strength(z, { out: 0.4, seed: 0 }),
        shows = v / (4 + this.cam.position.distanceTo(z.p));
      if (shows > best) [best, near] = [shows, { z, v }];
    }
    for (const w of worn) this.wear(...w);
    this.mesh.visible = this.n > 0;
    this.g.instanceCount = this.n;
    if (this.n)
      for (const k of ['at', 'look']) {
        const a = this.g.attributes[k];
        a.clearUpdateRanges();
        a.addUpdateRange(0, this.n * 4);
        a.needsUpdate = true;
      }
    const t = this.time.value,
      flicker = 0.82 + 0.1 * Math.sin(t * 17) * Math.sin(t * 7.3) + 0.08 * Math.sin(t * 31 + 1);
    this.lamp.intensity = near ? LAMP.v * near.v * flicker : 0;
    if (!near) return;
    const s = near.z.spots.reduce((c, q) => c.add(q), V()).divideScalar(near.z.spots.length);
    this.lamp.position
      .copy(s)
      .addScaledVector(UP, LAMP.up)
      .add(V(Math.sin(t * 9) * 0.06, Math.sin(t * 13) * 0.05, Math.cos(t * 11) * 0.06));
  }
  clear() {
    this.n = this.lamp.intensity = 0;
    this.mesh.visible = false;
  }
}
