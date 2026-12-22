// Гар оролцоо (2-р өртөө): зурсан морин хуур дээр аялгуу давтах.
// Хоёр утас (эр — бүдүүн, эм — нарийн) × хоёр гарын байрлал. Товшилт бүрд утас гэрэлтэж чичирнэ —
// дуу унтраалттай, эсвэл сонсголын бэрхшээлтэй хүн ч зөвхөн харж тоглоно.
// Дуу нь PLACEHOLDER synth (audio.js — bowNote). Утас богиносох тусам өндөр дуугарна: доод байрлал = өндөр ая.
import * as sfx from '../audio.js';
import { tr, fmt } from '../i18n.js';
import { reduced } from '../motion.js';

const LEN = 4; // аялгууны урт
const STRINGS = {
  er: { x: 134, w: 5, label: 'act.maleString' },
  em: { x: 166, w: 2.2, label: 'act.femaleString' },
};
const Y = { top: 100, bottom: 196 }; // гарын хоёр байрлал (viewBox нэгж)
const PADS = [
  { s: 'er', pos: 'top', hz: 147, name: 'act.upperPosition' },
  { s: 'er', pos: 'bottom', hz: 196, name: 'act.lowerPosition' },
  { s: 'em', pos: 'top', hz: 220, name: 'act.upperPosition' },
  { s: 'em', pos: 'bottom', hz: 294, name: 'act.lowerPosition' },
];

// Чавхдас: амарч байхад шулуун, .on үед CSS-ээр хажуу тийш чичирнэ
const string = (k) =>
  `<g class="kh-string kh-${k}"><path class="glow" d="M${STRINGS[k].x} 62V352"/><path class="core" stroke-width="${STRINGS[k].w}" d="M${STRINGS[k].x} 62V352"/></g>`;
const marker = (p, i) => `<g class="kh-mark" data-m="${i}"><circle cx="${STRINGS[p.s].x}" cy="${Y[p.pos]}" r="10"/></g>`;

const KHUUR = `<svg class="kh-svg" viewBox="0 0 300 400" aria-hidden="true">
  <path d="M100 232H200Q208 232 210 240L228 372Q229 384 217 384H83Q71 384 72 372L90 240Q92 232 100 232Z" fill="#7a3a1e"/>
  <path d="M106 244H194Q198 244 199 249L214 366Q214 371 209 371H91Q86 371 86 366L101 249Q102 244 106 244Z" fill="#e2c894"/>
  <path d="M112 292q8-14 16 0q-8 14-16 0zM172 292q8-14 16 0q-8 14-16 0z" fill="#5c2c16"/>
  <path d="M120 58H180V236H120Z" fill="#4a2413"/><path d="M126 58H174V236H126Z" fill="#5f3019"/>
  <path d="M120 60C116 40 122 20 144 10L148 2L156 9C176 12 198 24 206 36C210 43 204 50 196 48L176 45C178 52 180 56 180 60Z" fill="#4a2413"/>
  <path d="M120 60C114 42 116 22 134 12C128 26 128 42 132 60Z" fill="#26120a"/><circle cx="166" cy="25" r="2.6" fill="#f1d08a"/>
  <path d="M92 74H120M180 74H208" stroke="#4a2413" stroke-width="8" stroke-linecap="round"/><circle cx="90" cy="74" r="7" fill="#26120a"/><circle cx="210" cy="74" r="7" fill="#26120a"/>
  <rect x="122" y="336" width="56" height="7" rx="2" fill="#f1d08a"/>
  ${PADS.map(marker).join('')}
  ${string('er')}${string('em')}
</svg>`;

export function playMorinKhuur(stage, done, hooks) {
  stage.innerHTML = `<div class="kh">${KHUUR}${PADS.map((p, i) => `<button type="button" class="kh-pad kh-pad-${p.s} kh-${p.pos}" data-i="${i}"><b>${tr(STRINGS[p.s].label)}</b><small>${tr(p.name)}</small></button>`).join('')}</div>
    <div class="kh-seq" aria-hidden="true">${'<i></i>'.repeat(LEN)}</div>
    <p class="a-msg" aria-live="polite"></p>
    <button type="button" class="btn ghost kh-again">${tr('act.showAgain')}</button>`;
  const pads = [...stage.querySelectorAll('.kh-pad')],
    msg = stage.querySelector('.a-msg'),
    dots = [...stage.querySelectorAll('.kh-seq i')];
  const strings = { er: stage.querySelector('.kh-er'), em: stage.querySelector('.kh-em') };
  const seq = Array.from({ length: LEN }, () => Math.floor(Math.random() * PADS.length));
  const timers = new Set();
  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t);
      fn();
    }, ms);
    timers.add(t);
  };
  let pos = 0,
    busy = true;

  function pluck(i) {
    const p = PADS[i];
    sfx.bowNote(p.hz, 0.55);
    for (const el of [strings[p.s], pads[i], stage.querySelector(`[data-m="${i}"]`)]) {
      el.classList.remove('on');
      void el.getBoundingClientRect();
      el.classList.add('on');
      clearTimeout(el._off);
      el._off = setTimeout(() => el.classList.remove('on'), 460);
    }
  }
  const mark = (n) => dots.forEach((d, k) => d.classList.toggle('on', k < n));
  function demo() {
    timers.forEach(clearTimeout);
    timers.clear();
    busy = true;
    pos = 0;
    mark(0);
    msg.textContent = tr('act.watchClosely');
    const step = reduced() ? 900 : 700;
    seq.forEach((i, k) =>
      later(
        () => {
          pluck(i);
          mark(k + 1);
        },
        350 + k * step,
      ),
    );
    later(
      () => {
        busy = false;
        mark(0);
        msg.textContent = fmt('act.yourTurnNT', { n: 0, t: LEN });
      },
      350 + LEN * step,
    );
  }
  pads.forEach((b, i) =>
    b.addEventListener('click', () => {
      if (busy) return;
      pluck(i);
      if (i !== seq[pos]) {
        busy = true;
        msg.textContent = tr('act.thatWasAnotherStringWatch');
        sfx.playWrong();
        later(demo, 1100);
        return;
      }
      mark(++pos);
      msg.textContent = fmt('act.yourTurnNT', { n: pos, t: LEN });
      if (pos === LEN) {
        busy = true;
        later(() => done('act.youRepeatedTheMelodyExactly'), 500);
      }
    }),
  );
  stage.querySelector('.kh-again').addEventListener('click', demo);
  hooks.fx?.('act.morinKhuur');
  later(demo, 700);
  return () => {
    timers.forEach(clearTimeout);
    timers.clear();
  };
}
