// Зургийн горим: UI нууж, цаг/улирал сонгоод ил захидал (PNG) хадгална, утсан дээр хуваалцана.
import { stations } from '../content.js';
import { UI } from '../icons.js';
import { drawPostcard } from '../cert.js';
import { tr } from '../i18n.js';
import { envPref, resolveEnv, fmtHour, SEASONS, SEASON_NAMES } from '../env.js';
import { $, isMobile, download } from './dom.js';
import { ui } from './effects.js';
import { closeOverlay, segment } from './overlays.js';
import { certDate } from './certificate.js';

export function setupPhoto(app) {
  function renderPhotoBar() {
    const r = $('pb-time');
    if (document.activeElement !== r) r.value = String((Math.round(app.env.hour * 4) / 4) % 24);
    $('pb-time-out').textContent = fmtHour(app.env.hour);
    segment($('pb-season'), [['auto', tr('ui.auto')], ...SEASONS.map((k) => [k, SEASON_NAMES[k]])], envPref.season, (k) => {
      envPref.season = k;
      envPref.weather = 'auto';
      app.pushEnv();
      renderPhotoBar();
    });
  }
  app.photo = (on) => {
    document.body.classList.toggle('photo-mode', on);
    $('photo-bar').classList.toggle('hidden', !on);
    if (on) {
      if (app.map.isOpen) app.goTo(app.current);
      closeOverlay('menu', false);
      renderPhotoBar();
      $('pb-save').focus({ preventScroll: true });
      ui.toast('ui.photoMode', app.view.mode === '3d' ? 'ui.dragToChooseTheAngle' : 'ui.chooseATimeAndSeason', UI.camera, 4000);
    } else $('toast').classList.add('hidden');
    app.view.relayout();
  };
  $('btn-photo').onclick = () => app.photo(true);
  $('pb-exit').onclick = () => app.photo(false);
  const onPbTime = (e) => {
    envPref.time = +e.target.value;
    app.env = resolveEnv();
    $('pb-time-out').textContent = fmtHour(app.env.hour);
    e.target.setAttribute('aria-valuetext', fmtHour(app.env.hour));
    app.pushSoon();
  };
  $('pb-time').addEventListener('input', onPbTime);
  $('pb-time').addEventListener('change', onPbTime);
  $('pb-save').onclick = async () => {
    const b = $('pb-save');
    b.disabled = true;
    try {
      $('toast').classList.add('hidden');
      const shot = app.view.snapshot ? await app.view.snapshot() : null;
      if (!shot) return;
      const where = app.view.inside ? tr('ui.insideTheGer') : stations[app.current].title;
      const when = `${SEASON_NAMES[app.env.season]}, ${fmtHour(app.env.hour)}`;
      const c = await drawPostcard(shot, { place: where, when, date: certDate() });
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      const file = new File([blob], 'mongol-ayan-postcard.png', { type: 'image/png' });
      if (isMobile() && navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: tr('ui.mongolAyan') });
          return;
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
      }
      download(blob, file.name);
      ui.toast('ui.postcard', 'ui.pngSaved', UI.check);
    } catch (err) {
      console.warn(err);
      ui.toast('ui.couldNotSave', 'ui.pleaseTryAgain', UI.warn);
    } finally {
      b.disabled = false;
    }
  };
}
