// Хэл: монгол (анхдагч) / English. Бүх текст i18n/mn.js, en.js-д түлхүүрээр; өртөөний агуулга content-*.js-д.
// Хэл солиход хуудас дахин ачаалж, аялал руу шууд орно (явц localStorage-д хадгалагдсан).
import MN from './i18n/mn.js';
import EN from './i18n/en.js';

const KEY = 'mongol-ayan-lang';
export const LANG = (() => {
  const q = new URLSearchParams(location.search).get('lang');
  const asked = q === 'en' || q === 'mn' ? q : null;
  try {
    if (asked) localStorage.setItem(KEY, asked);
    return asked || (localStorage.getItem(KEY) === 'en' ? 'en' : 'mn');
  } catch {
    return asked || 'mn'; // хадгалах боломжгүй ч хаяг дахь хэл ажиллана
  }
})();
export const isEN = LANG === 'en';

const TEXT = isEN ? EN : MN;
/** Түлхүүрийн текст одоогийн хэлээр. Түлхүүр биш мөрийг (жишээ нь бэлэн текст) хэвээр буцаана */
export const tr = (key) => TEXT[key] ?? key;
/** Хувьсагчтай загвар: fmt('ui.shagaiCount', { n: 3 }) */
export const fmt = (key, vars = {}) => tr(key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
export function setLang(l, resume = true) {
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  try {
    localStorage.setItem(KEY, l);
    if (resume) sessionStorage.setItem('mongol-ayan-resume', '1');
    else sessionStorage.setItem('mongol-ayan-nointro', '1');
  } catch {
    u.searchParams.set('lang', l); // хадгалах боломжгүй: хэлийг хаягаар дамжуулна
  }
  location.replace(u.toString());
}
/** Хэл солисны дараа нүүр хуудсыг алгасаж аялал руу шууд орох эсэх */
export function takeResume() {
  try {
    const r = sessionStorage.getItem('mongol-ayan-resume') === '1';
    sessionStorage.removeItem('mongol-ayan-resume');
    return r;
  } catch {
    return false;
  }
}

/** Нүүр хуудсан дээр хэл солисон бол нээлтийн хөдөлгөөнийг дахин тоглуулахгүй */
export function takeNoIntro() {
  try {
    const r = sessionStorage.getItem('mongol-ayan-nointro') === '1';
    sessionStorage.removeItem('mongol-ayan-nointro');
    return r;
  } catch {
    return false;
  }
}

const ATTRS = ['aria-label', 'data-tip', 'placeholder', 'title', 'alt'];
/** index.html-ийн монгол текст, шинжийг англи болгоно (текстээр нь mn.js-ээс түлхүүрийг олно; data-html — тэмдэглэгээтэй хэсэг) */
export function translateDOM(root = document.body) {
  document.documentElement.lang = LANG;
  if (!isEN) return;
  const byText = new Map(Object.entries(MN).map(([k, v]) => [v, EN[k]]));
  root.querySelectorAll('[data-html]').forEach((el) => {
    el.innerHTML = byText.get(el.innerHTML.trim()) ?? el.innerHTML;
  });
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n.nodeValue.trim();
    if (byText.has(t)) n.nodeValue = n.nodeValue.replace(t, byText.get(t));
  }
  root.querySelectorAll('*').forEach((el) => {
    for (const a of ATTRS) {
      const v = byText.get(el.getAttribute(a));
      if (v) el.setAttribute(a, v);
    }
  });
  document.title = byText.get(document.title) ?? document.title;
  const md = document.querySelector('meta[name="description"]');
  md.content = byText.get(md.content) ?? md.content;
}
