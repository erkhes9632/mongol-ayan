// 2D горимын өртөө бүрийн зураг: хавтгай SVG (400×300, газар y ≈ 262), дээр нь дарж үзэх 2–3 зүйл.
// Аялал 2D-ээр эхлэхэд л ачаалагдана. Текст нь 3D-ийн объектуудтай нэг (world.*). three.js, зураг файл хэрэггүй.
import { MONGOLIA, geoToLocal } from './geo.js';
import { PROVINCE_LINES, LAKES } from './three/map-data.js';
import { FLAG, flagMarkup, soyomboMarkup } from './soyombo-draw.js';
import { ANIMAL_ICONS } from './icons.js';
import * as sfx from './audio.js';

const C = {
  ink: '#2a2118',
  dark: '#3a2417',
  wood: '#7a4a2c',
  woodL: '#a56c3f',
  cream: '#f5efe0',
  shade: '#ddd0b4',
  red: '#b3262d',
  blue: '#1f4e8c',
  sky: '#2f7fc0',
  gold: '#e0a526',
  skin: '#e2ae83',
  stone: '#8f8b84',
  stoneD: '#6c6963',
};

const p = (d, fill, more = '') => `<path d="${d}" fill="${fill}" ${more}/>`;
const line = (d, stroke, w, more = '') =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
const rect = (x, y, w, h, fill, rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const oval = (cx, cy, rx, ry, fill, more = '') => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${more}/>`;
const shadow = (cx, cy, rx) => oval(cx, cy, rx, rx * 0.1, '#0a1a10', 'opacity=".22"');
const at = (x, y, s, body) => `<g transform="translate(${x} ${y}) scale(${s})">${body}</g>`;
/** Бэлэн SVG-г (далбаа, мал) байранд нь тавина */
const inset = (svg, x, y, w, h, more = '') =>
  svg
    .replace(/^<svg class="[^"]*"/, `<svg x="${x}" y="${y}" width="${w}" height="${h}" ${more}`)
    .replace(/ role="img" aria-label="[^"]*"/, '');
const ring = (n, fn) => Array.from({ length: n }, (_, i) => fn(i, i / n)).join('');

// ---------- Хүн: (0,0) нь хөл, өндөр ~150 ----------
const HATS = {
  janjin: (c) =>
    p('M-15-142Q0-150 15-142L4-164H-4Z', c) +
    p('M-19-141Q0-133 19-141L16-149Q0-142-16-149Z', C.ink) +
    `<circle cy="-167" r="3.6" fill="${C.red}"/>`,
  buryat: (c) =>
    p('M-14-142 0-174 14-142Z', c) +
    p('M-16-140Q0-134 16-140V-149Q0-143-16-149Z', C.ink) +
    line('M0-174q7 4 6 15', C.red, 3) +
    `<circle cy="-175" r="3" fill="${C.gold}"/>`,
  fur: () =>
    p('M-17-128V-146Q-15-160 0-160T17-146V-128L11-133V-142Q0-147-11-142V-133Z', '#6b4327') +
    p('M-11-149Q0-160 11-149Q0-153-11-149Z', '#8a2f35'),
};
/** deel — дээлний өнгө; edge — энгэрийн хэлбэр (round / square); arms — 'hip' эсвэл 'none' (гарыг тусад нь зурна) */
function person({
  deel,
  belt = C.gold,
  trim = C.gold,
  trims = [],
  hat = 'janjin',
  hatColor = C.blue,
  edge = 'round',
  hem = '',
  arms = 'hip',
}) {
  const front = edge === 'square' ? 'M0-114V-96H-19V-82' : 'M0-114Q-3-98-21-88';
  return `${p('M-17-9H-3V0H-22Q-22-5-17-9ZM17-9H3V0H22Q22-5 17-9Z', C.dark)}
    ${arms === 'hip' ? line('M-19-104-31-80-20-66M19-104 31-80 20-66', deel, 13) + oval(-19, -65, 4.6, 4.6, C.skin) + oval(19, -65, 4.6, 4.6, C.skin) : ''}
    ${p('M-13-116Q-25-112-23-66L-29-8Q0-2 29-8L23-66Q25-112 13-116Z', deel)}
    ${hem ? p('M-28.4-15-29-8Q0-2 29-8L28.4-15Q0-9-28.4-15Z', hem) : ''}
    ${trims.map((c, i) => line(front, c, 11 - i * 4)).join('') || line(front, trim, 3.4)}
    ${p('M-23.4-72Q0-67 23.4-72V-61Q0-56-23.4-61Z', belt)}
    ${rect(-8, -121, 16, 8, trims[0] ?? trim, 3)}
    ${oval(0, -132, 12.5, 14, C.skin)}
    ${line('M-7-134h4.4M2.6-134H7', C.ink, 1.8)}${line('M-3-125.5Q0-123.5 3-125.5', '#8f4b3a', 1.6)}
    ${HATS[hat](hatColor)}`;
}

// ---------- 1. Далбаа, Соёмбо ----------
const symbols = {
  art: [
    shadow(70, 262, 34) +
      p('M46 262 52 246H88L94 262Z', C.stone) +
      rect(67, 26, 6, 222, '#d9d9d4', 2) +
      `<circle cx="70" cy="23" r="7" fill="${C.gold}"/>` +
      inset(flagMarkup(), 74, 36, 192, 96),
    shadow(316, 262, 58) +
      p('M266 262 274 226H358L366 262Z', C.stone) +
      p('M274 226 280 216H352L358 226Z', '#a9a59d') +
      inset(soyomboMarkup(FLAG.gold), 280, 88, 72, 130),
  ],
  items: [
    { x: 70, y: 196, title: 'world.nationalFlag', text: 'world.nationalFlagText' },
    { x: 316, y: 244, title: 'world.soyombo', text: 'world.soyomboText' },
  ],
};

// ---------- 2. Морин хуур, хэнгэрэг, ятга ----------
const music = {
  art: [
    shadow(200, 264, 60) +
      p('M168 172H232L252 258H148Z', C.wood) +
      p('M174 179H226L243 251H157Z', '#ead6a6') +
      line('M184 200q-6 14-2 30M216 200q6 14 2 30', C.dark, 3) +
      rect(194, 52, 12, 124, C.dark, 3) +
      line('M180 86h16M204 78h16', C.dark, 6) +
      p('M190 58Q184 30 206 20L214 10 217 21Q238 26 243 42L237 50 218 45Q208 48 208 60Z', C.dark) +
      line('M190 54Q182 34 202 22', '#1d120b', 5) +
      `<circle cx="219" cy="31" r="2.2" fill="${C.cream}"/>` +
      line('M197.5 60 196 240M202.500 60 204 240', '#fffaf0', 1.6) +
      rect(184, 222, 32, 6, C.gold, 2) +
      line('M262 96Q276 170 258 244', C.woodL, 4) +
      line('M262 96 258 244', '#fffaf0', 1.6),
    shadow(76, 262, 44) +
      line('M48 258 62 206M104 258 90 206', C.wood, 7) +
      `<circle cx="76" cy="166" r="48" fill="${C.red}"/><circle cx="76" cy="166" r="40" fill="${C.cream}"/>` +
      ring(
        16,
        (i, k) =>
          `<circle cx="${(76 + Math.cos(k * 6.283) * 44).toFixed(1)}" cy="${(166 + Math.sin(k * 6.283) * 44).toFixed(1)}" r="2" fill="${C.gold}"/>`,
      ) +
      line('M64 158q12-10 24 0M64 174q12 10 24 0', C.blue, 3.4),
    shadow(330, 262, 52) +
      line('M296 260V234M364 260V226', C.dark, 6) +
      p('M280 230Q330 206 386 208L390 222Q336 222 284 244Z', C.woodL) +
      line('M288 232Q334 212 384 212M289 235Q336 215 385 215M290 238Q336 218 386 218', '#fffaf0', 1.2) +
      ring(6, (i) => p(`M${304 + i * 13} ${231 - i * 3.4}l3-7 3 6z`, C.cream)),
  ],
  items: [
    { x: 200, y: 140, title: 'act.morinKhuur', text: 'world.morinKhuurText', fx: () => sfx.playMorinKhuur() },
    { x: 76, y: 166, title: 'world.khengereg', text: 'world.khengeregText', fx: () => sfx.playDrum() },
    { x: 336, y: 196, title: 'world.yatga', text: 'world.yatgaText' },
  ],
};

// ---------- 3. Гэр, тэрэг, нохой ----------
const wheel = (x, y, r) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${C.dark}" stroke-width="5"/>` +
  ring(4, (i, k) => {
    const [c, s] = [Math.cos(k * 3.1416) * r, Math.sin(k * 3.1416) * r];
    return line(`M${(x - c).toFixed(1)} ${(y - s).toFixed(1)} ${(x + c).toFixed(1)} ${(y + s).toFixed(1)}`, C.dark, 3);
  }) +
  `<circle cx="${x}" cy="${y}" r="5" fill="${C.wood}"/>`;
const home = {
  art: [
    shadow(140, 262, 116) +
      rect(136, 92, 7, 30, C.ink) +
      line('M140 88q-8-10 0-20t0-20', '#ffffff', 5, 'opacity=".55"') +
      p('M36 184Q72 126 122 116H158Q208 126 244 184Z', C.cream) +
      p('M120 118 126 108H154L160 118Z', '#c4682c') +
      rect(42, 182, 196, 78, C.cream) +
      p('M36 184Q140 172 244 184V196Q140 184 36 196Z', C.blue) +
      line('M42 190Q140 178 238 190', C.gold, 2, 'stroke-dasharray="7 5"') +
      line('M42 214H238M42 238H238', '#b9a47c', 2.4) +
      p('M56 178 118 122M92 174 130 118M224 178 162 122M188 174 150 118', 'none', 'stroke="#cbbd9c" stroke-width="2"') +
      rect(114, 196, 52, 66, '#a8501f', 2) +
      rect(119, 201, 20, 56, '#d9772b', 1) +
      rect(141, 201, 20, 56, '#d9772b', 1) +
      line('M124 215h10v10h-10zM146 215h10v10h-10zM124 236h10v10h-10zM146 236h10v10h-10z', C.gold, 1.8),
    shadow(326, 264, 56) +
      rect(272, 206, 108, 8, C.wood, 2) +
      rect(278, 186, 88, 21, C.woodL, 2) +
      line('M300 187v19M322 187v19M344 187v19', C.wood, 2.4) +
      line('M272 210 250 232', C.wood, 5) +
      wheel(326, 230, 30),
    shadow(212, 278, 26) +
      p(
        'M194 252Q192 240 204 240H224Q228 230 238 229L240 224 244 230 253 236 250 241 241 242Q240 252 234 256V276H229V259H206V276H201V260Q194 260 194 252Z',
        '#1d1a19',
      ) +
      line('M196 246Q184 240 190 230', '#1d1a19', 6) +
      `<circle cx="241" cy="233" r="1.5" fill="${C.gold}"/>`,
  ],
  items: [
    { x: 80, y: 212, title: 'ui.mongolianGer', text: 'world.mongolianGerText' },
    { x: 326, y: 176, title: 'world.oxCart', text: 'world.oxCartText' },
    { x: 214, y: 250, title: 'world.mongolianBankhar', text: 'world.mongolianBankharText' },
  ],
};

// ---------- 4. Гурван дээл ----------
const clothes = {
  art: [
    shadow(76, 264, 40) + at(76, 262, 1.25, person({ deel: C.sky, trim: C.gold })),
    shadow(200, 264, 40) +
      at(
        200,
        262,
        1.25,
        person({ deel: '#24479b', edge: 'square', trims: [C.ink, C.red, C.gold], hat: 'buryat', hatColor: '#2f66c4', belt: '#24479b' }) +
          line('M-10-122Q-15-96-12-74M10-122Q15-96 12-74', '#1d120b', 4),
      ),
    shadow(324, 264, 40) + at(324, 262, 1.25, person({ deel: '#f3efe4', trims: [C.ink], hem: C.ink, hatColor: C.cream, belt: C.gold })),
  ],
  items: [
    { x: 76, y: 210, title: 'world.khalkhDeel', text: 'world.khalkhDeelText' },
    { x: 200, y: 210, title: 'world.buryatDeel', text: 'world.buryatDeelText' },
    { x: 324, y: 210, title: 'world.bayadDeel', text: 'world.bayadDeelText' },
  ],
};

// ---------- 5. Таван хошуу мал ----------
const beast = (key, x, y, w, color) =>
  shadow(x + w / 2, y + w * 0.655, w * 0.42) + inset(ANIMAL_ICONS[key], x, y, w, w * 0.6875, `style="color:${color}"`);
const animals = {
  art: [
    beast('act.camel', 218, 82, 160, '#b98549'),
    beast('act.horse', 26, 98, 144, '#7a4524'),
    beast('act.cattle', 130, 172, 122, '#2b2422'),
    beast('act.sheep', 28, 204, 88, '#f3ecdc'),
    beast('act.goat', 286, 200, 88, '#cfc6b8'),
  ],
  items: [
    { x: 298, y: 140, title: 'act.camel', text: 'world.theTwoHumpedBactrianCamel' },
    { x: 92, y: 142, title: 'world.horse', text: 'world.theMongolsClosestCompanionOne' },
    { x: 190, y: 206, title: 'world.cattle', text: 'world.yaksAndKhainagCountAs' },
    { x: 68, y: 234, title: 'act.sheep', text: 'world.givesWoolMeatAndMilk' },
    { x: 330, y: 236, title: 'act.goat', text: 'world.worldFamousForItsCashmere' },
  ],
};

// ---------- 6. Идээний ширээ ----------
const bun = (x, y) =>
  at(
    x,
    y,
    1,
    p('M-23 0Q-26-20 0-31 26-20 23 0 0 7-23 0Z', '#f4ead4') +
      line('M0-30Q-12-18-14 0M0-30Q-4-14-5 2M0-30Q4-14 5 2M0-30Q12-18 14 0M0-30Q-18-20-21-4M0-30Q18-20 21-4', '#cbb68c', 1.6) +
      oval(0, -29, 4, 2.4, '#b99f70'),
  );
const food = {
  art: [
    shadow(200, 278, 150) +
      line('M84 212 72 274M316 212 328 274', C.dark, 10) +
      oval(200, 204, 172, 34, '#5a3020') +
      oval(200, 196, 172, 34, '#8a4a30'),
    oval(118, 200, 72, 15, C.blue) +
      oval(118, 197, 68, 13, '#fdfbf4') +
      bun(88, 190) +
      bun(148, 190) +
      bun(118, 198) +
      bun(103, 172) +
      bun(133, 172) +
      line('M104 128q-7-9 0-18t0-18M130 128q-7-9 0-18t0-18', '#ffffff', 4, 'opacity=".6"'),
    p('M196 158Q198 190 220 192H234Q256 190 258 158Z', '#fdfbf4') +
      p('M196 160Q198 166 258 160V166Q228 172 196.500 166Z', C.blue) +
      oval(227, 158, 31, 7, '#fdfbf4') +
      oval(227, 159, 27, 5, '#e9e4d6') +
      line('M236 158 266 122', C.woodL, 5),
    p('M282 176Q284 202 302 204H316Q334 202 336 176Z', '#7a3f22') +
      oval(309, 176, 27, 6.4, '#cfcac0') +
      oval(309, 177, 23, 4.6, '#c99b68') +
      line('M302 160q-6-8 0-15M316 160q-6-8 0-15', '#ffffff', 3.4, 'opacity=".6"'),
    ring(5, (i) =>
      at(
        210 + i * 17,
        216 - (i % 2) * 5,
        1,
        oval(0, 4, 12, 5, '#cdbd93') + oval(0, 0, 12, 5, '#f0e6c8') + line('M-7 0H7M0-3V3', '#cdbd93', 1.4),
      ),
    ),
  ],
  items: [
    { x: 118, y: 178, title: 'world.buuz', text: 'world.buuzText', art: 1 },
    { x: 227, y: 142, title: 'world.airag', text: 'world.airagText', art: 2 },
    { x: 330, y: 168, title: 'world.milkTea', text: 'world.milkTeaText', art: 3 },
    { x: 244, y: 222, title: 'world.aaruul', text: 'world.aaruulText', art: 4 },
  ],
};

// ---------- 7. Сур, бөх ----------
const wrestler = (x, dir, color) =>
  at(
    x,
    262,
    0.95,
    `<g transform="scale(${dir} 1)">${p('M-16-4H2V4H-16ZM10-4H30V4H10Z', C.ink)}${line('M-8-4-6-44M18-4 6-44', C.skin, 13)}${line('M-6-34-4-52M10-34 4-52', color, 16)}${line('M0-50 12-92', C.skin, 22)}${line('M2-84 8-96 36-88', color, 13)}${line('M34-89 50-84', C.skin, 9)}${oval(20, -110, 10, 11.5, C.skin)}${p('M8-106Q6-124 21-124 31-123 31-114 25-119 18-117 15-112 14-104Z', C.ink)}</g>`,
  );
const naadam = {
  art: [
    shadow(52, 264, 40) +
      at(
        52,
        262,
        1.2,
        person({ deel: '#b3262d', arms: 'none' }) +
          line('M-16-102-30-92 2-90', '#8f1d24', 12) +
          line('M16-102 48-98', '#b3262d', 12) +
          oval(52, -98, 5, 5, C.skin),
      ) +
      line('M104 92Q134 144 104 196M104 92Q122 110 122 144T104 196', C.wood, 5) +
      line('M104 92 56 154 104 196', '#fffaf0', 1.6) +
      line('M58 154H144', C.ink, 2.6) +
      p('M144 149 154 154 144 159Z', C.ink),
    shadow(361, 264, 40) +
      ring(5, (i) => rect(325 + i * 14.4, 247, 13.6, 15, i % 2 ? C.red : C.cream, 3)) +
      ring(4, (i) => rect(332 + i * 14.4, 231, 13.6, 15, i % 2 ? C.cream : C.red, 3)) +
      ring(3, (i) => rect(339 + i * 14.4, 215, 13.6, 15, i % 2 ? C.red : C.cream, 3)),
    shadow(207, 266, 52) +
      wrestler(170, 1, C.blue) +
      wrestler(244, -1, C.red) +
      // Засуул: бөхийнхөө малгайг барьж зогсоно
      shadow(302, 264, 24) +
      at(
        302,
        262,
        0.85,
        line('M17-102 31-80 20-66', '#2f6b57', 12) +
          oval(19, -65, 4.6, 4.6, C.skin) +
          person({ deel: '#2f6b57', arms: 'none' }) +
          at(-35, 26, 0.75, HATS.janjin(C.red)) +
          line('M-16-102-30-80-33-78', '#2f6b57', 12) +
          oval(-36, -79, 5, 5, C.skin),
      ),
  ],
  items: [
    { x: 52, y: 210, title: 'act.surArchery', text: 'world.surArcheryText', fx: () => sfx.playBow() },
    { x: 207, y: 220, art: 2, title: 'world.mongolianWrestling', text: 'world.mongolianWrestlingText' },
  ],
};

// ---------- 8. Газрын зураг ----------
const geo = (lon, lat) => geoToLocal(lon, lat).map((v, i) => +(i ? 156 + v * 22.5 : 200 + v * 22.5).toFixed(1));
const track = (pts) => 'M' + pts.map(([lon, lat]) => geo(lon, lat).join(' ')).join('L');
const pin = (lon, lat, color) => {
  const [x, y] = geo(lon, lat);
  return p(`M${x} ${y}l-7-13a8 8 0 1 1 14 0z`, color) + `<circle cx="${x}" cy="${y - 16}" r="3" fill="${C.cream}"/>`;
};
const PEOPLES = [
  [104, 47, C.red, 'act.khalkh', 'world.theLargestGroupTheyLive'],
  [89.5, 48.5, '#2f7d70', 'world.kazakh', 'world.ofTurkicOriginTheyLive'],
  [99.3, 51.1, '#6b4a94', 'world.tsaatanDarkhad', 'world.theyHerdReindeerInThe'],
  [109.6, 48.8, C.blue, 'act.buryat', 'world.theyLiveInTheNorth'],
  [113.6, 45.7, '#a13a63', 'act.dariganga', 'world.theyLiveInTheSouth'],
];
const ethnic = {
  art: [
    p(track(MONGOLIA) + 'Z', '#5a3a22', 'transform="translate(0 7)"') +
      p(track(MONGOLIA) + 'Z', '#b9ab6c', `stroke="${C.dark}" stroke-width="2.4" stroke-linejoin="round"`) +
      line(PROVINCE_LINES.map(track).join(''), '#6b5434', 1, 'opacity=".7"') +
      Object.values(LAKES)
        .map((l) => p(track(l) + 'Z', '#2f6ea3', 'stroke="#214f78" stroke-width=".8"'))
        .join(''),
    ...PEOPLES.map(([lon, lat, color]) => pin(lon, lat, color)),
  ],
  items: PEOPLES.map(([lon, lat, , title, text], i) => {
    const [x, y] = geo(lon, lat);
    return { x, y: y - 14, title, text, art: i + 1 };
  }),
};

// ---------- 9. Шагай, шатар, оньс ----------
const BONE = '#f0e4c8',
  HOLLOW = '#b99f70';
const bone = (x, y, mark) =>
  at(
    x,
    y,
    1,
    shadow(0, 20, 28) +
      p(
        'M-27-9Q-27-20-14-18 0-13 14-18 27-20 27-9 23 1 27 11 25 20 13 17 0 13-13 17-25 20-27 11-23 1-27-9Z',
        BONE,
        `stroke="${HOLLOW}" stroke-width="2"`,
      ) +
      mark,
  );
const games = {
  art: [
    shadow(200, 272, 176) +
      p('M44 162H356L390 238H10Z', '#8a4a30') +
      rect(10, 238, 380, 12, '#5a3020', 2) +
      rect(30, 250, 12, 22, '#5a3020') +
      rect(358, 250, 12, 22, '#5a3020'),
    // Дөрвөн тал: морь (S ирмэг), тэмээ (нарийн хонхор), хонь (товгор), ямаа (гүн хонхор)
    bone(155, 176, line('M-16 6Q-6-10 2 0T17-6', HOLLOW, 4)) +
      bone(221, 176, oval(0, 0, 15, 6, HOLLOW)) +
      bone(152, 214, `<path d="M-14 4Q0-12 14 4" fill="none" stroke="#fffaf0" stroke-width="6" stroke-linecap="round"/>`) +
      bone(224, 214, oval(0, 0, 13, 9, HOLLOW) + oval(0, 2, 8, 5, '#94794a')),
    p('M28 226 48 186H112L108 226Z', C.dark) +
      ring(16, (i) => {
        const [r, c] = [Math.floor(i / 4), i % 4];
        const px = (u, v) => `${(50 - v * 19 + u * (60 + v * 17)).toFixed(1)} ${(189 + v * 34).toFixed(1)}`;
        const [u, v] = [c / 4, r / 4];
        return p(`M${px(u, v)}L${px(u + 0.25, v)} ${px(u + 0.25, v + 0.25)} ${px(u, v + 0.25)}Z`, (r + c) % 2 ? '#8a5a34' : '#ecdcb4');
      }) +
      inset(ANIMAL_ICONS['act.horse'], 40, 164, 36, 25, 'style="color:#f3e6c4"') +
      inset(ANIMAL_ICONS['act.camel'], 74, 184, 36, 25, 'style="color:#7a2f24"'),
    at(
      326,
      176,
      1,
      shadow(0, 44, 38) +
        rect(-40, -9, 80, 18, '#b98a52', 2) +
        rect(-9, -40, 18, 80, '#94612f', 2) +
        p('M-30 18-16 30 32-16 18-30Z', '#d3aa6e') +
        rect(-9, -9, 18, 18, '#7a4a24', 1),
    ),
  ],
  items: [
    { x: 188, y: 195, title: 'world.shagai', glossary: 'shagai', art: 1 },
    { x: 78, y: 222, title: 'world.mongolianChess', text: 'world.mongolianChessText', art: 2 },
    { x: 326, y: 226, title: 'world.puzzleToy', text: 'world.puzzleToyText', art: 3 },
  ],
};

// ---------- 10. Бичгийн хөшөө, яст мэлхий, ном ----------
const history = {
  art: [
    shadow(200, 264, 62) +
      rect(146, 246, 108, 16, C.stoneD, 2) +
      rect(156, 44, 88, 204, '#a9a59d', 6) +
      rect(164, 52, 72, 188, '#efe8d8', 3) +
      line('M170 58h60v176h-60z', C.gold, 1.6),
    shadow(74, 264, 62) +
      oval(38, 254, 14, 8, C.stoneD) +
      oval(104, 254, 14, 8, C.stoneD) +
      p('M14 250Q20 206 70 204T126 250Z', C.stone) +
      line('M34 246 48 214M70 248V206M106 246 92 214M24 232H116', C.stoneD, 2.4) +
      p('M118 246Q122 220 140 220 152 224 148 236 140 246 122 250Z', C.stone) +
      `<circle cx="140" cy="230" r="2" fill="${C.ink}"/>` +
      rect(50, 190, 40, 16, C.stoneD, 2),
    shadow(326, 264, 44) +
      line('M326 262V214M304 262H348', C.wood, 8) +
      p('M276 196 326 208 376 196V160L326 172 276 160Z', '#7a2a24') +
      p('M280 192 326 203V168L280 157Z', '#f0e6cc') +
      p('M372 192 326 203V168L372 157Z', '#e4d8b8') +
      line('M290 166v20M299 168v18M308 170v20M317 172v17M335 172v18M344 170v20M353 168v17M362 166v20', C.ink, 2.2),
  ],
  items: [
    { x: 200, y: 254, title: 'world.mongolianScript', text: 'world.mongolianScriptText' },
    { x: 66, y: 230, title: 'world.kharkhorum', text: 'world.kharkhorumText' },
    { x: 326, y: 226, title: 'world.theSecretHistory', text: 'world.theSecretHistoryText' },
  ],
};

const SCENES = { symbols, music, home, clothes, animals, food, naadam, ethnic, games, history };

/** Өртөөний зураг: { svg, items: [{ x, y (400×300-д), title, text, glossary, fx, art }] } */
export function scene2d(id) {
  const { art, items } = SCENES[id];
  const list = items.map((it, i) => ({ art: i, ...it }));
  const groups = art.map((body, i) => {
    const k = list.findIndex((it) => it.art === i);
    return k < 0 ? `<g>${body}</g>` : `<g data-item="${k}">${body}</g>`;
  });
  return { svg: `<svg viewBox="0 0 400 300" aria-hidden="true" focusable="false">${groups.join('')}</svg>`, items: list };
}
