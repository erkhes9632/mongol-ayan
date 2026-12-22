// Сорил: 3 асуулт, тайлбар, дүн. Бүгд зөв бол шагай өгнө.
import { stations } from '../content.js';
import { done, saveDone } from '../store.js';
import * as sfx from '../audio.js';
import { UI, SHAGAI } from '../icons.js';
import { tr, fmt, isEN } from '../i18n.js';
import { reduced } from '../motion.js';
import { $ } from './dom.js';
import { ui, confetti, flyShagai } from './effects.js';

// Хариултуудыг холих (эхнийх нь зөв гэж content.js-д бичсэн)
const shuffle = (arr) => {
  const r = arr.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};
const KEYS = isEN ? ['A', 'B', 'C', 'D'] : ['ui.a', 'ui.b', 'ui.c', 'ui.d'];
// Урамшуулах үгс — буруу хариултад шийтгэл биш, суралцах мөч
const NEAR = ['ui.soClose', 'ui.youLearnedSomethingNew', 'ui.nowYouKnow'].map(tr);

export function setupQuiz(app) {
  app.startQuiz = () => {
    const s = stations[app.current];
    let qi = 0,
      mistakes = 0;
    const results = [];
    const body = $('c-body');
    $('quiz-btn').classList.add('hidden');
    app.stopReading();
    ui.hideToast();
    app.card.classList.add('quiz-mode');
    app.sheet.fit();

    const dots = () =>
      `<div class="quiz-dots" aria-hidden="true">${s.quiz.map((_, k) => `<i class="${k < results.length ? (results[k] ? 'ok' : 'miss') : k === qi ? 'on' : ''}"></i>`).join('')}</div>`;

    const showQ = () => {
      const q = s.quiz[qi];
      body.innerHTML = `${dots()}<div class="quiz-n">${fmt('ui.questionNT', { n: qi + 1, t: s.quiz.length })}</div><div class="quiz-q"></div><div class="answers" role="group"></div>`;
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
      else {
        b.classList.add('bad');
        mistakes++;
        sfx.playWrong();
      }
      body.querySelector('.quiz-dots').outerHTML = dots();
      const ex = document.createElement('div');
      ex.className = 'quiz-explain ' + (o.ok ? 'is-ok' : 'is-learn');
      ex.innerHTML = `<b>${o.ok ? UI.check + tr('ui.correct') : UI.book + NEAR[qi % NEAR.length]}</b>`;
      if (!o.ok) {
        const a = document.createElement('span');
        a.className = 'ans';
        a.textContent = fmt('ui.correctAnswerA', { a: q.a[0] });
        ex.appendChild(a);
      }
      const p = document.createElement('p');
      p.textContent = q.e;
      ex.appendChild(p);
      const last = qi === s.quiz.length - 1;
      const nx = document.createElement('button');
      nx.className = 'btn btn-primary next-q';
      nx.innerHTML = tr(last ? 'ui.seeResults' : 'ui.next') + UI.right;
      nx.onclick = () => {
        qi++;
        last ? finish() : showQ();
      };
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
        done.add(s.id);
        saveDone();
        app.track();
        r.innerHTML = `<div class="big-ic">${SHAGAI}</div><h3>${tr(first ? 'ui.theShagaiIsYours' : 'ui.allCorrectAgain')}</h3><p>${fmt('ui.nTYouHaveMastered', { n: s.quiz.length, t: s.quiz.length })}</p>`;
        if (first) {
          sfx.playReward();
          app.renderCounters(done.size - 1);
          flyShagai($('shagai-count'), () => {
            app.renderCounters();
            if (done.size === stations.length) setTimeout(app.showCert, 700);
          });
        } else confetti(30);
      } else {
        r.innerHTML = `<div class="big-ic dim">${SHAGAI}</div><h3>${tr(n > 0 ? 'ui.almostThere' : 'ui.aGoodStart')}</h3><p>${fmt('ui.nTCorrectAnswerAll', { n, t: s.quiz.length })}</p>`;
      }
      const row = document.createElement('div');
      row.className = 'result-btns';
      const mk = (cls, html, fn) => {
        const b = document.createElement('button');
        b.className = cls;
        b.innerHTML = html;
        b.onclick = fn;
        row.appendChild(b);
        return b;
      };
      if (!ok) {
        mk('btn btn-primary', UI.retry + tr('ui.tryAgain'), app.startQuiz);
        mk('btn ghost', UI.book + tr('ui.readTheInfo'), app.renderCard);
      } else {
        mk('btn ghost', UI.book + tr('ui.info'), app.renderCard);
        if (done.size < stations.length) {
          const nextUndone = stations.findIndex((x, k) => k > app.current && !done.has(x.id));
          const to = nextUndone >= 0 ? nextUndone : stations.findIndex((x) => !done.has(x.id));
          mk('btn btn-primary', tr('ui.nextStation') + UI.right, () => app.goTo(to, 1));
        }
      }
      r.appendChild(row);
      body.appendChild(r);
      app.renderProgress();
      $('c-step').textContent = app.stepText(s);
      row.querySelector('.btn-primary, .btn')?.focus({ preventScroll: true });
    };
    showQ();
  };
}
