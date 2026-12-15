import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
});
const doc = await io.read(process.argv[2]);
const root = doc.getRoot();
console.log('extensionsUsed', root.listExtensionsUsed().map(e=>e.extensionName));
console.log('materials:'); for (const m of root.listMaterials()) console.log('  ', m.getName(), 'base', m.getBaseColorFactor().map(v=>v.toFixed(2)).join(','), 'tex', !!m.getBaseColorTexture(), 'metal', m.getMetallicFactor(), 'rough', m.getRoughnessFactor(), 'normal', !!m.getNormalTexture(), 'emis', m.getEmissiveFactor(), 'alpha', m.getAlphaMode());
console.log('textures:'); for (const t of root.listTextures()) console.log('  ', t.getName(), t.getMimeType(), t.getSize(), (t.getImage()||[]).length);
let tris=0;
function walk(n, d, M) {
  const mesh = n.getMesh();
  let info='';
  if (mesh) { let t=0; for (const p of mesh.listPrimitives()) { const idx=p.getIndices(); t+= (idx?idx.getCount():p.getAttribute('POSITION').getCount())/3; info += ` [${p.getMaterial()?.getName()}]`;} tris+=t; info = ` mesh=${mesh.getName()} tris=${t|0}`+info; }
  console.log('  '.repeat(d)+ n.getName() + ' t=' + n.getTranslation().map(v=>v.toFixed(3)).join(',') + ' r=' + n.getRotation().map(v=>v.toFixed(2)).join(',') + ' s=' + n.getScale().map(v=>v.toFixed(3)).join(',') + info);
  for (const c of n.listChildren()) walk(c, d+1);
}
for (const s of root.listScenes()) for (const n of s.listChildren()) walk(n, 0);
console.log('total tris', tris|0);
