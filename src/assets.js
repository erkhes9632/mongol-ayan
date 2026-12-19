// Бодит CC0 загварууд (Poly Haven, glTF → meshopt + KTX2, tools/build-models.mjs).
// Ачаалж чадахгүй бол null — ертөнц тэдгээргүйгээр ажиллана.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const BASE = import.meta.env.BASE_URL;
export const MODEL_IDS = ['rock_07', 'rock_09', 'stone_fire_pit', 'wooden_bucket_01', 'shrub_03', 'weed_plant_02', 'dandelion_01'];

/** { id: { scene, parts: [{ geometry, material, name }] } } — parts нь mesh бүр (ургамлын хувилбарууд) */
export async function loadModels(renderer) {
  try {
    const ktx2 = new KTX2Loader().setTranscoderPath(BASE + 'basis/').detectSupport(renderer);
    const loader = new GLTFLoader().setKTX2Loader(ktx2).setMeshoptDecoder(MeshoptDecoder);
    const out = {};
    await Promise.all(MODEL_IDS.map(async (id) => {
      const g = await loader.loadAsync(`${BASE}models/${id}.glb`);
      const parts = [];
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        if (!o.isMesh) return;
        // Mesh бүрийг өөрийн төвд (x, z) аваачна — ургамлын хувилбарууд эгнээгээр байрласан байдаг
        const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
        geo.computeBoundingBox();
        const bb = geo.boundingBox;
        geo.translate(-(bb.min.x + bb.max.x) / 2, -bb.min.y, -(bb.min.z + bb.max.z) / 2);
        geo.computeBoundingSphere();
        parts.push({ geometry: geo, material: o.material, name: o.name });
      });
      out[id] = { scene: g.scene, parts };
    }));
    return out;
  } catch (err) {
    console.warn('Загвар ачаалж чадсангүй', err);
    return null;
  }
}
