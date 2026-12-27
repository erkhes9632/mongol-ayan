// Мобайл дээрх картыг доош/дээш чирж хэмжээг нь өөрчилдөг «bottom sheet».
// Гурван байрлалд наалдана: дэлгэцийн 25% / 60% / 95% (min нь гарчиг+товчноос багагүй).
// Хажуу тийш шудрахад (swipe) onSwipe(±1) дуудагдана — өртөө солих.
// Desktop (761px+) дээр энгийн хураах/дэлгэх товч хэвээр ажиллана.
const isMobile = () => innerWidth <= 760;

export function createSheet(card, { onSwipe } = {}) {
  const grab = card.querySelector('.sheet-grab');
  const head = card.querySelector('.card-head');
  let snap = 'mid'; // хэрэглэгчийн сүүлд сонгосон байрлал
  let fit = false; // сорилын үед контентод тааруулна

  const heights = () => {
    const foot = card.querySelector('.card-foot');
    const need = grab.offsetHeight + head.offsetHeight + (foot.classList.contains('hidden') ? 0 : foot.offsetHeight) + 8;
    const vh = innerHeight;
    const max = Math.round(vh * 0.95);
    const min = Math.min(max, Math.max(need, Math.round(vh * 0.25)));
    return { min, mid: Math.max(min, Math.round(vh * (vh < 420 ? 0.8 : 0.6))), max };
  };

  function apply() {
    card.classList.remove('dragging');
    if (!isMobile()) {
      card.style.height = '';
      card.classList.toggle('collapsed', snap === 'min');
      card.classList.remove('fit');
      return;
    }
    card.classList.toggle('fit', fit);
    card.classList.toggle('collapsed', !fit && snap === 'min');
    card.style.height = fit ? '' : heights()[snap] + 'px';
    grab.setAttribute('aria-valuenow', String(['min', 'mid', 'max'].indexOf(snap)));
  }

  // ---------- Чирэх ----------
  let drag = null;
  const onDown = (e) => {
    if (!isMobile() || e.target.closest('button')) return;
    drag = { y: e.clientY, h: card.getBoundingClientRect().height, t: performance.now(), moved: 0, id: e.pointerId };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y;
    drag.moved = Math.max(drag.moved, Math.abs(dy));
    if (drag.moved < 4) return;
    const { min, max } = heights();
    fit = false;
    card.classList.add('dragging');
    card.classList.remove('collapsed', 'fit');
    card.style.height = Math.min(max, Math.max(min, drag.h - dy)) + 'px';
  };
  const onUp = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.moved < 4) {
      if (e.currentTarget === grab) toggle();
      return;
    }
    const h = card.getBoundingClientRect().height;
    const v = (h - d.h) / Math.max(1, performance.now() - d.t); // px/мс: томрох (дээш чирэх) эерэг
    const hs = heights();
    if (v > 0.6) snap = h > hs.mid ? 'max' : 'mid';
    else if (v < -0.6) snap = h < hs.mid ? 'min' : 'mid';
    else snap = ['min', 'mid', 'max'].reduce((a, b) => (Math.abs(hs[b] - h) < Math.abs(hs[a] - h) ? b : a));
    apply();
  };
  for (const el of [grab, head]) {
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  }
  // ---------- Хажуу тийш шудрах: өртөө солих ----------
  let sw = null;
  card.addEventListener('pointerdown', (e) => {
    if (!isMobile() || !onSwipe || e.pointerType === 'mouse' || e.target.closest('button, input, #progress')) return;
    sw = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId };
  });
  const endSwipe = (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x,
      dy = e.clientY - sw.y,
      dt = performance.now() - sw.t;
    sw = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6 && dt < 700) onSwipe(dx < 0 ? 1 : -1);
  };
  card.addEventListener('pointerup', endSwipe);
  card.addEventListener('pointercancel', () => (sw = null));

  // Гараар: дээш/доош сумаар хэмжээ солих
  grab.addEventListener('keydown', (e) => {
    const order = ['min', 'mid', 'max'];
    const i = order.indexOf(snap);
    if (e.key === 'ArrowUp' && i < 2) {
      snap = order[i + 1];
      fit = false;
      apply();
      e.preventDefault();
    }
    if (e.key === 'ArrowDown' && i > 0) {
      snap = order[i - 1];
      fit = false;
      apply();
      e.preventDefault();
    }
  });
  addEventListener('resize', apply);

  function toggle() {
    fit = false;
    snap = snap === 'min' ? 'mid' : 'min';
    apply();
  }

  return {
    toggle,
    /** Мэдээллийн карт: хэрэглэгчийн сонгосон хэмжээ (хураасан байвал дунд руу) */
    show() {
      fit = false;
      if (snap === 'min') snap = 'mid';
      apply();
    },
    /** Сорил: контентод тааруулна */
    fit() {
      fit = true;
      apply();
    },
    apply,
  };
}
