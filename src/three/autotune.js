// «Авто» чанар: бодит FPS-ээр түвшнийг тохируулна.
// 1) Тохируулга (эхлэл дэлгэцийн ард, ~1.5 с тутам хэмжинэ): < 45 fps бол нэг шат бууруулна,
//    Бага дээр < 27 бол нягтралыг 15%-иар (0.7 хүртэл) бууруулна, ≥ 55 бол нэг шат дээшлүүлж туршина
//    (утсанд Дунд хүртэл). Дээшлээд унавал буцааж, дахин оролдохгүй. Үр дүнг төхөөрөмжөөр хадгална.
// 2) Дараа нь: ~2 секунд доогуур байвал нэг алхам бууруулж, мэдэгдэнэ. Дараалал: нягтрал (1 → 0.85 → 0.7) → сүүдэр →
//    түвшин (post-processing, өвс). Босго: компьютерт 45 fps; утсанд ба тайван (30 fps) үед 27
//    (iPhone-ы Low Power горимын 30 fps-ийн хязгаарыг «гацаа» гэж андуурахгүйн тулд).
import { ui } from '../ui/effects.js';
import { fmt } from '../i18n.js';
import { ORDER, TIERS, TIER_NAMES, loadAuto, saveAuto, maxAutoTier } from '../quality.js';

const isTouch = matchMedia('(pointer: coarse)').matches;

/** q — { pref, tier, scale, shadows, setTier(), setScale(), setShadows(), changed() }: scene3d.js-ийн одоогийн чанар */
export function createAutoTune(q) {
  const fps = { samples: [], value: 0, skip: 60 };
  const low = { active: 0, idle: 0 }; // дараалсан удаан цонхны тоо
  let wasIdle = false;
  let cal = null;
  function start() {
    const saved = loadAuto();
    cal = { noUp: !!saved?.noUp, cameUp: false };
    fps.samples.length = 0;
    fps.skip = 60;
  }
  function settle() {
    fps.samples.length = 0;
    fps.skip = 45;
  }
  const lowerScale = () => q.setScale(Math.max(0.7, +(q.scale - 0.15).toFixed(2)));
  function stepDown() {
    const k = ORDER.indexOf(q.tier);
    if (q.scale > 0.71) lowerScale();
    else if (TIERS[q.tier].shadows && q.shadows) q.setShadows(false);
    else if (k > 0) q.setTier(ORDER[k - 1]);
    else return false;
    return true;
  }
  function calibrate(f) {
    const k = ORDER.indexOf(q.tier),
      max = ORDER.indexOf(maxAutoTier());
    if (f < 45 && k > 0) {
      if (cal.cameUp) cal.noUp = true;
      q.setTier(ORDER[k - 1]);
    } else if (k === 0 && f < 27 && q.scale > 0.71) {
      lowerScale();
    } else if (f >= 55 && k < max && q.scale >= 1 && !cal.noUp) {
      cal.cameUp = true;
      q.setTier(ORDER[k + 1]);
    } else {
      saveAuto(q, cal.noUp);
      cal = null;
      q.changed();
      return;
    }
    settle();
  }
  function watchFps(rawDt, idle) {
    if (q.pref !== 'auto') return;
    if (idle !== wasIdle) {
      wasIdle = idle;
      fps.samples.length = 0;
    }
    if (fps.skip > 0) {
      fps.skip--;
      return;
    }
    fps.samples.push(rawDt);
    const need = cal ? 90 : 30;
    if (fps.samples.length < need) return;
    const sorted = fps.samples.sort((a, b) => a - b);
    // Захын 10%-ийг хасаад дундажлана: 90, 144 Гц дэлгэцэд 60 fps-ийн хязгаар жигд бус алхамтай
    const mid = sorted.slice(need * 0.1, need * 0.9);
    fps.value = Math.round(mid.length / mid.reduce((a, b) => a + b, 0));
    fps.samples.length = 0;
    if (cal) {
      calibrate(fps.value);
      return;
    }
    const mode = idle ? 'idle' : 'active';
    low[mode] = fps.value < (idle || isTouch ? 27 : 45) ? low[mode] + 1 : 0;
    if (low[mode] >= 3) {
      low.active = low.idle = 0;
      if (stepDown()) {
        settle();
        saveAuto(q, true);
        q.changed();
        ui.toast(
          'ui.graphics',
          fmt('ui.qualitySetToQR', { q: TIER_NAMES[q.tier], r: q.scale < 1 ? fmt('ui.text', { p: Math.round(q.scale * 100) }) : '' }),
        );
      }
    }
  }
  return {
    fps,
    start,
    watch: watchFps,
    /** Давталт зогсоод үргэлжлэхэд эхний кадруудыг тоолохгүй */
    rest: settle,
    stop() {
      cal = null;
    },
    get calibrating() {
      return cal;
    },
  };
}
