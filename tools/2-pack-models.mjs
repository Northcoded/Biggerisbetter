import { gzipSync } from 'node:zlib';
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier as S, MeshoptDecoder } from 'meshoptimizer'; import sharp from 'sharp'; import fs from 'fs';
await S.ready; await MeshoptDecoder.ready; const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }), TRIPO = '/home/claude/tripo/';
const B = { gull: 2400, crab: 2200 };
const T = 512, NT = 256, col = [], nrm = [], man = {}, bins = []; let off = 0, layer = 0;
const push = a => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), o = off; bins.push(b); off += b.length; const pad = (4 - off % 4) % 4; if (pad) { bins.push(Buffer.alloc(pad)); off += pad; } return o; };
for (const [name, budget] of Object.entries(B)) {
  const doc = await io.read(/^(gull|crab)$/.test(name) ? TRIPO + name + '.glb' : `src/${name}/m.gltf`), prims = [];
  for (const node of doc.getRoot().listNodes()) { const mesh = node.getMesh(); if (!mesh) continue; const M = node.getWorldMatrix(); for (const p of mesh.listPrimitives()) prims.push([p, M]); }
  const total = prims.reduce((s, [p]) => s + p.getIndices().getCount() / 3, 0), mats = [...new Set(prims.map(([p]) => p.getMaterial()))], g = Math.ceil(Math.sqrt(mats.length)), P = [], N = [], U = [], I = [];
  for (const [p, M] of prims) {
    const get = s => { const a = p.getAttribute(s); if (!a) return; const k = a.getElementSize(), o = new Float32Array(a.getCount() * k), t = []; for (let i = 0; i < a.getCount(); i++) o.set(a.getElement(i, t).slice(0, k), i * k); return o; }, pos = Float32Array.from(get('POSITION')), nor = get('NORMAL'), uv = get('TEXCOORD_0'), idx = Uint32Array.from(p.getIndices().getArray()), n = pos.length / 3; if (!uv) continue;
    let id = idx; const want = budget ? Math.max(12, Math.round(idx.length / 3 * Math.min(1, budget / total))) * 3 : idx.length;
    if (want < idx.length) { const attr = new Float32Array(n * 5); for (let i = 0; i < n; i++) { attr[i * 5] = nor[i * 3]; attr[i * 5 + 1] = nor[i * 3 + 1]; attr[i * 5 + 2] = nor[i * 3 + 2]; attr[i * 5 + 3] = uv[i * 2]; attr[i * 5 + 4] = uv[i * 2 + 1]; }
      id = S.simplifyWithAttributes(idx, pos, 3, attr, 5, [0.3, 0.3, 0.3, 0.8, 0.8], null, want, 0.5, [])[0]; if (id.length > want * 1.6) { const r = S.simplifySloppy(id, pos, 3, null, want, 0.2)[0]; if (r.length) id = r; } }
    const map = new Map(), mi = mats.indexOf(p.getMaterial()), base = P.length / 3; let cnt = 0;
    for (let t = 0; t < id.length; t += 3) {
      const cu = Math.floor((uv[id[t] * 2] + uv[id[t + 1] * 2] + uv[id[t + 2] * 2]) / 3), cv = Math.floor((uv[id[t] * 2 + 1] + uv[id[t + 1] * 2 + 1] + uv[id[t + 2] * 2 + 1]) / 3);
      for (let k = 0; k < 3; k++) { const v = id[t + k], key = v + ',' + cu + ',' + cv; let j = map.get(key);
        if (j === undefined) { j = cnt++; map.set(key, j); const [x, y, z] = pos.subarray(v * 3, v * 3 + 3), nx = nor[v * 3], ny = nor[v * 3 + 1], nz = nor[v * 3 + 2]; P.push(M[0] * x + M[4] * y + M[8] * z + M[12], M[1] * x + M[5] * y + M[9] * z + M[13], M[2] * x + M[6] * y + M[10] * z + M[14]); let a = M[0] * nx + M[4] * ny + M[8] * nz, b = M[1] * nx + M[5] * ny + M[9] * nz, c = M[2] * nx + M[6] * ny + M[10] * nz, l = Math.hypot(a, b, c) || 1; N.push(a / l, b / l, c / l);
          const u = Math.min(1, Math.max(0, uv[v * 2] - cu)), w = Math.min(1, Math.max(0, uv[v * 2 + 1] - cv)); U.push((mi % g + u) / g, (Math.floor(mi / g) + w) / g); }
        I.push(base + j); } } }
  const cell = Math.floor(T / g), nc = Math.floor(NT / g), cc = [], nn = [];
  for (let i = 0; i < mats.length; i++) { const m = mats[i], x = i % g * cell, y = Math.floor(i / g) * cell, bt = m?.getBaseColorTexture(), nt = m?.getNormalTexture(), rt = m?.getMetallicRoughnessTexture(), f = m?.getBaseColorFactor() || [1, 1, 1, 1];
    cc.push({ input: bt ? await sharp(Buffer.from(bt.getImage())).ensureAlpha().resize(cell, cell).png().toBuffer() : await sharp({ create: { width: cell, height: cell, channels: 4, background: { r: f[0] ** .45 * 255 | 0, g: f[1] ** .45 * 255 | 0, b: f[2] ** .45 * 255 | 0, alpha: 1 } } }).png().toBuffer(), left: x, top: y });
    const nb = nt ? await sharp(Buffer.from(nt.getImage())).removeAlpha().resize(nc, nc).raw().toBuffer() : Buffer.alloc(nc * nc * 3, 128), rb = rt ? await sharp(Buffer.from(rt.getImage())).removeAlpha().resize(nc, nc).raw().toBuffer() : Buffer.alloc(nc * nc * 3, 170); for (let k = 0; k < nc * nc; k++) nb[k * 3 + 2] = rb[k * 3 + 1];
    nn.push({ input: await sharp(nb, { raw: { width: nc, height: nc, channels: 3 } }).png().toBuffer(), left: i % g * nc, top: Math.floor(i / g) * nc }); }
  const clear = { r: 128, g: 128, b: 128, alpha: name.startsWith('grass') ? 0 : 1 };
  col.push({ input: await sharp({ create: { width: T, height: T, channels: 4, background: clear } }).composite(cc).png().toBuffer(), left: layer % 8 * T, top: Math.floor(layer / 8) * T }); nrm.push({ input: await sharp({ create: { width: NT, height: NT, channels: 3, background: { r: 128, g: 128, b: 180 } } }).composite(nn).png().toBuffer(), left: layer % 8 * NT, top: Math.floor(layer / 8) * NT });
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { mn[i % 3] = Math.min(mn[i % 3], P[i]); mx[i % 3] = Math.max(mx[i % 3], P[i]); }
  const n = P.length / 3, p16 = new Uint16Array(n * 3), n8 = new Int8Array(n * 3), u16 = new Uint16Array(n * 2); for (let i = 0; i < n * 3; i++) { p16[i] = Math.round((P[i] - mn[i % 3]) / (mx[i % 3] - mn[i % 3] || 1) * 65535); n8[i] = Math.round(N[i] * 127); } for (let i = 0; i < n * 2; i++) u16[i] = Math.round(U[i] * 65535);
  man[name] = { layer: layer++, n, i: I.length, min: mn.map(v => +v.toFixed(4)), max: mx.map(v => +v.toFixed(4)), p: push(p16), nr: push(n8), uv: push(u16), ix: push(Uint16Array.from(I)) };
  console.log(name, 'tris', total | 0, '->', I.length / 3, 'mats', mats.length, 'size', mx.map((v, i) => (v - mn[i]).toFixed(2)).join('x'));
}
const O = '/home/claude/biggerisbetter/src/models/'; fs.mkdirSync(O, { recursive: true }); fs.writeFileSync(O + 'pack.bin.gz', gzipSync(Buffer.concat(bins), { level: 9 })); fs.writeFileSync(O + 'pack.json', JSON.stringify(man));
const rows = Math.ceil(layer / 8); await sharp({ create: { width: T * 8, height: T * rows, channels: 4, background: { r: 128, g: 128, b: 128, alpha: 1 } } }).composite(col).webp({ quality: 78, alphaQuality: 80 }).toFile(O + 'color.webp'); await sharp({ create: { width: NT * 8, height: NT * rows, channels: 3, background: { r: 128, g: 128, b: 180 } } }).composite(nrm).webp({ quality: 84 }).toFile(O + 'normal.webp');
