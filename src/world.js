import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildMap, MATS, themeOf } from './mapkit.js';
import { MAPS, LIGHT } from './maps/index.js';
import { Collider } from './physics.js';
import { V, rng } from './util.js';

const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 float a=h21(mod(i,per)),b=h21(mod(i+vec2(1,0),per)),c=h21(mod(i+vec2(0,1),per)),d=h21(mod(i+vec2(1,1),per));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm(vec2 p,float per){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p,per);p*=2.;per*=2.;a*=.5;}return s;}`;
const TEXFRAG = `precision highp float; varying vec2 vUv; uniform int kind; uniform int outp; ${NOISE}
vec2 brick(vec2 uv,vec2 n,out vec2 id){vec2 p=uv*n;float r=floor(p.y);p.x+=mod(r,2.)*.5+floor(h21(vec2(r,7.))*2.)*.25;id=vec2(mod(floor(p.x),n.x),r);return fract(p);}
float edge(vec2 f,vec2 sz,float w){vec2 d=min(f,1.-f)*sz;return smoothstep(0.,w,min(d.x,d.y));}
vec4 S(vec2 uv){ // height, tone, roughness, patina
 float n=fbm(uv*8.,8.),m=fbm(uv*32.+3.,32.),l=fbm(uv*3.+9.,3.);
 if(kind==0){vec2 id;vec2 f=brick(uv,vec2(2.,4.),id);float e=edge(f,vec2(2.,1.),.035+.03*n);float t=h21(id+3.);float pit=smoothstep(.62,.72,m);
  return vec4(e*.8+n*.22-pit*.1+t*.12,.72+.34*t*.7+.35*(n-.5)-.18*(1.-e)-.1*pit,.82+.12*n,l);}
 if(kind==1){vec2 p=uv*2.;vec2 id=mod(floor(p),2.);vec2 f=fract(p);float e=edge(f,vec2(2.),.03);vec2 g=abs(f-.5);float q=max(g.x,g.y);float inl=smoothstep(.012,.0,abs(q-.4)-.006);
  float dm=abs(g.x+g.y-.31);float dia=(mod(id.x+id.y,2.)<.5)?smoothstep(.01,.0,dm-.006):0.;float t=h21(id+11.);float wear=smoothstep(.35,.7,l);
  return vec4(e*.7+n*.12-max(inl,dia)*.22+t*.05,.78+.18*t+.4*(n-.5)-.2*(1.-e)-.28*max(inl,dia),.62+.3*n-.18*wear,l);}
 if(kind==2){vec2 p=uv*vec2(2.,4.);vec2 f=fract(p);vec2 id=mod(floor(p),vec2(2.,4.));float e=edge(f,vec2(2.,1.),.02);vec2 rv=abs(f-.5);float rr=length((rv-vec2(.46,.41))*vec2(2.,1.));float rivet=smoothstep(.035,.02,rr);
  float st=fbm(vec2(uv.x*24.,uv.y*2.),24.);float pat=smoothstep(.36,.66,l*.6+st*.5);return vec4(e*.5+rivet*.5+n*.08,.8+.5*(n-.5)-.25*(1.-e)+.15*h21(id),.38+.4*pat+.15*n,pat);}
 if(kind==3){float c=fbm(uv*16.,16.);return vec4(n*.3+c*.2,.8+.6*(c-.5),.45+.35*n,l);}
 if(kind==4){float s=fbm(vec2(uv.x*4.,uv.y*20.),20.);return vec4(n*.9+s*.6+m*.2,.6+.9*(s-.4)+.4*(n-.5),.95,l);}
 return vec4(n*.15,.85+.4*(n-.5),.3+.3*m,l);
}
void main(){vec4 s=S(vUv);if(outp==1){float e=1./1024.;float k=kind==4?3.2:kind==1?2.4:3.;float hx=S(vUv+vec2(e,0)).x-s.x,hy=S(vUv+vec2(0,e)).x-s.x;vec3 n=normalize(vec3(-hx*k*22.,-hy*k*22.,1.));gl_FragColor=vec4(n*.5+.5,1.);return;}
 gl_FragColor=vec4(clamp(s.y,0.,1.),clamp(s.z,0.,1.),clamp(s.w,0.,1.),1.);}`;

function makeTextures(renderer) {
  const scene = new THREE.Scene(),
    cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const mat = new THREE.ShaderMaterial({
    uniforms: { kind: { value: 0 }, outp: { value: 0 } },
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: TEXFRAG,
    depthTest: false
  });
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const res = [];
  for (let k = 0; k < 6; k++) {
    const pair = [];
    for (let o = 0; o < 2; o++) {
      const rt = new THREE.WebGLRenderTarget(1024, 1024, {
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        anisotropy: 8,
        depthBuffer: false
      });
      mat.uniforms.kind.value = k;
      mat.uniforms.outp.value = o;
      renderer.setRenderTarget(rt);
      renderer.render(scene, cam);
      pair.push(rt.texture);
    }
    res.push(pair);
  }
  renderer.setRenderTarget(null);
  return res;
}
const METAL = { stone: 0, floor: 0, copper: 0.75, dark: 0.1, rock: 0, trim: 0.95, cloth: 0 };

export const SKYFRAG = `precision highp float; varying vec3 vD; uniform float time; uniform vec3 sun; uniform float env,planet,stars; uniform vec3 kH,kM,kZ,kG,kS,kA,kL,kU; ${NOISE}
float cl(vec2 p){return fbm(p,256.);}
void main(){ vec3 d=normalize(vD); float y=d.y,t=max(y,0.); float s=max(dot(d,sun),0.);
 vec3 c=mix(mix(kH,kM,smoothstep(0.,.3,t)),kZ,smoothstep(.15,.95,t));
 c=mix(c,kS,.55*exp(-t*9.)*(0.4+.6*pow(s,2.)));
 if(y<0.) c=mix(kH,kG,smoothstep(0.,.45,-y));
 // stars
 if(env<.5&&y>.15){vec3 a=abs(d);vec2 q=(a.x>a.z?d.zy/a.x:d.xy/a.z)*90.;vec2 i=floor(q),f=fract(q)-.5;float r=h21(i+17.);if(r>.93){vec2 o=vec2(h21(i+3.),h21(i+5.))-.5;float b=smoothstep(.09,.0,length(f-o*.7));c+=b*(r-.93)*9.*smoothstep(.25,.9,y)*vec3(.9,.95,1.)*stars;}}
 // ringed giant
 vec3 P=normalize(vec3(-.74,.36,-.57));vec3 R=normalize(cross(vec3(0,1,0),P)),U=cross(P,R);float dz=dot(d,P);
 if(dz>0.&&planet>0.){vec3 c0=c;vec2 q=vec2(dot(d,R),dot(d,U))/dz/.33;float r=length(q);float ca=cos(.42),sa=sin(.42);vec2 k=vec2(q.x*ca+q.y*sa,-q.x*sa+q.y*ca);
  float body=smoothstep(1.,.985,r);vec3 pc=vec3(0.);
  if(r<1.){vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));vec3 L=normalize(vec3(dot(sun,R),dot(sun,U),-dot(sun,P)+.55));float nl=smoothstep(-.12,.9,dot(n,L));
   float b=vn(vec2(k.y*9.+.35*fbm(k*3.,64.),1.),64.)*.6+vn(vec2(k.y*27.+fbm(k*5.,64.),4.),64.)*.4;pc=mix(vec3(.80,.47,.33),vec3(.96,.80,.62),b)*nl*1.1;pc+=vec3(.9,.45,.28)*pow(1.-n.z,3.)*.35*(nl+.15);}
  float haze=smoothstep(-.02,.42,y);float w=body*mix(.42,.94,haze);c=mix(c,pc+c*.22,w);
  vec2 e=vec2(k.x,k.y/.24);float rr=length(e);float ring=smoothstep(1.28,1.32,rr)*smoothstep(2.15,2.05,rr);ring*=.35+.65*vn(vec2(rr*34.,2.),256.);ring*=1.-.8*smoothstep(.03,.0,abs(rr-1.72));
  if(k.y>0.)ring*=1.-body;float sh=1.-.75*smoothstep(.1,.0,abs(k.y+.05))*step(k.x,-.2)*0.;c=mix(c,vec3(1.,.80,.60)*(.5+.5*haze)*sh,ring*.62*mix(.35,1.,haze));c=mix(c0,c,planet); }
 // high cloud streaks
 if(y>.01){vec2 u=d.xz/(y+.16);float n=cl(u*vec2(1.3,4.2)+vec2(time*.004,40.)+cl(u*1.6+20.)*1.4);float m=smoothstep(.5,.78,n)*smoothstep(.01,.16,y)*smoothstep(1.,.3,y);vec3 cc=mix(kL,kU,pow(s,1.5)*.85+.18);c=mix(c,cc,m*.72);}
 // sun
 c+=kA*1.12*pow(s,40.)*.55+kA*pow(s,7.)*.32; if(env<.5)c+=kA*6.5*smoothstep(.99935,.9997,s); else c+=kA*7.*smoothstep(.985,.995,s);
 gl_FragColor=vec4(c,1.); }`;
const SKYVERT = 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}';

export class World {
  constructor(renderer, scene) {
    this.scene = scene;
    this.gl = renderer;
    this.time = { value: 0 };
    this.sun = V(0, 1, 0);
    this.col = new Collider(new THREE.BoxGeometry(0.01, 0.01, 0.01).toNonIndexed());
    this.id = null;
    this.group = null;
    const u3 = () => ({ value: new THREE.Color() });
    this.sk = {
      time: this.time,
      sun: { value: this.sun },
      planet: { value: 1 },
      stars: { value: 1 },
      kH: u3(),
      kM: u3(),
      kZ: u3(),
      kG: u3(),
      kS: u3(),
      kA: u3(),
      kL: u3(),
      kU: u3()
    };
    this.seaU = { time: this.time, sun: { value: this.sun }, lo: u3(), hi: u3(), hz: u3(), glow: u3() };
    this.banU = { value: new THREE.Color() };
    this.embU = u3();
    this.palU = {};
    const tex = makeTextures(renderer),
      skyGeo = new THREE.SphereGeometry(1, 48, 32);
    this.sky = new THREE.Mesh(
      skyGeo,
      new THREE.ShaderMaterial({
        uniforms: { ...this.sk, env: { value: 0 } },
        vertexShader: SKYVERT,
        fragmentShader: SKYFRAG,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false
      })
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -10;
    scene.add(this.sky);
    this.es = new THREE.Scene();
    this.es.add(
      new THREE.Mesh(
        skyGeo,
        new THREE.ShaderMaterial({
          uniforms: { ...this.sk, env: { value: 1 } },
          vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position*50.,1.);}',
          fragmentShader: SKYFRAG,
          side: THREE.BackSide
        })
      )
    );
    const L = (this.light = new THREE.DirectionalLight(0xffffff, 1));
    L.castShadow = true;
    L.shadow.mapSize.set(4096, 4096);
    L.shadow.camera.near = 5;
    L.shadow.camera.far = 150;
    L.shadow.bias = -0.0004;
    L.shadow.normalBias = 0.035;
    L.shadow.radius = 2.2;
    scene.add(L, L.target);
    scene.fog = new THREE.FogExp2(0xffffff, 0.004);
    this.mats = { glow: new THREE.MeshBasicMaterial({ fog: false }) };
    for (const m of MATS) if (METAL[m] !== undefined) this.mats[m] = this.surface(m, tex[Math.min(5, MATS.indexOf(m))]);
    this.backdrop();
    this.load(MAPS[0].id);
  }
  /** Swaps geometry, light and sky in place; the collider object stays the same so nobody holds a stale one. */
  load(id) {
    const def = MAPS.find(m => m.id === id) || MAPS[0];
    if (this.id === def.id) return false;
    this.id = def.id;
    this.def = def;
    const T = (this.theme = themeOf(def)),
      scene = this.scene,
      map = (this.map = buildMap(def)),
      K = T.sky,
      set = (u, c) => u.value.setRGB(...c);
    this.col.set(map.collide);
    this.sun.set(...T.sun).normalize();
    if (this.group) {
      scene.remove(this.group);
      this.group.traverse(o => o.geometry?.dispose());
    }
    const G = (this.group = new THREE.Group());
    scene.add(G);
    set(this.sk.kH, K.horizon);
    set(this.sk.kM, K.mid);
    set(this.sk.kZ, K.zenith);
    set(this.sk.kG, K.ground);
    set(this.sk.kS, K.glow);
    set(this.sk.kA, K.halo);
    set(this.sk.kL, K.cloudLo);
    set(this.sk.kU, K.cloudHi);
    this.sk.planet.value = K.planet;
    this.sk.stars.value = K.stars;
    set(this.seaU.lo, T.sea.lo);
    set(this.seaU.hi, T.sea.hi);
    set(this.seaU.hz, K.horizon);
    set(this.seaU.glow, K.halo);
    set(this.banU, T.bannerCol);
    set(this.embU, T.ember);
    this.farMat.color.setRGB(...T.far);
    this.mats.glow.color.setRGB(...T.glowCol);
    for (const m in this.palU) {
      set(this.palU[m].cA, T.pal[m][0]);
      set(this.palU[m].cB, T.pal[m][1]);
    }
    const pm = new THREE.PMREMGenerator(this.gl),
      old = this.envRT;
    this.envRT = pm.fromScene(this.es, 0.02);
    pm.dispose();
    this.env = scene.environment = this.envRT.texture;
    old?.dispose();
    scene.fog.color.setRGB(...T.fog.col);
    scene.fog.density = T.fog.density;
    const L = this.light,
      S = T.sunCol,
      mx = Math.max(...S),
      c = L.shadow.camera,
      e = Math.hypot(map.bounds.x, map.bounds.z) * 0.5 + 17;
    L.color.setRGB(S[0] / mx, S[1] / mx, S[2] / mx);
    L.intensity = mx * 0.8 * Math.PI;
    L.position.copy(this.sun).multiplyScalar(75);
    c.left = -e;
    c.right = e;
    c.top = e * 0.87;
    c.bottom = -e * 0.87;
    c.updateProjectionMatrix();
    const raw = atob(LIGHT[def.id] || ''),
      bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    let off = 0,
      total = 0;
    for (const m of MATS) total += map.visual[m]?.attributes.position.count || 0;
    const baked = total * 3 === bytes.length;
    if (!baked) console.warn('Light bake missing or out of date, run: node bake.mjs ' + def.id);
    for (const m of MATS) {
      const g = map.visual[m];
      if (!g) continue;
      const n = g.attributes.position.count,
        P = g.attributes.position,
        N = g.attributes.normal,
        uv = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        const x = P.getX(i),
          y = P.getY(i),
          z = P.getZ(i),
          ax = Math.abs(N.getX(i)),
          ay = Math.abs(N.getY(i)),
          az = Math.abs(N.getZ(i));
        let u, v;
        if (ay > 0.6 && ay >= Math.max(ax, az) * 0.9) {
          u = x;
          v = z;
        } else if (ax > az) {
          u = z;
          v = y;
        } else {
          u = x;
          v = y;
        }
        uv[i * 2] = u / 4;
        uv[i * 2 + 1] = v / 4;
      }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      g.setAttribute('gi', new THREE.BufferAttribute(baked ? bytes.subarray(off * 3, (off + n) * 3) : new Uint8Array(n * 3).fill(120), 3, true));
      off += n;
      const mesh = new THREE.Mesh(g, this.mats[m]);
      mesh.receiveShadow = m !== 'glow';
      mesh.castShadow = m !== 'glow' && m !== 'rock';
      mesh.matrixAutoUpdate = false;
      G.add(mesh);
    }
    this.banners(map.banners);
    this.pads();
    return true;
  }
  surface(name, [map, nrm]) {
    const metal = METAL[name],
      pu = (this.palU[name] = { cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() } }),
      m = new THREE.MeshStandardMaterial({ map, normalMap: nrm, metalness: metal, roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9) });
    m.onBeforeCompile = s => {
      s.uniforms.cA = pu.cA;
      s.uniforms.cB = pu.cB;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 gi; varying vec3 vGi; varying vec3 vWp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGi=gi*gi*2.1; vWp=position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec3 vGi; varying vec3 vWp; uniform vec3 cA,cB; vec3 tx; ${NOISE}`)
        .replace(
          '#include <map_fragment>',
          `tx=texture2D(map,vMapUv).rgb; float macro=vn(vWp.xz*.23+vWp.y*.17,512.)*.6+vn(vWp.zx*.71+vWp.y*.4,512.)*.4;
          float pt=clamp(tx.b*1.15+(macro-.5)*.9-.05,0.,1.); diffuseColor.rgb=mix(cA,cB,${name === 'copper' ? 'smoothstep(.12,.55,pt)' : 'pt*.8'})*tx.r*(.86+.3*macro);
          float dirt=smoothstep(.55,.12,dot(vGi,vec3(.333))); diffuseColor.rgb*=mix(1.,.72,dirt);`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(tx.g,.12,1.);')
        .replace(
          '#include <metalnessmap_fragment>',
          name === 'copper' ? 'float metalnessFactor=metalness*(1.-.75*smoothstep(.12,.55,pt));' : 'float metalnessFactor=metalness;'
        )
        .replace(
          '#include <lights_fragment_maps>',
          `#include <lights_fragment_maps>
          #if defined(USE_ENVMAP)
          iblIrradiance=vec3(0.); radiance*=clamp(dot(vGi,vec3(.333))*2.6,0.05,1.);
          #endif
          irradiance+=vGi*PI;`
        );
    };
    m.customProgramCacheKey = () => 'surf_' + name;
    return m;
  }
  banners(spots) {
    if (!spots.length) return;
    const gs = spots.map(([x, y, z, w, h, ry], i) => {
      const g = new THREE.PlaneGeometry(w, h, 6, 14);
      g.translate(0, -h / 2, 0);
      const n = g.attributes.position.count,
        k = new Float32Array(n),
        ph = new Float32Array(n).fill(i * 1.7),
        nn = new Float32Array(n * 2);
      for (let j = 0; j < n; j++) {
        k[j] = -g.attributes.position.getY(j) / h;
      }
      g.setAttribute('k', new THREE.BufferAttribute(k, 1));
      g.setAttribute('ph', new THREE.BufferAttribute(ph, 1));
      g.rotateY(ry);
      g.translate(x, y, z);
      return g;
    });
    const mat = (this.banM ||= new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 0.7 }));
    mat.onBeforeCompile = s => {
      s.uniforms.time = this.time;
      s.uniforms.bc = this.banU;
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float k,ph; uniform float time; varying vec2 vB;')
        .replace('#include <begin_vertex>', 'vB=uv; vec3 transformed=position+normal*(sin(time*1.7+ph+k*5.+uv.x*2.)*.14*k+.05+.1*k);');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vB; uniform vec3 bc; ${NOISE}`)
        .replace(
          '#include <map_fragment>',
          `
        vec2 q=vB; float cut=q.y-.12*abs(q.x-.5)*2.; if(cut<.0)discard; float bd=min(min(q.x,1.-q.x),1.-q.y); vec3 cl=mix(bc,bc*vec3(.76,.7,.9),vn(q*vec2(8.,24.),64.));
        cl=mix(cl,vec3(.86,.62,.34),smoothstep(.012,.0,abs(bd-.09)-.018)); vec2 c=(q-vec2(.5,.66))*vec2(1.,2.4); float r=length(c); float sunM=smoothstep(.012,0.,abs(r-.24)-.03)+smoothstep(.01,0.,r-.1)+smoothstep(.02,0.,abs(c.x)-.02)*step(.0,-c.y)*step(-c.y,1.)*step(.24,r); cl=mix(cl,vec3(.90,.70,.42),clamp(sunM,0.,1.)); diffuseColor.rgb=cl;`
        )
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.10;');
    };
    const m = new THREE.Mesh(mergeGeometries(gs), mat);
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    this.group.add(m);
  }
  backdrop() {
    // sea of clouds
    const g = new THREE.RingGeometry(1, 900, 96, 40);
    g.rotateX(-Math.PI / 2);
    const m = new THREE.ShaderMaterial({
      uniforms: this.seaU,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vP;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}',
      fragmentShader: `precision highp float;varying vec3 vP;uniform float time;uniform vec3 sun,lo,hi,hz,glow;${NOISE}
      float H(vec2 p){return fbm(p*.013+vec2(time*.003,0.)+fbm(p*.006,512.)*.8,512.);}
      void main(){vec2 p=vP.xz;float n=H(p);float n2=H(p+normalize(sun.xz)*9.);float l=clamp((n-n2)*4.5+.5,0.,1.);vec3 v=normalize(vP-cameraPosition);float s=pow(max(dot(v,sun),0.),3.);
      vec3 c=mix(lo,hi,l);c=mix(c,hi*1.25,s*.5);float d=length(vP-cameraPosition);c=mix(c,hz+glow*.35*s,smoothstep(60.,520.,d));
      float a=smoothstep(.28,.5,n)*.95;a=mix(a,1.,smoothstep(90.,300.,d));gl_FragColor=vec4(c,a);}`
    });
    for (const [y, o] of [
      [-46, 0],
      [-34, 1]
    ]) {
      const c = new THREE.Mesh(g, m);
      c.position.y = y;
      c.rotation.y = o;
      c.renderOrder = -5 + o;
      c.frustumCulled = false;
      this.scene.add(c);
    }
    // floating ruins in the distance
    const r = rng(21),
      geos = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.28 + r() * 0.2,
        R = 95 + r() * 190,
        s = 6 + r() * 17,
        y = -22 + r() * 40 - s * 0.2,
        cx = Math.cos(a) * R,
        cz = Math.sin(a) * R;
      let k = new THREE.IcosahedronGeometry(1, 3);
      const p = k.attributes.position,
        o = r() * 9;
      for (let j = 0; j < p.count; j++) {
        const v = V().fromBufferAttribute(p, j);
        const n = Math.sin(v.x * 6 + o) * Math.sin(v.y * 5) * Math.sin(v.z * 6 + o) * 0.28;
        v.multiplyScalar(1 + n);
        if (v.y > 0.18) v.y = 0.18 + (v.y - 0.18) * 0.12;
        const w = v.y < 0 ? 1 + v.y * 0.55 : 1;
        p.setXYZ(j, cx + v.x * s * w, y + v.y * s * 1.7, cz + v.z * s * w);
      }
      k.computeVertexNormals();
      k.deleteAttribute('uv');
      geos.push(k);
      const nT = 1 + Math.floor(r() * 4);
      for (let q = 0; q < nT; q++) {
        const h = s * (0.5 + r() * 1.6),
          w = s * (0.06 + r() * 0.12),
          c = new THREE.CylinderGeometry(w * 0.62, w, h, 6).toNonIndexed();
        c.computeVertexNormals();
        c.translate(cx + (r() - 0.5) * s, y + s * 0.2 + h / 2, cz + (r() - 0.5) * s);
        c.deleteAttribute('uv');
        geos.push(c);
      }
      if (r() > 0.55) {
        const c = new THREE.TorusGeometry(s * 0.5, s * 0.05, 5, 20, Math.PI * (1 + r())).toNonIndexed();
        c.rotateY(r() * 6);
        c.translate(cx, y + s * 0.35, cz);
        c.deleteAttribute('uv');
        geos.push(c);
      }
    }
    const far = new THREE.Mesh(mergeGeometries(geos), (this.farMat = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: 0.8 })));
    far.castShadow = false;
    this.scene.add(far);
    // drifting embers
    const n = 420,
      pos = new Float32Array(n * 3),
      sd = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (r() - 0.5) * 90;
      pos[i * 3 + 1] = r() * 22 - 4;
      pos[i * 3 + 2] = (r() - 0.5) * 70;
      sd[i] = r();
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pg.setAttribute('s', new THREE.BufferAttribute(sd, 1));
    const pts = new THREE.Points(
      pg,
      new THREE.ShaderMaterial({
        uniforms: { time: this.time, ec: this.embU },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader:
          'attribute float s;uniform float time;varying float a;void main(){vec3 p=position;p.y=mod(p.y+4.+time*(.2+s*.5),22.)-4.;p.x+=sin(time*.4+s*40.)*1.5;p.z+=cos(time*.3+s*60.)*1.5;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min((14.+20.*s)/-m.z,7.);a=(.5+.5*sin(time*(1.+s*3.)+s*90.))*smoothstep(.6,2.5,-m.z);}',
        fragmentShader:
          'varying float a;uniform vec3 ec;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(ec*smoothstep(.5,.0,d)*a*.7,1.);}'
      })
    );
    pts.frustumCulled = false;
    this.scene.add(pts);
  }
  pads() {
    const ring = new THREE.CylinderGeometry(1.05, 1.2, 0.14, 40),
      inner = new THREE.CylinderGeometry(0.82, 0.82, 0.02, 40),
      dm = new THREE.MeshStandardMaterial({ color: 0x24262b, metalness: 0.7, roughness: 0.4 });
    const gm = (this.padMat = new THREE.ShaderMaterial({
      uniforms: { time: this.time },
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec2 u;uniform float time;void main(){float b=fract(u.y*2.5-time*1.6);float a=pow(1.-u.y,2.)*(.25+.75*smoothstep(.75,1.,b));gl_FragColor=vec4(vec3(.35,1.5,1.35)*a*.8,1.);}'
    }));
    const im = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 2.4, 2.1) });
    for (const p of this.map.pads) {
      const g = new THREE.Group();
      g.position.copy(p.a);
      const a = new THREE.Mesh(ring, dm);
      a.position.y = 0.07;
      a.receiveShadow = true;
      const b = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.035, 6, 40), im);
      b.rotation.x = Math.PI / 2;
      b.position.y = 0.15;
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.72, 1.7, 40, 1, true), gm);
      c.position.y = 1;
      g.add(a, b, c);
      const d = new THREE.Shape();
      d.moveTo(-0.28, -0.12);
      d.lineTo(0, 0.28);
      d.lineTo(0.28, -0.12);
      d.lineTo(0.14, -0.12);
      d.lineTo(0, 0.08);
      d.lineTo(-0.14, -0.12);
      const ar = new THREE.Mesh(new THREE.ShapeGeometry(d), im);
      const yaw = Math.atan2(-(p.b.x - p.a.x), -(p.b.z - p.a.z));
      const h = new THREE.Group();
      ar.rotation.x = -Math.PI / 2;
      h.add(ar);
      h.rotation.y = yaw;
      h.position.y = 0.15;
      g.add(h);
      this.group.add(g);
    }
  }
  sunAt(p) {
    return this.col.ray(p, this.sun, 90) ? 0 : 1;
  }
  update(dt) {
    this.time.value += dt;
  }
}
