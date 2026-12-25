// Post-processing: HDR render → (GTAO) → (bloom) → өнгөний засвар (ACES, sRGB, grading, vignette, grain).
// Зөвхөн «Өндөр» түвшинд хэрэгтэй тул dynamic import-оор ачаалагдана: утас энэ кодыг татахгүй.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';
import { GradeShader } from './grade.js';

export function createPost(renderer, scene, camera, tier) {
  const size = renderer.getSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: tier.samples });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (tier.ao) {
    gtao = new GTAOPass(scene, camera, size.x, size.y);
    gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.4, thickness: 1.2, scale: 1.1, samples: 12 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    gtao.blendIntensity = 0.85;
    // Sprite, тэнгэр, өвс, тунгалаг материалыг AO-оос хасна (эс тэгвээс дөрвөлжин сүүдэр гарна)
    gtao.overrideVisibility = function () {
      const cache = this._visibilityCache;
      this.scene.traverse((o) => {
        cache.set(o, o.visible);
        if (o.isPoints || o.isLine || o.isSprite || o.isSky || o.name === 'grass' || o.material?.transparent || o.material?.alphaTest > 0)
          o.visible = false;
      });
    };
    composer.addPass(gtao);
  }
  let bloom = null;
  if (tier.bloom) {
    // Сул bloom: зөвхөн нар, гал зэрэг тод цэгт (цас, тэнгэр дээр сүүн «манан» үүсгэхгүй)
    bloom = new UnrealBloomPass(new THREE.Vector2(size.x / 2, size.y / 2), 0.035, 0.35, 2.6);
    composer.addPass(bloom);
  }
  // Гүний бүдгэрэл (зөвхөн Өндөр): өртөөн дээр төвлөрч, алс тэнгэрийн хаяа зөөлөн бүдгэрнэ
  let dof = null;
  if (tier.dof) {
    // Хэрэглэгчийн санал: «Өндөр» дээр алсын уулс бүдэг, манантай харагдаж байсан тул бүдгэрлийг маш бага болгов
    dof = new BokehPass(scene, camera, { focus: 12, aperture: 0.00004, maxblur: 0.0012 });
    composer.addPass(dof);
  }
  const grade = new ShaderPass(GradeShader);
  grade.uniforms.uExposure.value = renderer.toneMappingExposure; // atmos.js шөнө өсгөдөг
  composer.addPass(grade);

  return {
    composer,
    grade,
    bloom,
    gtao,
    setSize(w, h, pr) {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
      grade.uniforms.uRes.value.set(w * pr, h * pr);
    },
    render(t, focus) {
      grade.uniforms.uTime.value = t;
      grade.uniforms.uExposure.value = renderer.toneMappingExposure;
      if (dof && focus) dof.uniforms.focus.value = focus;
      composer.render();
    },
    dispose() {
      composer.passes.forEach((p) => p.dispose?.());
      composer.dispose();
      rt.dispose();
    },
  };
}
