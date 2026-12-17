import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { stations } from './content.js';
import { buildWorld, STATION_POS, CAMERA, updaters } from './world.js';
import { soyomboSVG } from './soyombo.js';
import * as sfx from './audio.js';

const $ = (id) => document.getElementById(id);
const isTouch = matchMedia('(pointer: coarse)').matches;
const isNarrow = () => innerWidth <= 760;

// ---------- Хадгалсан явц ----------
const SAVE_KEY = 'mongol-ayan-progress';
const done = new Set(JSON.parse(localStorage.getItem(SAVE_KEY) || '[]'));
const save = () => localStorage.setItem(SAVE_KEY, JSON.stringify([...done]));
const FOUND_KEY = 'mongol-ayan-found';
const found = new Set(JSON.parse(localStorage.getItem(FOUND_KEY) || '[]'));
const saveFound = () => localStorage.setItem(FOUND_KEY, JSON.stringify([...found]));

// ---------- 3D ----------
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, isTouch ? 1.5 : 2));
renderer.shadowMap.enabled = !isTouch;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 1, 0.5, 900);
camera.position.set(-180, 90, 120);

const controls = new OrbitControls(camera, canvas);
Object.assign(controls, {
  enablePan: false, enableDamping: true, dampingFactor: 0.08,
  minDistance: 7, maxDistance: 45, maxPolarAngle: 1.38, rotateSpeed: 0.6,
});

// ---------- UI туслах ----------
let toastTimer;
const ui = {
  toast(title, text) {
    $('t-title').textContent = title;
    $('t-text').textContent = text;
    const t = $('toast');
    t.classList.remove('hidden');
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 4200);
  },
};

const world = buildWorld(scene, ui);
const allItems = world.stations.flatMap((g) => g.userData.items);
const syncStars = () => allItems.forEach((o) => (o.userData.star.visible = !found.has(o.userData.itemKey)));
syncStars();

function renderFound() {
  const items = world.stations[current].userData.items;
  const n = items.filter((o) => found.has(o.userData.itemKey)).length;
  $('c-found').innerHTML = `<span class="star">✦</span> Нээлт: <b>${n} / ${items.length}</b>` + (n === items.length ? ' · Бүгдийг нээлээ!' : '');
  $('found-total').textContent = `✦ ${found.size}/${allItems.length}`;
}

function discover(owner, ev) {
  const key = owner.userData.itemKey;
  if (!key || found.has(key)) return;
  found.add(key); saveFound();
  owner.userData.star.visible = false;
  floatText('+1 ✦', ev.clientX, ev.clientY);
  sfx.playCorrect();
  renderFound();
  const items = world.stations[current].userData.items;
  if (items.every((o) => found.has(o.userData.itemKey))) {
    setTimeout(() => { ui.toast('✦ Гайхалтай!', 'Энэ өртөөний бүх нууцыг нээлээ!'); sfx.playReward(); confetti(40); }, 900);
  }
}

function floatText(txt, x, y) {
  const d = document.createElement('div');
  d.className = 'float-text';
  d.textContent = txt;
  d.style.left = x + 'px'; d.style.top = y + 'px';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1200);
}

function confetti(n = 90) {
  const colors = ['#c4272f', '#1f4e8c', '#f2b632', '#ffffff', '#2e9d4f'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = Math.random() * 0.5 + 's';
    c.style.animationDuration = 1.8 + Math.random() * 1.4 + 's';
    c.style.setProperty('--dx', (Math.random() - 0.5) * 200 + 'px');
    c.style.setProperty('--r', Math.random() * 900 + 'deg');
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 4000);
  }
}

// ---------- Камерын нислэг ----------
let current = 0;
let flight = null;

function camFor(i) {
  const cfg = CAMERA[stations[i].id] || CAMERA.default;
  const [x, z] = STATION_POS[i];
  // Босоо (утасны) дэлгэц дээр камерыг холдуулна
  const k = camera.aspect < 1 ? Math.min(1.9, 1 / Math.pow(camera.aspect, 0.75)) : 1;
  return {
    pos: new THREE.Vector3(x + cfg.off[0] * k, cfg.off[1] * k, z + cfg.off[2] * k),
    look: new THREE.Vector3(x + cfg.look[0], cfg.look[1], z + cfg.look[2]),
  };
}

function flyTo(pos, look, arcScale = 0.25) {
  const dist = camera.position.distanceTo(pos);
  flight = {
    fromP: camera.position.clone(), toP: pos,
    fromT: controls.target.clone(), toT: look,
    t: 0, dur: Math.min(3.2, 1.4 + dist / 60), arc: Math.min(25, dist * arcScale),
  };
  controls.enabled = false;
  sfx.playWhoosh();
}

let overview = false;
function showOverview() {
  overview = true;
  $('card').classList.add('hidden');
  controls.maxDistance = 420;
  world.clouds.visible = false;
  scene.fog.near = 380; scene.fog.far = 1100;
  flyTo(new THREE.Vector3(0, 210, 190), new THREE.Vector3(0, 0, -20), 0);
  ui.toast('🗺 Тойм зураг', 'Өртөөний нэр дээр дарж тийшээ нисээрэй.');
  updateViewOffset();
  renderProgress();
}

function goTo(i) {
  current = (i + stations.length) % stations.length;
  overview = false;
  controls.maxDistance = 45;
  world.clouds.visible = true;
  scene.fog.near = 150; scene.fog.far = 560;
  $('card').classList.remove('hidden');
  const { pos, look } = camFor(current);
  flyTo(pos, look);
  world.sun.position.set(look.x + 40, 60, look.z + 30);
  world.sun.target.position.copy(look);
  renderCard();
  renderProgress();
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------- Карт ----------
function renderCard() {
  const s = stations[current];
  $('c-icon').textContent = s.icon;
  $('c-step').textContent = `Өртөө ${current + 1} / ${stations.length}${done.has(s.id) ? ' · 🦴 авсан' : ''}`;
  $('c-title').textContent = s.title;
  $('c-sub').textContent = s.subtitle;
  $('c-tip').textContent = s.tip || '👆 Объектууд дээр дарж үзээрэй.';
  const body = $('c-body');
  body.innerHTML = '';
  s.facts.forEach((f, k) => {
    const d = document.createElement('div');
    d.className = 'fact';
    d.style.animationDelay = `${k * 0.06}s`;
    d.innerHTML = '<h3></h3><p></p>';
    d.querySelector('h3').textContent = f.h;
    d.querySelector('p').textContent = f.t;
    body.appendChild(d);
  });
  body.scrollTop = 0;
  $('quiz-btn').textContent = done.has(s.id) ? '🎯 Сорил дахин өгөх' : '🎯 Сорил өгч шагай авах';
  $('quiz-btn').classList.remove('hidden');
  $('card').classList.remove('collapsed');
  renderFound();
  requestAnimationFrame(updateViewOffset);
}

function startQuiz() {
  const s = stations[current];
  let qi = 0, mistakes = 0;
  const body = $('c-body');
  $('quiz-btn').classList.add('hidden');

  const showQ = () => {
    const q = s.quiz[qi];
    body.innerHTML = `<div class="quiz-n">Асуулт ${qi + 1} / ${s.quiz.length}</div><div class="quiz-q"></div>`;
    body.querySelector('.quiz-q').textContent = q.q;
    q.a.forEach((txt, k) => {
      const b = document.createElement('button');
      b.className = 'answer';
      b.textContent = txt;
      b.onclick = () => {
        body.querySelectorAll('.answer').forEach((x) => (x.disabled = true));
        if (k === q.c) { b.classList.add('ok'); sfx.playCorrect(); }
        else {
          b.classList.add('bad'); mistakes++; sfx.playWrong();
          body.querySelectorAll('.answer')[q.c].classList.add('ok');
        }
        setTimeout(() => { qi++; qi < s.quiz.length ? showQ() : finish(); }, k === q.c ? 800 : 1500);
      };
      body.appendChild(b);
    });
  };

  const finish = () => {
    const ok = mistakes === 0;
    body.innerHTML = '';
    const r = document.createElement('div');
    r.className = 'quiz-result';
    if (ok) {
      const first = !done.has(s.id);
      done.add(s.id); save();
      r.innerHTML = `<div class="big-emoji">🦴</div><p><b>Гайхалтай!</b> Бүх асуултад зөв хариуллаа.${first ? '<br>Та шагай цуглууллаа!' : ''}</p>`;
      if (first) showReward();
      else confetti(30);
    } else {
      r.innerHTML = `<div class="big-emoji">🤔</div><p>${s.quiz.length - mistakes} / ${s.quiz.length} зөв. Мэдээллээ дахин уншаад оролдоорой!</p>`;
    }
    const again = document.createElement('button');
    again.className = 'btn ghost';
    again.textContent = ok ? '📖 Мэдээлэл рүү буцах' : '🔁 Дахин оролдох';
    again.onclick = () => (ok ? renderCard() : startQuiz());
    r.appendChild(again);
    if (ok && current < stations.length - 1) {
      const nx = document.createElement('button');
      nx.className = 'btn';
      nx.style.marginLeft = '8px';
      nx.textContent = 'Дараагийн өртөө ▶';
      nx.onclick = () => goTo(current + 1);
      r.appendChild(nx);
    }
    body.appendChild(r);
    renderProgress();
    $('c-step').textContent = `Өртөө ${current + 1} / ${stations.length}${done.has(s.id) ? ' · 🦴 авсан' : ''}`;
  };
  showQ();
}

function showReward() {
  sfx.playReward();
  confetti();
  const r = $('reward');
  r.classList.remove('hidden');
  r.style.animation = 'none'; void r.offsetWidth; r.style.animation = '';
  setTimeout(() => r.classList.add('hidden'), 1700);
  if (done.size === stations.length) setTimeout(showCert, 1900);
}

function renderProgress() {
  const p = $('progress');
  p.innerHTML = '';
  stations.forEach((s, i) => {
    const d = document.createElement('div');
    d.className = 'slot' + (done.has(s.id) ? ' got' : '') + (i === current && !overview ? ' cur' : '');
    d.textContent = done.has(s.id) ? '🦴' : i + 1;
    d.title = s.title;
    d.onclick = (e) => { e.stopPropagation(); goTo(i); };
    p.appendChild(d);
  });
}

// ---------- Цэс ----------
function openMenu() {
  const l = $('menu-list');
  l.innerHTML = '';
  stations.forEach((s, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span class="m-ic">${s.icon}</span><span></span><span class="m-ok">${done.has(s.id) ? '🦴' : ''}</span>`;
    li.children[1].textContent = `${i + 1}. ${s.title}`;
    li.onclick = () => { $('menu').classList.add('hidden'); goTo(i); };
    l.appendChild(li);
  });
  if (done.size === stations.length) {
    const li = document.createElement('li');
    li.innerHTML = '<span class="m-ic">🏅</span><span>Миний гэрчилгээ</span>';
    li.onclick = () => { $('menu').classList.add('hidden'); showCert(); };
    l.appendChild(li);
  }
  $('menu').classList.remove('hidden');
}

// ---------- Гэрчилгээ ----------
function showCert() {
  $('cert-name').value = localStorage.getItem('mongol-ayan-name') || '';
  const d = new Date();
  $('cert-stats').textContent = `🦴 ${done.size} шагай · ✦ ${found.size} / ${allItems.length} нээлт`;
  $('cert-date').textContent = `${d.getFullYear()} оны ${d.getMonth() + 1}-р сарын ${d.getDate()}`;
  $('cert').classList.remove('hidden');
}

// ---------- Дарж сонгох (raycast) ----------
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let downAt = null;

function pick(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hits = raycaster.intersectObjects(world.stations, true);
  for (const h of hits) {
    let o = h.object;
    if (!o.visible) continue;
    while (o && !o.userData.info && o.userData.goto === undefined) o = o.parent;
    if (o) return o.userData.goto !== undefined ? { goto: o.userData.goto } : { inf: o.userData.info, owner: o };
  }
  return null;
}

canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; });
canvas.addEventListener('pointerup', (e) => {
  if (!downAt || flight) return;
  const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
  downAt = null;
  if (moved > 8) return;
  const hit = pick(e);
  if (!hit) return;
  if (hit.goto !== undefined) {
    if (overview || hit.goto !== current) goTo(hit.goto);
    return;
  }
  const { inf, owner } = hit;
  if (inf.text !== '...') ui.toast(inf.title, inf.text);
  inf.onClick?.();
  discover(owner, e);
});
if (!isTouch) {
  let last = 0;
  canvas.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (now - last < 60 || e.buttons) return;
    last = now;
    canvas.style.cursor = pick(e) ? 'pointer' : 'grab';
  });
}

// ---------- Хэмжээ ба дэлгэцийн шилжилт ----------
function updateViewOffset() {
  const w = innerWidth, h = innerHeight;
  const card = $('card');
  let ox = 0, oy = $('hud').classList.contains('hidden') ? 0 : -30;
  if (!card.classList.contains('hidden')) {
    const rc = card.getBoundingClientRect();
    if (isNarrow()) oy = (h - rc.top - 60) / 2;
    else ox = (rc.width + 16) / 2;
  }
  camera.setViewOffset(w, h, ox, oy, w, h);
  camera.updateProjectionMatrix();
}
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  updateViewOffset();
}
addEventListener('resize', resize);
new ResizeObserver(updateViewOffset).observe($('card'));
resize();

// ---------- Товчнууд ----------
$('intro-soyombo').src = soyomboSVG('#f5c518');
$('cert-soyombo').src = soyomboSVG('#c9a227');
$('start').onclick = () => {
  sfx.playClick();
  $('intro').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('card').classList.remove('hidden');
  const firstUndone = stations.findIndex((s) => !done.has(s.id));
  goTo(firstUndone < 0 ? 0 : firstUndone);
};
$('prev').onclick = () => goTo(current - 1);
$('next').onclick = () => goTo(current + 1);
$('quiz-btn').onclick = startQuiz;
$('c-collapse').onclick = () => { $('card').classList.toggle('collapsed'); updateViewOffset(); };
$('btn-menu').onclick = openMenu;
$('btn-map').onclick = showOverview;
$('menu-close').onclick = () => $('menu').classList.add('hidden');
$('menu').onclick = (e) => { if (e.target.id === 'menu') $('menu').classList.add('hidden'); };
$('btn-sound').onclick = () => { sfx.setMuted(!sfx.isMuted()); $('btn-sound').textContent = sfx.isMuted() ? '🔇' : '🔊'; };
$('cert-name').oninput = (e) => localStorage.setItem('mongol-ayan-name', e.target.value);
$('cert-print').onclick = () => print();
$('cert-close').onclick = () => $('cert').classList.add('hidden');
$('cert-reset').onclick = () => {
  if (!confirm('Цуглуулсан бүх шагайг устгаж шинээр эхлэх үү?')) return;
  done.clear(); save();
  found.clear(); saveFound(); syncStars();
  $('cert').classList.add('hidden');
  goTo(0);
};
addEventListener('keydown', (e) => {
  if ($('intro').classList.contains('hidden') && e.target.tagName !== 'INPUT') {
    if (e.key === 'ArrowRight') goTo(current + 1);
    if (e.key === 'ArrowLeft') goTo(current - 1);
  }
});

// Эхлэл дэлгэцийн ард камер аажмаар эргэнэ
controls.target.set(0, 0, -15);

// ---------- Үндсэн давталт ----------
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  for (const u of updaters) u(dt, t);

  if (flight) {
    flight.t += dt / flight.dur;
    const e = ease(Math.min(1, flight.t));
    camera.position.lerpVectors(flight.fromP, flight.toP, e);
    camera.position.y += Math.sin(Math.PI * e) * flight.arc;
    controls.target.lerpVectors(flight.fromT, flight.toT, e);
    camera.lookAt(controls.target);
    if (flight.t >= 1) { flight = null; controls.enabled = true; }
  } else if (!$('intro').classList.contains('hidden')) {
    const a = t * 0.05;
    camera.position.set(Math.sin(a) * 140, 70, Math.cos(a) * 140 - 15);
    camera.lookAt(controls.target);
  } else {
    controls.update();
  }
  // Нэрийн шошгыг зайнаас хамааруулан томруулж, ойрхон үед нууна
  for (const g of world.stations) {
    const l = g.userData.label;
    const d = camera.position.distanceTo(g.position);
    const h = THREE.MathUtils.clamp(d * 0.05, 2.2, 11);
    l.scale.set(h * l.userData.aspect, h, 1);
    l.position.y = 10 + h * 0.6;
    l.material.opacity = THREE.MathUtils.smoothstep(d, 26, 42);
    l.visible = l.material.opacity > 0.02;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
loop();

