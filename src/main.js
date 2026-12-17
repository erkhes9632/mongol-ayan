// Эхлэл: WebGL шалгаж, 3D-г ачаалах эсвэл 2D хувилбар руу шилжинэ.
// 3D хэсэг (three.js ~600 КБ) тусдаа файлд тул эхлэл дэлгэц шууд гарна.
import { ui, attachApp } from './app.js';
import { webglSupport, REASON_TEXT } from './webgl.js';
import { UI } from './icons.js';
import '@fontsource/noto-sans-mongolian/mongolian-400.css';

let label = 'Аяллыг эхлүүлэх';

const $ = (id) => document.getElementById(id);
const startBtn = $('start');
const startLabel = (txt) => { startBtn.innerHTML = UI.play; startBtn.append(txt); };

// ---------- Ачаалалтын явц ----------
let shown = 0;
let creep = null;
function setProgress(pct, text) {
  shown = Math.max(shown, pct);
  $('load-fill').style.width = shown + '%';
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
  startLabel(label);
  startBtn.onclick = app.start;
  startBtn.focus({ preventScroll: true });
}

// ---------- 2D хувилбар ----------
async function start2D(reason) {
  clearInterval(creep);
  $('scene').classList.add('hidden');
  const { createView2D } = await import('./view2d.js');
  const app = attachApp(createView2D());
  $('intro-hint').textContent = 'Мэдээллийг уншиж, сорил өгөөд шагай цуглуулаарай.';
  $('intro-lead').innerHTML = 'Монгол соёлын 10 өртөөгөөр аялал хийж, асуултад хариулан <b>10 шагай</b> цуглуулаарай!';
  $('webgl-msg').classList.toggle('hidden', reason === 'forced');
  $('webgl-reason').textContent = REASON_TEXT[reason] || REASON_TEXT.error;
  $('start-2d').classList.add('hidden');
  setProgress(100, '2D хувилбар бэлэн');
  label = '2D аяллыг эхлүүлэх';
  ready(app);
}

// ---------- 3D ----------
async function start3D(support) {
  setProgress(8, '3D хөдөлгүүр татаж байна…');
  creepTo(65);
  let mod;
  try {
    mod = await import('./scene3d.js');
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
      onContextLost: () => ui.toast('3D график зогслоо', 'Төхөөрөмжийн санах ой дүүрсэн байж магадгүй. Хуудсаа дахин ачаалах эсвэл 2D хувилбарыг (?2d) ашиглана уу.'),
    });
    app = attachApp(view);
  } catch (err) {
    console.error(err);
    return start2D('error');
  }
  if (support.slow) {
    $('webgl-msg').classList.remove('hidden');
    $('webgl-reason').textContent = 'Таны төхөөрөмж дээр 3D удаан ажиллаж магадгүй. Гацвал 2D хувилбарыг сонгоорой.';
  }
  ready(app);
}

$('start-2d').onclick = () => { location.search = '?2d'; };

const support = webglSupport();
startBtn.disabled = true;
startBtn.textContent = 'Ачаалж байна…';
if (support.ok) start3D(support);
else start2D(support.reason);
