// assets-src/models → public/models/*.glb — утсанд зориулж:
//   гурвалжныг meshopt-оор хялбарчилна (TARGET), текстур 512px → KTX2 (basisu; өнгө ETC1S sRGB, бусад linear),
//   geometry-г meshopt шахалт (EXT_meshopt_compression). three: GLTFLoader + KTX2Loader + MeshoptDecoder.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, prune, weld, simplify, meshopt, textureCompress, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { mkdirSync, writeFileSync, readFileSync, rmSync, statSync } from 'fs';
import { execFileSync } from 'child_process';
import { MODELS } from './fetch-models.mjs';

// Гурвалжны дээд тоо
const TARGET = {
  rock_07: 380,
  rock_09: 380,
  boulder_01: 2000,
  stone_fire_pit: 2200,
  wooden_bucket_01: 1500,
  shrub_03: 2500,
  weed_plant_02: 1600,
  dandelion_01: 900,
};
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
mkdirSync('public/models', { recursive: true });
const TMP = 'assets-src/.mtmp';
mkdirSync(TMP, { recursive: true });

const tris = (doc) =>
  doc
    .getRoot()
    .listMeshes()
    .reduce(
      (s, m) => s + m.listPrimitives().reduce((a, p) => a + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0),
      0,
    );

for (const id of MODELS) {
  const doc = await io.read(`assets-src/models/${id}/${id}.gltf`);
  const before = tris(doc);
  await doc.transform(dedup(), weld(), textureCompress({ encoder: sharp, resize: [512, 512], targetFormat: 'png' }));
  const ratio = Math.min(1, TARGET[id] / before);
  if (ratio < 1) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.02 }));
  // Текстур → KTX2
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  for (const tex of doc.getRoot().listTextures()) {
    const srgb = doc
      .getRoot()
      .listMaterials()
      .some((m) => m.getBaseColorTexture() === tex);
    const png = `${TMP}/t.png`,
      out = `${TMP}/t.ktx2`;
    writeFileSync(png, tex.getImage());
    execFileSync(
      'basisu',
      ['-ktx2', '-mipmap', srgb ? '-srgb' : '-linear', '-q', srgb ? '160' : '230', '-comp_level', '2', '-file', png, '-output_file', out],
      { stdio: 'pipe' },
    );
    tex
      .setImage(readFileSync(out))
      .setMimeType('image/ktx2')
      .setURI(tex.getURI().replace(/\.\w+$/, '.ktx2'));
  }
  await doc.transform(prune(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  const b = getBounds(doc.getRoot().listScenes()[0]);
  const file = `public/models/${id}.glb`;
  await io.write(file, doc);
  console.log(
    id.padEnd(18),
    `${Math.round(before)} → ${Math.round(tris(doc))} tris`,
    `${Math.round(statSync(file).size / 1024)} KB`,
    'size',
    b.max.map((v, i) => (v - b.min[i]).toFixed(2)).join('×'),
  );
}
rmSync(TMP, { recursive: true });
