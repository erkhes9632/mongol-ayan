// Явц: шагай ба нээлтийн тоолуур, өртөөний мөр, нууц зүйл нээх.
import { stations } from '../content.js';
import { done, found, saveFound } from '../store.js';
import * as sfx from '../audio.js';
import { UI, SHAGAI } from '../icons.js';
import { tr, fmt } from '../i18n.js';
import { reduced } from '../motion.js';
import { $, isMobile } from './dom.js';
import { ui, floatText, confetti } from './effects.js';

export function setupProgress(app) {
  // Мобайлд өртөөний мөрийг самбарын доод хэсэгт (эрхий хуруунд ойр) шилжүүлнэ
  const mq = matchMedia('(max-width: 760px)');
  const placeProgress = () => {
    const p = $('progress');
    if (mq.matches) app.card.insertBefore(p, app.card.querySelector('.card-foot'));
    else $('hud').insertBefore(p, $('hud').querySelector('.hud-right'));
  };
  mq.addEventListener('change', () => {
    placeProgress();
    app.renderProgress();
    app.sheet.apply();
  });
  placeProgress();

  // ---------- Тоолуур ----------
  app.renderCounters = (shagaiShown = done.size) => {
    $('shagai-count').innerHTML = `${SHAGAI}<span class="cnt"><b>${shagaiShown}</b><span class="of">/${stations.length}</span></span>`;
    $('shagai-count').setAttribute('aria-label', fmt('ui.shagaiAB', { a: shagaiShown, b: stations.length }));
    if (app.hasItems) $('found-total').innerHTML = `${UI.star}<span class="cnt"><b>${found.size}</b>/${app.view.totalItems}</span>`;
  };
  app.renderFound = () => {
    app.renderCounters();
    if (!app.hasItems) return;
    const keys = app.view.stationItemKeys(app.current);
    const n = keys.filter((k) => found.has(k)).length;
    $('c-found').innerHTML =
      `${UI.star}<span>${tr('ui.discoveries')} <b>${n}/${keys.length}</b>${n === keys.length ? ' · ' + tr('ui.allFound') : ''}</span>`;
  };

  app.discover = (owner, ev) => {
    const key = owner.userData.itemKey;
    if (!key || found.has(key)) return;
    found.add(key);
    saveFound();
    app.track();
    owner.userData.star.visible = false;
    floatText(`+1 ${UI.star}`, ev.clientX, ev.clientY);
    sfx.playCorrect();
    app.renderFound();
    const keys = app.view.stationItemKeys(app.current);
    if (keys.every((k) => found.has(k))) {
      setTimeout(() => {
        ui.toast('ui.wonderful', 'ui.youFoundEverySecretAt', UI.star);
        sfx.playReward();
        confetti(30);
      }, 900);
    }
  };

  app.renderProgress = () => {
    const p = $('progress');
    const track = document.createElement('div');
    track.className = 'track';
    stations.forEach((s, i) => {
      const d = document.createElement('button');
      const got = done.has(s.id),
        cur = i === app.current && !app.map.isOpen;
      d.className = 'slot' + (got ? ' got' : '') + (cur ? ' cur' : '');
      d.innerHTML = `<span>${got ? SHAGAI : i + 1}</span>`;
      d.setAttribute('aria-label', `${i + 1}. ${s.title}${got ? ' — ' + tr('ui.shagaiEarned2') : ''}`);
      if (!isMobile()) d.dataset.tip = s.title;
      if (cur) d.setAttribute('aria-current', 'step');
      d.onclick = (e) => {
        e.stopPropagation();
        if (i !== app.current || app.map.isOpen) app.goTo(i, Math.sign(i - app.current) || 1);
      };
      track.appendChild(d);
    });
    p.replaceChildren(track);
    // Гүйдэг мөрөнд одоогийн өртөөг харагдуулна
    const cur = p.querySelector('.cur');
    if (cur && p.scrollWidth > p.clientWidth)
      p.scrollTo({ left: cur.offsetLeft - p.clientWidth / 2 + cur.offsetWidth / 2, behavior: reduced() ? 'auto' : 'smooth' });
  };
}
