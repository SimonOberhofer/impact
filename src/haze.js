// Clouds of smoke, all of them in one draw call: big soft pieces that turn slowly, with a texture instead of noise worked out per pixel.
// Whoever stands in one sees the fog of the map close in, which costs nothing and hides walls and soldiers alike.
import * as THREE from 'three';
import { V, clamp, lerp, rnd, smooth } from './util.js';

const CLOUDS = 8,
  PIECES = 26,
  /** how thick the fog is in the middle of a cloud */
  DENSE = 0.62,
  /** its brightness there, and how far away the sheet hangs that covers what no fog reaches: the sky and lamps */
  GREY = 0.72,
  SHEET = 4.5;

/** a tuft of smoke: brightness in red, how much it covers in alpha */
function tuft() {
  const S = 128,
    c = document.createElement('canvas'),
    x = c.getContext('2d');
  c.width = c.height = S;
  const data = x.createImageData(S, S),
    P = Array.from({ length: 4096 }, () => Math.random()),
    at = (i, j, n) => P[(((j % n) + n) % n) * 61 + (((i % n) + n) % n)],
    noise = (u, v, n) => {
      const i = Math.floor(u * n),
        j = Math.floor(v * n),
        a = smooth(u * n - i),
        b = smooth(v * n - j);
      return lerp(lerp(at(i, j, n), at(i + 1, j, n), a), lerp(at(i, j + 1, n), at(i + 1, j + 1, n), a), b);
    };
  for (let i = 0; i < S * S; i++) {
    const u = ((i % S) + 0.5) / S,
      v = (Math.floor(i / S) + 0.5) / S,
      q = noise(u, v, 5) * 0.5 + noise(u, v, 11) * 0.3 + noise(u, v, 24) * 0.2,
      r = Math.hypot(u - 0.5, v - 0.5) * 2;
    data.data[i * 4] = data.data[i * 4 + 1] = data.data[i * 4 + 2] = 255 * clamp(0.5 + q * 0.62 - 0.12 * v, 0, 1);
    data.data[i * 4 + 3] = 255 * smooth(clamp((1 - r - q * 0.32 + 0.12) / 0.62, 0, 1));
  }
  x.putImageData(data, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export class Haze {
  constructor(scene, cam, world) {
    Object.assign(this, { scene, cam, world });
    const n = CLOUDS * PIECES + 1,
      g = (this.g = new THREE.InstancedBufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = new Float32Array(n * 4); // place and size
    this.look = new Float32Array(n * 4); // turn, how much it covers, brightness, height above the ground (-9: a plain sheet)
    for (const [k, a] of [
      ['at', this.at],
      ['look', this.look]
    ])
      g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        defines: { GREY },
        uniforms: { map: { value: tuft() }, tint: { value: new THREE.Color(1, 1, 1) } },
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: `attribute vec4 at,look;varying vec2 u;varying vec3 k;varying float h;
      void main(){float plain=step(look.w,-5.),c=cos(look.x),s=sin(look.x);u=mat2(c,s,-s,c)*position.xy*.5+.5;vec4 mv=viewMatrix*vec4(at.xyz,1.);mv.xy+=position.xy*at.w;
      k=vec3(look.y*smoothstep(.5,2.2,-mv.z),look.z*(1.+.16*position.y*(1.-plain)),plain);h=plain+look.w*(1.-plain)+position.y*at.w*viewMatrix[1][1]*(1.-plain);gl_Position=projectionMatrix*mv;}`,
        fragmentShader: `uniform sampler2D map;uniform vec3 tint;varying vec2 u;varying vec3 k;varying float h;
      void main(){vec4 t=mix(texture2D(map,u),vec4(GREY,GREY,GREY,1.),k.z);float a=t.a*k.x*smoothstep(0.,.3,h);if(a<.004)discard;gl_FragColor=vec4(tint*t.r*k.y*a,a);}`
      })
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    this.mesh.visible = false;
    scene.add(this.mesh);
    this.inside = 0;
  }
  /** the pieces of a new cloud z, no further out than the walls around it let them */
  add(z, world) {
    const L = [];
    for (let i = 0; i < PIECES; i++) {
      const a = i * 2.4,
        up = 1 - (1.35 * (i + 0.5)) / PIECES, // more above than below, there is the ground
        d = V(Math.cos(a) * Math.sqrt(1 - up * up), up, Math.sin(a) * Math.sqrt(1 - up * up)),
        r = z.A.r * (i % 3 ? 0.68 : 0.3) * rnd(0.85, 1.1),
        h = world.col.ray(z.c, d, r + 0.7);
      L.push({
        d: d.multiplyScalar(h ? Math.max(0.1, h.dist - 0.7) : r),
        size: rnd(1.7, 2.4),
        turn: rnd(6.28),
        spin: rnd(-0.16, 0.16),
        w: rnd(6.28)
      });
    }
    return { L, lit: 0.5 + 0.5 * world.sunAt(z.c) };
  }
  clear() {
    this.mesh.visible = false;
    this.mist(0);
  }
  update(dt, areas, sizeOf) {
    const clouds = areas.filter(z => z.cloud).slice(-CLOUDS);
    let n = 0,
      deep = 0;
    for (const z of clouds)
      deep = Math.max(
        deep,
        smooth(clamp((sizeOf(z) * 0.95 - this.cam.position.distanceTo(z.c)) / 1.3, 0, 1)) * (1 - smooth(clamp((z.t - z.A.dur + 2) / 2, 0, 1)))
      );
    if (deep > 0) {
      const p = this.cam.getWorldDirection(V()).multiplyScalar(SHEET).add(this.cam.position);
      this.at.set([p.x, p.y, p.z, SHEET * 4], 0);
      this.look.set([0, deep, clouds.at(-1).cloud.lit, -9], 0);
      n++;
    }
    for (const z of clouds) {
      const now = sizeOf(z),
        k = now / z.A.r,
        out = 1 - smooth(clamp((z.t - z.A.dur + 2) / 2, 0, 1));
      for (const q of z.cloud.L) {
        q.turn += q.spin * dt;
        const { x, y, z: c } = q.d,
          w = Math.sin(z.t * 0.5 + q.w) * 0.16;
        this.at.set([z.c.x + x * k + w, z.c.y + y * k + w * 0.5, z.c.z + c * k - w, q.size * (0.35 + 0.65 * k)], n * 4);
        this.look.set([q.turn, 0.9 * out * Math.min(1, z.t * 4), z.cloud.lit * (0.9 + 0.12 * (y / z.A.r)), z.c.y - z.p.y + y * k + w * 0.5], n * 4);
        n++;
      }
    }
    this.mesh.visible = n > 0;
    this.g.instanceCount = n;
    if (n) {
      const f = this.world.theme.fog.col,
        top = Math.max(...f);
      this.mesh.material.uniforms.tint.value.setRGB(...f.map(v => 0.78 * lerp(1, v / top, 0.35)));
      for (const a of ['at', 'look']) this.g.attributes[a].needsUpdate = true;
    }
    this.mist(deep, clouds.at(-1)?.cloud.lit);
  }
  /** the air around the eye: 0 as the map has it, 1 in the middle of a cloud */
  mist(k, lit = 1) {
    if (!k && !this.inside) return;
    this.inside = k;
    const { col, density } = this.world.theme.fog,
      { fog } = this.scene,
      grey = this.mesh.material.uniforms.tint.value;
    fog.density = lerp(density, DENSE, k * k);
    fog.color.setRGB(...col).lerp(grey.clone().multiplyScalar(GREY * lit), k);
    this.world.surf.shared.airCol.value.copy(fog.color);
  }
}
