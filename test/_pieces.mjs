// Every piece a map is built from, with its shape, the building block it belongs to and the line of the map that placed it.
import * as THREE from 'three';
import { makeKit } from '../src/mapkit.js';
import { V } from '../src/util.js';

const Y = V(0, 1, 0);
export const mapIds = async () =>
  (await import('fs')).readdirSync(new URL('../src/maps', import.meta.url)).flatMap(f => f.match(/^(.+)\.bake\.js$/)?.[1] ?? []);
export const loadMap = async id => (await import(`../src/maps/${id}.js`)).default;

/** who called the kit: the outermost function of parts.js, or null, and the line in the map */
const caller = id => {
  let part = null,
    call = '';
  for (const l of new Error().stack.split('\n').slice(3)) {
    if (l.includes('/parts.js')) part = l.match(/at (\w+)/)?.[1] ?? part;
    else if (l.includes(`/${id}.js`)) call += (call && '<') + l.match(/:(\d+):\d+\)?$/)?.[1];
  }
  return { part, call };
};
/**
 * pieces: { part, at, mat, solid, twin, c, h: half size, ax: its three axes, lo, hi, round, rough: only its bounds are known }, a repeated piece twice.
 * flights: the stairs and ramps { from, to, w, at }
 */
export function piecesOf(id, def) {
  Error.stackTraceLimit = 30;
  const kit = makeKit(def.detail),
    pieces = [],
    flights = [];
  let n = 0;
  const note = (c, h, q, mat, o = {}, round = false, rough = false) => {
    const from = caller(id);
    for (let twin = 0; twin < (o.sym === false ? 1 : 2); twin++) {
      if (o.only === 1 - twin) continue;
      const turn = new THREE.Quaternion().setFromAxisAngle(Y, twin * Math.PI),
        ax = [V(1), V(0, 1), V(0, 0, 1)].map(a => a.applyQuaternion(q).applyQuaternion(turn)),
        m = c.clone().applyQuaternion(turn),
        ext = [0, 1, 2].map(k => ax.reduce((s, a, i) => s + Math.abs(a.getComponent(k)) * h[i], 0)),
        p = m.toArray();
      pieces.push({
        ...from,
        n: n++,
        mat: (twin && def.twin?.[mat]) || mat,
        solid: o.solid !== false,
        twin,
        c: m,
        h,
        ax,
        round,
        rough,
        lo: p.map((v, i) => v - ext[i]),
        hi: p.map((v, i) => v + ext[i])
      });
    }
  };
  const turned = o => new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')),
    none = new THREE.Quaternion(),
    box = (x, y, z, w, h, d, mat, o = {}) => note(V(x, y + h / 2, z), [w / 2, h / 2, d / 2], turned(o), mat, o);
  const info = def.build({
    ...kit,
    box,
    add: (g, mat, o) => {
      g.computeBoundingBox();
      const b = g.boundingBox;
      note(b.getCenter(V()), b.getSize(V()).multiplyScalar(0.5).toArray(), none, mat, o, true, true);
    },
    glow: (x, y, z, w, h, d, { mat = 'glow', ...o } = {}) => box(x, y, z, w, h, d, mat, { solid: false, ...o }),
    cyl: (x, y, z, r0, r1, h, _, mat, o = {}) => note(V(x, y + h / 2, z), [Math.max(r0, r1), h / 2, Math.max(r0, r1)], turned(o), mat, o, true),
    ramp: (x0, z0, y0, x1, z1, y1, w, mat, o = {}) => {
      for (const s of o.sym === false || o.only === 0 ? [1] : o.only ? [-1] : [1, -1])
        flights.push({ ...caller(id), from: V(s * x0, y0, s * z0), to: V(s * x1, y1, s * z1), w, o, twin: s < 0 });
    }
  });
  return { pieces, flights, info };
}
/** is this point inside the piece, by at least `by` metres? */
export const inside = (p, q, by = 0) => {
  const d = V().subVectors(q, p.c);
  return p.ax.every((a, i) => Math.abs(d.dot(a)) <= p.h[i] - by) && (!p.round || Math.hypot(d.dot(p.ax[0]) / p.h[0], d.dot(p.ax[2]) / p.h[2]) <= 1);
};
/** stairs and ramps to walk on; the banks of a pool are wide and short, have stones along them and may end at a wall */
export const isWay = ({ from, to, w }) => w < 2.5 * Math.hypot(to.x - from.x, to.z - from.z);
