// «Төслийн тухай»: нүүр хуудсанд 3D ачаалагдахаас өмнө ч нээгдэнэ тул аяллаас (app.js) тусдаа.
import { $, isOpen } from './dom.js';
import { openOverlay, closeOverlay, trapFocus } from './overlays.js';

export function setupAbout() {
  let pushed = false; // нүүр хуудаснаас нээсэн: хөтчийн Буцах цонхыг хаана
  const close = () => {
    if (pushed) history.back();
    else closeOverlay('about');
  };
  $('about-open').onclick = (e) => {
    openOverlay('about', e.currentTarget);
    history.pushState({ about: true }, '');
    pushed = true;
    $('about-close').focus({ preventScroll: true });
  };
  addEventListener('popstate', () => {
    if (!pushed) return;
    pushed = false;
    closeOverlay('about');
  });
  $('about-close').onclick = close;
  $('about').onclick = (e) => {
    if (e.target.id === 'about') close();
  };
  document.addEventListener('keydown', trapFocus);
  addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !pushed || !isOpen('about')) return;
      e.stopImmediatePropagation();
      close();
    },
    true,
  );
}
