// Бодит фото-скан текстурууд (CC0, KTX2). Чанарын түвшнээр:
//   Бага — зөвхөн өнгө (albedo), Дунд/Өндөр — өнгө + normal/roughness.
// Ачаалж чадахгүй бол (сүлжээ, хуучин хөтөч) null буцааж, загварууд кодын өнгөөрөө үлдэнэ.
import * as THREE from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';

const BASE = import.meta.env.BASE_URL + 'tex/';
let loader = null;
/** Нэг л KTX2Loader (transcoder worker-ууд давхардахгүй) — assets.js ч үүнийг хэрэглэнэ */
export const ktx2Loader = (renderer) =>
  (loader ??= new KTX2Loader().setTranscoderPath(import.meta.env.BASE_URL + 'basis/').detectSupport(renderer));

export async function loadTextures(renderer, tier) {
  try {
    ktx2Loader(renderer);
    const meta = await (await fetch(BASE + 'avg.json')).json();
    const normals = tier !== 'low';
    const aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), tier === 'high' ? 8 : 4);
    const load = async (name, srgb) => {
      const t = await loader.loadAsync(BASE + name + '.ktx2');
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = aniso;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.needsUpdate = true;
      return t;
    };
    const ground = {};
    await Promise.all(
      meta.ground.map(async (g) => {
        ground[g] = { albedo: await load(g + '_a', true), nr: normals ? await load(g + '_nr', false) : null, avg: meta.avg[g] };
      }),
    );
    const kit = {
      albedo: await load('kit_a', true),
      normal: normals ? await load('kit_nr', false) : null,
      avg: meta.kit.map((k) => meta.avg[k]),
    };
    return { ground, kit };
  } catch (err) {
    console.warn('Textures failed to load; using generated colours', err);
    return null;
  }
}
