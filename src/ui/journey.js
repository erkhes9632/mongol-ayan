// «Миний аялал»: явцын тойм ба амжилтууд; шинэ амжилтыг мэдэгдэнэ.
import { stations } from '../content.js';
import { done, acts, visited, moments, awards, saveMoments, saveAwards } from '../store.js';
import { achievements } from '../journey.js';
import { SHAGAI, UI } from '../icons.js';
import { tr, fmt } from '../i18n.js';
import { $, isOpen } from './dom.js';
import { ui } from './effects.js';
import { openOverlay, closeOverlay } from './overlays.js';

export function setupJourney(app) {
  const list = () => achievements(app.view.totalItems);
  let timer;
  let waiting = [];
  // Аялалд ороод хараахан юу ч хийгээгүй байхад мэдэгдэл гаргахгүй: эхлээд тайзаа харна
  let acted = false;
  const act = (e) => {
    if (app.started && !e.target.closest?.('#intro')) acted = true;
  };
  for (const type of ['click', 'keydown']) document.addEventListener(type, act, true);
  /** Сорил, зураг, цонх нээлттэй үед таслахгүй: дэлгэц чөлөөлөгдтөл хүлээнэ */
  const busy = () =>
    !acted ||
    app.card.classList.contains('quiz-mode') ||
    document.body.matches('.map-open, .photo-mode, .in-ger') ||
    ['menu', 'prefs', 'cert', 'journey', 'glossary', 'about', 'act', 'gloss-pop'].some(isOpen);
  function announce() {
    if (busy()) {
      timer = setTimeout(announce, 1000);
      return;
    }
    ui.toast('journey.newAchievement', waiting.join(' · '), UI.medal, { award: true });
    waiting = [];
  }
  /** Явц өөрчлөгдөх бүрд: улирал/шөнийг тэмдэглэж, шинэ амжилтыг хэлнэ */
  app.track = () => {
    if (!app.started) return;
    const { season, phase } = app.env;
    const had = moments.size;
    moments.add(season);
    if (phase === 'night') moments.add('night');
    if (moments.size !== had) saveMoments();
    const fresh = list().filter((a) => a.ok && !awards.has(a.id));
    if (!fresh.length) return;
    fresh.forEach((a) => awards.add(a.id));
    saveAwards();
    waiting.push(...fresh.map((a) => tr(a.title)));
    clearTimeout(timer);
    timer = setTimeout(announce, 2600); // сорил, нээлтийн өөрийн мэдэгдлийн дараа
  };

  app.openJourney = (from) => {
    const stat = (n, label) => `<div><dt>${n}<small>/${stations.length}</small></dt><dd>${tr(label)}</dd></div>`;
    $('journey-stats').innerHTML =
      stat(visited.size, 'journey.stations') + stat(done.size, 'journey.shagai') + stat(acts.size, 'journey.activities');
    $('journey-list').innerHTML = list()
      .map(
        (a) => `<li class="${a.ok ? 'got' : ''}"><span class="j-ic" aria-hidden="true">${a.ok ? UI.medal : UI.star}</span>
        <div><b>${tr(a.title)}</b><p>${tr(a.text)}</p>
        ${a.of ? `<div class="j-bar" aria-hidden="true"><i style="width:${Math.min(100, (a.n / a.of) * 100)}%"></i></div>` : ''}</div>
        <span class="j-n">${a.ok ? `${UI.check}<span class="sr-only">${tr('journey.done')}</span>` : a.of ? `${a.n}/${a.of}` : '3D'}</span></li>`,
      )
      .join('');
    const left = stations.length - done.size;
    $('journey-cert').hidden = left > 0;
    $('journey-note').textContent = left > 0 ? fmt('journey.shagaiToGo', { n: left }) : tr('journey.certificateReady');
    openOverlay('journey', from);
    $('journey-close').focus({ preventScroll: true });
  };
  $('journey-ic').innerHTML = SHAGAI;
  $('journey-close').onclick = () => closeOverlay('journey');
  $('journey').onclick = (e) => {
    if (e.target.id === 'journey') closeOverlay('journey');
  };
  $('journey-cert').onclick = () => {
    closeOverlay('journey', false);
    app.showCert();
  };
}
