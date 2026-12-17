// Аяллын UI: карт, сорил, явц, цэс, гэрчилгээ. 3D болон 2D хоёуланд ажиллана.
// view = scene3d.js эсвэл view2d.js-ийн буцаасан объект.
import { stations } from './content.js';
import { done, found, saveDone, saveFound, loadName, saveName } from './store.js';
import { soyomboSVG } from './soyombo-draw.js';
import * as sfx from './audio.js';
import { STATION_ICONS, UI, SHAGAI } from './icons.js';
import { createSheet } from './sheet.js';

const $ = (id) => document.getElementById(id);

// ---------- Жижиг мэдэгдэл ----------
let toastTimer;
export const ui = {
  toast(title, text, icon = '') {
    $('t-title').innerHTML = icon;
    $('t-title').append(title);
    $('t-text').textContent = text;
    const t = $('toast');
    t.classList.remove('hidden');
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 4200);
  },
};

function floatText(html, x, y) {
  const d = document.createElement('div');
  d.className = 'float-text';
  d.innerHTML = html;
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

// HTML доторх data-ic байрлалуудыг SVG дүрсээр дүүргэнэ
document.querySelectorAll('[data-ic]').forEach((el) => {
  const k = el.dataset.ic;
  el.insertAdjacentHTML('afterbegin', k === 'shagai' ? SHAGAI : UI[k]);
});

// Эхлэл дэлгэцийн лого — view-ээс үл хамааран шууд
$('intro-soyombo').src = soyomboSVG('#f5c518');
$('cert-soyombo').src = soyomboSVG('#c9a227');

/** Аяллыг view-тэй холбоно. Буцаах утга: { start() } */
export function attachApp(view) {
  let current = 0;
  const sheet = createSheet($('card'));
  // Толгой ба самбарын бодит өндрийг CSS-д дамжуулна (toast, 2D тайзны байрлал)
  const root = document.documentElement.style;
  const sizes = new ResizeObserver(() => {
    if (!$('hud').classList.contains('hidden')) root.setProperty('--hud-h', $('hud').getBoundingClientRect().height + 'px');
    root.setProperty('--card-h', $('card').classList.contains('hidden') ? '0px' : $('card').getBoundingClientRect().height + 'px');
  });
  sizes.observe($('hud'));
  sizes.observe($('card'));
  const hasItems = view.totalItems > 0;
  if (!hasItems) document.body.classList.add('no-items');

  // ---------- Нээлт ----------
  function renderFound() {
    if (!hasItems) return;
    const keys = view.stationItemKeys(current);
    const n = keys.filter((k) => found.has(k)).length;
    $('c-found').innerHTML = `${UI.star} Нээлт: <b>${n} / ${keys.length}</b>` + (n === keys.length ? ' · Бүгдийг нээлээ!' : '');
    $('found-total').innerHTML = `${UI.star}<span>${found.size}/${view.totalItems}</span>`;
  }

  function discover(owner, ev) {
    const key = owner.userData.itemKey;
    if (!key || found.has(key)) return;
    found.add(key); saveFound();
    owner.userData.star.visible = false;
    floatText(`+1 ${UI.star}`, ev.clientX, ev.clientY);
    sfx.playCorrect();
    renderFound();
    const keys = view.stationItemKeys(current);
    if (keys.every((k) => found.has(k))) {
      setTimeout(() => { ui.toast('Гайхалтай!', 'Энэ өртөөний бүх нууцыг нээлээ!', UI.star); sfx.playReward(); confetti(40); }, 900);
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
    ui.toast('Тойм зураг', 'Өртөөний нэр дээр дарж тийшээ нисээрэй.', UI.map);
    renderProgress();
  }

  // ---------- Карт ----------
  function stepText(s) {
    return `Өртөө ${current + 1} / ${stations.length}${done.has(s.id) ? ' · шагай авсан' : ''}`;
  }

  function renderCard() {
    const s = stations[current];
    $('c-icon').innerHTML = STATION_ICONS[s.id];
    $('c-step').textContent = stepText(s);
    $('c-title').textContent = s.title;
    $('c-sub').textContent = s.subtitle;
    const tip = view.mode === '3d' ? (s.tip || 'Объектууд дээр дарж үзээрэй.') : '';
    $('c-tip').innerHTML = tip ? UI.tap : '';
    $('c-tip').append(tip);
    $('card').classList.remove('quiz-mode');
    const body = $('c-body');
    body.innerHTML = '';
    if (s.script) {
      const sc = document.createElement('div');
      sc.className = 'script-box';
      sc.innerHTML = '<span class="mongol-v" lang="mn-Mong"></span><span class="script-label"></span>';
      sc.firstChild.textContent = s.script.text;
      sc.lastChild.textContent = s.script.label;
      body.appendChild(sc);
    }
    s.facts.forEach((f, k) => {
      const d = document.createElement('div');
      d.className = 'fact';
      d.style.animationDelay = `${k * 0.06}s`;
      d.innerHTML = '<h3></h3><p></p>';
      d.querySelector('h3').textContent = f.h;
      d.querySelector('p').textContent = f.t;
      body.appendChild(d);
    });
    if (s.dyk) {
      const d = document.createElement('div');
      d.className = 'dyk';
      d.style.animationDelay = `${s.facts.length * 0.06}s`;
      d.innerHTML = `<h3>${UI.star}Мэдэх үү?</h3><p></p>`;
      d.querySelector('p').textContent = s.dyk;
      body.appendChild(d);
    }
    body.scrollTop = 0;
    $('quiz-btn').innerHTML = UI.target;
    $('quiz-btn').append(done.has(s.id) ? 'Сорил дахин өгөх' : 'Сорил өгч шагай авах');
    $('quiz-btn').classList.remove('hidden');
    sheet.show();
    renderFound();
    requestAnimationFrame(view.relayout);
  }

  // Хариултуудыг холих (эхнийх нь зөв гэж content.js-д бичсэн)
  const shuffle = (arr) => {
    const r = arr.slice();
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    return r;
  };

  function startQuiz() {
    const s = stations[current];
    let qi = 0, mistakes = 0;
    const body = $('c-body');
    $('quiz-btn').classList.add('hidden');
    $('card').classList.add('quiz-mode');
    sheet.fit();

    const showQ = () => {
      const q = s.quiz[qi];
      body.innerHTML = `<div class="quiz-n">Асуулт ${qi + 1} / ${s.quiz.length}</div><div class="quiz-q"></div><div class="answers"></div>`;
      body.querySelector('.quiz-q').textContent = q.q;
      const box = body.querySelector('.answers');
      const opts = shuffle(q.a.map((txt, k) => ({ txt, ok: k === 0 })));
      opts.forEach((o) => {
        const b = document.createElement('button');
        b.className = 'answer';
        b.textContent = o.txt;
        b.onclick = () => answer(o, b, box, q);
        box.appendChild(b);
      });
      body.scrollTop = 0;
      box.querySelector('.answer').focus({ preventScroll: true });
    };

    const answer = (o, b, box, q) => {
      box.querySelectorAll('.answer').forEach((x) => (x.disabled = true));
      if (o.ok) { b.classList.add('ok'); sfx.playCorrect(); }
      else {
        b.classList.add('bad'); mistakes++; sfx.playWrong();
        [...box.children].find((x) => x.textContent === q.a[0]).classList.add('ok');
      }
      const ex = document.createElement('div');
      ex.className = 'quiz-explain ' + (o.ok ? 'is-ok' : 'is-bad');
      ex.innerHTML = `<b>${o.ok ? UI.check + 'Зөв!' : UI.cross + 'Буруу.'}</b>`;
      if (!o.ok) ex.querySelector('b').append(` Зөв хариулт: ${q.a[0]}.`);
      const p = document.createElement('p');
      p.textContent = q.e;
      ex.appendChild(p);
      const last = qi === s.quiz.length - 1;
      const nx = document.createElement('button');
      nx.className = 'btn next-q';
      nx.innerHTML = (last ? 'Дүнг харах' : 'Дараах') + UI.right;
      nx.onclick = () => { qi++; last ? finish() : showQ(); };
      ex.appendChild(nx);
      body.appendChild(ex);
      nx.focus({ preventScroll: true });
      ex.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    };

    const finish = () => {
      const ok = mistakes === 0;
      body.innerHTML = '';
      const r = document.createElement('div');
      r.className = 'quiz-result';
      if (ok) {
        const first = !done.has(s.id);
        done.add(s.id); saveDone();
        r.innerHTML = `<div class="big-ic">${SHAGAI}</div><p><b>Гайхалтай!</b> Бүх асуултад зөв хариуллаа.${first ? '<br>Та шагай цуглууллаа!' : ''}</p>`;
        if (first) showReward();
        else confetti(30);
      } else {
        r.innerHTML = `<div class="big-ic dim">${SHAGAI}</div><p>${s.quiz.length - mistakes} / ${s.quiz.length} зөв. Шагай авахын тулд бүх асуултад зөв хариулна. Мэдээллээ дахин уншаад оролдоорой!</p>`;
      }
      const row = document.createElement('div');
      row.className = 'result-btns';
      const again = document.createElement('button');
      again.className = 'btn ghost';
      again.innerHTML = ok ? UI.book + 'Мэдээлэл рүү буцах' : UI.retry + 'Дахин оролдох';
      again.onclick = () => (ok ? renderCard() : startQuiz());
      row.appendChild(again);
      if (!ok) {
        const rd = document.createElement('button');
        rd.className = 'btn ghost';
        rd.innerHTML = UI.book + 'Мэдээлэл унших';
        rd.onclick = renderCard;
        row.appendChild(rd);
      }
      if (ok && current < stations.length - 1) {
        const nx = document.createElement('button');
        nx.className = 'btn';
        nx.innerHTML = 'Дараагийн өртөө' + UI.right;
        nx.onclick = () => goTo(current + 1);
        row.appendChild(nx);
      }
      r.appendChild(row);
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
      const d = document.createElement('button');
      const got = done.has(s.id), cur = i === current && !view.isOverview;
      d.className = 'slot' + (got ? ' got' : '') + (cur ? ' cur' : '');
      d.innerHTML = `<span>${got ? SHAGAI : i + 1}</span>`;
      d.title = s.title;
      d.setAttribute('aria-label', `${i + 1}. ${s.title}${got ? ' — шагай авсан' : ''}`);
      if (cur) d.setAttribute('aria-current', 'step');
      d.onclick = (e) => { e.stopPropagation(); goTo(i); };
      p.appendChild(d);
    });
    // Мобайлд гүйдэг мөрөнд одоогийн өртөөг харагдуулна
    p.querySelector('.cur')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }

  // ---------- Цэс ----------
  function openMenu() {
    const l = $('menu-list');
    l.innerHTML = '';
    stations.forEach((s, i) => {
      const li = document.createElement('li');
      li.innerHTML = `<span class="m-ic">${STATION_ICONS[s.id]}</span><span></span><span class="m-ok">${done.has(s.id) ? SHAGAI : ''}</span>`;
      li.children[1].textContent = `${i + 1}. ${s.title}`;
      li.onclick = () => { $('menu').classList.add('hidden'); goTo(i); };
      l.appendChild(li);
    });
    if (done.size === stations.length) {
      const li = document.createElement('li');
      li.innerHTML = `<span class="m-ic">${UI.medal}</span><span>Миний гэрчилгээ</span>`;
      li.onclick = () => { $('menu').classList.add('hidden'); showCert(); };
      l.appendChild(li);
    }
    $('menu').classList.remove('hidden');
  }

  // ---------- Гэрчилгээ ----------
  function showCert() {
    $('cert-name').value = loadName();
    const d = new Date();
    $('cert-stats').textContent = `${done.size} шагай` + (hasItems ? ` · ${found.size} / ${view.totalItems} нээлт` : '');
    $('cert-date').textContent = `${d.getFullYear()} оны ${d.getMonth() + 1}-р сарын ${d.getDate()}`;
    $('cert').classList.remove('hidden');
  }

  // ---------- Товчнууд ----------
  view.syncStars(found);
  $('prev').onclick = () => goTo(current - 1);
  $('next').onclick = () => goTo(current + 1);
  $('quiz-btn').onclick = startQuiz;
  $('c-collapse').onclick = () => { sheet.toggle(); view.relayout(); };
  $('btn-menu').onclick = openMenu;
  $('btn-map').onclick = showOverview;
  $('menu-close').onclick = () => $('menu').classList.add('hidden');
  $('menu').onclick = (e) => { if (e.target.id === 'menu') $('menu').classList.add('hidden'); };
  const syncSound = () => {
    $('btn-sound').innerHTML = sfx.isMuted() ? UI.soundOff : UI.soundOn;
    $('btn-sound').setAttribute('aria-label', sfx.isMuted() ? 'Дуу асаах' : 'Дуу хаах');
  };
  $('btn-sound').onclick = () => { sfx.setMuted(!sfx.isMuted()); syncSound(); };
  syncSound();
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
