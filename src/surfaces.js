// Procedural surface textures and the level material. A map picks a texture per material slot through theme.tex.
import * as THREE from 'three';
import { MATS, LIGHTS, MATERIALS, isClear } from './theme.js';
import { SPACE } from './space.js';
import { BAND, SORTS } from './flora.js';

export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p,float per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 float a=h21(mod(i,per)),b=h21(mod(i+vec2(1,0),per)),c=h21(mod(i+vec2(0,1),per)),d=h21(mod(i+vec2(1,1),per));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm(vec2 p,float per){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn(p,per);p*=2.;per*=2.;a*=.5;}return s;}`;

/**
 * The `kind` of every entry in MATERIALS is a branch in here. Every texture tiles once per 4 metres, so noise has to repeat after as many cells as fit
 * on it: vn and fbm for as many both ways, vn2 and fbm2 for another number along x and y. Otherwise a line runs through every map at each tile.
 */
const TEXFRAG = `precision highp float; varying vec2 vUv; uniform int kind; uniform int outp; uniform float strength; ${NOISE}
vec2 brick(vec2 uv,vec2 n,out vec2 id){vec2 p=uv*n;float r=floor(p.y);p.x+=mod(r,2.)*.5+floor(h21(vec2(r,7.))*2.)*.25;id=vec2(mod(floor(p.x),n.x),r);return fract(p);}
float edge(vec2 f,vec2 sz,float w){vec2 d=min(f,1.-f)*sz;return smoothstep(0.,w,min(d.x,d.y));}
float vn2(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(mod(i,per)),h21(mod(i+vec2(1,0),per)),f.x),mix(h21(mod(i+vec2(0,1),per)),h21(mod(i+vec2(1,1),per)),f.x),f.y);}
float fbm2(vec2 p,vec2 per){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*vn2(p,per);p*=2.;per*=2.;a*=.5;}return s;}
float fibre(vec2 uv,vec2 per){return vn2(uv*per,per)*.5+vn2(uv*per*2.+5.,per*2.)*.3+vn2(uv*per*4.+9.,per*4.)*.2;}
vec4 S(vec2 uv){ // height, tone, roughness, second colour
 uv=fract(uv);float n=fbm(uv*8.,8.),m=fbm(uv*32.+3.,32.),l=fbm(uv*3.+9.,3.);
 if(kind==0){vec2 id;vec2 f=brick(uv,vec2(2.,4.),id);float e=edge(f,vec2(2.,1.),.035+.03*n);float t=h21(id+3.);float pit=smoothstep(.62,.72,m);
  return vec4(e*.8+n*.22-pit*.1+t*.12,.72+.24*t+.35*(n-.5)-.18*(1.-e)-.1*pit,.82+.12*n,l);}
 if(kind==1){vec2 p=uv*2.;vec2 id=mod(floor(p),2.);vec2 f=fract(p);float e=edge(f,vec2(2.),.03);vec2 g=abs(f-.5);float q=max(g.x,g.y);float inl=smoothstep(.012,.0,abs(q-.4)-.006);
  float dm=abs(g.x+g.y-.31);float dia=(mod(id.x+id.y,2.)<.5)?smoothstep(.01,.0,dm-.006):0.;float t=h21(id+11.);float wear=smoothstep(.35,.7,l);
  return vec4(e*.7+n*.12-max(inl,dia)*.22+t*.05,.78+.18*t+.4*(n-.5)-.2*(1.-e)-.28*max(inl,dia),.62+.3*n-.18*wear,l);}
 if(kind==2){vec2 p=uv*vec2(2.,4.);vec2 f=fract(p);vec2 id=mod(floor(p),vec2(2.,4.));float e=edge(f,vec2(2.,1.),.02);vec2 rv=abs(f-.5);float rr=length((rv-vec2(.46,.41))*vec2(2.,1.));float rivet=smoothstep(.035,.02,rr);
  float st=fbm2(uv*vec2(24.,2.),vec2(24.,2.));float pat=smoothstep(.36,.66,l*.6+st*.5);return vec4(e*.5+rivet*.5+n*.08,.8+.5*(n-.5)-.25*(1.-e)+.15*h21(id),.38+.4*pat+.15*n,pat);}
 if(kind==3){float c=fbm(uv*16.,16.);return vec4(n*.3+c*.2,.8+.6*(c-.5),.45+.35*n,l);}
 if(kind==4){float s=fbm2(uv*vec2(4.,20.),vec2(4.,20.));return vec4(n*.9+s*.6+m*.2,.6+.9*(s-.4)+.4*(n-.5),.95,l);}
 if(kind==6){vec2 p=uv*vec2(1.,2.);vec2 f=fract(p);float e=edge(f,vec2(4.,2.),.025);vec2 g=abs(f-.5)*vec2(4.,2.);float hole=smoothstep(.055,.035,length(g-vec2(1.35,.62)));float st=fbm2(uv*vec2(20.,2.)+vec2(0.,4.),vec2(20.,2.));float bub=smoothstep(.7,.78,m);
  return vec4(e*.45-hole*.6+n*.10-bub*.10,.84+.35*(n-.5)-.22*(1.-e)-.4*hole-.25*smoothstep(.5,.8,st)+.06*h21(floor(p)),.74+.18*n,smoothstep(.35,.75,l*.6+st*.4));}
 if(kind==7){float w=abs(fract(uv.x*16.)-.5)*2.;float r=smoothstep(.28,.62,w);vec2 f=fract(uv*vec2(1.,1.));float fr=smoothstep(.0,.012,min(f.y,1.-f.y));float rust=smoothstep(.58,.72,n*.55+m*.25+l*.3);
  return vec4(r*.55*fr+.05*n,.80+.16*r+.2*(n-.5)-.25*(1.-fr),.42+.4*rust+.12*n,rust);}
 if(kind==8){float g=fbm(uv*96.,96.);float a=abs(fbm(uv*5.+2.,5.)-.5);float cr=smoothstep(.012,.0,a)*smoothstep(.45,.6,l);float wet=smoothstep(.50,.60,fbm(uv*2.+31.,2.));
  return vec4((g*.35-cr*.5)*(1.-wet*.85),.78+.5*(g-.5)-.35*cr-.28*wet,mix(.9,.10,wet),l);}
 if(kind==9){vec2 p=uv*2.;vec2 f=fract(p);float e=edge(f,vec2(2.),.02);vec2 q=uv*32.;vec2 c=floor(q);vec2 r=fract(q)-.5;float o=mod(c.x+c.y,2.)<.5?1.:-1.;vec2 k=vec2(r.x+o*r.y,r.x-o*r.y)*.7071;float st=smoothstep(1.,.75,length(k/vec2(.40,.11)));
  return vec4(e*.4+st*.28*e,.78+.14*st-.3*(1.-e)+.3*(n-.5),.40+.25*n+.1*(1.-st),smoothstep(.45,.75,l*.6+n*.4));}
 if(kind==10){float b=fbm(vec2(uv.x*64.,uv.y*64.),64.),c=fbm(uv*128.+7.,128.);return vec4(n*.6+b*.35+c*.3,.55+.55*b+.35*(c-.5),.95,smoothstep(.35,.65,l*.55+n*.45));}
 if(kind==11){vec2 p=uv*vec2(1.,12.);float r=floor(p.y);p.x+=h21(vec2(r,3.));vec2 f=vec2(fract(p.x),fract(p.y));float e=edge(f,vec2(4.,.33),.014);float gr=fbm2(uv*vec2(6.,96.),vec2(6.,96.));float t=h21(vec2(r,9.));
  return vec4(e*.5+gr*.16,.62+.34*t+.5*(gr-.5)-.35*(1.-e),.72+.2*gr,t*.6+l*.3);}
 if(kind==12){float b=fbm(uv*20.,20.),c=vn(uv*48.,48.),d=vn(uv*24.+5.,24.);float h=max(c,d);return vec4(h*.9+b*.4,.42+.75*h*b*1.4,.8,smoothstep(.3,.7,b*.5+l*.5));}
 if(kind==13){float cr=smoothstep(.60,.64,n*.6+l*.5);vec2 id;vec2 f=brick(uv,vec2(6.,14.),id);float e=edge(f,vec2(.66,.28),.03);float w=fbm(uv*12.+40.,12.);
  return vec4(mix(.62+w*.10,e*.35+.08*m,cr),mix(.90+.22*(w-.5)+.1*(l-.5),.66+.2*h21(id)-.2*(1.-e),cr),.9,cr);}
 if(kind==14){float d=fbm2(uv*vec2(5.,9.)+3.,vec2(5.,9.));float s=fbm(uv*64.,64.);return vec4(d*.55+s*.06,.90+.16*(d-.5)+.08*(s-.5),.62+.3*s,smoothstep(.5,.75,l));}
 if(kind==15){float a=fbm(uv*10.+n*1.,10.);return vec4(a*.5,.8+.3*(a-.5),.06,l);}
 if(kind==16){vec2 p=uv*vec2(2.,1.);vec2 f=fract(p);vec2 g=min(f,1.-f)*vec2(2.,4.);float win=smoothstep(.16,.19,g.x)*smoothstep(.55,.60,g.y);return vec4(.5-win*.4,mix(.85+.2*(n-.5),.16,win),mix(.8,.08,win),win);}
 if(kind==17){vec2 id;vec2 f=brick(uv,vec2(4.,6.),id);float e=edge(f,vec2(1.,.67),.03+.03*n);float t=h21(id+5.);return vec4(e*.5+n*.2+t*.10,.74+.28*t+.3*(n-.5)-.28*(1.-e),.80+.15*n-.15*e*t,l*.7+t*.3);}
 if(kind==19){vec2 id;vec2 f=brick(uv,vec2(2.,2.),id);float e=edge(f,vec2(2.),.028);float a=abs(fbm(uv*3.+n*1.6+h21(id)*3.,3.)-.5),c=abs(fbm(uv*7.+m*.7,7.)-.5);float ve=smoothstep(.022,.0,a)*.55+smoothstep(.09,.0,a)*.14+smoothstep(.012,.0,c)*.3;
  return vec4(e*.4+n*.03,.90+.08*h21(id+2.)+.1*(l-.5)-.35*(1.-e)-.12*ve,.42+.25*n,clamp(ve,0.,1.));}
 if(kind==20){ // long plates with furrows between them: how far the two nearest plates are away says where a furrow runs
  vec2 per=vec2(22.,5.),q=uv*per+vec2((vn(uv*6.,6.)-.5)*.8+(vn(uv*18.,18.)-.5)*.45,(vn(uv*8.+3.,8.)-.5)*.6);float a=9.,b=9.,t=0.;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=floor(q)+vec2(i,j),g=mod(c,per);float d=length(c+.1+.8*vec2(h21(g+3.),h21(g+17.))-q);if(d<a){b=a;a=d;t=h21(g+29.);}else b=min(b,d);}
  float f=fibre(uv,vec2(56.,7.)),e=smoothstep(.02,.34,b-a+(f-.5)*.12);
  t*=e;return vec4(e*.55+f*.3+t*.1,.46+.36*e+.12*t+.34*(f-.5),.95,smoothstep(.35,.75,l*.5+t*.4));}
 if(kind==21){float y=uv.y*20.,f=fract(y);float t=h21(vec2(floor(y),4.));return vec4((1.-f)*.42,.90+.06*t+.08*(n-.5)-.38*smoothstep(.10,.0,f)-.12*smoothstep(.86,1.,f),.72+.15*n,l*.5);}
 if(kind==22){vec2 id;vec2 f=brick(uv,vec2(10.,12.),id);float t=h21(id+7.);float g=smoothstep(.0,.05,min(f.x,1.-f.x));return vec4((1.-f.y)*.5*g+t*.12,.62+.36*t+.2*(m-.5)-.4*smoothstep(.12,.0,f.y)-.25*(1.-g),.85,t*.7+l*.3);}
 if(kind==23){vec2 q=uv+vec2(n-.5,m-.5)*.05;float a=1.-abs(vn(q*9.,9.)*2.-1.),b=1.-abs(vn(q*13.+5.,13.)*2.-1.);float web=pow(a,7.)*.7+pow(b,7.)*.5;return vec4(n*.5,.68+.3*web+.2*(l-.5),.06,clamp(web,0.,1.));}
 if(kind==24){vec2 id;vec2 f=brick(uv,vec2(2.,2.),id);float e=edge(f,vec2(2.),.03),t=h21(id+2.);vec2 g=(.5-abs(f-.5))*2.;float bolt=smoothstep(.035,.02,length(g-.13));float seam=smoothstep(.012,.0,abs(g.x-.62))*step(.5,t);
  return vec4(e*.45+bolt*.2-seam*.2+n*.04,.80+.14*t+.14*(n-.5)-.34*(1.-e)-.16*seam-.12*bolt,.46+.2*n,l);}
 if(kind==25){vec2 p=uv*vec2(72.,8.);float r=floor(p.y),y=fract(p.y);p.x+=h21(vec2(r,1.))*72.;float i=floor(p.x);p.x+=(h21(vec2(mod(i,72.),r+20.))-.5)*.3;i=mod(floor(p.x),72.);float f=fract(p.x),t=h21(vec2(i,r)),c=h21(vec2(i,r+40.)),tall=.62+.24*h21(vec2(floor(i/3.),r+60.))+.05*c;
  float in_=step(y,tall),back=sqrt(max(0.,1.-pow(2.*f-1.,2.))),band=step(.45,t)*(smoothstep(.022,.012,abs(y-tall*.78))+smoothstep(.022,.012,abs(y-tall*.18)));
  return vec4(in_*(.25+.6*back),in_*(.42+.5*t)*(.45+.55*smoothstep(0.,.55,back))+in_*band*.35*back+.05,mix(.95,.62-.2*band,in_),c);}
 if(kind==26){float a=fibre(uv+vec2(0.,(n-.5)*.03),vec2(6.,72.)),b=fibre(uv+vec2(0.,(l-.5)*.2),vec2(9.,56.));float f=max(a,b);return vec4(f*.8,.52+.75*(f-.2)+.15*(n-.5),.95,b);}
 if(kind==18)return vec4(m*.12,.92+.05*(m-.5),.82+.1*m,.4);
 return vec4(n*.15,.85+.4*(n-.5),.3+.3*m,l);
}
void main(){vec4 s=S(vUv);if(outp==1){float e=1./1024.;float hx=S(vUv+vec2(e,0)).x-s.x,hy=S(vUv+vec2(0,e)).x-s.x;vec3 n=normalize(vec3(-hx*strength*22.,-hy*strength*22.,1.));gl_FragColor=vec4(n*.5+.5,1.);return;}
 gl_FragColor=vec4(clamp(s.y,0.,1.),clamp(s.z,0.,1.),clamp(s.w,0.,1.),1.);}`;

/** what the shade gets of the baked light (2.1 would be all of it): less than in nature, so that sun and shade stay apart on every map */
const FILL = '1.85';

/** Slots with rounded shapes. They blend three projections, because flat texture coordinates smear where a surface curves. */
const ROUND = new Set(['rock', 'leaf']);

/**
 * What lies between the eye and a surface. `air` holds the haze per metre, how fast it thins out with height and the strength of the shafts
 * of sunlight, which are looked up in the shadow map in a few steps along the way.
 */
const AIR = `
uniform vec3 airCol,sunHaze,sunV; uniform vec4 air; uniform mat4 sunM;
vec3 through(vec3 c,vec3 p){
 vec3 ray=p-cameraPosition; float len=length(ray); ray/=len;
 float s=max(dot(ray,sunV),0.), low=exp(-max(0.,.5*(p.y+cameraPosition.y))*air.y);
 c=mix(c,mix(airCol,sunHaze,.75*s*s*s*s),1.-exp(-len*air.x*low-len*len*fogDensity*fogDensity));
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
 if(air.z>0.){
  float far=min(len,24.),o=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),n=0.;
  for(int i=0;i<10;i++){vec4 q=sunM*vec4(cameraPosition+ray*far*(float(i)+o)*.1,1.); n+=step(q.z,unpackRGBAToDepth(texture2D(directionalShadowMap[0],q.xy)));}
  c+=sunHaze*air.z*n*.1*far*(.35+.65*s*s);
 }
 #endif
 return c;}`;

/**
 * Blades and leaves are drawn many at a time (flora.js): `root`, `up` and `gi` say where one grows, `luck` holds turn, size, shade and lean.
 * vTip: shade from root to tip, and the shade of its own. `stay`: 1 for a plant that is there, less for one that is about to go because of the
 * distance, 0 when it may be left out; it depends on where the plant is and on nothing else, so none of them ever pops up.
 */
const fade = sort => `smoothstep(${SORTS[sort].fade[1].toFixed(1)}*sown.w,${SORTS[sort].fade[0].toFixed(1)}*sown.w,away)`;
const plant = (shape, normal) => v =>
  v
    .replace(
      '#include <common>',
      '#include <common>\nattribute vec3 root,up; attribute vec4 luck; attribute float rank; uniform float time; uniform vec4 sown; varying vec2 vTip;'
    )
    .replace('#include <uv_vertex>', 'vMapUv=root.xz*.25;')
    .replace('#include <beginnormal_vertex>', `vec3 objectNormal=${normal};`)
    .replace(
      '#include <begin_vertex>',
      `vGi=gi*gi*${FILL}; vWp=root; vWn=up; float turn=luck.x*6.2832,cs=cos(turn),sn=sin(turn),gust=sin(time*1.3+root.x*.35+root.z*.22)*.6+sin(time*2.9+root.x*1.1+luck.w*6.)*.4;
      vTip=vec2(1.,.82+.36*luck.z); float away=distance(root,cameraPosition),sparse=1.+max(0.,away-sown.y)*sown.z,grown=sqrt(sparse),stay=step(rank,sown.x)*clamp((1.+${BAND}-rank/sown.x*sparse)/${BAND},0.,1.); vec3 transformed; ${shape}`
    );
const PLANT = {
  // a tuft: thin blades that bend over with their height. Far away the ground alone will do
  blades: plant(
    `vec3 q=position*vec3(1.,.55+.75*luck.y,1.); q.xz=mat2(cs,sn,-sn,cs)*q.xz; float k=position.y*5.; q.xz*=grown; q.xz+=(vec2(gust*.035)+(luck.wz-.5)*.10)*k*k;
     transformed=root+q*stay*${fade('blades')}; vTip.x=.62+.75*min(k,1.);`,
    'up'
  ),
  // a sprig that sits on the crown at an angle and trembles
  leaves: plant(
    `vec3 t=normalize(abs(up.y)>.9?vec3(1.,0.,0.):vec3(up.z,0.,-up.x)),b=cross(up,t),q=position*(.65+.7*luck.y)*grown*stay;
     vec3 side=t*cs+b*sn,ahead=normalize(cross(side,up)*(1.-.5*luck.w)+up*(.25+.75*luck.w)),face=cross(ahead,side);
     transformed=root+side*q.x+ahead*(q.y+gust*.02*position.y*4.*stay)+face*q.z; vTip.x=.78+.34*uv.y;`,
    'normalize(up+vec3(0.,.25,0.)+(luck.zxy-.5)*1.1)'
  ),
  fallen: plant(
    `vec3 t=normalize(abs(up.y)>.9?vec3(1.,0.,0.):vec3(up.z,0.,-up.x)),b=cross(up,t),q=position*(.6+luck.y)*stay*${fade('fallen')};
     transformed=root+t*(q.x*cs-q.z*sn)+b*(q.x*sn+q.z*cs)+up*q.y;`,
    'up'
  )
};
/** water: two layers of ripples that drift apart, clear where it is shallow, foam where it meets a wall or a bank */
const WATER = f =>
  f
    .replace(
      'float dirt=',
      `float bank=near(vWp),lap=vn(vWp.xz*2.6+vec2(time*.35,-time*.2),512.)*.6+vn(vWp.xz*7.-time*.5,512.)*.4;
       float foam=smoothstep(.30,.02,bank+(lap-.5)*.34+.05*sin(time*1.1+vWp.x+vWp.z))*step(.5,vWn.y);
       diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.68,.7),foam*.75); diffuseColor.a=mix(mix(diffuseColor.a*.62,diffuseColor.a,smoothstep(.05,.5,bank)),.92,foam); float dirt=`
    )
    .replace('clamp(tx.g,.06,1.)', 'mix(.07,.8,foam)')
    .replace(
      '#include <normal_fragment_maps>',
      `vec2 ra=texture2D(normalMap,vWp.xz*.21+vec2(time*.021,time*.013)).xy+texture2D(normalMap,vWp.zx*.13-vec2(time*.017,-time*.011)).xy-1.;
       if(vWn.y>.5)normal=normalize((viewMatrix*vec4(ra.x*1.15,1.,ra.y*1.15,0.)).xyz);`
    )
    .replace(
      '#include <opaque_fragment>',
      `float glance=1.-max(0.,dot(normal,normalize(vViewPosition))); diffuseColor.a=mix(diffuseColor.a,1.,glance*glance*glance*glance*.8);\n#include <opaque_fragment>`
    );

/** Owns the texture cache and one material per slot. */
export class Surfaces {
  /** time and sun are shared with the rest of the world, `space` is what is known about the room around every point (space.js) */
  constructor(renderer, { time, sun, space }) {
    this.gl = renderer;
    this.shared = {
      ...space.u,
      time,
      sunV: { value: sun },
      sunM: { value: new THREE.Matrix4() },
      airCol: { value: new THREE.Color() },
      sunHaze: { value: new THREE.Color() },
      air: { value: new THREE.Vector4() },
      sown: { value: new THREE.Vector4() } // share, near, thin and reach, see flora.js
    };
    this.plants = {};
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
  /** colour data and normal map, rendered on first use; materials that look alike share them */
  texture(name) {
    const { kind, bump } = MATERIALS[name];
    if (this.cache.has(kind)) return this.cache.get(kind);
    const pair = [],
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
      u.strength.value = bump;
      this.gl.setRenderTarget(rt);
      this.gl.render(this.scene, this.cam);
      pair.push(rt);
    }
    this.gl.setRenderTarget(old);
    this.cache.set(kind, pair);
    return pair;
  }
  /** Draws the textures a map will need. A yield of true asks for a break until the next picture: this is work for the graphics card. */
  *ahead(T) {
    for (const name of new Set(Object.keys(this.u).map(m => T.tex[m])))
      if (!this.cache.has(MATERIALS[name].kind)) {
        this.texture(name);
        yield true;
      }
  }
  /** Switches every slot to a map's colours and textures and frees the ones no longer used. */
  apply(T) {
    const used = new Set();
    for (const m in LIGHTS) this.mats[m].color.setRGB(...T[LIGHTS[m]]);
    // only a front with windows has lit windows, not a slot that wears shingles or bark
    this.lamp.value.setRGB(...(T.tex.facade === 'facade' ? T.windowCol : [0, 0, 0]));
    this.shared.airCol.value.setRGB(...T.fog.col);
    this.shared.sunHaze.value.setRGB(...T.sky.halo);
    this.shared.air.value.set(T.fog.haze, T.fog.thin, T.fog.shafts, 0);
    for (const m in this.u) {
      const t = T.tex[m],
        [a, b] = this.texture(t),
        mat = this.mats[m],
        u = this.u[m];
      used.add(MATERIALS[t].kind);
      mat.map = a.texture;
      mat.normalMap = b.texture;
      mat.metalness = T.metal[m];
      if (mat.transparent !== isClear(T, m)) {
        mat.transparent = !mat.transparent;
        mat.needsUpdate = true; // glass is another shader than stone
      }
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
  /** The material of a slot; with `grows` for the blades or leaves on it, which take their colour and their light from where they are rooted. u: colours of its own */
  material(name, grows, u) {
    u ||= this.u[name] ||= { cA: { value: new THREE.Color() }, cB: { value: new THREE.Color() }, sharp: { value: 0 } };
    const white = (this.white ||= new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1)),
      round = ROUND.has(name),
      wet = name === 'water';
    white.needsUpdate = true;
    const m = new THREE.MeshStandardMaterial({ map: white, normalMap: grows ? null : white, roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9) });
    if (grows) m.side = THREE.DoubleSide;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u, this.shared, { lamp: this.lamp });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 gi; varying vec3 vGi,vWp,vWn;');
      s.vertexShader = grows
        ? PLANT[grows](s.vertexShader)
        : s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvGi=gi*gi*${FILL}; vWp=position; vWn=normal;`);
      // the shadow map cannot shade a face that looks away from the sun, so normal-map grooves there would catch sunlight
      const lights = THREE.ShaderChunk.lights_fragment_begin.replace(
        'getDirectionalLightInfo( directionalLight, directLight );',
        'getDirectionalLightInfo( directionalLight, directLight );\n float facing=dot(nonPerturbedNormal,directLight.direction); directLight.color*=smoothstep(.0,.10,facing); directLight.visible=facing>.0;'
      );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vGi,vWp,vWn; uniform vec3 cA,cB,lamp; uniform float sharp,time; vec3 tx; ${NOISE} ${SPACE}`
        )
        .replace('void main() {', `${AIR}\nvoid main() {`)
        .replace(
          '#include <map_fragment>',
          `tx=texture2D(map,vMapUv).rgb; float macro=vn(vWp.xz*.23+vWp.y*.17,512.)*.6+vn(vWp.zx*.71+vWp.y*.4,512.)*.4;
          float pt=clamp(tx.b*1.15+(macro-.5)*.9-.05,0.,1.); float two=mix(pt*.8,smoothstep(.12,.55,${name === 'facade' ? '0.' : 'mix(pt,tx.b,step(.5,sharp)*.6)'}),sharp);
          vec3 up=normalize(vWn); float open=${wet || grows === 'leaves' ? '1.' : '1.-shut(vWp,up)'};
          diffuseColor.rgb=mix(cA,cB,two)*tx.r*(.86+.3*macro); float dirt=smoothstep(.55,.12,dot(vGi,vec3(.333))*open); diffuseColor.rgb*=mix(1.,.72,dirt);
          // light goes back and forth between bright walls, so their corners stay brighter than dark ones and take on their colour
          vec3 al=min(diffuseColor.rgb*1.4,vec3(1.)),nook=max(vec3(open),((open*(2.0404*al-.3324)+(.6417-4.7951*al))*open+(2.7552*al+.6903))*open);`
        )
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(tx.g,.06,1.);')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=metalness*(1.-.75*sharp*two);')
        .replace('#include <lights_fragment_begin>', lights)
        .replace(
          '#include <lights_fragment_maps>',
          `#include <lights_fragment_maps>
          #if defined(USE_ENVMAP)
          iblIrradiance=vec3(0.); radiance*=clamp(dot(vGi,vec3(.333))*2.6,0.05,1.)*open;
          #endif
          irradiance+=vGi*nook*PI;`
        )
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb=through(gl_FragColor.rgb,vWp);');
      if (round)
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvec3 tw;').replace(
          'tx=texture2D(map,vMapUv).rgb;',
          `tw=pow(abs(normalize(vWn)),vec3(5.)); tw/=tw.x+tw.y+tw.z; vec3 q=vWp*.25;
          tx=texture2D(map,q.zy).rgb*tw.x+texture2D(map,q.xz).rgb*tw.y+texture2D(map,q.xy).rgb*tw.z;`
        );
      if (grows)
        s.fragmentShader = s.fragmentShader
          .replace('#include <common>', '#include <common>\nvarying vec2 vTip;')
          .replace('float dirt=', 'diffuseColor.rgb*=vTip.x*vTip.y; float dirt=')
          // lit like what it grows on, whichever side one looks at
          .replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;');
      else if (round)
        s.fragmentShader = s.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          `vec2 nx=texture2D(normalMap,q.zy).xy*2.-1.,ny=texture2D(normalMap,q.xz).xy*2.-1.,nz=texture2D(normalMap,q.xy).xy*2.-1.;
          vec3 bend=vec3(0.,nx.y,nx.x)*tw.x+vec3(ny.x,0.,ny.y)*tw.y+vec3(nz.xy,0.)*tw.z;
          normal=normalize((viewMatrix*vec4(normalize(vWn)+bend*normalScale.x,0.)).xyz);`
        );
      else if (wet) s.fragmentShader = WATER(s.fragmentShader);
      // from afar the bumps shrink below a pixel: what they lose in the smaller versions of the texture makes the surface duller instead of flicker
      else
        s.fragmentShader = s.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n roughnessFactor=min(1.,sqrt(roughnessFactor*roughnessFactor+1.6*max(0.,.985-length(texture2D(normalMap,vNormalMapUv).xyz*2.-1.))));'
        );
      if (name === 'facade')
        s.fragmentShader = s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          vec2 wc=floor(vMapUv*vec2(2.,1.)); float on=h21(mod(wc,97.)+3.); float fl=h21(vec2(mod(wc.y,89.),5.)); totalEmissiveRadiance+=lamp*smoothstep(.5,.9,tx.b)*(step(.70-.25*step(.8,fl),on)*(.25+.75*h21(mod(wc,83.)+9.)));`
        );
    };
    const key = ['surf', grows || (name === 'facade' || wet ? name : ''), round ? 'round' : ''].join();
    m.customProgramCacheKey = () => key;
    return m;
  }
  /** a coat of paint in this colour, on whatever `accent` is on this map; for something that is not part of the map but lit like it */
  paint(color) {
    const { map, normalMap } = this.mats.accent,
      dim = color.clone().multiplyScalar(0.8),
      m = this.material('accent', null, { cA: { value: color }, cB: { value: dim }, sharp: { value: 0 } });
    return Object.assign(m, { map, normalMap });
  }
  /** one plant of every kind, on a flat and on a rounded slot */
  samples() {
    return Object.keys(PLANT).flatMap(grows => [this.plant('stone', grows), this.plant('leaf', grows)]);
  }
  /** what grows on a slot: 'blades', 'leaves' or 'fallen' ones */
  plant(name, grows) {
    const m = (this.plants[name + grows] ||= this.material(name, grows));
    m.map = this.mats[name].map;
    return m;
  }
}
