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
    worn = finish ? 'pow(vEdge,1.4)*smoothstep(.34,.66,n3(vOp*vec3(420.,420.,130.))*.42+n3(q*.45)*.58)' : 'vEdge*smoothstep(.36,.66,wn)';
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float edge;varying vec3 vOp;varying float vEdge;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp=position;vEdge=edge;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOp;varying float vEdge;float wn,bare;${OBJN}`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n{vec3 q=vOp*${(60 * scale).toFixed(1)};${finish ? SIDE : ''}wn=${finish ? FINISH[finish] : patchy};diffuseColor.rgb*=1.+(wn-.5)*${(0.55 * wear).toFixed(2)};${
          grain
            ? 'float fib=n3(vOp*vec3(420.,300.,14.)+n3(vOp*vec3(40.,40.,9.))*5.),ringw=n3(vOp*vec3(95.,70.,5.));diffuseColor.rgb*=mix(.5,1.32,smoothstep(.2,.75,fib*.55+ringw*.45));'
            : ''
        }bare=${edge ? `${worn}*${edge[3].toFixed(2)}` : '0.'};${
          edge ? `diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${edge.slice(0, 3).map(v => v.toFixed(3))}),bare);` : ''
        }}`
      )
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness+(wn-.5)*${(0.5 * wear).toFixed(2)}-bare*.1,.08,1.);`);
  };
  m.customProgramCacheKey = () => 'wear' + [wear, scale, edge, grain, finish];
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
  red: wearMat({ color: 0xa32622, metalness: 0.1, roughness: 0.5 }, 0.6),
  // wood with a long grain
  wood: wearMat({ color: 0x5a3018, metalness: 0, roughness: 0.42 }, 0.8, 1, { edge: [0.2, 0.1, 0.045, 0.6], grain: true }),
  // hands and clothing
  glove: wearMat({ color: 0x1c1d20, metalness: 0, roughness: 0.8 }, 1.4, 2.2),
  cloth: wearMat({ color: 0x3f4348, metalness: 0, roughness: 0.95 }, 1.5, 2),
  plate: wearMat({ color: 0x3a3d42, metalness: 0.1, roughness: 0.5 }, 0.7),
  glass: new THREE.MeshStandardMaterial({ color: 0x0a1218, metalness: 1, roughness: 0.05 }),
  // coated window of a sight you look through
  lens: new THREE.MeshStandardMaterial({ color: 0x5f8fa8, metalness: 1, roughness: 0.08, transparent: true, opacity: 0.13, depthWrite: false })
};
export const glowMat = (r, g, b) => {
  const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b) });
  m.userData.base = m.color.clone();
  return m;
};
