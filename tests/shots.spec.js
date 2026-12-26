// Нүдээр шалгах дэлгэцийн зураг (GitHub Actions → task = shots). Шалгалт биш: зөвхөн зураг авна.
import { test } from '@playwright/test';

const SIZES = { p320: [320, 568], p390: [390, 844], land: [844, 390], desk: [1280, 800] };
const SNOW = 'season=winter&hour=13&weather=snow';
const NIGHT = 'season=summer&hour=1&weather=clear';

for (const [name, [width, height]] of Object.entries(SIZES)) {
  for (const lang of ['mn', 'en']) {
    test(`${name} ${lang}`, async ({ browser }) => {
      const touch = width < 1000;
      const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch, serviceWorkers: 'block' });
      const page = await ctx.newPage();
      const shot = async (what) => {
        await page.waitForTimeout(700);
        await page.screenshot({ path: `shots/${name}-${lang}-${what}.jpg`, type: 'jpeg', quality: 80 });
      };
      await page.goto(`/?lang=${lang}&${SNOW}`);
      await page.waitForSelector('#start:not([disabled])');
      await shot('home');
      await page.goto(`/?2d&lang=${lang}&${NIGHT}`);
      await page.click('#start:not([disabled])');
      await page.waitForTimeout(1500);
      await shot('station1');
      await page.keyboard.press('ArrowRight');
      await shot('station2');
      await page.waitForTimeout(3000);
      await shot('award');
      await page.click('#quiz-btn');
      await page.locator('.answer[data-ok=""]').first().click();
      await shot('quiz');
      await ctx.close();
    });
  }
}
