// The map as you see and touch it: geometry, light, banners and launch pads.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mapParts, MATS, LIGHTS, themeOf } from './mapkit.js';
import { MAPS, LIGHT, mapOf } from './maps/index.js';
import { Surfaces, NOISE } from './surfaces.js';
import { Space } from './space.js';
import { Flora } from './flora.js';
import { Drift } from './drift.js';
import { Backdrop } from './backdrop.js';
import { Shade } from './shade.js';
import { Collider } from './physics.js';
import { V, finish } from './util.js';
import { padMesh } from './weapons/gadgets.js';
import { glowMat } from './weapons/materials.js';
import { MATERIALS, isClear, surfaceOf } from './theme.js';
const DOWN = V(0, -1, 0),
  /** the light of every map: strength of the sun; what the shade gets of the baked light is in surfaces.js */
  SUN = 0.92;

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
/** the side a surface with this normal faces: 0 is x, 1 is y, 2 is z */
const sideOf = (x, y, z) => {
  const [ax, ay, az] = [Math.abs(x), Math.abs(y), Math.abs(z)];
  return ay > 0.6 * Math.hypot(x, y, z) && ay >= Math.max(ax, az) * 0.9 ? 1 : ax > az ? 0 : 2;
};
/**
 * Texture coordinates by the side a surface faces, four metres to a tile. lying: pieces whose grain runs along them, see mapkit.js.
 * On something round the corners of one triangle can face different sides, and the texture would be smeared across it. Such a triangle takes
 * one side for all three, and corners that its neighbours need for another side are doubled.
 */
export function boxUv(g, lying = []) {
  const N = g.attributes.normal,
    count = N.count,
    laid = new Uint8Array(count),
    side = Array.from({ length: count }, (_, i) => sideOf(N.getX(i), N.getY(i), N.getZ(i))),
    index = g.index?.array,
    twins = new Map(),
    from = [];
  for (const [, first, n] of lying) laid.fill(1, first, first + n);
  for (let t = 0; index && t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
    if (laid[a] || (side[a] === side[b] && side[b] === side[c])) continue;
    const s = sideOf(N.getX(a) + N.getX(b) + N.getX(c), N.getY(a) + N.getY(b) + N.getY(c), N.getZ(a) + N.getZ(b) + N.getZ(c));
    for (let k = t; k < t + 3; k++) {
      const i = index[k],
        key = i * 3 + s;
      if (side[i] === s) continue;
      if (!twins.has(key)) (twins.set(key, count + from.length), from.push(i), side.push(s));
      index[k] = twins.get(key);
    }
  }
  if (from.length)
    for (const [name, a] of Object.entries(g.attributes)) {
      const w = a.itemSize,
        L = new a.array.constructor((count + from.length) * w);
      L.set(a.array);
      from.forEach((i, k) => L.set(a.array.subarray(i * w, (i + 1) * w), (count + k) * w));
      g.setAttribute(name, new THREE.BufferAttribute(L, w, a.normalized));
    }
  const P = g.attributes.position,
    uv = new Float32Array(P.count * 2);
  for (let i = 0; i < P.count; i++) {
    uv[i * 2] = (side[i] ? P.getX(i) : P.getZ(i)) / 4;
    uv[i * 2 + 1] = (side[i] === 1 ? P.getZ(i) : P.getY(i)) / 4;
  }
  for (const [, first, n, x, z] of lying)
    for (let i = first; i < first + n; i++) {
      const across = P.getZ(i) * x - P.getX(i) * z;
      uv[i * 2] = (Math.abs(N.getY(i)) > 0.7 ? across : P.getY(i)) / 4;
      uv[i * 2 + 1] = (P.getX(i) * x + P.getZ(i) * z) / 4;
    }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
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
    this.space = new Space();
    this.surf = new Surfaces(renderer, this);
    this.backdrop = new Backdrop(scene, this.time, this.sun);
    const L = (this.light = new THREE.DirectionalLight(0xffffff, 1));
    this.surf.shared.sunM.value = L.shadow.matrix;
    L.castShadow = true;
    L.shadow.mapSize.set(4096, 4096);
    L.shadow.camera.near = 5;
    L.shadow.camera.far = 150;
    L.shadow.bias = -0.0004;
    L.shadow.normalBias = 0.035;
    L.shadow.radius = 2.2;
    scene.add(L, L.target);
    this.shade = new Shade(renderer, L);
    scene.fog = new THREE.FogExp2(0xffffff, 0.004);
    this.drift = new Drift(scene, this.surf.shared);
    this.mats = this.surf.mats;
    scene.userData.prepare = R => this.prepare(R);
    this.load(mapId);
  }
  /** another map, all of it at once */
  load(id) {
    const def = mapOf(id) || MAPS[0];
    if (this.id === def.id) return false;
    this.enter(finish(this.parts(def)));
    return true;
  }
  /** Works out everything about a map bit by bit. Nothing changes before enter() gets the result, so the map before it can be looked at meanwhile. */
  *parts(def, how = {}) {
    const theme = themeOf(def),
      sun = V(...theme.sun).normalize(),
      map = yield* mapParts(def);
    how.at = 0.15;
    yield;
    const col = new Collider(map.collide, map);
    yield;
    yield* col.dress(map.visual);
    yield;
    const next = { def, theme, sun, map, col, sunAt: p => (col.ray(p, sun, 90) ? 0 : 1) };
    next.space = { ...(yield* Space.measure(col.geo, map.bounds)), ...(yield* Space.cover(col, map.bounds)) };
    how.at = 0.35;
    next.group = new THREE.Group();
    yield* this.build(next);
    next.group.add(this.outline(next));
    how.at = 0.45;
    yield;
    next.flora = yield* Flora.parts(next);
    how.at = 0.65;
    return next;
  }
  /** Swaps geometry, light and sky in place; the collider object stays the same so nobody holds a stale one. */
  enter({ def, theme: T, sun, map, col, space, group, flora, low }) {
    const { scene } = this;
    Object.assign(this, { id: def.id, def, theme: T, map, flora });
    this.col.take(col);
    this.space.use(space);
    this.sun.copy(sun);
    if (this.group) {
      scene.remove(this.group);
      this.group.traverse(o => o.geometry?.dispose());
    }
    this.group = group;
    scene.add(group);
    this.backdrop.apply(T);
    this.banU.value.setRGB(...T.bannerCol);
    this.surf.apply(T);
    // one for all maps: it brings shaders of its own
    const pm = (this.pm ||= new THREE.PMREMGenerator(this.gl)),
      old = this.envRT;
    this.envRT = pm.fromScene(this.backdrop.env, 0.02);
    this.env = scene.environment = this.envRT.texture;
    old?.dispose();
    scene.fog.color.setRGB(...T.fog.col);
    scene.fog.density = T.fog.density;
    this.shine(T.sunCol, map.bounds);
    flora.root(this);
    this.drift.load(T.drift);
    this.banners(map.banners);
    this.pads();
    this.shade.set(group, low);
  }
  /** sunlight, with a shadow area that just covers the map */
  shine(S, bounds) {
    const L = this.light,
      mx = Math.max(...S),
      c = L.shadow.camera,
      e = Math.hypot(bounds.x, bounds.z) * 0.5 + 17,
      // on a large map that is too little: the corners of its box as the light sees them
      side = V(0, 1, 0).cross(this.sun).normalize(),
      over = V().crossVectors(this.sun, side),
      reach = v => bounds.x * Math.abs(v.x) + bounds.z * Math.abs(v.z) + 10 * Math.abs(v.y) + 1,
      [w, h] = [Math.max(e, reach(side)), Math.max(e * 0.87, reach(over))];
    L.color.setRGB(S[0] / mx, S[1] / mx, S[2] / mx);
    L.intensity = mx * SUN * Math.PI;
    L.position.copy(this.sun).multiplyScalar(75);
    c.left = -w;
    c.right = w;
    c.top = h;
    c.bottom = -h;
    c.updateProjectionMatrix();
  }
  /** one mesh per material, with texture coordinates and the baked light */
  *build(next) {
    const { def, theme, group } = next,
      { visual, lying } = next.map,
      bytes = lightBytes(LIGHT[def.id]);
    let off = 0,
      total = 0;
    next.low = 0;
    for (const m of MATS) total += visual[m]?.attributes.position.count || 0;
    const baked = total * 3 === bytes.length;
    if (!baked) console.warn('Light bake missing or out of date, run: node bake.mjs ' + def.id);
    yield;
    for (const m of MATS) {
      const g = visual[m];
      if (!g) continue;
      const n = g.attributes.position.count;
      g.setAttribute('gi', new THREE.BufferAttribute(baked ? bytes.subarray(off * 3, (off + n) * 3) : new Uint8Array(n * 3).fill(120), 3, true));
      off += n;
      // after the light: it is stored for the corners as they come out of the map
      boxUv(g, MATERIALS[theme.tex[m]]?.grain && lying.filter(q => q[0] === m));
      g.computeBoundingBox();
      next.low = Math.min(next.low, g.boundingBox.min.y);
      const mesh = new THREE.Mesh(g, this.mats[m]);
      mesh.receiveShadow = !LIGHTS[m];
      mesh.castShadow = !LIGHTS[m] && m !== 'rock' && !isClear(theme, m);
      // front faces cast it too: with back faces alone a thin line of sun runs along the ceiling of every room
      mesh.material.shadowSide = THREE.DoubleSide;
      mesh.matrixAutoUpdate = false;
      group.add(mesh);
      yield;
    }
  }
  /**
   * Everything solid once more, in a single piece and without colours, drawn first: afterwards each pixel is only worked out for the wall one sees
   * and not for the ones behind it. It lies a hair further back, so that it never hides the surface it belongs to.
   */
  outline({ theme, map: { visual } }) {
    const g = mergeGeometries(
      MATS.filter(m => visual[m] && !isClear(theme, m)).map(m =>
        new THREE.BufferGeometry().setAttribute('position', visual[m].attributes.position).setIndex(visual[m].index)
      )
    );
    this.blank ||= new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2, fog: false });
    const mesh = new THREE.Mesh(g, this.blank);
    mesh.renderOrder = -10;
    mesh.matrixAutoUpdate = false;
    return mesh;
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
  /** one of every material that some map has, for stock.js */
  samples() {
    const { surf, backdrop, drift } = this,
      { white, light } = (this.padParts ||= this.buildPad());
    return [...Object.values(this.mats), ...surf.samples(), ...backdrop.samples(), drift.sample, (this.banM ||= this.bannerMat()), white, light];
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
        base = P.base.clone(),
        beam = new THREE.Mesh(P.beam, P.light),
        arrow = new THREE.Group();
      g.position.copy(p.a);
      base.traverse(o => o.isMesh && ([o.castShadow, o.receiveShadow] = [false, true]));
      beam.position.y = 1;
      arrow.add(flat(new THREE.Mesh(P.arrow, P.white)));
      arrow.rotation.y = Math.atan2(p.a.x - p.b.x, p.a.z - p.b.z);
      g.add(base, beam, arrow);
      this.group.add(g);
    }
  }
  buildPad() {
    const white = glowMat(1.9, 2.1, 2.4),
      arrow = new THREE.Shape(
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
      base: padMesh(white),
      beam: new THREE.CylinderGeometry(0.85, 0.72, 1.7, 40, 1, true),
      arrow: new THREE.ShapeGeometry(arrow),
      white,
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
  /** something stands on the map for a while that was not built with it, see plinths.js; null: it is gone */
  stand(stand) {
    this.space.put(stand);
    this.flora.part(stand);
  }
  sunAt(p) {
    return this.col.ray(p, this.sun, 90) ? 0 : 1;
  }
  /** what the ground under these feet is made of */
  ground(p) {
    if (this.col.depth(p) > 0.06) return 'water';
    const h = this.col.ray(V(p.x, p.y + 0.3, p.z), DOWN, 1.2);
    return h ? surfaceOf(this.theme, h.mat) : 'stone';
  }
  /** this place, or the surface of the water above it: for things that float */
  afloat(p) {
    return p.clone().setY(p.y + this.col.depth(p));
  }
  update(dt) {
    this.time.value += dt;
  }
  /** right before a picture is taken: what depends on the camera and on who stands where */
  prepare({ camera, quality, final, wanted }) {
    const { lo, hi } = this.theme.grade;
    final.grade(lo, hi);
    this.shade.all = !!wanted;
    this.space.stand(this.scene, camera.position);
    this.flora.show(camera, quality, this.surf.shared.sown.value);
    this.drift.follow(camera, this.light.shadow.map?.texture, quality);
  }
}
