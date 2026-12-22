// ?fps — дэлгэцийн буланд FPS, хамгийн удаан кадр, чанарын түвшинг харуулна (хөгжүүлэлтийн хэрэгсэл).
import { tr } from '../i18n.js';
import { TIER_NAMES } from '../quality.js';

/** status() → { pref, calibrating, tier, ratio }. Кадр бүр дуудах функц буцаана (?fps байхгүй бол хоосон). */
export function createMeter(status) {
  if (!new URLSearchParams(location.search).has('fps')) return () => {};
  const meter = { el: document.createElement('div'), n: 0, t0: performance.now(), last: performance.now(), worst: 0 };
  meter.el.id = 'fps-meter';
  meter.el.setAttribute('aria-hidden', 'true');
  Object.assign(meter.el.style, {
    position: 'fixed',
    left: '8px',
    bottom: 'calc(8px + env(safe-area-inset-bottom))',
    zIndex: 9999,
    pointerEvents: 'none',
    font: '600 12px/1.35 ui-monospace, Menlo, monospace',
    color: '#f3ecdd',
    background: 'rgba(10,18,28,.78)',
    padding: '6px 8px',
    borderRadius: '6px',
    whiteSpace: 'pre',
  });
  document.body.appendChild(meter.el);

  return () => {
    const now = performance.now();
    meter.n++;
    meter.worst = Math.max(meter.worst, now - meter.last);
    meter.last = now;
    const el = now - meter.t0;
    if (el < 500) return;
    const fpsNow = Math.round((meter.n * 1000) / el);
    const { pref, calibrating, tier, ratio } = status();
    const st = pref !== 'auto' ? tr('ui.manual') : calibrating ? tr('ui.autoCalibrating') : tr('ui.auto');
    meter.el.textContent = `${fpsNow} fps  (${tr('ui.slowest')} ${Math.round(meter.worst)} ms)\n${TIER_NAMES[tier]} · ${ratio.toFixed(2)}x · ${innerWidth}×${innerHeight}\n${st}`;
    meter.el.style.color = fpsNow >= 50 ? '#bfe3a8' : fpsNow >= 30 ? '#f0d48a' : '#f2a08a';
    meter.n = 0;
    meter.worst = 0;
    meter.t0 = now;
  };
}
