// node test/spot.mjs [map id ...]   where soldiers stand in the menu and on the podium, on every map: nothing hides them, and no beam or
// wall right in front of the camera fills the picture, and no step of the podium hangs over an edge. Everything that is drawn counts, also what bullets fly through. Without a browser
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildMap } from '../src/mapkit.js';
import { Collider } from '../src/physics.js';
import { MAPS } from '../src/maps/index.js';
import { Nav } from '../src/nav.js';
import { findSpot, LINEUP, spots, WINNERS } from '../src/spot.js';
import { themeOf } from '../src/theme.js';
import { V, finish } from '../src/util.js';
const only = process.argv.slice(2),
  UP = V(0, 1, 0),
  /** half of the picture per metre ahead, and how far aside the soldiers stand (stage.js); the camera of the podium looks straight at them */
  MENU = { tan: 0.36, aside: 0.46, high: 1.42 },
  PODIUM = { tan: 0.47, aside: 0, high: 1.02 };
let bad = 0;
for (const def of MAPS.filter(m => !only.length || only.includes(m.id))) {
  const map = buildMap(def),
    col = new Collider(map.collide, map),
    nav = new Nav(col, map),
    sun = V(...themeOf(def).sun).normalize(),
    world = { map, def, col, sun, sunAt: p => (col.ray(p, sun, 90) ? 0 : 1) },
    drawn = new Collider(
      mergeGeometries(
        Object.values(map.visual).map(g => {
          const c = new THREE.BufferGeometry();
          c.setAttribute('position', g.attributes.position);
          c.setIndex(g.index);
          return c.toNonIndexed();
        })
      )
    ),
    /** [share of the picture that ends on something close, share of the soldiers that cannot be seen] */
    look = ({ feet, f, r }, places, far, { tan, aside, high }) => {
      const eye = feet
          .clone()
          .addScaledVector(f, far)
          .setY(feet.y + high),
        ahead = f
          .clone()
          .negate()
          .applyAxisAngle(UP, Math.atan(aside * tan * (16 / 9))),
        side = V().crossVectors(ahead, UP);
      let close = 0,
        rays = 0,
        hidden = 0,
        parts = 0;
      for (let x = -0.95; x < 1; x += 0.1)
        for (let y = -0.9; y < 1; y += 0.2) {
          const d = ahead
              .clone()
              .addScaledVector(side, x * tan * (16 / 9))
              .addScaledVector(UP, y * tan)
              .normalize(),
            h = drawn.ray(eye, d, far * 0.85);
          rays++;
          if (h && h.normal.y < 0.6) close++; // the ground may be close
        }
      for (const [x, z] of places)
        for (const y of [0.3, 0.8, 1.3, 1.75]) {
          const d = feet
              .clone()
              .addScaledVector(r, x)
              .addScaledVector(f, -z)
              .setY(feet.y + y)
              .sub(eye),
            L = d.length() - 0.3;
          parts++;
          if (drawn.ray(eye, d.normalize(), L)) hidden++;
        }
      return [close / rays, hidden / parts];
    },
    report = [],
    judge = (name, seen, most) => {
      const wrong = seen[0] > most || seen[1] > 0.1;
      bad += wrong;
      report.push(`${wrong ? 'FAIL ' : ''}${name} ${seen.map(v => Math.round(v * 100) + ' %').join(' / ')}`);
    };
  const { places, eyes } = LINEUP,
    menu = findSpot(world, nav, { places, far: eyes.lobby, near: eyes.home });
  for (const [page, far] of Object.entries(eyes)) judge(page, look(menu, page === 'lobby' ? places : places.slice(0, 1), far, MENU), 0.25);
  if (!def.podium) judge('podium', look(findSpot(world, nav, WINNERS), WINNERS.places, WINNERS.far, PODIUM), 0.25);
  // what they stand on goes 20 cm into the ground (plinths.js): no corner of it may hang in the air
  const { feet, f, r } = finish(spots(world, nav)).winners,
    [w, d] = WINNERS.room,
    air = WINNERS.places.some(([x, z]) =>
      [-1, 1].some(i =>
        [-1, 1].some(j => {
          const p = feet
            .clone()
            .addScaledVector(r, x + i * w)
            .addScaledVector(f, j * d - z);
          return !col.ray(p.setY(p.y + 1), V(0, -1, 0), 1.19);
        })
      )
    );
  if (air) report.push('FAIL a step of the podium hangs over an edge');
  bad += air;
  console.log(def.name.padEnd(11), 'close / hidden:', report.join(', '));
}
process.exit(bad ? 1 : 0);
