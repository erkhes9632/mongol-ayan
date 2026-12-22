// Харилцах цонхнууд: нээх, хаах, фокус буцаах, Tab-ийг цонхонд барих; сонголтын мөр (segment).
import { $ } from './dom.js';

// Харилцах цонх бүр өөрийг нээсэн товчоо санана; хаахад фокус тэр рүү буцна
const opener = {};
export function openOverlay(id, from) {
  const el = $(id);
  if (el.classList.contains('hidden')) opener[id] = from || document.activeElement;
  el.classList.remove('hidden');
}
export function closeOverlay(id, refocus = true) {
  const el = $(id);
  if (el.classList.contains('hidden')) return;
  el.classList.add('hidden');
  const f = opener[id];
  opener[id] = null;
  if (refocus && f?.isConnected && f.offsetParent !== null) f.focus({ preventScroll: true });
}
// Фокусын урхи: харилцах цонх нээлттэй үед Tab цонхон дотроо эргэлдэнэ (Safari-д ч товч бүрд хүрнэ)
export function trapFocus(e) {
  if (e.key !== 'Tab') return;
  const dlg = [...document.querySelectorAll('[role=dialog]:not(.hidden)')].at(-1);
  if (!dlg) return;
  const all = [...dlg.querySelectorAll('button, input, a[href], [tabindex="0"]')].filter((x) => !x.disabled && x.offsetParent !== null);
  if (!all.length) return;
  e.preventDefault();
  const at = all.indexOf(document.activeElement);
  all[(at + (e.shiftKey ? -1 : 1) + all.length) % all.length].focus();
}

/** Сонголтын мөр (radio): items = [[түлхүүр, нэр], …] */
export function segment(el, items, current, onPick) {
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

/** Хоёр дахь даралтаар баталгаажуулдаг товч (confirm()-гүй). 6 секунд дарахгүй бол буцна. */
export function confirmButton(button, label, question, action) {
  let timer;
  const reset = () => {
    clearTimeout(timer);
    button.classList.remove('confirm');
    button.textContent = label;
  };
  button.onclick = () => {
    if (button.classList.contains('confirm')) {
      reset();
      action();
      return;
    }
    button.classList.add('confirm');
    button.textContent = question;
    timer = setTimeout(reset, 6000);
  };
  reset();
}
