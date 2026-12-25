// How a soldier carries each weapon. Lengths in metres, angles in radians, x to the right, y up from the collar bone's base.

/**
 * butt    from the grip back to the point that rests against the shoulder; for the revolver the length of the arms
 * x, y, z that point on the body; the weapon turns around it when looking up and down
 * blade   how far the body turns sideways behind the weapon
 * dip     how far the muzzle sinks while nobody is being shot at, `drop` by how much the whole weapon
 * meet    how far the weapon may leave that point to come up to the eye behind the sight, see poseHead(). The neck does not do it
 * L       shifts the supporting hand [right, up, forward], for arms that are shorter than the view model's
 * run     place and angles [x, y, z, pitch, yaw, roll] while sprinting, `rest` the same while standing around in the menu,
 * lay     how the supporting hand lies around the weapon then: turned [around the barrel, across it], in radians. Behind the sight
 *         the palm looks up, and an arm that hangs down would have to twist for that. `steep` the same with the muzzle straight down
 * work    the same while reloading
 *         (for one hand only the angles count: it swings with the arms)
 * one     the same while the other hand is busy with something else
 * low     the same while nobody is being attacked, for what is not aimed
 * free    one hand is enough: where the other fist waits while something is going on
 */
const LONG = {
  x: 0.052,
  y: 0.375,
  z: -0.075,
  blade: 0.38,
  dip: 0.2,
  drop: 0.055,
  meet: 0.08,
  L: [0, 0.008, 0],
  run: [0.12, 0.17, -0.3, 0.42, 0.98, -0.12],
  rest: [0.089, 0.047, -0.313, 0.59, 0.592, 0.068],
  lay: [-0.28, -0.07],
  steep: [-0.75, 0.3],
  work: [0.08, 0.24, -0.3, 0.2, 0.26, 0.12],
  one: [0.19, 0.15, -0.22, -0.32, 0.02, -0.16]
};
/** a post to hold on to: the hand stays around it as it is */
const POST = { lay: [0, 0], steep: [0, 0] };
const HOLDS = {
  m4: { butt: 0.262, ...POST },
  mp5: { butt: 0.256, blade: 0.42 },
  ak: { butt: 0.318 },
  m16: { butt: 0.308, L: [0, 0.008, -0.03] },
  r870: { butt: 0.318, L: [0, 0.008, -0.08] },
  awm: { butt: 0.345, L: [0, 0.008, -0.06], run: [0.13, 0.15, -0.28, 0.5, 0.95, -0.12] },
  m79: { butt: 0.288, blade: 0.36 },
  fusion: { butt: 0.258 },
  beam: { butt: 0.28 },
  vector: { butt: 0.303, blade: 0.34, ...POST },
  fal: { butt: 0.316, L: [0, 0.008, -0.03] },
  m249: { butt: 0.288, blade: 0.42, dip: 0.16, L: [0, 0.008, -0.03] },
  lever: { butt: 0.305, blade: 0.42 },
  aa12: { butt: 0.301, blade: 0.36, L: [0, 0.008, -0.03] },
  python: {
    ...POST,
    butt: 0.47,
    x: 0.05,
    y: 0.4,
    z: 0,
    blade: 0.06,
    dip: 0.42,
    drop: 0.07,
    run: [0, 0, 0, 0, 0.3, 0.1],
    rest: [0.04, 0.02, -0.29, -0.75, 0.18, 0],
    work: [0.05, 0.27, -0.36, 0.1, 0.1, 0],
    one: [0.18, 0.12, -0.3, -0.25, 0.05, 0]
  },
  knife: {
    butt: 0.36,
    x: 0.17,
    y: 0.3,
    z: 0,
    gy: 0.3,
    blade: 0.3,
    dip: 0.05,
    drop: 0.03,
    free: [-0.05, 0.23, -0.31],
    low: [0.21, 0.12, -0.27, -0.95, 0.4, 0.15],
    run: [0, 0, 0, -0.9, 0.3, 0.1],
    rest: [0.27, -0.06, -0.16, -0.75, 0.1, 0.1],
    work: [0.08, 0.32, -0.36, 0, 0.1, 0],
    one: null
  },
  rpg: {
    butt: 0.23,
    x: 0.2,
    y: 0.492,
    z: 0.0,
    gy: 0.409,
    blade: 0.3,
    dip: -0.06,
    drop: 0,
    meet: 0.04,
    L: [0, 0.008, 0.02],
    run: [0.19, 0.41, -0.22, 0.06, 0.06, 0],
    rest: [0.11, 0.121, -0.252, 0.366, 0.581, -0.023],
    lay: [-0.11, 0.3],
    steep: [0, 0],
    work: [0.15, 0.27, -0.13, 0.22, 0.16, 0],
    one: null
  }
};
/** height of the eye above the base of the chest when it is down behind the sight */
const EYE = 0.542;
const ready = {};
/** the hold of a weapon, with everything filled in */
export function holdOf(id, model) {
  return (ready[id] ||= { ...LONG, gy: EYE - model.sight.y, ...HOLDS[id] });
}
