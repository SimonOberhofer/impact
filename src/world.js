// The map as you see and touch it: geometry, light, banners and launch pads.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildMap, MATS, themeOf } from './mapkit.js';
import { MAPS, LIGHT } from './maps/index.js';
import { Surfaces, NOISE } from './surfaces.js';
import { Backdrop } from './backdrop.js';
import { Collider } from './physics.js';
import { V } from './util.js';

/** baked light per vertex: base64 while developing, packed differences in the release (see build.mjs) */
function lightBytes(v = '') {
  if (typeof v === 'string') return Uint8Array.from(atob(v), c => c.charCodeAt(0));
  const a = new Uint8Array(v.length),
    n = v.length / 3;
  for (let i = 0; i < a.length; i++) {
    const c = i % 3;
    a[i] = v[c * n + (i - c) / 3] + (i > 2 ? a[i - 3] : 0) + (c ? a[i - 1] - (i > 3 ? a[i - 4] : 0) : 0);
  }
  return a;
}
/** texture coordinates by the side a surface faces, four metres to a tile */
function boxUv(g) {
  const P = g.attributes.position,
    N = g.attributes.normal,
    uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      y = P.getY(i),
      z = P.getZ(i),
      ax = Math.abs(N.getX(i)),
      ay = Math.abs(N.getY(i)),
      az = Math.abs(N.getZ(i));
    let u, v;
    if (ay > 0.6 && ay >= Math.max(ax, az) * 0.9) {
      u = x;
      v = z;
    } else if (ax > az) {
      u = z;
      v = y;
    } else {
      u = x;
      v = y;
    }
    uv[i * 2] = u / 4;
    uv[i * 2 + 1] = v / 4;
  }
  return uv;
}
export class World {
  constructor(renderer, scene, mapId) {
    this.scene = scene;
    this.gl = renderer;
    this.time = { value: 0 };
    this.sun = V(0, 1, 0);
    this.col = new Collider(new THREE.BoxGeometry(0.01, 0.01, 0.01).toNonIndexed());
    this.id = null;
    this.group = null;
    this.banU = { value: new THREE.Color() };
    this.surf = new Surfaces(renderer);
    this.backdrop = new Backdrop(scene, this.time, this.sun);
    const L = (this.light = new THREE.DirectionalLight(0xffffff, 1));
    L.castShadow = true;
    L.shadow.mapSize.set(4096, 4096);
    L.shadow.camera.near = 5;
    L.shadow.camera.far = 150;
    L.shadow.bias = -0.0004;
    L.shadow.normalBias = 0.035;
    L.shadow.radius = 2.2;
    scene.add(L, L.target);
    scene.fog = new THREE.FogExp2(0xffffff, 0.004);
    this.mats = this.surf.mats;
    this.load(mapId);
  }
  /** Swaps geometry, light and sky in place; the collider object stays the same so nobody holds a stale one. */
  load(id) {
    const def = MAPS.find(m => m.id === id) || MAPS[0];
    if (this.id === def.id) return false;
    this.id = def.id;
    this.def = def;
    const T = (this.theme = themeOf(def)),
      scene = this.scene,
      map = (this.map = buildMap(def));
    this.col.set(map.collide, map.zips);
    this.sun.set(...T.sun).normalize();
    if (this.group) {
      scene.remove(this.group);
      this.group.traverse(o => o.geometry?.dispose());
    }
    this.group = new THREE.Group();
    scene.add(this.group);
    this.backdrop.apply(T);
    this.banU.value.setRGB(...T.bannerCol);
    this.surf.apply(T);
    const pm = new THREE.PMREMGenerator(this.gl),
      old = this.envRT;
    this.envRT = pm.fromScene(this.backdrop.env, 0.02);
    pm.dispose();
    this.env = scene.environment = this.envRT.texture;
    old?.dispose();
    scene.fog.color.setRGB(...T.fog.col);
    scene.fog.density = T.fog.density;
    this.shine(T.sunCol, map.bounds);
    this.build(map.visual);
    this.banners(map.banners);
    this.pads();
    this.zips();
    return true;
  }
  /** sunlight, with a shadow area that just covers the map */
  shine(S, bounds) {
    const L = this.light,
      mx = Math.max(...S),
      c = L.shadow.camera,
      e = Math.hypot(bounds.x, bounds.z) * 0.5 + 17;
    L.color.setRGB(S[0] / mx, S[1] / mx, S[2] / mx);
    L.intensity = mx * 0.8 * Math.PI;
    L.position.copy(this.sun).multiplyScalar(75);
    c.left = -e;
    c.right = e;
    c.top = e * 0.87;
    c.bottom = -e * 0.87;
    c.updateProjectionMatrix();
  }
  /** one mesh per material, with texture coordinates and the baked light */
  build(visual) {
    const bytes = lightBytes(LIGHT[this.id]);
    let off = 0,
      total = 0;
    for (const m of MATS) total += visual[m]?.attributes.position.count || 0;
    const baked = total * 3 === bytes.length;
    if (!baked) console.warn('Light bake missing or out of date, run: node bake.mjs ' + this.id);
    for (const m of MATS) {
      const g = visual[m];
      if (!g) continue;
      const n = g.attributes.position.count;
      g.setAttribute('uv', new THREE.BufferAttribute(boxUv(g), 2));
      g.setAttribute('gi', new THREE.BufferAttribute(baked ? bytes.subarray(off * 3, (off + n) * 3) : new Uint8Array(n * 3).fill(120), 3, true));
      off += n;
      const mesh = new THREE.Mesh(g, this.mats[m]);
      mesh.receiveShadow = m !== 'glow';
      mesh.castShadow = m !== 'glow' && m !== 'rock';
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
    }
  }
  banners(spots) {
    if (!spots.length) return;
    const gs = spots.map(([x, y, z, w, h, ry], i) => {
      const g = new THREE.PlaneGeometry(w, h, 6, 14);
      g.translate(0, -h / 2, 0);
      const n = g.attributes.position.count,
        k = new Float32Array(n),
        ph = new Float32Array(n).fill(i * 1.7);
      for (let j = 0; j < n; j++) k[j] = -g.attributes.position.getY(j) / h;
      g.setAttribute('k', new THREE.BufferAttribute(k, 1));
      g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
      g.rotateY(ry);
      g.translate(x, y, z);
      return g;
    });
    const m = new THREE.Mesh(mergeGeometries(gs), (this.banM ||= this.bannerMat()));
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    this.group.add(m);
  }
  bannerMat() {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.7 });
    mat.onBeforeCompile = s => {
      s.uniforms.time = this.time;
      s.uniforms.bc = this.banU;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float k,ph; uniform float time; varying vec2 vB;')
        .replace('#include <begin_vertex>', 'vB=uv; vec3 transformed=position+normal*(sin(time*1.7+ph+k*5.+uv.x*2.)*.14*k+.05+.1*k);');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vB; uniform vec3 bc; ${NOISE}`)
        .replace(
          '#include <map_fragment>',
          `
        vec2 q=vB; float cut=q.y-.12*abs(q.x-.5)*2.; if(cut<.0)discard; float bd=min(min(q.x,1.-q.x),1.-q.y); vec3 cl=mix(bc,bc*vec3(.76,.7,.9),vn(q*vec2(8.,24.),64.));
        float lum=dot(bc,vec3(.3,.6,.1)); vec3 ink=lum>.32?bc*.16:vec3(.86); cl=mix(cl,ink,smoothstep(.012,.0,abs(bd-.09)-.012)); vec2 c=(q-vec2(.5,.62))*vec2(1.,2.4); float mk=0.; for(int i=0;i<3;i++){float y=c.y-float(i)*.2+.2-abs(c.x)*.8; mk=max(mk,smoothstep(.012,0.,abs(y)-.045)*step(abs(c.x),.24));} cl=mix(cl,ink,mk); diffuseColor.rgb=cl;`
        )
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.10;');
    };
    return mat;
  }
  /** launch pads: a ring, a column of light and an arrow towards the landing spot */
  pads() {
    const P = (this.padParts ||= this.buildPad()),
      flat = m => {
        m.rotation.x = Math.PI / -2;
        m.position.y = 0.15;
        return m;
      };
    for (const p of this.map.pads) {
      const g = new THREE.Group(),
        base = new THREE.Mesh(P.base, P.metal),
        beam = new THREE.Mesh(P.beam, P.light),
        arrow = new THREE.Group();
      g.position.copy(p.a);
      base.position.y = 0.07;
      base.receiveShadow = true;
      beam.position.y = 1;
      arrow.add(flat(new THREE.Mesh(P.arrow, P.white)));
      arrow.rotation.y = Math.atan2(p.a.x - p.b.x, p.a.z - p.b.z);
      g.add(base, flat(new THREE.Mesh(P.ring, P.white)), beam, arrow);
      this.group.add(g);
    }
  }
  buildPad() {
    const arrow = new THREE.Shape(
      [
        [-0.28, -0.12],
        [0, 0.28],
        [0.28, -0.12],
        [0.14, -0.12],
        [0, 0.08],
        [-0.14, -0.12]
      ].map(q => new THREE.Vector2(...q))
    );
    return {
      base: new THREE.CylinderGeometry(1.05, 1.2, 0.14, 40),
      ring: new THREE.TorusGeometry(0.72, 0.035, 6, 40),
      beam: new THREE.CylinderGeometry(0.85, 0.72, 1.7, 40, 1, true),
      arrow: new THREE.ShapeGeometry(arrow),
      metal: new THREE.MeshStandardMaterial({ color: 0x24262b, metalness: 0.7, roughness: 0.4 }),
      white: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 2.1, 2.4) }),
      light: new THREE.ShaderMaterial({
        uniforms: { time: this.time },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:
          'varying vec2 u;uniform float time;void main(){float b=fract(u.y*2.5-time*1.6);float a=(1.-u.y)*(1.-u.y)*(.25+.75*smoothstep(.75,1.,b));gl_FragColor=vec4(vec3(1.1,1.25,1.4)*a*.8,1.);}'
      })
    };
  }
  /** ropes between masts; the bright grips show where to jump on */
  zips() {
    const P = this.padParts,
      up = V(0, 1, 0),
      bar = (mat, w, h, x, y, z) => {
        const m = new THREE.Mesh((P.bar ||= new THREE.BoxGeometry(1, 1, 1)), mat);
        m.scale.set(w, h, w);
        m.position.set(x, y, z);
        m.castShadow = mat === P.metal;
        this.group.add(m);
        return m;
      };
    for (const r of this.map.zips) {
      const mid = r.a.clone().lerp(r.b, 0.5);
      bar(P.metal, 0.035, r.len, mid.x, mid.y, mid.z).quaternion.setFromUnitVectors(up, r.d);
      const side = V(r.d.z, 0, -r.d.x).normalize().multiplyScalar(0.6);
      for (const [p, s] of [
        [r.a, 1],
        [r.b, -1]
      ]) {
        // the mast stands beside the rope, so nobody starts or lands inside it
        bar(P.metal, 0.13, 2.75, p.x + side.x, p.y - 1.12, p.z + side.z);
        bar(P.metal, 0.5, 0.06, p.x + side.x, p.y - 2.46, p.z + side.z);
        bar(P.metal, 0.09, 0.66, p.x + side.x / 2, p.y + 0.06, p.z + side.z / 2).quaternion.setFromUnitVectors(up, side.clone().normalize());
        bar(P.white, 0.06, 0.5, p.x + r.d.x * s * 0.35, p.y + r.d.y * s * 0.35, p.z + r.d.z * s * 0.35).quaternion.setFromUnitVectors(up, r.d);
      }
    }
  }
  sunAt(p) {
    return this.col.ray(p, this.sun, 90) ? 0 : 1;
  }
  update(dt) {
    this.time.value += dt;
  }
}
