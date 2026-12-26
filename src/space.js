// What the light on a map needs to know about the space around a point: how far it is to the next wall (contact shadows, foam at the banks
// of water) and whether there is a roof above. Worked out when a map is loaded, from the shape people bump into.
import * as THREE from 'three';
import { V, clamp } from './util.js';

/** size of a cell of the volume and the distance up to which it knows its way, in metres */
const CELL = 0.3,
  REACH = 1.3,
  /** lowest and highest place worth knowing */
  LOW = -6,
  HIGH = 15,
  /** size of a cell of the map of roofs */
  TILE = 0.5,
  /** how many figures get a shadow where they stand */
  FEET = 8;

/** for every shader that wants to ask: `near(p)` is the distance to the next surface, at most 1.3 m; `shut(p, n)` how much of the sky around it is missing */
export const SPACE = `
uniform sampler3D sdf; uniform vec3 sLo,sSize; uniform vec4 feet[${FEET}];
float near(vec3 p){return texture(sdf,(p-sLo)/sSize).r*${REACH.toFixed(2)};}
float shut(vec3 p,vec3 n){
 float o=max(0.,.27-near(p+n*.3))*.95+max(0.,.52-near(p+n*.6))*.5+max(0.,.95-near(p+n*1.1))*.24;
 if(n.y>.5)for(int i=0;i<${FEET};i++){vec4 f=feet[i];if(f.w<=0.)break;vec3 q=p-f.xyz;float h=abs(q.y);if(h<.6){float r=length(q.xz)/f.w;o+=.5*(1.-h/.6)*exp(-r*r*2.6);}}
 return clamp(o,0.,.8);}`;

export class Space {
  constructor() {
    const roof = new THREE.DataTexture(new Uint16Array(1), 1, 1, THREE.RedFormat, THREE.HalfFloatType);
    this.under = []; // what put() has written over: [cell, what it was]
    this.u = {
      sdf: { value: null },
      sLo: { value: V() },
      sSize: { value: V(1, 1, 1) },
      feet: { value: Array.from({ length: FEET }, () => new THREE.Vector4()) },
      roof: { value: roof },
      roofBox: { value: new THREE.Vector4(0, 0, 1, 1) }
    };
  }
  /** the next map: what measure() and cover() have found out about it */
  use({ sdf, lo, size, roof, box }) {
    const { u } = this;
    u.sdf.value?.dispose();
    u.sdf.value = sdf;
    this.under = [];
    u.sLo.value.copy(lo);
    u.sSize.value.copy(size);
    u.roof.value.dispose();
    u.roof.value = roof;
    u.roofBox.value.copy(box);
  }
  /** distance to the next triangle in every cell; only cells within reach of a triangle are touched */
  static *measure(geo, bounds) {
    geo.computeBoundingBox();
    const B = geo.boundingBox,
      lo = V(-bounds.x - 4, Math.max(LOW, B.min.y - 0.6), -bounds.z - 4),
      hi = V(bounds.x + 4, Math.min(HIGH, B.max.y + 1.6), bounds.z + 4),
      n = [hi.x - lo.x, hi.y - lo.y, hi.z - lo.z].map(L => Math.ceil(L / CELL)),
      [nx, ny, nz] = n,
      far = new Float32Array(nx * ny * nz).fill(REACH * REACH),
      P = geo.attributes.position.array,
      L = [lo.x + CELL / 2, lo.y + CELL / 2, lo.z + CELL / 2],
      from = [0, 0, 0],
      to = [0, 0, 0];
    for (let t = 0, cells = 0; t < P.length; t += 9) {
      const ax = P[t],
        ay = P[t + 1],
        az = P[t + 2],
        ux = P[t + 3] - ax,
        uy = P[t + 4] - ay,
        uz = P[t + 5] - az,
        vx = P[t + 6] - ax,
        vy = P[t + 7] - ay,
        vz = P[t + 8] - az;
      let mx = uy * vz - uz * vy,
        my = uz * vx - ux * vz,
        mz = ux * vy - uy * vx;
      const area = Math.hypot(mx, my, mz);
      if (area < 1e-6) continue;
      mx /= area;
      my /= area;
      mz /= area;
      let out = false;
      for (let k = 0; k < 3; k++) {
        const a = P[t + k],
          b = P[t + 3 + k],
          c = P[t + 6 + k];
        from[k] = Math.max(0, Math.ceil((Math.min(a, b, c) - REACH - L[k]) / CELL));
        to[k] = Math.min(n[k] - 1, Math.floor((Math.max(a, b, c) + REACH - L[k]) / CELL));
        if (from[k] > to[k]) out = true;
      }
      if (out) continue;
      cells += (to[0] - from[0] + 1) * (to[1] - from[1] + 1) * (to[2] - from[2] + 1);
      if (cells > 2e4) yield (cells = 0);
      const uu = ux * ux + uy * uy + uz * uz,
        vv = vx * vx + vy * vy + vz * vz,
        uv = ux * vx + uy * vy + uz * vz,
        den = 1 / (uu * vv - uv * uv),
        wx = vx - ux,
        wy = vy - uy,
        wz = vz - uz,
        ww = wx * wx + wy * wy + wz * wz;
      for (let z = from[2]; z <= to[2]; z++)
        for (let y = from[1]; y <= to[1]; y++) {
          const qy = L[1] + y * CELL - ay,
            qz = L[2] + z * CELL - az;
          let i = (z * ny + y) * nx + from[0];
          for (let x = from[0]; x <= to[0]; x++, i++) {
            const qx = L[0] + x * CELL - ax,
              h = qx * mx + qy * my + qz * mz,
              hh = h * h;
            if (hh >= far[i]) continue;
            const qu = qx * ux + qy * uy + qz * uz,
              qv = qx * vx + qy * vy + qz * vz,
              s = (qu * vv - qv * uv) * den,
              r = (qv * uu - qu * uv) * den;
            let d = hh;
            if (s < 0 || r < 0 || s + r > 1) {
              // beside the triangle: the closest of its three edges
              const qq = qx * qx + qy * qy + qz * qz,
                e = clamp(qu / uu, 0, 1),
                f = clamp(qv / vv, 0, 1),
                g = clamp((qu * -1 + qv + uu - uv) / ww, 0, 1),
                kx = qx - ux - wx * g,
                ky = qy - uy - wy * g,
                kz = qz - uz - wz * g;
              d = Math.min(qq - 2 * e * qu + e * e * uu, qq - 2 * f * qv + f * f * vv, kx * kx + ky * ky + kz * kz);
            }
            if (d < far[i]) far[i] = d;
          }
        }
    }
    const data = new Uint8Array(far.length);
    for (let z = 0, i = 0; z < nz; z++) {
      yield;
      for (let y = 0; y < ny; y++)
        for (let x = 0; x < nx; x++, i++) {
          // beyond its edges the volume goes on with the last cell, and out there everything is free
          const edge = !x || !y || !z || x === nx - 1 || y === ny - 1 || z === nz - 1;
          data[i] = edge ? 255 : (Math.sqrt(Math.max(0, far[i])) / REACH) * 255;
        }
    }
    const tex = new THREE.Data3DTexture(data, nx, ny, nz);
    tex.format = THREE.RedFormat;
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    return { sdf: tex, lo, size: V(nx, ny, nz).multiplyScalar(CELL) };
  }
  /** height of the highest thing at every place: snow and leaves end there instead of falling through a roof */
  static *cover(col, bounds) {
    const X = bounds.x + 4,
      Z = bounds.z + 4,
      w = Math.ceil((2 * X) / TILE),
      h = Math.ceil((2 * Z) / TILE),
      data = new Uint16Array(w * h),
      o = V(),
      down = V(0, -1, 0);
    for (let j = 0; j < h; j++) {
      yield;
      for (let i = 0; i < w; i++) {
        const hit = col.ray(o.set((i + 0.5) * TILE - X, 40, (j + 0.5) * TILE - Z), down, 80);
        data[j * w + i] = THREE.DataUtils.toHalfFloat(hit ? hit.point.y : -40);
      }
    }
    const tex = new THREE.DataTexture(data, w, h, THREE.RedFormat, THREE.HalfFloatType);
    tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    return { roof: tex, box: new THREE.Vector4(-X, -Z, w * TILE, h * TILE) };
  }
  /** Something new stands on the map, and corners and the ground around it get their shade. at, home: from its space to the world and back, solids: boxes in there. null: it is gone */
  put(stand) {
    const { sdf, sLo, sSize } = this.u,
      cells = sdf.value.image.data;
    for (const [i, was] of this.under.splice(0)) cells[i] = was;
    sdf.value.needsUpdate = true;
    if (!stand) return;
    const n = ['x', 'y', 'z'].map(k => Math.round(sSize.value[k] / CELL)),
      around = new THREE.Box3(),
      p = V();
    for (const b of stand.solids) around.union(b.clone().applyMatrix4(stand.at));
    around.expandByScalar(REACH);
    const [from, to] = [around.min, around.max].map((q, k) =>
      q
        .clone()
        .sub(sLo.value)
        .divideScalar(CELL)
        .toArray()
        .map((c, a) => clamp(Math.round(c) - k, 1, n[a] - 2))
    );
    for (let z = from[2]; z <= to[2]; z++)
      for (let y = from[1]; y <= to[1]; y++)
        for (let x = from[0]; x <= to[0]; x++) {
          p.set(x + 0.5, y + 0.5, z + 0.5)
            .multiplyScalar(CELL)
            .add(sLo.value)
            .applyMatrix4(stand.home);
          const far = (Math.min(REACH, ...stand.solids.map(b => b.distanceToPoint(p))) / REACH) * 255,
            i = (z * n[1] + y) * n[0] + x;
          if (far >= cells[i]) continue;
          this.under.push([i, cells[i]]);
          cells[i] = far;
        }
  }
  /** everything in the scene that stands on something says so with `userData.stands`, the size of its shadow */
  stand(scene, eye) {
    const F = this.u.feet.value,
      all = scene.children.filter(o => o.visible && o.userData.stands);
    if (all.length > FEET) all.sort((a, b) => a.position.distanceToSquared(eye) - b.position.distanceToSquared(eye));
    for (let i = 0; i < FEET; i++) {
      const o = all[i];
      if (o) F[i].set(o.position.x, o.position.y, o.position.z, o.userData.stands);
      else F[i].w = 0;
    }
  }
}
