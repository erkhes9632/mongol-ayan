// Тохиргоо: хэл, дуу ба миксер, графикийн чанар, хөдөлгөөн (цаг/улирал — environment.js).
import { saveSoundOn, loadSoundOn } from '../store.js';
import * as sfx from '../audio.js';
import { UI } from '../icons.js';
import { tr, fmt, LANG, setLang } from '../i18n.js';
import { motionPref, setMotion } from '../motion.js';
import { $ } from './dom.js';
import { openOverlay, closeOverlay, segment, confirmButton } from './overlays.js';

export function setupPrefs(app) {
  const Q_LABELS = { auto: tr('ui.auto'), low: tr('ui.low'), medium: tr('ui.medium'), high: tr('ui.high') };
  app.renderSettings = () => {
    const q = app.view.quality;
    $('settings').classList.toggle('hidden', !q);
    if (!q) return;
    const seg = $('quality-seg');
    seg.innerHTML = '';
    for (const k of ['auto', 'low', 'medium', 'high']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(q.pref === k));
      b.textContent = Q_LABELS[k];
      b.onclick = () => {
        q.set(k);
        app.renderSettings();
      };
      seg.appendChild(b);
    }
    q.onchange = () => {
      if (!$('settings').closest('.hidden')) app.renderSettings();
    };
    const res = q.scale < 1 ? fmt('ui.text', { p: Math.round(q.scale * 100) }) : '';
    $('quality-note').textContent =
      q.pref === 'auto'
        ? q.calibrating
          ? fmt('ui.measuringYourDevicesSpeedCurrently', { q: Q_LABELS[q.tier], r: res })
          : fmt('ui.qRWasChosenFor', { q: Q_LABELS[q.tier], r: res })
        : tr('ui.lowNoShadowsFastestMedium');
  };

  app.renderPrefs = () => {
    segment(
      $('lang-seg'),
      [
        ['mn', 'Монгол'], // i18n-ok: хэлний нэр өөрийнх нь хэлээр
        ['en', 'English'],
      ],
      LANG,
      (k) => {
        if (k !== LANG) setLang(k);
      },
    );
    segment(
      $('motion-seg'),
      [
        ['auto', tr('ui.auto')],
        ['reduce', tr('ui.reduced')],
        ['full', tr('ui.full')],
      ],
      motionPref(),
      (k) => {
        setMotion(k);
        app.renderPrefs();
      },
    );
    segment(
      $('sound-seg'),
      [
        ['on', tr('ui.on')],
        ['off', tr('ui.off')],
      ],
      sfx.isMuted() ? 'off' : 'on',
      (k) => {
        if ((k === 'on') === sfx.isMuted()) app.toggleSound(k === 'on');
      },
    );
  };
  app.openPrefs = (from) => {
    closeOverlay('menu');
    app.renderPrefs();
    app.renderSettings();
    app.renderEnv();
    app.renderMixer();
    openOverlay('prefs', from);
    $('prefs').querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
  };
  // Дуу: нэг эх сурвалж (audio.js muted). Товч, Тохиргоо, мобайл цэс бүгд onMute-аар шинэчлэгдэнэ.
  app.toggleSound = (on = sfx.isMuted()) => {
    sfx.unlock();
    sfx.setMuted(!on);
    saveSoundOn(on);
    if (on) sfx.playTap();
  };
  const syncSound = (off) => {
    document.querySelectorAll('.js-sound').forEach((b) => {
      const ic = b.querySelector('.snd-ic') || b;
      ic.innerHTML = off ? UI.soundOff : UI.soundOn;
      const lab = tr(off ? 'ui.soundOff' : 'ui.soundOn');
      if (!b.querySelector('.snd-l')) b.setAttribute('aria-label', tr('ui.sound'));
      b.setAttribute('aria-pressed', String(!off));
      b.dataset.tip = lab;
      b.classList.toggle('is-off', off);
      const l = b.querySelector('.snd-l');
      if (l) l.textContent = lab;
    });
    if (!$('prefs').classList.contains('hidden')) app.renderPrefs();
  };
  document.querySelectorAll('.js-sound').forEach((b) => (b.onclick = () => app.toggleSound()));
  sfx.setMuted(!loadSoundOn());
  sfx.onMute(syncSound);
  // Миксер (Тохиргоо → Дуу)
  const MIX = [
    ['master', 'ui.master'],
    ['amb', 'ui.ambience'],
    ['sfx', 'ui.effects'],
    ['ui', 'ui.buttons'],
  ].map(([k, l]) => [k, tr(l)]);
  app.renderMixer = () => {
    const box = $('mixer');
    if (!box || box.childElementCount) return;
    const m = sfx.getMix();
    for (const [k, label] of MIX) {
      const id = 'mix-' + k;
      const row = document.createElement('div');
      row.className = 'mix-row';
      row.innerHTML = `<label for="${id}">${label}</label><input type="range" id="${id}" min="0" max="1" step="0.05" value="${m[k]}"><output for="${id}">${Math.round(m[k] * 100)}</output>`;
      const inp = row.querySelector('input'),
        out = row.querySelector('output');
      inp.oninput = () => {
        sfx.setMix(k, +inp.value);
        out.textContent = Math.round(+inp.value * 100);
      };
      inp.onchange = () => {
        if (k === 'ui') sfx.playTap();
        else if (k === 'sfx') sfx.playShagai();
      };
      box.appendChild(row);
    }
  };
  $('btn-settings').onclick = (e) => app.openPrefs(e.currentTarget);
  $('prefs-close').onclick = () => closeOverlay('prefs');
  $('prefs').onclick = (e) => {
    if (e.target.id === 'prefs') closeOverlay('prefs');
  };
  $('prefs-photo').onclick = () => {
    closeOverlay('prefs', false);
    app.photo(true);
  };
  confirmButton($('prefs-reset'), tr('ui.startOver'), tr('ui.allShagaiWillBeErased'), () => {
    closeOverlay('prefs', false);
    app.reset();
  });
}
