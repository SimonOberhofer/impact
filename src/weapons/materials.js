// Materials shared by weapons, hands and characters.
import * as THREE from 'three';

const OBJN = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/** the surface of a weapon up close; the finest grain fades out before it gets smaller than a pixel */
const GRAIN = (f, k) => `mix(.5,n3(vOp*${f}),smoothstep(.8,.2,length(fwidth(vOp))*${k}))`,
  // 0 on faces that look along the barrel, where brushing and scratches would show as rings and squares
  SIDE = 'float side=smoothstep(.9,.6,abs(normalize(cross(dFdx(vOp),dFdy(vOp))+1e-12).z));',
  FINISH = {
    metal: `n3(q*.6)*.3+mix(.5,n3(vOp*vec3(560.,560.,30.)),side)*.4+mix(.5,${GRAIN('vec3(900.,900.,260.)', '600.')},.3+.7*side)*.3+.42*smoothstep(.022,.0,abs(n3(vOp*vec3(70.,95.,8.)+3.)-.5))*smoothstep(.52,.7,n3(vOp*28.))*side`,
    polymer: `n3(q*.6)*.36+${GRAIN('1100.', '900.')}*.64`
  };
/**
 * Standard material with object-space wear so bare primitives read as machined, used metal.
 * edge   [r, g, b, amount] what shows through where the finish has rubbed off the edges
 * grain  wood: long dark fibres along the barrel
 * finish how a weapon is made: 'metal' is brushed along the barrel and scratched, 'polymer' has a fine moulded grain
 */
export function wearMat(o, wear = 1, scale = 1, { edge, grain, finish } = {}) {
  const m = new THREE.MeshStandardMaterial(o);
  const patchy = `n3(q)*.5+n3(q*3.1)*.3+n3(q*vec3(14.,14.,2.))*.2`,
    // numbers are uniforms and not written into the shader: so all of these share a few shaders, which start-up has to wait for
    k = [60 * scale, 0.55 * wear, 0.5 * wear].map(v => +v.toFixed(2)),
    uniforms = { wearK: { value: new THREE.Vector3(...k) }, edgeK: { value: new THREE.Vector4(...(edge || [0, 0, 0, 0])) } },
    worn = finish ? 'pow(vEdge,1.4)*smoothstep(.34,.66,n3(vOp*vec3(420.,420.,130.))*.42+n3(q*.45)*.58)' : 'vEdge*smoothstep(.36,.66,wn)';
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float edge;varying vec3 vOp;varying float vEdge;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp=position;vEdge=edge;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nvarying vec3 vOp;varying float vEdge;uniform vec3 wearK;uniform vec4 edgeK;float wn,bare;${OBJN}`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n{vec3 q=vOp*wearK.x;${finish ? SIDE : ''}wn=${finish ? FINISH[finish] : patchy};diffuseColor.rgb*=1.+(wn-.5)*wearK.y;${
          grain
            ? 'float fib=n3(vOp*vec3(420.,300.,14.)+n3(vOp*vec3(40.,40.,9.))*5.),ringw=n3(vOp*vec3(95.,70.,5.));diffuseColor.rgb*=mix(.5,1.32,smoothstep(.2,.75,fib*.55+ringw*.45));'
            : ''
        }bare=${edge ? `${worn}*edgeK.w` : '0.'};${edge ? `diffuseColor.rgb=mix(diffuseColor.rgb,edgeK.rgb,bare);` : ''}}`
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(roughness+(wn-.5)*wearK.z-bare*.1,.08,1.);');
  };
  m.customProgramCacheKey = () => 'wear' + [!!edge, !!grain, finish];
  return m;
}
/** raised lines and grain for a surface: distances to a line, a ridge along it and the dents beside the ridge */
const RELIEF = `
  // how far away a line is where f is 0, in metres along the surface
  float line(float f,vec3 a,vec3 b,float d){return abs(f)/clamp(length(dFdx(f)*a+dFdy(f)*b)/max(d,1e-12),12.,400.);}
  float pipe(float d){return exp(-pow(d/.00062,2.));}
  float groove(float d){return exp(-pow((d-.0013)/.0005,2.));}`,
  /** turns the normal by the slope of `h`, which is in metres */
  TILT = `{vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),r1=cross(b,normal),r2=cross(normal,a);float d=dot(a,r1);
        normal=normalize(abs(d)*normal-sign(d)*(dFdx(h)*r1+dFdy(h)*r2));}`;
/** glove of one dark cloth with fine grain, held together by raised seams. The attribute `zone` comes from handshape.js */
function gloveMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0, roughness: 0.9 });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 zone;varying vec3 vOp;varying vec4 vZone;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp=position;vZone=zone;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOp;varying vec4 vZone;float h,inner;${OBJN}${RELIEF}`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {float px=length(fwidth(vOp)),near=smoothstep(.0011,.0004,px),mid=smoothstep(.003,.001,px);
        vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),n=normalize(cross(a,b)),r1=cross(b,n),r2=cross(n,a);float d=abs(dot(a,r1)),
        side=line(vZone.x,r1,r2,d),over=min(line(vZone.w,r1,r2,d),line(vZone.w-1.,r1,r2,d));
        inner=smoothstep(-.1,.1,vZone.x);
        float seam=max(pipe(side),pipe(over)*.8),dent=max(groove(side),groove(over)*.8)*(1.-seam),
        grain=n3(vOp*900.)*.6+n3(vOp*1900.)*.4,dirt=n3(vOp*75.);
        // the thread beside the long seam
        float stitch=smoothstep(.0004,.0002,abs(side-.0025))*smoothstep(.25,.4,abs(fract(vZone.y*380.)-.5))*near;
        diffuseColor.rgb=mix(vec3(.054,.055,.06),vec3(.042,.042,.046),inner)*(.82+.36*dirt)*(1.+(grain-.5)*.7*near);
        diffuseColor.rgb*=(1.+.6*seam*mid)*(1.-.55*dent*mid)*(1.-.4*stitch)*(1.-.6*vZone.z);
        h=(seam*.00055-dent*.0003-stitch*.00012)*mid+grain*.00016*near;}`
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.78,.68,inner);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${TILT}`);
  };
  m.customProgramCacheKey = () => 'glove';
  return m;
}
/** cloth of the sleeve of a hand, with sewn seams: along the arm, at the hem and around the elbow side */
function sleeveMat(o) {
  const m = wearMat(o, 0.5, 1.6),
    wear = m.onBeforeCompile;
  m.onBeforeCompile = s => {
    wear(s);
    s.fragmentShader = s.fragmentShader
      .replace('float wn,bare;', `float wn,bare,h;${RELIEF}`)
      .replace(
        '#include <roughnessmap_fragment>',
        `{float px=length(fwidth(vOp)),near=smoothstep(.0014,.0005,px),mid=smoothstep(.004,.0015,px);
        vec3 a=dFdx(-vViewPosition),b=dFdy(-vViewPosition),n=normalize(cross(a,b)),r1=cross(b,n),r2=cross(n,a);float d=abs(dot(a,r1)),
        hem=line((vOp.z-.05)*20.,r1,r2,d),ring=line((vOp.z-.125-vOp.y*.5)*20.,r1,r2,d),up=line(vOp.x*20.,r1,r2,d)+step(vOp.y,0.)+step(vOp.z,.05),
        seam=max(max(pipe(hem),pipe(ring)),pipe(up)),dent=max(max(groove(hem),groove(ring)),groove(up))*(1.-seam),
        thread=smoothstep(.0005,.0003,abs(min(min(hem,ring),up)-.0032))*smoothstep(.2,.35,abs(fract((abs(vOp.z-.05)<.006||min(hem,ring)<.006?atan(vOp.y,vOp.x)*12.:vOp.z*260.))-.5))*near,
        weave=n3(vOp*1100.);
        diffuseColor.rgb*=(1.+.12*seam*mid)*(1.-.35*dent*mid)*(1.+.35*thread)*(1.+(weave-.5)*.3*near);
        h=(seam*.0006-dent*.0004+thread*.0002)*mid+weave*.00014*near;}
        #include <roughnessmap_fragment>`
      )
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${TILT}`);
  };
  m.customProgramCacheKey = () => 'sleeve';
  return m;
}
/**
 * Glass, or something in it, that one looks through: coloured at the edges, and what it mirrors covers what is behind it.
 * cover: how much of what is behind it is lost from the front
 */
function glassMat(o, cover = 0.13) {
  const m = new THREE.MeshStandardMaterial({ ...o, transparent: true, depthWrite: false });
  const lost = { value: cover };
  m.onBeforeCompile = s => {
    s.uniforms.lost = lost;
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float lost;').replace(
      '#include <opaque_fragment>',
      `float rimmed=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.2);
      diffuseColor.a=clamp(lost+.75*rimmed+dot(reflectedLight.directSpecular+reflectedLight.indirectSpecular,vec3(.5)),0.,1.);
      #include <opaque_fragment>`
    );
  };
  m.customProgramCacheKey = () => 'glass';
  return m;
}
const STEEL = [0.42, 0.43, 0.45, 0.85],
  PLASTIC = [0.16, 0.165, 0.175, 0.7];
export const MAT = {
  // metal
  steel: wearMat({ color: 0xa4a8ad, metalness: 1, roughness: 0.36 }, 0.8, 1, { edge: [0.75, 0.76, 0.78, 0.6], finish: 'metal' }),
  dark: wearMat({ color: 0x4a4e54, metalness: 0.85, roughness: 0.4 }, 1, 1, { edge: STEEL, finish: 'metal' }),
  blued: wearMat({ color: 0x3b4049, metalness: 0.95, roughness: 0.3 }, 0.7, 1, { edge: STEEL, finish: 'metal' }),
  brass: wearMat({ color: 0xc9a05c, metalness: 1, roughness: 0.28 }, 1, 1, { finish: 'metal' }),
  // polymer and rubber
  black: wearMat({ color: 0x17181b, metalness: 0.25, roughness: 0.58 }, 0.8, 1, { edge: PLASTIC, finish: 'polymer' }),
  poly: wearMat({ color: 0x2b2d31, metalness: 0.05, roughness: 0.62 }, 0.7, 1, { edge: PLASTIC, finish: 'polymer' }),
  rubber: wearMat({ color: 0x17181a, metalness: 0, roughness: 0.88 }, 1.2, 1, { finish: 'polymer' }),
  tan: wearMat({ color: 0x87735a, metalness: 0.05, roughness: 0.6 }, 0.7, 1, { edge: [0.42, 0.35, 0.26, 0.7], finish: 'polymer' }),
  grey: wearMat({ color: 0x63686e, metalness: 0.05, roughness: 0.6 }, 0.7, 1, { edge: [0.3, 0.31, 0.33, 0.7], finish: 'polymer' }),
  olive: wearMat({ color: 0x4d5638, metalness: 0.05, roughness: 0.6 }, 0.8, 1, { edge: [0.2, 0.21, 0.17, 0.8], finish: 'polymer' }),
  white: wearMat({ color: 0xd4d7db, metalness: 0.1, roughness: 0.32 }, 0.45, 1, { edge: [0.2, 0.21, 0.23, 0.55], finish: 'polymer' }),
  red: wearMat({ color: 0xa32622, metalness: 0.1, roughness: 0.5 }, 0.6, 1, { edge: [0.2, 0.05, 0.04, 0.6], finish: 'polymer' }),
  // wood with a long grain
  wood: wearMat({ color: 0x5a3018, metalness: 0, roughness: 0.42 }, 0.8, 1, { edge: [0.2, 0.1, 0.045, 0.6], grain: true }),
  // hands and clothing
  glove: gloveMat(),
  cuff: wearMat({ color: 0x393a40, metalness: 0, roughness: 0.8 }, 0.5, 2.2),
  strap: wearMat({ color: 0x292a2e, metalness: 0, roughness: 0.92 }, 1.4, 9),
  sleeve: sleeveMat({ color: 0x71747e, metalness: 0, roughness: 0.92, vertexColors: true }),
  cloth: wearMat({ color: 0x6b5e47, metalness: 0, roughness: 0.94 }, 1.1, 5),
  canvas: wearMat({ color: 0xa9a48f, metalness: 0, roughness: 0.92, side: THREE.DoubleSide }, 0.6, 0.12),
  plate: wearMat({ color: 0x4d5058, metalness: 0.05, roughness: 0.4 }, 0.5),
  glass: new THREE.MeshStandardMaterial({ color: 0x0a1218, metalness: 1, roughness: 0.05 }),
  // glue out of a bucket, still wet
  paste: wearMat({ color: 0xd6bd8a, metalness: 0, roughness: 0.2 }, 0.35, 1.5),
  // a green bottle, petrol that light shines through, and a rag
  bottle: glassMat({ color: 0x26450f, metalness: 0, roughness: 0.08 }, 0.5),
  fuel: glassMat({ color: 0x3a3a06, metalness: 0, roughness: 0.1 }, 0.7),
  rag: wearMat({ color: 0x7d776a, metalness: 0, roughness: 0.95 }, 0.9, 4),
  // an injector: clear glass and what shines in it
  vial: glassMat({ color: 0x9fb0b8, metalness: 0, roughness: 0.06 }),
  serum: glassMat({ color: 0xa86400, metalness: 0, roughness: 0.1, emissive: 0x7a3c00, emissiveIntensity: 0.3 }, 0.68),
  // coated window of a sight you look through
  lens: new THREE.MeshStandardMaterial({ color: 0x5f8fa8, metalness: 1, roughness: 0.08, transparent: true, opacity: 0.13, depthWrite: false })
};
const HANDS = new Map();
/**
 * Gives something that belongs into the hands materials of its own, which look the same. The hands have other lamps than the world, and with one
 * material for both three.js would set it up anew every time it goes from one to the other, dozens of times in every picture
 */
export function forHands(o) {
  o.traverse(k => {
    const m = k.material;
    if (!OWN.has(m)) return;
    if (!HANDS.has(m)) {
      const { onBeforeCompile, customProgramCacheKey } = m;
      HANDS.set(m, Object.assign(m.clone(), { onBeforeCompile, customProgramCacheKey }));
    }
    k.material = HANDS.get(m);
  });
  return o;
}
const OWN = new Set(Object.values(MAT));
export const glowMat = (r, g, b) => {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  m.userData.base = m.color.clone();
  return m;
};
