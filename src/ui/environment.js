// Цаг, улирал, цаг агаар: сонголтыг 3D/2D тайз, дуу, Тохиргоонд дамжуулна.
import * as sfx from '../audio.js';
import { tr, fmt } from '../i18n.js';
import { envPref, resolveEnv, fmtHour, SEASONS, SEASON_NAMES, SEASON_WEATHER, WEATHER_NAMES, PHASE_NAMES } from '../env.js';
import { $ } from './dom.js';
import { segment } from './overlays.js';

export function setupEnvironment(app) {
  // Анхдагч нь Улаанбаатарын бодит цаг, огноо. Сонголт зөвхөн энэ удаад хүчинтэй.
  app.env = resolveEnv();
  const html = document.documentElement;
  app.pushEnv = (instant = false) => {
    app.env = resolveEnv();
    Object.assign(html.dataset, { season: app.env.season, phase: app.env.phase, weather: app.env.weather });
    html.style.setProperty('--sun-el', app.env.sun.elevation.toFixed(1));
    app.view.setEnv?.(app.env, instant);
    sfx.ambience.set(app.env);
    app.track();
    if (!$('prefs').classList.contains('hidden')) app.renderEnv();
  };
  let envTimer = 0;
  app.pushSoon = () => {
    clearTimeout(envTimer);
    envTimer = setTimeout(app.pushEnv, 160);
  };
  // Бодит цагийн горимд 30 секунд тутам (atmos нь бага өөрчлөлтийг алгасна)
  setInterval(() => {
    if (envPref.time === 'real' || envPref.season === 'auto') app.pushEnv();
  }, 30000);
  app.renderEnv = () => {
    const range = $('env-time');
    if (document.activeElement !== range) range.value = String((Math.round(app.env.hour * 4) / 4) % 24);
    range.setAttribute('aria-valuetext', fmtHour(app.env.hour));
    $('env-time-out').textContent = `${fmtHour(app.env.hour)} · ${PHASE_NAMES[app.env.phase]}`;
    $('env-real').setAttribute('aria-pressed', String(envPref.time === 'real'));
    segment($('season-seg'), [['auto', tr('ui.auto')], ...SEASONS.map((k) => [k, SEASON_NAMES[k]])], envPref.season, (k) => {
      envPref.season = k;
      if (envPref.weather !== 'auto' && !SEASON_WEATHER[resolveEnv().season].includes(envPref.weather)) envPref.weather = 'auto';
      app.pushEnv();
      app.renderEnv();
    });
    segment(
      $('weather-seg'),
      [['auto', tr('ui.auto')], ...SEASON_WEATHER[app.env.season].map((k) => [k, WEATHER_NAMES[k]])],
      envPref.weather,
      (k) => {
        envPref.weather = k;
        app.pushEnv();
        app.renderEnv();
      },
    );
    const real = envPref.time === 'real' && envPref.season === 'auto';
    $('env-note').textContent = real
      ? fmt('ui.currentTimeInUlaanbaatarS', {
          s: SEASON_NAMES[app.env.season].toLowerCase(),
          w: WEATHER_NAMES[app.env.weather].toLowerCase(),
        })
      : fmt('ui.sWPressNowTo', { s: SEASON_NAMES[app.env.season], w: WEATHER_NAMES[app.env.weather].toLowerCase() });
  };
  // input ба change хоёуланг сонсоно (зарим браузер, туслах технологи зөвхөн change илгээдэг)
  const onTime = (e) => {
    envPref.time = +e.target.value;
    app.env = resolveEnv();
    $('env-time-out').textContent = `${fmtHour(app.env.hour)} · ${PHASE_NAMES[app.env.phase]}`;
    e.target.setAttribute('aria-valuetext', fmtHour(app.env.hour));
    $('env-real').setAttribute('aria-pressed', 'false');
    if (e.type === 'change') app.pushEnv();
    else app.pushSoon();
  };
  $('env-time').addEventListener('input', onTime);
  $('env-time').addEventListener('change', onTime);
  $('env-real').onclick = () => {
    envPref.time = 'real';
    envPref.season = 'auto';
    envPref.weather = 'auto';
    app.pushEnv();
    app.renderEnv();
  };
  app.pushEnv(); // 3D нь үүсэхдээ аль хэдийн тохируулсан (atmos ижил нөхцлийг алгасна)
}
