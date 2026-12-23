import esbuild from 'esbuild';
import { chromium } from 'playwright';
import fs from 'fs';
const r = await esbuild.build({
  stdin: {
    contents: `import * as THREE from 'three';import {Renderer} from './src/render.js';import {MODELS,buildHand,anchor} from './src/models.js';const c=document.createElement('canvas');document.body.append(c);const R=new Renderer(c);const S=R.scene;
import {World as WW} from './src/world.js';const tmpS=new THREE.Scene();const ww=new WW(R.gl,tmpS);S.environment=ww.env;S.background=new THREE.Color(.18,.17,.18);
const L=new THREE.DirectionalLight(0xffc890,6);L.position.set(-.5,1,.6);S.add(L);R.vmVisible=false;const G=new THREE.Group();S.add(G);
window.show=(names,ang,hands)=>{G.clear();names.forEach((n,i)=>{const m=MODELS[n]();const g=m.group;if(m.parts.loader)m.parts.loader.visible=false;if(m.parts.shell)m.parts.shell.visible=false;if(hands){const h=buildHand(false);const a=anchor(m.R);h.position.copy(a.p);h.quaternion.copy(a.q);g.add(h);const l=buildHand(true,'grip');const b=anchor(m.L);l.position.copy(b.p);l.quaternion.copy(b.q);g.add(l);}const h=new THREE.Group();h.add(g);g.position.z=(m.muzzle.z*-.5)-.05;h.rotation.set(ang[0],ang[1],0);h.position.set((i%2-.5)*.95,-(Math.floor(i/2)-(Math.ceil(names.length/2)-1)/2)*.36,0);G.add(h);});R.camera.fov=26;R.camera.position.set(0,0,hands?2.2:3.1);R.camera.lookAt(0,0,0);R.camera.updateProjectionMatrix();R.render(.01)};window.ok=1`,
    resolveDir: '.'
  },
  bundle: true,
  write: false,
  format: 'iife'
});
fs.writeFileSync(
  '/tmp/g.html',
  `<body style="margin:0;overflow:hidden"><style>canvas{width:100vw;height:100vh;display:block}</style><script>${r.outputFiles[0].text}</script>`
);
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1500, height: 1000 } });
p.on('console', m => m.text().includes('ReadPixels') || console.log(m.text().slice(0, 600)));
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('file:///tmp/g.html');
await p.waitForFunction('window.ok', null, { timeout: 60000 });
const all = ['sonntag', 'dauer', 'amts', 'tuer', 'gluh', 'fern', 'polter'];
await p.evaluate(a => show(a, [0.15, 1.2]), all);
await p.screenshot({ path: '/tmp/g1.jpg', type: 'jpeg', quality: 85 });
await p.evaluate(a => show(a, [0.25, -0.75], true), all.slice(0, 4));
await p.screenshot({ path: '/tmp/g2.jpg', type: 'jpeg', quality: 85 });
await b.close();
