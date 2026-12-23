// node test/geometry.mjs   finds broken normals, which turn into black or blinking pixels on some graphics cards
import * as THREE from 'three';
import { MODELS } from '../src/weapons/models.js';
import { buildHand } from '../src/weapons/hands.js';
import { geos } from '../src/avatar/body.js';
import { MAPS } from '../src/maps/index.js';
import { buildMap } from '../src/mapkit.js';
let bad = 0;
const check = (name, g) => {
  const n = g.attributes.normal,
    p = g.attributes.position;
  let z = 0;
  for (let i = 0; i < n.count; i++) {
    const l = Math.hypot(n.getX(i), n.getY(i), n.getZ(i));
    if (!(l > 0.5) || !Number.isFinite(p.getX(i) + p.getY(i) + p.getZ(i))) z++;
  }
  if (z) (bad++, console.log('FAIL', name, z, 'of', n.count));
};
const walk = (name, o) => o.traverse(m => m.isMesh && check(name + ' ' + (m.parent?.name || ''), m.geometry));
for (const id in MODELS) walk(id, MODELS[id]().group);
walk('hand', buildHand(false));
walk('hand left', buildHand(true));
for (const far of [false, true])
  for (const [n, L] of Object.entries(geos(far))) for (const [m, g] of Object.entries(L)) check('soldier ' + n + ' ' + m, g);
for (const m of MAPS) for (const [k, g] of Object.entries(buildMap(m).visual)) check(m.id + ' ' + k, g);
console.log(bad ? bad + ' parts with broken normals' : 'all normals fine');
process.exit(bad ? 1 : 0);
