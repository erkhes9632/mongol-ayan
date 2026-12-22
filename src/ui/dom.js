// DOM туслахууд: id-аар авах, текст цэвэрлэх, дүрс байрлуулах, файл татуулах.
import { UI, SHAGAI } from '../icons.js';

export const $ = (id) => document.getElementById(id);
export const isOpen = (id) => !$(id).classList.contains('hidden');
export const isMobile = () => matchMedia('(max-width: 760px)').matches;
export const esc = (t) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** HTML доторх data-ic байрлалуудыг SVG дүрсээр дүүргэнэ */
export function fillIcons() {
  document.querySelectorAll('[data-ic]').forEach((el) => {
    const k = el.dataset.ic;
    el.insertAdjacentHTML('afterbegin', k === 'shagai' ? SHAGAI : UI[k]);
  });
}

/** Blob-ыг файл болгож татуулна */
export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
