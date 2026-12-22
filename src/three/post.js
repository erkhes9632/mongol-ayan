// Post-processing: HDR render → (GTAO) → (bloom) → өнгөний засвар (ACES, sRGB, grading, vignette, grain).
// «Бага» түвшинд composer ашиглахгүй, renderer шууд ACES + sRGB-ээр зурна.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { BokehPass } from 'three/addons/postprocessing/BokehPass.js';

// Өнгөний засвар. LUT файлын оронд параметрт grading (жижиг, улирал/цагаар өөрчилж болно):
// ханалт, split-toning (сүүдэр сэрүүн, гэрэл дулаан), зөөлөн S-муруй, vignette, film grain.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 0.5 },
    uSat: { value: 0.86 },
    uContrast: { value: 0.2 },
    uShadowTint: { value: new THREE.Vector3(-0.012, 0.002, 0.02) },
    uHighTint: { value: new THREE.Vector3(0.02, 0.008, -0.018) },
    uVignette: { value: 0.24 },
    uGrain: { value: 0.022 },
    uTime: { value: 0 },
    uRes: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure, uSat, uContrast, uVignette, uGrain, uTime;
    uniform vec3 uShadowTint, uHighTint;
    uniform vec2 uRes;
    varying vec2 vUv;
    // three.js-ийн ACESFilmicToneMapping-тай яг ижил (Бага түвшинтэй ижил өнгө гарна)
    vec3 gradeRRT(vec3 v) { vec3 a = v * (v + 0.0245786) - 0.000090537; vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081; return a / b; }
    vec3 gradeAces(vec3 c) {
      const mat3 I = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
      const mat3 O = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
      c *= uExposure / 0.6;
      return clamp(O * gradeRRT(I * c), 0.0, 1.0);
    }
    vec3 gradeOetf(vec3 c) { return mix(c * 12.92, pow(c, vec3(0.41666)) * 1.055 - 0.055, step(vec3(0.0031308), c)); }
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = gradeAces(texture2D(tDiffuse, vUv).rgb);
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSat);
      c += uShadowTint * (1.0 - smoothstep(0.0, 0.45, l)) + uHighTint * smoothstep(0.35, 1.0, l);
      c = gradeOetf(max(c, 0.0));
      c = mix(c, c * c * (3.0 - 2.0 * c), uContrast);
      vec2 d = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
      c *= 1.0 - uVignette * smoothstep(0.45, 1.25, length(d) * 1.35);
      c += (hash(vUv * uRes + fract(uTime) * 91.7) - 0.5) * uGrain;
      gl_FragColor = vec4(c, 1.0);
    }`,
};

/**
 * Бага/Дунд түвшний grading: post pass-гүйгээр, материал бүрийн tone mapping-ийн дотор
 * (THREE.CustomToneMapping). GradeShader-тэй ижил ACES → ханалт → split-toning → S-муруй.
 * Нэмэлт render target, бүтэн дэлгэцийн pass байхгүй тул утсанд бараг үнэгүй.
 * Vignette, grain нь дэлгэцийн хэмжээ шаарддаг тул зөвхөн Өндөр түвшинд.
 */
let cheapGradeInstalled = false;
export function installCheapGrade() {
  if (cheapGradeInstalled) return;
  cheapGradeInstalled = true;
  const U = GradeShader.uniforms;
  const v3 = (v) => `vec3(${v.x.toFixed(4)}, ${v.y.toFixed(4)}, ${v.z.toFixed(4)})`;
  const f = (x) => x.toFixed(4);
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace(
    'vec3 CustomToneMapping( vec3 color ) { return color; }',
    /* glsl */ `
vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color );
  float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) );
  c = mix( vec3( l ), c, ${f(U.uSat.value)} );
  c += ${v3(U.uShadowTint.value)} * ( 1.0 - smoothstep( 0.0, 0.45, l ) ) + ${v3(U.uHighTint.value)} * smoothstep( 0.35, 1.0, l );
  c = max( c, 0.0 );
  vec3 s = clamp( mix( c * 12.92, pow( c, vec3( 0.41666 ) ) * 1.055 - 0.055, step( vec3( 0.0031308 ), c ) ), 0.0, 1.0 );
  s = mix( s, s * s * ( 3.0 - 2.0 * s ), ${f(U.uContrast.value)} );
  return mix( s / 12.92, pow( ( s + 0.055 ) / 1.055, vec3( 2.4 ) ), step( vec3( 0.04045 ), s ) );
}`,
  );
}

export function createPost(renderer, scene, camera, tier) {
  if (!tier.post) return null;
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
