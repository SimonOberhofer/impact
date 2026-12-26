import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

class ScenePass extends Pass {
  constructor(r) {
    super();
    this.r = r;
    this.needsSwap = false;
  }
  render(renderer, w, read) {
    const R = this.r,
      t = this.renderToScreen ? null : read;
    renderer.setRenderTarget(t);
    renderer.autoClear = false;
    renderer.clear(true, true, false);
    renderer.render(R.scene, R.camera);
    if (R.vmVisible) {
      const s = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      renderer.clearDepth();
      renderer.render(R.vmScene, R.vmCamera);
      renderer.shadowMap.autoUpdate = s;
    }
  }
}
/**
 * Smooths what is left of the stairs along edges in the finished picture. MSAA works before the colours are mapped to the screen, so edges
 * between a lamp or the sky and something dark stay jagged; here they are found by brightness and blended along their direction (FXAA).
 * Everything that is no edge gets a little sharper instead. The grain comes last, or it would be taken for edges.
 */
const SMOOTH = `precision highp float;varying vec2 v;uniform sampler2D t;uniform vec2 px;uniform float time,film;
#define L(x,y) textureLodOffset(t,v,0.,ivec2(x,y)).a
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec4 c=textureLod(t,v,0.);float m=c.a,n=L(0,1),s=L(0,-1),e=L(1,0),w=L(-1,0),hi=max(m,max(max(n,s),max(e,w))),lo=min(m,min(min(n,s),min(e,w))),d=hi-lo;vec3 x=c.rgb;
 if(d>max(.035,hi*.11)){
  float ne=L(1,1),nw=L(-1,1),se=L(1,-1),sw=L(-1,-1);
  float eh=abs(nw+sw-2.*w)+2.*abs(n+s-2.*m)+abs(ne+se-2.*e),ev=abs(nw+ne-2.*n)+2.*abs(w+e-2.*m)+abs(sw+se-2.*s);bool flat_=eh>=ev;
  float a=flat_?s:w,b=flat_?n:e,ga=abs(a-m),gb=abs(b-m),st=flat_?px.y:px.x;if(ga>=gb)st=-st;
  float mid=.5*(m+(ga>=gb?a:b)),g=.25*max(ga,gb);vec2 p=v,o=flat_?vec2(px.x,0.):vec2(0.,px.y);if(flat_)p.y+=st*.5;else p.x+=st*.5;
  vec2 p1=p,p2=p;float l1=0.,l2=0.;bool d1=false,d2=false;float k=1.;
  for(int i=0;i<7;i++){if(!d1){p1-=o*k;l1=textureLod(t,p1,0.).a-mid;d1=abs(l1)>=g;}if(!d2){p2+=o*k;l2=textureLod(t,p2,0.).a-mid;d2=abs(l2)>=g;}if(d1&&d2)break;k=i<2?1.:i<4?2.:4.;}
  float r1=flat_?v.x-p1.x:v.y-p1.y,r2=flat_?p2.x-v.x:p2.y-v.y;bool near1=r1<r2;float q=.5-min(r1,r2)/(r1+r2);
  if(((near1?l1:l2)<0.)==(m-mid<0.))q=0.;
  float sub=clamp(abs((2.*(n+s+e+w)+ne+nw+se+sw)/12.-m)/d,0.,1.);sub=smoothstep(0.,1.,sub);q=max(q,sub*sub*.6);
  x=textureLod(t,flat_?vec2(v.x,v.y+q*st):vec2(v.x+q*st,v.y),0.).rgb;
 }else{
  vec3 a=(textureLodOffset(t,v,0.,ivec2(0,1)).rgb+textureLodOffset(t,v,0.,ivec2(0,-1)).rgb+textureLodOffset(t,v,0.,ivec2(1,0)).rgb+textureLodOffset(t,v,0.,ivec2(-1,0)).rgb)*.25;x=max(x+(x-a)*.35,0.);}
 gl_FragColor=vec4(x+(h(v*917.+fract(time))-.5)*(.012+film*.045),1.);}`;
class FinalPass extends Pass {
  constructor() {
    super();
    this.u = {
      t: { value: null },
      glow: { value: null },
      time: { value: 0 },
      hurt: { value: 0 },
      low: { value: 0 },
      flash: { value: 0 },
      white: { value: 0 },
      expo: { value: 0.92 },
      scope: { value: 0 },
      dark: { value: 1 },
      film: { value: 0 },
      kill: { value: 0 },
      sw: { value: new THREE.Vector2() },
      asp: { value: 1 },
      fcol: { value: new THREE.Color(1, 1, 1) },
      lo: { value: new THREE.Vector3(1, 1, 1) },
      hi: { value: new THREE.Vector3(1, 1, 1) },
      keep: { value: 0 }
    };
    this.q = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: this.u,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D t,glow;uniform float time,hurt,low,flash,white,expo,scope,dark,film,asp,kill;uniform vec2 sw;uniform vec3 fcol,lo,hi;uniform float keep;
    vec3 aces(vec3 x){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(b*x,0.,1.);}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec2 c=v-.5;float r2=dot(c,c);float sd=length(c*vec2(asp,1.))/mix(.5,1.,scope),rimk=scope*smoothstep(.27,.415,sd);float ca=.0006+hurt*.008+flash*.004+kill*.004+rimk*.012;vec2 o=c*r2*ca*8.,w=v-c*rimk*.10;vec3 x;x.r=texture2D(t,w+o).r;x.g=texture2D(t,w).g;x.b=texture2D(t,w-o).b;x+=texture2D(glow,w).rgb;
     x=clamp(x,0.,40.);x*=expo*(1.+flash*.8);x+=fcol*flash*.12;x=aces(x*1.35);
     x=mix(x,x*x*(3.-2.*x),.22);float l=dot(x,vec3(.3,.59,.11));x=mix(vec3(l),x,1.1-.65*low);x=mix(x,x*vec3(.93,1.,1.05),(1.-l)*.5);
     x*=1.-r2*.75;float e=smoothstep(.12,.55,r2);x=mix(x,vec3(.75,.03,.03)*(l+.3),e*clamp(hurt*1.15+low*.45*(.75+.25*sin(time*7.)),0.,.9));
     x=mix(x,x*1.12+vec3(.05),e*kill*.7);
     // a replay is grey, harder and grainy, so nobody takes it for the match
     if(film>.0){x=mix(x,vec3(dot(x,vec3(.3,.59,.11)))*vec3(.97,1.,1.03),film*.9);x=mix(x,x*x*(3.-2.*x),film*.25)*(1.+film*(.18-r2*.7));}
     // the eyepiece opens from half its size while the surroundings go dark at once, so the weapon never shines through
     if(scope>.0){float m=smoothstep(.412,.42,sd),on=smoothstep(.0,.3,scope),ring=1.-smoothstep(.0,.012,abs(sd-.405));
      x=mix(x,x*vec3(.93,1.,1.03),on*(1.-m));float sh=smoothstep(.36,.43,length(c*vec2(asp,1.)/mix(.5,1.,scope)-sw));x*=1.-on*sh*.8*(1.-m);
      x+=vec3(.10,.16,.2)*on*ring*(.35+.65*smoothstep(-.2,.6,dot(normalize(c+1e-4),vec2(-.6,.8))));
      x=mix(x,mix(vec3(l),x,.4)*(1.-dark)+.004,m*on);x+=vec3(.05,.045,.04)*on*(1.-smoothstep(.0,.006,abs(sd-.424)));
      x+=vec3(1.,.95,.9)*on*kill*(1.-m)*(ring*.45+.14*smoothstep(.2,.41,sd));}
     x=pow(x,vec3(1./2.2));x=mix(x,x*mix(lo,hi,smoothstep(.05,.8,l)),1.-film);x=mix(x,vec3(.97),white);
     // the smoothing pass that may follow wants the brightness and adds the grain itself
     if(keep>.5){gl_FragColor=vec4(x,dot(x,vec3(.3,.59,.11)));return;}
     x+=(h(v*917.+fract(time))-.5)*(.016+film*.045);gl_FragColor=vec4(x,1.);}`
      })
    );
    this.none = new THREE.DataTexture(new Uint8Array(4), 1, 1);
    this.none.needsUpdate = true;
    this.smooth = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, time: this.u.time, film: this.u.film },
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: SMOOTH
      })
    );
  }
  /** colours of the map: what its shadows and its lights are multiplied with */
  grade(lo, hi) {
    this.u.lo.value.set(...lo);
    this.u.hi.value.set(...hi);
  }
  render(renderer, w, read) {
    this.u.t.value = read.texture;
    this.u.glow.value = this.bloom ? this.bloom.glow : this.none;
    this.u.keep.value = this.aa ? 1 : 0;
    if (!this.aa) {
      renderer.setRenderTarget(this.renderToScreen ? null : w);
      return this.q.render(renderer);
    }
    const { width, height } = read;
    this.flat ||= new THREE.WebGLRenderTarget(width, height, { depthBuffer: false });
    this.flat.setSize(width, height);
    renderer.setRenderTarget(this.flat);
    this.q.render(renderer);
    const u = this.smooth.material.uniforms;
    u.t.value = this.flat.texture;
    u.px.value.set(1 / width, 1 / height);
    renderer.setRenderTarget(this.renderToScreen ? null : w);
    this.smooth.render(renderer);
  }
}
// Every built-in material ends here. A single undefined or huge pixel would be smeared into a large block by the bloom,
// so nothing broken may leave the material in the first place.
THREE.ShaderChunk.opaque_fragment += `
{ vec3 q = gl_FragColor.rgb; if (any(isnan(q)) || any(isinf(q))) q = vec3(0.); gl_FragColor.rgb = clamp(q, 0., 48.); }`;
// A lamp a hand's width from a wall would light it hundreds of times brighter than the sun. The lights in the world (all reach
// further than 4 m) stop getting stronger closer than about half a metre; the small ones on the weapon keep their falloff.
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace(
  'max( pow( lightDistance, decayExponent ), 0.01 )',
  'max( pow( lightDistance, decayExponent ), cutoffDistance > 4.0 ? 0.35 : 0.01 )'
);
// Light that does not arrive costs nothing: explosion lights are dark most of the time, and half of all faces look away from the
// sun. Without the check each of them would still go through the full reflection formula (and the sun through its shadow).
THREE.ShaderChunk.lights_fragment_begin = THREE.ShaderChunk.lights_fragment_begin.replaceAll(
  'RE_Direct( directLight,',
  'if ( directLight.visible ) RE_Direct( directLight,'
);
/**
 * Bloom with a soft threshold and a cap per pixel, so tiny specular sparkles do not flash. The glow stays in a picture of its own, which the last
 * pass adds: laid over the smoothed picture of the scene it would make the graphics card smooth all of that a second time.
 */
class Bloom extends UnrealBloomPass {
  constructor() {
    super(new THREE.Vector2(256, 256), 0.34, 0.55, 1.05);
    this.highPassUniforms.smoothWidth.value = 0.5;
    this.materialHighPassFilter.fragmentShader = this.materialHighPassFilter.fragmentShader.replace(
      /vec4 texel = texture2D\( tDiffuse, vUv \);/,
      'vec4 texel = min(max(texture2D(tDiffuse, vUv), 0.), 14.);'
    );
  }
  get glow() {
    return this.renderTargetsHorizontal[0].texture;
  }
  render(renderer, w, read) {
    const draw = (material, target) => {
        this._fsQuad.material = material;
        renderer.setRenderTarget(target);
        this._fsQuad.render(renderer);
      },
      { materialHighPassFilter: bright, compositeMaterial: all, separableBlurMaterials: blur } = this;
    bright.uniforms.tDiffuse.value = read.texture;
    bright.uniforms.luminosityThreshold.value = this.threshold;
    draw(bright, this.renderTargetBright);
    let from = this.renderTargetBright;
    blur.forEach((m, i) => {
      for (const [target, way] of [
        [this.renderTargetsHorizontal[i], UnrealBloomPass.BlurDirectionX],
        [this.renderTargetsVertical[i], UnrealBloomPass.BlurDirectionY]
      ]) {
        m.uniforms.colorTexture.value = from.texture;
        m.uniforms.direction.value = way;
        draw(m, target);
        from = target;
      }
    });
    all.uniforms.bloomStrength.value = this.strength;
    all.uniforms.bloomRadius.value = this.radius;
    all.uniforms.bloomTintColors.value = this.bloomTintColors;
    draw(all, this.renderTargetsHorizontal[0]);
  }
}
const plain = THREE.Object3D.prototype.updateMatrixWorld;
/**
 * Works out where everything in a scene is, like updateMatrixWorld(), but passes over what is hidden: every weapon somebody has held stays with
 * them for the next time, and that is most of what there is. Whatever is shown again gets its place in the same picture
 */
function place(o, force) {
  if (!o.visible) return;
  if (o.updateMatrixWorld !== plain) return o.updateMatrixWorld(force);
  if (o.matrixAutoUpdate) o.updateMatrix();
  if (o.matrixWorldNeedsUpdate || force) {
    if (o.parent) o.matrixWorld.multiplyMatrices(o.parent.matrixWorld, o.matrix);
    else o.matrixWorld.copy(o.matrix);
    o.matrixWorldNeedsUpdate = false;
    force = true;
  }
  for (const c of o.children) place(c, force);
}
export class Renderer {
  constructor(canvas) {
    this.gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    this.gl.toneMapping = THREE.NoToneMapping;
    this.gl.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.gl.shadowMap.enabled = true;
    this.gl.shadowMap.type = THREE.PCFSoftShadowMap;
    this.gl.info.autoReset = true;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(75, 1, 0.06, 1400);
    this.vmScene = new THREE.Scene();
    this.vmCamera = new THREE.PerspectiveCamera(56, 1, 0.01, 10);
    this.vmVisible = true;
    this.hfov = 100;
    this.quality = 'high';
    this.scale = 1;
    this.setQuality('high');
  }
  setQuality(q) {
    this.quality = q;
    if (this.comp) {
      this.comp.renderTarget1.dispose();
      this.comp.renderTarget2.dispose();
      this.bloom?.dispose();
    }
    const rt = new THREE.WebGLRenderTarget(4, 4, {
      type: THREE.HalfFloatType,
      resolveDepthBuffer: false,
      samples: q === 'high' ? 4 : q === 'medium' ? 2 : 0
    });
    this.comp = new EffectComposer(this.gl, rt);
    this.comp.addPass(new ScenePass(this));
    this.bloom = null;
    if (q !== 'low') {
      this.bloom = new Bloom();
      this.comp.addPass(this.bloom);
    }
    this.final ||= new FinalPass();
    this.final.aa = q !== 'low';
    this.final.bloom = this.bloom;
    this.comp.addPass(this.final);
    this.resize();
  }
  /** sizes are applied right before the next frame: resizing clears the canvas, and doing it after drawing shows a black flash */
  resize() {
    this.dirty = true;
    this.camera.aspect = this.vmCamera.aspect = innerWidth / innerHeight;
    this.setFov(this.zoom || 1);
    this.vmCamera.updateProjectionMatrix();
  }
  applySize() {
    this.dirty = false;
    const w = innerWidth,
      h = innerHeight,
      pr =
        Math.min(devicePixelRatio || 1, this.quality === 'high' ? 2 : this.quality === 'medium' ? 1.25 : 1) *
        this.scale *
        (this.quality === 'low' ? 0.8 : 1);
    this.gl.setPixelRatio(pr);
    this.gl.setSize(w, h, false);
    this.comp.setPixelRatio(pr);
    this.comp.setSize(w, h);
    this.final.u.asp.value = w / h;
  }
  /** Horizontal FOV setting is quoted for 16:9, zoom divides it. */
  setFov(zoom) {
    this.zoom = zoom;
    const v = (2 * Math.atan(Math.tan((this.hfov * Math.PI) / 360) / (16 / 9) / zoom) * 180) / Math.PI;
    this.camera.fov = v;
    this.camera.updateProjectionMatrix();
  }
  /** asks for one more picture of the match after the next frame: into `target`, from p, looking along yaw and pitch */
  inset(target, p, yaw, pitch) {
    const c = (this.eye2 ||= new THREE.PerspectiveCamera(70, target.width / target.height, 0.1, 400));
    c.position.copy(p);
    c.rotation.set(pitch, yaw, 0, 'YXZ');
    this.wanted = target;
  }
  drawInset() {
    const { gl } = this,
      s = gl.shadowMap.autoUpdate;
    gl.shadowMap.autoUpdate = false; // the shadows of this frame will do
    gl.setRenderTarget(this.wanted);
    gl.clear(true, true, false);
    gl.render(this.scene, this.eye2);
    gl.setRenderTarget(null);
    gl.shadowMap.autoUpdate = s;
    this.wanted = null;
  }
  render(dt) {
    if (this.dirty) this.applySize();
    this.scene.userData.prepare?.(this);
    this.final.u.time.value = (this.final.u.time.value + dt) % 1000;
    const both = this.vmVisible ? [this.scene, this.vmScene] : [this.scene];
    for (const s of both) {
      place(s);
      s.matrixWorldAutoUpdate = false;
    }
    this.comp.render(dt);
    if (this.wanted) this.drawInset();
    for (const s of both) s.matrixWorldAutoUpdate = true;
  }
}
