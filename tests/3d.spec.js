// 3D горим (GPU хэрэгтэй): бүх өртөө, объект дарах, тойм зураг, гэрийн дотор, зургийн горим, чанар.
import { test, expect, IDS } from './fixtures.js';
import { audit } from './audit.js';
import { PLAY } from './activities.js';

test('3D: 10 өртөө, тойм зураг, товчлуур', async ({ page, tour }) => {
  test.slow();
  await tour.start();
  expect(await page.evaluate(() => document.body.classList.contains('mode-2d'))).toBe(false);
  for (let i = 0; i < 10; i++) {
    await expect(page.locator('#c-num')).toHaveText(String(i + 1).padStart(2, '0'));
    if (i % 4 === 0) await audit(page, `3D өртөө ${i + 1}`);
    await page.keyboard.press('ArrowRight');
  }
  await page.keyboard.press('m');
  await expect(page.locator('#map')).not.toHaveClass(/flying/, { timeout: 15_000 });
  await audit(page, '3D тойм зураг');
  await page.locator('.pin').nth(4).click();
  await expect(page.locator('#c-num')).toHaveText('05');
});

test('3D: сорил, оролцоо, зургийн горим, ил захидал', async ({ page, tour }) => {
  test.slow();
  await tour.start();
  await tour.quiz();
  await expect(page.locator('#shagai-count b')).toHaveText('1', { timeout: 15_000 });
  for (const i of [1, 8]) {
    await tour.go(i);
    await page.click('#act-btn');
    await PLAY[IDS[i]](page);
    await expect(page.locator('.a-done')).toBeVisible();
    await page.click('.a-finish');
  }
  await page.keyboard.press('p');
  await expect(page.locator('#toast')).toContainText('Чирж');
  await audit(page, '3D зургийн горим', { axe: false });
  await page.evaluate(() => {
    navigator.canShare = () => false;
  });
  const dl = page.waitForEvent('download');
  await page.click('#pb-save');
  expect((await dl).suggestedFilename()).toBe('mongol-ayan-postcard.png');
});

test('3D: гэрт орох, гарах; графикийн чанар', async ({ page, tour }) => {
  test.slow();
  await tour.start({ lang: 'en' });
  await tour.go(2);
  await page.click('.enter-ger'); // нисэж байхад дарсан ч очоод орно
  await expect(page.locator('#inside')).toBeVisible({ timeout: 20_000 });
  await audit(page, '3D гэрийн дотор');
  await page.click('#inside-exit');
  await expect(page.locator('#card')).toBeVisible();
  await page.click('#btn-settings');
  for (const k of [1, 2, 3, 0]) {
    await page.locator('#quality-seg button').nth(k).click();
    await expect(page.locator('#quality-seg button').nth(k)).toHaveAttribute('aria-checked', 'true');
  }
});
