// Өртөөний цэс: одоогийн өртөө, шагай ба оролцооны тэмдэг, гэрчилгээ.
import { stations } from '../content.js';
import { done, acts } from '../store.js';
import { STATION_ICONS, UI, SHAGAI } from '../icons.js';
import { tr } from '../i18n.js';
import { $ } from './dom.js';
import { openOverlay, closeOverlay } from './overlays.js';

export function setupMenu(app) {
  app.openMenu = (from) => {
    const l = $('menu-list');
    l.innerHTML = '';
    const row = (html, onclick) => {
      const li = document.createElement('li'),
        b = document.createElement('button');
      b.type = 'button';
      b.className = 'm-row';
      b.innerHTML = html;
      b.onclick = onclick;
      li.appendChild(b);
      l.appendChild(li);
      return b;
    };
    stations.forEach((s, i) => {
      const got = done.has(s.id),
        act = acts.has(s.id),
        cur = i === app.current;
      const b = row(
        `<span class="m-n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="m-ic" aria-hidden="true">${STATION_ICONS[s.id]}</span><span class="m-t"></span><span class="m-marks" aria-hidden="true">${act ? `<span class="m-act" title="${tr('ui.activityDone2')}">${UI.tap}<i>${UI.check}</i></span>` : ''}${got ? `<span class="m-ok" title="${tr('ui.shagaiEarned2')}">${SHAGAI}</span>` : ''}</span>`,
        () => {
          closeOverlay('menu', false);
          app.goTo(i, Math.sign(i - app.current) || 1);
        },
      );
      b.querySelector('.m-t').textContent = s.title;
      if (cur) {
        b.classList.add('cur');
        b.setAttribute('aria-current', 'step');
        b.querySelector('.m-t').insertAdjacentHTML('beforeend', `<small>${tr('ui.youAreHere')}</small>`);
      }
      const notes = [got && tr('ui.shagaiEarned2'), act && tr('ui.activityDone2')].filter(Boolean);
      b.insertAdjacentHTML('beforeend', `<span class="sr-only">${notes.map((t) => ', ' + t).join('')}</span>`);
    });
    if (done.size === stations.length)
      row(`<span class="m-n">${UI.medal}</span><span class="m-t m-wide">${tr('ui.myCertificate')}</span>`, () => {
        closeOverlay('menu', false);
        app.showCert();
      });
    openOverlay('menu', from);
    const cur = l.querySelector('.cur');
    cur.focus({ preventScroll: true });
    cur.scrollIntoView({ block: 'nearest' });
  };

  $('btn-menu').onclick = (e) => app.openMenu(e.currentTarget);
  $('menu-close').onclick = () => closeOverlay('menu');
  $('menu').onclick = (e) => {
    if (e.target.id === 'menu') closeOverlay('menu');
  };
  $('menu-prefs').onclick = () => app.openPrefs($('btn-settings'));
  $('menu-map').onclick = () => {
    closeOverlay('menu', false);
    app.showMap();
  };
  // Хаахад фокус дээд мөрийн цэсний товч руу буцна
  $('menu-journey').onclick = () => {
    closeOverlay('menu', false);
    app.openJourney($('btn-menu'));
  };
  $('menu-glossary').onclick = () => {
    closeOverlay('menu', false);
    app.openGlossary($('btn-menu'));
  };
  $('menu-about').onclick = () => {
    closeOverlay('menu', false);
    openOverlay('about', $('btn-menu'));
    $('about-close').focus({ preventScroll: true });
  };
  $('menu-photo').onclick = () => {
    closeOverlay('menu', false);
    app.photo(true);
  };
}
