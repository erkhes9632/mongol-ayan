// dist/index.html → dist/en/index.html: англи гарчиг, тайлбар, OG, canonical, текст (vite.config.js бүтээх үед дуудна).
import MN from '../src/i18n/mn.js';
import EN from '../src/i18n/en.js';

const SITE = 'https://mongolayan.xyz/';
const byText = new Map(Object.entries(MN).map(([k, v]) => [v, EN[k]]));
const en = (t) => byText.get(t.trim());

/** @param {string} html монгол хуудас  @param {string[]} assets dist/assets дахь файлын нэрс */
export function englishPage(html, assets) {
  const swap = (from, to) => {
    if (!html.includes(from)) throw new Error(`english-page: «${from}» олдсонгүй`);
    html = html.replaceAll(from, to);
  };
  html = html.replace(/<!--[\s\S]*?-->\s*/g, '');
  // Текст: тэмдэглэгээтэй хэсэг, дараа нь энгийн текст, шинж ба JSON-LD-ийн утга
  html = html.replace(/(data-html[^>]*>)([\s\S]*?)(<\/(?:p|h2)>)/g, (m, a, t, b) => a + (en(t) ?? t) + b);
  html = html.replace(/>([^<>]+)</g, (m, t) => (en(t) ? `>${t.replace(t.trim(), () => en(t))}<` : m));
  html = html.replace(/"([^"<>]+)"/g, (m, t) => (en(t) ? `"${en(t)}"` : m));
  swap('Энэ сайтыг үзэхийн тулд хөтөч дээрээ JavaScript-ийг асаана уу.', 'Please turn on JavaScript in your browser to see this site.');
  swap('<html lang="mn">', '<html lang="en">');
  swap('class="lang-toggle" lang="en">English<', 'class="lang-toggle" lang="mn">Монгол<');
  // Хаяг
  swap(`rel="canonical" href="${SITE}"`, `rel="canonical" href="${SITE}en/"`);
  swap(`property="og:url" content="${SITE}"`, `property="og:url" content="${SITE}en/"`);
  swap(`name="twitter:url" content="${SITE}"`, `name="twitter:url" content="${SITE}en/"`);
  swap('property="og:locale" content="mn_MN"', 'property="og:locale" content="en_US"');
  swap('property="og:locale:alternate" content="en_US"', 'property="og:locale:alternate" content="mn_MN"');
  swap('/brand/og-image.png', '/brand/og-image-en.png');
  swap('/manifest.webmanifest', '/manifest-en.webmanifest');
  html = html.replace(/("@type": "LearningResource"[\s\S]*?"url": ")[^"]+/, `$1${SITE}en/`);
  swap('"inLanguage": "mn"', '"inLanguage": "en"');
  // Кирилл фонтыг урьдчилж татахгүй; гарчгийн латин фонтыг татна
  html = html.replace(/\s*<link rel="preload"[^>]*cyrillic[^>]*>/g, '');
  const title = assets.find((f) => /^yeseva-one-latin-400-normal.*\.woff2$/.test(f));
  html = html.replace(
    /(\s*)(<link rel="preload"[^>]*onest-latin[^>]*>)/,
    `$1$2$1<link rel="preload" href="/assets/${title}" as="font" type="font/woff2" crossorigin>`,
  );
  const left = html.replace(/<script>[\s\S]*?<\/script>/g, '').match(/[^<>"]*[А-Яа-яӨөҮүЁё][^<>"]*/g) || [];
  const extra = left.map((t) => t.trim()).filter((t) => !['Монгол', EN['ui.language']].includes(t));
  if (extra.length) throw new Error(`english-page: орчуулаагүй текст: ${extra.join(' | ')}`);
  return html;
}
