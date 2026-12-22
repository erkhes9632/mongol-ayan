// Соёмбо — Монгол Улсын төрийн далбааны албан ёсны бүтэц (1200×600 далбааны
// координат; Wikimedia Commons-ийн нийтийн өмчийн Flag_of_Mongolia.svg-тэй ижил бүтэц).
// Дээрээс доош: гурван хэлт гал, нар, сар, гурвалжин, хэвтээ тэгш өнцөгт,
// арга билэг (хоёр загас), хэвтээ тэгш өнцөгт, гурвалжин; хоёр талд босоо тэгш өнцөгт.
// Хүрээ: x 90–310, y 60–510 (220 × 450).
// three.js-гүй тул 2D хувилбар, UI, гэрчилгээнд ч ашиглана.

const FIRE =
  'M204.2 60c-4.97 2.255-6.827 6.321-7.227 10.371-.25 3.41 1.255 7.251 1.405 10.586 0 5.739-5.938 7.629-5.938 15.82 0 2.815 2.6 5.917 2.6 13.223-.45 3.835-2.59 4.7-5 5a5 5 0 0 1-5-5 5 5 0 0 1 1.385-3.44 5 5 0 0 1 .51-.5c1.14-1.15 2.705-1.595 2.695-4.63 0-1.56-1.01-2.98-1.975-5.742-.91-2.68-.25-7.16 1.915-9.805-3.5 1.35-5.657 4.705-6.757 7.715-1.16 3.7-.15 5.831-1.74 8.906-.97 1.99-2.125 2.815-3.22 4.475-1.295 1.81-2.815 6.043-2.815 8.008a25 25 0 0 0 50 0c0-1.965-1.5-6.198-2.795-8.008-1.095-1.66-2.27-2.485-3.24-4.475-1.57-3.075-.56-5.206-1.72-8.906-1.1-3.01-3.26-6.364-6.758-7.715 2.165 2.645 2.825 7.125 1.915 9.805-.97 2.76-1.99 4.18-1.99 5.742 0 3.035 1.555 3.48 2.695 4.63a5 5 0 0 1 .51.5 5 5 0 0 1 1.385 3.44 5 5 0 0 1-5 5c-2.765-.35-4.75-1.64-5-5 0-9.626 4.12-10.24 4.12-17.363 0-10.171-9.121-14.986-9.121-22.422 0-2.52.59-6.815 4.16-10.2275z';
// Босоо тулгуур, гурвалжин, хэвтээ тэгш өнцөгтүүд
const BARS = 'M90 270h50v240H90zm170 0h50v240h-50zm-110 0h100l-50 30zm0 40h100v20H150zm0 140h100v20H150zm0 30h100l-50 30z';
// Арга билгийн хоосон хэсэг (S шугам ба хоёр нүд)
const YINYANG_CUT = 'M200 334a29.5 29.5 0 0 1 0 59 23.5 23.5 0 0 0 0 47v6a29.5 29.5 0 0 1 0-59 23.5 23.5 0 0 0 0-47z';

/** Албан ёсны өнгө (Wikimedia Commons Flag_of_Mongolia.svg) */
const FLAG = { red: '#c4272f', blue: '#015197', gold: '#f9cf02' };

/** Соёмбо SVG (дэвсгэр тунгалаг). viewBox нь зөвхөн Соёмбын хүрээ. */
export function soyomboMarkup(fill = 'currentColor', cls = 'soyombo') {
  const id = 'sy' + Math.random().toString(36).slice(2, 7);
  return `<svg class="${cls}" viewBox="86 56 228 458" aria-hidden="true" focusable="false"><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="80" y="50" width="240" height="470">
<rect x="80" y="50" width="240" height="470" fill="#fff"/><circle cx="200" cy="180" r="60" fill="#000"/><circle cx="200" cy="190" r="40" fill="#fff"/>
<circle cx="200" cy="363.5" r="10" fill="#000"/><circle cx="200" cy="416.5" r="10" fill="#000"/><path d="${YINYANG_CUT}" fill="#000"/></mask></defs>
<g fill="${fill}" mask="url(#${id})"><path d="${FIRE}"/><circle cx="200" cy="205" r="55"/><circle cx="200" cy="190" r="40"/><path d="${BARS}"/><circle cx="200" cy="390" r="50"/></g></svg>`;
}

/** Canvas дээр зурна. (x, y) нь Соёмбын хүрээний зүүн дээд булан, h нь өндөр (px). */
export function drawSoyombo(ctx, x, y, h, color = '#f5c518') {
  const k = h / 450;
  // Тунгалаг нүхтэй тул тусдаа canvas дээр зураад наана
  const c = document.createElement('canvas');
  c.width = Math.ceil(220 * k) + 2;
  c.height = Math.ceil(450 * k) + 2;
  const g = c.getContext('2d');
  g.setTransform(k, 0, 0, k, -90 * k + 1, -60 * k + 1);
  g.fillStyle = color;
  const circle = (cx, cy, r) => {
    g.beginPath();
    g.arc(cx, cy, r, 0, Math.PI * 2);
    g.fill();
  };
  g.fill(new Path2D(FIRE));
  circle(200, 205, 55);
  g.fill(new Path2D(BARS));
  circle(200, 390, 50);
  g.globalCompositeOperation = 'destination-out';
  circle(200, 180, 60);
  circle(200, 363.5, 10);
  circle(200, 416.5, 10);
  g.fill(new Path2D(YINYANG_CUT));
  g.globalCompositeOperation = 'source-over';
  circle(200, 190, 40);
  ctx.drawImage(c, x - 1, y - 1);
}

/** Төрийн далбаа: 1:2, гурван тэнцүү босоо хэсэг, Соёмбо ишний талын улаан хэсэгт. */
export function drawFlag(ctx, w) {
  const k = w / 1200;
  ctx.fillStyle = FLAG.red;
  ctx.fillRect(0, 0, w, w / 2);
  ctx.fillStyle = FLAG.blue;
  ctx.fillRect(400 * k, 0, 400 * k, w / 2);
  drawSoyombo(ctx, 90 * k, 60 * k, 450 * k, FLAG.gold);
}

/** Төрийн далбаа SVG (1200×600, Соёмбо ишний талын улаан хэсэгт; дүрс, гар оролцоонд). */
export function flagMarkup(cls = 'flag-svg') {
  const sy = soyomboMarkup(FLAG.gold, '').replace(/^<svg[^>]*>/, '<svg x="86" y="56" width="228" height="458" viewBox="86 56 228 458">');
  return `<svg class="${cls}" viewBox="0 0 1200 600" preserveAspectRatio="none" aria-hidden="true" focusable="false"><rect width="1200" height="600" fill="${FLAG.red}"/><rect x="400" width="400" height="600" fill="${FLAG.blue}"/>${sy}</svg>`;
}

export function soyomboSVG(color = '#f5c518') {
  const c = document.createElement('canvas');
  c.width = 240;
  c.height = 470;
  drawSoyombo(c.getContext('2d'), 10, 10, 450, color);
  return c.toDataURL();
}
