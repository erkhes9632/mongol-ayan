// Нэр томьёо: текст доторх соёлын үгийг дардаг болгож, тайлбарыг жижиг цонхонд харуулна; бүтэн толь.
import { LANG } from '../i18n.js';
import { GLOSSARY } from '../i18n/glossary.js';
import { $, isOpen } from './dom.js';
import { openOverlay, closeOverlay } from './overlays.js';

const TERMS = GLOSSARY.map((g) => ({ id: g.id, ...g[LANG] }));
const BY_ID = new Map(TERMS.map((t) => [t.id, t]));
// Урт хэллэг түрүүлнэ («цагаан идээ» ← «идээ»). Монгол үгэнд нөхцөл залгагдана.
const FIND = new RegExp(
  `(?<!\\p{L})(?:${[...TERMS]
    .sort((a, b) => b.re.length - a.re.length)
    .map((t) => `(?<${t.id}>(?:${t.re})${LANG === 'mn' ? '\\p{L}*' : '(?!\\p{L})'})`)
    .join('|')})`,
  'giu',
);

/** root доторх нэр томьёо бүрийн эхний тохиолдлыг товч болгоно */
export function linkTerms(root) {
  const seen = new Set();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      n.parentElement.closest('button, h3, .mongol-v, .script-box') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const text = node.nodeValue;
    const parts = [];
    let at = 0;
    for (const m of text.matchAll(FIND)) {
      const id = Object.keys(m.groups).find((k) => m.groups[k] !== undefined);
      if (seen.has(id)) continue;
      seen.add(id);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'term';
      b.dataset.term = id;
      b.setAttribute('aria-haspopup', 'dialog');
      b.textContent = m[0];
      // Хаалт, цэг таслал үгтэйгээ нэг мөрөнд үлдэнэ: «(хийморь)» дундуураа тасрахгүй
      const end = m.index + m[0].length;
      const open = text.slice(at, m.index).match(/[([«“‘]+$/)?.[0] ?? '';
      const close = text.slice(end).match(/^[)\]»”’.,:;!?…]+/)?.[0] ?? '';
      const unit = document.createElement('span');
      unit.className = 'term-unit';
      unit.append(open, b, close);
      parts.push(text.slice(at, m.index - open.length), unit);
      at = end + close.length;
    }
    if (parts.length) node.replaceWith(...parts, text.slice(at));
  }
}

let from = null;
function show(button) {
  const t = BY_ID.get(button.dataset.term);
  from = button;
  $('gloss-t').textContent = t.t;
  $('gloss-d').textContent = t.d;
  const pop = $('gloss-pop');
  pop.classList.remove('hidden');
  // Үгийн доор (багтахгүй бол дээр), дэлгэц дотор
  const r = button.getBoundingClientRect();
  const { width: w, height: h } = pop.getBoundingClientRect();
  const x = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), innerWidth - w - 12);
  const below = r.bottom + 10;
  const y = below + h < innerHeight - 12 ? below : Math.max(12, r.top - h - 10);
  pop.style.left = x + 'px';
  pop.style.top = y + 'px';
  $('gloss-close').focus({ preventScroll: true });
}
function hideTerm(refocus = true) {
  if (!isOpen('gloss-pop')) return;
  $('gloss-pop').classList.add('hidden');
  if (refocus && from?.isConnected) from.focus({ preventScroll: true });
  from = null;
}

export function setupGlossary(app) {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.term');
    if (b) show(b);
  });
  $('gloss-close').onclick = () => hideTerm();
  document.addEventListener('pointerdown', (e) => {
    if (!e.target.closest('#gloss-pop, .term')) hideTerm(false);
  });
  // Esc эхлээд энэ цонхыг хаана (доорх харилцах цонх нээлттэй үлдэнэ)
  addEventListener(
    'keydown',
    (e) => {
      if (e.key !== 'Escape' || !isOpen('gloss-pop')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      hideTerm();
    },
    true,
  );
  addEventListener('resize', () => hideTerm(false));
  document.addEventListener('scroll', () => hideTerm(false), { capture: true, passive: true });

  app.openGlossary = (opener) => {
    const list = $('glossary-list');
    if (!list.childElementCount) {
      for (const t of [...TERMS].sort((a, b) => a.t.localeCompare(b.t, LANG))) {
        const row = document.createElement('div');
        const dt = document.createElement('dt');
        const dd = document.createElement('dd');
        dt.textContent = t.t;
        dd.textContent = t.d;
        row.append(dt, dd);
        list.append(row);
      }
    }
    openOverlay('glossary', opener);
    $('glossary-close').focus({ preventScroll: true });
  };
  $('glossary-close').onclick = () => closeOverlay('glossary');
  $('glossary').onclick = (e) => {
    if (e.target.id === 'glossary') closeOverlay('glossary');
  };
  linkTerms($('inside').querySelector('.customs'));
}
