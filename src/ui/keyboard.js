// Товчлуур: ← → өртөө, Q сорил, M тойм, S тохиргоо, P зургийн горим, Esc хаах, Tab цонхонд үлдэнэ.
import { $, isOpen } from './dom.js';
import { closeOverlay, trapFocus } from './overlays.js';

export function setupKeyboard(app) {
  document.addEventListener('keydown', trapFocus);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (isOpen('cert')) closeOverlay('cert');
      else if (isOpen('prefs')) closeOverlay('prefs');
      else if (isOpen('menu')) closeOverlay('menu');
      else if (app.map.isOpen) app.leaveMap();
      else if (isOpen('inside')) app.exitGer();
      else if (document.body.classList.contains('photo-mode')) app.photo(false);
      return;
    }
    const overlayOpen = ['menu', 'cert', 'prefs', 'act'].some(isOpen);
    if (
      !$('intro').classList.contains('hidden') ||
      overlayOpen ||
      /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey
    )
      return;
    if (e.target.type === 'range') return;
    const k = e.key.toLowerCase();
    if (e.key === 'ArrowRight') app.goTo(app.current + 1, 1);
    else if (e.key === 'ArrowLeft') app.goTo(app.current - 1, -1);
    else if (k === 'q' && !app.card.classList.contains('quiz-mode') && !app.card.classList.contains('hidden')) app.startQuiz();
    else if (k === 'm') app.showMap();
    else if (k === 's') app.openPrefs();
    else if (k === 'p') app.photo(!document.body.classList.contains('photo-mode'));
  });
}
