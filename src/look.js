// Lighting, materials and post-processing. Scanned textures, objects and sky are from Poly Haven (CC0).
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
import colorUrl from './models/color.webp?inline';
import normalUrl from './models/normal.webp?inline';

export const bytes = uri => { const s = atob(uri.slice(uri.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
const image = url => new Promise((r, x) => { const i = new Image(); i.onload = () => r(i); i.onerror = x; i.src = url; });
function sheet(img, size, count, srgb) { // a sheet of square tiles becomes one layered texture
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  const cols = img.width / size, data = new Uint8Array(size * size * 4 * count); for (let i = 0; i < count; i++) data.set(x.getImageData(i % cols * size, Math.floor(i / cols) * size, size, size).data, i * size * size * 4);
  c.width = c.height = 1; const t = new THREE.DataArrayTexture(data, size, size, count);
  Object.assign(t, { format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, needsUpdate: true }); return t;
}
const [a, b, c, d] = await Promise.all([surfUrl, sandUrl, colorUrl, normalUrl].map(image));
const tSurf = sheet(a, 512, 7), tCol = sheet(c, 512, 48, true), tNor = sheet(d, 256, 48);
export const sandTex = new THREE.Texture(b); Object.assign(sandTex, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8, needsUpdate: true });
const hdr = new HDRLoader().parse(bytes(skyUrl).buffer);
export const sky = new THREE.DataTexture(hdr.data, hdr.width, hdr.height, THREE.RGBAFormat, hdr.type); Object.assign(sky, { mapping: THREE.EquirectangularReflectionMapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, flipY: true, needsUpdate: true });

// One material for everything. Vertex attribute "surf": 0 smooth, 1 wood, 2 cloth, 3 thatch, 4 plaster, 5 bark, 6 hair, 10+ a scanned object with its own texture.
let keyN = 0;
export function surface({ fixed, rough = 0.5, ...o } = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: rough, metalness: 0, ...o });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tSurf: { value: tSurf }, tCol: { value: tCol }, tNor: { value: tNor } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float surf; varying float vSurf; varying vec2 vPU; varying vec3 vOP, vON, vMx, vMy, vMz;`).replace('#include <project_vertex>', `#include <project_vertex>
      vSurf=${fixed ? fixed.toFixed(1) : 'surf'}; vPU=uv; vOP=position; vON=normal; mat3 M=mat3(modelViewMatrix);
      #ifdef USE_INSTANCING
      M=M*mat3(instanceMatrix);
      #endif
      vMx=normalize(M[0]+1e-6); vMy=normalize(M[1]+1e-6); vMz=normalize(M[2]+1e-6);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tSurf,tCol,tNor; varying float vSurf; varying vec2 vPU; varying vec3 vOP, vON, vMx, vMy, vMz; vec3 gBump,gN; float sId;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      gBump=vec3(0.); gN=vec3(.5,.5,.6); sId=floor(vSurf+.5);
      if(sId>9.5){ diffuseColor.rgb*=texture(tCol,vec3(vPU,sId-10.)).rgb*1.12; gN=texture(tNor,vec3(vPU,sId-10.)).rgb; }
      else if(sId>.5){ vec3 w=pow(abs(vON),vec3(5.)); w/=w.x+w.y+w.z+1e-5; bool hair=sId>5.5; float sc=hair?3.2:sId<1.5?1.1:sId<2.5?2.4:sId<3.5?.9:sId<4.5?.8:1.; vec3 p=vOP*sc; float L=hair?2.:sId-1.;
        vec3 a=texture(tSurf,vec3(p.zy,L)).rgb,b=texture(tSurf,vec3(p.xz,L)).rgb,c=texture(tSurf,vec3(p.xy,L)).rgb; float al=a.r*w.x+b.r*w.y+c.r*w.z;
        diffuseColor.rgb*=mix(1.,al*2.,sId<2.5?.75:.85); a.gb=a.gb*2.-1.; b.gb=b.gb*2.-1.; c.gb=c.gb*2.-1.;
        gBump=(vec3(0.,a.b,a.g)*w.x+vec3(b.g,0.,b.b)*w.y+vec3(c.g,c.b,0.)*w.z)*(sId<2.5?1.1:1.4); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(sId>9.5) roughnessFactor=clamp(gN.b,.25,1.); else if(sId>.5) roughnessFactor=sId<1.5?.7:sId<2.5?.98:.9;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(sId>9.5){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vPU),s1=dFdy(vPU); vec3 q1p=cross(q1,normal),q0p=cross(normal,q0); vec3 T=q1p*s0.x+q0p*s1.x,Bt=q1p*s0.y+q0p*s1.y; float det=max(dot(T,T),dot(Bt,Bt)); float k=det<1e-12?0.:inversesqrt(det)*faceDirection; vec2 nx=(gN.rg*2.-1.); nx.y=-nx.y; normal=normalize(normal+(T*nx.x+Bt*nx.y)*k); }
      else normal=normalize(normal+vMx*gBump.x+vMy*gBump.y+vMz*gBump.z);`);
  };
  const k = 'look' + keyN++; m.customProgramCacheKey = () => k; return m;
}

// Soft darkening where things touch (screen-space ambient occlusion): one pass to measure it, one to smooth and apply it.
function contactShadows(camera) {
  const vs = 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position,1.); }', shared = { tD: { value: null }, iP: { value: new THREE.Matrix4() }, P: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() } };
  const head = `uniform sampler2D tDiffuse,tD; uniform mat4 iP,P; uniform vec2 px; varying vec2 u; vec3 at(vec2 q){ vec4 p=iP*vec4(vec3(q,texture2D(tD,q).r)*2.-1.,1.); return p.xyz/p.w; }`;
  const one = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: vs, fragmentShader: head + `
    void main(){ vec4 col=texture2D(tDiffuse,u); vec3 p=at(u); if(p.z<-120.){ gl_FragColor=vec4(col.rgb,1.); return; }
      vec3 ax=at(u+vec2(px.x,0.))-p,bx=p-at(u-vec2(px.x,0.)),ay=at(u+vec2(0.,px.y))-p,by=p-at(u-vec2(0.,px.y)); vec3 n=normalize(cross(abs(ax.z)<abs(bx.z)?ax:bx,abs(ay.z)<abs(by.z)?ay:by));
      float R=clamp(-p.z*.05,.18,1.1), rs=R*P[1][1]/-p.z*.5, a0=6.283*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))),o=0.;
      for(int i=0;i<14;i++){ float f=(float(i)+.5)/14.,a=a0+float(i)*2.4; vec3 q=at(u+vec2(cos(a)*px.x/px.y,sin(a))*f*rs)-p; float d=length(q); o+=max(dot(q/d,n)-.12,0.)*smoothstep(R*1.6,R*.3,d); }
      gl_FragColor=vec4(col.rgb,clamp(1.-o/14.*2.6,0.,1.)); }` });
  const two = new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: vs, fragmentShader: head + `
    void main(){ vec4 c=texture2D(tDiffuse,u); float z=at(u).z,s=0.,w=0.; for(int x=-2;x<=2;x++) for(int y=-2;y<=2;y++){ vec2 q=u+vec2(x,y)*px*1.3; float k=exp(-abs(at(q).z-z)*6.); s+=texture2D(tDiffuse,q).a*k; w+=k; } float a=s/w; gl_FragColor=vec4(c.rgb*mix(vec3(1.),mix(vec3(.30,.22,.24),vec3(1.),a),.92),1.); }` });
  for (const p of [one, two]) { Object.assign(p.uniforms, shared); Object.assign(p.material.uniforms, shared); const base = p.render.bind(p); p.render = (rr, write, read, ...x) => { if (p === one) { shared.tD.value = read.depthTexture; shared.P.value.copy(camera.projectionMatrix); shared.iP.value.copy(camera.projectionMatrixInverse); shared.px.value.set(1 / read.width, 1 / read.height); } base(rr, write, read, ...x); }; }
  return [one, two];
}

export function createPost(renderer, scene, camera) {
  const phone = matchMedia('(pointer: coarse)').matches; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.7;
  scene.environment = scene.background = sky; scene.environmentIntensity = 0.62; scene.backgroundRotation.y = scene.environmentRotation.y = 4.6; scene.backgroundIntensity = 0.62;
  const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: phone ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })); comp.addPass(new RenderPass(scene, camera));
  const ao = contactShadows(camera); ao.forEach(p => comp.addPass(p));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.22, 0.6, 1.25); comp.addPass(bloom); comp.addPass(new OutputPass());
  comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position,1.); }',
    fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 u; void main(){ vec3 c=texture2D(tDiffuse,u).rgb; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.12); c+=vec3(-.012,.0,.02)*(1.-l)*(1.-l)+vec3(.022,.008,-.02)*l; c=mix(c,c*c*(3.-2.*c),.22); c*=mix(.74,1.,smoothstep(1.1,.35,length((u-.5)*vec2(1.,1.05)))); gl_FragColor=vec4(c,1.); }' }));
  let level = 2;
  const set = l => { level = l; ao.forEach(p => { p.enabled = l > 1; }); bloom.enabled = l > 0; renderer.shadowMap.autoUpdate = true; }; set(phone ? 1 : 2);
  return { size(w, h, dpr) { comp.setPixelRatio(dpr); comp.setSize(w, h); }, render() { comp.render(); }, set, get level() { return level; } };
}

// Mountainsides: real rock on the steep parts, real snow where it can settle, seen at two scales so nothing looks tiled.
export function mountainside() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95 });
  m.onBeforeCompile = sh => { sh.uniforms.tSurf = { value: tSurf };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 wP,wN;').replace('#include <project_vertex>', '#include <project_vertex>\nwP=position; wN=normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tSurf; varying vec3 wP,wN; vec3 mB;
      vec4 tri(float L,float s,vec3 w){ vec3 a=texture(tSurf,vec3(wP.zy*s,L)).rgb,b=texture(tSurf,vec3(wP.xz*s,L)).rgb,c=texture(tSurf,vec3(wP.xy*s,L)).rgb; vec2 A=a.gb*2.-1.,B=b.gb*2.-1.,C=c.gb*2.-1.; return vec4(vec3(0.,A.y,A.x)*w.x+vec3(B.x,0.,B.y)*w.y+vec3(C.x,C.y,0.)*w.z,a.r*w.x+b.r*w.y+c.r*w.z); }`)
      .replace('#include <color_fragment>', `vec3 w=pow(abs(normalize(wN)),vec3(4.)); w/=w.x+w.y+w.z; vec4 r1=tri(5.,.045,w),r2=tri(5.,.17,w),s1=tri(6.,.06,w); float rk=r1.a*r2.a*4.;
        float up=normalize(wN+r1.xyz*.55+r2.xyz*.25).y, sn=smoothstep(.70,.80,up+(r1.a-.5)*.22+wP.y*.0016-.02);
        vec3 rock=mix(vec3(.16,.15,.17),vec3(.42,.36,.33),clamp(rk*.55+.12*sin(wP.y*.55+wP.x*.05),0.,1.)); diffuseColor.rgb=mix(rock*(.45+.6*rk),vec3(.70,.76,.86)*(.80+.40*s1.a),sn); mB=mix(r1.xyz*1.5+r2.xyz*1.,s1.xyz*.5,sn);`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(mB,0.)).xyz);'); };
  return m;
}
