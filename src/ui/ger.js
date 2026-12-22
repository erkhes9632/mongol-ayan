// Гэрийн дотор: 3D-д тусдаа тайз (interior.js), 2D-д дээрээс харсан план.
import * as sfx from '../audio.js';
import { tr } from '../i18n.js';
import { $, esc } from './dom.js';

const PLAN = () => {
  const L = (k) => esc(tr(k));
  // Хойд зүг дээш: хоймор дээр, хаалга доор (урагшаа), баруун тал зүүн гар талд
  return `<svg viewBox="-130 -134 260 278" role="img" aria-label="${L('ui.insideTheGer')}">
    <circle r="110" fill="#efe6d2" stroke="#8a5530" stroke-width="4"/>
    <circle r="110" fill="none" stroke="#c9b48a" stroke-width="10" stroke-dasharray="3 5" opacity=".6"/>
    <rect x="-58" y="-104" width="52" height="24" rx="3" fill="#a8322a"/><rect x="6" y="-104" width="52" height="24" rx="3" fill="#a8322a"/>
    <text y="-66" text-anchor="middle" class="pl-t">${L('ui.khoimor')}</text>
    <circle cx="-12" cy="-20" r="5" fill="#c4602c"/><circle cx="12" cy="-20" r="5" fill="#c4602c"/>
    <text y="-30" text-anchor="middle" class="pl-s">${L('ui.pillars')}</text>
    <rect x="-20" y="-8" width="40" height="32" rx="3" fill="#2b2825"/><text y="12" text-anchor="middle" class="pl-s pl-out">${L('ui.stove')}</text>
    <rect x="-104" y="-50" width="26" height="70" rx="3" fill="#b5432e" transform="rotate(8 -91 -15)"/><rect x="78" y="-50" width="26" height="70" rx="3" fill="#b5432e" transform="rotate(-8 91 -15)"/>
    <text x="-44" y="44" text-anchor="middle" class="pl-t">${L('ui.westSide')}</text><text x="-44" y="59" text-anchor="middle" class="pl-s">${L('ui.mensSide')}</text>
    <text x="44" y="44" text-anchor="middle" class="pl-t">${L('ui.eastSide')}</text><text x="44" y="59" text-anchor="middle" class="pl-s">${L('ui.womensSide')}</text>
    <rect x="-22" y="104" width="44" height="10" fill="#c0622d"/><text y="132" text-anchor="middle" class="pl-t pl-out">${L('ui.door')}</text>
    <path d="M-30 97A102 102 0 0 1 -98 28" fill="none" stroke="#2f5d8a" stroke-width="2.4" marker-end="url(#arr)"/>
    <defs><marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#2f5d8a"/></marker></defs>
    <text x="0" y="90" text-anchor="middle" class="pl-s">${L('ui.sunwise2')}</text>
    <text x="0" y="-119" text-anchor="middle" class="pl-s pl-out">${L('ui.north')} ↑</text>
  </svg>`;
};

export function setupGer(app) {
  app.enterGer = () => {
    const show = () => {
      $('inside').classList.remove('hidden');
      document.body.classList.add('in-ger');
      app.card.classList.add('hidden');
      $('inside-plan').hidden = app.view.mode === '3d';
      $('inside-tip').hidden = app.view.mode !== '3d';
      if (app.view.mode !== '3d') $('inside-plan').innerHTML = PLAN();
      $('inside-exit').focus({ preventScroll: true });
      sfx.playTap();
    };
    if (app.view.enterGer) {
      app.view.onInside = (on) => {
        if (on) show();
        else {
          $('inside').classList.add('hidden');
          document.body.classList.remove('in-ger');
          app.card.classList.remove('hidden');
          app.renderCard();
        }
      };
      app.view.enterGer();
    } else {
      sfx.playDoor();
      show();
    }
  };
  app.exitGer = (instant = false) => {
    if (app.view.exitGer && app.view.inside) {
      app.view.exitGer(instant);
      return;
    }
    $('inside').classList.add('hidden');
    document.body.classList.remove('in-ger');
    app.card.classList.remove('hidden');
    app.renderCard();
  };
  $('inside-exit').onclick = () => app.exitGer();
}
