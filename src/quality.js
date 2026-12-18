// Графикийн чанарын түвшин: Бага / Дунд / Өндөр.
// «Авто» үед төхөөрөмжөөр сонгож, ажиллаж байхад FPS унавал нэг шат бууруулна.
// three.js-гүй тул UI (app.js) ч ашиглаж болно.

const KEY = 'mongol-ayan-quality';
export const TIER_NAMES = { low: 'Бага', medium: 'Дунд', high: 'Өндөр' };
export const ORDER = ['low', 'medium', 'high'];

// Түвшин бүрийн тохиргоо. grass — өвсний бөөгнөрлийн тоо.
export const TIERS = {
  low: { pixelRatio: 1, shadows: false, shadowMap: 0, post: false, ao: false, bloom: false, samples: 0, grass: 7000, terrainSeg: 1 },
  medium: { pixelRatio: 1.5, shadows: true, shadowMap: 1024, post: true, ao: false, bloom: true, samples: 4, grass: 16000, terrainSeg: 1.5 },
  high: { pixelRatio: 2, shadows: true, shadowMap: 2048, post: true, ao: true, bloom: true, samples: 4, grass: 30000, terrainSeg: 2 },
};

export function loadQualityPref() {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'low' || v === 'medium' || v === 'high' ? v : 'auto';
  } catch { return 'auto'; }
}
export function saveQualityPref(v) {
  try { localStorage.setItem(KEY, v); } catch { /* хадгалах боломжгүй */ }
}

/** Төхөөрөмжийн чадлыг тааварлана (GPU нэр, санах ой, цөм, дэлгэц). */
export function detectTier() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const mem = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 4;
  let gpu = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    gpu = (ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl?.getParameter(gl.RENDERER)) || '';
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { /* мэдэгдэхгүй */ }
  gpu = gpu.toLowerCase();
  const software = /swiftshader|llvmpipe|software|basic render/.test(gpu);
  if (software) return 'low';
  if (coarse) {
    // Утас, таблет: шинэ Apple, Adreno 7xx, Mali-G7xx+ бол дунд, бусад нь бага
    const strong = /apple/.test(gpu) || /adreno \(tm\) (7|8)\d\d/.test(gpu) || /mali-g(7[1-9]|[89]\d|\d{3})/.test(gpu) || /immortalis/.test(gpu);
    return strong && mem >= 4 && cores >= 6 ? 'medium' : 'low';
  }
  if (/intel|uhd|iris|mali|adreno/.test(gpu) || mem <= 4 || cores <= 4) return 'medium';
  return 'high';
}

export function resolveTier(pref) {
  return pref === 'auto' ? detectTier() : pref;
}
