// Өртөө бүрт нэг гар оролцоо (10–20 секунд): уншихаас гадна хийж үзэх.
// DOM дээр ажиллана — 3D болон 2D хоёуланд. 3D үзэгдэлд хариу өгөх бол hooks.fx(stationId, title) (scene3d).
import * as sfx from '../audio.js';
import { tr, fmt } from '../i18n.js';
import { linkTerms } from './glossary.js';
import { flagMarkup } from '../soyombo-draw.js';
import { ANIMAL_ICONS } from '../icons.js';
import { acts, saveActs } from '../store.js';
import { playMorinKhuur } from './khuur.js';

const $ = (id) => document.getElementById(id);
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// Кирилл → монгол бичиг (ойролцоо, үсэг үсгээр). Эгшгийн зохицол, далд эгшгийг тооцохгүй.
const MONG = {
  а: 'ᠠ',
  э: 'ᠡ',
  и: 'ᠢ',
  о: 'ᠣ',
  у: 'ᠤ',
  ө: 'ᠥ',
  ү: 'ᠦ',
  е: 'ᠶᠡ',
  ё: 'ᠶᠣ',
  ю: 'ᠶᠦ',
  я: 'ᠶᠠ',
  ы: 'ᠢ',
  й: 'ᠢ',
  б: 'ᠪ',
  в: 'ᠸ',
  г: 'ᠭ',
  д: 'ᠳ',
  ж: 'ᠵ',
  з: 'ᠵ',
  к: 'ᠺ',
  л: 'ᠯ',
  м: 'ᠮ',
  н: 'ᠨ',
  п: 'ᠫ',
  р: 'ᠷ',
  с: 'ᠰ',
  т: 'ᠲ',
  ф: 'ᠹ',
  х: 'ᠬ',
  ц: 'ᠴ',
  ч: 'ᠴ',
  ш: 'ᠱ',
  щ: 'ᠱ',
  ъ: '',
  ь: '',
};
const toMongol = (s) =>
  s
    .toLowerCase()
    .replace(/([аэиоуөү])\1/g, '$1')
    .split('')
    .map((c) => (c in MONG ? MONG[c] : c === ' ' ? ' ' : ''))
    .join('');

/** Өртөө бүрийн оролцоо: { title, hint, run(stage, done, hooks) } — done(msg) амжилттай дуусгана */
const ACTIONS = {
  symbols: {
    title: 'act.raiseTheNationalFlag',
    hint: 'act.pressAndHoldTheButton',
    run(stage, done) {
      stage.innerHTML = `<div class="a-pole"><div class="a-flag">${flagMarkup()}</div></div><button class="btn btn-primary a-hold">${tr('act.pressAndHold')}</button>`;
      const flag = stage.querySelector('.a-flag'),
        b = stage.querySelector('.a-hold');
      let p = 0,
        holding = false,
        last = 0;
      const flap = sfx.loopAt('flag', { x: 0, y: 0, z: 0 }, { vol: 0, ref: 50 }); // байрлалгүй мэт (ойр)
      const tick = (now) => {
        const dt = last ? (now - last) / 1000 : 0;
        last = now;
        p = Math.max(0, Math.min(1, p + (holding ? dt / 3.5 : -dt / 6)));
        flag.style.bottom = `${p * 78}%`;
        flap.setVol(0.25 + p * 0.6);
        if (p >= 1) {
          done('act.theFlagIsFlying');
          setTimeout(() => flap.stop(), 2500);
          return;
        }
        if (!stage.isConnected) {
          flap.stop();
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      const on = (v) => (e) => {
        e.preventDefault();
        holding = v;
      };
      b.addEventListener('pointerdown', on(true));
      b.addEventListener('pointerup', on(false));
      b.addEventListener('pointerleave', on(false));
      b.addEventListener('keydown', (e) => {
        if (e.key === ' ' || e.key === 'Enter') holding = true;
      });
      b.addEventListener('keyup', () => {
        holding = false;
      });
    },
  },
  music: {
    title: 'act.playTheMorinKhuur',
    hint: 'act.watchTheStringThatLights',
    run: playMorinKhuur,
  },
  home: {
    title: 'act.placeTheToono',
    hint: 'act.theToonoIsMovingPress',
    run(stage, done) {
      stage.innerHTML = `<svg class="a-ger" viewBox="0 0 200 120" aria-hidden="true"><path d="M22 112V82Q22 78 27 76Q60 58 88 53H112Q140 58 173 76Q178 78 178 82V112Z" fill="#e8e0cf" stroke="#3a3029" stroke-width="1.5"/><path d="M22 84H178M22 96H178" stroke="#3a3029" stroke-width="1" opacity=".5"/><path d="M27 76Q60 58 88 53H112Q140 58 173 76" fill="none" stroke="#c9bfa9" stroke-width="3"/><rect x="88" y="46" width="24" height="7" rx="3" fill="none" stroke="#8a5530" stroke-dasharray="3 2"/><rect x="92" y="88" width="16" height="24" fill="#8e4524"/></svg><div class="a-track"><span class="a-zone"></span><span class="a-toono"></span></div><button class="btn btn-primary a-go">${tr('act.lowerIt')}</button><p class="a-msg" aria-live="polite"></p>`;
      const t = stage.querySelector('.a-toono'),
        msg = stage.querySelector('.a-msg');
      const t0 = performance.now();
      let x = 0,
        tries = 3;
      const tick = (now) => {
        x = 0.5 + 0.5 * Math.sin(((now - t0) / 1000) * 2.4);
        t.style.left = `${x * 100}%`;
        stage.isConnected && requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      stage.querySelector('.a-go').addEventListener('click', () => {
        if (Math.abs(x - 0.5) < 0.07) {
          sfx.playCorrect();
          done('act.theToonoIsInPlace');
          return;
        }
        sfx.playWrong();
        msg.textContent =
          --tries > 0 ? fmt(x < 0.5 ? 'act.aLittleToTheLeft' : 'act.aLittleToTheRight', { n: tries }) : tr('act.letsTryAgain');
        if (tries <= 0) tries = 3;
      });
    },
  },
  clothes: {
    title: 'act.dressTheHerder',
    hint: 'act.chooseADeelABelt',
    run(stage, done) {
      const deels = ['#3b4a63', '#7a2e2a', '#2f5a50', '#6b4a8a', '#a07a34'],
        belts = ['#b8873a', '#c23b2a', '#2f6a9a', '#e0c060'],
        hats = ['act.loovuuz', 'act.toortsog', 'act.yuuden'];
      const st = { d: 0, b: 0, h: 0 },
        picked = new Set();
      const draw = () => `<svg viewBox="0 0 120 200" class="a-person" aria-hidden="true">
        <path d="M60 52C44 54 36 70 34 96L28 182H92L86 96C84 70 76 54 60 52Z" fill="${deels[st.d]}"/>
        <path d="M60 56C64 70 70 76 80 80" stroke="#f2e4c4" stroke-width="3" fill="none"/>
        <rect x="34" y="104" width="52" height="10" rx="3" fill="${belts[st.b]}"/>
        <rect x="40" y="182" width="16" height="12" rx="3" fill="#2e231b"/><rect x="64" y="182" width="16" height="12" rx="3" fill="#2e231b"/>
        <circle cx="60" cy="38" r="13" fill="#c89a72"/>
        ${st.h === 0 ? '<path d="M44 32Q60 6 76 32Z" fill="#3c4a5e"/><rect x="44" y="30" width="32" height="5" fill="#6b5640"/>' : st.h === 1 ? '<path d="M46 30Q60 10 74 30Z" fill="#7a2e2a"/><circle cx="60" cy="13" r="3" fill="#c9a24a"/>' : '<path d="M42 34Q60 0 78 34Q60 28 42 34Z" fill="#2f3a4f"/><circle cx="60" cy="8" r="3" fill="#c23b2a"/>'}
      </svg>`;
      const row = (k, list, label, sw) =>
        `<div class="a-row"><span>${tr(label)}</span>${list.map((v, i) => `<button class="a-sw${st[k] === i ? ' on' : ''}" data-k="${k}" data-i="${i}" ${sw ? `style="background:${v}" aria-label="${tr(label)} ${i + 1}"` : ''}>${sw ? '' : tr(v)}</button>`).join('')}</div>`;
      const render = () => {
        stage.innerHTML = `<div class="a-dress">${draw()}<div>${row('d', deels, 'act.deel', true)}${row('b', belts, 'act.belt', true)}${row('h', hats, 'act.hat', false)}</div></div>`;
        stage.querySelectorAll('.a-sw').forEach((b) =>
          b.addEventListener('click', () => {
            st[b.dataset.k] = +b.dataset.i;
            picked.add(b.dataset.k);
            sfx.playTap();
            render();
            if (picked.size === 3) setTimeout(() => done('act.aFinelyDressedHerder'), 500);
          }),
        );
      };
      render();
    },
  },
  animals: {
    title: 'act.theFiveKindsOfLivestock',
    hint: 'act.pickANameThenTap',
    run(stage, done) {
      const A = ['act.horse', 'act.cattle', 'act.camel', 'act.sheep', 'act.goat'].map((n) => [n, ANIMAL_ICONS[n]]);
      stage.innerHTML = `<div class="a-match"><div class="a-col">${shuffle([...A])
        .map(([n]) => `<button class="a-name" data-n="${n}">${tr(n)}</button>`)
        .join('')}</div><div class="a-col">${shuffle([...A])
        .map(([n, e], k) => `<button class="a-ico" data-n="${n}" aria-label="${tr('act.livestock')} ${k + 1}">${e}</button>`)
        .join('')}</div></div><p class="a-msg" aria-live="polite"></p>`;
      let sel = null,
        left = 5;
      stage.querySelectorAll('.a-name').forEach((b) =>
        b.addEventListener('click', () => {
          stage.querySelectorAll('.a-name').forEach((x) => x.classList.remove('on'));
          sel = b;
          b.classList.add('on');
          sfx.playTap();
        }),
      );
      stage.querySelectorAll('.a-ico').forEach((b) =>
        b.addEventListener('click', () => {
          if (!sel) {
            stage.querySelector('.a-msg').textContent = tr('act.pickANameFirst');
            return;
          }
          if (sel.dataset.n === b.dataset.n) {
            sel.disabled = b.disabled = true;
            sel.classList.add('ok');
            b.classList.add('ok');
            sfx.playCorrect();
            sel = null;
            if (--left === 0) done('act.youKnowAllFiveKinds');
          } else {
            sfx.playWrong();
            b.classList.add('no');
            setTimeout(() => b.classList.remove('no'), 400);
          }
        }),
      );
    },
  },
  food: {
    title: 'act.churnTheAirag',
    hint: 'act.churnFastWithThePaddle',
    run(stage, done) {
      stage.innerHTML = `<div class="a-churn"><div class="a-bag"><span class="a-stick"></span></div><div class="a-bar"><i></i></div></div><button class="btn btn-primary a-go">${tr('act.churn')}</button><p class="a-msg" aria-live="polite">${tr('act.tapToStart')}</p>`;
      const bar = stage.querySelector('.a-bar i'),
        stick = stage.querySelector('.a-stick'),
        msg = stage.querySelector('.a-msg');
      let n = 0,
        start = 0,
        timer = 0;
      stage.querySelector('.a-go').addEventListener('click', () => {
        if (!start) {
          start = performance.now();
          timer = setInterval(() => {
            const left = 12 - (performance.now() - start) / 1000;
            if (left <= 0) {
              clearInterval(timer);
              if (n < 30) {
                msg.textContent = fmt('act.nTimesTheAiragHasnt', { n });
                n = 0;
                start = 0;
                bar.style.width = '0';
              }
            } else if (n < 30) msg.textContent = fmt('act.nS', { n: Math.ceil(left) });
          }, 200);
        }
        n++;
        sfx.playTap();
        stick.classList.remove('down');
        void stick.offsetWidth;
        stick.classList.add('down');
        bar.style.width = `${Math.min(100, (n / 30) * 100)}%`;
        if (n >= 30) {
          clearInterval(timer);
          done('act.theAiragIsFrothyAnd');
        }
      });
      return () => clearInterval(timer);
    },
  },
  naadam: {
    title: 'act.surArchery',
    hint: 'act.theAimPointIsMoving',
    run(stage, done) {
      stage.innerHTML = `<div class="a-range"><div class="a-sur">${'<span></span>'.repeat(9)}</div><span class="a-aim"></span></div><button class="btn btn-primary a-go">${tr('act.shoot')}</button><p class="a-msg" aria-live="polite"></p>`;
      const aim = stage.querySelector('.a-aim'),
        msg = stage.querySelector('.a-msg');
      const t0 = performance.now();
      let x = 0,
        y = 0,
        arrows = 3,
        hits = 0;
      const tick = (now) => {
        const s = (now - t0) / 1000;
        x = 0.5 + 0.42 * Math.sin(s * 1.9);
        y = 0.5 + 0.35 * Math.sin(s * 2.7 + 1);
        aim.style.left = `${x * 100}%`;
        aim.style.top = `${y * 100}%`;
        stage.isConnected && requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
      stage.querySelector('.a-go').addEventListener('click', () => {
        if (arrows <= 0) return;
        arrows--;
        const hit = Math.abs(x - 0.5) < 0.2 && Math.abs(y - 0.62) < 0.12;
        sfx.playBow();
        if (hit) {
          hits++;
          setTimeout(sfx.playCorrect, 450);
          msg.textContent = tr('act.uukhaiAHit');
        } else {
          sfx.playWrong();
          msg.textContent = tr('act.missed');
        }
        if (arrows === 0)
          setTimeout(
            () =>
              hits > 0
                ? done(fmt('act.nArrowsHitForEvery', { n: hits }))
                : ((msg.textContent = tr('act.noHitsLetsTryAgain')), (arrows = 3)),
            700,
          );
      });
    },
  },
  ethnic: {
    title: 'act.peoplesOfWesternMongolia',
    hint: 'act.selectEveryWesternMongolianEthnic',
    run(stage, done) {
      const west = shuffle([
        'act.dorvod',
        'act.bayad',
        'act.zakhchin',
        'act.torguud',
        'act.oold',
        'act.myangad',
        'act.uriankhai',
        'act.khoton',
      ]).slice(0, 4);
      const other = shuffle(['act.khalkh', 'act.buryat', 'act.barga', 'act.uzemchin', 'act.dariganga', 'act.darkhad']).slice(0, 4);
      stage.innerHTML = `<div class="a-chips">${shuffle([...west, ...other])
        .map((n) => `<button class="a-chip" data-w="${west.includes(n) ? 1 : 0}">${tr(n)}</button>`)
        .join('')}</div><p class="a-msg" aria-live="polite"></p>`;
      let left = 4;
      stage.querySelectorAll('.a-chip').forEach((b) =>
        b.addEventListener('click', () => {
          if (b.dataset.w === '1') {
            b.disabled = true;
            b.classList.add('ok');
            sfx.playCorrect();
            if (--left === 0) done('act.correctTheseAreWesternMongolian');
          } else {
            b.classList.add('no');
            sfx.playWrong();
            stage.querySelector('.a-msg').textContent = fmt('act.nAPeopleOfAnother', { n: b.textContent });
          }
        }),
      );
    },
  },
  games: {
    title: 'act.tossTheShagai',
    hint: 'act.toss4ShagaiLandingOn',
    run(stage, done, hooks) {
      const SIDE = [
        ['act.horse2', 0.12],
        ['act.camel', 0.13],
        ['act.sheep', 0.37],
        ['act.goat', 0.38],
      ];
      stage.innerHTML = `<div class="a-shagai">${'<span>?</span>'.repeat(4)}</div><button class="btn btn-primary a-go">${tr('act.toss')}</button><p class="a-msg" aria-live="polite"></p>`;
      const cells = [...stage.querySelectorAll('.a-shagai span')],
        msg = stage.querySelector('.a-msg');
      let throws = 3,
        horses = 0;
      stage.querySelector('.a-go').addEventListener('click', () => {
        if (throws <= 0) return;
        throws--;
        sfx.playShagaiRoll();
        hooks.fx?.('act.tossTheShagai');
        const res = cells.map(() => {
          let r = Math.random();
          for (const [n, p] of SIDE) {
            if ((r -= p) < 0) return n;
          }
          return 'act.goat';
        });
        cells.forEach((c, i) => {
          c.textContent = tr(res[i]);
          c.className = res[i] === 'act.horse2' ? 'horse' : '';
        });
        horses += res.filter((r) => r === 'act.horse2').length;
        msg.textContent = fmt('act.throwKHHorsesIn', { k: 3 - throws, h: horses });
        if (throws === 0) setTimeout(() => done(horses ? fmt('act.nHorsesALuckyThrow', { n: horses }) : 'act.noHorsesTheHorseSide'), 900);
      });
    },
  },
  history: {
    title: 'act.yourNameInMongolianScript',
    hint: 'act.typeYourNameInCyrillic',
    run(stage, done) {
      stage.innerHTML = `<label class="a-name-in">${tr('act.name')}<input type="text" maxlength="16" autocomplete="off" placeholder="${tr('act.forExample')}"></label><div class="a-script"><span class="mongol-v" lang="mn-Mong"></span></div><p class="a-note">${tr('act.anApproximateLetterByLetter')}</p><button class="btn btn-primary a-go" disabled>${tr('act.done')}</button>`;
      const inp = stage.querySelector('input'),
        out = stage.querySelector('.a-script span'),
        b = stage.querySelector('.a-go');
      inp.addEventListener('input', () => {
        out.textContent = toMongol(inp.value);
        b.disabled = !out.textContent.trim();
      });
      b.addEventListener('click', () => done('act.yourNameInVerticalMongolian'));
      setTimeout(() => inp.focus(), 50);
    },
  },
};

const CHECK =
  '<svg viewBox="0 0 48 48" width="56" height="56"><circle cx="24" cy="24" r="22" fill="currentColor" opacity=".16"/><circle class="ck-ring" cx="24" cy="24" r="20" fill="none" stroke="currentColor" stroke-width="2.5"/><path class="ck-tick" d="M14.5 24.5l6.5 6.5 13-14" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Оролцооны цонхыг апп руу холбоно */
export function createActions({ confetti, hooks = {} }) {
  const box = $('act'),
    stage = $('act-stage');
  let cleanup = null,
    lastFocus = null,
    currentId = null;
  const isOpen = () => !box.classList.contains('hidden');
  const close = () => {
    if (!isOpen()) return;
    cleanup?.();
    cleanup = null;
    stage.innerHTML = '';
    box.classList.add('hidden');
    const f = lastFocus;
    lastFocus = null;
    if (f?.isConnected && !f.closest('[hidden]')) f.focus({ preventScroll: true });
  };
  $('act-close').onclick = close;
  // Esc нь фокус хаана ч байсан хаана (идэвхгүй болсон товч дээр фокус алдагддаг байв)
  document.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape' && isOpen()) {
        e.preventDefault();
        e.stopImmediatePropagation();
        close();
      }
    },
    true,
  );
  box.addEventListener('click', (e) => {
    if (e.target === box) close();
  });
  return {
    close,
    isOpen,
    has: (id) => !!ACTIONS[id],
    label: (id) => tr(ACTIONS[id]?.title),
    isDone: (id) => acts.has(id),
    open(id, from) {
      const a = ACTIONS[id];
      if (!a) return;
      currentId = id;
      lastFocus = from || document.activeElement; // Safari товч дарахад фокус өгдөггүй тул нээсэн товчийг шууд авна
      $('act-h').textContent = tr(a.title);
      $('act-hint').textContent = tr(a.hint);
      linkTerms($('act-hint'));
      box.classList.remove('hidden');
      stage.innerHTML = '';
      cleanup =
        a.run(
          stage,
          (msg) => {
            acts.add(currentId);
            saveActs();
            sfx.playSuccess();
            confetti?.(36);
            stage.querySelectorAll('button:not(.a-again)').forEach((b) => (b.disabled = true));
            stage.insertAdjacentHTML(
              'beforeend',
              `<div class="a-done" role="status"><span class="a-done-ic" aria-hidden="true">${CHECK}</span><p>${tr(msg)}</p><button type="button" class="btn btn-primary a-finish">${tr('act.done2')}</button></div>`,
            );
            const fin = stage.querySelector('.a-finish');
            fin.onclick = close;
            fin.focus({ preventScroll: true });
            fin.closest('.a-done').scrollIntoView({
              block: 'nearest',
              behavior: document.documentElement.classList.contains('reduce-motion') ? 'auto' : 'smooth',
            });
            hooks.onDone?.(currentId);
          },
          hooks,
        ) || null;
      $('act-close').focus({ preventScroll: true });
    },
  };
}
