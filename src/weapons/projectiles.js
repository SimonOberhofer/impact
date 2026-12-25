// Meshes for everything that flies or lies around: grenades, rockets, bombs and ammo boxes.
import * as THREE from 'three';
import { Build } from './builder.js';
import { can, mirror, warhead } from './fittings.js';
import { glowMat } from './materials.js';

const GREEN = [0.5, 3, 1.2];
/** fragmentation grenade with lever and pin */
export const grenadeMesh = () => fragOn(new Build(glowMat(5, 0.6, 0.4))).done({}).group;
/** the same as a part of something else */
export function fragOn(b) {
  b.cyl('olive', 0, -0.064, 0, 0.031, 0.014, { axis: 'y', r2: 0.0405, b: 0.003, seg: 32 })
    .cyl('olive', 0, -0.052, 0, 0.0385, 0.076, { axis: 'y', seg: 32 })
    .cyl('olive', 0, 0.022, 0, 0.0415, 0.022, { axis: 'y', r2: 0.024, b: 0.003, seg: 32 })
    .cyl('dark', 0, -0.0665, 0, 0.0135, 0.004, { axis: 'y', b: 0.001, seg: 6 }); // the plug it was filled through
  for (const y of [-0.05, -0.0255, -0.001]) b.cyl('olive', 0, y, 0, 0.0415, 0.0225, { axis: 'y', b: 0.0022, seg: 32 });
  // the fuze with its lever, which lies over the shoulder on the side of the fingers, and the ring of the pin
  b.cyl('dark', 0, 0.042, 0, 0.0165, 0.018, { axis: 'y', seg: 28 })
    .prof(
      'steel',
      [
        [-0.024, 0.06],
        [-0.026, 0.069],
        [-0.008, 0.08],
        [0.018, 0.08],
        [0.0255, 0.074],
        [0.02, 0.058],
        [-0.01, 0.055]
      ],
      0.021,
      0.002
    ) // prettier-ignore
    .cyl('dark', -0.0125, 0.0675, 0.004, 0.0042, 0.025, { axis: 'x', b: 0.001 })
    .prof(
      'steel',
      [
        [0.012, 0.0805],
        [0.026, 0.0775],
        [0.05, 0.022, 0.044, 0.05],
        [0.0495, -0.014],
        [0.0465, -0.014],
        [0.0465, 0.022, 0.041, 0.049],
        [0.022, 0.0725]
      ],
      0.0135,
      0.0008
    ) // prettier-ignore
    .tor('steel', 0.026, 0.061, 0.022, 0.0185, 0.0019, { rot: [0, 0.6, 0], seg: 32 })
    .cyl('glow', 0, 0.079, 0, 0.004, 0.004, { axis: 'y' });
  return b;
}
/** something turned on a lathe that flies ahead: [radius, f] from its tail to its nose */
const turned = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg).rotateX(-Math.PI / 2); // prettier-ignore
/** 40 mm round of the M79 in flight */
export function shellMesh() {
  return new Build(glowMat(...GREEN))
    .cyl('dark', 0, 0, -0.052, 0.0205, 0.012, { seg: 32, b: 0.002 })
    .cyl('olive', 0, 0, -0.042, 0.0238, 0.044, { seg: 32, b: 0.002 })
    .cyl('steel', 0, 0, -0.03, 0.0244, 0.006, { seg: 32, b: 0.001 })
    .cyl('white', 0, 0, -0.012, 0.0241, 0.004, { seg: 32, b: 0.0004 })
    .add(
      'brass',
      turned([
        [0, 0],
        [0.0236, 0],
        [0.0236, 0.01],
        [0.0222, 0.022],
        [0.0188, 0.034],
        [0.0135, 0.0435],
        [0.007, 0.049],
        [0, 0.0505]
      ])
    ) // prettier-ignore
    .done({}).group;
}
/** what the RPG-7 has in its tube, with its fins out */
export function rocketMesh() {
  const b = new Build(glowMat(6, 3.4, 1));
  warhead(b, 0, -0.1)
    .cyl('dark', 0, 0, -0.17, 0.0185, 0.07, { seg: 24 })
    .cyl('steel', 0, 0, -0.176, 0.0195, 0.01, { seg: 24 })
    .cyl('dark', 0, 0, -0.3, 0.014, 0.13, { seg: 24 })
    .cyl('steel', 0, 0, -0.302, 0.0165, 0.018, { seg: 24, b: 0.002 })
    .cyl('glow', 0, 0, -0.308, 0.0105, 0.008);
  const FIN = [[-0.315, 0.066], [-0.285, 0.068], [-0.235, 0.012], [-0.285, 0.012]]; // prettier-ignore
  mirror(s => {
    b.prof('dark', FIN.map(([f, y]) => [f, s * y]), 0.003, 0.0008).plan('dark', FIN.map(([f, x]) => [s * x, f]), -0.0015, 0.003, 0.0008); // prettier-ignore
  });
  return b.done({}).group;
}
/** what falls out of the sky in an Airstrike: a slim bomb with four fins in a ring */
export function strikeMesh() {
  const b = new Build(glowMat(6, 3.4, 1));
  b.add(
    'olive',
    turned(
      [
        [0, -0.2],
        [0.021, -0.2],
        [0.027, -0.16],
        [0.0415, -0.09],
        [0.0475, -0.03],
        [0.0485, 0.03],
        [0.0455, 0.085],
        [0.036, 0.135],
        [0.0225, 0.17],
        [0, 0.17]
      ],
      36
    )
  ) // prettier-ignore
    .cyl('brass', 0, 0, 0.055, 0.0486, 0.009, { seg: 36, b: 0.001 })
    .cyl('steel', 0, 0, 0.165, 0.0205, 0.022, { r2: 0.0165, b: 0.002 })
    .cyl('steel', 0, 0, 0.185, 0.0105, 0.018, { r2: 0.006, b: 0.002 })
    .cyl('dark', 0, 0, -0.262, 0.0205, 0.07, { b: 0.003 })
    .cyl('dark', 0, 0, -0.272, 0.0625, 0.046, { seg: 40, tube: 0.0595, b: 0.001 })
    .cyl('glow', 0, 0, -0.268, 0.013, 0.008);
  const FIN = [[-0.268, 0.061], [-0.232, 0.061], [-0.165, 0.02], [-0.268, 0.016]]; // prettier-ignore
  mirror(s => {
    b.prof('dark', FIN.map(([f, y]) => [f, s * y]), 0.004, 0.001).plan('dark', FIN.map(([f, x]) => [s * x, f]), -0.002, 0.004, 0.001); // prettier-ignore
    b.box('steel', 0, 0.05, 0.02 + s * 0.045, 0.012, 0.014, 0.018, 0.003);
  });
  return b.done({}).group;
}
/** green ammo can */
export function ammoMesh() {
  const b = new Build(glowMat(...GREEN));
  can(b, 0, 0, 0);
  b.tube('dark', [[0, 0.122, -0.066], [0, 0.15, -0.056], [0, 0.152, 0], [0, 0.15, 0.056], [0, 0.122, 0.066]], 0.0055, 18); // prettier-ignore
  mirror(s => {
    b.box('steel', 0, 0.126, s * 0.066, 0.022, 0.01, 0.018, 0.002);
    b.box('glow', s * 0.0822, 0.0735, 0, 0.003, 0.006, 0.2, 0.001);
  });
  return b.label('AMMO', -0.0822, -0.012, 0, 0.042, '#c9ccb4', -1).label('AMMO', 0.0822, -0.012, 0, 0.042, '#c9ccb4', 1).done({}).group;
}
