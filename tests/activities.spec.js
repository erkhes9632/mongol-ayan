// Гар оролцоо бүр эхнээс дуустал: тайз, амжилт, «Дуусгах», хадгалалт, фокус.
import { test, expect, IDS } from './fixtures.js';
import { audit } from './audit.js';
import { PLAY } from './activities.js';

IDS.forEach((id, i) => {
  test(`оролцоо ${i + 1}: ${id}`, async ({ page, tour }) => {
    await tour.start();
    if (i) await tour.go(i);
    await page.click('#act-btn');
    await expect(page.locator('#act')).toBeVisible();
    await audit(page, `${id} эхлэл`);
    await PLAY[id](page);
    await expect(page.locator('.a-done')).toBeVisible();
    await audit(page, `${id} амжилт`);
    await page.click('.a-finish');
    await expect(page.locator('#act')).toBeHidden();
    await expect(page.locator('#act-btn')).toBeFocused();
    await expect(page.locator('#act-btn')).toHaveClass(/done/);
    expect(await tour.store('actions')).toEqual([id]);
  });
});

test('оролцоо англиар: монгол текст үлдээгүй', async ({ page, tour }) => {
  await tour.start({ lang: 'en' });
  for (let i = 0; i < 10; i++) {
    await page.click('#act-btn');
    await expect(page.locator('#act-stage > *').first()).toBeVisible();
    const txt = await page.locator('#act').evaluate(
      (el) =>
        el.innerText +
        [...el.querySelectorAll('[aria-label],[placeholder]')]
          .map((e) => `${e.getAttribute('aria-label') || ''} ${e.placeholder || ''}`)
          .join(' ')
          .replace('Тэмүүлэн', ''),
    ); // нэрийг кириллээр бичдэг жишээ
    expect.soft(txt.match(/[А-Яа-яӨөҮүЁё]+/g), IDS[i]).toBeNull();
    await page.keyboard.press('Escape');
    await expect(page.locator('#act')).toBeHidden();
    await page.click('#next');
  }
});
