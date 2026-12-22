// Хөдөлгөөн: «Авто» (системийн тохиргоо), «Багасгах», «Бүтэн». html.reduce-motion / html.motion-full классаар CSS-д.
const KEY = 'mongol-ayan-motion';
const mq = matchMedia('(prefers-reduced-motion: reduce)');
let pref = (() => {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'reduce' || v === 'full' ? v : 'auto';
  } catch {
    return 'auto';
  }
})();
export const motionPref = () => pref;
export const reduced = () => pref === 'reduce' || (pref === 'auto' && mq.matches);
function apply() {
  const c = document.documentElement.classList;
  c.toggle('reduce-motion', reduced());
  c.toggle('motion-full', pref === 'full');
}
export function setMotion(v) {
  pref = v;
  try {
    localStorage.setItem(KEY, v);
  } catch {
    /* */
  }
  apply();
}
mq.addEventListener?.('change', apply);
apply();
