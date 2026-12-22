// i18n шалгалт (`npm run lint`-ийн хэсэг): түлхүүр mn/en-д тохирсон, кодод хатуу бичсэн кирилл текст байхгүй.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import MN from '../src/i18n/mn.js';
import EN from '../src/i18n/en.js';

const espree = createRequire(createRequire(import.meta.url).resolve('eslint'))('espree');
const CYRILLIC = /[А-Яа-яӨөҮүЁё]/;
const KEY = /^(ui|webgl|env|quality|cert|act|world|ger|season|icon|gloss|journey|read)\.[a-zA-Z0-9]+$/;
const MIXED = new Set(['ui.language', 'act.forExample']); // англиар ч кирилл байх ёстой: «Хэл · Language», нэрийн жишээ
const problems = [];
const used = new Set();

for (const k of Object.keys(MN)) if (!(k in EN)) problems.push(`en.js: «${k}» алга`);
for (const k of Object.keys(EN)) if (!(k in MN)) problems.push(`mn.js: «${k}» алга`);
for (const [k, v] of Object.entries(EN)) {
  if (CYRILLIC.test(v) && !MIXED.has(k)) problems.push(`en.js: «${k}» дотор кирилл текст`);
  const vars = (s) => (s?.match(/\{\w+\}/g) || []).sort().join();
  if (vars(v) !== vars(MN[k])) problems.push(`«${k}»: {хувьсагч} mn/en-д зөрүүтэй`);
}

// Код: мөр ба загвар (template) доторх кирилл. GLSL шэйдэрийн тайлбар, «i18n-ok» гэсэн мөрийг алгасна.
const files = fs.readdirSync('src', { recursive: true }).filter((f) => f.endsWith('.js') && !f.startsWith('i18n'));
for (const f of files) {
  const text = fs.readFileSync(path.join('src', f), 'utf8');
  const lines = text.split('\n');
  const bare = (s) => s.replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  const walk = (n) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(walk);
    const values = n.type === 'Literal' && typeof n.value === 'string' ? [n.value] : n.type === 'TemplateElement' ? [n.value.cooked] : [];
    for (const v of values) {
      if (KEY.test(v)) {
        used.add(v);
        if (!(v in MN)) problems.push(`src/${f}:${n.loc.start.line} тодорхойгүй түлхүүр «${v}»`);
      } else if (CYRILLIC.test(bare(v)) && !lines[n.loc.start.line - 1].includes('i18n-ok')) {
        problems.push(`src/${f}:${n.loc.start.line} хатуу бичсэн текст «${bare(v).trim().slice(0, 40)}»`);
      }
    }
    for (const k in n) if (k !== 'loc') walk(n[k]);
  };
  walk(espree.parse(text, { ecmaVersion: 'latest', sourceType: 'module', loc: true }));
}

// HTML: монгол текст бүр mn.js-д байх ёстой (англи орчуулгыг утгаар нь олдог)
const byText = new Map(Object.entries(MN).map(([k, v]) => [v, k]));
for (const page of ['index.html', 'public/404.html'].filter((p) => fs.existsSync(p))) {
  const html = fs.readFileSync(page, 'utf8').replace(/<!--[\s\S]*?-->|<noscript>[\s\S]*?<\/noscript>|<(script|style)[\s\S]*?<\/\1>/g, '');
  const whole = [...html.matchAll(/data-html[^>]*>([\s\S]*?)<\/(?:p|h2)>/g)].map((m) => m[1].trim());
  const rest = html.replace(/data-html[^>]*>[\s\S]*?<\/(?:p|h2)>/g, '>');
  const texts = [...rest.matchAll(/>([^<>]+)</g), ...rest.matchAll(/(?:aria-label|data-tip|placeholder|title|content|alt)="([^"]+)"/g)].map(
    (m) => m[1].trim(),
  );
  if (page === 'index.html') {
    for (const t of [...whole, ...texts].filter((s) => CYRILLIC.test(s))) {
      if (byText.has(t)) used.add(byText.get(t));
      else problems.push(`${page}: mn.js-д алга «${t.slice(0, 50)}»`);
    }
  }
}
for (const k of Object.keys(MN)) if (!used.has(k)) problems.push(`mn.js: ашиглагдаагүй «${k}»`);

if (problems.length) {
  console.error(`i18n: ${problems.length} асуудал\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`i18n: ${Object.keys(MN).length} түлхүүр, MN = EN ✓`);
