// Where soldiers stand for the camera: in the lobby and on the podium. Level ground with nothing in front of them, and behind them the
// view of the map that its picture shows (`view`), only from down there.
import { V, clamp, finish } from './util.js';

const UP = V(0, 1, 0),
  DOWN = V(0, -1, 0),
  /** height of the camera and of the eyes */
  LENS = 1.35,
  /** a map without such a place at all: what stands in for a missing condition */
  POOR = 40,
  /** the most that everything that needs a look around can add */
  REST = 56,
  /** a look around the picture from the camera, [to the side, up] per metre ahead; how much of it may end on something close, and what all of it costs */
  FAN = [-0.9, -0.6, -0.3, 0, 0.3, 0.6].flatMap(x => [-0.15, 0.08, 0.3].map(y => [x, y])),
  FRAME = 0.12,
  CROWDED = 60;
/** the soldiers of the menu: places [to the side, back], best ones first, and how far away the camera is on each page */
export const LINEUP = {
  places: [
    [0, 0],
    [-1, 0.45],
    [1, 0.45],
    [-0.5, 1.5],
    [0.55, 1.5],
    [-1.6, 1.7],
    [1.65, 1.7],
    [0, 2.5]
  ],
  eyes: { home: 3.7, loadout: 5.2, lobby: 5.6 }
};
/** the best three on their blocks, first to third; the camera goes round to each side by `arc` */
export const WINNERS = {
  places: [
    [0, 0],
    [-1.3, 0.3],
    [1.3, 0.3]
  ],
  far: 5.7,
  arc: 0.2,
  /** half the width and depth each of them needs: nothing hangs over an edge */
  room: [0.62, 0.52]
};
/** turned against the view of the map, radians */
const TURNS = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.35, -1.35];

/**
 * places: [to the side, back] of everybody who needs level ground and must be in the picture, far: metres to the camera,
 * near: the same where it comes closer, room: half the width and depth that has to be level around each place, arc: how far the camera goes round to both sides. Returns { feet, f: from the soldiers to the camera, r: to the right of the picture }
 */
export const findSpot = (...a) => finish(search(...a));
function* search(world, nav, { places, far, near = far, arc = 0, room }) {
  const { map, def, col, sun } = world,
    free = (o, d, max) => col.ray(o, d, max)?.dist ?? max,
    [eye, to] = def.view.map(p => V(...p)),
    way = to.clone().sub(eye).setY(0).normalize(),
    light = sun.clone().setY(0).normalize(),
    from = [...map.spawns.map(s => s.p), ...nav.good.filter(n => (n.x + n.z) % 2 === 0).map(n => V(n.x, n.y, n.z))];
  let best = null,
    most = -Infinity;
  for (const p of from) {
    yield;
    const g = col.ray(V(p.x, p.y + 0.5, p.z), V(0, -1, 0), 3);
    if (!g || col.depth(g.point) > 0 || free(g.point.clone().setY(g.point.y + 0.3), UP, 2.6) < 2.6) continue;
    const feet = g.point,
      head = V(feet.x, feet.y + LENS, feet.z),
      lit = 4 * world.sunAt(feet) + 0.4 * clamp(feet.y, 0, 6);
    for (const turn of TURNS) {
      const look = way.clone().applyAxisAngle(UP, turn),
        f = look.clone().negate();
      // what costs nothing first: a place that cannot win any more is not looked at any closer
      let score = lit + 14 * Math.cos(turn) + 3 * f.dot(light);
      if (score + REST < most) continue;
      const ways = [0, ...(arc ? [arc, -arc] : [])].map(a => f.clone().applyAxisAngle(UP, a));
      if (ways.some(d => free(head, d, far + 0.8) < far + 0.7)) continue;
      const r = V().crossVectors(UP, f),
        // where the camera gets to: straight in front and at both ends of its way
        lenses = ways.map(d => head.clone().addScaledVector(d, far + 0.3)),
        lens = lenses[0],
        mark = to
          .clone()
          .setY(to.y + 1.5)
          .sub(lens),
        off = mark.length(),
        shown = off > far + 3 && free(lens, mark.normalize(), off) > off * 0.75 ? clamp(mark.dot(look), 0, 1) : 0;
      // how deep the picture is behind them, and how much of it is map and not sky
      score += 16 * shown * shown + [-0.35, 0, 0.35].reduce((s, a) => s + free(head, look.clone().applyAxisAngle(UP, a), 30), 0) / 5;
      score += 2 * Math.min(free(head, r, 3), free(head, r.clone().negate(), 3));
      if (score + 16 < most) continue;
      score += 4 * [-0.4, -0.15, 0.15, 0.4].filter(a => col.ray(lens, look.clone().applyAxisAngle(UP, a).setY(0.06).normalize(), 90)).length;
      if (score < most) continue;
      // a beam or a wall right in front of the camera hides the picture, even if it leaves the soldiers free
      const eyes = near < far ? [...lenses, head.clone().addScaledVector(f, near)] : lenses,
        shut = eyes.flatMap(o =>
          FAN.filter(([x, y]) => {
            const reach = o.distanceTo(head) * 0.85,
              d = look.clone().addScaledVector(r, x).addScaledVector(UP, y).normalize();
            return free(o, d, reach) < reach;
          })
        ).length;
      score -= CROWDED * Math.max(0, shut / (eyes.length * FAN.length) - FRAME);
      if (score < most) continue;
      const good = places.filter(([x, z]) => {
        const o = head.clone().addScaledVector(r, x).addScaledVector(f, -z),
          h = col.ray(o, DOWN, LENS + 0.4);
        // also past a railing: the head, the hips and the shins
        return (
          h &&
          Math.abs(h.point.y - feet.y) < 0.12 &&
          (!room ||
            [-1, 1].every(i =>
              [-1, 1].every(j => {
                const c = col.ray(
                  o
                    .clone()
                    .addScaledVector(r, i * room[0])
                    .addScaledVector(f, j * room[1]),
                  DOWN,
                  LENS + 0.4
                );
                return c && Math.abs(c.point.y - feet.y) < 0.12;
              })
            )) &&
          lenses.every(l =>
            [0, 0.3, 0.55, 0.8, 1.1].every(down => {
              const a = o.clone().setY(o.y - down),
                b = l
                  .clone()
                  .setY(l.y - 0.2)
                  .sub(a),
                d = b.length();
              return free(a, b.normalize(), d) > d - 0.1;
            })
          )
        );
      }).length;
      score += (good - places.length) * (POOR / places.length);
      if (score > most) {
        most = score;
        best = { feet, f, r };
      }
    }
  }
  return best;
}
/** both places on a map: `lineup` for the menu, `winners` for the podium. Worked out with the map, later it would be a hitch */
export function* spots(world, nav) {
  for (const s of world.map.spawns) if (!nav.looks.has(s)) yield* nav.looking(s); // where a life begins one has to know at once where to look
  const { def, col } = world,
    [at, behind] = (def.podium || []).map(p => V(...p)), // where the map says so itself: on this spot, with that in the back
    g = at && col.ray(at, V(0, -1, 0), 4),
    f = g && at.sub(behind).setY(0).normalize(),
    { places, eyes } = LINEUP;
  return {
    lineup: yield* search(world, nav, { places, far: eyes.lobby, near: eyes.home }),
    winners: g ? { feet: g.point, f, r: V().crossVectors(UP, f) } : yield* search(world, nav, WINNERS)
  };
}
