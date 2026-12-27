// Далбааны материал: дэлгэц дээр албан ёсны өнгөөрөө (FLAG) харагдана, цаг, улирлаас үл хамаарна.
// Өнгөний засвар (grade.js) ханалт, тодролыг өөрчилдөг тул эсрэгээр нь бодож, засварын дараа яг тэр өнгө
// гарах утгыг shader-т өгнө. Нар, салхины долгион зөвхөн бага зэрэг сүүдэрлэнэ, шөнө бүхэлдээ бүдгэрнэ.
import * as THREE from 'three';
import { FLAG } from '../soyombo-draw.js';
import { flagMaskTexture } from './soyombo.js';
import { ungrade } from './grade.js';

const uniforms = {
  uRed: { value: new THREE.Color() },
  uBlue: { value: new THREE.Color() },
  uGold: { value: new THREE.Color() },
};
const official = { uRed: new THREE.Color(FLAG.red), uBlue: new THREE.Color(FLAG.blue), uGold: new THREE.Color(FLAG.gold) };
const dimmed = new THREE.Color();
let last = '';

/** Гэрэлтүүлэг солигдоход (atmos.js). night: 0–1 */
export function setFlagLight(exposure, night) {
  const key = `${exposure.toFixed(3)}|${night.toFixed(2)}`;
  if (key === last) return;
  last = key;
  for (const [name, color] of Object.entries(official))
    ungrade(dimmed.copy(color).multiplyScalar(1 - night * 0.72), exposure, uniforms[name].value);
}

/** wave: vertex shader-ийн нэмэлт (Наадмын далбаа GPU дээр намирна) */
export function flagMaterial({ wave = '', extra = {} } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...uniforms, ...extra, map: { value: flagMaskTexture() } },
    side: THREE.DoubleSide,
    fog: true,
    vertexShader: /* glsl */ `
      uniform float uT;
      varying vec2 vUv;
      varying vec3 vP;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv;
        vec3 transformed = position;
        ${wave}
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        vP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D map;
      uniform vec3 uRed, uBlue, uGold;
      varying vec2 vUv;
      varying vec3 vP;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec3 m = texture2D(map, vUv).rgb;
        vec3 n = normalize(cross(dFdx(vP), dFdy(vP)));
        // Нугалаас: даавуу эргэсэн хэсэгт бага зэрэг бараан
        float fold = 1.0 - 0.45 * clamp(1.0 - abs(n.z), 0.0, 1.0);
        gl_FragColor = vec4((uRed * m.r + uGold * m.g + uBlue * m.b) * fold, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
}
