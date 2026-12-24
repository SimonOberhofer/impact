// node test/world.mjs <map id> [view | "x,y,z/lookx,looky,lookz" ...]   screenshots to /tmp/w_<id>_<n>.jpg; view: the camera of the map's own picture
import fs from 'fs';
import { studio } from '../pictures.mjs';
import { mapOf } from '../src/maps/index.js';
const id = process.argv[2] || 'citadel',
  views = process.argv.slice(3).map(v => (v === 'view' ? mapOf(id).view : v.split('/').map(q => q.split(',').map(Number))));
if (!views.length)
  views.push(
    [
      [0, 34, 46],
      [0, 0, 0]
    ],
    [
      [-12, 1.7, 9],
      [6, 3, -3]
    ],
    [
      [-16, 1.7, -14],
      [10, 2, -20]
    ],
    [
      [20, 6.1, 19],
      [-8, 1, 2]
    ]
  );
const s = await studio();
for (const [n, v] of views.entries()) fs.writeFileSync(`/tmp/w_${id}_${n}.jpg`, await s.shoot(id, v, 'image/jpeg', 0.82));
await s.close();
