// Эхлэл: WebGL шалгаж, 3D-г ачаалах эсвэл 2D хувилбар руу шилжинэ.
// 3D хэсэг (three.js ~600 КБ) тусдаа файлд тул эхлэл дэлгэц шууд гарна.
import { stations } from './content.js';
import { done, hasProgress, loadLast } from './store.js';
import { attachApp } from './app.js';
import { ui } from './ui/effects.js';
import { isMobile } from './ui/dom.js';
import { webglSupport, REASON_TEXT } from './webgl.js';
import { UI } from './icons.js';
import { introLayers, introGlowLayer } from './landscape.js';
import { markDark, wordmark } from './brand.js';
import { resolveEnv } from './env.js';
import { reduced as isReduced } from './motion.js';
import { setupAbout } from './ui/about.js';
import { linkedStation } from './ui/history.js';
import { tr, fmt, translateDOM, takeResume, takeNoIntro, isEN, setLang } from './i18n.js';

setupAbout();
let label = tr('ui.beginTheJourney');

const $ = (id) => document.getElementById(id);
const startBtn = $('start');
const startLabel = (txt) => {
  startBtn.innerHTML = UI.play;
  startBtn.append(txt);
};
const reduced = isReduced();
const roomy = () => !isMobile() && innerHeight > 520;

// Нүүр хуудас ч одоогийн улирал, цагийг дагана (өвөл цастай, шөнө одтой) — 2D тайзтай ижил CSS хувьсагч
{
  const env = resolveEnv();
  Object.assign(document.documentElement.dataset, { season: env.season, phase: env.phase, weather: env.weather });
  document.documentElement.style.setProperty('--sun-el', env.sun.elevation.toFixed(1));
}

// ---------- Хэл (MN/EN): статик текстийг орчуулна ----------
translateDOM();
const resume = takeResume();
if (takeNoIntro()) document.documentElement.classList.add('no-intro-anim');
{
  const lt = $('lang-toggle');
  lt.textContent = isEN ? 'Монгол' : 'English'; // i18n-ok: нөгөө хэлний нэр өөрийнх нь хэлээр
  lt.lang = isEN ? 'mn' : 'en';
  lt.onclick = () => setLang(isEN ? 'mn' : 'en', false);
}

// ---------- Эхлэл: кино шиг нээлт ----------
(function setupIntro() {
  $('intro-brand').innerHTML = markDark;
  $('hud-brand').innerHTML = markDark;
  $('hud-logo').innerHTML = wordmark();
  // Тал хээрийн давхаргууд (хол → ойр), тус бүр өөр гүнтэй
  const land = $('intro-land');
  land.innerHTML = introLayers()
    .map((l) => `<div class="layer" style="--d:${l.depth}">${l.svg}</div>`)
    .join('');
  const g = introGlowLayer();
  $('intro-glow').innerHTML = `<div class="layer" style="--d:${g.depth}">${g.svg}</div>`;
  // Гарчгийг үсэг үсгээр нь гаргана
  let i = 0;
  document.querySelectorAll('#intro-title .w').forEach((w) => {
    w.innerHTML = [...w.textContent].map((ch) => `<span class="ch" style="--i:${i++}" aria-hidden="true">${ch}</span>`).join('');
  });
  // Бусад нь гарчгийн дараа дараалан
  [$('intro-lead'), document.querySelector('.intro-actions'), $('intro-hint'), document.querySelector('.intro-links')].forEach((el, k) => {
    el.classList.add('reveal');
    el.style.setProperty('--delay', `${60 + k * 50}ms`);
  });
  document.querySelector('.intro-stats').classList.add('reveal');
  document.querySelector('.intro-stats').style.setProperty('--delay', '200ms');
  // Хулганы parallax (зөвхөн хулганатай төхөөрөмж)
  if (!reduced && matchMedia('(hover: hover)').matches) {
    let raf = 0;
    addEventListener(
      'pointermove',
      (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          raf = 0;
          const mx = ((e.clientX / innerWidth) * 2 - 1).toFixed(3);
          land.style.setProperty('--mx', mx);
          $('intro-glow').style.setProperty('--mx', mx);
        });
      },
      { passive: true },
    );
  }
})();

// Эхлүүлэх товч: тал хээр рүү нисэж орох шилжилт, дараа нь аялал
function launch(app) {
  const intro = $('intro');
  intro.classList.add('launch');
  app.start();
  setTimeout(() => intro.classList.add('hidden'), reduced ? 0 : 1000);
}

// ---------- Ачаалалтын явц ----------
let shown = 0;
let creep = null;
function setProgress(pct, text) {
  shown = Math.max(shown, pct);
  $('load-fill').style.transform = `scaleX(${shown / 100})`;
  $('load').setAttribute('aria-valuenow', String(Math.round(shown)));
  if (text) $('load-text').textContent = text;
}
// Файл татах үед бодит явц мэдэгдэхгүй тул аажмаар урагшилна
function creepTo(max) {
  clearInterval(creep);
  creep = setInterval(() => setProgress(shown + (max - shown) * 0.08), 120);
}

function ready(app) {
  clearInterval(creep);
  $('load').classList.add('done');
  startBtn.disabled = false;
  startBtn.classList.remove('is-loading');
  if (hasProgress()) {
    label = tr('ui.continue');
    const at = Math.max(
      0,
      stations.findIndex((x) => x.id === loadLast()),
    );
    $('resume-note').textContent = fmt('ui.stationNOfTShagai', { n: at + 1, t: stations.length, s: done.size });
  }
  startLabel(label);
  startBtn.onclick = () => launch(app);
  if (resume || linkedStation()) launch(app); // хэл солисны дараа, эсвэл өртөөний холбоосоор: аялал руу шууд
}

/** 2D ↔ 3D: хаягийн бусад хэсгийг хэвээр үлдээнэ */
function switchTo(mode) {
  const q = new URLSearchParams(location.search);
  q.delete('2d');
  q.delete('3d');
  q.set(mode, '');
  location.search = q.toString();
}

// ---------- 2D хувилбар ----------
async function start2D(reason) {
  clearInterval(creep);
  $('scene').classList.add('hidden');
  const { createView2D } = await import('./view2d.js');
  const app = attachApp(createView2D());
  $('intro-hint').textContent = tr('ui.readAboutEachStationTake');
  $('intro-lead').innerHTML = tr('ui.travelThrough10StationsOf2');
  $('webgl-msg').classList.toggle('hidden', reason === 'forced');
  $('webgl-msg').open = roomy(); // утсанд жижиг товч: тайзыг халхлахгүй, дарвал тайлбар
  $('webgl-reason').textContent = tr(REASON_TEXT[reason] || REASON_TEXT.error);
  if (reason === 'software') {
    const b = $('start-2d');
    b.textContent = tr('ui.try3dAnyway');
    b.onclick = () => {
      switchTo('3d');
    };
  } else $('start-2d').classList.add('hidden');
  setProgress(100, tr('ui.n2dVersionReady'));
  label = tr('ui.beginThe2dJourney');
  ready(app);
}

// ---------- 3D ----------
async function start3D(support) {
  setProgress(8, tr('ui.downloadingThe3dEngine'));
  creepTo(65);
  let mod;
  try {
    mod = await import('./three/scene3d.js');
  } catch (err) {
    console.error(err);
    return start2D('load');
  }
  clearInterval(creep);
  let app;
  try {
    const view = await mod.createScene3D({
      canvas: $('scene'),
      ui,
      onStation: (i) => app?.onStation(i),
      onItem: (inf, owner, ev) => app?.onItem(inf, owner, ev),
      onProgress: setProgress,
      onContextLost: (lost) => {
        $('lost').classList.toggle('hidden', !lost);
        if (lost) $('lost-2d').focus();
      },
    });
    app = attachApp(view);
  } catch (err) {
    console.error(err);
    return start2D('error');
  }
  if (support.slow) {
    $('webgl-msg').classList.remove('hidden');
    $('webgl-msg').open = roomy();
    $('webgl-reason').textContent = tr('ui.n3dMayRunSlowlyOn');
  }
  ready(app);
}

// Өртөө хаягт (?station=), явц localStorage-д байгаа тул 2D яг тэр газраас үргэлжилнэ
$('start-2d').onclick = $('lost-2d').onclick = () => {
  switchTo('2d');
};

const support = webglSupport();
startBtn.disabled = true;
startBtn.textContent = tr('ui.loading');
// GPU-гүй (программаар зурдаг, жишээ нь SwiftShader) бол 3D хэдхэн кадр/с — анхдагчаар 2D, «3D-ээр оролдох» холбоостой
const force3d = new URLSearchParams(location.search).has('3d');
if (support.ok && (!support.slow || force3d)) start3D(support);
else start2D(support.ok ? 'software' : support.reason);

// ---------- PWA: офлайн ажиллагаа (src/sw.js) ----------
// Анх удаа нээхэд service worker хараахан удирдаагүй тул аль хэдийн татсан файлуудын жагсаалтыг түүнд дамжуулна.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', async () => {
    try {
      await navigator.serviceWorker.register('/sw.js');
      const { active } = await navigator.serviceWorker.ready;
      const share = () => active.postMessage({ cache: performance.getEntriesByType('resource').map((r) => r.name) });
      share();
      startBtn.addEventListener('click', () => setTimeout(share, 4000), { once: true });
    } catch {
      /* private горим, хаалттай storage — офлайнгүйгээр ажиллана */
    }
  });
}
