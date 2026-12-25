// Гэрчилгээ — canvas дээр зурж PNG болгоно (татах, хуваалцах).
import { tr } from './i18n.js';
import { loadMark } from './brand.js';
import { SITE_HOST } from './site.js';

const W = 1600,
  H = 1130;
const INK = '#22180f',
  BLUE = '#0f3a68',
  RED = '#b3262d',
  GOLD = '#b8862a',
  FELT = '#f6f0e4',
  MUTED = '#6b5744';
const DISPLAY = '"Yeseva One", Georgia, serif';
const BODY = '"Onest Variable", Onest, system-ui, sans-serif';
const MONGOL = '"Noto Sans Mongolian", "Mongolian Baiti", serif';

let mark = null; // брэнд тэмдэг, ensureCertAssets-д бэлдэнэ

/** Фонт, брэнд тэмдгийг зурахаас өмнө ачаална */
export async function ensureCertAssets() {
  mark = await loadMark();
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load(`80px ${DISPLAY}`, 'Монгол Аян Ө Ү'), // i18n-ok: фонтын жишээ үсэг
        document.fonts.load(`30px ${BODY}`, 'Өү'), // i18n-ok
        document.fonts.load(`60px ${MONGOL}`, 'ᠮᠣᠩᠭᠣᠯ'),
      ]),
      new Promise((r) => setTimeout(r, 3000)),
    ]);
  } catch {
    /* фонтгүй ч зурна */
  }
}

// Түмэн насан түлхүүр хээ (булан)
function key(g, x, y, s, rot) {
  g.save();
  g.translate(x, y);
  g.rotate(rot);
  g.scale(s, s);
  g.beginPath();
  g.moveTo(0, 40);
  g.lineTo(0, 0);
  g.lineTo(40, 0);
  g.lineTo(40, 30);
  g.lineTo(12, 30);
  g.lineTo(12, 12);
  g.lineTo(28, 12);
  g.lineTo(28, 20);
  g.restore();
  g.stroke();
}

function wrap(g, text, x, y, maxW, lh) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (g.measureText(t).width > maxW && line) {
      g.fillText(line, x, y);
      line = w;
      y += lh;
    } else line = t;
  }
  g.fillText(line, x, y);
}

export function drawCert(canvas, { name, shagai, found, total, date }) {
  const g = canvas.getContext('2d');
  canvas.width = W;
  canvas.height = H;
  // Эсгий цаас
  g.fillStyle = FELT;
  g.fillRect(0, 0, W, H);
  const grd = g.createRadialGradient(W / 2, H * 0.4, 100, W / 2, H / 2, W * 0.7);
  grd.addColorStop(0, 'rgba(255,255,255,.55)');
  grd.addColorStop(1, 'rgba(122,85,54,.10)');
  g.fillStyle = grd;
  g.fillRect(0, 0, W, H);
  // Хүрээ: бэх + алтан нарийн шугам + булангийн хээ
  g.strokeStyle = BLUE;
  g.lineWidth = 14;
  g.strokeRect(36, 36, W - 72, H - 72);
  g.strokeStyle = GOLD;
  g.lineWidth = 2;
  g.strokeRect(66, 66, W - 132, H - 132);
  g.lineWidth = 3;
  g.lineCap = 'square';
  key(g, 84, 84, 1.3, 0);
  key(g, W - 84, 84, 1.3, Math.PI / 2);
  key(g, W - 84, H - 84, 1.3, Math.PI);
  key(g, 84, H - 84, 1.3, -Math.PI / 2);

  // Зүүн талд босоо монгол бичиг
  g.save();
  g.translate(190, 170);
  g.rotate(Math.PI / 2);
  g.fillStyle = BLUE;
  g.font = `64px ${MONGOL}`;
  g.textBaseline = 'middle';
  g.fillText('ᠮᠣᠩᠭᠣᠯ ᠠᠶᠠᠨ', 0, 0);
  g.restore();
  g.fillStyle = GOLD;
  g.fillRect(250, 170, 2, H - 340);

  const cx = W / 2 + 70;
  if (mark) g.drawImage(mark, cx - 105, 90, 210, 210);
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  if ('letterSpacing' in g) g.letterSpacing = '10px';
  g.fillStyle = RED;
  g.font = `600 28px ${BODY}`;
  g.fillText(tr('cert.certificate'), cx + 5, 340);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.fillStyle = BLUE;
  g.font = `84px ${DISPLAY}`;
  g.fillText(tr('cert.envoyOfMongolianCulture'), cx, 450);

  g.fillStyle = MUTED;
  g.font = `400 28px ${BODY}`;
  g.fillText(tr('cert.thisCertificateIsAwardedTo'), cx, 540);
  const who = (name || '').trim() || tr('cert.traveller');
  let fs = 92;
  g.font = `${fs}px ${DISPLAY}`;
  while (g.measureText(who).width > 980 && fs > 40) {
    fs -= 4;
    g.font = `${fs}px ${DISPLAY}`;
  }
  g.fillStyle = INK;
  g.fillText(who, cx, 650);
  g.fillStyle = GOLD;
  g.fillRect(cx - 360, 685, 720, 2);

  g.fillStyle = INK;
  g.font = `400 30px ${BODY}`;
  wrap(g, tr('cert.forCompletingAll10Stations'), cx, 760, 900, 44);

  // Тоо
  const stats = [
    [String(shagai), tr('ui.shagai')],
    ...(total ? [[`${found}/${total}`, tr('cert.discoveries')]] : []),
    ['10', tr('ui.stations')],
  ];
  const gap = 260,
    x0 = cx - ((stats.length - 1) * gap) / 2;
  stats.forEach(([n, l], k) => {
    g.fillStyle = RED;
    g.font = `64px ${DISPLAY}`;
    g.fillText(n, x0 + k * gap, 930);
    g.fillStyle = MUTED;
    g.font = `600 22px ${BODY}`;
    g.fillText(l.toUpperCase(), x0 + k * gap, 966);
  });

  g.textAlign = 'left';
  g.fillStyle = MUTED;
  g.font = `400 22px ${BODY}`;
  g.fillText(date, 300, H - 110);
  g.textAlign = 'right';
  g.fillText(SITE_HOST, W - 110, H - 110);
}

/**
 * Зургийн горимын ил захидал: зураг + эсгий хүрээ + гарчиг. photo — dataURL (3D canvas эсвэл 2D тайз)
 * caption: { place, when, date }
 */
export async function drawPostcard(photo, { place, when, date }) {
  await ensureCertAssets();
  const img = await new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = photo;
  });
  const PW = 1600,
    PH = 1100,
    pad = 36,
    ih = 880;
  const c = document.createElement('canvas');
  c.width = PW;
  c.height = PH;
  const g = c.getContext('2d');
  g.fillStyle = FELT;
  g.fillRect(0, 0, PW, PH);
  // Зураг: cover-crop
  const iw = PW - pad * 2,
    ar = iw / ih,
    sar = img.width / img.height;
  let sw = img.width,
    sh = img.height,
    sx = 0,
    sy = 0;
  if (sar > ar) {
    sw = img.height * ar;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / ar;
    sy = (img.height - sh) / 2;
  }
  g.drawImage(img, sx, sy, sw, sh, pad, pad, iw, ih);
  g.strokeStyle = 'rgba(34,24,15,.25)';
  g.lineWidth = 2;
  g.strokeRect(pad, pad, iw, ih);
  // Гарчиг
  const y0 = pad + ih;
  if (mark) g.drawImage(mark, pad - 6, y0 + 14, 150, 150);
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.font = `58px ${DISPLAY}`;
  const [first, second] = tr('ui.mongolAyan').split(' ');
  g.fillStyle = BLUE;
  g.fillText(first + ' ', pad + 158, y0 + 92);
  g.fillStyle = RED;
  g.fillText(second, pad + 158 + g.measureText(first + ' ').width, y0 + 92);
  g.fillStyle = MUTED;
  g.font = `400 28px ${BODY}`;
  g.fillText(`${place} · ${when}`, pad + 160, y0 + 140);
  g.textAlign = 'right';
  g.fillStyle = RED;
  g.font = `600 22px ${BODY}`;
  if ('letterSpacing' in g) g.letterSpacing = '6px';
  g.fillText(tr('cert.postcard'), PW - pad, y0 + 88);
  if ('letterSpacing' in g) g.letterSpacing = '0px';
  g.fillStyle = MUTED;
  g.font = `400 22px ${BODY}`;
  g.fillText(date, PW - pad, y0 + 132);
  g.fillText(SITE_HOST, PW - pad, y0 + 164);
  return c;
}
