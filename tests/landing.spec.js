// Нүүр хуудас: MN/EN, хэл солих, байрлал ба хүртээмж.
import { test, expect, IDS } from './fixtures.js';
import { audit } from './audit.js';

for (const [lang, start, other] of [
  ['mn', '2D аяллыг эхлүүлэх', 'English'],
  ['en', 'Begin the 2D journey', 'Монгол'],
]) {
  test(`нүүр хуудас (${lang})`, async ({ page, tour }) => {
    await tour.land({ lang });
    await expect(page.locator('#start')).toHaveText(start);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page.locator('#lang-toggle')).toHaveText(other);
    await audit(page, `нүүр ${lang}`);
    await page.click('#lang-toggle');
    await expect(page.locator('#lang-toggle')).toHaveText(other === 'English' ? 'Монгол' : 'English');
    await expect(page.locator('html')).toHaveAttribute('lang', lang === 'mn' ? 'en' : 'mn');
  });
}

test('шөнө, өвлийн нүүр хуудас уншигдана', async ({ page, tour }) => {
  await tour.land({ env: 'season=winter&hour=13&weather=snow' });
  await audit(page, 'нүүр өвөл');
  await page.goto('/?2d&season=summer&hour=1&weather=clear');
  await expect(page.locator('#start')).toBeEnabled();
  await audit(page, 'нүүр шөнө');
});

test('эвдэрсэн localStorage-тэй ч ажиллана', async ({ page, tour }) => {
  await tour.start({
    seed: { 'mongol-ayan-progress': '{oops', 'mongol-ayan-found': 'null', 'mongol-ayan-actions': '5', 'mongol-ayan-mix': '[' },
  });
  await expect(page.locator('#c-num')).toHaveText('01');
  expect(IDS).toHaveLength(10);
});

test('хадгалах сан хаалттай үед ч аялал, сорил, хэл солих ажиллана', async ({ page }) => {
  await page.addInitScript(() => {
    for (const name of ['localStorage', 'sessionStorage'])
      Object.defineProperty(window, name, {
        get() {
          throw new DOMException('denied', 'SecurityError');
        },
      });
  });
  await page.goto('/?2d&lang=mn');
  await page.click('#lang-toggle');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.click('#start');
  await page.click('#quiz-btn');
  for (let q = 0; q < 3; q++) {
    await page.locator('.answer[data-ok="1"]').click();
    await page.locator('.next-q').click();
  }
  await expect(page.locator('#shagai-count b')).toHaveText('1');
});

test('гараар: Tab-аар товч бүрд хүрч, фокус харагдана, Enter-ээр эхэлнэ', async ({ page, tour }) => {
  await tour.land();
  for (let n = 0; n < 12; n++) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => {
      const e = document.activeElement,
        s = getComputedStyle(e);
      return { id: e.id, ring: (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none' };
    });
    if (at.id) expect(at.ring, `#${at.id}: фокус харагдана`).toBe(true);
    if (at.id === 'start') break;
  }
  await expect(page.locator('#start')).toBeFocused();
  await page.keyboard.press('Enter');
  await tour.settled();
});

test('«Эхлүүлэх» товч идэвхжсэнээс хойш байрнаасаа хөдлөхгүй', async ({ page, tour }) => {
  await tour.land();
  const top = () =>
    page.locator('#start').evaluate((e) => {
      let y = 0;
      for (let n = e; n; n = n.offsetParent) y += n.offsetTop;
      return y;
    });
  await page.evaluate(() => document.fonts.ready);
  const before = await top();
  await expect(page.locator('#load')).toBeHidden();
  expect(Math.abs((await top()) - before)).toBeLessThan(3);
});

test('нүүр хуудас: гарчиг тасрахгүй, юу ч давхцахгүй, тоонууд бүтэн — жижиг ба хэвтээ дэлгэц', async ({ page, tour }) => {
  for (const lang of ['mn', 'en']) {
    await tour.land({ lang });
    for (const [width, height] of [
      [320, 568],
      [360, 640],
      [390, 844],
      [412, 915],
      [667, 375],
      [844, 390],
      [768, 1024],
      [1280, 800],
    ]) {
      await page.setViewportSize({ width, height });
      const problems = () =>
        page.evaluate(() => {
          const out = [];
          const box = (s) => {
            const e = document.querySelector(s);
            return e?.checkVisibility() ? e.getBoundingClientRect() : null;
          };
          for (const w of document.querySelectorAll('#intro-title .w')) {
            const tops = [...w.querySelectorAll('.ch')].map((c) => Math.round(c.getBoundingClientRect().top));
            if (Math.max(...tops) - Math.min(...tops) > 2) out.push(`«${w.textContent}» тасарсан`);
          }
          const parts = ['.intro-mark', '#intro-title', '#intro-lead', '#start', '.intro-links', '.intro-script .mongol-v', '.intro-stats']
            .map((s) => [s, box(s)])
            .filter(([, r]) => r?.width);
          parts.forEach(([a, p], i) => {
            if (p.left < 0 || p.right > innerWidth || p.top < 0 || p.bottom > innerHeight) out.push(`${a} дэлгэцээс гарсан`);
            for (const [b, q] of parts.slice(i + 1))
              if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1)
                out.push(`${a} × ${b}`);
          });
          return out;
        });
      await expect.soft.poll(problems, { message: `${lang} ${width}×${height}`, timeout: 4000 }).toEqual([]);
    }
  }
});
