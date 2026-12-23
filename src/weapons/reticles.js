// The light that floats in the window of an optic. Sizes in metres at the window, which sits about 23 cm from the eye.
import * as THREE from 'three';

const GEO = {
  dot: r => new THREE.CircleGeometry(r, 20),
  ring: (r, w, from = 0, arc = Math.PI * 2) => new THREE.RingGeometry(r - w / 2, r + w / 2, 56, 1, from, arc),
  tick(r, l, w, a) {
    return new THREE.PlaneGeometry(l, w).translate(r, 0, 0).rotateZ(a);
  }
};
const quarter = i => (i * Math.PI) / 2;
const STYLE = {
  // the holographic ring with four ticks around a fine dot
  holo: {
    col: [7, 0.55, 0.3],
    geo: [GEO.dot(0.0005), GEO.ring(0.0047, 0.00042), ...[0, 1, 2, 3].map(i => GEO.tick(0.0055, 0.0016, 0.0005, quarter(i)))]
  },
  // nothing but a bright dot
  dot: { col: [8, 0.5, 0.25], geo: [GEO.dot(0.00085)] },
  // three open arcs in the colour of the plasma
  plasma: { col: [1.6, 3, 7.5], geo: [GEO.dot(0.00045), ...[0, 1, 2].map(i => GEO.ring(0.0042, 0.0004, 0.32 + (i * Math.PI * 2) / 3, 1.45))] },
  // dot between two brackets
  beam: { col: [0.8, 6.5, 3.4], geo: [GEO.dot(0.0005), GEO.ring(0.0048, 0.0004, -0.6, 1.2), GEO.ring(0.0048, 0.0004, Math.PI - 0.6, 1.2)] }
};
/** puts the reticle of model `m` into its window; m.dot is [x, y, f, style] */
export function addReticle(m) {
  const [x, y, f, style] = m.dot,
    { col, geo } = STYLE[style],
    mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...col), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const g of geo) {
    const o = new THREE.Mesh(g, mat);
    o.position.set(x, y, -f);
    o.renderOrder = 2; // after the glass
    m.group.add(o);
  }
}
