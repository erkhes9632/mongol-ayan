// «Миний аялал»: явцын тойм ба амжилтууд; шинэ амжилтыг мэдэгдэнэ.
import { stations } from '../content.js';
import { done, acts, visited, moments, awards, saveMoments, saveAwards } from '../store.js';
import { achievements } from '../journey.js';
import { SHAGAI, UI } from '../icons.js';
import { tr, fmt } from '../i18n.js';
import { $ } from './dom.js';
import { ui } from './effects.js';
import { openOverlay, closeOverlay } from './overlays.js';

export function setupJourney(app) {
  const list = () => achievements(app.view.totalItems);
  let timer;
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
    clearTimeout(timer);
    // Сорил, нээлтийн өөрийн мэдэгдлийн дараа
    timer = setTimeout(() => ui.toast('journey.newAchievement', fresh.map((a) => tr(a.title)).join(' · '), UI.medal), 2600);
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
