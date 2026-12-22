// «Авто» чанар: бодит FPS-ээр түвшнийг тохируулна.
// 1) Тохируулга (эхлэл дэлгэцийн ард, ~1.5 с тутам хэмжинэ): < 45 fps бол нэг шат бууруулна,
//    Бага дээр < 27 бол нягтралыг 15%-иар (0.7 хүртэл) бууруулна, ≥ 55 бол нэг шат дээшлүүлж туршина
//    (утсанд Дунд хүртэл). Дээшлээд унавал буцааж, дахин оролдохгүй. Үр дүнг төхөөрөмжөөр хадгална.
// 2) Дараа нь: 30 кадрын цонх 3 удаа дараалан < 27 fps бол нэг алхам бууруулж, мэдэгдэнэ.
//    (27 — iPhone-ы Low Power горимын 30 fps-ийн хязгаарыг «гацаа» гэж андуурахгүйн тулд.)
import { ui } from '../ui/effects.js';
import { fmt } from '../i18n.js';
import { ORDER, TIER_NAMES, loadAuto, saveAuto, maxAutoTier } from '../quality.js';

/** q — { pref, tier, scale, setTier(), setScale(), changed() }: scene3d.js-ийн одоогийн чанар */
export function createAutoTune(q) {
  const fps = { samples: [], value: 0, low: 0, skip: 60 };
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
  function stepDown() {
    const k = ORDER.indexOf(q.tier);
    if (k > 0) {
      q.setTier(ORDER[k - 1]);
      return true;
    }
    if (q.scale > 0.71) {
      q.setScale(Math.max(0.7, +(q.scale - 0.15).toFixed(2)));
      return true;
    }
    return false;
  }
  function calibrate(f) {
    const k = ORDER.indexOf(q.tier),
      max = ORDER.indexOf(maxAutoTier());
    if (f < 45 && k > 0) {
      if (cal.cameUp) cal.noUp = true;
      q.setTier(ORDER[k - 1]);
    } else if (k === 0 && f < 27 && q.scale > 0.71) {
      q.setScale(Math.max(0.7, +(q.scale - 0.15).toFixed(2)));
    } else if (f >= 55 && k < max && q.scale >= 1 && !cal.noUp) {
      cal.cameUp = true;
      q.setTier(ORDER[k + 1]);
    } else {
      saveAuto(q.tier, q.scale, cal.noUp);
      cal = null;
      q.changed();
      return;
    }
    settle();
  }
  function watchFps(rawDt) {
    if (document.hidden || q.pref !== 'auto') return;
    if (fps.skip > 0) {
      fps.skip--;
      return;
    }
    fps.samples.push(rawDt);
    const need = cal ? 90 : 30;
    if (fps.samples.length < need) return;
    const sorted = fps.samples.sort((a, b) => a - b);
    fps.value = Math.round(1 / sorted[need >> 1]);
    fps.samples.length = 0;
    if (cal) {
      calibrate(fps.value);
      return;
    }
    fps.low = fps.value < 27 ? fps.low + 1 : 0;
    if (fps.low >= 3) {
      fps.low = 0;
      if (stepDown()) {
        settle();
        saveAuto(q.tier, q.scale, true);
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
    stop() {
      cal = null;
    },
    get calibrating() {
      return cal;
    },
  };
}
