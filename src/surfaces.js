// Procedural surface textures and the level material. A map picks a texture per material slot through theme.tex.
import * as THREE from 'three';
import { MATS, LIGHTS } from './theme.js';

export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 float a=h21(mod(i,per)),b=h21(mod(i+vec2(1,0),per)),c=h21(mod(i+vec2(0,1),per)),d=h21(mod(i+vec2(1,1),per));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm(vec2 p,float per){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p,per);p*=2.;per*=2.;a*=.5;}return s;}`;

/** name -> [shader branch, normal strength]. Every texture tiles once per 4 metres. */
const KIND = {
  brick: [0, 3],
  tile: [1, 2.4],
  copper: [2, 3],
  cast: [3, 3],
  rock: [4, 3.2],
  smooth: [5, 3],
  concrete: [6, 2.2],
  ribbed: [7, 5],
  asphalt: [8, 2.6],
  plate: [9, 2.6],
  grass: [10, 4],
  planks: [11, 3],
  leaves: [12, 3],
  plaster: [13, 2.4],
  snow: [14, 2.6],
  water: [15, 1.1],
  facade: [16, 2.4],
  pavers: [17, 3],
  matte: [18, 0.6],
  marble: [19, 1.2],
  bark: [20, 5],
  siding: [21, 2.6],
  shingle: [22, 3],
  pool: [23, 1.1],
  deck: [24, 2]
};
const TEXFRAG = `precision highp float; varying vec2 vUv; uniform int kind; uniform int outp; uniform float strength; ${NOISE}
vec2 brick(vec2 uv,vec2 n,out vec2 id){vec2 p=uv*n;float r=floor(p.y);p.x+=mod(r,2.)*.5+floor(h21(vec2(r,7.))*2.)*.25;id=vec2(mod(floor(p.x),n.x),r);return fract(p);}
float edge(vec2 f,vec2 sz,float w){vec2 d=min(f,1.-f)*sz;return smoothstep(0.,w,min(d.x,d.y));}
vec4 S(vec2 uv){ // height, tone, roughness, second colour
 uv=fract(uv);float n=fbm(uv*8.,8.),m=fbm(uv*32.+3.,32.),l=fbm(uv*3.+9.,3.);
 if(kind==0){vec2 id;vec2 f=brick(uv,vec2(2.,4.),id);float e=edge(f,vec2(2.,1.),.035+.03*n);float t=h21(id+3.);float pit=smoothstep(.62,.72,m);
  return vec4(e*.8+n*.22-pit*.1+t*.12,.72+.24*t+.35*(n-.5)-.18*(1.-e)-.1*pit,.82+.12*n,l);}
 if(kind==1){vec2 p=uv*2.;vec2 id=mod(floor(p),2.);vec2 f=fract(p);float e=edge(f,vec2(2.),.03);vec2 g=abs(f-.5);float q=max(g.x,g.y);float inl=smoothstep(.012,.0,abs(q-.4)-.006);
  float dm=abs(g.x+g.y-.31);float dia=(mod(id.x+id.y,2.)<.5)?smoothstep(.01,.0,dm-.006):0.;float t=h21(id+11.);float wear=smoothstep(.35,.7,l);
  return vec4(e*.7+n*.12-max(inl,dia)*.22+t*.05,.78+.18*t+.4*(n-.5)-.2*(1.-e)-.28*max(inl,dia),.62+.3*n-.18*wear,l);}
 if(kind==2){vec2 p=uv*vec2(2.,4.);vec2 f=fract(p);vec2 id=mod(floor(p),vec2(2.,4.));float e=edge(f,vec2(2.,1.),.02);vec2 rv=abs(f-.5);float rr=length((rv-vec2(.46,.41))*vec2(2.,1.));float rivet=smoothstep(.035,.02,rr);
  float st=fbm(vec2(uv.x*24.,uv.y*2.),24.);float pat=smoothstep(.36,.66,l*.6+st*.5);return vec4(e*.5+rivet*.5+n*.08,.8+.5*(n-.5)-.25*(1.-e)+.15*h21(id),.38+.4*pat+.15*n,pat);}
 if(kind==3){float c=fbm(uv*16.,16.);return vec4(n*.3+c*.2,.8+.6*(c-.5),.45+.35*n,l);}
 if(kind==4){float s=fbm(vec2(uv.x*4.,uv.y*20.),20.);return vec4(n*.9+s*.6+m*.2,.6+.9*(s-.4)+.4*(n-.5),.95,l);}
 if(kind==6){vec2 p=uv*vec2(1.,2.);vec2 f=fract(p);float e=edge(f,vec2(4.,2.),.025);vec2 g=abs(f-.5)*vec2(4.,2.);float hole=smoothstep(.055,.035,length(g-vec2(1.35,.62)));float st=fbm(vec2(uv.x*20.,uv.y*2.+4.),20.);float bub=smoothstep(.7,.78,m);
  return vec4(e*.45-hole*.6+n*.10-bub*.10,.84+.35*(n-.5)-.22*(1.-e)-.4*hole-.25*smoothstep(.5,.8,st)+.06*h21(floor(p)),.74+.18*n,smoothstep(.35,.75,l*.6+st*.4));}
 if(kind==7){float w=abs(fract(uv.x*16.)-.5)*2.;float r=smoothstep(.28,.62,w);vec2 f=fract(uv*vec2(1.,1.));float fr=smoothstep(.0,.012,min(f.y,1.-f.y));float rust=smoothstep(.58,.72,n*.55+m*.25+l*.3);
  return vec4(r*.55*fr+.05*n,.80+.16*r+.2*(n-.5)-.25*(1.-fr),.42+.4*rust+.12*n,rust);}
 if(kind==8){float g=fbm(uv*96.,96.);float a=abs(fbm(uv*5.+2.,5.)-.5);float cr=smoothstep(.012,.0,a)*smoothstep(.45,.6,l);float wet=smoothstep(.50,.60,fbm(uv*2.+31.,2.));
  return vec4((g*.35-cr*.5)*(1.-wet*.85),.78+.5*(g-.5)-.35*cr-.28*wet,mix(.9,.10,wet),l);}
 if(kind==9){vec2 p=uv*2.;vec2 f=fract(p);float e=edge(f,vec2(2.),.02);vec2 q=uv*32.;vec2 c=floor(q);vec2 r=fract(q)-.5;float o=mod(c.x+c.y,2.)<.5?1.:-1.;vec2 k=vec2(r.x+o*r.y,r.x-o*r.y)*.7071;float st=smoothstep(1.,.75,length(k/vec2(.40,.11)));
  return vec4(e*.4+st*.28*e,.78+.14*st-.3*(1.-e)+.3*(n-.5),.40+.25*n+.1*(1.-st),smoothstep(.45,.75,l*.6+n*.4));}
 if(kind==10){float b=fbm(vec2(uv.x*64.,uv.y*64.),64.),c=fbm(uv*128.+7.,128.);return vec4(n*.6+b*.35+c*.3,.55+.55*b+.35*(c-.5),.95,smoothstep(.35,.65,l*.55+n*.45));}
 if(kind==11){vec2 p=uv*vec2(1.,12.);float r=floor(p.y);p.x+=h21(vec2(r,3.));vec2 f=vec2(fract(p.x),fract(p.y));float e=edge(f,vec2(4.,.33),.014);float gr=fbm(vec2(uv.x*6.,uv.y*96.),96.);float t=h21(vec2(r,9.));
  return vec4(e*.5+gr*.16,.62+.34*t+.5*(gr-.5)-.35*(1.-e),.72+.2*gr,t*.6+l*.3);}
 if(kind==12){float b=fbm(uv*20.,20.),c=vn(uv*48.,48.),d=vn(uv*24.+5.,24.);float h=max(c,d);return vec4(h*.9+b*.4,.42+.75*h*b*1.4,.8,smoothstep(.3,.7,b*.5+l*.5));}
 if(kind==13){float cr=smoothstep(.60,.64,n*.6+l*.5);vec2 id;vec2 f=brick(uv,vec2(6.,14.),id);float e=edge(f,vec2(.66,.28),.03);float w=fbm(uv*12.+40.,12.);
  return vec4(mix(.62+w*.10,e*.35+.08*m,cr),mix(.90+.22*(w-.5)+.1*(l-.5),.66+.2*h21(id)-.2*(1.-e),cr),.9,cr);}
 if(kind==14){float d=fbm(uv*vec2(5.,9.)+3.,45.);float s=fbm(uv*64.,64.);return vec4(d*.55+s*.06,.90+.16*(d-.5)+.08*(s-.5),.62+.3*s,smoothstep(.5,.75,l));}
 if(kind==15){float a=fbm(uv*10.+n*1.,10.);return vec4(a*.5,.8+.3*(a-.5),.06,l);}
 if(kind==16){vec2 p=uv*vec2(2.,1.);vec2 f=fract(p);vec2 g=min(f,1.-f)*vec2(2.,4.);float win=smoothstep(.16,.19,g.x)*smoothstep(.55,.60,g.y);return vec4(.5-win*.4,mix(.85+.2*(n-.5),.16,win),mix(.8,.08,win),win);}
 if(kind==17){vec2 id;vec2 f=brick(uv,vec2(4.,6.),id);float e=edge(f,vec2(1.,.67),.03+.03*n);float t=h21(id+5.);return vec4(e*.5+n*.2+t*.10,.74+.28*t+.3*(n-.5)-.28*(1.-e),.80+.15*n-.15*e*t,l*.7+t*.3);}
 if(kind==19){vec2 id;vec2 f=brick(uv,vec2(2.,2.),id);float e=edge(f,vec2(2.),.028);float a=abs(fbm(uv*3.+n*1.6+h21(id)*3.,3.)-.5),c=abs(fbm(uv*7.+m*.7,7.)-.5);float ve=smoothstep(.022,.0,a)*.55+smoothstep(.09,.0,a)*.14+smoothstep(.012,.0,c)*.3;
  return vec4(e*.4+n*.03,.90+.08*h21(id+2.)+.1*(l-.5)-.35*(1.-e)-.12*ve,.42+.25*n,clamp(ve,0.,1.));}
 if(kind==20){float r=fbm(vec2(uv.x*22.+n*2.4,uv.y*4.),22.),c=fbm(vec2(uv.x*44.,uv.y*8.+n*3.),44.);return vec4(r*1.1+c*.25,.35+.95*r+.25*(c-.5),.95,smoothstep(.45,.7,l*.6+n*.4));}
 if(kind==21){float y=uv.y*20.,f=fract(y);float t=h21(vec2(floor(y),4.));return vec4((1.-f)*.42,.90+.06*t+.08*(n-.5)-.38*smoothstep(.10,.0,f)-.12*smoothstep(.86,1.,f),.72+.15*n,l*.5);}
 if(kind==22){vec2 id;vec2 f=brick(uv,vec2(10.,12.),id);float t=h21(id+7.);float g=smoothstep(.0,.05,min(f.x,1.-f.x));return vec4((1.-f.y)*.5*g+t*.12,.62+.36*t+.2*(m-.5)-.4*smoothstep(.12,.0,f.y)-.25*(1.-g),.85,t*.7+l*.3);}
 if(kind==23){vec2 q=uv+vec2(n-.5,m-.5)*.05;float a=1.-abs(vn(q*9.,9.)*2.-1.),b=1.-abs(vn(q*13.+5.,13.)*2.-1.);float web=pow(a,7.)*.7+pow(b,7.)*.5;return vec4(n*.5,.68+.3*web+.2*(l-.5),.06,clamp(web,0.,1.));}
 if(kind==24){vec2 id;vec2 f=brick(uv,vec2(2.,2.),id);float e=edge(f,vec2(2.),.03),t=h21(id+2.);vec2 g=(.5-abs(f-.5))*2.;float bolt=smoothstep(.035,.02,length(g-.13));float seam=smoothstep(.012,.0,abs(g.x-.62))*step(.5,t);
  return vec4(e*.45+bolt*.2-seam*.2+n*.04,.80+.14*t+.14*(n-.5)-.34*(1.-e)-.16*seam-.12*bolt,.46+.2*n,l);}
 if(kind==18)return vec4(m*.12,.92+.05*(m-.5),.82+.1*m,.4);
 return vec4(n*.15,.85+.4*(n-.5),.3+.3*m,l);
}
void main(){vec4 s=S(vUv);if(outp==1){float e=1./1024.;float hx=S(vUv+vec2(e,0)).x-s.x,hy=S(vUv+vec2(0,e)).x-s.x;vec3 n=normalize(vec3(-hx*strength*22.,-hy*strength*22.,1.));gl_FragColor=vec4(n*.5+.5,1.);return;}
 gl_FragColor=vec4(clamp(s.y,0.,1.),clamp(s.z,0.,1.),clamp(s.w,0.,1.),1.);}`;

/** Slots with rounded shapes. They blend three projections, because flat texture coordinates smear where a surface curves. */
const ROUND = new Set(['rock', 'leaf']);

/** Owns the texture cache and one material per slot. */
export class Surfaces {
  constructor(renderer) {
    this.gl = renderer;
    this.cache = new Map();
    this.u = {};
    this.mats = {};
    this.lamp = { value: new THREE.Color() };
    this.scene = new THREE.Scene();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.gen = new THREE.ShaderMaterial({
      uniforms: { kind: { value: 0 }, outp: { value: 0 }, strength: { value: 3 } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: TEXFRAG,
      depthTest: false
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.gen));
    for (const m of MATS) this.mats[m] = LIGHTS[m] ? new THREE.MeshBasicMaterial({ fog: false }) : this.material(m);
  }
  /** colour data and normal map, rendered on first use */
  texture(name) {
    if (this.cache.has(name)) return this.cache.get(name);
    const [kind, strength] = KIND[name],
      pair = [],
      old = this.gl.getRenderTarget();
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
      const u = this.gen.uniforms;
      u.kind.value = kind;
      u.outp.value = o;
      u.strength.value = strength;
      this.gl.setRenderTarget(rt);
      this.gl.render(this.scene, this.cam);
      pair.push(rt);
    }
    this.gl.setRenderTarget(old);
    this.cache.set(name, pair);
    return pair;
  }
  /** Switches every slot to a map's colours and textures and frees the ones no longer used. */
  apply(T) {
    const used = new Set();
    for (const m in LIGHTS) this.mats[m].color.setRGB(...T[LIGHTS[m]]);
    this.lamp.value.setRGB(...T.windowCol);
    for (const m in this.u) {
      const t = T.tex[m],
        [a, b] = this.texture(t),
        mat = this.mats[m],
        u = this.u[m];
      used.add(t);
      mat.map = a.texture;
      mat.normalMap = b.texture;
      mat.metalness = T.metal[m];
      mat.transparent = m === 'water';
      mat.opacity = mat.transparent ? T.clear : 1;
      u.cA.value.setRGB(...T.pal[m][0]);
      u.cB.value.setRGB(...T.pal[m][1]);
      u.sharp.value = t === 'copper' || t === 'ribbed' || t === 'plaster' ? 1 : 0;
    }
    for (const [k, pair] of this.cache)
      if (!used.has(k)) {
        pair.forEach(r => r.dispose());
        this.cache.delete(k);
      }
  }
  /** water drifts and swells a little; t in seconds */
  flow(t) {
    for (const k of ['water', 'pool'])
      for (const rt of this.cache.get(k) || []) rt.texture.offset.set(t * 0.012, t * 0.007 + Math.sin(t * 0.7) * 0.006);
  }
  material(name) {
    const u = (this.u[name] = { cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() }, sharp: { value: 0 } }),
      white = (this.white ||= new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1));
    white.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ map: white, normalMap: white, roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9) });
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, { lamp: this.lamp });
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec3 gi; varying vec3 vGi; varying vec3 vWp;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGi=gi*gi*2.1; vWp=position;');
      // the shadow map cannot shade a face that looks away from the sun, so normal-map grooves there would catch sunlight
      const lights = THREE.ShaderChunk.lights_fragment_begin.replace(
        'getDirectionalLightInfo( directionalLight, directLight );',
        'getDirectionalLightInfo( directionalLight, directLight );\n float facing=dot(nonPerturbedNormal,directLight.direction); directLight.color*=smoothstep(.0,.10,facing); directLight.visible=facing>.0;'
      );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vGi; varying vec3 vWp; uniform vec3 cA,cB,lamp; uniform float sharp; vec3 tx; ${NOISE}`
        )
        .replace(
          '#include <map_fragment>',
          `tx=texture2D(map,vMapUv).rgb; float macro=vn(vWp.xz*.23+vWp.y*.17,512.)*.6+vn(vWp.zx*.71+vWp.y*.4,512.)*.4;
          float pt=clamp(tx.b*1.15+(macro-.5)*.9-.05,0.,1.); float two=mix(pt*.8,smoothstep(.12,.55,${name === 'facade' ? '0.' : 'mix(pt,tx.b,step(.5,sharp)*.6)'}),sharp);
          diffuseColor.rgb=mix(cA,cB,two)*tx.r*(.86+.3*macro); float dirt=smoothstep(.55,.12,dot(vGi,vec3(.333))); diffuseColor.rgb*=mix(1.,.72,dirt);`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(tx.g,.06,1.);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-.75*sharp*two);')
        .replace('#include <lights_fragment_begin>', lights)
        .replace(
          '#include <lights_fragment_maps>',
          `#include <lights_fragment_maps>
          #if defined(USE_ENVMAP)
          iblIrradiance=vec3(0.); radiance*=clamp(dot(vGi,vec3(.333))*2.6,0.05,1.);
          #endif
          irradiance+=vGi*PI;`
        );
      if (ROUND.has(name)) {
        s.vertexShader = s.vertexShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWn;')
          .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWn=normal;');
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec3 vWn; vec3 tw;')
          .replace(
            'tx=texture2D(map,vMapUv).rgb;',
            `tw=pow(abs(normalize(vWn)),vec3(5.)); tw/=tw.x+tw.y+tw.z; vec3 q=vWp*.25;
          tx=texture2D(map,q.zy).rgb*tw.x+texture2D(map,q.xz).rgb*tw.y+texture2D(map,q.xy).rgb*tw.z;`
          )
          .replace(
            '#include <normal_fragment_maps>',
            `vec2 nx=texture2D(normalMap,q.zy).xy*2.-1.,ny=texture2D(normalMap,q.xz).xy*2.-1.,nz=texture2D(normalMap,q.xy).xy*2.-1.;
          vec3 bend=vec3(0.,nx.y,nx.x)*tw.x+vec3(ny.x,0.,ny.y)*tw.y+vec3(nz.xy,0.)*tw.z;
          normal=normalize((viewMatrix*vec4(normalize(vWn)+bend*normalScale.x,0.)).xyz);`
          );
      }
      if (name === 'facade')
        s.fragmentShader = s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec2 wc=floor(vMapUv*vec2(2.,1.)); float on=h21(mod(wc,97.)+3.); float fl=h21(vec2(mod(wc.y,89.),5.)); totalEmissiveRadiance+=lamp*smoothstep(.5,.9,tx.b)*(step(.70-.25*step(.8,fl),on)*(.25+.75*h21(mod(wc,83.)+9.)));`
        );
    };
    m.customProgramCacheKey = () => (name === 'facade' ? 'surf_facade' : ROUND.has(name) ? 'surf_round' : 'surf');
    return m;
  }
}
