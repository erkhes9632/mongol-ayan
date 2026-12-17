// Аяллын UI: карт, сорил, явц, цэс, гэрчилгээ. 3D болон 2D хоёуланд ажиллана.
// view = scene3d.js эсвэл view2d.js-ийн буцаасан объект.
import { stations } from './content.js';
import { done, found, saveDone, saveFound, loadName, saveName } from './store.js';
import { soyomboSVG } from './soyombo-draw.js';
import * as sfx from './audio.js';

const $ = (id) => document.getElementById(id);

// ---------- Жижиг мэдэгдэл ----------
let toastTimer;
export const ui = {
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

// Эхлэл дэлгэцийн лого — view-ээс үл хамааран шууд
$('intro-soyombo').src = soyomboSVG('#f5c518');
$('cert-soyombo').src = soyomboSVG('#c9a227');

/** Аяллыг view-тэй холбоно. Буцаах утга: { start() } */
export function attachApp(view) {
  let current = 0;
  const hasItems = view.totalItems > 0;
  if (!hasItems) document.body.classList.add('no-items');

  // ---------- Нээлт ----------
  function renderFound() {
    if (!hasItems) return;
    const keys = view.stationItemKeys(current);
    const n = keys.filter((k) => found.has(k)).length;
    $('c-found').innerHTML = `<span class="star">✦</span> Нээлт: <b>${n} / ${keys.length}</b>` + (n === keys.length ? ' · Бүгдийг нээлээ!' : '');
    $('found-total').textContent = `✦ ${found.size}/${view.totalItems}`;
  }

  function discover(owner, ev) {
    const key = owner.userData.itemKey;
    if (!key || found.has(key)) return;
    found.add(key); saveFound();
    owner.userData.star.visible = false;
    floatText('+1 ✦', ev.clientX, ev.clientY);
    sfx.playCorrect();
    renderFound();
    const keys = view.stationItemKeys(current);
    if (keys.every((k) => found.has(k))) {
      setTimeout(() => { ui.toast('✦ Гайхалтай!', 'Энэ өртөөний бүх нууцыг нээлээ!'); sfx.playReward(); confetti(40); }, 900);
    }
  }

  // ---------- Шилжилт ----------
  function goTo(i) {
    current = (i + stations.length) % stations.length;
    $('card').classList.remove('hidden');
    view.goTo(current);
    renderCard();
    renderProgress();
  }

  function showOverview() {
    if (view.mode !== '3d') { openMenu(); return; }
    $('card').classList.add('hidden');
    view.overview();
    ui.toast('🗺 Тойм зураг', 'Өртөөний нэр дээр дарж тийшээ нисээрэй.');
    renderProgress();
  }

  // ---------- Карт ----------
  function stepText(s) {
    return `Өртөө ${current + 1} / ${stations.length}${done.has(s.id) ? ' · 🦴 авсан' : ''}`;
  }

  function renderCard() {
    const s = stations[current];
    $('c-icon').textContent = s.icon;
    $('c-step').textContent = stepText(s);
    $('c-title').textContent = s.title;
    $('c-sub').textContent = s.subtitle;
    $('c-tip').textContent = view.mode === '3d' ? (s.tip || '👆 Объектууд дээр дарж үзээрэй.') : '';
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
    requestAnimationFrame(view.relayout);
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
        done.add(s.id); saveDone();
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
      $('c-step').textContent = stepText(s);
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
      d.className = 'slot' + (done.has(s.id) ? ' got' : '') + (i === current && !view.isOverview ? ' cur' : '');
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
    $('cert-name').value = loadName();
    const d = new Date();
    $('cert-stats').textContent = `🦴 ${done.size} шагай` + (hasItems ? ` · ✦ ${found.size} / ${view.totalItems} нээлт` : '');
    $('cert-date').textContent = `${d.getFullYear()} оны ${d.getMonth() + 1}-р сарын ${d.getDate()}`;
    $('cert').classList.remove('hidden');
  }

  // ---------- Товчнууд ----------
  view.syncStars(found);
  $('prev').onclick = () => goTo(current - 1);
  $('next').onclick = () => goTo(current + 1);
  $('quiz-btn').onclick = startQuiz;
  $('c-collapse').onclick = () => { $('card').classList.toggle('collapsed'); view.relayout(); };
  $('btn-menu').onclick = openMenu;
  $('btn-map').onclick = showOverview;
  $('menu-close').onclick = () => $('menu').classList.add('hidden');
  $('menu').onclick = (e) => { if (e.target.id === 'menu') $('menu').classList.add('hidden'); };
  $('btn-sound').onclick = () => { sfx.setMuted(!sfx.isMuted()); $('btn-sound').textContent = sfx.isMuted() ? '🔇' : '🔊'; };
  $('cert-name').oninput = (e) => saveName(e.target.value);
  $('cert-print').onclick = () => print();
  $('cert-close').onclick = () => $('cert').classList.add('hidden');
  $('cert-reset').onclick = () => {
    if (!confirm('Цуглуулсан бүх шагайг устгаж шинээр эхлэх үү?')) return;
    done.clear(); saveDone();
    found.clear(); saveFound(); view.syncStars(found);
    $('cert').classList.add('hidden');
    goTo(0);
  };
  addEventListener('keydown', (e) => {
    if ($('intro').classList.contains('hidden') && e.target.tagName !== 'INPUT') {
      if (e.key === 'ArrowRight') goTo(current + 1);
      if (e.key === 'ArrowLeft') goTo(current - 1);
    }
  });

  return {
    start() {
      sfx.playClick();
      $('intro').classList.add('hidden');
      $('hud').classList.remove('hidden');
      $('card').classList.remove('hidden');
      view.start();
      const firstUndone = stations.findIndex((s) => !done.has(s.id));
      goTo(firstUndone < 0 ? 0 : firstUndone);
    },
    // 3D-ээс ирэх үйлдлүүд
    onStation(i) { if (view.isOverview || i !== current) goTo(i); },
    onItem(inf, owner, ev) {
      if (inf.text !== '...') ui.toast(inf.title, inf.text);
      inf.onClick?.();
      discover(owner, ev);
    },
  };
}
