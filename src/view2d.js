// 2D хувилбар: WebGL ажиллахгүй үед (хуучин утас, хаалттай GPU, headless браузер).
// Мэдээлэл, сорил, шагай, гэрчилгээ бүгд ажиллана; 3D-ийн оронд зурагт тайз харуулна.
import { stations } from './content.js';
import { STATION_ICONS } from './icons.js';
import { landscapeSVG } from './landscape.js';

const $ = (id) => document.getElementById(id);

export function createView2D() {
  const stage = $('stage2d');
  const icon = $('s2-icon');
  const num = $('s2-num');
  const title = $('s2-title');
  const sub = $('s2-sub');
  document.body.classList.add('mode-2d');
  stage.classList.remove('hidden');
  stage.querySelector('.s2-hills').innerHTML = landscapeSVG();
  const wx = document.createElement('div');
  wx.className = 's2-wx';
  stage.querySelector('.s2-hills').after(wx);

  const show = (i) => {
    const s = stations[i];
    icon.innerHTML = STATION_ICONS[s.id];
    if (s.script) {
      // Бичгийн өртөөнд жинхэнэ босоо монгол бичиг
      const v = document.createElement('span');
      v.className = 'mongol-v s2-script';
      v.lang = 'mn-Mong';
      v.textContent = s.script.text;
      icon.appendChild(v);
    }
    num.textContent = `${i + 1} / ${stations.length}`;
    title.textContent = s.title;
    sub.textContent = s.subtitle;
    stage.dataset.station = s.id;
    stage.classList.remove('swap');
    void stage.offsetWidth;
    stage.classList.add('swap');
  };

  return {
    mode: '2d',
    totalItems: 0,
    stationItemKeys: () => [],
    syncStars() {},
    start() { stage.classList.add('touring'); },
    goTo: show,
    overview() {},
    get isOverview() { return false; },
    relayout() {},
    setEnv() {}, // 2D: өнгө нь CSS-ээр (html[data-season|phase|weather])
  };
}
