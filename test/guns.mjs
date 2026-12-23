// node test/guns.mjs out.jpg yaw pitch hands id id ...   renders weapon models in studio light, two per row
import esbuild from 'esbuild';
import { chromium } from 'playwright';
import fs from 'fs';
const [, , out, yaw = 1.2, pitch = 0.15, hands = 0, ...ids] = process.argv;
const r = await esbuild.build({
  stdin: {
    contents: `import * as THREE from 'three';import {Renderer} from './src/render.js';import {World} from './src/world.js';import {MODELS} from './src/weapons/models.js';import {buildHand,anchor} from './src/weapons/hands.js';
const c=document.createElement('canvas');document.body.append(c);const R=new Renderer(c),S=R.scene,w=new World(R.gl,new THREE.Scene(),'depot');S.environment=w.env;S.background=new THREE.Color(.2,.2,.21);
const L=new THREE.DirectionalLight(0xfff4e6,5);L.position.set(-.5,1,.6);S.add(L);R.vmVisible=false;const G=new THREE.Group();S.add(G);
window.show=(names,yaw,pitch,hands)=>{const rows=Math.ceil(names.length/2);names.forEach((n,i)=>{const m=MODELS[n](),g=m.group;for(const k of ['loader','shell'])if(m.parts[k])m.parts[k].visible=false;
if(hands){const h=buildHand(false),a=anchor(m.R),l=buildHand(true),b=anchor(m.L);h.position.copy(a.p);h.quaternion.copy(a.q);l.position.copy(b.p);l.quaternion.copy(b.q);g.add(h,l);}
const box=new THREE.Box3().setFromObject(m.parts.body);g.position.z=-(box.min.z+box.max.z)/2;g.position.y=-.03;const h=new THREE.Group();h.add(g);h.rotation.set(pitch,yaw,0,'XYZ');h.position.set(names.length>1?(i%2-.5)*1.02:0,-(Math.floor(i/2)-(rows-1)/2)*.36,0);G.add(h);});
R.camera.fov=26;R.camera.position.set(0,0,names.length>1?Math.max(2.4,rows*.82):1.75);R.camera.lookAt(0,0,0);R.camera.updateProjectionMatrix();R.render(.01)};window.ok=1`,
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
const p = await b.newPage({ viewport: { width: 1500, height: ids.length > 1 ? Math.min(1000, Math.ceil(ids.length / 2) * 250) : 800 } });
p.on('console', m => /ReadPixels|non-indexed/.test(m.text()) || console.log(m.text().slice(0, 600)));
p.on('pageerror', e => console.log('ERR', e.message));
await p.goto('file:///tmp/g.html');
await p.waitForFunction('window.ok', null, { timeout: 60000 });
await p.evaluate(a => show(...a), [ids, +yaw, +pitch, +hands]);
await p.screenshot({ path: out, type: 'jpeg', quality: 88 });
await b.close();
