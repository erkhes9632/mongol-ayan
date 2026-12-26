// 404 хуудас ба офлайн (PWA). Консолын шалгалт энд хамаарахгүй: 404, тасарсан сүлжээ нь зориудынх.
import { test, expect } from '@playwright/test';
import { audit } from './audit.js';

test('байхгүй хаяг → 404 хуудас', async ({ page }) => {
  const res = await page.goto('/baihgui-huudas');
  expect(res.status()).toBe(404);
  await expect(page.locator('h1')).toBeVisible();
  await audit(page, '404');
  await page.click('.btn');
  await expect(page.locator('#start')).toBeVisible();
});

test.describe('офлайн', () => {
  test.use({ serviceWorkers: 'allow' });
  test('/en/ сүлжээгүй ч англиар нээгдэнэ', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Playwright-ийн WebKit service worker-тэй офлайн горимыг дэмждэггүй');
    await page.goto('/en/?2d');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.locator('#start')).toHaveText('Begin the 2D journey');
  });
  test('анхны зочлолтын дараа 2D аялал сүлжээгүй ажиллана', async ({ page, context, browserName }) => {
    test.skip(browserName !== 'chromium', 'Playwright-ийн WebKit service worker-тэй офлайн горимыг дэмждэггүй');
    await page.goto('/?2d&lang=mn');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await page.click('#start');
    await expect(page.locator('#card')).toBeVisible();
    await page.click('#next');
    await expect(page.locator('#c-num')).toHaveText('02');
    expect(await page.evaluate(() => document.fonts.check('16px "Onest Variable"', 'Монгол'))).toBe(true);
  });
});
