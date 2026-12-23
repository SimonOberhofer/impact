// Materials shared by weapons, hands and characters.
import * as THREE from 'three';

const OBJN = `float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
/** Standard material with object-space wear so bare primitives read as machined, used metal. */
export function wearMat(o, wear = 1, scale = 1) {
  const m = new THREE.MeshStandardMaterial(o);
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOp=position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vOp;float wn;${OBJN}`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>\n{vec3 q=vOp*${(60 * scale).toFixed(1)};wn=n3(q)*.5+n3(q*3.1)*.3+n3(q*vec3(14.,14.,2.))*.2;diffuseColor.rgb*=1.+(wn-.5)*${(0.55 * wear).toFixed(2)};}`
      )
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor=clamp(roughness+(wn-.5)*${(0.5 * wear).toFixed(2)},.08,1.);`);
  };
  m.customProgramCacheKey = () => 'wear' + wear + '_' + scale;
  return m;
}
export const MAT = {
  // metal
  steel: wearMat({ color: 0xa4a8ad, metalness: 1, roughness: 0.36 }, 0.8),
  dark: wearMat({ color: 0x4a4e54, metalness: 0.85, roughness: 0.4 }),
  blued: wearMat({ color: 0x3b4049, metalness: 0.95, roughness: 0.3 }, 0.7),
  brass: wearMat({ color: 0xc9a05c, metalness: 1, roughness: 0.28 }),
  // polymer and rubber
  black: wearMat({ color: 0x17181b, metalness: 0.25, roughness: 0.58 }, 0.8),
  poly: wearMat({ color: 0x2b2d31, metalness: 0.05, roughness: 0.62 }, 0.7),
  rubber: wearMat({ color: 0x17181a, metalness: 0, roughness: 0.88 }, 1.2),
  tan: wearMat({ color: 0x87735a, metalness: 0.05, roughness: 0.6 }, 0.7),
  olive: wearMat({ color: 0x4d5638, metalness: 0.05, roughness: 0.6 }, 0.8),
  white: wearMat({ color: 0xd4d7db, metalness: 0.1, roughness: 0.32 }, 0.45),
  red: wearMat({ color: 0xa32622, metalness: 0.1, roughness: 0.5 }, 0.6),
  // wood with a long grain
  wood: wearMat({ color: 0x4f2c18, metalness: 0, roughness: 0.46 }, 1.5, 1.4),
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
