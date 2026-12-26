// Нүүр хуудас: MN/EN, хэл солих, байрлал ба хүртээмж.
import { test, expect, IDS } from './fixtures.js';
import { audit } from './audit.js';

for (const [lang, start, other] of [
  ['mn', '2D аяллыг эхлүүлэх', 'EN'],
  ['en', 'Begin the 2D journey', 'МОН'],
]) {
  test(`нүүр хуудас (${lang})`, async ({ page, tour }) => {
    await tour.land({ lang });
    await expect(page.locator('#start')).toHaveText(start);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await audit(page, `нүүр ${lang}`);
    await page.click('#lang-toggle');
    await expect(page.locator('#lang-toggle')).toHaveText(other === 'EN' ? 'МОН' : 'EN');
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
