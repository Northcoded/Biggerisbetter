// Lighting, materials and post-processing. Scanned textures, objects and sky are from Poly Haven (CC0).
import * as THREE from 'three';
import { gunzipSync } from 'three/addons/libs/fflate.module.js';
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
import actColUrl from './models/actors-color.webp?inline';
import actMaskUrl from './models/actors-mask.webp?inline';
import actNorUrl from './models/actors-normal.webp?inline';
import bigColUrl from './models/big-color.webp?inline';
import bigNorUrl from './models/big-normal.webp?inline';
import BIG from './models/big.json';
import PACK from './models/pack.json';
const nPack = Object.keys(PACK).length;

export const bytes = uri => { const s = atob(uri.slice(uri.indexOf(',') + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
export const unzip = uri => { const b = gunzipSync(bytes(uri)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };
const image = url => new Promise((r, x) => { const i = new Image(); i.onload = () => r(i); i.onerror = x; i.src = url; });
function sheet(parts, size, srgb, alpha) { // sheets of square tiles become one layered texture
  const count = parts.reduce((s, p) => s + p[1], 0), data = new Uint8Array(size * size * 4 * count), c = document.createElement('canvas'); let o = 0;
  for (const [img, n] of parts) { c.width = img.width; c.height = img.height; const x = c.getContext('2d', { willReadFrequently: true }), cols = img.width / size; x.drawImage(img, 0, 0); for (let i = 0; i < n; i++, o++) data.set(x.getImageData(i % cols * size, Math.floor(i / cols) * size, size, size).data, o * size * size * 4); }
  if (alpha) { const [img, ch] = alpha, w = parts[0][0].width; c.width = c.height = w; const x = c.getContext('2d', { willReadFrequently: true }), cols = w / size; x.drawImage(img, 0, 0, w, w); for (let i = 0; i < count; i++) { const q = x.getImageData(i % cols * size, Math.floor(i / cols) * size, size, size).data; for (let k = 0; k < size * size; k++) data[(i * size * size + k) * 4 + 3] = q[k * 4 + ch]; } }
  c.width = c.height = 1; const t = new THREE.DataArrayTexture(data, size, size, count);
  Object.assign(t, { format: THREE.RGBAFormat, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, colorSpace: srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace, needsUpdate: true }); return t;
}
const [a, b, c, d, e, f, mk, g, h] = await Promise.all([surfUrl, sandUrl, colorUrl, normalUrl, actColUrl, actNorUrl, actMaskUrl, bigColUrl, bigNorUrl].map(image));
const tSurf = sheet([[a, 5]], 512), tCol = sheet([[c, nPack]], 512, true), tNor = sheet([[d, nPack]], 256);
const nBig = Object.keys(BIG).length, tBig = sheet([[g, nBig]], 1024, true), tBigN = sheet([[h, nBig]], 512);
// Characters: one sharp texture each. What may change colour is marked in the spare channels: clothes beside the colour, skin beside the normals.
export const actCol = sheet([[e, 4]], 1024, true, [mk, 0]), actNor = sheet([[f, 4]], 512, false, [mk, 1]);
export const sandTex = new THREE.Texture(b); Object.assign(sandTex, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: 8, needsUpdate: true });
const hdr = new HDRLoader().parse(bytes(skyUrl).buffer);
export const sky = new THREE.DataTexture(hdr.data, hdr.width, hdr.height, THREE.RGBAFormat, hdr.type); Object.assign(sky, { mapping: THREE.EquirectangularReflectionMapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, flipY: true, needsUpdate: true });

// One material for everything. Vertex attribute "surf": 0 smooth, 1 wood, 2 cloth, 3 thatch, 4 plaster, 5 bark, 6 hair, 10+ a scanned object with its own texture.
let keyN = 0;
export const shimmer = { value: 0 }; // a copy whose colour is lifted by 2 gets a golden rim that beats with this
export function surface({ fixed, rough = 0.5, repaint, ...o } = {}) { // repaint: per-copy [colour to change, how far round the wheel]
  const m = new THREE.MeshStandardMaterial({ roughness: rough, metalness: 0, ...o });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, { tSurf: { value: tSurf }, tCol: { value: tCol }, tNor: { value: tNor }, tBig: { value: tBig }, tBigN: { value: tBigN }, uShimmer: shimmer });
    if (repaint) sh.vertexShader = '#define REPAINT\nattribute vec2 paint; varying vec2 vPaint;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint=paint;');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float surf; varying float vSurf, vGlow; varying vec2 vPU; varying vec3 vOP, vON, vMx, vMy, vMz;`).replace('#include <color_vertex>', `#include <color_vertex>
      vGlow=0.;
      #if defined(USE_COLOR) && defined(USE_INSTANCING_COLOR)
      vec3 ic=instanceColor.rgb; vGlow=step(1.75,min(ic.r,min(ic.g,ic.b))); ic-=2.*vGlow; vColor.rgb=color.rgb*(surf>7.5&&surf<8.5?vec3(smoothstep(.04,.34,max(ic.r,max(ic.g,ic.b)))):ic); // 8: keeps its own colour, but still darkens
      #endif`).replace('#include <project_vertex>', `#include <project_vertex>
      vSurf=${fixed ? fixed.toFixed(1) : 'surf'}; vPU=uv; vOP=position; vON=normal; mat3 M=mat3(modelViewMatrix);
      #ifdef USE_INSTANCING
      M=M*mat3(instanceMatrix);
      #endif
      vMx=normalize(M[0]+1e-6); vMy=normalize(M[1]+1e-6); vMz=normalize(M[2]+1e-6);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      precision highp sampler2DArray; uniform sampler2DArray tSurf,tCol,tNor,tBig,tBigN; ${repaint ? 'varying vec2 vPaint;' : ''} varying float vSurf, vGlow; uniform float uShimmer; varying vec2 vPU; varying vec3 vOP, vON, vMx, vMy, vMz; vec3 gBump,gN; float sId;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      gBump=vec3(0.); gN=vec3(.5,.5,.6); sId=floor(vSurf+.5); if(sId>7.5&&sId<9.) sId=0.; if(sId>6.5&&sId<7.5){ sId=2.; diffuseColor.rgb=diffuse*vec3(1.,.92,.76)*smoothstep(.05,.75,max(vColor.r,max(vColor.g,vColor.b))); } // 7: the undyed stripe
      if(sId>99.5){ vec3 k=texture(tBig,vec3(vPU,sId-100.)).rgb; gN=texture(tBigN,vec3(vPU,sId-100.)).rgb;
        ${repaint ? 'float q=max(k.r,max(k.g,k.b)),e=q-min(k.r,min(k.g,k.b)),h=e<1e-4?0.:q==k.r?mod((k.g-k.b)/e,6.):q==k.g?(k.b-k.r)/e+2.:(k.r-k.g)/e+4.; h/=6.; float near=abs(fract(h-vPaint.x+.5)-.5); vec3 p=clamp(abs(fract(h+vPaint.y+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.); k=mix(k,mix(q,1.,.12*step(.001,vPaint.y))*mix(vec3(1.),p,e/max(q,1e-4)*(vPaint.y>.001?.62:1.)),smoothstep(.085,.05,near));' : ''}
        diffuseColor.rgb=diffuse*k*mix(vec3(.40,.31,.33),vec3(1.),smoothstep(.08,.92,vColor.g)); }
      else if(sId>9.5){ diffuseColor.rgb*=texture(tCol,vec3(vPU,sId-10.)).rgb*1.12; gN=texture(tNor,vec3(vPU,sId-10.)).rgb; }
      else if(sId>.5){ vec3 w=pow(abs(vON),vec3(5.)); w/=w.x+w.y+w.z+1e-5; bool hair=sId>5.5; float sc=hair?3.2:sId<1.5?1.1:sId<2.5?2.4:sId<3.5?.9:sId<4.5?.8:1.; vec3 p=vOP*sc; float L=hair?2.:sId-1.;
        vec3 a=texture(tSurf,vec3(p.zy,L)).rgb,b=texture(tSurf,vec3(p.xz,L)).rgb,c=texture(tSurf,vec3(p.xy,L)).rgb; float al=a.r*w.x+b.r*w.y+c.r*w.z;
        diffuseColor.rgb*=mix(1.,al*2.,sId<2.5?.75:.85); a.gb=a.gb*2.-1.; b.gb=b.gb*2.-1.; c.gb=c.gb*2.-1.;
        gBump=(vec3(0.,a.b,a.g)*w.x+vec3(b.g,0.,b.b)*w.y+vec3(c.g,c.b,0.)*w.z)*(sId<2.5?1.1:1.4); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(sId>9.5) roughnessFactor=clamp(gN.b,.25,1.); else if(sId>.5) roughnessFactor=sId<1.5?.7:sId<2.5?.98:.9;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      if(sId>9.5){ vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition); vec2 s0=dFdx(vPU),s1=dFdy(vPU); vec3 q1p=cross(q1,normal),q0p=cross(normal,q0); vec3 T=q1p*s0.x+q0p*s1.x,Bt=q1p*s0.y+q0p*s1.y; float det=max(dot(T,T),dot(Bt,Bt)); float k=det<1e-12?0.:inversesqrt(det)*faceDirection; vec2 nx=(gN.rg*2.-1.); nx.y=-nx.y; normal=normalize(normal+(T*nx.x+Bt*nx.y)*k); }
      else normal=normalize(normal+vMx*gBump.x+vMy*gBump.y+vMz*gBump.z);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(vGlow>.5){ float rim=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),1.6); totalEmissiveRadiance+=vec3(1.,.66,.12)*(rim*2.4+.07)*(.3+.7*uShimmer); }');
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

// A clean, sculpted sky: soft blue, warm at the horizon, with fat rounded clouds lit from one side.
function paintedSky(cold) {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 540); (cold ? ['#2f86d8', '#5fb0ee', '#9fd0f4', '#c9e0f5'] : ['#3f9fd8', '#83c8ea', '#cfe9ef', '#e6efe6']).forEach((c, i) => g.addColorStop([0, 0.55, 0.86, 1][i], c)); x.fillStyle = g; x.fillRect(0, 0, 2048, 540); x.fillStyle = cold ? '#c9dcf2' : '#dbe9e3'; x.fillRect(0, 540, 2048, 484);
  let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < (cold ? 9 : 15); k++) { const X = (k + 0.2 + r() * 0.6) / (cold ? 9 : 15) * 2048, Y = (cold ? 400 : 455) - r() * 170, w = 60 + r() * 95 * (Y < 380 ? 1.2 : 0.7), blobs = Array.from({ length: 9 }, (_, i) => { const t = i / 8 * 2 - 1; return [X + t * w, Y - (1 - t * t) * w * 0.3 * (0.6 + r() * 0.7), w * (0.17 + (1 - t * t) * 0.2) * (0.8 + r() * 0.4)]; });
    for (const wrap of [-2048, 0, 2048]) for (const [dy, col, f] of [[0, '#b9d5e4', 1], [-0.16, '#dfeef3', 0.93], [-0.3, '#ffffff', 0.8]]) { x.fillStyle = col; for (const [a, b, q] of blobs) { x.beginPath(); x.ellipse(a + wrap - q * (dy ? 0.1 : 0), b + q * dy, q * f, q * f * 0.86, 0, 0, 6.3); x.fill(); } if (!dy) x.fillRect(X + wrap - w, Y - 4, w * 2, w * 0.15); } }
  const T = new THREE.CanvasTexture(c); T.mapping = THREE.EquirectangularReflectionMapping; T.colorSpace = THREE.SRGBColorSpace; return T;
}

export const PHONE = matchMedia('(pointer: coarse)').matches;
// Phones skip the effects pass, so the film grade goes straight into every material: richer colour, a little more contrast.
if (PHONE) THREE.ShaderChunk.tonemapping_fragment += '\n#if defined( TONE_MAPPING )\n{ vec3 c=clamp(gl_FragColor.rgb,0.,1.); c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.09); gl_FragColor.rgb=max(vec3(0.),mix(c,c*c*(3.-2.*c),.16)); }\n#endif\n';
export function createPost(renderer, scene, camera, skyKind) {
  const phone = PHONE; renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 0.8;
  scene.environment = sky; scene.background = paintedSky(skyKind === 'cold'); scene.environmentIntensity = 1.0; scene.environmentRotation.y = 4.6; scene.backgroundIntensity = 1.05;
  // Phones draw straight to the screen: their chips smooth edges almost for free that way, and what the effects cost goes into resolution instead.
  if (phone) { scene.backgroundIntensity = 0.9; let level = 1; return { size() {}, render() { renderer.render(scene, camera); }, set(l) { level = l; }, get level() { return level; } }; }
  const comp = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: phone ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })); comp.addPass(new RenderPass(scene, camera));
  const ao = contactShadows(camera); ao.forEach(p => comp.addPass(p));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.16, 0.45, 2.2); { const hp = bloom.materialHighPassFilter; hp.fragmentShader = hp.fragmentShader.replace('gl_FragColor = mix( outputColor, texel, alpha );', 'gl_FragColor = mix( outputColor, texel, alpha ); if (any(isnan(gl_FragColor)) || any(isinf(gl_FragColor))) gl_FragColor = vec4(0.); gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(12.));'); if (!hp.fragmentShader.includes('isnan')) console.warn('bloom guard missing'); } comp.addPass(bloom); comp.addPass(new OutputPass());
  comp.addPass(new ShaderPass({ uniforms: { tDiffuse: { value: null } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=vec4(position,1.); }',
    fragmentShader: `uniform sampler2D tDiffuse; varying vec2 u; float lu(vec3 c){ return dot(c,vec3(.3,.59,.11)); }
      vec3 smoothEdges(){ vec2 p=1./vec2(textureSize(tDiffuse,0)); vec3 m=texture2D(tDiffuse,u).rgb; float a=lu(texture2D(tDiffuse,u+vec2(-p.x,-p.y)).rgb),b=lu(texture2D(tDiffuse,u+vec2(p.x,-p.y)).rgb),c=lu(texture2D(tDiffuse,u+vec2(-p.x,p.y)).rgb),d=lu(texture2D(tDiffuse,u+p).rgb),e=lu(m),lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d))); if(hi-lo<max(.04,hi*.1)) return m;
        vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); g=clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.008)),-6.,6.)*p; vec3 A=.5*(texture2D(tDiffuse,u-g/6.).rgb+texture2D(tDiffuse,u+g/6.).rgb),B=A*.5+.25*(texture2D(tDiffuse,u-g*.5).rgb+texture2D(tDiffuse,u+g*.5).rgb); float k=lu(B); return k<lo||k>hi?A:B; }
      void main(){ vec3 c=smoothEdges(); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.06); c+=vec3(.0,.004,.014)*(1.-l)*(1.-l); c=mix(c,c*c*(3.-2.*c),.08); c*=mix(.9,1.,smoothstep(1.1,.35,length((u-.5)*vec2(1.,1.05)))); gl_FragColor=vec4(c,1.); }` }));
  let level = -1;
  const set = l => { if(level===l)return; level = l; ao.forEach(p => { p.enabled = l > 1; }); bloom.enabled = l > 0;
    const samples=l===2?4:l===1?2:0;
    for(const rt of [comp.renderTarget1,comp.renderTarget2])if(rt.samples!==samples){rt.samples=samples;rt.dispose();}
    renderer.shadowMap.autoUpdate = true; }; set(phone ? 1 : 2);
  return { size(w, h, dpr) { comp.setPixelRatio(dpr); comp.setSize(w, h); }, render() { comp.render(); }, set, get level() { return level; } };
}
