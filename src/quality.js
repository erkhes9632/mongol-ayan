// Графикийн чанарын түвшин: Бага / Дунд / Өндөр.
// «Авто» үед эхлээд төхөөрөмжөөр тааварлаж, дараа нь бодит FPS-ээр тохируулна (three/autotune.js).
// Тохируулсан үр дүнг төхөөрөмж (GPU + дэлгэц) бүрээр хадгалж, дараагийн удаа шууд зөв түвшнээс эхэлнэ.
// three.js-гүй тул UI ч ашиглаж болно.

import { tr } from './i18n.js';

const KEY = 'mongol-ayan-quality';
const AUTO_KEY = 'mongol-ayan-auto';
export const TIER_NAMES = { low: tr('ui.low'), medium: tr('ui.medium'), high: tr('ui.high') };
export const ORDER = ['low', 'medium', 'high'];

// Түвшин бүрийн тохиргоо (2026-12-19 профайлаар тааруулсан, ROADMAP «Тэмдэглэл»-ийг үз).
//   pixelRatio  — дээд pixel ratio (утсанд хамгийн их нөлөөтэй: 2× = 1×-ээс ~2.6 дахин удаан)
//   shadowSoft  — PCFSoft (зөвхөн Өндөр); бусад нь энгийн PCF
//   post        — EffectComposer (HDR RT + bloom + AO + grading). Бага/Дунд-д байхгүй:
//                 grading-ийг CustomToneMapping-аар материал дотор нь хийнэ (нэмэлт pass, RT байхгүй)
//   grass       — өвсний бөөгнөрлийн тоо (бөөгнөрөл = 27 гурвалжин)
//   terrainSeg, detail — ачаалах үеийн geometry-ийн нягт (ажиллаж байхад солигдохгүй)
//   cloudOct    — тэнгэрийн үүлний fbm октав
export const TIERS = {
  low: {
    pixelRatio: 1,
    shadows: false,
    shadowMap: 0,
    shadowSoft: false,
    post: false,
    ao: false,
    bloom: false,
    samples: 0,
    grass: 2400,
    terrainSeg: 0.7,
    detail: 0.7,
    cloudOct: 3,
  },
  medium: {
    pixelRatio: 1.5,
    shadows: true,
    shadowMap: 1024,
    shadowSoft: false,
    post: false,
    ao: false,
    bloom: false,
    samples: 0,
    grass: 9000,
    terrainSeg: 1.2,
    detail: 1,
    cloudOct: 4,
  },
  high: {
    pixelRatio: 2,
    shadows: true,
    shadowMap: 1536,
    shadowSoft: true,
    post: true,
    ao: true,
    bloom: true,
    dof: true,
    samples: 4,
    grass: 30000,
    terrainSeg: 2,
    detail: 1,
    cloudOct: 5,
  },
};

export function loadQualityPref() {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'low' || v === 'medium' || v === 'high' ? v : 'auto';
  } catch {
    return 'auto';
  }
}
export function saveQualityPref(v) {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* хадгалах боломжгүй */
  }
}

let gpuName = null;
function gpu() {
  if (gpuName !== null) return gpuName;
  gpuName = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    gpuName = ((ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER)) || '').toLowerCase();
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    /* мэдэгдэхгүй */
  }
  return gpuName;
}
const isTouchDevice = () => matchMedia('(pointer: coarse)').matches;

/** Дээд түвшин: утас, таблетад Өндөр (GTAO + 2× pixel ratio) хэзээ ч автоматаар сонгогдохгүй. */
export const maxAutoTier = () => (isTouchDevice() ? 'medium' : 'high');

/** Эхний таамаг (FPS хэмжихээс өмнө). Утсан дээр үргэлж Бага-аас эхэлж, хэмжээд дээшлүүлнэ. */
function detectTier() {
  const g = gpu();
  if (/swiftshader|llvmpipe|software|basic render/.test(g)) return 'low';
  if (isTouchDevice()) return 'low';
  const mem = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 4;
  if (/intel|uhd|iris|mali|adreno|powervr/.test(g) || mem <= 4 || cores <= 4) return 'medium';
  return 'high';
}

// Тохируулсан үр дүн: { id, tier, scale, shadows, noUp } (noUp — дээш туршаад унасан, дахин оролдохгүй). id — GPU + дэлгэц (өөр төхөөрөмж бол хүчингүй).
const deviceId = () => `${gpu()}|${screen.width}x${screen.height}@${devicePixelRatio}`;
export function loadAuto() {
  try {
    const v = JSON.parse(localStorage.getItem(AUTO_KEY) || 'null');
    if (v && v.id === deviceId() && ORDER.includes(v.tier)) return v;
  } catch {
    /* эвдэрсэн */
  }
  return null;
}
export function saveAuto({ tier, scale, shadows }, noUp) {
  try {
    localStorage.setItem(AUTO_KEY, JSON.stringify({ id: deviceId(), tier, scale, shadows, noUp: !!noUp }));
  } catch {
    /* хадгалах боломжгүй */
  }
}
export function resolveTier(pref) {
  if (pref !== 'auto') return pref;
  return loadAuto()?.tier || detectTier();
}
