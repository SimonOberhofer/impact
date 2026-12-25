// What modes are about: the tag somebody drops and the bomb. In metres, standing on the ground.
import { Build } from './builder.js';

/** a big tag of steel on a short chain, with a stripe of light in the colour of the team */
export function tagMesh(lamp) {
  const b = new Build(lamp);
  b.box('steel', 0, 0, 0, 0.2, 0.32, 0.024, 0.01)
    .box('glow', 0, 0, 0, 0.15, 0.05, 0.031, 0.004)
    .box('dark', 0, -0.075, 0, 0.13, 0.014, 0.029, 0.003)
    .box('dark', 0, -0.108, 0, 0.13, 0.014, 0.029, 0.003)
    .box('dark', 0, 0.075, 0, 0.13, 0.014, 0.029, 0.003)
    .cyl('steel', 0, 0.16, 0, 0.022, 0.024, { b: 0.004, seg: 20 });
  for (let i = 0; i < 7; i++) {
    const a = ((i - 3) / 3) * 1.1;
    b.tor('steel', Math.sin(a) * 0.07, 0.185 + Math.cos(a) * 0.055, 0, 0.014, 0.0045, { rot: [0, i % 2 ? Math.PI / 2 : 0, -a], seg: 12 });
  }
  return b.done({}).group;
}
/** three charges strapped to a case with a clock on it */
export function bombMesh(lamp) {
  const b = new Build(lamp);
  b.box('dark', 0, 0.075, 0, 0.44, 0.15, 0.28, 0.018).box('steel', 0, 0.152, 0, 0.4, 0.008, 0.24, 0.003);
  for (const z of [-0.075, 0, 0.075]) b.cyl('olive', 0.045, 0.19, z, 0.034, 0.27, { axis: 'x', b: 0.006, seg: 24 });
  for (const x of [-0.045, 0.13]) b.box('rubber', x, 0.194, 0, 0.026, 0.078, 0.25, 0.008);
  b.box('dark', -0.15, 0.185, 0, 0.1, 0.06, 0.19, 0.01)
    .box('glow', -0.15, 0.217, -0.03, 0.05, 0.006, 0.09, 0.002)
    .cyl('glow', -0.15, 0.214, 0.062, 0.013, 0.012, { axis: 'y', b: 0.003 })
    .tor('steel', 0, 0.11, 0.145, 0.05, 0.008, { rot: [Math.PI / 2, 0, 0], seg: 20 });
  return b.done({}).group;
}
