// Converts the Sketchfab "(FREE) Porsche 911 Carrera 4S" by Karol Miklas (CC-BY-SA-4.0)
// into game-ready LODs: baked transforms, ground at y=0, front = +Z, separate wheels/calipers,
// clear-coat shell removed (done in shader instead), simplified, meshopt-compressed, webp textures.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRMeshQuantization, EXTTextureWebP } from '@gltf-transform/extensions';
import { flatten, clearNodeTransform, transformPrimitive, weldPrimitive, simplifyPrimitive, joinPrimitives, prune, dedup, textureCompress, meshopt, quantize } from '@gltf-transform/functions';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';

await MeshoptSimplifier.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'meshopt.encoder': MeshoptEncoder,
});

const LEVELS = {
  hi: { body: 90000, wheel: 4200, err: 0.0015, tex: 1024 },
  lo: { body: 16000, wheel: 700, err: 0.02, tex: 256 },
};

function triCount(prim) { const i = prim.getIndices(); return (i ? i.getCount() : prim.getAttribute('POSITION').getCount()) / 3; }

// split one primitive into two by triangle-centroid x sign
function splitByX(doc, prim) {
  const idx = prim.getIndices().getArray();
  const pos = prim.getAttribute('POSITION').getArray();
  const sem = prim.listSemantics();
  const out = { pos: [], neg: [] };
  for (const side of ['pos', 'neg']) {
    const map = new Map(); const verts = []; const tris = [];
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t], b = idx[t + 1], c = idx[t + 2];
      const cx = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3;
      if ((cx >= 0) !== (side === 'pos')) continue;
      for (const v of [a, b, c]) { if (!map.has(v)) { map.set(v, verts.length); verts.push(v); } tris.push(map.get(v)); }
    }
    const np = doc.createPrimitive().setMaterial(prim.getMaterial());
    for (const s of sem) {
      const acc = prim.getAttribute(s); const n = acc.getElementSize(); const src = acc.getArray();
      const arr = new src.constructor(verts.length * n);
      verts.forEach((v, i) => { for (let k = 0; k < n; k++) arr[i * n + k] = src[v * n + k]; });
      np.setAttribute(s, doc.createAccessor().setType(acc.getType()).setArray(arr).setNormalized(acc.getNormalized()));
    }
    np.setIndices(doc.createAccessor().setType('SCALAR').setArray(verts.length > 65535 ? new Uint32Array(tris) : new Uint16Array(tris)));
    out[side] = np;
  }
  return out;
}

// smallest-variance direction of the tyre = wheel axle; returns yaw of the axle away from the X axis
function axleYaw(prim) {
  const p = prim.getAttribute('POSITION').getArray(); const n = p.length / 3; const m = [0, 0, 0];
  for (let i = 0; i < p.length; i += 3) { m[0] += p[i]; m[1] += p[i + 1]; m[2] += p[i + 2]; }
  m.forEach((v, k) => m[k] = v / n);
  // covariance in the XZ plane only (wheels are only steered about Y)
  let xx = 0, xz = 0, zz = 0;
  for (let i = 0; i < p.length; i += 3) { const x = p[i] - m[0], z = p[i + 2] - m[2]; xx += x * x; xz += x * z; zz += z * z; }
  // eigenvector of smallest eigenvalue of [[xx,xz],[xz,zz]]
  const tr = xx + zz, det = xx * zz - xz * xz; const l = tr / 2 - Math.sqrt(Math.max(0, tr * tr / 4 - det));
  let vx = xz, vz = l - xx; if (Math.abs(vx) + Math.abs(vz) < 1e-9) { vx = 1; vz = 0; }
  if (vx < 0) { vx = -vx; vz = -vz; }
  return Math.atan2(vz, vx);
}

function bbox(prim) {
  const p = prim.getAttribute('POSITION').getArray(); const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], p[i + k]); mx[k] = Math.max(mx[k], p[i + k]); }
  return { mn, mx, c: mn.map((v, k) => (v + mx[k]) / 2) };
}

async function build(levelName) {
  const L = LEVELS[levelName];
  const doc = await io.read('assets/911-src.glb');
  const root = doc.getRoot();
  const scene = root.listScenes()[0];
  // drop helper lights/empties and the transparent clear-coat shell
  for (const n of root.listNodes()) {
    const m = n.getMesh();
    if (m && m.listPrimitives().some(p => p.getMaterial()?.getName() === 'coat')) { n.setMesh(null); m.dispose(); }
  }
  await doc.transform(flatten());
  for (const n of root.listNodes()) if (n.getMesh()) clearNodeTransform(n);
  // recentre: ground at y=0, wheelbase centred on z=0, nose towards +Z
  const T = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0.63,-0.05,1];
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) transformPrimitive(p, T);

  const bodyPrims = []; const wheelParts = { FL: [], FR: [], RL: [], RR: [] }; const caliper = { FL: [], FR: [], RL: [], RR: [] };
  for (const n of root.listNodes()) {
    const m = n.getMesh(); if (!m) continue;
    const isWheel = /^Cylinder\.00[01]/.test(n.getName());
    for (const p of m.listPrimitives()) {
      if (!p.getIndices()) continue;
      if (isWheel) {
        const front = n.getName().startsWith('Cylinder.001');
        const { pos, neg } = splitByX(doc, p);
        const isCal = p.getMaterial()?.getName() === 'Material.001';
        // car faces +Z, so +X is the car's LEFT side
        (isCal ? caliper : wheelParts)[(front ? 'F' : 'R') + 'L'].push(pos);
        (isCal ? caliper : wheelParts)[(front ? 'F' : 'R') + 'R'].push(neg);
      } else bodyPrims.push(p);
    }
    n.setMesh(null);
  }
  const out = {};
  // body: simplify each part, then join per material
  let total = bodyPrims.reduce((s, p) => s + triCount(p), 0);
  const ratio = Math.min(1, L.body / total);
  const byMat = new Map();
  for (const p of bodyPrims) {
    weldPrimitive(p);
    if (triCount(p) > 60) simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio, error: L.err, lockBorder: false });
    const k = p.getMaterial(); if (!byMat.has(k)) byMat.set(k, []); byMat.get(k).push(p);
  }
  const bodyMesh = doc.createMesh('body');
  for (const [mat, prims] of byMat) {
    // attributes must match to join; group by semantic signature
    const groups = new Map();
    for (const p of prims) { const sig = p.listSemantics().sort().join(','); if (!groups.has(sig)) groups.set(sig, []); groups.get(sig).push(p); }
    for (const g of groups.values()) bodyMesh.addPrimitive(g.length > 1 ? joinPrimitives(g) : g[0]);
  }
  scene.addChild(doc.createNode('body').setMesh(bodyMesh));
  let bodyTris = bodyMesh.listPrimitives().reduce((s, p) => s + triCount(p), 0);

  let wheelTris = 0;
  for (const corner of ['FL', 'FR', 'RL', 'RR']) {
    const tire = wheelParts[corner].find(p => p.getMaterial()?.getName() === 'rubber');
    const c = bbox(tire).c;
    const yaw = axleYaw(tire);
    // translate to the wheel centre, then rotate about Y by +yaw so the axle lines up with X again
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const R = [cs,0,-sn,0, 0,1,0,0, sn,0,cs,0, 0,0,0,1];
    const inv = [1,0,0,0, 0,1,0,0, 0,0,1,0, -c[0],-c[1],-c[2],1];
    for (const p of [...wheelParts[corner], ...caliper[corner]]) { transformPrimitive(p, inv); transformPrimitive(p, R); }
    const b = bbox(tire);
    console.log(corner, 'axle yaw (deg)', (yaw * 180 / Math.PI).toFixed(2), 'after: yaw', (axleYaw(tire) * 180 / Math.PI).toFixed(2));
    const wmesh = doc.createMesh('wheel_' + corner);
    const wtotal = wheelParts[corner].reduce((s, p) => s + triCount(p), 0);
    for (const p of wheelParts[corner]) {
      weldPrimitive(p);
      simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: Math.min(1, L.wheel / wtotal), error: L.err * 2, lockBorder: false });
      wmesh.addPrimitive(p); wheelTris += triCount(p);
    }
    scene.addChild(doc.createNode('wheel_' + corner).setMesh(wmesh).setTranslation(c).setExtras({ radius: (b.mx[1] - b.mn[1]) / 2, width: b.mx[0] - b.mn[0] }));
    const cmesh = doc.createMesh('caliper_' + corner);
    for (const p of caliper[corner]) { weldPrimitive(p); simplifyPrimitive(p, { simplifier: MeshoptSimplifier, ratio: Math.min(1, (L.wheel * 0.25) / triCount(p)), error: L.err * 2 }); cmesh.addPrimitive(p); wheelTris += triCount(p); }
    scene.addChild(doc.createNode('caliper_' + corner).setMesh(cmesh).setTranslation(c));
    out[corner] = { center: c.map(v => +v.toFixed(4)), radius: +((b.mx[1] - b.mn[1]) / 2).toFixed(4), width: +(b.mx[0] - b.mn[0]).toFixed(4) };
  }
  // remove the now-empty original hierarchy
  for (const n of root.listNodes()) if (!n.getMesh() && n.listChildren().length === 0 && !/^(wheel|caliper|body)/.test(n.getName())) n.dispose();
  await doc.transform(prune({ keepLeaves: false }), dedup(),
    textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [L.tex, L.tex], quality: 82 }),
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  for (const e of root.listExtensionsUsed()) if (e.extensionName === 'KHR_draco_mesh_compression') e.dispose();
  await io.write(`assets/car-${levelName}.glb`, doc);
  console.log(levelName, 'body tris', bodyTris | 0, 'wheel+caliper tris', wheelTris | 0, JSON.stringify(out));
}
await build('hi');
await build('lo');
