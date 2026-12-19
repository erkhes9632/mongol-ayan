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
  // Нар: өндрөөр нь байрлуулаад, өртөөний дүрс, гарчигтай давхцвал хажуу тийш, эсвэл тэнгэрийн хаяа руу шилжүүлнэ
  const sun = document.createElement('i');
  sun.className = 's2-sun';
  stage.prepend(sun);
  const placeSun = () => {
    const W = innerWidth, H = innerHeight;
    const r = sun.offsetWidth * 0.32; // туяаны тод хэсэг
    const el = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sun-el')) || 6;
    let x = W * 0.3, y = H * Math.min(0.52, Math.max(0.14, 0.52 - el * 0.007));
    const parts = [...stage.querySelectorAll('.s2-center > *')].map((e) => e.getBoundingClientRect()).filter((b) => b.width && b.height);
    if (parts.length) {
      const pad = 18;
      const u = parts.reduce((a, b) => ({ l: Math.min(a.l, b.left), t: Math.min(a.t, b.top), r: Math.max(a.r, b.right), b: Math.max(a.b, b.bottom) }), { l: 1e9, t: 1e9, r: -1e9, b: -1e9 });
      const hits = (cx, cy) => cx + r > u.l - pad && cx - r < u.r + pad && cy + r > u.t - pad && cy - r < u.b + pad;
      const visR = stage.querySelector('.s2-center').getBoundingClientRect().right;
      if (hits(x, y)) {
        if (u.l - pad - r > r + 8) x = u.l - pad - r;            // зүүн тийш
        else if (u.r + pad + r < visR - r - 8) x = u.r + pad + r; // баруун тийш
        else if (u.t - pad - r > (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-h')) || 60) + r) y = u.t - pad - r; // дээш
        else { x = Math.max(r + 8, Math.min(W * 0.22, u.l)); y = Math.max(y, u.b + r * 0.9); } // хаяа руу (уулын ард жаргана)
      }
    }
    sun.style.setProperty('--sx', x.toFixed(0) + 'px');
    sun.style.setProperty('--sy', Math.min(y, H * 0.9).toFixed(0) + 'px');
  };
  addEventListener('resize', () => requestAnimationFrame(placeSun));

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
    requestAnimationFrame(placeSun);
    setTimeout(placeSun, 450); // самбарын өндөр тогтсоны дараа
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
    relayout() { requestAnimationFrame(placeSun); },
    setEnv() { requestAnimationFrame(placeSun); }, // 2D: өнгө нь CSS-ээр (html[data-season|phase|weather])
  };
}
