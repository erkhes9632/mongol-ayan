// 2D хувилбар: WebGL ажиллахгүй үед (хуучин утас, хаалттай GPU, headless браузер).
// Мэдээлэл, сорил, шагай, гэрчилгээ бүгд ажиллана; 3D-ийн оронд зурагт тайз харуулна.
import { stations } from './content.js';
import { ui } from './ui/effects.js';
import { GLOSSARY } from './i18n/glossary.js';
import { LANG, tr } from './i18n.js';
import { landscapeSVG } from './landscape.js';
import { spread } from './ui/spread.js';

const $ = (id) => document.getElementById(id);

export function createView2D() {
  const stage = $('stage2d');
  const art = $('s2-scene');
  let scenes = null; // scenes2d.js: аялал эхлэхэд ачаална
  const title = $('s2-title');
  const sub = $('s2-sub');
  document.body.classList.add('mode-2d');
  stage.classList.remove('hidden');
  stage.querySelector('.s2-hills').innerHTML = landscapeSVG();
  const wx = document.createElement('div');
  wx.className = 's2-wx';
  wx.innerHTML = '<i></i>';
  stage.querySelector('.s2-hills').after(wx);
  // Нар: өндрөөр нь байрлуулаад, өртөөний дүрс, гарчигтай давхцвал хажуу тийш, эсвэл тэнгэрийн хаяа руу шилжүүлнэ
  const sun = document.createElement('i');
  sun.className = 's2-sun';
  stage.prepend(sun);
  const placeSun = () => {
    const W = innerWidth,
      H = innerHeight;
    const r = sun.offsetWidth * 0.32; // туяаны тод хэсэг
    const el = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sun-el')) || 6;
    let x = W * 0.3,
      y = H * Math.min(0.52, Math.max(0.14, 0.52 - el * 0.007));
    const parts = [...stage.querySelectorAll('.s2-center > *')].map((e) => e.getBoundingClientRect()).filter((b) => b.width && b.height);
    if (parts.length) {
      const pad = 18;
      const u = parts.reduce(
        (a, b) => ({ l: Math.min(a.l, b.left), t: Math.min(a.t, b.top), r: Math.max(a.r, b.right), b: Math.max(a.b, b.bottom) }),
        { l: 1e9, t: 1e9, r: -1e9, b: -1e9 },
      );
      const hits = (cx, cy) => cx + r > u.l - pad && cx - r < u.r + pad && cy + r > u.t - pad && cy - r < u.b + pad;
      const visR = stage.querySelector('.s2-center').getBoundingClientRect().right;
      if (hits(x, y)) {
        if (u.l - pad - r > r + 8)
          x = u.l - pad - r; // зүүн тийш
        else if (u.r + pad + r < visR - r - 8)
          x = u.r + pad + r; // баруун тийш
        else if (u.t - pad - r > (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hud-h')) || 60) + r)
          y = u.t - pad - r; // дээш
        else {
          x = Math.max(r + 8, Math.min(W * 0.22, u.l));
          y = Math.max(y, u.b + r * 0.9);
        } // хаяа руу (уулын ард жаргана)
      }
    }
    sun.style.setProperty('--sx', x.toFixed(0) + 'px');
    sun.style.setProperty('--sy', Math.min(y, H * 0.9).toFixed(0) + 'px');
  };
  addEventListener('resize', () => requestAnimationFrame(placeSun));

  // Дарах цэгүүд: зураг жижиг үед ч 44px товчнууд давхцахгүй; хэт жижиг бол цэггүй (зүйл дээр нь шууд дарна)
  let dots = []; // [товч, x, y] — зургийн 400×300 нэгжээр
  function placeDots() {
    const w = art.clientWidth,
      h = w * 0.75;
    art.classList.toggle('tiny', w < 150);
    const at = spread(
      dots.map(([, x, y]) => [(x / 400) * w, (y / 300) * h]),
      44,
      [0, 0, w, h],
    );
    dots.forEach(([b], i) => {
      b.style.left = `${at[i][0].toFixed(1)}px`;
      b.style.top = `${at[i][1].toFixed(1)}px`;
    });
  }
  new ResizeObserver(() => requestAnimationFrame(placeDots)).observe(art);

  /** Өртөөний зураг, дээр нь дарах цэгүүд. Цэг эсвэл зүйл дээр нь дарахад тайлбар гарна */
  async function drawScene(s) {
    art.dataset.want = s.id; // ачаалж дуусахаас өмнө өртөө солигдвол сүүлийнхийг зурна
    scenes ??= import('./scenes2d.js').catch(() => (scenes = null)); // сүлжээ тасарвал дараагийн өртөөнд дахин оролдоно
    const mod = await scenes;
    if (!mod || art.dataset.want !== s.id) return;
    const { svg, items } = mod.scene2d(s.id);
    art.innerHTML = svg;
    art.setAttribute('aria-label', s.title);
    const open = ({ title: name, text, glossary, fx }) => {
      ui.toast(name, glossary ? GLOSSARY.find((g) => g.id === glossary)[LANG].d : text);
      fx?.();
    };
    dots = items.map((it) => {
      const b = document.createElement('button');
      b.className = 's2-dot';
      b.setAttribute('aria-label', tr(it.title));
      b.onclick = () => open(it);
      art.append(b);
      return [b, it.x, it.y];
    });
    placeDots();
    art.querySelectorAll('[data-item]').forEach((g) => (g.onclick = () => open(items[g.dataset.item])));
    if (s.script) {
      // Хөшөөн дээр жинхэнэ босоо монгол бичиг
      const v = document.createElement('span');
      v.className = 'mongol-v s2-script';
      v.lang = 'mn-Mong';
      v.setAttribute('aria-hidden', 'true');
      v.textContent = s.script.text;
      art.append(v);
    }
    requestAnimationFrame(placeSun);
  }

  const show = (i) => {
    const s = stations[i];
    drawScene(s);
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
    start() {
      stage.classList.add('touring');
    },
    goTo: show,
    relayout() {
      requestAnimationFrame(placeSun);
    },
    /** Зургийн горим (2D): тэнгэр, нар, давхар уулс, өртөөний дүрсийг canvas-д зурна → dataURL */
    async snapshot() {
      const W = innerWidth,
        H = innerHeight,
        dpr = Math.min(2, devicePixelRatio || 1);
      const c = document.createElement('canvas');
      c.width = W * dpr;
      c.height = H * dpr;
      const g = c.getContext('2d');
      g.scale(dpr, dpr);
      const cs = getComputedStyle(stage);
      const grd = g.createLinearGradient(0, 0, 0, H);
      [
        ['--s2-a', 0],
        ['--s2-b', 0.3],
        ['--s2-c', 0.52],
        ['--s2-d', 0.68],
        ['--s2-e', 1],
      ].forEach(([v, o]) => grd.addColorStop(o, cs.getPropertyValue(v).trim() || '#8aa'));
      g.fillStyle = grd;
      g.fillRect(0, 0, W, H);
      const sr = sun.getBoundingClientRect(),
        so = +getComputedStyle(sun).opacity;
      if (so > 0.05) {
        const rg = g.createRadialGradient(
          sr.x + sr.width / 2,
          sr.y + sr.height / 2,
          0,
          sr.x + sr.width / 2,
          sr.y + sr.height / 2,
          sr.width / 2,
        );
        rg.addColorStop(0, 'rgba(255,244,220,1)');
        rg.addColorStop(0.1, 'rgba(255,222,170,.65)');
        rg.addColorStop(0.3, 'rgba(255,200,140,.18)');
        rg.addColorStop(1, 'rgba(255,190,130,0)');
        g.globalAlpha = so;
        g.fillStyle = rg;
        g.fillRect(sr.x, sr.y, sr.width, sr.height);
        g.globalAlpha = 1;
      }
      // SVG-ийн CSS өнгийг шинж болгон хуулж (зураг болгоход CSS ажиллахгүй) зурна
      const draw = (svgEl, x, y, w, h) =>
        new Promise((res) => {
          const clone = svgEl.cloneNode(true);
          const src = [...svgEl.querySelectorAll('*')],
            dst = [...clone.querySelectorAll('*')];
          src.forEach((el, k) => {
            const st = getComputedStyle(el);
            for (const p of ['fill', 'opacity', 'stop-color']) {
              const v = st.getPropertyValue(p);
              if (v && !v.startsWith('url(')) dst[k].setAttribute(p, v);
            }
          });
          clone.setAttribute('width', w);
          clone.setAttribute('height', h);
          clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
          const img = new Image();
          img.onload = () => {
            g.drawImage(img, x, y, w, h);
            res();
          };
          img.onerror = res;
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
        });
      const hills = stage.querySelector('.s2-hills svg');
      const hr = hills.getBoundingClientRect();
      await draw(hills, hr.x, hr.y, hr.width, hr.height);
      const ic = art.querySelector('svg');
      if (ic) {
        const r = ic.getBoundingClientRect();
        await draw(ic, r.x, r.y, r.width, r.height);
      }
      return c.toDataURL('image/png');
    },
    setEnv() {
      requestAnimationFrame(placeSun);
    }, // 2D: өнгө нь CSS-ээр (html[data-season|phase|weather])
  };
}
