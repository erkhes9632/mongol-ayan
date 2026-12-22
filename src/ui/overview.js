// Тойм зургийг аялалтай холбоно: нээх, хаах, 3D камерыг дээр гаргах (зураг нь map.js).
import { done, visited, acts } from '../store.js';
import { $ } from './dom.js';
import { ui } from './effects.js';
import { createMap } from './map.js';

export function setupOverview(app) {
  app.map = createMap({
    state: () => ({ current: app.current, done, visited, acts }),
    onPick: (i) => app.goTo(i, Math.sign(i - app.current) || 1),
    onClose: () => app.leaveMap(),
  });
  app.map.bind();
  app.showMap = () => {
    if (app.pending) {
      app.pending.updateCallbackDone.then(app.showMap);
      return;
    } // өртөө солигдож дуустал хүлээнэ
    if (app.map.isOpen) {
      app.leaveMap();
      return;
    }
    if (app.view.inside || !$('inside').classList.contains('hidden')) app.exitGer(true);
    app.card.classList.add('hidden');
    document.body.classList.add('map-open');
    ui.hideToast();
    $('btn-map').setAttribute('aria-pressed', 'true');
    if (app.view.mode === '3d') {
      $('map').classList.add('flying'); // нисэж очтол тэмдгүүдийг нууна
      app.map.open(app.view.projectMap);
      app.view.overview(app.map.area, (arrived) => {
        $('map').classList.toggle('flying', !arrived);
        app.map.place();
      });
    } else app.map.open();
    app.renderProgress();
  };
  app.closeMap = () => {
    if (!app.map.isOpen) return;
    app.map.close();
    document.body.classList.remove('map-open');
    $('btn-map').setAttribute('aria-pressed', 'false');
  };
  /** Зургийг хаагаад байсан өртөө рүүгээ буцна */
  app.leaveMap = () => {
    app.goTo(app.current, 1);
    $('btn-map').focus({ preventScroll: true });
  };

  $('btn-map').onclick = app.showMap;
}
