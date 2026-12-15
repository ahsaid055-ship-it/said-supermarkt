import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { mat4, vec3 } from 'gl-matrix';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const doc = await io.read(process.argv[2]);
const root = doc.getRoot();
for (const n of root.listNodes()) {
  const mesh = n.getMesh(); if (!mesh) continue;
  const M = n.getWorldMatrix();
  for (const p of mesh.listPrimitives()) {
    const pos = p.getAttribute('POSITION');
    const min=[1e9,1e9,1e9], max=[-1e9,-1e9,-1e9]; const v=[0,0,0];
    let nx=0, px=0, nz=0, pz=0;
    for (let i=0;i<pos.getCount();i++){ pos.getElement(i,v); vec3.transformMat4(v,v,M); for(let k=0;k<3;k++){min[k]=Math.min(min[k],v[k]);max[k]=Math.max(max[k],v[k]);} if(v[0]<0)nx++;else px++; if(v[2]<0)nz++;else pz++; }
    console.log(n.getName().padEnd(22), (p.getMaterial()?.getName()||'').padEnd(12), 'min', min.map(x=>x.toFixed(2)).join(','), 'max', max.map(x=>x.toFixed(2)).join(','), `x-:${nx} x+:${px} z-:${nz} z+:${pz}`);
  }
}
