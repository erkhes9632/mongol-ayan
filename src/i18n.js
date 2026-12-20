// Хэл: Монгол (анхдагч) / English. Түлхүүр нь монгол эх бичвэр өөрөө — монгол хувилбар үргэлж эх сурвалж.
// Орчуулга: i18n-en.js (UI, 3D-ийн тайлбар), content-en.js (өртөөний баримт, сорил).
// Хэл солиход хуудас дахин ачаалж, аялал руу шууд орно (явц localStorage-д хадгалагдсан).
import EN from './i18n-en.js';

const KEY = 'mongol-ayan-lang';
export const LANG = (() => {
  try {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'en' || q === 'mn') { localStorage.setItem(KEY, q); return q; }
    const v = localStorage.getItem(KEY);
    return v === 'en' ? 'en' : 'mn';
  } catch { return 'mn'; }
})();
export const isEN = LANG === 'en';

/** Монгол бичвэрийг одоогийн хэл рүү (орчуулга байхгүй бол монголоор нь) */
export const tr = (s) => (isEN && s != null ? EN[s] ?? EN[String(s).trim()] ?? s : s);
/** «{n} шагай» маягийн загвар: fmt('{n} шагай', { n: 3 }) */
export const fmt = (s, vars = {}) => tr(s).replace(/\{(\w+)\}/g, (_, k) => (k in vars ? vars[k] : `{${k}}`));

export function setLang(l, resume = true) {
  try { localStorage.setItem(KEY, l); if (resume) sessionStorage.setItem('mongol-ayan-resume', '1'); else sessionStorage.setItem('mongol-ayan-nointro', '1'); } catch { /* */ }
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  location.replace(u.toString());
}
/** Хэл солисны дараа нүүр хуудсыг алгасаж аялал руу шууд орох эсэх */
export function takeResume() {
  try { const r = sessionStorage.getItem('mongol-ayan-resume') === '1'; sessionStorage.removeItem('mongol-ayan-resume'); return r; } catch { return false; }
}

/** Нүүр хуудсан дээр хэл солисон бол нээлтийн хөдөлгөөнийг дахин тоглуулахгүй */
export function takeNoIntro() {
  try { const r = sessionStorage.getItem('mongol-ayan-nointro') === '1'; sessionStorage.removeItem('mongol-ayan-nointro'); return r; } catch { return false; }
}

const ATTRS = ['aria-label', 'data-tip', 'placeholder', 'title', 'alt'];
/** index.html-ийн статик текст, шинж (aria-label, data-tip…) */
export function translateDOM(root = document.body) {
  document.documentElement.lang = isEN ? 'en' : 'mn';
  if (!isEN) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.nodeValue.trim();
    if (t && EN[t]) n.nodeValue = n.nodeValue.replace(t, EN[t]);
  }
  root.querySelectorAll('*').forEach((el) => {
    for (const a of ATTRS) { const v = el.getAttribute(a); if (v && EN[v]) el.setAttribute(a, EN[v]); }
  });
  document.title = EN[document.title] || document.title;
  const md = document.querySelector('meta[name="description"]');
  if (md && EN[md.content]) md.content = EN[md.content];
}

/** Динамик DOM (гар оролцооны тайз): шинэ текстийг орчуулна */
export function observeTranslate(el) {
  if (!isEN) return;
  const fix = (n) => {
    if (n.nodeType === 3) { const t = n.nodeValue.trim(); if (t && EN[t]) n.nodeValue = n.nodeValue.replace(t, EN[t]); return; }
    if (n.nodeType !== 1) return;
    for (const a of ATTRS) { const v = n.getAttribute(a); if (v && EN[v]) n.setAttribute(a, EN[v]); }
    n.childNodes.forEach(fix);
  };
  new MutationObserver((ms) => ms.forEach((m) => (m.type === 'characterData' ? fix(m.target) : m.addedNodes.forEach(fix))))
    .observe(el, { childList: true, subtree: true, characterData: true });
}
