// Өртөөний карт: баримтуудыг янз бүрийн хэлбэрээр дэс дараалан харуулна.
import { stations } from '../content.js';
import { done } from '../store.js';
import { STATION_ICONS, UI } from '../icons.js';
import { MOTIFS, ULZII } from '../ornaments.js';
import { tr, fmt } from '../i18n.js';
import { $, esc } from './dom.js';
import { linkTerms } from './glossary.js';

// Текст доторх тоо, онг тод харуулна
const withNums = (t) => esc(t).replace(/\d[\d\s.,–-]*\d|\d/g, (m) => `<span class="n">${m}</span>`);

// Hero: тоо/он агуулсан эхний баримт (том тоогоор), байхгүй бол эхний баримт (ишлэл хэлбэрээр)
function pickHero(facts) {
  const k = facts.findIndex((f) => /\d{3,4}/.test(f.t));
  return k >= 0 ? k : 0;
}
function heroHTML(f) {
  const m = f.t.match(/(\d{3,4})(\s*(?:онд|он|оны))?/);
  const num = m ? `<div class="hero-num">${m[1]}${m[2] ? ` <small>${esc(m[2].trim())}</small>` : ''}</div>` : '';
  return `<div class="hero${m ? '' : ' quote'}">${num}<div class="hero-top"><h3>${esc(f.h)}</h3></div><p>${esc(f.t)}</p></div>`;
}
function factHTML(f, kind, motif) {
  const ic = kind === 'row' ? `<span class="fact-ic">${motif}</span>` : '';
  return `<div class="fact ${kind}">${ic}<div><h3>${esc(f.h)}</h3><p>${withNums(f.t)}</p></div></div>`;
}

export function setupCard(app) {
  app.stepText = (s) => {
    return fmt('ui.stationNT', { n: app.current + 1, t: stations.length }) + (done.has(s.id) ? ' · ' + tr('ui.shagaiEarned2') : '');
  };

  app.renderCard = () => {
    const s = stations[app.current];
    $('c-num').textContent = String(app.current + 1).padStart(2, '0');
    $('c-icon').innerHTML = STATION_ICONS[s.id];
    $('c-step').textContent = app.stepText(s);
    $('c-title').textContent = s.title;
    $('c-sub').textContent = s.subtitle;
    const tip = app.view.mode === '3d' ? s.tip || tr('ui.tapTheObjectsToLearn') : '';
    $('c-tip').innerHTML = tip ? UI.tap : '';
    $('c-tip').append(tip);
    app.card.classList.remove('quiz-mode');

    // Түүх ярих дараалал: hero → хээ → (бичиг) → янз бүрийн хэлбэртэй баримтууд → Мэдэх үү?
    const parts = [];
    const hi = pickHero(s.facts);
    parts.push(heroHTML(s.facts[hi]));
    parts.push('<div class="rule" aria-hidden="true"></div>');
    if (s.script) {
      parts.push(
        `<div class="script-box"><span class="mongol-v" lang="mn-Mong">${esc(s.script.text)}</span><span class="script-label"><small>${tr('ui.verticalScript')}</small>${esc(s.script.label)}</span></div>`,
      );
    }
    const rest = s.facts.filter((_, k) => k !== hi);
    const kinds = ['row', 'note', 'row', 'panel'];
    let ki = 0,
      mi = 0;
    for (let k = 0; k < rest.length; k++) {
      const a = rest[k],
        b = rest[k + 1];
      if (b && a.t.length < 90 && b.t.length < 90 && k % 3 === 1) {
        parts.push(`<div class="pair">${factHTML(a, '', '')}${factHTML(b, '', '')}</div>`);
        k++;
        continue;
      }
      const kind = kinds[ki++ % kinds.length];
      parts.push(factHTML(a, kind, MOTIFS[mi++ % MOTIFS.length]));
    }
    // Улирлын тэмдэглэл: өвөл Хоолны өртөөнд Цагаан сар (3D-д тайз нь харагдана)
    if (s.id === 'food' && app.env.season === 'winter') {
      parts.push(
        `<div class="fact panel season-note"><div><h3>${tr('ui.tsagaanSar')}</h3><p>${tr('ui.atTsagaanSarInThe')}</p></div></div>`,
      );
    }
    if (s.id === 'home') parts.splice(1, 0, `<button class="btn btn-primary enter-ger">${UI.enter}${tr('ui.stepInsideTheGer')}</button>`);
    if (s.dyk)
      parts.push(`<div class="dyk"><span class="dyk-orn">${ULZII}</span><h3>${tr('ui.didYouKnow')}</h3><p>${withNums(s.dyk)}</p></div>`);

    const body = $('c-body');
    body.innerHTML = parts.join('');
    body.querySelector('.enter-ger')?.addEventListener('click', app.enterGer);
    linkTerms(body);
    app.addListen(body);
    [...body.children].forEach((el, k) => {
      el.classList.add('fx');
      el.style.setProperty('--i', k);
    });
    body.scrollTop = 0;
    const sb = body.querySelector('.script-box');
    if (sb && document.fonts && !document.fonts.check('40px "Noto Sans Mongolian"', s.script.text)) {
      sb.classList.add('skeleton');
      document.fonts.load('40px "Noto Sans Mongolian"', s.script.text).finally(() => sb.classList.remove('skeleton'));
    }
    $('quiz-btn').innerHTML = UI.target;
    $('quiz-btn').append(tr(done.has(s.id) ? 'ui.retake' : 'ui.takeQuiz'));
    $('quiz-btn').classList.remove('hidden');
    app.renderAct(s.id);
    app.sheet.show();
    app.renderFound();
    requestAnimationFrame(app.view.relayout);
  };
}
