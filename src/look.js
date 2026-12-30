// The three candidate looks. Pick with #scan, #clay or #ink in the address.
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import surfUrl from './textures/surfaces.webp?inline';
import sandUrl from './textures/sand.webp?inline';
import skyUrl from './textures/sky.hdr?inline';
export const LOOK = ['scan', 'clay', 'ink'].find(n => location.hash === '#' + n) || 'scan';
export const SCAN = LOOK === 'scan', CLAY = LOOK === 'clay', INK = LOOK === 'ink';

const image = url => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = url; });
const pixels = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0); return x.getImageData(0, 0, img.width, img.height).data; };
const [surfImg, sandImg] = await Promise.all([image(surfUrl), image(sandUrl)]);
const surfTex = new THREE.DataArrayTexture(new Uint8Array(pixels(surfImg).buffer), 512, 512, 5);
Object.assign(surfTex, { format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true });
export const sandTex = new THREE.Texture(sandImg); Object.assign(sandTex, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8, needsUpdate: true });
export const sky = await new Promise(r => new HDRLoader().load(skyUrl, r)); sky.mapping = THREE.EquirectangularReflectionMapping;

const NOISE = `float h3(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n3(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }`;
let keyN = 0;
const ramp = new THREE.DataTexture(new Uint8Array([120, 120, 120, 255, 205, 205, 205, 255, 255, 255, 255, 255, 255, 255, 255, 255]), 4, 1); ramp.minFilter = ramp.magFilter = THREE.NearestFilter; ramp.needsUpdate = true;
// One material for everything, dressed for the look. Vertex attribute "surf": 0 smooth, 1 wood, 2 cloth, 3 thatch, 4 plaster, 5 bark.
export function surface(opts = {}) {
  const { fixed, rough = 0.5, ...o } = opts;
  if (INK) return new THREE.MeshToonMaterial({ gradientMap: ramp, ...o });
  const m = new THREE.MeshStandardMaterial({ roughness: CLAY ? 0.62 : rough, metalness: 0, ...o });
  m.onBeforeCompile = sh => {
    sh.uniforms.tSurf = { value: surfTex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float surf; varying float vSurf; varying vec3 vOP, vON, vMx, vMy, vMz;`).replace('#include <project_vertex>', `#include <project_vertex>
      vSurf=${fixed ? fixed.toFixed(1) : 'surf'}; vOP=position; vON=normal; mat3 M=mat3(modelViewMatrix);
      #ifdef USE_INSTANCING
      M=M*mat3(instanceMatrix); vOP+=instanceMatrix[3].xyz*0.; vOP*=length(instanceMatrix[0].xyz)>.0?1.:1.;
      #endif
      vMx=normalize(M[0]+1e-6); vMy=normalize(M[1]+1e-6); vMz=normalize(M[2]+1e-6);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tSurf; varying float vSurf; varying vec3 vOP, vON, vMx, vMy, vMz; vec3 gBump; ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      gBump=vec3(0.); float sId=floor(vSurf+.5);
      ${CLAY ? `float lum1=n3(vOP*7.+3.)*.6+n3(vOP*19.)*.3; vec3 e=vec3(.03,0.,0.);
        gBump=vec3(n3((vOP+e.xyy)*7.+3.)-n3((vOP-e.xyy)*7.+3.),n3((vOP+e.yxy)*7.+3.)-n3((vOP-e.yxy)*7.+3.),n3((vOP+e.yyx)*7.+3.)-n3((vOP-e.yyx)*7.+3.))*-.75;
        vec3 fp=vOP*60.; float pr=sin(length(fp.xy-floor(fp.xy/24.+.5)*24.)*2.6)*smoothstep(.55,.75,n3(vOP*3.3+9.)); gBump+=vON.zxy*pr*.07;
        diffuseColor.rgb*=.9+.2*lum1;` : `if(sId>.5){ vec3 w=pow(abs(vON),vec3(5.)); w/=w.x+w.y+w.z+1e-5; float sc=sId<1.5?1.1:sId<2.5?2.4:sId<3.5?.9:sId<4.5?.8:1.; vec3 p=vOP*sc; float L=sId-1.;
        vec3 a=texture(tSurf,vec3(p.zy,L)).rgb,b=texture(tSurf,vec3(p.xz,L)).rgb,c=texture(tSurf,vec3(p.xy,L)).rgb; float al=a.r*w.x+b.r*w.y+c.r*w.z;
        diffuseColor.rgb*=mix(1.,al*2.,sId<2.5?.75:.9); a.gb=a.gb*2.-1.; b.gb=b.gb*2.-1.; c.gb=c.gb*2.-1.;
        gBump=(vec3(0.,a.b,a.g)*w.x+vec3(b.g,0.,b.b)*w.y+vec3(c.g,c.b,0.)*w.z)*(sId<2.5?1.1:1.4); }`}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      ${SCAN ? 'if(sId>.5) roughnessFactor=sId<1.5?.72:sId<2.5?1.:.93;' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal=normalize(normal+vMx*gBump.x+vMy*gBump.y+vMz*gBump.z);`);
  };
  const k = 'look' + keyN++; m.customProgramCacheKey = () => k; return m;
}

export function createPost(renderer, scene, camera) {
  renderer.toneMapping = SCAN ? THREE.ACESFilmicToneMapping : CLAY ? THREE.NeutralToneMapping : THREE.NoToneMapping; renderer.toneMappingExposure = SCAN ? 0.78 : CLAY ? 0.92 : 1;
  sky.needsUpdate = true; scene.environment = INK ? null : sky; scene.environmentIntensity = SCAN ? 0.42 : 0.6;
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(renderer, rt); comp.addPass(new RenderPass(scene, camera));
  let normals, ink, tilt;
  if (!INK) comp.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), SCAN ? 0.2 : 0.1, 0.55, SCAN ? 1.35 : 1.5));
  if (INK) {
    normals = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(4, 4, THREE.FloatType) });
    ink = new ShaderPass({ uniforms: { tDiffuse: { value: null }, tN: { value: null }, tD: { value: null }, px: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse,tN,tD; uniform vec2 px,res; varying vec2 u; float z(vec2 p){ float d=texture2D(tD,p).r; return .2*400./(400.1-(2.*d-1.)*399.9)*.5; }
      void main(){ vec4 c0=texture2D(tDiffuse,u); vec3 c=c0.rgb; float d=z(u); float k=clamp(14./d,.75,1.6); vec2 o=px*k; float e=0.; vec3 n=texture2D(tN,u).rgb;
        for(int i=0;i<8;i++){ float a=float(i)*.7854; vec2 q=u+vec2(cos(a),sin(a))*o; e=max(e,smoothstep(.035,.07,(z(q)-d)/d)); e=max(e,smoothstep(.55,.8,distance(texture2D(tN,q).rgb,n))*.85); }
        float l=dot(c,vec3(.3,.6,.1)); vec2 g=mat2(.866,.5,-.5,.866)*(u*res)/ (px.x*res.x*3.2); vec2 f=fract(g)-.5; float dot1=smoothstep(.02,-.02,length(f)-.46*smoothstep(.42,.12,l)); c=mix(c,c*c*.55,dot1*.7*c0.a); e*=smoothstep(.3,.9,c0.a);
        gl_FragColor=vec4(mix(c,vec3(.035,.02,.05),e*smoothstep(130.,60.,d)),1.); }` });
    ink.uniforms.tN.value = normals.texture; ink.uniforms.tD.value = normals.depthTexture; comp.addPass(ink);
  }
  comp.addPass(new OutputPass());
  if (CLAY) { // miniature-photography blur
    tilt = new ShaderPass({ uniforms: { tDiffuse: { value: null }, asp: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position,1.); }', fragmentShader: `uniform sampler2D tDiffuse; uniform float asp; varying vec2 u; void main(){ float b=smoothstep(.16,.52,abs(u.y-.50)); vec3 s=vec3(0.); float w=0.; for(int i=0;i<40;i++){ float a=float(i)*2.4,r=sqrt(float(i)/40.); vec2 o=vec2(cos(a),sin(a)*asp)*r*b*.011; vec3 c=texture2D(tDiffuse,u+o).rgb; float k=1.+dot(c,c)*.6; s+=c*k; w+=k; } vec3 c=s/w; float v=smoothstep(1.25,.45,length((u-.5)*vec2(1.,1.1))*1.3); gl_FragColor=vec4(c*mix(.72,1.,v),1.); }` }); comp.addPass(tilt);
  }
  const over = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
  return { size(w, h, dpr) { comp.setPixelRatio(dpr); comp.setSize(w, h); normals?.setSize(w * dpr, h * dpr); if (ink) { ink.uniforms.px.value.set(1.35 / w, 1.35 / h); ink.uniforms.res.value.set(w, h); } if (tilt) tilt.uniforms.asp.value = w / h; },
    render() { if (INK) { const hid = []; scene.traverse(o => { if (o.userData.noInk && o.visible) { hid.push(o); o.visible = false; } }); const bg = scene.background; scene.background = null; scene.overrideMaterial = over; renderer.setRenderTarget(normals); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null); scene.overrideMaterial = null; scene.background = bg; for (const o of hid) o.visible = true; } comp.render(); } };
}
