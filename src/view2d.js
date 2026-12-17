// 2D хувилбар: WebGL ажиллахгүй үед (хуучин утас, хаалттай GPU, headless браузер).
// Мэдээлэл, сорил, шагай, гэрчилгээ бүгд ажиллана; 3D-ийн оронд зурагт тайз харуулна.
import { stations } from './content.js';
import { STATION_ICONS } from './icons.js';

const $ = (id) => document.getElementById(id);

// Олон давхар зөөлөн уулс + үүл + агаарын гүн (SVG). Хол давхар нь цайвар, хөхөвтөр.
function ridgePath(seed, base, amp, W = 1200, H = 800) {
  const pts = [];
  for (let x = -40; x <= W + 40; x += 40) {
    const a = x / W * Math.PI * 2;
    const y = base - amp * (0.5 + 0.3 * Math.sin(a * 1.3 + seed) + 0.15 * Math.sin(a * 3.1 + seed * 2) + 0.06 * Math.sin(a * 7.3 + seed * 3));
    pts.push([x, y]);
  }
  // Цэгүүдийг дундаж цэгээр дамжсан муруйгаар холбоно (зөөлөн оргил)
  let d = `M${pts[0][0]} ${H}L${pts[0][0]} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += `Q${pts[i][0]} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  return d + `L${last[0]} ${last[1].toFixed(1)}L${last[0]} ${H}Z`;
}
function landscapeSVG() {
  const far = ridgePath(5.9, 470, 190);
  const cloud = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})" filter="url(#soft)"><ellipse cx="0" cy="0" rx="70" ry="22"/><ellipse cx="-34" cy="-10" rx="36" ry="24"/><ellipse cx="22" cy="-18" rx="44" ry="30"/><ellipse cx="58" cy="-4" rx="30" ry="18"/></g>`;
  return `<svg viewBox="0 0 1200 800" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs>
      <filter id="soft" x="-30%" y="-50%" width="160%" height="200%"><feGaussianBlur stdDeviation="6"/></filter>
      <clipPath id="farClip"><path d="${far}"/></clipPath>
      <linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6ecf5" stop-opacity="0"/><stop offset="1" stop-color="#d6ecf5" stop-opacity=".75"/></linearGradient>
      <linearGradient id="grass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b8c46a"/><stop offset=".35" stop-color="#9cc25e"/><stop offset="1" stop-color="#7fb04f"/></linearGradient>
    </defs>
    <g fill="#fff" opacity=".9">${cloud(200, 150, 1.1)}${cloud(620, 95, 0.8)}${cloud(980, 180, 1.25)}${cloud(1150, 70, 0.6)}</g>
    <path d="${far}" fill="#b4c4d8"/>
    <path d="${ridgePath(8.2, 352, 34, 1200, 0)}" fill="#f4f7fb" opacity=".85" clip-path="url(#farClip)"/>
    <rect y="330" width="1200" height="200" fill="url(#haze)"/>
    <path d="${ridgePath(2.7, 520, 150)}" fill="#97a9c3"/>
    <rect y="400" width="1200" height="160" fill="url(#haze)"/>
    <path d="${ridgePath(4.1, 570, 110)}" fill="#7f93b0"/>
    <rect y="470" width="1200" height="130" fill="url(#haze)" opacity=".7"/>
    <path d="${ridgePath(1.3, 610, 70)}" fill="#8fa572"/>
    <path d="${ridgePath(0.4, 640, 40)}" fill="url(#grass)"/>
  </svg>`;
}

export function createView2D() {
  const stage = $('stage2d');
  const icon = $('s2-icon');
  const num = $('s2-num');
  const title = $('s2-title');
  const sub = $('s2-sub');
  document.body.classList.add('mode-2d');
  stage.classList.remove('hidden');
  stage.querySelector('.s2-hills').innerHTML = landscapeSVG();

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
  };
}
