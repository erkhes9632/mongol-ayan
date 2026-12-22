// Аяллын UI: карт, сорил, явц, цэс, төгсгөл. 3D болон 2D хоёуланд ажиллана.
// view = scene3d.js эсвэл view2d.js-ийн буцаасан объект.
import { stations } from './content.js';
import { done, found, acts, visited, saveDone, saveFound, saveActs, saveVisited, loadName, saveName, loadSoundOn, saveSoundOn, loadLast, saveLast } from './store.js';
import * as sfx from './audio.js';
import { STATION_ICONS, UI, SHAGAI } from './icons.js';
import { MOTIFS, ULZII } from './ornaments.js';
import { createSheet } from './sheet.js';
import { drawCert, ensureCertFonts, drawPostcard } from './cert.js';
import { createActions } from './actions.js';
import { createMap } from './map.js';
import { tr, fmt, isEN, LANG, setLang } from './i18n.js';
import { envPref, resolveEnv, fmtHour, SEASONS, SEASON_NAMES, SEASON_WEATHER, WEATHER_NAMES, PHASE_NAMES } from './env.js';

const $ = (id) => document.getElementById(id);
import { reduced, motionPref, setMotion } from './motion.js';
const isMobile = () => matchMedia('(max-width: 760px)').matches;
const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
// Текст доторх тоо, онг тод харуулна
const withNums = (t) => esc(t).replace(/\d[\d\s.,–-]*\d|\d/g, (m) => `<span class="n">${m}</span>`);

// ---------- Жижиг мэдэгдэл ----------
let toastTimer;
export const ui = {
  /** ms — тогтмол хугацаа; өгөөгүй бол текстийн уртаас хамаарна */
  toast(title, text, icon = '', ms = 0) {
    $('t-title').innerHTML = icon;
    $('t-title').append(tr(title));
    text = tr(text);
    $('t-text').textContent = text;
    const t = $('toast');
    t.classList.remove('hidden');
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(toastTimer);
    // Урт текстийг уншиж амжихуйц хугацаа
    toastTimer = setTimeout(() => t.classList.add('hidden'), ms || Math.min(9000, 3000 + text.length * 45));
  },
};

function floatText(html, x, y) {
  const d = document.createElement('div');
  d.className = 'float-text';
  d.innerHTML = html;
  d.style.left = x + 'px'; d.style.top = y + 'px';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1100);
}

function confetti(n = 70) {
  if (reduced()) return;
  const colors = ['#b3262d', '#0f3a68', '#d9a23a', '#f6f0e4'];
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.left = Math.random() * 100 + 'vw';
    c.style.background = colors[i % colors.length];
    c.style.animationDelay = Math.random() * 0.4 + 's';
    c.style.animationDuration = 1.8 + Math.random() * 1.2 + 's';
    c.style.setProperty('--dx', (Math.random() - 0.5) * 200 + 'px');
    c.style.setProperty('--r', Math.random() * 900 + 'deg');
    document.body.appendChild(c);
    setTimeout(() => c.remove(), 3600);
  }
}

// HTML доторх data-ic байрлалуудыг SVG дүрсээр дүүргэнэ
document.querySelectorAll('[data-ic]').forEach((el) => {
  const k = el.dataset.ic;
  el.insertAdjacentHTML('afterbegin', k === 'shagai' ? SHAGAI : UI[k]);
});

// ---------- Мэдээллийн картын бүтэц ----------
// Hero: тоо/он агуулсан эхний баримт (том тоогоор), байхгүй бол эхний баримт (ишлэл хэлбэрээр)
function pickHero(facts) {
  const k = facts.findIndex((f) => /\d{3,4}/.test(f.t));
  return k >= 0 ? k : 0;
}
function heroHTML(f) {
  const m = f.t.match(/(\d{3,4})(\s*(?:онд|он|оны))?/);
  const num = m ? `<div class="hero-num">${m[1]}${m[2] ? ` <small>${esc(m[2].trim())}</small>` : ''}</div>` : '';
  return `<div class="hero${m ? '' : ' quote'}">${num}<h3>${esc(f.h)}</h3><p>${esc(f.t)}</p></div>`;
}
function factHTML(f, kind, motif) {
  const ic = kind === 'row' ? `<span class="fact-ic">${motif}</span>` : '';
  return `<div class="fact ${kind}">${ic}<div><h3>${esc(f.h)}</h3><p>${withNums(f.t)}</p></div></div>`;
}

/** Аяллыг view-тэй холбоно. */
export function attachApp(view) {
  let current = 0;
  const card = $('card');
  const sheet = createSheet(card, { onSwipe: (d) => goTo(current + d, d) });
  // Толгой ба самбарын бодит өндрийг CSS-д дамжуулна (toast, 2D тайзны байрлал)
  const root = document.documentElement.style;
  // Дараагийн кадрт бичнэ: ажиглалтын дотор хэмжээ өөрчилбөл хөтөч «ResizeObserver loop» алдаа өгдөг
  const sizes = new ResizeObserver(() => requestAnimationFrame(() => {
    if (!$('hud').classList.contains('hidden')) root.setProperty('--hud-h', $('hud').getBoundingClientRect().height + 'px');
    root.setProperty('--card-h', card.classList.contains('hidden') ? '0px' : card.getBoundingClientRect().height + 'px');
  }));
  sizes.observe($('hud'));
  sizes.observe(card);
  const hasItems = view.totalItems > 0;
  if (!hasItems) document.body.classList.add('no-items');

  // Мобайлд өртөөний мөрийг самбарын доод хэсэгт (эрхий хуруунд ойр) шилжүүлнэ
  const mq = matchMedia('(max-width: 760px)');
  const placeProgress = () => {
    const p = $('progress');
    if (mq.matches) card.insertBefore(p, card.querySelector('.card-foot'));
    else $('hud').insertBefore(p, $('hud').querySelector('.hud-right'));
  };
  mq.addEventListener('change', () => { placeProgress(); renderProgress(); sheet.apply(); });
  placeProgress();

  // 2D: тайзыг хажуу тийш шудрахад өртөө солигдоно (3D-д чирэх нь камер эргүүлнэ)
  if (view.mode === '2d') {
    let sx = 0, sy = 0, st = 0;
    $('stage2d').addEventListener('pointerdown', (e) => { sx = e.clientX; sy = e.clientY; st = performance.now(); });
    $('stage2d').addEventListener('pointerup', (e) => {
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && performance.now() - st < 700) goTo(current + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    });
  }

  // ---------- Тоолуур ----------
  function renderCounters(shagaiShown = done.size) {
    $('shagai-count').innerHTML = `${SHAGAI}<span class="cnt"><b>${shagaiShown}</b><span class="of">/${stations.length}</span></span>`;
    $('shagai-count').setAttribute('aria-label', fmt('Шагай: {a} / {b}', { a: shagaiShown, b: stations.length }));
    if (hasItems) $('found-total').innerHTML = `${UI.star}<span class="cnt"><b>${found.size}</b>/${view.totalItems}</span>`;
  }
  function renderFound() {
    renderCounters();
    if (!hasItems) return;
    const keys = view.stationItemKeys(current);
    const n = keys.filter((k) => found.has(k)).length;
    $('c-found').innerHTML = `${UI.star}<span>${tr('Нээлт')} <b>${n}/${keys.length}</b>${n === keys.length ? ' · ' + tr('бүгдийг нээлээ') : ''}</span>`;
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
      setTimeout(() => { ui.toast('Гайхалтай!', 'Энэ өртөөний бүх нууцыг нээлээ!', UI.star); sfx.playReward(); confetti(30); }, 900);
    }
  }

  // ---------- Шилжилт ----------
  let pending = null; // явж буй View Transition: DOM нь дараагийн кадрт солигдоно
  function goTo(i, dir) {
    const next = (i + stations.length) % stations.length;
    const d = dir ?? Math.sign(next - current || 1);
    current = next; // шууд шинэчилнэ: сумыг хурдан дарахад нэг ч даралт алдагдахгүй
    const swap = () => {
      closeMap();
      visited.add(stations[current].id); saveVisited(); saveLast(stations[current].id);
      $('inside').classList.add('hidden');
      document.body.classList.remove('in-ger');
      card.classList.remove('hidden');
      view.goTo(current);
      renderCard();
      renderProgress();
    };
    // Өртөө солигдоход зөөлөн шилжилт (View Transitions API)
    if (document.startViewTransition && !reduced() && !card.classList.contains('hidden')) {
      root.setProperty('--vt-dir', String(d));
      const vt = (pending = document.startViewTransition(swap));
      const end = () => { if (pending === vt) pending = null; };
      vt.updateCallbackDone.then(end, end);
      vt.ready.catch(() => {}); // шинэ шилжилт өмнөхийг таслахад хэвийн
      vt.finished.catch(() => {});
    } else swap();
  }

  // ---------- Тойм зураг ----------
  const map = createMap({
    state: () => ({ current, done, visited, acts }),
    onPick: (i) => goTo(i, Math.sign(i - current) || 1),
    onClose: () => leaveMap(),
  });
  map.bind();
  function showMap() {
    if (pending) { pending.updateCallbackDone.then(showMap); return; } // өртөө солигдож дуустал хүлээнэ
    if (map.isOpen) { leaveMap(); return; }
    if (view.inside || !$('inside').classList.contains('hidden')) exitGer(true);
    card.classList.add('hidden');
    document.body.classList.add('map-open');
    $('btn-map').setAttribute('aria-pressed', 'true');
    if (view.mode === '3d') {
      $('map').classList.add('flying'); // нисэж очтол тэмдгүүдийг нууна
      map.open(view.projectMap);
      view.overview(map.area, (arrived) => { $('map').classList.toggle('flying', !arrived); map.place(); });
    } else map.open();
    renderProgress();
  }
  function closeMap() {
    if (!map.isOpen) return;
    map.close();
    document.body.classList.remove('map-open');
    $('btn-map').setAttribute('aria-pressed', 'false');
  }
  /** Зургийг хаагаад байсан өртөө рүүгээ буцна */
  function leaveMap() { goTo(current, 1); $('btn-map').focus({ preventScroll: true }); }

  // ---------- Карт ----------
  function stepText(s) {
    return fmt('Өртөө {n}/{t}', { n: current + 1, t: stations.length }) + (done.has(s.id) ? ' · ' + tr('шагай авсан') : '');
  }

  function renderCard() {
    const s = stations[current];
    $('c-num').textContent = String(current + 1).padStart(2, '0');
    $('c-icon').innerHTML = STATION_ICONS[s.id];
    $('c-step').textContent = stepText(s);
    $('c-title').textContent = s.title;
    $('c-sub').textContent = s.subtitle;
    const tip = view.mode === '3d' ? (s.tip || tr('Объектууд дээр дарж үзээрэй.')) : '';
    $('c-tip').innerHTML = tip ? UI.tap : '';
    $('c-tip').append(tip);
    card.classList.remove('quiz-mode');

    // Түүх ярих дараалал: hero → хээ → (бичиг) → янз бүрийн хэлбэртэй баримтууд → Мэдэх үү?
    const parts = [];
    const hi = pickHero(s.facts);
    parts.push(heroHTML(s.facts[hi]));
    parts.push('<div class="rule" aria-hidden="true"></div>');
    if (s.script) {
      parts.push(`<div class="script-box"><span class="mongol-v" lang="mn-Mong">${esc(s.script.text)}</span><span class="script-label"><small>${tr('Босоо бичиг')}</small>${esc(s.script.label)}</span></div>`);
    }
    const rest = s.facts.filter((_, k) => k !== hi);
    const kinds = ['row', 'note', 'row', 'panel'];
    let ki = 0, mi = 0;
    for (let k = 0; k < rest.length; k++) {
      const a = rest[k], b = rest[k + 1];
      if (b && a.t.length < 90 && b.t.length < 90 && k % 3 === 1) {
        parts.push(`<div class="pair">${factHTML(a, '', '')}${factHTML(b, '', '')}</div>`);
        k++;
        continue;
      }
      const kind = kinds[ki++ % kinds.length];
      parts.push(factHTML(a, kind, MOTIFS[mi++ % MOTIFS.length]));
    }
    // Улирлын тэмдэглэл: өвөл Хоолны өртөөнд Цагаан сар (3D-д тайз нь харагдана)
    if (s.id === 'food' && env.season === 'winter') {
      parts.push(`<div class="fact panel season-note"><div><h3>${tr('Цагаан сар')}</h3><p>${tr('Цагаан сараар залуу хүн ахмаддаа золгохдоо ахмадынхаа гарыг доороос нь тосож барьдаг, цэнхэр хадаг барина. Ширээнд ул боов, ууц, цагаан идээ, ааруул, бууз засна. Ул боовыг сондгой давхраар өрнө: ихэвчлэн 5, ахмад настай айлд 7 эсвэл 9.')}</p></div></div>`);
    }
    if (s.id === 'home') parts.splice(1, 0, `<button class="btn btn-primary enter-ger">${UI.enter}${tr('Гэрт орох')}</button>`);
    if (s.dyk) parts.push(`<div class="dyk"><span class="dyk-orn">${ULZII}</span><h3>${tr('Мэдэх үү?')}</h3><p>${withNums(s.dyk)}</p></div>`);

    const body = $('c-body');
    body.innerHTML = parts.join('');
    body.querySelector('.enter-ger')?.addEventListener('click', enterGer);
    [...body.children].forEach((el, k) => { el.classList.add('fx'); el.style.setProperty('--i', k); });
    body.scrollTop = 0;
    const sb = body.querySelector('.script-box');
    if (sb && document.fonts && !document.fonts.check('40px "Noto Sans Mongolian"', s.script.text)) {
      sb.classList.add('skeleton');
      document.fonts.load('40px "Noto Sans Mongolian"', s.script.text).finally(() => sb.classList.remove('skeleton'));
    }
    $('quiz-btn').innerHTML = UI.target;
    $('quiz-btn').append(tr(done.has(s.id) ? 'Дахин сорих' : 'Сорил өгөх'));
    $('quiz-btn').classList.remove('hidden');
    renderAct(s.id);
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
  const KEYS = isEN ? ['A', 'B', 'C', 'D'] : ['А', 'Б', 'В', 'Г'];
  // Урамшуулах үгс — буруу хариултад шийтгэл биш, суралцах мөч
  const NEAR = ['Ойрхон байлаа!', 'Шинэ зүйл сурлаа!', 'Одоо мэдэх боллоо!'].map(tr);

  function startQuiz() {
    const s = stations[current];
    let qi = 0, mistakes = 0;
    const results = [];
    const body = $('c-body');
    $('quiz-btn').classList.add('hidden');
    card.classList.add('quiz-mode');
    sheet.fit();

    const dots = () => `<div class="quiz-dots" aria-hidden="true">${s.quiz.map((_, k) => `<i class="${k < results.length ? (results[k] ? 'ok' : 'miss') : k === qi ? 'on' : ''}"></i>`).join('')}</div>`;

    const showQ = () => {
      const q = s.quiz[qi];
      body.innerHTML = `${dots()}<div class="quiz-n">${fmt('Асуулт {n} / {t}', { n: qi + 1, t: s.quiz.length })}</div><div class="quiz-q"></div><div class="answers" role="group"></div>`;
      body.querySelector('.quiz-q').textContent = q.q;
      const box = body.querySelector('.answers');
      box.setAttribute('aria-label', q.q);
      shuffle(q.a.map((txt, k) => ({ txt, ok: k === 0 }))).forEach((o, k) => {
        const b = document.createElement('button');
        b.className = 'answer fx';
        b.style.setProperty('--i', k);
        b.innerHTML = `<span class="key">${KEYS[k]}</span><span class="txt"></span><span class="mark"></span>`;
        b.querySelector('.txt').textContent = o.txt;
        b.dataset.ok = o.ok ? '1' : '';
        b.onclick = () => answer(o, b, box, q);
        box.appendChild(b);
      });
      body.scrollTop = 0;
      box.querySelector('.answer').focus({ preventScroll: true });
    };

    const answer = (o, b, box, q) => {
      box.classList.add('answered');
      box.querySelectorAll('.answer').forEach((x) => (x.disabled = true));
      const right = box.querySelector('[data-ok="1"]');
      right.classList.add('ok');
      right.querySelector('.mark').innerHTML = UI.check;
      results.push(o.ok);
      if (o.ok) sfx.playCorrect();
      else { b.classList.add('bad'); mistakes++; sfx.playWrong(); }
      body.querySelector('.quiz-dots').outerHTML = dots();
      const ex = document.createElement('div');
      ex.className = 'quiz-explain ' + (o.ok ? 'is-ok' : 'is-learn');
      ex.innerHTML = `<b>${o.ok ? UI.check + tr('Зөв!') : UI.book + NEAR[qi % NEAR.length]}</b>`;
      if (!o.ok) {
        const a = document.createElement('span');
        a.className = 'ans';
        a.textContent = fmt('Зөв хариулт: {a}', { a: q.a[0] });
        ex.appendChild(a);
      }
      const p = document.createElement('p');
      p.textContent = q.e;
      ex.appendChild(p);
      const last = qi === s.quiz.length - 1;
      const nx = document.createElement('button');
      nx.className = 'btn btn-primary next-q';
      nx.innerHTML = tr(last ? 'Дүнг харах' : 'Дараах') + UI.right;
      nx.onclick = () => { qi++; last ? finish() : showQ(); };
      ex.appendChild(nx);
      body.appendChild(ex);
      nx.focus({ preventScroll: true });
      ex.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    };

    const finish = () => {
      const ok = mistakes === 0;
      body.innerHTML = '';
      const r = document.createElement('div');
      r.className = 'quiz-result fx';
      const n = s.quiz.length - mistakes;
      if (ok) {
        const first = !done.has(s.id);
        done.add(s.id); saveDone();
        r.innerHTML = `<div class="big-ic">${SHAGAI}</div><h3>${tr(first ? 'Шагай таных боллоо!' : 'Дахиад л бүгд зөв!')}</h3><p>${fmt('{n}/{t} — та энэ өртөөний мэдлэгийг эзэмшлээ.', { n: s.quiz.length, t: s.quiz.length })}</p>`;
        if (first) flyShagai();
        else confetti(30);
      } else {
        r.innerHTML = `<div class="big-ic dim">${SHAGAI}</div><h3>${tr(n > 0 ? 'Бараг л болчихлоо!' : 'Эхлэл сайн байна!')}</h3><p>${fmt('{n}/{t} зөв. Шагай авахын тулд бүгдэд зөв хариулна — одоо та хариултуудыг нь мэдэж байгаа.', { n, t: s.quiz.length })}</p>`;
      }
      const row = document.createElement('div');
      row.className = 'result-btns';
      const mk = (cls, html, fn) => { const b = document.createElement('button'); b.className = cls; b.innerHTML = html; b.onclick = fn; row.appendChild(b); return b; };
      if (!ok) {
        mk('btn btn-primary', UI.retry + tr('Дахин оролдох'), startQuiz);
        mk('btn ghost', UI.book + tr('Мэдээлэл унших'), renderCard);
      } else {
        mk('btn ghost', UI.book + tr('Мэдээлэл'), renderCard);
        if (done.size < stations.length) {
          const nextUndone = stations.findIndex((x, k) => k > current && !done.has(x.id));
          const to = nextUndone >= 0 ? nextUndone : stations.findIndex((x) => !done.has(x.id));
          mk('btn btn-primary', tr('Дараагийн өртөө') + UI.right, () => goTo(to, 1));
        }
      }
      r.appendChild(row);
      body.appendChild(r);
      renderProgress();
      $('c-step').textContent = stepText(s);
      row.querySelector('.btn-primary, .btn')?.focus({ preventScroll: true });
    };
    showQ();
  }

  // Тоолуур дээр алтан оч цацарна (хөдөлгөөн багасгавал алгасна)
  function burst(el) {
    if (reduced()) return;
    const r = el.getBoundingClientRect(), x = r.left + 18, y = r.top + r.height / 2;
    const ring = document.createElement('i');
    ring.className = 'ring-burst';
    ring.style.left = x + 'px'; ring.style.top = y + 'px';
    document.body.appendChild(ring);
    setTimeout(() => ring.remove(), 800);
    for (let k = 0; k < 14; k++) {
      const p = document.createElement('i');
      p.className = 'spark';
      document.body.appendChild(p);
      const a = (k / 14) * Math.PI * 2 + Math.random() * 0.3, d = 34 + Math.random() * 30;
      p.animate([
        { transform: `translate(${x - 3}px, ${y - 3}px) scale(1)`, opacity: 1 },
        { transform: `translate(${x - 3 + Math.cos(a) * d}px, ${y - 3 + Math.sin(a) * d + 10}px) scale(.3)`, opacity: 0 },
      ], { duration: 600 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' }).onfinish = () => p.remove();
    }
  }

  // Шагай дэлгэцийн голоос эргэлдэж нисээд толгойн тоолуурт очиж сууна
  function flyShagai() {
    sfx.playReward();
    navigator.vibrate?.([24, 60, 40]);
    const target = $('shagai-count');
    renderCounters(done.size - 1);
    const land = () => {
      renderCounters();
      burst(target);
      target.classList.remove('bump'); void target.offsetWidth; target.classList.add('bump');
      sfx.playShagai();
      navigator.vibrate?.(30);
      if (done.size === stations.length) setTimeout(showCert, 700);
    };
    if (reduced()) { land(); return; }
    confetti(50);
    const el = document.createElement('div');
    el.className = 'fly-shagai';
    el.innerHTML = SHAGAI;
    const glow = document.createElement('div');
    glow.className = 'fly-glow';
    const label = document.createElement('div');
    label.className = 'fly-label';
    label.textContent = tr('Шагай цуглууллаа!');
    document.body.append(glow, el, label);
    const cx = innerWidth / 2 - 60, cy = innerHeight * 0.45 - 60;
    const r = target.getBoundingClientRect();
    const tx = r.left + 4 - 60 + 9, ty = r.top + r.height / 2 - 60;
    // Нумарсан зам: дэлгэц дотроо үлдэнэ
    const mx = cx + (tx - cx) * 0.55 - 30, my = Math.max(24, ty + (cy - ty) * 0.35);
    el.animate([
      { transform: `translate(${cx}px, ${cy + 60}px) scale(.2) rotate(-120deg)`, opacity: 0 },
      { transform: `translate(${cx}px, ${cy}px) scale(1.2) rotate(240deg)`, opacity: 1, offset: 0.28 },
      { transform: `translate(${cx}px, ${cy}px) scale(1) rotate(360deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${mx}px, ${my}px) scale(.55) rotate(560deg)`, opacity: 1, offset: 0.8 },
      { transform: `translate(${tx}px, ${ty}px) scale(.15) rotate(720deg)`, opacity: 1 },
    ], { duration: 1400, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' }).onfinish = () => {
      el.remove(); glow.remove(); label.remove();
      land();
    };
  }

  function renderProgress() {
    const p = $('progress');
    const track = document.createElement('div');
    track.className = 'track';
    stations.forEach((s, i) => {
      const d = document.createElement('button');
      const got = done.has(s.id), cur = i === current && !map.isOpen;
      d.className = 'slot' + (got ? ' got' : '') + (cur ? ' cur' : '');
      d.innerHTML = `<span>${got ? SHAGAI : i + 1}</span>`;
      d.setAttribute('aria-label', `${i + 1}. ${s.title}${got ? ' — ' + tr('шагай авсан') : ''}`);
      if (!isMobile()) d.dataset.tip = s.title;
      if (cur) d.setAttribute('aria-current', 'step');
      d.onclick = (e) => { e.stopPropagation(); if (i !== current || map.isOpen) goTo(i, Math.sign(i - current) || 1); };
      track.appendChild(d);
    });
    p.replaceChildren(track);
    // Гүйдэг мөрөнд одоогийн өртөөг харагдуулна
    const cur = p.querySelector('.cur');
    if (cur && p.scrollWidth > p.clientWidth) p.scrollTo({ left: cur.offsetLeft - p.clientWidth / 2 + cur.offsetWidth / 2, behavior: reduced() ? 'auto' : 'smooth' });
  }

  // ---------- Цэс ----------
  // Харилцах цонх бүр өөрийг нээсэн товчоо санана; хаахад фокус тэр рүү буцна
  const opener = {};
  function openOverlay(id, from) {
    const el = $(id);
    if (el.classList.contains('hidden')) opener[id] = from || document.activeElement;
    el.classList.remove('hidden');
  }
  function closeOverlay(id, refocus = true) {
    const el = $(id);
    if (el.classList.contains('hidden')) return;
    el.classList.add('hidden');
    const f = opener[id]; opener[id] = null;
    if (refocus && f?.isConnected && f.offsetParent !== null) f.focus({ preventScroll: true });
  }
  // Тохиргоо: графикийн чанар (зөвхөн 3D)
  const Q_LABELS = { auto: tr('Авто'), low: tr('Бага'), medium: tr('Дунд'), high: tr('Өндөр') };
  function renderSettings() {
    const q = view.quality;
    $('settings').classList.toggle('hidden', !q);
    if (!q) return;
    const seg = $('quality-seg');
    seg.innerHTML = '';
    for (const k of ['auto', 'low', 'medium', 'high']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(q.pref === k));
      b.textContent = Q_LABELS[k];
      b.onclick = () => { q.set(k); renderSettings(); };
      seg.appendChild(b);
    }
    q.onchange = () => { if (!$('settings').closest('.hidden')) renderSettings(); };
    const res = q.scale < 1 ? fmt(' ({p}% нягтрал)', { p: Math.round(q.scale * 100) }) : '';
    $('quality-note').textContent = q.pref === 'auto'
      ? (q.calibrating
        ? fmt('Таны төхөөрөмжийн хурдыг хэмжиж байна… Одоогоор «{q}»{r}.', { q: Q_LABELS[q.tier], r: res })
        : fmt('Таны төхөөрөмжид «{q}»{r} сонгогдсон. Гацвал автоматаар бууруулна.', { q: Q_LABELS[q.tier], r: res }))
      : tr('Бага: сүүдэргүй, хамгийн хурдан. Дунд: сүүдэртэй. Өндөр: сүүдэр, AO, bloom, нягт өвс.');
  }

  // ---------- Гар оролцоо (actions.js): өртөө бүрт 10–20 секундийн үйлдэл ----------
  const actions = createActions({ ui, confetti, hooks: { fx: (title) => view.actionFx?.(current, title), onDone: () => renderAct(stations[current].id) } });
  function renderAct(id) {
    const b = $('act-btn');
    b.hidden = !actions.has(id);
    b.classList.toggle('done', actions.isDone(id));
    b.setAttribute('aria-label', fmt('Оролцох: {a}', { a: actions.label(id) }));
    b.dataset.tip = actions.label(id) || '';
  }
  $('act-btn').onclick = (e) => actions.open(stations[current].id, e.currentTarget);

  // ---------- Цаг, улирал, цаг агаар (2-р үе шат B) ----------
  // Анхдагч нь Улаанбаатарын бодит цаг, огноо. Сонголт зөвхөн энэ удаад хүчинтэй.
  let env = resolveEnv();
  const html = document.documentElement;
  function pushEnv(instant = false) {
    env = resolveEnv();
    Object.assign(html.dataset, { season: env.season, phase: env.phase, weather: env.weather });
    html.style.setProperty('--sun-el', env.sun.elevation.toFixed(1));
    view.setEnv?.(env, instant);
    sfx.ambience.set(env);
    if (!$('prefs').classList.contains('hidden')) renderEnv();
  }
  let envTimer = 0;
  const pushSoon = () => { clearTimeout(envTimer); envTimer = setTimeout(pushEnv, 160); };
  // Бодит цагийн горимд 30 секунд тутам (atmos нь бага өөрчлөлтийг алгасна)
  setInterval(() => { if (envPref.time === 'real' || envPref.season === 'auto') pushEnv(); }, 30000);
  function segment(el, items, current, onPick) {
    const had = el.contains(document.activeElement);
    el.innerHTML = '';
    for (const [k, label] of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(current === k));
      b.textContent = label;
      b.onclick = () => onPick(k);
      el.appendChild(b);
    }
    if (had) el.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
  }
  function renderEnv() {
    const range = $('env-time');
    if (document.activeElement !== range) range.value = String(Math.round(env.hour * 4) / 4 % 24);
    range.setAttribute('aria-valuetext', fmtHour(env.hour));
    $('env-time-out').textContent = `${fmtHour(env.hour)} · ${PHASE_NAMES[env.phase]}`;
    $('env-real').setAttribute('aria-pressed', String(envPref.time === 'real'));
    segment($('season-seg'), [['auto', tr('Авто')], ...SEASONS.map((k) => [k, SEASON_NAMES[k]])], envPref.season, (k) => {
      envPref.season = k;
      if (envPref.weather !== 'auto' && !SEASON_WEATHER[resolveEnv().season].includes(envPref.weather)) envPref.weather = 'auto';
      pushEnv(); renderEnv();
    });
    segment($('weather-seg'), [['auto', tr('Авто')], ...SEASON_WEATHER[env.season].map((k) => [k, WEATHER_NAMES[k]])], envPref.weather, (k) => {
      envPref.weather = k; pushEnv(); renderEnv();
    });
    const real = envPref.time === 'real' && envPref.season === 'auto';
    $('env-note').textContent = real
      ? fmt('Улаанбаатарын одоогийн цаг: {s}, {w}. Өөр цаг, улиралд өөр нууц ✦ нээгдэнэ.', { s: SEASON_NAMES[env.season].toLowerCase(), w: WEATHER_NAMES[env.weather].toLowerCase() })
      : fmt('{s}, {w}. «Одоо» дарвал бодит цаг руу буцна. Өөр цаг, улиралд өөр нууц ✦ нээгдэнэ.', { s: SEASON_NAMES[env.season], w: WEATHER_NAMES[env.weather].toLowerCase() });
  }
  // input ба change хоёуланг сонсоно (зарим браузер, туслах технологи зөвхөн change илгээдэг)
  const onTime = (e) => {
    envPref.time = +e.target.value;
    env = resolveEnv();
    $('env-time-out').textContent = `${fmtHour(env.hour)} · ${PHASE_NAMES[env.phase]}`;
    e.target.setAttribute('aria-valuetext', fmtHour(env.hour));
    $('env-real').setAttribute('aria-pressed', 'false');
    if (e.type === 'change') pushEnv(); else pushSoon();
  };
  $('env-time').addEventListener('input', onTime);
  $('env-time').addEventListener('change', onTime);
  $('env-real').onclick = () => { envPref.time = 'real'; envPref.season = 'auto'; envPref.weather = 'auto'; pushEnv(); renderEnv(); };
  pushEnv(); // 3D нь үүсэхдээ аль хэдийн тохируулсан (atmos ижил нөхцлийг алгасна)

  function openMenu(from) {
    const l = $('menu-list');
    l.innerHTML = '';
    const row = (html, onclick) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.className = 'm-row'; b.innerHTML = html; b.onclick = onclick;
      li.appendChild(b); l.appendChild(li);
      return b;
    };
    stations.forEach((s, i) => {
      const got = done.has(s.id), act = acts.has(s.id), cur = i === current;
      const b = row(`<span class="m-n" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="m-ic" aria-hidden="true">${STATION_ICONS[s.id]}</span><span class="m-t"></span><span class="m-marks" aria-hidden="true">${act ? `<span class="m-act" title="${tr('оролцоо хийсэн')}">${UI.tap}<i>${UI.check}</i></span>` : ''}${got ? `<span class="m-ok" title="${tr('шагай авсан')}">${SHAGAI}</span>` : ''}</span>`, () => { closeOverlay('menu', false); goTo(i, Math.sign(i - current) || 1); });
      b.querySelector('.m-t').textContent = s.title;
      if (cur) { b.classList.add('cur'); b.setAttribute('aria-current', 'step'); b.querySelector('.m-t').insertAdjacentHTML('beforeend', `<small>${tr('Та энд байна')}</small>`); }
      const notes = [got && tr('шагай авсан'), act && tr('оролцоо хийсэн')].filter(Boolean);
      b.insertAdjacentHTML('beforeend', `<span class="sr-only">${notes.map((t) => ', ' + t).join('')}</span>`);
    });
    if (done.size === stations.length) row(`<span class="m-n">${UI.medal}</span><span class="m-t m-wide">${tr('Миний гэрчилгээ')}</span>`, () => { closeOverlay('menu', false); showCert(); });
    openOverlay('menu', from);
    const cur = l.querySelector('.cur');
    cur.focus({ preventScroll: true });
    cur.scrollIntoView({ block: 'nearest' });
  }

  // ---------- Гэрийн дотор (E): 3D-д тусдаа тайз, 2D-д дээрээс харсан план ----------
  const PLAN = () => {
    const L = (k) => esc(tr(k));
    // Хойд зүг дээш: хоймор дээр, хаалга доор (урагшаа), баруун тал зүүн гар талд
    return `<svg viewBox="-130 -134 260 278" role="img" aria-label="${L('Гэрийн дотор')}">
      <circle r="110" fill="#efe6d2" stroke="#8a5530" stroke-width="4"/>
      <circle r="110" fill="none" stroke="#c9b48a" stroke-width="10" stroke-dasharray="3 5" opacity=".6"/>
      <rect x="-58" y="-104" width="52" height="24" rx="3" fill="#a8322a"/><rect x="6" y="-104" width="52" height="24" rx="3" fill="#a8322a"/>
      <text y="-66" text-anchor="middle" class="pl-t">${L('Хоймор')}</text>
      <circle cx="-12" cy="-20" r="5" fill="#c4602c"/><circle cx="12" cy="-20" r="5" fill="#c4602c"/>
      <text y="-30" text-anchor="middle" class="pl-s">${L('Багана')}</text>
      <rect x="-20" y="-8" width="40" height="32" rx="3" fill="#2b2825"/><text y="12" text-anchor="middle" class="pl-s pl-out">${L('Зуух')}</text>
      <rect x="-104" y="-50" width="26" height="70" rx="3" fill="#b5432e" transform="rotate(8 -91 -15)"/><rect x="78" y="-50" width="26" height="70" rx="3" fill="#b5432e" transform="rotate(-8 91 -15)"/>
      <text x="-44" y="44" text-anchor="middle" class="pl-t">${L('Баруун тал')}</text><text x="-44" y="59" text-anchor="middle" class="pl-s">${L('эрэгтэй тал')}</text>
      <text x="44" y="44" text-anchor="middle" class="pl-t">${L('Зүүн тал')}</text><text x="44" y="59" text-anchor="middle" class="pl-s">${L('эмэгтэй тал')}</text>
      <rect x="-22" y="104" width="44" height="10" fill="#c0622d"/><text y="132" text-anchor="middle" class="pl-t pl-out">${L('Хаалга (урд)')}</text>
      <path d="M-30 97A102 102 0 0 1 -98 28" fill="none" stroke="#2f5d8a" stroke-width="2.4" marker-end="url(#arr)"/>
      <defs><marker id="arr" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="#2f5d8a"/></marker></defs>
      <text x="0" y="90" text-anchor="middle" class="pl-s">${L('нар зөв')}</text>
      <text x="0" y="-119" text-anchor="middle" class="pl-s pl-out">${L('хойд')} ↑</text>
    </svg>`;
  };
  function enterGer() {
    const show = () => {
      $('inside').classList.remove('hidden');
      document.body.classList.add('in-ger');
      card.classList.add('hidden');
      $('inside-plan').hidden = view.mode === '3d';
      $('inside-tip').hidden = view.mode !== '3d';
      if (view.mode !== '3d') $('inside-plan').innerHTML = PLAN();
      $('inside-exit').focus({ preventScroll: true });
      sfx.playTap();
    };
    if (view.enterGer) { view.onInside = (on) => { if (on) show(); else { $('inside').classList.add('hidden'); document.body.classList.remove('in-ger'); card.classList.remove('hidden'); renderCard(); } }; view.enterGer(); }
    else { sfx.playDoor(); show(); }
  }
  function exitGer(instant = false) {
    if (view.exitGer && view.inside) { view.exitGer(instant); return; }
    $('inside').classList.add('hidden');
    document.body.classList.remove('in-ger');
    card.classList.remove('hidden');
    renderCard();
  }
  $('inside-exit').onclick = () => exitGer();

  // ---------- Тохиргоо (хэл, цаг/улирал, чанар, дуу, хөдөлгөөн) ----------
  function renderPrefs() {
    segment($('lang-seg'), [['mn', 'Монгол'], ['en', 'English']], LANG, (k) => { if (k !== LANG) setLang(k); });
    segment($('motion-seg'), [['auto', tr('Авто')], ['reduce', tr('Багасгах')], ['full', tr('Бүтэн')]], motionPref(), (k) => { setMotion(k); renderPrefs(); });
    segment($('sound-seg'), [['on', tr('Асаалттай')], ['off', tr('Унтраалттай')]], sfx.isMuted() ? 'off' : 'on', (k) => {
      if ((k === 'on') === sfx.isMuted()) toggleSound(k === 'on');
    });
  }
  function openPrefs(from) {
    closeOverlay('menu');
    renderPrefs();
    renderSettings();
    renderEnv();
    renderMixer();
    openOverlay('prefs', from);
    $('prefs').querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
  }
  const hooks = {};

  // ---------- Зургийн горим (E): UI нууж, цаг/улирал сонгоод PNG ил захидал ----------
  function renderPhotoBar() {
    const r = $('pb-time');
    if (document.activeElement !== r) r.value = String(Math.round(env.hour * 4) / 4 % 24);
    $('pb-time-out').textContent = fmtHour(env.hour);
    segment($('pb-season'), [['auto', tr('Авто')], ...SEASONS.map((k) => [k, SEASON_NAMES[k]])], envPref.season, (k) => { envPref.season = k; envPref.weather = 'auto'; pushEnv(); renderPhotoBar(); });
  }
  hooks.photo = (on) => {
    document.body.classList.toggle('photo-mode', on);
    $('photo-bar').classList.toggle('hidden', !on);
    if (on) { if (map.isOpen) goTo(current); closeOverlay('menu', false); renderPhotoBar(); $('pb-save').focus({ preventScroll: true }); ui.toast('Зургийн горим', view.mode === '3d' ? 'Чирж өнцгөө сонгоод «Ил захидал» дарна уу.' : 'Цаг, улирлаа сонгоод «Ил захидал» дарна уу.', UI.camera, 4000); } else $('toast').classList.add('hidden');
    view.relayout();
  };
  $('btn-photo').onclick = () => hooks.photo(true);
  $('prefs-photo').onclick = () => { closeOverlay('prefs', false); hooks.photo(true); };
  $('menu-photo').onclick = () => { closeOverlay('menu', false); hooks.photo(true); };
  $('menu-prefs').onclick = () => openPrefs($('btn-settings'));
  $('pb-exit').onclick = () => hooks.photo(false);
  const onPbTime = (e) => { envPref.time = +e.target.value; env = resolveEnv(); $('pb-time-out').textContent = fmtHour(env.hour); e.target.setAttribute('aria-valuetext', fmtHour(env.hour)); pushSoon(); };
  $('pb-time').addEventListener('input', onPbTime);
  $('pb-time').addEventListener('change', onPbTime);
  $('pb-save').onclick = async () => {
    const b = $('pb-save');
    b.disabled = true;
    try {
      $('toast').classList.add('hidden');
      const shot = view.snapshot ? await view.snapshot() : null;
      if (!shot) return;
      const where = view.inside ? tr('Гэрийн дотор') : stations[current].title;
      const when = `${SEASON_NAMES[env.season]}, ${fmtHour(env.hour)}`;
      const c = await drawPostcard(shot, { place: where, when, date: certDate() });
      const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
      const file = new File([blob], 'mongol-ayan-postcard.png', { type: 'image/png' });
      if (isMobile() && navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: tr('Монгол Аян') }); return; } catch (err) { if (err?.name === 'AbortError') return; } }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      ui.toast('Ил захидал', 'PNG хадгалагдлаа.', UI.check);
    } catch (err) {
      console.warn(err);
      ui.toast('Хадгалж чадсангүй', 'Дахин оролдоно уу.', UI.warn);
    } finally { b.disabled = false; }
  };

  // ---------- Төгсгөл ба гэрчилгээ ----------
  const certDate = () => { const d = new Date(); return isEN ? d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : `${d.getFullYear()} оны ${d.getMonth() + 1}-р сарын ${d.getDate()}`; };
  const certData = () => ({ name: $('cert-name').value, shagai: done.size, found: found.size, total: view.totalItems, date: certDate() });
  let certTimer;
  const redrawCert = () => { clearTimeout(certTimer); certTimer = setTimeout(() => drawCert($('cert-canvas'), certData()), 120); };
  async function showCert() {
    $('cert-name').value = loadName();
    $('cert-stats').textContent = fmt('{n} шагай', { n: done.size }) + (hasItems ? ' · ' + fmt('{a}/{b} нээлт', { a: found.size, b: view.totalItems }) : '') + ' · ' + tr('10 өртөө');
    $('fin-shagai').innerHTML = stations.map((_, i) => SHAGAI.replace('class="st-ic', `style="--i:${i}" class="st-ic`)).join('');
    $('cert-reset').classList.remove('confirm');
    $('cert-reset').textContent = tr('Шинээр эхлэх');
    openOverlay('cert');
    sfx.playReward();
    confetti(80);
    $('cert-preview').classList.add('skeleton');
    await ensureCertFonts();
    drawCert($('cert-canvas'), certData());
    $('cert-preview').classList.remove('skeleton');
    $('cert-name').focus({ preventScroll: true });
  }
  const certBlob = () => new Promise((res) => { drawCert($('cert-canvas'), certData()); $('cert-canvas').toBlob(res, 'image/png'); });
  $('cert-png').onclick = async () => {
    const blob = await certBlob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'mongol-ayan-gerchilgee.png';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  $('cert-share').onclick = async () => {
    const url = location.origin + location.pathname;
    const text = tr('Би Монгол Аяны 10 өртөөг туулж, 10 шагай цуглууллаа!');
    try {
      const file = new File([await certBlob()], 'mongol-ayan-gerchilgee.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: tr('Монгол Аян'), text });
      else if (navigator.share) await navigator.share({ title: tr('Монгол Аян'), text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); ui.toast('Хуулсан', 'Холбоос санах ойд хуулагдлаа — найздаа илгээгээрэй.', UI.check); }
    } catch (err) {
      if (err?.name !== 'AbortError') ui.toast('Хуваалцаж чадсангүй', 'PNG татаж аваад өөрөө илгээгээрэй.', UI.warn);
    }
  };

  // ---------- Товчнууд ----------
  view.syncStars(found);
  $('prev').onclick = () => goTo(current - 1, -1);
  $('next').onclick = () => goTo(current + 1, 1);
  $('quiz-btn').onclick = startQuiz;
  $('c-collapse').onclick = () => { sheet.toggle(); view.relayout(); };
  $('btn-menu').onclick = (e) => openMenu(e.currentTarget);
  $('btn-settings').onclick = (e) => openPrefs(e.currentTarget);
  $('prefs-close').onclick = () => closeOverlay('prefs');
  $('prefs').onclick = (e) => { if (e.target.id === 'prefs') closeOverlay('prefs'); };
  $('btn-map').onclick = showMap;
  $('menu-close').onclick = () => closeOverlay('menu');
  $('menu').onclick = (e) => { if (e.target.id === 'menu') closeOverlay('menu'); };
  // Дуу: нэг эх сурвалж (audio.js muted). Товч, Тохиргоо, мобайл цэс бүгд onMute-аар шинэчлэгдэнэ.
  const toggleSound = (on = sfx.isMuted()) => { sfx.unlock(); sfx.setMuted(!on); saveSoundOn(on); if (on) sfx.playTap(); };
  const syncSound = (off) => {
    document.querySelectorAll('.js-sound').forEach((b) => {
      const ic = b.querySelector('.snd-ic') || b;
      ic.innerHTML = off ? UI.soundOff : UI.soundOn;
      const lab = tr(off ? 'Дуу унтраалттай' : 'Дуу асаалттай');
      if (!b.querySelector('.snd-l')) b.setAttribute('aria-label', tr('Дуу'));
      b.setAttribute('aria-pressed', String(!off));
      b.dataset.tip = lab;
      b.classList.toggle('is-off', off);
      const l = b.querySelector('.snd-l'); if (l) l.textContent = lab;
    });
    if (!$('prefs').classList.contains('hidden')) renderPrefs();
  };
  document.querySelectorAll('.js-sound').forEach((b) => (b.onclick = () => toggleSound()));
  sfx.setMuted(!loadSoundOn());
  sfx.onMute(syncSound);
  // Анхны даралт/товчлуураар дуу эхэлнэ (хөтчийн autoplay дүрэм). Товч бүрт зөөлөн модон «тог».
  const firstGesture = () => { sfx.unlock(); sfx.ambience.set(env); };
  addEventListener('pointerdown', firstGesture, { once: true, capture: true });
  addEventListener('keydown', firstGesture, { once: true, capture: true });
  document.addEventListener('pointerdown', (e) => { if (e.target.closest('.btn, .icon-btn, .slot, #menu-list button, .pin, .seg button')) sfx.playTap(); });
  // Миксер (Тохиргоо → Дуу)
  const MIX = [['master', 'Ерөнхий'], ['amb', 'Орчин'], ['sfx', 'Эффект'], ['ui', 'Товч']].map(([k, l]) => [k, tr(l)]);
  function renderMixer() {
    const box = $('mixer');
    if (!box || box.childElementCount) return;
    const m = sfx.getMix();
    for (const [k, label] of MIX) {
      const id = 'mix-' + k;
      const row = document.createElement('div');
      row.className = 'mix-row';
      row.innerHTML = `<label for="${id}">${label}</label><input type="range" id="${id}" min="0" max="1" step="0.05" value="${m[k]}"><output for="${id}">${Math.round(m[k] * 100)}</output>`;
      const inp = row.querySelector('input'), out = row.querySelector('output');
      inp.oninput = () => { sfx.setMix(k, +inp.value); out.textContent = Math.round(+inp.value * 100); };
      inp.onchange = () => { if (k === 'ui') sfx.playTap(); else if (k === 'sfx') sfx.playShagai(); };
      box.appendChild(row);
    }
  }
  $('cert-name').oninput = (e) => { saveName(e.target.value); redrawCert(); };
  $('cert-close').onclick = () => closeOverlay('cert');
  $('cert').addEventListener('click', (e) => { if (e.target.id === 'cert') closeOverlay('cert'); });
  // Шинээр эхлэх: confirm() биш, хоёр дахь даралтаар баталгаажуулна
  $('cert-reset').onclick = (e) => {
    const b = e.currentTarget;
    if (!b.classList.contains('confirm')) { b.classList.add('confirm'); b.textContent = tr('Бүх шагай устна — дахин дарж батална'); return; }
    done.clear(); saveDone();
    found.clear(); saveFound(); view.syncStars(found);
    acts.clear(); saveActs();
    visited.clear(); saveVisited();
    closeOverlay('cert');
    goTo(0);
  };
  // Фокусын урхи: харилцах цонх нээлттэй үед Tab цонхон дотроо эргэлдэнэ (Safari-д ч товч бүрд хүрнэ)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const dlg = [...document.querySelectorAll('[role=dialog]:not(.hidden)')].at(-1);
    if (!dlg) return;
    const all = [...dlg.querySelectorAll('button, input, a[href], [tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent !== null);
    if (!all.length) return;
    e.preventDefault();
    const at = all.indexOf(document.activeElement);
    all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
  });
  // Товчлуурын shortcut: ← → өртөө, Q сорил, M тойм, S тохиргоо, P зургийн горим, Esc хаах
  addEventListener('keydown', (e) => {
    const open = (id) => !$(id).classList.contains('hidden');
    if (e.key === 'Escape') {
      if (open('cert')) closeOverlay('cert');
      else if (open('prefs')) closeOverlay('prefs');
      else if (open('menu')) closeOverlay('menu');
      else if (map.isOpen) leaveMap();
      else if (open('inside')) exitGer();
      else if (document.body.classList.contains('photo-mode')) hooks.photo?.(false);
      return;
    }
    const overlayOpen = ['menu', 'cert', 'prefs', 'act'].some(open);
    if (!$('intro').classList.contains('hidden') || overlayOpen || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.type === 'range') return;
    const k = e.key.toLowerCase();
    if (e.key === 'ArrowRight') goTo(current + 1, 1);
    else if (e.key === 'ArrowLeft') goTo(current - 1, -1);
    else if (k === 'q' && !card.classList.contains('quiz-mode') && !card.classList.contains('hidden')) startQuiz();
    else if (k === 'm') showMap();
    else if (k === 's') openPrefs();
    else if (k === 'p') hooks.photo?.(!document.body.classList.contains('photo-mode'));
  });

  renderCounters();
  return {
    start() {
      sfx.playClick();
      $('hud').classList.remove('hidden');
      view.start();
      goTo(Math.max(0, stations.findIndex((s) => s.id === loadLast())));
    },
    // 3D-ээс ирэх үйлдлүүд
    onStation(i) { if (map.isOpen || i !== current) goTo(i, Math.sign(i - current) || 1); },
    onItem(inf, owner, ev) {
      if (inf.key === 'Монгол гэр' && view.enterGer && !view.inside) { discover(owner, ev); inf.onClick?.(); enterGer(); return; }
      if (inf.text !== '...') ui.toast(inf.title, inf.text);
      inf.onClick?.();
      discover(owner, ev);
    },
  };
}
