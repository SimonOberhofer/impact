// What drifts through the air of a map: dust, leaves, petals, snow, sparks. A theme lists what it wants (`drift`), the kinds are in DRIFT.
// The particles fill a box that moves with the camera, so there are always the same few of them and always close enough to be seen.
import * as THREE from 'three';
import { rng } from './util.js';

/**
 * n: how many in the box, box: its width and height in metres, size: smallest and largest in metres, fall: metres per second downwards, sway: how
 * far it is carried to the sides, wind: metres per second along x and z, shape: 0 soft dot, 1 leaf, 2 petal, 3 flake, 4 scrap of paper, spin: turns, glow: shines by itself,
 * sun: only seen where the sun shines on it (0 to 1), roofed: does not fall through roofs
 */
export const DRIFT = {
  dust: { n: 260, box: [18, 8], size: [0.006, 0.016], fall: 0.05, sway: 0.5, wind: [0.12, 0.05], shape: 0, sun: 0.85 },
  sand: { n: 420, box: [26, 7], size: [0.008, 0.022], fall: 0.12, sway: 0.35, wind: [1.5, 0.5], shape: 0, sun: 0.4 },
  pollen: { n: 220, box: [22, 9], size: [0.012, 0.03], fall: 0.03, sway: 1.1, wind: [0.15, 0.1], shape: 0, sun: 0.5, glow: 0.35 },
  leaf: { n: 90, box: [30, 14], size: [0.05, 0.1], fall: 0.75, sway: 0.9, wind: [0.7, 0.3], shape: 1, spin: 1, roofed: true },
  petal: { n: 240, box: [30, 14], size: [0.025, 0.05], fall: 0.55, sway: 0.8, wind: [0.8, 0.25], shape: 2, spin: 1.3, roofed: true },
  confetti: { n: 60, box: [28, 13], size: [0.03, 0.055], fall: 0.5, sway: 0.7, wind: [0.5, 0.2], shape: 4, spin: 2.2, roofed: true },
  snow: { n: 1300, box: [26, 15], size: [0.014, 0.04], fall: 1.25, sway: 0.5, wind: [0.9, 0.35], shape: 3, roofed: true },
  spray: { n: 260, box: [26, 9], size: [0.008, 0.02], fall: 0.25, sway: 0.5, wind: [2.2, 0.2], shape: 0, sun: 0.3, roofed: true },
  spark: { n: 130, box: [30, 14], size: [0.012, 0.028], fall: -0.35, sway: 1.2, wind: [0.1, 0.1], shape: 0, glow: 1 },
  ice: { n: 260, box: [30, 14], size: [0.008, 0.022], fall: 0.02, sway: 0.4, wind: [0.05, 0.03], shape: 3, glow: 0.4 }
};
const SHARE = { high: 1, medium: 0.7, low: 0.35 };

const VERT = `attribute vec4 luck; uniform float time,fall,sway,spin,sun,roofed,tall; uniform vec2 box,size,wind; uniform vec4 roofBox;
uniform sampler2D roof,shade; uniform mat4 sunM; uniform vec3 tint; varying vec4 vC; varying vec4 vS;
float unpack(vec4 v){return dot(v,vec4(1.,1./256.,1./65536.,1./16777216.)*255./256.);}
void main(){
 vec3 B=vec3(box.x,box.y,box.x); float a=luck.w*40.+time*(.5+luck.z*.7);
 vec3 p=position*B+vec3(wind.x,-fall,wind.y)*time*(.7+.6*luck.z)+vec3(sin(a),.25*sin(a*1.7),cos(a*.8))*sway;
 // the same box again and again, always the copy around the camera
 vec3 q=mod(p-cameraPosition,B)-.5*B; p=cameraPosition+q;
 vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m;
 float s=mix(size.x,size.y,luck.x), px=s*tall*projectionMatrix[1][1]/max(.05,-m.z);
 vec3 e=1.-smoothstep(.36,.5,abs(q)/B); float seen=e.x*e.y*e.z*smoothstep(.35,1.1,-m.z);
 if(roofed>.5)seen*=smoothstep(-.1,.15,p.y-texture2D(roof,(p.xz-roofBox.xy)/roofBox.zw).r);
 float lit=1.;
 if(sun>0.){vec4 w=sunM*vec4(p,1.); lit=step(w.z-.001,unpack(texture2D(shade,w.xy))); seen*=mix(1.-sun,1.,lit);}
 // what would be smaller than a pixel and a half gets fainter instead
 gl_PointSize=max(px,1.5); seen*=min(1.,px/1.5);
 float r=(luck.y+time*(.3+.5*luck.z))*spin*6.2832; vS=vec4(cos(r),sin(r),.35+.65*abs(sin(r*.7+luck.w*9.)),luck.w);
 vC=vec4(tint*(.75+.5*luck.y),seen); }`;
const FRAG = `uniform float shape,glow; varying vec4 vC; varying vec4 vS;
void main(){ vec2 p=gl_PointCoord-.5; float a;
 if(shape<.5||(shape>2.5&&shape<3.5))a=smoothstep(.5,shape<.5?.0:.25,length(p));
 else{ p=mat2(vS.x,vS.y,-vS.y,vS.x)*p; p.x/=vS.z; if(shape>3.5)a=step(abs(p.x),.3)*step(abs(p.y),.4); else{ float w=shape<1.5?.24*(1.-4.*p.y*p.y):.30*(1.-4.*p.y*p.y)*(.75+p.y); a=smoothstep(.04,-.02,abs(p.x)-w)*step(abs(p.y),.5);
  if(shape<1.5)a*=1.-.35*smoothstep(.03,.0,abs(p.x)); } }
 a*=vC.a; if(a<.01)discard; gl_FragColor=vec4(vC.rgb*a,a*(1.-glow)); }`;

export class Drift {
  /** shared: what the materials of the map know about sun, roofs and time */
  constructor(scene, shared) {
    this.group = new THREE.Group();
    scene.add(this.group);
    const { time, roof, roofBox, sunM } = shared;
    this.shared = { time, roof, roofBox, sunM, shade: { value: null }, tall: { value: 720 } };
    this.sample = this.material([0, 0, 0], {}); // stays when a map without any drift comes, or the next one would need a new shader
  }
  material(tint, { box = [1, 1], size = [1, 1], wind = [0, 0], ...k }) {
    const u = { ...this.shared, tint: { value: new THREE.Color(...tint) } };
    for (const [name, v] of Object.entries({ box, size, wind })) u[name] = { value: new THREE.Vector2(...v) };
    for (const name of ['fall', 'sway', 'spin', 'sun', 'shape', 'glow', 'roofed']) u[name] = { value: +(k[name] || 0) };
    return new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor
    });
  }
  load(list) {
    for (const p of this.group.children) (p.geometry.dispose(), p.material.dispose());
    this.group.clear();
    list.forEach(([kind, tint, amount = 1], i) => {
      const { n, ...look } = DRIFT[kind],
        r = rng(31 + i),
        m = Math.round(n * amount),
        fill = w => new THREE.BufferAttribute(Float32Array.from({ length: m * w }, r), w),
        g = new THREE.BufferGeometry().setAttribute('position', fill(3)).setAttribute('luck', fill(4)),
        p = new THREE.Points(g, this.material(tint, look));
      p.frustumCulled = false;
      p.userData.n = m;
      this.group.add(p);
    });
  }
  follow(cam, shade, quality) {
    this.shared.shade.value = shade || null;
    this.shared.tall.value = (innerHeight * devicePixelRatio) / 2;
    for (const p of this.group.children) p.geometry.setDrawRange(0, Math.ceil(p.userData.n * SHARE[quality]));
  }
}
