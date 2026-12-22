// Бүх SVG дүрс: өртөө, товч, шагай, мал. Emoji ашиглахгүй.
import { soyomboMarkup } from './soyombo-draw.js';
// Бүх дүрс SVG — emoji ашиглахгүй (төхөөрөмж бүр өөрөөр зурдаг, Монгол соёлд тохирохгүй дүрс гарна).
import { MONGOLIA, LAT_STRETCH } from './geo.js';
import { tr } from './i18n.js';

const C = {
  blue: '#1f4e8c',
  blue2: '#1f5fa8',
  red: '#c4272f',
  gold: '#f2b632',
  goldD: '#c98a1a',
  cream: '#f5f1e6',
  wood: '#8a3b1c',
  dark: '#3a1a0a',
  brown: '#8b5a2b',
  ink: '#2a2118',
};

/** label — i18n түлхүүр */
const big = (body, label) => `<svg class="st-ic" viewBox="0 0 48 48" role="img" aria-label="${tr(label)}">${body}</svg>`;

// ---------- Газрын зургийн path (geo.js-ийн хилээс) ----------
function mapPath() {
  const lons = MONGOLIA.map((p) => p[0]),
    lats = MONGOLIA.map((p) => p[1]);
  const minX = Math.min(...lons),
    maxX = Math.max(...lons),
    minY = Math.min(...lats),
    maxY = Math.max(...lats);
  const s = 42 / (maxX - minX),
    ky = LAT_STRETCH;
  const h = (maxY - minY) * s * ky,
    oy = 24 - h / 2;
  return (
    MONGOLIA.map(([lon, lat], i) => `${i ? 'L' : 'M'}${(3 + (lon - minX) * s).toFixed(1)} ${(oy + (maxY - lat) * s * ky).toFixed(1)}`).join(
      '',
    ) + 'Z'
  );
}

// ---------- 10 өртөөний дүрс ----------
export const STATION_ICONS = {
  // Соёмбо: гал, нар, сар, гурвалжин, хэвтээ тэмдэг, арга билэг, хэвтээ тэмдэг, гурвалжин, хоёр багана
  symbols: big(
    `<g fill="${C.gold}">
    <path d="M24 1.5c1.2 2.2 2.6 3.6 1.4 6.4 1.3-.7 2-1.7 2.2-3 1.4 2.2 1 4.4-.7 5.6h-5.8c-1.7-1.2-2.1-3.4-.7-5.6.2 1.3.9 2.3 2.2 3-1.2-2.8.2-4.2 1.4-6.4z"/>
    <circle cx="24" cy="13.3" r="2.4"/>
    <path d="M19.4 16.4a4.6 4.6 0 0 0 9.2 0 4.6 3 0 0 1-9.2 0z"/>
    <path d="M18.5 21.2h11L24 25.6z"/>
    <rect x="17.5" y="26.6" width="13" height="2" rx=".4"/>
    <circle cx="24" cy="33.2" r="4.6" fill="none" stroke="${C.gold}" stroke-width="1.3"/>
    <path d="M24 28.6a2.3 2.3 0 0 1 0 4.6 2.3 2.3 0 0 0 0 4.6 4.6 4.6 0 0 0 0-9.2z"/>
    <rect x="17.5" y="38.8" width="13" height="2" rx=".4"/>
    <path d="M18.5 41.8h11L24 46.2z"/>
    <rect x="13" y="26.6" width="2.6" height="19.6" rx=".4"/><rect x="32.4" y="26.6" width="2.6" height="19.6" rx=".4"/>
  </g>`,
    'world.soyombo',
  ),

  // Морин хуур: трапец их бие, иш, морин толгой, хоёр чавхдас
  music: big(
    `<path d="M16.5 29h15l3 16h-21z" fill="${C.wood}"/>
    <path d="M18.6 31.5h10.8l1.9 11h-14.6z" fill="#e8d2a0"/>
    <rect x="22.6" y="9" width="2.8" height="21" fill="${C.dark}"/>
    <path d="M22 11V5.2c0-1.9 1.6-3.2 3.4-2.4l6.4 3c1.2.6 1.1 2.3-.2 2.6l-3.4.6-1.4 2.2z" fill="${C.dark}"/>
    <path d="M23.4 3.6c-1.6.5-2.4 2-2.2 3.8l1.6-.6z" fill="${C.dark}"/>
    <path d="M19 15h3.6M25.4 15H29M19 18.5h3.6M25.4 18.5H29" stroke="${C.dark}" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M23.3 11v31.5M24.7 11v31.5" stroke="#fff8e6" stroke-width=".55"/>
    <rect x="20" y="37.2" width="8" height="1.6" rx=".5" fill="${C.gold}"/>`,
    'act.morinKhuur',
  ),

  // Гэр: бөөрөнхий дээвэр, тооно, хана, хээтэй бүслүүр, улбар хаалга
  home: big(
    `<path d="M5 26C9 15 16 10.5 24 10.5S39 15 43 26z" fill="${C.cream}" stroke="#cdbf9f" stroke-width="1"/>
    <path d="M20 11.4h8l-1-2.4h-6z" fill="#c87533"/>
    <path d="M11.5 18.5C16 16 20 15.2 24 15.2s8 .8 12.5 3.3" fill="none" stroke="#b9a983" stroke-width=".9"/>
    <rect x="7" y="25.5" width="34" height="16" fill="${C.cream}" stroke="#cdbf9f" stroke-width="1"/>
    <rect x="7" y="27" width="34" height="3.6" fill="${C.blue}"/>
    <path d="M7 28.8h34" stroke="${C.gold}" stroke-width=".8" stroke-dasharray="2.2 1.4"/>
    <rect x="19.5" y="31" width="9" height="10.5" rx=".6" fill="#d9772b"/>
    <rect x="21" y="32.6" width="6" height="7.6" fill="none" stroke="#9e4a16" stroke-width=".9"/>
    <path d="M4 42.5h40" stroke="${C.brown}" stroke-width="1.6" stroke-linecap="round"/>`,
    'ui.mongolianGer',
  ),

  // Монгол дээл: босоо зах, баруун тийш муруй энгэр товчтой, тууш ханцуй, бүс
  clothes: big(
    `<path d="M19 7.6 12 10 3.4 22.2 8.3 25.6 14 18.6 13 44.6h22L34 18.6l5.7 7 4.9-3.4L36 10l-7-2.4z" fill="${C.blue2}"/>
    <path d="M3.4 22.2 8.3 25.6 9.9 23.3 5 19.9zM44.6 22.2 39.7 25.6 38.1 23.3 43 19.9z" fill="${C.gold}"/>
    <rect x="19.2" y="4.4" width="9.6" height="3.8" rx="1.2" fill="${C.gold}"/>
    <path d="M24.2 8.3c-1.4 3.2-3.6 5.4-9.6 7.6" fill="none" stroke="${C.gold}" stroke-width="1.7" stroke-linecap="round"/>
    <circle cx="23" cy="10.4" r="1" fill="#fff3c4"/><circle cx="20.2" cy="13" r="1" fill="#fff3c4"/><circle cx="16.4" cy="15.1" r="1" fill="#fff3c4"/>
    <path d="M13.55 26.2h20.9l.1 4.4H13.45z" fill="#e0a526"/>
    <path d="M30 30.6l1.6 6.4 1.6-.5-1.3-5.9" fill="#e0a526"/>
    <path d="M13.1 42.8h21.8" stroke="${C.gold}" stroke-width="1.6"/>`,
    'icon.mongolianDeel',
  ),

  // Монгол адуу
  animals: big(
    `<path d="M10.5 21.5C11 18 14.5 17 20 17h11c1.6-4 3.8-7.6 7-8.6l3.6 1 2.6 4-1.6 1.3-3.2-1c-.8 2.8-1.6 5.6-3 8.6-.2 2.6-.8 4.4-2 5.6V39h-3v-9.8c-4 1-10.4 1-14.6 0L15 39h-3V28.6c-1.6-1.4-2.2-4-1.5-7.1z" fill="${C.brown}"/>
    <path d="M11 21c-4.2.6-5.4 6.6-4.6 12 1.8-3.6 3-6.4 5-8.4z" fill="#2b1a0e"/>
    <path d="M31 17c1-4.6 3.6-8.2 6.4-9.2l-.6 3.4c-1.8 1.6-3 3.8-4 6.8z" fill="#2b1a0e"/>
    <circle cx="39.6" cy="11.6" r=".9" fill="#2b1a0e"/>
    <path d="M11.5 39h4M30.5 39h4" stroke="#2b1a0e" stroke-width="1.6" stroke-linecap="round"/>`,
    'act.horse',
  ),

  // Бууз таваг дээр
  food: big(
    `<ellipse cx="24" cy="38" rx="19" ry="5.5" fill="#fff" stroke="${C.blue}" stroke-width="1.6"/>
    <path d="M11 36.5C11 26 17 18.5 24 17.6 31 18.5 37 26 37 36.5z" fill="#f4ead6" stroke="#cdb98f" stroke-width="1"/>
    <path d="M24 18.8c-2.4 3-4.6 9-5.4 17M24 18.8c2.4 3 4.6 9 5.4 17M24 18.8c-4.8 2.4-8.8 8.6-10.6 16.4M24 18.8c4.8 2.4 8.8 8.6 10.6 16.4" fill="none" stroke="#d8c59b" stroke-width=".9"/>
    <circle cx="24" cy="18.6" r="1.6" fill="#e6d3a8"/>
    <path d="M18 12c-1.4-2 1.4-3 0-5M24 11c-1.4-2 1.4-3 0-5M30 12c-1.4-2 1.4-3 0-5" fill="none" stroke="#9fb7cf" stroke-width="1.2" stroke-linecap="round"/>`,
    'world.buuz',
  ),

  // Монгол нум сум (эргэж нугарсан нум)
  naadam: big(
    `<path d="M13 4c-4 1-3.6 4.4-1.6 5.6C17 13 18.4 18 16.4 24c2 6-.6 11-5 14.4-2 1.2-2.4 4.6 1.6 5.6" fill="none" stroke="${C.wood}" stroke-width="3" stroke-linecap="round"/>
    <path d="M12 5.2v37.6" stroke="#5a3a1a" stroke-width=".9"/>
    <path d="M6 24h33" stroke="${C.dark}" stroke-width="1.6"/>
    <path d="M44 24l-6-3.2v6.4z" fill="${C.dark}"/>
    <path d="M6 24l-3-3.4h4l3 3.4-3 3.4H3z" fill="${C.red}"/>`,
    'icon.bowAndArrow',
  ),

  // Монгол Улсын газрын зураг
  ethnic: big(
    `<path d="${mapPath()}" fill="#7fb069" stroke="${C.blue}" stroke-width="1.4" stroke-linejoin="round"/>
    <path d="M28 17.6c0-2 1.6-3.4 3.4-3.4s3.4 1.4 3.4 3.4c0 2.6-3.4 6-3.4 6s-3.4-3.4-3.4-6z" fill="${C.red}"/>
    <circle cx="31.4" cy="17.6" r="1.2" fill="#fff"/>`,
    'icon.mapOfMongolia',
  ),

  // Шагай
  games: big(
    `<path d="M9.5 23c-.4-6.4 4.6-10 10.4-9.4 2.8-2 8-2.2 10.6-.2 6-.4 10.4 4 8.6 10.2 2.2 5.8-2 10.8-7.6 10.4-3 2.2-8 2.2-11 .2-6.2.8-11.2-4.4-11-11.2z" fill="#efe3c8" stroke="#b8a27a" stroke-width="1.4"/>
    <path d="M18.6 21c2.6 3.4 8.2 3.6 11 .2" fill="none" stroke="#b8a27a" stroke-width="1.4" stroke-linecap="round"/>
    <path d="M15 28.4c1.6 1.8 4.2 2.4 6.4 1.6M27.4 30c2.4.6 4.8 0 6-1.8" fill="none" stroke="#cfbb92" stroke-width="1.1" stroke-linecap="round"/>
    <ellipse cx="24.2" cy="17.2" rx="3" ry="1.4" fill="#e2d2ad"/>`,
    'world.shagai',
  ),

  // Босоо монгол бичиг (хэв маягийн) — хуйлмал цаасан дээр
  history: big(
    `<rect x="11" y="4" width="26" height="40" rx="2.4" fill="#efe4c8" stroke="#c9b48a" stroke-width="1"/>
    <rect x="9" y="2.6" width="30" height="3" rx="1.4" fill="${C.wood}"/><rect x="9" y="42.4" width="30" height="3" rx="1.4" fill="${C.wood}"/>
    <g fill="none" stroke="${C.ink}" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
      <path d="M28 8v29.5c0 1.6-1.2 2.6-3 2.8"/>
      <path d="M28 11.5h-3.4M28 16c-2.6 0-3.8 1-3.8 2.6S25.6 21 28 21M28 24.5h-3.4M28 28c-3 .4-3.6 2.6-1.6 3.6"/>
      <path d="M19 9v22c0 1.6-1 2.6-2.6 3"/>
      <path d="M19 12.5h-3M19 17c-2.4 0-3.4 1-3.4 2.4S16.8 22 19 22M19 26h-3"/>
    </g>`,
    'world.mongolianScript',
  ),
};

// ---------- UI дүрс (24×24, өнгө нь currentColor) ----------
const line = (body, cls = '') =>
  `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const solid = (body, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">${body}</svg>`;

export const UI = {
  gear: line(
    '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M21.2 12h-2.4M5.2 12H2.8M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7M18.5 18.5l-1.7-1.7M7.2 7.2 5.5 5.5"/><circle cx="12" cy="12" r="6.2"/>',
  ),
  camera: line('<path d="M4 8h3.2l1.6-2.5h6.4L16.8 8H20v11H4z"/><circle cx="12" cy="13.2" r="3.4"/>'),
  enter: line('<path d="M4 20V11.5C6 7.5 9 5.5 12 5.5s6 2 8 6V20z"/><path d="M10 20v-5h4v5"/>'),
  globe: line(
    '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5c-2.6-2.4-3.8-5.2-3.8-8.5S9.4 5.9 12 3.5z"/>',
  ),
  map: line('<path d="M9 4 3 6.2v14L9 18l6 2 6-2.2v-14L15 6z"/><path d="M9 4v14M15 6v14"/>'),
  soundOn: line(
    '<path d="M4 9.5v5h3.6L12 18.5v-13L7.6 9.5z" fill="currentColor"/><path d="M15.6 9a4.4 4.4 0 0 1 0 6M18.2 6.4a8 8 0 0 1 0 11.2"/>',
  ),
  stop: line('<rect x="6.5" y="6.5" width="11" height="11" rx="1.5" fill="currentColor"/>'),
  soundOff: line('<path d="M4 9.5v5h3.6L12 18.5v-13L7.6 9.5z" fill="currentColor"/><path d="m16 9.5 5 5m0-5-5 5"/>'),
  menu: line('<path d="M4 7h16M4 12h16M4 17h16"/>'),
  down: line('<path d="m6 9 6 6 6-6"/>'),
  left: line('<path d="m15 5-7 7 7 7"/>'),
  right: line('<path d="m9 5 7 7-7 7"/>'),
  play: solid('<path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5A.8.8 0 0 0 8 5.2z"/>'),
  target: line('<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/>'),
  download: line('<path d="M12 4v11m-4.5-4.5L12 15l4.5-4.5"/><path d="M5 19.5h14"/>'),
  share: line(
    '<circle cx="6.5" cy="12" r="2.5"/><circle cx="17.5" cy="6" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="m8.7 10.8 6.6-3.6m-6.6 6 6.6 3.6"/>',
  ),
  print: line('<path d="M7 9V3.5h10V9M7 17H4.5V9h15v8H17"/><path d="M7 14h10v6.5H7z"/>'),
  book: line('<path d="M4 5.5c2.6-1.2 5.4-1.2 8 0v14c-2.6-1.2-5.4-1.2-8 0zM12 5.5c2.6-1.2 5.4-1.2 8 0v14c-2.6-1.2-5.4-1.2-8 0z"/>'),
  retry: line('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3L4.5 9"/><path d="M4.5 4v5h5"/>'),
  check: line('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  cross: line('<path d="m6 6 12 12M18 6 6 18"/>'),
  warn: line('<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.4v.1"/>'),
  tap: line('<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10l5 1.2c1 .3 1.6 1.2 1.4 2.2l-1 5.6H10l-3.6-4.4a1.5 1.5 0 0 1 2.3-1.9L9 13"/>'),
  medal: line(
    '<path d="M8 3h8l-2.4 6h-3.2z"/><circle cx="12" cy="15" r="5.5"/><path d="m12 12.4.9 1.8 2 .3-1.5 1.4.4 2-1.8-1-1.8 1 .4-2-1.5-1.4 2-.3z" fill="currentColor" stroke-width="1"/>',
  ),
  star: solid(
    '<path d="M12 1.5c.7 5.3 3.3 8.1 10.5 10.5C15.3 14.4 12.7 17.2 12 22.5 11.3 17.2 8.7 14.4 1.5 12 8.7 9.6 11.3 6.8 12 1.5z"/>',
    'star',
  ),
};

/** Жижиг шагай (явцын дугуй, шагнал) */
// Соёмбо — далбааны албан ёсны бүтцээр (soyombo-draw.js)
STATION_ICONS.symbols = `<svg class="st-ic" viewBox="0 0 48 48" role="img" aria-label="${tr('world.soyombo')}"><svg x="12" y="2" width="24" height="44" viewBox="86 56 228 458">${soyomboMarkup(
  C.gold,
  'sy-in',
)
  .replace(/^<svg[^>]*>/, '')
  .replace(/<\/svg>$/, '')}</svg></svg>`;

export const SHAGAI = STATION_ICONS.games
  .replace('class="st-ic"', 'class="st-ic shagai-ic"')
  .replace(`aria-label="${tr('world.shagai')}"`, `aria-label="${tr('ui.shagaiEarned')}"`);

// Таван хошуу мал — хажуу талын дүрс (гар оролцоонд, emoji-гүй). viewBox 64×44, баруун тийш харсан.
const leg = (x, y, h, w = 2.6) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.1"/>`;
const beast = (body, label, fill = 'currentColor') =>
  `<svg class="beast" viewBox="0 0 64 44" role="img" aria-label="${tr(label)}" fill="${fill}">${body}</svg>`;
export const ANIMAL_ICONS = {
  // Адуу: намхан, бүдүүн хүзүүтэй монгол адуу, дэл, сүүл
  'act.horse': beast(
    `<path d="M14 15c3-3 9-3.6 16-3.4l10 .2c2.2-3.6 4.2-7 7.4-8.6l3.4.4 4.6 6.8-.6 2.8-2.8.4-3.4-2.2c-1 3.2-2.2 6-4 8.4.4 3.8-1 6.6-3.4 8.2H18.8C14 28 11.6 23 12.2 18.4z"/>
    <path d="M46.6 3.4c-2.6.2-5.6 3.6-7.6 8.4l3 .4c1.2-3.4 3-6.2 5.4-7.6z" opacity=".55"/>
    <path d="M13.2 16.6c-3.6.6-6 3.6-6.6 8.6-.4 3.4.4 6.6 1.6 8.8 1-2.6 1.8-5.6 3.2-8.2l2.4-4z"/>
    ${leg(16, 27, 14)}${leg(20.6, 27, 14)}${leg(33.6, 27, 14)}${leg(38, 26.4, 14.6)}`,
    'act.horse',
  ),
  // Үхэр: том их бие, богино хөл, эвэр, хөхөвч
  'act.cattle': beast(
    `<path d="M10 14.6c1-2.4 4-3.6 9-3.6h21c2.6 0 4.6.6 6 1.8l2.6-1.6 5 .6c2 .4 3.4 2 3.4 4l-.4 3.6c-.4 1.6-1.6 2.6-3.4 2.6l-2.8-.2c-.8 1.6-2 2.8-3.4 3.4-.4 3-1.6 5-3.6 6H14c-2.6-1.4-4-4-4.2-8z"/>
    <path d="M48 11.4c-.8-2.6.2-4.8 2.8-5.6-1 1.6-1.2 3-.6 4.6zM53 11.2c1.4-2.2 3.6-3 6-2.2-1.8.4-3.2 1.4-4 3z"/>
    <path d="M10.4 15.6c-2.4.6-3.4 3.6-3 7.6l.6 4.4 1.4-.2-.2-4.2c0-2.2.6-4 1.6-5z"/>
    ${leg(14, 30, 11, 3.4)}${leg(19.4, 30, 11, 3.4)}${leg(35, 30, 11, 3.4)}${leg(40.2, 29.6, 11.4, 3.4)}`,
    'act.cattle',
  ),
  // Тэмээ: хоёр бөх, урт хөл, урд тийш муруй хүзүү
  'act.camel': beast(
    `<path d="M8.6 22c.2-3.2 2.4-5.4 5.4-6 1.2-4.6 3.6-7.6 6.6-7.6s5 2.6 5.8 6.4h1.4c.8-3.8 2.8-6.4 5.8-6.4s5.4 3 6.2 7.6c2 .6 3.4 1.8 4.2 3.4l3.4-6.4c-.6-1.6-.2-3.4 1.4-4.4l3.6-.6 3 2.6c.6 1-.2 2.2-1.4 2.4l-2.4.4-5 11.4c-1.2 1.6-2.6 2.6-4.6 3H13.8C10.6 27.6 8.4 25.4 8.6 22z"/>
    <path d="M9 21.4c-2.2 1-3 3.4-2.6 6.2l1.6-.2c-.2-1.8.2-3.6 1.4-4.6z"/>
    ${leg(13.4, 26, 16)}${leg(18, 26, 16)}${leg(33.4, 26, 16)}${leg(38, 25.6, 16.4)}`,
    'act.camel',
  ),
  // Хонь: өтгөн ноостой их бие, жижиг бараан толгой, өргөн сүүл
  'act.sheep': beast(
    `<g><circle cx="17" cy="20" r="7"/><circle cx="25" cy="16" r="7.4"/><circle cx="33.6" cy="16.4" r="7.2"/><circle cx="40.4" cy="20.6" r="6.6"/><circle cx="21.6" cy="25" r="6.4"/><circle cx="31" cy="25.6" r="6.6"/><circle cx="38.6" cy="25.2" r="5.6"/>
    <path d="M10.6 18.6c-2.2.4-3.4 2.8-3 6 .4 2.4 1.8 4 3.6 4.2l1.6-2.4z"/></g>
    <path d="M44 16.6c1.6-2.4 4.4-3.4 7.4-2.4 2.4.8 3.8 3.6 3.6 6.8l-.8 2.6c-.8 1.4-2.4 1.8-3.8 1.2l-3-1.4c-2.4-.6-4.2-2.6-3.4-6.8z" opacity=".7"/>
    <path d="M47.2 15.4c-1.6-.6-3.4 0-4.2 1.6 1.6.2 3 .8 4 2.2z" opacity=".7"/>
    ${leg(18.6, 29, 12)}${leg(23, 29, 12)}${leg(32.6, 29, 12)}${leg(37, 28.6, 12.4)}`,
    'act.sheep',
  ),
  // Ямаа: туранхай их бие, хойш муруй эвэр, сахал, дээш сүүл
  'act.goat': beast(
    `<path d="M12.6 17.4c2-2.4 6-3.4 11-3.4h14c1.6-2.4 3.4-4.4 5.4-5.4l4.6.4 3.4 4.6c.4 1.2 0 2.4-1.2 2.8l-2.6.4-1.6 2.6c-.6 2.4-1.6 4.4-3.4 5.8-.8 3-2.4 4.8-4.6 5.6H17.4c-3-1.2-4.6-3.6-5-6.6z"/>
    <path d="M44 9c-1.4-3.8.2-6.8 4.2-7.6-2.4 1.4-3.4 3.2-3 5.8 1.6-1.2 3.6-1.4 5.4-.6-2.4.4-4.2 1.4-5 2.8z"/>
    <path d="M48.6 17.6c.2 2.6-.4 5-1.8 6.6l-1.2-3.4z"/>
    <path d="M12.8 17.4c-1.6-1.8-2.2-4.2-1.4-6.6 1.2 1.4 2.4 3 3.2 5z"/>
    ${leg(16.4, 28, 13)}${leg(20.6, 28, 13)}${leg(33, 28, 13)}${leg(37.2, 27.6, 13.4)}`,
    'act.goat',
  ),
};
