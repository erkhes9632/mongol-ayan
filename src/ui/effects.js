// Богино эффект: мэдэгдэл (toast), конфетти, хөвөгч текст, шагай тоолуур руу нисэх.
import { $ } from './dom.js';
import { SHAGAI } from '../icons.js';
import { tr } from '../i18n.js';
import { reduced } from '../motion.js';
import * as sfx from '../audio.js';

let toastTimer;
export const ui = {
  /** ms — тогтмол хугацаа; өгөөгүй бол текстийн уртаас хамаарна. award — буланд, тайзыг халхлахгүй */
  toast(title, text, icon = '', { ms = 0, award = false } = {}) {
    $('t-title').innerHTML = icon;
    $('t-title').append(tr(title));
    text = tr(text);
    $('t-text').textContent = text;
    const t = $('toast');
    t.classList.toggle('award', award);
    t.classList.remove('hidden');
    t.style.animation = 'none';
    void t.offsetWidth;
    t.style.animation = '';
    clearTimeout(toastTimer);
    // Урт текстийг уншиж амжихуйц хугацаа
    toastTimer = setTimeout(() => t.classList.add('hidden'), ms || Math.min(9000, 3000 + text.length * 45));
  },
  hideToast() {
    $('toast').classList.add('hidden');
  },
};

export function floatText(html, x, y) {
  const d = document.createElement('div');
  d.className = 'float-text';
  d.innerHTML = html;
  d.style.left = x + 'px';
  d.style.top = y + 'px';
  document.body.appendChild(d);
  setTimeout(() => d.remove(), 1100);
}

export function confetti(n = 70) {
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

// Тоолуур дээр алтан оч цацарна (хөдөлгөөн багасгавал алгасна)
function burst(el) {
  if (reduced()) return;
  const r = el.getBoundingClientRect(),
    x = r.left + 18,
    y = r.top + r.height / 2;
  const ring = document.createElement('i');
  ring.className = 'ring-burst';
  ring.style.left = x + 'px';
  ring.style.top = y + 'px';
  document.body.appendChild(ring);
  setTimeout(() => ring.remove(), 800);
  for (let k = 0; k < 14; k++) {
    const p = document.createElement('i');
    p.className = 'spark';
    document.body.appendChild(p);
    const a = (k / 14) * Math.PI * 2 + Math.random() * 0.3,
      d = 34 + Math.random() * 30;
    p.animate(
      [
        { transform: `translate(${x - 3}px, ${y - 3}px) scale(1)`, opacity: 1 },
        { transform: `translate(${x - 3 + Math.cos(a) * d}px, ${y - 3 + Math.sin(a) * d + 10}px) scale(.3)`, opacity: 0 },
      ],
      { duration: 600 + Math.random() * 300, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' },
    ).onfinish = () => p.remove();
  }
}

// Шагай дэлгэцийн голоос эргэлдэж нисээд толгойн тоолуурт очиж сууна
/** onLand — шагай тоолуурт буух агшинд */
export function flyShagai(target, onLand) {
  navigator.vibrate?.([24, 60, 40]);
  const land = () => {
    onLand();
    burst(target);
    target.classList.remove('bump');
    void target.offsetWidth;
    target.classList.add('bump');
    sfx.playShagai();
    navigator.vibrate?.(30);
  };
  if (reduced()) {
    land();
    return;
  }
  confetti(50);
  const el = document.createElement('div');
  el.className = 'fly-shagai';
  el.innerHTML = SHAGAI;
  const glow = document.createElement('div');
  glow.className = 'fly-glow';
  const label = document.createElement('div');
  label.className = 'fly-label';
  label.textContent = tr('ui.shagaiCollected2');
  document.body.append(glow, el, label);
  const cx = innerWidth / 2 - 60,
    cy = innerHeight * 0.45 - 60;
  const r = target.getBoundingClientRect();
  const tx = r.left + 4 - 60 + 9,
    ty = r.top + r.height / 2 - 60;
  // Нумарсан зам: дэлгэц дотроо үлдэнэ
  const mx = cx + (tx - cx) * 0.55 - 30,
    my = Math.max(24, ty + (cy - ty) * 0.35);
  el.animate(
    [
      { transform: `translate(${cx}px, ${cy + 60}px) scale(.2) rotate(-120deg)`, opacity: 0 },
      { transform: `translate(${cx}px, ${cy}px) scale(1.2) rotate(240deg)`, opacity: 1, offset: 0.28 },
      { transform: `translate(${cx}px, ${cy}px) scale(1) rotate(360deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${mx}px, ${my}px) scale(.55) rotate(560deg)`, opacity: 1, offset: 0.8 },
      { transform: `translate(${tx}px, ${ty}px) scale(.15) rotate(720deg)`, opacity: 1 },
    ],
    { duration: 1400, easing: 'cubic-bezier(.45,0,.2,1)', fill: 'forwards' },
  ).onfinish = () => {
    el.remove();
    glow.remove();
    label.remove();
    land();
  };
}
