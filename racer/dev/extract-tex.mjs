import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf'; import fs from 'node:fs';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder': await draco3d.createDecoderModule()});
const doc = await io.read('assets/911-src.glb');
for (const t of doc.getRoot().listTextures()) fs.writeFileSync('/tmp/claude-0/s/247028826427/scratchpad/tex-' + t.getName() + '.png', t.getImage());
