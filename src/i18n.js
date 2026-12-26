// Хэл: монгол (анхдагч) / English. Бүх текст i18n/mn.js, en.js-д түлхүүрээр; өртөөний агуулга content-*.js-д.
// Хэл солиход хуудас дахин ачаалж, аялал руу шууд орно (явц localStorage-д хадгалагдсан).
import MN from './i18n/mn.js';
import EN from './i18n/en.js';

const KEY = 'mongol-ayan-lang';
// Хаяг шийднэ: / — монгол, /en/ — англи. ?lang= болон хадгалсан сонголтыг index.html-ийн эхний скрипт шилжүүлнэ
export const LANG = /^\/en(\/|$)/.test(location.pathname) ? 'en' : 'mn';
export const isEN = LANG === 'en';

const TEXT = isEN ? EN : MN;
/** Түлхүүрийн текст одоогийн хэлээр. Түлхүүр биш мөрийг (жишээ нь бэлэн текст) хэвээр буцаана */
export const tr = (key) => TEXT[key] ?? key;
/** Хувьсагчтай загвар: fmt('ui.shagaiCount', { n: 3 }) */
export const fmt = (key, vars = {}) => tr(key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
export function setLang(l, resume = true) {
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  u.pathname = l === 'en' ? '/en/' : '/';
  try {
    localStorage.setItem(KEY, l);
    sessionStorage.setItem(resume ? 'mongol-ayan-resume' : 'mongol-ayan-nointro', '1');
  } catch {
    /* хадгалах боломжгүй ч хэл хаягтаа байна */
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
