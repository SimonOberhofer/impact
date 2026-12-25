// node test/grass.mjs [map id ...]   no grass comes up through a path, a slab or anything else that is drawn on top of the ground. Without a browser
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Flora } from '../src/flora.js';
import { buildMap } from '../src/mapkit.js';
import { Collider } from '../src/physics.js';
import { MAPS } from '../src/maps/index.js';
import { MATERIALS, MATS, themeOf } from '../src/theme.js';
import { V, finish } from '../src/util.js';
const only = process.argv.slice(2),
  DOWN = V(0, -1, 0);
let bad = 0;
for (const def of MAPS.filter(m => !only.length || only.includes(m.id))) {
  const theme = themeOf(def),
    grows = slot => MATERIALS[theme.tex[slot]]?.grows;
  if (!MATS.some(m => grows(m) === 'blades')) continue;
  const map = buildMap(def),
    col = finish(new Collider(map.collide, map).dress(map.visual)),
    // everything drawn that is neither grass nor a crown
    above = Object.entries(map.visual)
      .filter(([slot]) => !grows(slot) && slot !== 'water')
      .map(([slot, g]) => {
        const c = new THREE.BufferGeometry();
        c.setAttribute('position', g.attributes.position);
        c.setIndex(g.index);
        const flat = c.toNonIndexed();
        flat.setAttribute('mat', new THREE.Float32BufferAttribute(new Float32Array(flat.attributes.position.count).fill(MATS.indexOf(slot)), 1));
        return flat;
      }),
    drawn = new Collider(mergeGeometries(above));
  for (const g of Object.values(map.visual))
    g.setAttribute('gi', new THREE.BufferAttribute(new Uint8Array(g.attributes.position.count * 3), 3, true));
  const sown = Flora.parts({ theme, map, col });
  let step = sown.next();
  while (!step.done) step = sown.next();
  let all = 0;
  const under = {};
  for (const { mesh, sort } of step.value.plots) {
    if (sort !== 'blades') continue;
    const root = mesh.geometry.attributes.root;
    for (let i = 0; i < root.count; i++) {
      all++;
      const p = V().fromBufferAttribute(root, i),
        h = drawn.ray(p.setY(p.y + 0.25), DOWN, 0.247);
      // its upper side; a tuft inside something tall is seen by nobody
      if (h && !h.back && h.normal.y > 0.3) under[MATS[h.mat]] = (under[MATS[h.mat]] || 0) + 1;
    }
  }
  const n = Object.values(under).reduce((a, b) => a + b, 0),
    wrong = n > all * 0.002;
  bad += wrong;
  console.log(wrong ? 'FAIL' : 'ok  ', def.name.padEnd(11), `${n} of ${all} tufts come up through something`, n ? JSON.stringify(under) : '');
}
process.exit(bad ? 1 : 0);
