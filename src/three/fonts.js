// Монгол бичгийн фонт: 3D текстурт зурахаас өмнө ачаална.
import { tr } from '../i18n.js';

export const MONGOL_FONT = '"Noto Sans Mongolian"';
let mongolFontReady = false;
export async function loadFonts() {
  const t = (ms) => new Promise((r) => setTimeout(() => r([]), ms));
  try {
    const [faces] = await Promise.all([
      Promise.race([document.fonts.load(`64px ${MONGOL_FONT}`, 'ᠮᠣᠩᠭᠣᠯ'), t(4000)]),
      Promise.race([document.fonts.load('50px "Yeseva One"', tr('ui.mongolAyan') + ' 0123'), t(3000)]),
      Promise.race([document.fonts.load('600 40px "Onest Variable"', tr('ui.mongolAyan')), t(3000)]),
    ]);
    mongolFontReady = faces.length > 0;
  } catch {
    mongolFontReady = false;
  }
}

/** Монгол бичгийн фонт ачаалагдсан эсэх (үгүй бол хөшөөнд хээ зурна) */
export const fontReady = () => mongolFontReady;
