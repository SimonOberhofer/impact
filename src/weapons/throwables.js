// What a hand throws besides the frag grenade: sticky bomb, molotov, throwing knife, flashbang and smoke grenade. In metres, upright
// in the fist; only the knife points forward, along -z.
import { Build } from './builder.js';
import { glowMat } from './materials.js';

/** a drum with a skin of rubber studs that holds on to everything, and a red lamp on top */
export function stickyMesh() {
  const b = new Build(glowMat(7, 0.4, 0.3));
  b.cyl('dark', 0, -0.036, 0, 0.041, 0.072, { axis: 'y', b: 0.004, seg: 32 })
    .cyl('olive', 0, -0.024, 0, 0.0428, 0.012, { axis: 'y', b: 0.0015, seg: 32 })
    .cyl('olive', 0, 0.012, 0, 0.0428, 0.012, { axis: 'y', b: 0.0015, seg: 32 })
    .cyl('steel', 0, 0.036, 0, 0.026, 0.006, { axis: 'y', b: 0.0015 })
    .cyl('dark', 0, 0.042, 0, 0.012, 0.006, { axis: 'y', b: 0.001 })
    .cyl('glow', 0, 0.048, 0, 0.008, 0.004, { axis: 'y', b: 0.001 })
    .tor('steel', 0.027, 0.047, 0, 0.012, 0.0016, { rot: [Math.PI / 2, 0, 0], seg: 24 });
  for (const y of [-0.03, -0.006, 0.018, 0.03])
    for (let i = 0; i < 10; i++) {
      const a = ((i + (y > 0 ? 0.5 : 0)) / 10) * 6.283;
      b.box('rubber', Math.cos(a) * 0.043, y, Math.sin(a) * 0.043, 0.009, 0.0085, 0.009, 0.0022);
    }
  return b.done({}).group;
}
/** a bottle with a burning rag in its neck */
export function molotovMesh() {
  const b = new Build(glowMat(9, 3.6, 0.7));
  b.cyl('amber', 0, -0.078, 0, 0.0335, 0.094, { axis: 'y', b: 0.006, seg: 32 })
    .cyl('amber', 0, 0.016, 0, 0.0335, 0.036, { axis: 'y', r2: 0.0145, seg: 32 })
    .cyl('amber', 0, 0.052, 0, 0.0142, 0.036, { axis: 'y', seg: 24 })
    .cyl('amber', 0, 0.084, 0, 0.0165, 0.008, { axis: 'y', b: 0.002, seg: 24 })
    .cyl('tan', 0, -0.052, 0, 0.0342, 0.044, { axis: 'y', b: 0.0006, seg: 32 })
    .cyl('cuff', 0, 0.09, 0, 0.0125, 0.012, { axis: 'y', r2: 0.0165, b: 0.002 })
    .box('cuff', 0.012, 0.082, 0.004, 0.011, 0.034, 0.02, 0.003)
    .box('cuff', -0.011, 0.088, -0.004, 0.01, 0.026, 0.016, 0.003)
    .cyl('glow', 0, 0.1, 0, 0.0115, 0.03, { axis: 'y', r2: 0.001 })
    .cyl('glow', 0.008, 0.096, 0.005, 0.0065, 0.02, { axis: 'y', r2: 0.001 })
    .cyl('glow', -0.007, 0.098, -0.004, 0.006, 0.016, { axis: 'y', r2: 0.001 });
  return b.done({}).group;
}
/** one piece of steel, both edges ground, with cord around the grip */
export function daggerMesh() {
  const b = new Build(glowMat(1, 1, 1));
  b.prof(
    'steel',
    [
      [-0.118, -0.009],
      [-0.126, 0],
      [-0.118, 0.009],
      [-0.01, 0.0095],
      [0, 0.017],
      [0.012, 0.0155],
      [0.088, 0.0125],
      [0.142, 0],
      [0.088, -0.0125],
      [0.012, -0.0155],
      [0, -0.017],
      [-0.01, -0.0095]
    ],
    0.0042,
    0.0016
  ) // prettier-ignore
    .prof(
      'dark',
      [
        [0.016, 0.0055],
        [0.078, 0.004],
        [0.1, 0],
        [0.078, -0.004],
        [0.016, -0.0055]
      ],
      0.0052,
      0.0008
    ) // prettier-ignore
    .tor('dark', 0, 0, 0.114, 0.0052, 0.0014, { rot: [0, Math.PI / 2, 0], seg: 20 });
  for (let i = 0; i < 9; i++) b.box('rubber', 0, 0, -0.096 + i * 0.0092, 0.0095, 0.0215, 0.0078, 0.0026);
  return b.done({}).group;
}
/** the top of a grenade with its lever and the ring of the pin, at the height y */
const fuze = (b, y) =>
  b
    .cyl('dark', 0, y, 0, 0.0145, 0.014, { axis: 'y' })
    .prof(
      'steel',
      [
        [-0.02, y + 0.012],
        [-0.02, y + 0.024],
        [0.014, y + 0.026],
        [0.027, y + 0.018],
        [0.0305, y - 0.012],
        [0.0305, y - 0.075],
        [0.0275, y - 0.075],
        [0.0275, y - 0.012],
        [0.021, y + 0.012]
      ],
      0.013,
      0.0012
    ) // prettier-ignore
    .tor('steel', 0.024, y + 0.014, 0.018, 0.0165, 0.0017, { rot: [0, 0.6, 0], seg: 28 });
/** a steel tube with holes all around, where the light comes out */
export function flashMesh() {
  const b = new Build(glowMat(3, 4, 6));
  b.cyl('dark', 0, -0.068, 0, 0.0265, 0.012, { axis: 'y', b: 0.002, seg: 6 })
    .cyl('steel', 0, -0.056, 0, 0.0215, 0.09, { axis: 'y', seg: 28 })
    .cyl('dark', 0, 0.034, 0, 0.0265, 0.012, { axis: 'y', b: 0.002, seg: 6 })
    .cyl('white', 0, -0.014, 0, 0.0222, 0.008, { axis: 'y', b: 0.0006, seg: 28 });
  for (const y of [-0.042, -0.026, 0.004, 0.02])
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * 6.283;
      b.box('black', Math.cos(a) * 0.0205, y, Math.sin(a) * 0.0205, 0.0085, 0.0085, 0.0085, 0.0035);
    }
  return fuze(b, 0.046).done({}).group;
}
/** a plain can in grey with a light band */
export function smokeMesh() {
  const b = new Build(glowMat(2, 2, 2));
  b.cyl('grey', 0, -0.07, 0, 0.029, 0.108, { axis: 'y', b: 0.003, seg: 32 })
    .cyl('white', 0, 0.012, 0, 0.0294, 0.012, { axis: 'y', b: 0.0006, seg: 32 })
    .cyl('grey', 0, 0.038, 0, 0.0295, 0.006, { axis: 'y', b: 0.0015, seg: 32 });
  for (const y of [-0.066, -0.05]) b.cyl('dark', 0, y, 0, 0.0296, 0.003, { axis: 'y', b: 0.0006, seg: 32 });
  for (let i = 0; i < 4; i++)
    b.cyl('black', Math.cos(i * 1.571 + 0.8) * 0.019, 0.0435, Math.sin(i * 1.571 + 0.8) * 0.019, 0.0035, 0.0012, { axis: 'y', seg: 12 });
  return fuze(b, 0.044).done({}).group;
}
