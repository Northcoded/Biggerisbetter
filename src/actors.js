// Characters with real skeletons, drawn in batches. Tripo made the models, bones and run/look-around moves;
// the flailing, sitting, swimming and general despair are worked out here, bone by bone.
import * as THREE from 'three';
import { unzip, surface, actCol, actNor } from './look.js';
import { toy, scan } from './models.js';
import binUrl from './models/actors.bin.gz?inline';
import CAST from './models/actors.json';
const MAN = CAST.who;
// Looks beyond the everyday ones, for costumes: [hue shift, brightness, skin, how much colour is left].
const DYES = { white: [0, 1.5, 0, 0.05], black: [0, 0.42, 0, 0.12], burnt: [0, 1, [1.12, 0.6, 0.52], 1] }, LOOKS = 8;
// Things to wear, modelled around the wearer's own head or chest. Generic hats say where they sit on each build: [height, forward, size].
const WEAR = {
  veil: { bone: 'Head' }, top: { bone: 'Head' }, bow: { bone: 'Spine02' }, specs: { bone: 'Head' }, book: { bone: 'Spine02' }, mirror: { bone: 'Head' }, steth: { bone: 'Spine02' }, guard: { bone: 'Head' }, whistle: { bone: 'Spine02' }, bucket: { bone: 'Head' }, snork: { bone: 'Head' },
  straw: { bone: 'Head', fit: { man: [1.4, -0.05, 1.05], woman: [1.33, -0.01, 1.2], lanky: [1.8, 0, 0.92] } },
  paper: { bone: 'Spine02' },
  bobble: { bone: 'Head', fit: { man: [1.38, -0.02, 1.0], woman: [1.3, 0.0, 1.12], lanky: [1.76, 0.01, 0.86] } }, ski: { bone: 'L_Foot', both: 'R_Foot' },
  crab: { bone: 'Head', geo: () => scan('crab', 0.3, 0.5, -Math.PI / 2).translate(0, 1.44, 0.27) },
};
const SUITS = [0, 0xfab41c, 0xf2453a, 0x2f7fd6, 0x29b8a8, 0xf0508c, 0xffa53a].map(c => new THREE.Color(c)); // the hat never matches the suit
const buf = unzip(binUrl), S = Math.sin, WIDE = 33 * 3;

const skinHead = `attribute vec4 bon, wts; uniform highp sampler2D tBones; mat4 bones(){ int row=gl_InstanceID; vec4 a=vec4(0.),b=vec4(0.),c=vec4(0.);
  for(int i=0;i<4;i++){ float w=wts[i]; if(w<=0.) continue; int x=int(bon[i]+.5)*3; a+=w*texelFetch(tBones,ivec2(x,row),0); b+=w*texelFetch(tBones,ivec2(x+1,row),0); c+=w*texelFetch(tBones,ivec2(x+2,row),0); } return transpose(mat4(a,b,c,vec4(0.,0.,0.,1.))); }`;
// Recolours clothes and skin per person from the one sharp texture, and shades creases with darkness stored in the model.
const paint = `uniform sampler2DArray tAC,tAN; uniform float uLayer,uBand; uniform vec3 uCloth[8],uSkin[8]; varying float vAO; varying vec3 vSuit;
  const vec3 SUIT[6]=vec3[6](vec3(.90,.10,.07),vec3(.05,.38,.72),vec3(.98,.58,.03),vec3(.90,.16,.46),vec3(.06,.56,.50),vec3(.44,.22,.72));
  const vec3 TROU[6]=vec3[6](vec3(.05,.07,.16),vec3(.98,.62,.05),vec3(.10,.12,.30),vec3(.05,.42,.50),vec3(.85,.82,.74),vec3(.98,.50,.12));
  vec3 dye(vec3 c,vec3 k){ float q=max(c.r,max(c.g,c.b)),d=q-min(c.r,min(c.g,c.b)),h=d<1e-4?0.:q==c.r?mod((c.g-c.b)/d,6.):q==c.g?(c.b-c.r)/d+2.:(c.r-c.g)/d+4.; h=mod(h/6.+k.x,1.); vec3 p=clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,0.,1.); return q*k.y*mix(vec3(1.),p,min(1.,d/max(q,1e-4)*k.z)); }`;
const lin = v => Math.pow(v, 2.2);
function skinned(m, tex, lit, info) {
  const base = m.onBeforeCompile; m.customProgramCacheKey = () => 'actor' + lit;
  m.onBeforeCompile = sh => { base?.call(m, sh); sh.uniforms.tBones = { value: tex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + skinHead + (lit ? '\nattribute float look,ao,suit; attribute vec2 body; varying float vAO; varying vec3 vSuit;' : '')).replace('void main() {', 'void main() {\n mat4 B=bones();' + (lit ? ' vAO=ao; vSuit=vec3(suit,body);' : ''))
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal=mat3(B)*objectNormal;').replace('#include <begin_vertex>', '#include <begin_vertex>\n ' + (lit ? 'if(suit>.5){ float pad=body.x+body.y; transformed+=normal*.022*pad*(.55+.45*abs(sin(position.y*19.))); }' : '') + ' transformed=(B*vec4(transformed,1.)).xyz;').replace('vSurf=surf;', 'vSurf=look;');
    if (!lit) return;
    const sk = CAST.skins[info.name] || CAST.skins.other, pad = f => Array.from({ length: LOOKS }, (_, i) => f(info.hue[i] || info.hue[0]));
    Object.assign(sh.uniforms, { tAC: { value: actCol }, tAN: { value: actNor }, uLayer: { value: info.layer }, uBand: { value: info.h * 0.6 }, uCloth: { value: pad(h => new THREE.Vector3(h[0] / 360, lin(h[1]), h[3] ?? 1)) }, uSkin: { value: pad(h => new THREE.Vector3(...(h[2].length ? h[2] : sk[h[2]]).map(lin))) } });
    sh.fragmentShader = sh.fragmentShader.replace('vec3 gBump,gN; float sId;', 'vec3 gBump,gN; float sId;\n' + paint)
      .replace('diffuseColor.rgb*=texture(tCol,vec3(vPU,sId-10.)).rgb*1.12; gN=texture(tNor,vec3(vPU,sId-10.)).rgb;', 'vec4 ac=texture(tAC,vec3(vPU,uLayer)),an=texture(tAN,vec3(vPU,uLayer)); int li=int(sId-9.5); vec3 k=ac.rgb; if(li>0) k=mix(k*mix(vec3(1.),uSkin[li],an.a),dye(ac.rgb,uCloth[li]),ac.a); float pad=smoothstep(.42,.58,vSuit.y+vSuit.z); if(vSuit.x>.5&&pad>0.){ int s=int(vSuit.x-.5); bool legs=vSuit.z>vSuit.y; float q=abs(sin(vOP.y*19.)); vec3 c=(legs?TROU[s]:SUIT[s])*mix(.58,1.,smoothstep(0.,.35,q)); if(!legs){ c=mix(c,TROU[s]*1.1,smoothstep(.012,.0,abs(vOP.y-uBand)-.035)); if(vON.z>.1) c=mix(c,vec3(.90,.88,.82),smoothstep(.014,.008,abs(vOP.x))); } k=mix(k,c,pad); an.rgb=mix(an.rgb,vec3(.5,.5,1.),pad*.8); } diffuseColor.rgb*=k; gN=an.rgb;')
      // Creases lose sky light first and a little of everything else; warm, never black. A thin rim of sky light lifts the outline off the sand.
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
      { float o=smoothstep(.12,.92,vAO); vec3 crease=mix(vec3(.42,.33,.33),vec3(1.),o); reflectedLight.indirectDiffuse*=crease; reflectedLight.directDiffuse*=mix(vec3(1.),crease,.3); reflectedLight.indirectSpecular*=o; reflectedLight.directSpecular*=mix(.4,1.,o);
        vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz); reflectedLight.indirectDiffuse*=mix(.62,1.12,smoothstep(-.9,.9,dot(normal,up)));
        float rim=pow(1.-max(dot(normalize(vViewPosition),normal),0.),3.5); reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.75,.9,1.)*rim*.55*o; }`); };
  return m;
}

function load(name, count, scene, far) { // far: the same character with a sixth of the triangles
  const m = MAN[name], g = new THREE.BufferGeometry(), P = new Float32Array(buf, m.p, m.n * 3), n8 = new Int8Array(buf, m.nr, m.n * 3), u = new Uint16Array(buf, m.uv, m.n * 2);
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(n8, v => v / 127), 3)); g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(u, v => v / 65535), 2));
  g.setAttribute('bon', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(buf, m.b, m.n * 4)), 4)); g.setAttribute('wts', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(buf, m.w, m.n * 4), v => v / 255), 4)); g.setAttribute('surf', new THREE.BufferAttribute(new Float32Array(m.n), 1));
  g.setAttribute('ao', new THREE.BufferAttribute(new Uint8Array(buf, m.ao, m.n), 1, true)); g.setIndex(new THREE.BufferAttribute(far ? new Uint16Array(buf, m.lx, m.li) : new Uint16Array(buf, m.ix, m.i), 1)); const look = new THREE.InstancedBufferAttribute(new Float32Array(count), 1); g.setAttribute('look', look); const suit = new THREE.InstancedBufferAttribute(new Float32Array(count), 1); g.setAttribute('suit', suit);
  { const part = m.bones.map(b => (/Head|Neck|Hand|Tail|Foot|Toe/i.test(b) ? 0 : /Hip|Pelvis|Thigh|Calf|Root/i.test(b) ? 2 : 1)), b = g.attributes.bon.array, w = g.attributes.wts.array, o = new Float32Array(m.n * 2); for (let i = 0; i < m.n; i++) for (let k = 0; k < 4; k++) { const q = part[b[i * 4 + k]]; if (q) o[i * 2 + q - 1] += w[i * 4 + k]; } g.setAttribute('body', new THREE.BufferAttribute(o, 2)); }
  const data = new Float32Array(WIDE * count * 4), tex = new THREE.DataTexture(data, WIDE, count, THREE.RGBAFormat, THREE.FloatType);
  const mesh = new THREE.InstancedMesh(g, skinned(surface({ side: THREE.DoubleSide }), tex, 1, { name, h: m.h, layer: m.layer, hue: [...m.hue, ...Object.values(DYES)] }), count); mesh.customDepthMaterial = skinned(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), tex, 0);
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.setColorAt(0, new THREE.Color(1, 1, 1)); mesh.n = 0; scene.add(mesh);
  const clips = {}; for (const k in m.clips) { const c = m.clips[k]; clips[k] = { ...c, q: new Int16Array(buf, c.q, c.nf * m.par.length * 4), t: new Float32Array(buf, c.t, c.nf * 3) }; }
  const id = Object.fromEntries(m.bones.map((b, i) => [b, i])), piv = m.piv.map(p => new THREE.Vector3(...p));
  // How far each limb is from hanging straight down in the modelled pose.
  const hang = (a, b) => new THREE.Quaternion().setFromUnitVectors(piv[id[b]].clone().sub(piv[id[a]]).normalize(), new THREE.Vector3(0, -1, 0));
  const rest = m.bones.includes('Hip') ? { L: hang('L_Upperarm', 'L_Hand'), R: hang('R_Upperarm', 'R_Hand'), l: hang('L_Thigh', 'L_Foot'), r: hang('R_Thigh', 'R_Foot') } : null;
  return { m, mesh, tex, data, look, suit, clips, id, piv, rest, wq: m.par.map(() => new THREE.Quaternion()), wp: m.par.map(() => new THREE.Vector3()), tq: m.par.map(() => new THREE.Quaternion()) };
}

export function createActors(scene, counts) {
  const A = {}; for (const k in counts) if (counts[k]) { A[k] = load(k, counts[k], scene); A[k + '_far'] = load(k, counts[k], scene, true); }
  const wear = {}, people = Object.entries(counts).reduce((s, [k, n]) => s + (k === 'dog' ? 0 : n), 0), cloth = surface({ vertexColors: true, side: THREE.DoubleSide });
  for (const k in WEAR) { const m = wear[k] = new THREE.InstancedMesh(WEAR[k].geo?.() || toy('w_' + k), cloth, people * (WEAR[k].both ? 2 : 1)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.n = 0; scene.add(m); }
  const eu = new THREE.Euler(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3(), s = new THREE.Vector3(), M = new THREE.Matrix4(), T = new THREE.Matrix4(), H = new THREE.Matrix4();
  function clip(a, name, t) { // sample a recorded move into tq, returns the height bob
    const c = a.clips[name], n = a.tq.length, f = ((t / c.dur) % 1 + 1) % 1 * c.nf, i = Math.floor(f) % c.nf, j = (i + 1) % c.nf, w = f - Math.floor(f), Q = c.q;
    for (let b = 0; b < n; b++) { let x = (i * n + b) * 4, y = (j * n + b) * 4; a.tq[b].set(Q[x] / 32767, Q[x + 1] / 32767, Q[x + 2] / 32767, Q[x + 3] / 32767).slerp(q.set(Q[y] / 32767, Q[y + 1] / 32767, Q[y + 2] / 32767, Q[y + 3] / 32767), w); }
    return c.t[i * 3 + 1] * (1 - w) + c.t[j * 3 + 1] * w;
  }
  const bend = (a, bone, x, y = 0, z = 0) => a.tq[a.id[bone]].setFromEuler(eu.set(x, y, z, 'ZXY'));
  const limb = (a, bone, rest, x, z) => bend(a, bone, x, 0, z).multiply(a.rest[rest]);
  const arms = (a, x0, z0, x1, z1, f0 = 0, f1 = f0) => { limb(a, 'L_Upperarm', 'L', x0, z0); limb(a, 'R_Upperarm', 'R', x1, -z1); bend(a, 'L_Forearm', -f0); bend(a, 'R_Forearm', -f1); };
  const legs = (a, x0, z0, x1, z1, k0 = 0, k1 = k0) => { limb(a, 'L_Thigh', 'l', x0, z0); limb(a, 'R_Thigh', 'r', x1, -z1); bend(a, 'L_Calf', k0); bend(a, 'R_Calf', k1); };
  function pose(a, e, t) {
    const p = e.phase, st = e.st, still = () => { for (const x of a.tq) x.identity(); };
    if (e.reading) { still(); arms(a, -1.0, -0.05, -1.0, -0.05, 0.75 + S(t * 1.7) * 0.05); legs(a, -1.45, 0.2, -1.45, 0.2, 1.45); bend(a, 'Head', 0.22 + S(t * 0.9) * 0.05, S(t * 0.6) * 0.25); return 0; } // some people will not be hurried
    if (st === 'cling' || st === 'towed') { still(); arms(a, S(t * 15 + p) * 0.12, 2.95, S(t * 14 + p) * 0.12, st === 'cling' ? 2.95 : 2.2 + S(t * 9) * 0.5, 0.05); legs(a, S(t * 17 + p) * 0.9, 0.12, -S(t * 17 + p) * 0.9, 0.12, 0.7 + S(t * 17 + p + 1.2) * 0.6, 0.7 - S(t * 17 + p + 1.2) * 0.6); bend(a, 'Head', -0.5, S(t * 11) * 0.3); return 0; }
    if (st === 'stuck' || st === 'fall') { still(); const f = st === 'fall' ? 1.4 : 0.75 + 0.35 * S(t * 0.7 + p * 3); // bursts of effort, then a breather
      bend(a, 'Waist', S(t * 5 + p) * 0.22 * f, S(t * 3.7 + p) * 0.35 * f, S(t * 4.3 + p * 2) * 0.2 * f); bend(a, 'Head', S(t * 6 + p) * 0.25, S(t * 8.5 + p) * 0.6 * f, S(t * 5 + p) * 0.2);
      arms(a, S(t * 11 + p) * 0.9 * f, 1.9 + S(t * 8 + p) * 0.8 * f, S(t * 12 + p + 2) * 0.9 * f, 1.9 + S(t * 9 + p + 1) * 0.8 * f, 0.5 + S(t * 13 + p) * 0.5, 0.5 + S(t * 14 + p) * 0.5);
      legs(a, S(t * 12 + p) * 0.8 * f, 0.25, S(t * 12 + p + 3.1) * 0.8 * f, 0.25, 0.6 + S(t * 12 + p + 1.2) * 0.55, 0.6 + S(t * 12 + p + 4.3) * 0.55); return 0; }
    if (st === 'flee') { const y = clip(a, 'run', t * 1.75 + p); if (p % 3 < 2) arms(a, S(t * 13 + p) * 0.45, 2.75 + S(t * 9 + p) * 0.25, S(t * 13 + p + 2) * 0.45, 2.75 + S(t * 10 + p) * 0.25, 0.25 + S(t * 15) * 0.25); return y; }
    if (st === 'swim') { still(); arms(a, S(t * 4 + p) * 0.4, 1.9 + S(t * 5 + p) * 0.7, S(t * 4 + p + 2) * 0.4, 1.9 + S(t * 5 + p + 3) * 0.7, 0.3); legs(a, S(t * 5) * 0.3, 0.1, -S(t * 5) * 0.3, 0.1); bend(a, 'Head', -0.15, S(t + p) * 0.4); return 0; }
    if (st === 'lie') { still(); if (p % 2 < 1) arms(a, 0, 2.55, 0, 0.35, 1.2, 0.1); else arms(a, 0, 2.6, 0, 2.6, 1.6); legs(a, 0, 0.12, p % 3 < 1 ? -0.7 : 0, 0.14, 0, p % 3 < 1 ? 1.3 : 0); bend(a, 'Spine02', S(t * 1.4 + p) * 0.03); return 0; }
    if (st === 'buried') { still(); arms(a, 0, 0.3, 0, 0.3); legs(a, 0, 0, 0, 0); bend(a, 'Head', e.scared ? S(t * 9) * 0.2 : 0, S(t * (e.scared ? 7 : 0.8) + p) * 0.7); return 0; }
    if (e.pose === 'ski' && e.st === 'idle') { const k = S(t * 2.1 + p * 3), up = e.panic ? 1 : 0; still(); arms(a, -0.55 - up * 0.3, 0.3 + up * 2.2 + up * S(t * 13 + p) * 0.4, -0.55 - up * 0.3, 0.3 + up * 2.2 + up * S(t * 12 + p + 1) * 0.4, 1.0 - up * 0.7); legs(a, -0.75, 0.1, -0.75, 0.1, 1.2); bend(a, 'Waist', 0.5, k * 0.15, k * 0.18); bend(a, 'Head', -0.35, up * S(t * 9) * 0.5); return -0.16; }
    switch (e.pose) {
      case 'yoga': { const w = S(t * 0.6) * 0.1; still(); arms(a, 0, 2.95 + w, 0, 2.95 - w); legs(a, 0, 0, -0.35, 0.95 + w, 0, 1.9); bend(a, 'Waist', 0, 0, w * 0.6); return 0; }
      case 'sit': still(); arms(a, -0.55 + S(t * 1.3 + p) * 0.05, 0.12, -0.55 + S(t * 1.1 + p) * 0.05, 0.12, 0.75); legs(a, -1.45, 0.16, -1.45, 0.16, 1.4, 1.4 + Math.max(0, S(t * 6 + p)) * 0.12); bend(a, 'Head', 0, S(t * 0.7 + p) * 0.55, S(t * 0.4 + p) * 0.1); return 0;
      case 'cheer': still(); arms(a, 0, 2.5 + S(t * 7 + p) * 0.35, 0, 2.5 + S(t * 7 + p + 1) * 0.35, 0.3); legs(a, 0, 0.1, 0, 0.1); return 0;
      case 'volley': still(); arms(a, -0.7, 2.4 + S(t * 6 + p) * 0.45, -0.7, 2.4 + S(t * 6 + p) * 0.45, 0.5); legs(a, -0.35 + S(t * 6) * 0.25, 0.2, -0.35 - S(t * 6) * 0.25, 0.2, 0.7); bend(a, 'Head', -0.35); return 0;
      case 'cook': clip(a, 'look_around', t + p * 5); limb(a, 'R_Upperarm', 'R', -0.75 + S(t * 5) * 0.12, -0.15); bend(a, 'R_Forearm', -1 + S(t * 5 + 1) * 0.3); limb(a, 'L_Upperarm', 'L', 0.25, 0.75); bend(a, 'L_Forearm', 0, 0, -1.7); return 0;
      case 'dig': still(); bend(a, 'Waist', 0.65 + S(t * 5) * 0.15); arms(a, -1 + S(t * 5) * 0.45, 0.05, -1 + S(t * 5) * 0.45, 0.05, 0.5); legs(a, -0.35, 0.22, 0.05, 0.22, 0.5, 0.35); return -0.05;
      case 'wait': if (e.scene === 'loo') { const j = Math.abs(S(t * 6 + p)); still(); arms(a, -0.45, -0.12, -0.45, -0.12, 0.9); legs(a, -0.2 - j * 0.12, -0.13, -0.2 - j * 0.12, -0.13, 0.4 + j * 0.24); bend(a, 'Waist', 0.25, S(t * 3 + p) * 0.15); bend(a, 'Head', -0.2, S(t * 1.7 + p) * 0.4); return -0.03 - j * 0.02; }
    }
    if (e.shock > 0) { still(); arms(a, S(t * 14 + p) * 0.3, 2.6 + S(t * 11 + p) * 0.3, S(t * 13 + p) * 0.3, 2.6 + S(t * 12 + p) * 0.3, 0.3); legs(a, -0.3, 0.2, -0.3, 0.2, 0.55); bend(a, 'Head', -0.25); return 0; }
    if (e.stroll && e.st === 'idle') { const y = clip(a, 'run', t * 1.15 + p); if (e.gawk === 2 || e.gawk === 1) { arms(a, -1.2, -0.12, -1.2, -0.12, 0.85); } return y; }
    switch (e.gawk) { // rubberneckers
      case 1: still(); limb(a, 'R_Upperarm', 'R', -1.5 + S(t * 9 + p) * 0.08, -0.05); bend(a, 'R_Forearm', -0.1); limb(a, 'L_Upperarm', 'L', 0.3, 0.8); bend(a, 'L_Forearm', 0, 0, -1.7); bend(a, 'Waist', -0.06, S(t * 1.5 + p) * 0.1); return 0;
      case 2: still(); arms(a, -1.15 + S(t * 2 + p) * 0.05, -0.12, -1.15 + S(t * 2 + p) * 0.05, -0.12, 0.85); bend(a, 'Waist', 0.05, S(t * 0.9 + p) * 0.2); return 0;
      case 3: still(); arms(a, -0.35, 2.15, -0.35, 2.15, 2.1); bend(a, 'Waist', -0.08, S(t * 2 + p) * 0.12); return 0;
      case 5: { const w = Math.max(0, S(t * 3 - e.x * 0.75)) ** 2; still(); arms(a, 0, 0.35 + w * 2.5, 0, 0.35 + w * 2.5, 0.2); legs(a, -0.35 * (1 - w), 0.12, -0.35 * (1 - w), 0.12, 0.6 * (1 - w)); bend(a, 'Head', -0.2 * w); return 0.1 * w - 0.04; } // a Mexican wave
      case 4: still(); arms(a, 0, 2.45 + S(t * 8 + p) * 0.45, 0, 2.45 + S(t * 8 + p + 1) * 0.45, 0.25); legs(a, 0, 0.14, 0, 0.14); return 0;
    }
    if (e.scared) return clip(a, 'scared_01', t + p); return clip(a, 'look_around', t + p * 5);
  }
  // The dog: bones 15/19 are the back legs, 11/23 the front, 2-3 the tail, 8-9 neck and head.
  const LEGS = [[11, 12, 13, 0, 1], [23, 24, 25, 0, -1], [15, 16, 17, 1, 1], [19, 20, 21, 1, -1]];
  function dogPose(a, e, t, dt) {
    const p = e.phase, Q = a.tq, set = (i, x, y = 0, z = 0) => Q[i].setFromEuler(eu.set(x, y, z, 'ZXY')); for (const x of Q) x.identity();
    const stuck = e.st === 'stuck' || e.st === 'fall', sp = stuck ? 4.5 : e.run || 0, A = sp < 0.08 ? 0 : Math.min(0.72, 0.22 + sp * 0.13), run = Math.min(1, Math.max(0, (sp - 2.2) / 1.2));
    e.gait = (e.gait ?? p) + dt * (stuck ? 17 : A ? Math.min(23, sp * 5.4 / Math.sin(A)) : 0); const g = e.gait, pee = e.mode === 'pee' ? e.lift || 0 : 0;
    for (const [hip, knee, foot, back, side] of LEGS) { // trotting moves diagonal pairs, galloping moves front and back pairs
      const f = g + (back ? 1 : 0) * (Math.PI * (1 - run) + 2.5 * run) + (side > 0 ? Math.PI * (1 - run) + 0.45 * run : 0), up = Math.max(0, -Math.cos(f)) * A;
      set(hip, S(f) * A); set(knee, up * (back ? 0.9 : 1.7)); set(foot, back ? -up * 0.7 : up * 0.8);
    }
    const wag = stuck ? 16 : pee ? 5 : 11 + sp, w = (pee ? 0.15 : 0.45); set(2, pee * -0.3, S(t * wag + p) * w); set(3, 0, S(t * wag + p - 0.7) * w * 1.3);
    const sniff = !stuck && !pee && sp < 0.1 ? Math.max(0, S(t * 0.55 + p * 4)) ** 0.5 : 0, pant = S(t * 15 + p) * 0.03;
    set(8, sniff * 0.35 - run * 0.1); set(9, sniff * 0.5 + pant + (stuck ? S(t * 9 + p) * 0.35 : S(g * 2) * A * 0.08), stuck ? S(t * 7 + p) * 0.5 : S(t * 0.8 + p) * 0.25 * (1 - pee) - pee * 0.5, S(t * 0.6 + p) * 0.12);
    set(0, run * S(g + 0.6) * 0.1); set(4, -run * S(g + 0.6) * 0.16, S(g) * A * 0.08);
    if (pee) { set(15, 0.25 * pee, 0, 1.2 * pee); set(16, 0.6 * pee); set(17, -0.4 * pee); set(0, 0, 0, -0.1 * pee); set(19, 0, 0, 0.1 * pee); set(11, 0, 0, 0.1 * pee); set(23, 0, 0, 0.1 * pee); }
    return Math.abs(S(g)) * A * 0.05 * (1 + run);
  }
  return {
    A, begin() { for (const k in A) A[k].mesh.n = 0; for (const k in wear) wear[k].n = 0; },
    write(e, t, size = 1) { // size: how much of the screen's height this one fills
      e.near = size > (e.near ? 0.1 : 0.125); const a = A[e.near ? e.actor : e.actor + '_far'], N = a.tq.length, dt = Math.min(0.1, Math.max(0, t - (e.drawnAt ?? -9))), bob = e.actor === 'dog' ? dogPose(a, e, t, dt) : pose(a, e, t), k = 1 - Math.exp(-dt * 26); e.drawnAt = t; if (e.gaze && e.actor !== 'dog' && !/stuck|fall|flee|tumble|cling|towed/.test(e.st)) a.tq[a.id.Head].premultiply(q.setFromEuler(eu.set(0, e.gaze, 0)));
      if (!e.bones) e.bones = a.tq.map(x => x.clone()); const row = a.mesh.n, D = a.data; let o = row * WIDE * 4; e.bob = (e.bob ?? bob) + (bob - (e.bob ?? bob)) * k;
      for (let i = 0; i < N; i++) { // easing between poses, then down the skeleton
        const l = e.bones[i].slerp(a.tq[i], k), p = a.m.par[i], W = a.wq[i], X = a.wp[i], c = a.piv[i];
        if (p < 0) { W.copy(l); X.copy(c); X.y += e.bob; } else { W.multiplyQuaternions(a.wq[p], l); X.copy(c).sub(a.piv[p]).applyQuaternion(a.wq[p]).add(a.wp[p]); }
        const { x, y, z, w } = W, m0 = 1 - 2 * (y * y + z * z), m1 = 2 * (x * y - z * w), m2 = 2 * (x * z + y * w), m3 = 2 * (x * y + z * w), m4 = 1 - 2 * (x * x + z * z), m5 = 2 * (y * z - x * w), m6 = 2 * (x * z - y * w), m7 = 2 * (y * z + x * w), m8 = 1 - 2 * (x * x + y * y);
        D[o++] = m0; D[o++] = m1; D[o++] = m2; D[o++] = X.x - m0 * c.x - m1 * c.y - m2 * c.z; D[o++] = m3; D[o++] = m4; D[o++] = m5; D[o++] = X.y - m3 * c.x - m4 * c.y - m5 * c.z; D[o++] = m6; D[o++] = m7; D[o++] = m8; D[o++] = X.z - m6 * c.x - m7 * c.y - m8 * c.z;
      }
      const hop = e.shock > 0 && /idle|perch/.test(e.st) ? Math.abs(S(t * 9 + e.phase)) * 0.3 * Math.min(1, e.shock * 2) : e.st === 'idle' && e.pose === 'volley' ? Math.abs(S(t * 3 + e.phase)) * 0.45 : e.st === 'swim' ? S(t * 2 + e.phase) * 0.08 : 0, f = e.st === 'stuck' ? e.fit : 1 - (e.shy || 0);
      M.compose(v.set(e.x, e.y + hop + (e.st === 'stuck' ? 0 : e.gy || 0), e.z), e.q, s.set(e.wx, e.wy, e.wx).multiplyScalar(f)); M.multiply(T.makeTranslation(0, -a.m.h / 2, 0)); a.mesh.setMatrixAt(row, M); a.look.array[row] = 10 + e.look; a.suit.array[row] = e.suit || 0; a.mesh.n++;
      if (e.wear) for (const k of e.wear) for (const bone of WEAR[k].both ? [WEAR[k].bone, WEAR[k].both] : [WEAR[k].bone]) { const w = WEAR[k], b = a.id[bone], c = a.piv[b], f = w.fit?.[e.actor], g = f ? f[2] : 1; // follow the bone it sits on
        H.compose(a.wp[b], a.wq[b], s.set(1, 1, 1)).multiply(T.makeScale(g, g, g).setPosition(w.both ? 0 : -c.x, (f ? f[0] : 0) - c.y, w.both ? 0.03 : (f ? f[1] : 0) - c.z)).premultiply(M); if (e.suit) wear[k].setColorAt(wear[k].n, SUITS[e.suit]); wear[k].setMatrixAt(wear[k].n++, H); }
    },
    flush() { for (const k in wear) { const m = wear[k]; m.count = m.n; m.visible = m.n > 0; if (m.n) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } } for (const k in A) { const { mesh, tex, look, suit } = A[k]; mesh.count = mesh.n; mesh.visible = mesh.n > 0; if (mesh.n) { mesh.instanceMatrix.needsUpdate = look.needsUpdate = suit.needsUpdate = tex.needsUpdate = true; } } },
    size: k => MAN[k].h, looks: k => MAN[k].hue.length, dyed: (k, dye) => MAN[k].hue.length + Object.keys(DYES).indexOf(dye),
  };
}
