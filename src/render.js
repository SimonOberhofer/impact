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
class FinalPass extends Pass {
  constructor() {
    super();
    this.u = {
      t: { value: null },
      time: { value: 0 },
      hurt: { value: 0 },
      low: { value: 0 },
      flash: { value: 0 },
      expo: { value: 0.92 },
      scope: { value: 0 },
      dark: { value: 1 },
      film: { value: 0 },
      kill: { value: 0 },
      sw: { value: new THREE.Vector2() },
      asp: { value: 1 },
      fcol: { value: new THREE.Color(1, 1, 1) }
    };
    this.q = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: this.u,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `precision highp float;varying vec2 v;uniform sampler2D t;uniform float time,hurt,low,flash,expo,scope,dark,film,asp,kill;uniform vec2 sw;uniform vec3 fcol;
    vec3 aces(vec3 x){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777);const mat3 b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(b*x,0.,1.);}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){vec2 c=v-.5;float r2=dot(c,c);float sd=length(c*vec2(asp,1.))/mix(.5,1.,scope),rimk=scope*smoothstep(.27,.415,sd);float ca=.0012+hurt*.008+flash*.004+kill*.004+rimk*.012;vec2 o=c*r2*ca*8.,w=v-c*rimk*.10;vec3 x;x.r=texture2D(t,w+o).r;x.g=texture2D(t,w).g;x.b=texture2D(t,w-o).b;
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
     x=pow(x,vec3(1./2.2));x+=(h(v*917.+fract(time))-.5)*(.016+film*.045);gl_FragColor=vec4(x,1.);}`
      })
    );
  }
  render(renderer, w, read) {
    this.u.t.value = read.texture;
    renderer.setRenderTarget(this.renderToScreen ? null : w);
    this.q.render(renderer);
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
/** bloom with a soft threshold and a cap per pixel, so tiny specular sparkles do not flash */
function makeBloom() {
  const b = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.34, 0.55, 1.05);
  b.highPassUniforms.smoothWidth.value = 0.5;
  b.materialHighPassFilter.fragmentShader = b.materialHighPassFilter.fragmentShader.replace(
    /vec4 texel = texture2D\( tDiffuse, vUv \);/,
    'vec4 texel = min(max(texture2D(tDiffuse, vUv), 0.), 14.);'
  );
  return b;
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
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: q === 'high' ? 4 : q === 'medium' ? 2 : 0 });
    this.comp = new EffectComposer(this.gl, rt);
    this.comp.addPass(new ScenePass(this));
    this.bloom = null;
    if (q !== 'low') {
      this.bloom = makeBloom();
      this.comp.addPass(this.bloom);
    }
    this.final ||= new FinalPass();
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
    this.final.u.time.value = (this.final.u.time.value + dt) % 1000;
    this.comp.render(dt);
    if (this.wanted) this.drawInset();
  }
}
