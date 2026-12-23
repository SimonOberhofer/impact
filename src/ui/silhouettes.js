// White side views of all weapons for menus and HUD, rendered once at start-up.
import * as THREE from 'three';
import { V } from '../util.js';
import { MODELS } from '../weapons/models.js';
const W = 384,
  H = 144;

export function silhouettes(gl) {
  const scene = new THREE.Scene(),
    target = new THREE.WebGLRenderTarget(W, H, { samples: 4 }),
    cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.1875, -0.1875, 0.1, 5),
    px = new Uint8Array(W * H * 4),
    cv = document.createElement('canvas'),
    x = cv.getContext('2d'),
    out = {};
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: 0xffffff });
  cam.position.set(-2, 0, 0);
  cam.lookAt(0, 0, 0);
  cv.width = W;
  cv.height = H;
  gl.setClearColor(0, 0);
  for (const id in MODELS) {
    const { group, parts } = MODELS[id]();
    bare(group, parts);
    scene.add(group);
    const box = new THREE.Box3().setFromObject(group),
      size = box.getSize(V());
    group.position.sub(box.getCenter(V()));
    const k = Math.max(size.z, (size.y * W) / H) * 0.52;
    cam.left = -k;
    cam.right = k;
    cam.top = (k * H) / W;
    cam.bottom = -cam.top;
    cam.updateProjectionMatrix();
    gl.setRenderTarget(null); // reading pixels leaves the multisampled target unbound, so bind it afresh
    gl.setRenderTarget(target);
    gl.clear();
    gl.render(scene, cam);
    gl.readRenderTargetPixels(target, 0, 0, W, H, px);
    const im = x.createImageData(W, H);
    for (let i = 0; i < W * H; i++) {
      const d = (W * H - 1 - i) * 4; // turned by half a turn: muzzle to the right, rows top down
      im.data[d] = im.data[d + 1] = im.data[d + 2] = 255;
      im.data[d + 3] = px[i * 4 + 3];
    }
    x.putImageData(im, 0, 0);
    out[id] = cv.toDataURL();
    scene.remove(group);
  }
  gl.setRenderTarget(null);
  gl.setClearColor(0, 1);
  target.dispose();
  return out;
}
/** hides labels and the parts that only show up while reloading */
export function bare(group, parts) {
  group.traverse(o => {
    if (o.userData.label) o.visible = false;
  });
  for (const n of ['loader', 'shell']) if (parts[n]) parts[n].visible = false;
}
