// Брэнд тэмдэг «Гэр» (эх: public/brand/). Бараан дэвсгэрт mark-dark, цайварт mark.
import dark from '../public/brand/mark-dark.svg?raw';
import light from '../public/brand/mark.svg?raw';
import { tr } from './i18n.js';

/** Бараан UI-д шууд оруулах SVG (хажууд нь нэр бичигдсэн тул дэлгэц уншигчид нуугдана) */
export const markDark = dark.replace('role="img" aria-label="Монгол Аян тэмдэг"', 'aria-hidden="true" focusable="false"'); // i18n-ok

/** «Монгол Аян» — хоёр дахь үг нь брэндийн өнгөөр */
export function wordmark() {
  const [first, second] = tr('ui.mongolAyan').split(' ');
  return `${first} <span class="logo-2">${second}</span>`;
}

let lightImage;
/** Цайвар дэвсгэрт canvas дээр зурах зураг (гэрчилгээ, ил захидал) */
export function loadMark() {
  lightImage ??= new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null); // тэмдэггүй ч гэрчилгээ гарна
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(light.replace('<svg ', '<svg width="640" height="640" '));
  });
  return lightImage;
}
