// Материалын «иж бүрдэл»: кодоор загварчилсан бүх загварт бодит фото-скан текстур (CC0, public/tex/kit_*.ktx2).
//
// Vertex бүр `aKit` атрибуттай (0 = текстургүй, 1.. = KIT-ийн дугаар + 1). Нэг texture array (8 давхарга),
// object space-д давамгай тэнхлэгээр проекцлоно (1 уншилт — triplanar-аас 3 дахин хямд, нарийн хээнд оёдол бараг харагдахгүй).
// Текстур нь өнгийг солихгүй: тодрол, ширхэг (albedo / дундаж) ба гадаргууг (normal, roughness) нэмнэ —
// загварын өнгө, улирлын өнгө хэвээр. Мөн: газарт ойр бохир (тоос, шавар), том хэмжээний өнгөний хэлбэлзэл.
// Объект дээрх цас (atmos.js) мөн энд, нэг onBeforeCompile-д.
import * as THREE from 'three';

const KIT = ['felt', 'wood', 'paint', 'rope', 'leather', 'fur', 'cloth', 'stone'];
// Метр тутам давталт (1/хэмжээ) ба нөлөөний хүч
const SCALE = { felt: 1.6, wood: 0.9, paint: 1.1, rope: 7, leather: 3.5, fur: 4.5, cloth: 3.5, stone: 0.8 };
const STRENGTH = { felt: 0.55, wood: 0.85, paint: 0.8, rope: 0.9, leather: 0.4, fur: 0.55, cloth: 0.45, stone: 0.8 };
// Өнгө бүрийн дундаж (assets-src-аас; albedo/avg ≈ 1 болгоно). tools/build-textures.mjs → public/tex/kit.json
const AVG = KIT.map(() => [0.5, 0.5, 0.5]);

export const uObjSnow = { value: 0 };
const uKitA = { value: null },
  uKitN = { value: null };
const kitUniforms = {
  uKitScale: { value: KIT.map((k) => SCALE[k]) },
  uKitStr: { value: KIT.map((k) => STRENGTH[k]) },
  uKitAvg: { value: AVG.map((a) => new THREE.Vector3(...a)) },
};

/** Өнгөөр таамаглах (тодорхой заагаагүй үед) */
const hsl = {};
function kitFor(color) {
  new THREE.Color(color).getHSL(hsl);
  const { h, s, l } = hsl,
    deg = h * 360;
  if (deg >= 12 && deg <= 38 && s >= 0.22 && s <= 0.55 && l >= 0.48 && l <= 0.78) return 0; // арьс (нүүр, гар): текстургүй
  if (l > 0.7 && s < 0.4) return KIT.indexOf('felt') + 1;
  if (s < 0.14) return (l < 0.2 ? KIT.indexOf('leather') : KIT.indexOf('stone')) + 1;
  if (deg >= 14 && deg <= 48 && l < 0.56) return KIT.indexOf('wood') + 1;
  return KIT.indexOf('cloth') + 1;
}
let forced = null;
/** fn-ийн дотор үүссэн geometry бүгд энэ материалтай (жишээ нь амьтан → 'fur') */
export function withKit(kind, fn) {
  const keep = forced;
  forced = kind;
  try {
    return fn();
  } finally {
    forced = keep;
  }
}
const kitIndex = (kind) => (kind ? KIT.indexOf(kind) + 1 : 0);

/** geometry-д aKit атрибут онооно (аль хэдийн байвал хэвээр) */
export function setKit(geo, color, kind = forced) {
  if (geo.attributes.aKit) return geo;
  const v = kind ? kitIndex(kind) : kitFor(color);
  geo.setAttribute('aKit', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count).fill(v), 1));
  return geo;
}

const VERT_HEAD = /* glsl */ `
attribute float aKit;
varying float vKit;
varying vec3 vObjPos, vObjN;`;
const VERT_BODY = /* glsl */ `
vKit = aKit;
vObjPos = position;
vObjN = normal;`;
const FRAG_HEAD = /* glsl */ `
uniform float uObjSnow;
varying float vKit;
varying vec3 vObjPos, vObjN;
#ifdef USE_KIT
uniform mediump sampler2DArray uKitA;
#ifdef USE_KIT_N
uniform mediump sampler2DArray uKitN;
#endif
uniform float uKitScale[8], uKitStr[8];
uniform vec3 uKitAvg[8];
#endif
float kitHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
// Зөөлөн 3D noise: hash-ийг нүднүүдийн хооронд жигд холино (шулуун ирмэгтэй дөрвөлжин толбо гарахгүй)
float kitNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = vec2(0.0, 1.0);
  return mix(
    mix(mix(kitHash(i), kitHash(i + e.yxx), f.x), mix(kitHash(i + e.xyx), kitHash(i + e.yyx), f.x), f.y),
    mix(mix(kitHash(i + e.xxy), kitHash(i + e.yxy), f.x), mix(kitHash(i + e.xyy), kitHash(i + e.yyy), f.x), f.y), f.z);
}`;
// Давамгай тэнхлэгийн UV (object space, метрээр)
const FRAG_COLOR = /* glsl */ `
#ifdef USE_KIT
vec2 kitUv = vec2(0.0);
int kitL = -1;
vec4 kitNR = vec4(0.5, 0.5, 0.5, 1.0);
if (vKit > 0.5) {
  kitL = int(vKit - 0.5);
  vec3 an = abs(vObjN);
  vec2 p2 = an.x > an.y && an.x > an.z ? vObjPos.zy : an.z > an.y ? vObjPos.xy : vObjPos.xz;
  kitUv = p2 * uKitScale[kitL];
  // Зөвхөн тодрол (luminance): загварын өнгө хэвээр, текстурын ширхэг нэмэгдэнэ
  const vec3 LW = vec3(0.2126, 0.7152, 0.0722);
  float a = dot(texture(uKitA, vec3(kitUv, float(kitL))).rgb, LW) / max(dot(uKitAvg[kitL], LW), 0.01);
  diffuseColor.rgb *= mix(1.0, clamp(a, 0.0, 2.2), uKitStr[kitL]);
  #ifdef USE_KIT_N
  kitNR = texture(uKitN, vec3(kitUv, float(kitL)));
  #endif
}
#endif
// Төгс цэвэр биш: газарт ойр тоос/шавар, том хэмжээний өнгөний хэлбэлзэл
if (vKit > 0.5) {
  float grime = 1.0 - smoothstep(0.0, 0.55, vObjPos.y);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.55, 0.45), grime * 0.55);
  diffuseColor.rgb *= 0.92 + 0.16 * kitNoise(vObjPos * 1.7);
}`;
const FRAG_NORMAL = /* glsl */ `
#if defined(USE_KIT) && defined(USE_KIT_N)
if (kitL >= 0) {
  vec3 mapN = vec3((kitNR.rg * 2.0 - 1.0) * 0.9, 0.0);
  mapN.z = sqrt(max(0.0, 1.0 - dot(mapN.xy, mapN.xy)));
  vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition);
  vec2 st0 = dFdx(kitUv), st1 = dFdy(kitUv);
  vec3 N = normal, q1p = cross(q1, N), q0p = cross(N, q0);
  vec3 T = q1p * st0.x + q0p * st1.x, B = q1p * st0.y + q0p * st1.y;
  float det = max(dot(T, T), dot(B, B));
  float sc = det == 0.0 ? 0.0 : inversesqrt(det);
  normal = normalize(T * sc * mapN.x + B * sc * mapN.y + N * mapN.z);
  roughnessFactor = mix(roughnessFactor, kitNR.b, 0.65);
}
#endif`;
const FRAG_SNOW = /* glsl */ `
if (uObjSnow > 0.001) {
  float snowUp = dot(normal, normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz));
  float sK = uObjSnow * smoothstep(0.5, 0.85, snowUp);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.74, 0.77, 0.83), sK);
  roughnessFactor = mix(roughnessFactor, 0.8, sK);
}
#include <lights_physical_fragment>`;

function kitPatch(sh, material) {
  sh.uniforms.uObjSnow = uObjSnow;
  sh.uniforms.uKitA = uKitA;
  sh.uniforms.uKitN = uKitN;
  Object.assign(sh.uniforms, kitUniforms);
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', `#include <common>\n${VERT_HEAD}`)
    .replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT_BODY}`);
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>\n${FRAG_HEAD}`)
    .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAG_COLOR}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FRAG_NORMAL}`)
    // Текстуртай материал (хивс, далбаа) цасгүй: хээ нь харагдах ёстой
    .replace('#include <lights_physical_fragment>', material.map ? '#include <lights_physical_fragment>' : FRAG_SNOW);
}

let state = { kit: false, normals: false };
/** Бүх MeshStandardMaterial-д patch (газар, өвс, уул, далбаа зэрэг өөрийн shader-тэйг алгасна) */
export function patchMaterials(root) {
  const base = THREE.Material.prototype.onBeforeCompile;
  root.traverse((o) => {
    if (!o.isMesh || o.name === 'ground' || o.name === 'grass' || o.name === 'mountains') return;
    for (const m of [].concat(o.material)) {
      if (!m?.isMeshStandardMaterial || (m.onBeforeCompile !== base && !m.userData.kitPatched)) continue;
      m.userData.kitPatched = true;
      m.onBeforeCompile = (sh) => kitPatch(sh, m);
      m.customProgramCacheKey = () => `kit${state.kit ? 1 : 0}${state.normals ? 1 : 0}${m.map ? 'm' : ''}`;
      applyDefines(m);
    }
  });
}
function applyDefines(m) {
  m.defines = m.defines || {};
  if (state.kit) m.defines.USE_KIT = '';
  else delete m.defines.USE_KIT;
  if (state.normals) m.defines.USE_KIT_N = '';
  else delete m.defines.USE_KIT_N;
  m.needsUpdate = true;
}

/** Ачаалсан текстурыг онооно (textures.js). avg — давхарга бүрийн дундаж өнгө (linear) */
export function setKitTextures(root, { albedo, normal, avg }) {
  uKitA.value = albedo;
  uKitN.value = normal || null;
  if (avg) kitUniforms.uKitAvg.value = avg.map((a) => new THREE.Vector3(...a));
  state = { kit: !!albedo, normals: !!normal };
  root.traverse((o) => {
    if (o.isMesh) [].concat(o.material).forEach((m) => m?.userData.kitPatched && applyDefines(m));
  });
}
