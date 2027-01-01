// Turns rigged characters into compact skinned models: fewer bones, clips sampled at a fixed rate, recoloured outfits.
import { gzipSync } from 'node:zlib';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { MeshoptDecoder, MeshoptSimplifier as Simp } from 'meshoptimizer';
import * as THREE from '/home/claude/biggerisbetter/node_modules/three/build/three.module.js'; import sharp from 'sharp'; import fs from 'fs';
await MeshoptDecoder.ready; await Simp.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const HUMAN = ['Hip', 'Waist', 'Spine02', 'Head', 'L_Upperarm', 'L_Forearm', 'L_Hand', 'R_Upperarm', 'R_Forearm', 'R_Hand', 'L_Thigh', 'L_Calf', 'L_Foot', 'R_Thigh', 'R_Calf', 'R_Foot'];
// looks: [hue shift of the clothes, clothes brightness, skin multiplier rgb]
const SK = [[1, 1, 1], [.86, .74, .64], [.70, .53, .43], [.54, .39, .31]];
const SKM = [[1, 1, 1], [.92, 1, .9], [.64, .72, .62], [.44, .5, .44]]; // dad starts out sunburnt pink
const cloth = { man: (h, s, v) => s > .74 && (h < 14 || h > 346), woman: (h, s) => h > 150 && h < 215 && s > .3, lanky: (h, s) => h > 38 && h < 175 && s > .42 };
const LOOK = { man: [[0, 1, 0], [215, .9, 1], [130, .8, 2], [40, 1.1, 3]], woman: [[0, 1, 0], [150, 1, 1], [215, 1.05, 3], [-110, 1, 2]], lanky: [[0, 1, 0], [150, 1, 2], [-60, 1, 1], [270, .9, 3]], dog: [[0, 1, 0]] };
const HEIGHT = { man: 1.62, woman: 1.48, lanky: 1.95, dog: 0.66 }, FAR = { man: 2000, woman: 2000, lanky: 1900, dog: 1300 };
const ROTS = { dog: 0.42 }; let ROT; const T = 1024, NT = 512, FPS = 15;
const bins = [], man = {}, col = [], nrm = [], mask = []; let off = 0, layer = 0;
const push = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), o = off; bins.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { bins.push(Buffer.alloc(pad)); off += pad; } return o; };
for (const name of process.argv.slice(2)) {
  ROT = new THREE.Matrix4().makeRotationY(-Math.PI / 2 + (ROTS[name] || 0));
  const doc = await io.read(`../tripo/${name}2.glb`), root = doc.getRoot(), skin = root.listSkins()[0], joints = skin.listJoints(), ibm = joints.map((_, i) => new THREE.Matrix4().fromArray(skin.getInverseBindMatrices().getElement(i, [])));
  const node = root.listNodes().find(n => n.getMesh() && n.getSkin()), prim = node.getMesh().listPrimitives()[0], parent = new Map(); for (const n of root.listNodes()) for (const c of n.listChildren()) parent.set(c, n);
  const local = new Map(), world = n => { const l = local.get(n) || n.getMatrix(), m = new THREE.Matrix4().fromArray(l); const p = parent.get(n); return p ? world(p).multiply(m) : m; };
  const S = () => joints.map((j, i) => world(j).multiply(ibm[i]));
  const rest = S(), Q = rest[1].clone(); let err = 0; for (const m of rest) for (let i = 0; i < 16; i++) err = Math.max(err, Math.abs(m.elements[i] - Q.elements[i])); 
  // rest-space geometry: metres, facing +z, feet at 0
  const A = s => prim.getAttribute(s); let n = A('POSITION').getCount(); const pos = [], nor = [], uv = [], v = new THREE.Vector3(), box = new THREE.Box3(), Qn = new THREE.Matrix3().getNormalMatrix(Q), Rn = new THREE.Matrix3().setFromMatrix4(ROT);
  for (let i = 0; i < n; i++) { v.fromArray(A('POSITION').getElement(i, [])).applyMatrix4(Q).applyMatrix4(ROT); pos.push(v.clone()); box.expandByPoint(v); nor.push(new THREE.Vector3().fromArray(A('NORMAL').getElement(i, [])).applyMatrix3(Qn).applyMatrix3(Rn).normalize()); uv.push(A('TEXCOORD_0').getElement(i, [])); }
  const sc = HEIGHT[name] / (box.max.y - box.min.y), F = new THREE.Matrix4().makeScale(sc, sc, sc).multiply(new THREE.Matrix4().makeTranslation(0, -box.min.y, 0)).multiply(ROT), Fi = F.clone().invert(), Qi = Q.clone().invert();
  pos.forEach(p => { p.y -= box.min.y; p.multiplyScalar(sc); });
  // bones
  const names = joints.map(j => j.getName()), keep = name === 'dog' ? names.map((_, i) => i) : HUMAN.map(k => names.indexOf(k)), up = i => { let p = parent.get(joints[i]); while (p) { const k = joints.indexOf(p); if (k >= 0) return k; p = parent.get(p); } return -1; };
  const near = i => { while (i >= 0 && !keep.includes(i)) i = up(i); return i < 0 ? 0 : keep.indexOf(i); }, par = keep.map(i => { const p = up(i); let k = p; while (k >= 0 && !keep.includes(k)) k = up(k); return k < 0 ? -1 : keep.indexOf(k); });
  const order = keep.map((_, i) => i); for (const i of order) if (par[i] >= i) throw name + ' order ' + names[keep[i]];
  const piv = keep.map(i => { const p = new THREE.Vector3().setFromMatrixPosition(world(joints[i])); return p.applyMatrix4(F); });
  // clips
  const clips = {};
  for (const an of root.listAnimations()) {
    const ch = an.listChannels(), dur = Math.max(...ch.map(c => { const a = c.getSampler().getInput(); return a.getScalar(a.getCount() - 1); })), nf = Math.max(2, Math.round(dur * FPS)), qs = new Int16Array(nf * keep.length * 4), tr = new Float32Array(nf * 3);
    for (let f = 0; f < nf; f++) { const t = f / nf * dur; local.clear(); const trs = new Map();
      for (const c of ch) { const s = c.getSampler(), I = s.getInput(), O = s.getOutput(), N = I.getCount(); let k = 0; while (k < N - 2 && I.getScalar(k + 1) <= t) k++; const a = I.getScalar(k), b = I.getScalar(Math.min(N - 1, k + 1)), w = b > a ? Math.min(1, Math.max(0, (t - a) / (b - a))) : 0, x = O.getElement(k, []), y = O.getElement(Math.min(N - 1, k + 1), []), tn = c.getTargetNode(), e = trs.get(tn) || { t: tn.getTranslation(), r: tn.getRotation(), s: tn.getScale() };
        if (c.getTargetPath() === 'rotation') e.r = new THREE.Quaternion().fromArray(x).slerp(new THREE.Quaternion().fromArray(y), w).toArray(); else if (c.getTargetPath() !== 'weights') e[c.getTargetPath() === 'translation' ? 't' : 's'] = x.map((q, i) => q + (y[i] - q) * w); trs.set(tn, e); }
      for (const [k, e] of trs) local.set(k, new THREE.Matrix4().compose(new THREE.Vector3(...e.t), new THREE.Quaternion(...e.r), new THREE.Vector3(...e.s)).toArray());
      const D = S().map(m => F.clone().multiply(m).multiply(Qi).multiply(Fi)); // moves a rest-space point to its animated place
      keep.forEach((b, i) => { const L = par[i] < 0 ? D[b] : D[keep[par[i]]].clone().invert().multiply(D[b]), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(); L.decompose(p, q, s); q.normalize(); qs.set([q.x, q.y, q.z, q.w].map(z => Math.round(z * 32767)), (f * keep.length + i) * 4); if (!i) piv[0].clone().applyMatrix4(L).sub(piv[0]).toArray(tr, f * 3); }); }
    local.clear(); clips[an.getName().replace(/.*:/, '')] = { nf, dur: +dur.toFixed(3), q: push(qs), t: push(tr) }; console.log(' clip', an.getName(), dur.toFixed(2), nf, 'root', [...tr.slice(0, 3)].map(z => z.toFixed(2)).join());
  }
  // drop loose flakes
  let idx = [...prim.getIndices().getArray()]; { const key = new Map(), id = pos.map(p => { const k = p.toArray().map(z => Math.round(z * 2000)).join(); if (!key.has(k)) key.set(k, key.size); return key.get(k); }), uf = [...Array(key.size).keys()], find = x => { while (uf[x] !== x) x = uf[x] = uf[uf[x]]; return x; };
    for (let t = 0; t < idx.length; t += 3) { uf[find(id[idx[t]])] = find(id[idx[t + 1]]); uf[find(id[idx[t + 1]])] = find(id[idx[t + 2]]); } const c = new Map(); for (let t = 0; t < idx.length; t += 3) { const r = find(id[idx[t]]); c.set(r, (c.get(r) || 0) + 1); }
    const sz = [...c.values()].sort((a, b) => b - a); console.log(name, 'verts', n, 'tris', idx.length / 3, 'rest err', err.toFixed(4), 'parts', sz.length, sz.slice(0, 14).join(' '), '...', 'left arm x', piv[4]?.x.toFixed(2));
    const top = new Map(); for (const v of idx) { const r = find(id[v]); top.set(r, Math.max(top.get(r) ?? -9, pos[v].y)); } const out = []; for (let t = 0; t < idx.length; t += 3) if (top.get(find(id[idx[t]])) > HEIGHT[name] * 0.035 && !(name === 'woman' && Math.max(pos[idx[t]].y, pos[idx[t + 1]].y, pos[idx[t + 2]].y) < 0.03)) out.push(idx[t], idx[t + 1], idx[t + 2]); idx = out; }
  const used = [...new Set(idx)], back = new Map(used.map((v, i) => [v, i])); idx = idx.map(v => back.get(v)); const all = n; { const f = a => used.map(v => a[v]); const p2 = f(pos), n2 = f(nor), u2 = f(uv); pos.length = nor.length = uv.length = 0; pos.push(...p2); nor.push(...n2); uv.push(...u2); }
  n = used.length;
  let low; { const flat = new Float32Array(pos.flatMap(p => p.toArray())), at = new Float32Array(n * 5); for (let i = 0; i < n; i++) at.set([nor[i].x, nor[i].y, nor[i].z, uv[i][0], uv[i][1]], i * 5); const [ni, e] = Simp.simplifyWithAttributes(Uint32Array.from(idx), flat, 3, at, 5, [0.3, 0.3, 0.3, 0.6, 0.6], null, FAR[name] * 3, 0.2, []); low = [...ni]; console.log('  near', idx.length / 3, 'far', low.length / 3, 'error', e.toFixed(4)); }
  // Soft darkening in the creases (under a chin, a moustache, an armpit), worked out once here so every phone gets it for free.
  const ao = new Uint8Array(n); { const t = low.length / 3, V = new Float32Array(t * 9), RR = HEIGHT[name] * 0.3; for (let k = 0; k < t; k++) { const a = pos[low[k * 3]], b = pos[low[k * 3 + 1]], c = pos[low[k * 3 + 2]]; V.set([a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, c.x - a.x, c.y - a.y, c.z - a.z], k * 9); }
    const NR = 56, raw = new Float32Array(n), tx = new THREE.Vector3(), ty = new THREE.Vector3(), d = new THREE.Vector3(); for (let i = 0; i < n; i++) { const N0 = nor[i], O = pos[i].clone().addScaledVector(N0, HEIGHT[name] * 0.012); tx.set(Math.abs(N0.y) < 0.9 ? 0 : 1, Math.abs(N0.y) < 0.9 ? 1 : 0, 0).cross(N0).normalize(); ty.crossVectors(N0, tx); let occ = 0;
      for (let r = 0; r < NR; r++) { const u = (r + 0.5) / NR, ph = r * 2.39996 + i, sr = Math.sqrt(u), cz = Math.sqrt(1 - u); d.copy(N0).multiplyScalar(cz).addScaledVector(tx, sr * Math.cos(ph)).addScaledVector(ty, sr * Math.sin(ph)); let best = RR; const dx = d.x, dy = d.y, dz = d.z;
        for (let k = 0, m = 0; k < t; k++, m += 9) { const e1x = V[m + 3], e1y = V[m + 4], e1z = V[m + 5], e2x = V[m + 6], e2y = V[m + 7], e2z = V[m + 8], px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (det > -1e-12 && det < 1e-12) continue; const inv = 1 / det, sx = O.x - V[m], sy = O.y - V[m + 1], sz = O.z - V[m + 2], uu = (sx * px + sy * py + sz * pz) * inv; if (uu < 0 || uu > 1) continue; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, vv = (dx * qx + dy * qy + dz * qz) * inv; if (vv < 0 || uu + vv > 1) continue; const h = (e2x * qx + e2y * qy + e2z * qz) * inv; if (h > 1e-4 && h < best) best = h; }
        occ += 1 - best / RR; } raw[i] = 1 - occ / NR; }
    // smooth across the surface so no triangle edges show
    const key = new Map(), g = pos.map(p => { const k = p.toArray().map(z => Math.round(z * 2000)).join(); if (!key.has(k)) key.set(k, key.size); return key.get(k); }); let v = new Float32Array(key.size), c = new Float32Array(key.size); raw.forEach((x, i) => { v[g[i]] += x; c[g[i]]++; }); v = v.map((x, i) => x / c[i]);
    for (let it = 0; it < 4; it++) { const s2 = v.slice(), w = new Float32Array(v.length).fill(1); for (let k = 0; k < idx.length; k += 3) for (let e = 0; e < 3; e++) { const a = g[idx[k + e]], b = g[idx[k + (e + 1) % 3]]; s2[a] += v[b] * 0.5; w[a] += 0.5; s2[b] += v[a] * 0.5; w[b] += 0.5; } v = s2.map((x, i) => x / w[i]); } for (let i = 0; i < n; i++) ao[i] = Math.round(Math.min(1, Math.max(0, v[g[i]])) * 255); }
  const bo = new Uint8Array(n * 4), we = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const j = A('JOINTS_0').getElement(used[i], []), w = A('WEIGHTS_0').getElement(used[i], []), m = new Map(); j.forEach((b, k) => w[k] > 0 && m.set(near(b), (m.get(near(b)) || 0) + w[k])); const e = [...m].sort((a, b) => b[1] - a[1]).slice(0, 4), sum = e.reduce((s, x) => s + x[1], 0); let left = 255; e.forEach(([b, x], k) => { bo[i * 4 + k] = b; const q = k === e.length - 1 ? left : Math.round(x / sum * 255); we[i * 4 + k] = q; left -= q; }); }
  const names2 = keep.map(i => names[i]); if (name === 'dog') { // the rigger skipped one front leg: mirror the other
    const mid = (piv[15].x + piv[19].x) / 2, m = [11, 12, 13].map(i => new THREE.Vector3(2 * mid - piv[i].x, piv[i].y, piv[i].z)); piv.push(...m); par.push(6, 23, 24); names2.push('FL0', 'FL1', 'FL2'); const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
    for (let i = 0; i < n; i++) { const p = pos[i]; const q = ss(mid - 0.02, mid - 0.06, p.x) * ss(-0.075, -0.035, p.z) * ss(0.225, 0.15, p.y); if (q < 0.02) continue; const kn = ss(m[1].y + 0.03, m[1].y - 0.03, p.y), ft = ss(m[2].y + 0.02, m[2].y - 0.015, p.y), w = [[bo[i * 4], we[i * 4] / 255 * (1 - q)], [23, q * (1 - kn)], [24, q * kn * (1 - ft)], [25, q * kn * ft]], S0 = w.reduce((a, b) => a + b[1], 0); let left = 255; w.forEach(([b, x], k) => { bo[i * 4 + k] = b; const v = k === 3 ? left : Math.min(left, Math.round(x / S0 * 255)); we[i * 4 + k] = v; left -= v; }); }
    for (const k in clips) delete clips[k]; }
  const P = new Float32Array(pos.flatMap(p => p.toArray())), N = new Int8Array(nor.flatMap(p => p.toArray().map(z => Math.round(z * 127)))), U = new Uint16Array(uv.flat().map(z => Math.round(Math.min(1, Math.max(0, z)) * 65535)));
  man[name] = { layer, looks: LOOK[name].length, n, i: idx.length, h: HEIGHT[name], p: push(P), nr: push(N), uv: push(U), ix: push(Uint16Array.from(idx)), lx: push(Uint16Array.from(low)), li: low.length, ao: push(ao), hue: LOOK[name], b: push(bo), w: push(we), par, bones: names2, piv: piv.map(p => p.toArray().map(z => +z.toFixed(4))), clips };
  // textures
  const mat = prim.getMaterial(), raw = await sharp(Buffer.from(mat.getBaseColorTexture().getImage())).removeAlpha().resize(T, T, { kernel: 'lanczos3' }).raw().toBuffer();
  const nb = await sharp(Buffer.from(mat.getNormalTexture().getImage())).removeAlpha().resize(NT, NT).raw().toBuffer(), rb = await sharp(Buffer.from(mat.getMetallicRoughnessTexture().getImage())).removeAlpha().resize(NT, NT).raw().toBuffer(); for (let k = 0; k < NT * NT; k++) nb[k * 3 + 2] = rb[k * 3 + 1]; const nPng = await sharp(nb, { raw: { width: NT, height: NT, channels: 3 } }).png().toBuffer();
  const mk = Buffer.alloc(T * T * 3); // red: clothes that change colour, green: skin
  for (let k = 0; k < raw.length; k += 3) { const r = raw[k] / 255, g = raw[k + 1] / 255, b = raw[k + 2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, s = mx ? d / mx : 0, h = d ? (mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 : 0; if (cloth[name]?.(h, s, mx)) mk[k] = 255; else if ((h < 42 || h > 340) && s > 0.14 && mx > 0.3) mk[k + 1] = Math.min(1, (s - 0.14) / 0.12) * 255; }
  const put = async (list, buf, size) => list.push({ input: await sharp(buf, { raw: { width: size, height: size, channels: 3 } }).png().toBuffer(), left: layer % 2 * size, top: (layer >> 1) * size });
  await put(col, raw, T); nrm.push({ input: nPng, left: layer % 2 * NT, top: (layer >> 1) * NT }); await put(mask, await sharp(mk, { raw: { width: T, height: T, channels: 3 } }).resize(NT, NT).raw().toBuffer(), NT); layer++;
}
const O = '/home/claude/biggerisbetter/src/models/'; fs.writeFileSync(O + 'actors.bin.gz', gzipSync(Buffer.concat(bins), { level: 9 })); 
const sheet = (list, size, bg, q, file) => sharp({ create: { width: size * 2, height: size * 2, channels: 3, background: bg } }).composite(list).webp({ quality: q }).toFile(O + file);
await sheet(col, T, { r: 128, g: 128, b: 128 }, 90, 'actors-color.webp'); await sheet(nrm, NT, { r: 128, g: 128, b: 180 }, 90, 'actors-normal.webp'); await sheet(mask, NT, { r: 0, g: 0, b: 0 }, 80, 'actors-mask.webp');
fs.writeFileSync(O + 'actors.json', JSON.stringify({ skins: { man: SKM, other: SK }, who: man }));
console.log('layers', layer, 'bin', off);
