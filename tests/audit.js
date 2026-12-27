// Дэлгэц бүрийн шалгалт: байрлал (хальсан, давхацсан, <44 px товч, <14 px текст) ба axe-core.
import AxeBuilder from '@axe-core/playwright';
import { expect } from './fixtures.js';

/** Хөтөч дотор ажиллана: асуудлын жагсаалт буцаана */
function scan() {
  const out = [];
  const W = innerWidth,
    H = innerHeight;
  const name = (e) =>
    `${e.tagName.toLowerCase()}${e.id ? '#' + e.id : ''}${typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} «${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24)}»`;
  // Идэвхтэй давхарга: нээлттэй харилцах цонх байвал зөвхөн түүнийг шалгана
  const dialogs = [...document.querySelectorAll('[role=dialog]')].filter((d) => !d.classList.contains('hidden'));
  const intro = document.getElementById('intro');
  const root = dialogs.at(-1) || (intro && !intro.classList.contains('hidden') ? intro : document.body);
  const shown = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const scroller = (e) => {
    for (let p = e.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflow)) return p;
    return null;
  };
  // Гүйлгэдэг хайрцагт байгаа бол харагдах хэсгээр нь
  const inView = (e, r) => {
    const s = scroller(e);
    if (!s) return true;
    const q = s.getBoundingClientRect();
    return r.bottom > q.top + 4 && r.top < q.bottom - 4 && r.right > q.left + 4 && r.left < q.right - 4;
  };

  // Орчуулагдаагүй түлхүүр («world.shagai» г.м.) текст, шинжийн аль алинд нь үлдээгүй — нуугдсан хэсэгт ч
  const KEY = /(?:^|[^\w./])((?:ui|webgl|env|quality|cert|act|world|ger|season|icon|gloss|journey|read)\.[a-z][a-zA-Z0-9]*)/;
  const words = [document.title];
  const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (texts.nextNode()) if (!texts.currentNode.parentElement.closest('script, style')) words.push(texts.currentNode.nodeValue);
  for (const e of document.body.querySelectorAll('*'))
    for (const a of ['aria-label', 'aria-valuetext', 'title', 'alt', 'placeholder', 'data-tip']) words.push(e.getAttribute(a) || '');
  for (const k of new Set(words.map((w) => w.match(KEY)?.[1]).filter(Boolean))) out.push(`орчуулагдаагүй түлхүүр: ${k}`);

  if (document.documentElement.scrollWidth > W) out.push(`хуудас хажуу тийш хальсан: ${document.documentElement.scrollWidth} > ${W}`);
  const all = [...root.querySelectorAll('*')].filter((e) => shown(e) && !e.closest('[aria-hidden=true]') && !e.closest('.sr-only'));
  // .term — өгүүлбэр доторх үг: ::after-ээр 44 px болгосон тул хэмжээг доор тусад нь шалгана
  for (const e of all.filter((x) => x.matches('.term')))
    if (parseFloat(getComputedStyle(e, '::after').minHeight) < 44) out.push(`товшилт <44: ${name(e)}`);
  const controls = all.filter(
    (e) =>
      e.matches('button, a[href], input, select, textarea, [role=button], [role=slider], [tabindex="0"]') &&
      !(e.id === 'card') &&
      !e.matches('.term'),
  );

  for (const e of controls) {
    const r = e.getBoundingClientRect();
    if (r.width < 43.5 || r.height < 43.5) out.push(`товшилт <44: ${name(e)} ${r.width.toFixed(0)}×${r.height.toFixed(0)}`);
    const s = scroller(e);
    if (!s && (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1))
      out.push(`дэлгэцээс гарсан: ${name(e)} [${[r.left, r.top, r.right, r.bottom].map(Math.round)}]`);
  }
  // Удирдлагууд хоорондоо давхцахгүй
  const boxes = controls.map((e) => [e, e.getBoundingClientRect()]).filter(([e, r]) => inView(e, r));
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      const [a, p] = boxes[i],
        [b, q] = boxes[j];
      if (a.contains(b) || b.contains(a)) continue;
      // Тойм зургийн тэмдэг: давхцсан хэсэгт хамгийн ойр нь сонгогддог (map.js) тул төв хооронд 24px хангалттай
      if (a.matches('.pin') && b.matches('.pin') && Math.hypot(p.x - q.x, p.y - q.y) >= 24) continue;
      const ox = Math.min(p.right, q.right) - Math.max(p.left, q.left),
        oy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (ox > 2 && oy > 2 && scroller(a) === scroller(b))
        out.push(`давхацсан: ${name(a)} × ${name(b)} (${ox.toFixed(0)}×${oy.toFixed(0)})`);
    }
  // Том хэсгүүд давхцахгүй
  if (root === document.body) {
    const parts = ['.brand', '#hud #progress .track', '.hud-right', '#card', '#inside', '#photo-bar', '#map-head', '#map-legend', '#toast']
      .map((s) => document.querySelector(s))
      .filter((e) => e && shown(e))
      .map((e) => [e, e.getBoundingClientRect()])
      .filter(([, r]) => r.width && r.height);
    for (const [e, r] of parts)
      if (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1) out.push(`хэсэг дэлгэцээс гарсан: ${name(e)}`);
    for (let i = 0; i < parts.length; i++)
      for (let j = i + 1; j < parts.length; j++) {
        const [a, p] = parts[i],
          [b, q] = parts[j];
        if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 2 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 2)
          out.push(`хэсэг давхацсан: ${name(a)} × ${name(b)}`);
      }
  }
  // Текст: хэмжээ, тасрах, тоо + нэгжийн зай
  for (const e of all) {
    const own = [...e.childNodes].filter((n) => n.nodeType === 3 && n.nodeValue.trim());
    if (!own.length) continue;
    const st = getComputedStyle(e);
    let px = parseFloat(st.fontSize);
    if (e instanceof SVGElement && e.getScreenCTM) px *= Math.abs(e.getScreenCTM().a);
    if (e.getBoundingClientRect().width <= 1) continue; // дэлгэц уншигчид зориулж нуусан
    if (px < 13.9) out.push(`текст <14px: ${name(e)} ${px.toFixed(1)}`);
    if (e instanceof HTMLElement && st.overflowX !== 'visible' && e.scrollWidth > e.clientWidth + 2 && !/auto|scroll/.test(st.overflowX))
      out.push(`текст тасарсан: ${name(e)}`);
  }
  const glued = root.innerText.match(/\d(онд|он|өртөө|шагай|асуулт|нээлт|удаа|сек|stations|questions|shagai)/gi);
  const gluedRaw = [...root.querySelectorAll('.hero, .intro-stats, .counter, .card-step')]
    .filter(shown)
    .map((e) => e.textContent.match(/\d(онд|он|өртөө|шагай|асуулт|stations|questions|shagai)/i)?.[0])
    .filter(Boolean);
  for (const g of [...(glued || []), ...gluedRaw]) out.push(`тоо, нэгж наалдсан: ${g}`);
  return [...new Set(out)];
}

/** Хөдөлгөөн дуустал хүлээгээд дэлгэцийг шалгана */
export async function audit(page, label, { axe = true } = {}) {
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); // байрлал тогтоно
  await page.evaluate(() =>
    Promise.race([
      Promise.all(
        document
          .getAnimations()
          .filter(
            (a) =>
              !a.effect?.target?.closest('#stage2d, .intro-sky, .intro-land, .intro-dark') &&
              a.effect?.getComputedTiming().endTime < 5000 &&
              a.playState === 'running',
          )
          .map((a) => a.finished.catch(() => {})),
      ),
      new Promise((r) => setTimeout(r, 2500)),
    ]),
  );
  expect.soft(await page.evaluate(scan), `${label}: байрлал`).toEqual([]);
  if (!axe) return;
  const res = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
  const bad = res.violations.filter((v) => ['serious', 'critical'].includes(v.impact));
  expect
    .soft(
      bad.map((v) => `${v.id}: ${v.nodes.map((n) => `${n.target} ${(n.any[0]?.message || '').slice(0, 130)}`).join(' | ')}`),
      `${label}: axe`,
    )
    .toEqual([]);
}
