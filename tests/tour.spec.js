// Аялал: 10 өртөө, сорил (зөв/буруу), 10 шагай, гэрчилгээ, явц хадгалах, хэл солих, шинээр эхлэх.
import { test, expect, IDS } from './fixtures.js';
import { audit } from './audit.js';

for (const lang of ['mn', 'en']) {
  test(`10 өртөө бүр нээгдэж, цэвэр харагдана (${lang})`, async ({ page, tour }) => {
    await tour.start({ lang });
    const titles = new Set();
    for (let i = 0; i < IDS.length; i++) {
      await expect(page.locator('#c-num')).toHaveText(String(i + 1).padStart(2, '0'));
      titles.add(await tour.title().textContent());
      await expect(page.locator('#c-body > *').first()).toBeVisible();
      if (lang === 'en') expect(await page.locator('#card').innerText(), 'орчуулаагүй монгол текст').not.toMatch(/[А-Яа-яӨөҮүЁё]/);
      await audit(page, `өртөө ${i + 1} ${lang}`, { axe: i % 3 === 0 || lang === 'mn' });
      await page.click('#next');
    }
    expect(titles.size).toBe(10);
    await expect(page.locator('#c-num')).toHaveText('01'); // тойрч эхэндээ ирнэ
    await page.click('#prev');
    await expect(page.locator('#c-num')).toHaveText('10');
  });
}

test('бүх сорил зөв → 10 шагай → гэрчилгээ', async ({ page, tour }) => {
  test.slow();
  await tour.start();
  for (let i = 0; i < 10; i++) {
    await tour.quiz();
    if (i === 0) await audit(page, 'сорилын дүн');
    if (i < 9) await page.locator('.result-btns .btn-primary').click();
  }
  await expect(page.locator('#cert')).toBeVisible();
  expect((await tour.store('progress')).sort()).toEqual([...IDS].sort());
  await expect(page.locator('#shagai-count b')).toHaveText('10');
  await expect(page.locator('#cert-preview')).not.toHaveClass(/skeleton/);
  await page.fill('#cert-name', 'Тэмүүлэн');
  await audit(page, 'гэрчилгээ');
  const dl = page.waitForEvent('download');
  await page.click('#cert-png');
  expect((await dl).suggestedFilename()).toBe('mongol-ayan-gerchilgee.png');
  await page.keyboard.press('Escape');
  await expect(page.locator('#cert')).toBeHidden();
  await page.click('#btn-menu'); // цэснээс гэрчилгээг дахин нээнэ
  await expect(page.locator('#menu-list li')).toHaveCount(11);
  await page.locator('#menu-list button').nth(10).click();
  await expect(page.locator('#cert-name')).toHaveValue('Тэмүүлэн');
});

test('буруу хариулт бүр өртөө дээр: тайлбар гарч, шагай өгөхгүй, дахин оролдоно', async ({ page, tour }) => {
  test.slow();
  await tour.start();
  for (let i = 0; i < 10; i++) {
    await tour.quiz({ wrong: 1 + (i % 3) });
    if (i === 0) await audit(page, 'буруу дүн');
    await expect(page.locator('.result-btns .btn-primary')).toHaveText('Дахин оролдох');
    await page.locator('.result-btns .ghost').click();
    await expect(page.locator('#card')).not.toHaveClass(/quiz-mode/);
    await page.click('#next');
  }
  expect(await tour.store('progress')).toBeNull();
  await page.click('#quiz-btn');
  await audit(page, 'сорилын асуулт');
  await page.locator('.answer[data-ok=""]').first().click();
  await audit(page, 'сорилын тайлбар');
});

test('дахин ачаалахад явц хадгалагдана', async ({ page, tour }) => {
  await tour.start();
  await tour.quiz();
  await tour.go(3);
  await page.reload(); // хаяг нь өртөөтэй тул шууд аялал руу орно
  await tour.settled();
  await expect(page.locator('#shagai-count b')).toHaveText('1');
  await expect(page.locator('#c-num')).toHaveText('04'); // байсан өртөөнөөсөө
  await page.click('#btn-menu');
  await expect(page.locator('#menu-list li').first().locator('.m-ok')).toBeVisible();
});

test('аяллын дундуур хэл солиход явц, өртөө хадгалагдана', async ({ page, tour }) => {
  await tour.start();
  await tour.quiz();
  await tour.go(4);
  await page.click('#btn-settings');
  await page.locator('#lang-seg button', { hasText: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await tour.settled();
  await expect(page.locator('#intro')).toBeHidden();
  await expect(page.locator('#shagai-count b')).toHaveText('1');
  await expect(tour.title()).toHaveText('Herding and animals');
});

test('шинээр эхлэх: бүх явц арилна', async ({ page, tour }) => {
  await tour.start({ seed: { 'mongol-ayan-progress': IDS, 'mongol-ayan-actions': IDS, 'mongol-ayan-visited': IDS } });
  await page.click('#btn-menu');
  await page.locator('#menu-list button').nth(10).click();
  await page.click('#cert-reset');
  await expect(page.locator('#cert')).toBeVisible(); // нэг даралтаар устгахгүй
  await page.click('#cert-reset');
  await expect(page.locator('#cert')).toBeHidden();
  await expect(page.locator('#shagai-count b')).toHaveText('0');
  expect(await tour.store('progress')).toEqual([]);
  expect(await tour.store('actions')).toEqual([]);
  expect(await tour.store('visited')).toEqual(['symbols']);
});

test('2D 1-р өртөө: дарах цэг далбааны Соёмбо, өнгийг халхлахгүй', async ({ page, tour }) => {
  await tour.start();
  const dot = page.locator('#s2-scene .s2-dot').first();
  await expect(dot).toBeVisible();
  const d = await dot.boundingBox();
  const flag = await page.locator('#s2-scene [data-item="0"] svg').first().boundingBox();
  expect(d.y, 'цэг далбааны доод ирмэгээс доош').toBeGreaterThanOrEqual(flag.y + flag.height - 1);
});

test('2D зураг: өртөө бүрт 2-оос доошгүй зүйл, дарахад тайлбар гарна', async ({ page, tour }) => {
  await tour.start();
  for (let i = 0; i < IDS.length; i++) {
    await expect(page.locator('#c-num')).toHaveText(String(i + 1).padStart(2, '0'));
    const dots = page.locator('#s2-scene .s2-dot');
    await expect(page.locator('#s2-scene')).toHaveAttribute('data-want', IDS[i]);
    await expect(page.locator('#s2-scene')).toHaveAttribute('aria-label', (await page.locator('#c-title').textContent()).trim());
    expect(await dots.count(), IDS[i]).toBeGreaterThanOrEqual(2);
    const name = await dots.last().getAttribute('aria-label');
    await dots.last().click();
    await expect(page.locator('#t-title')).toHaveText(name);
    await expect(page.locator('#t-text')).not.toBeEmpty();
    await page.keyboard.press('ArrowRight');
  }
});
