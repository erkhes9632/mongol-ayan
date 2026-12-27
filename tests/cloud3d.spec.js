// 3D горим GitHub Actions дээр: GPU-гүй, программ хангамжаар (SwiftShader) зурна — удаан, FPS нь утгагүй.
// Шалгах зүйл: консолын алдаа, шейдер, өртөө бүр, гэрийн дотор, улирал, чанар солих, санах ой тогтвортой эсэх.
import { test, expect, IDS } from './fixtures.js';

test('3D: 10 өртөөг дахин дахин тойроход санах ой өсөхгүй, консол цэвэр', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mongol-ayan-quality', 'low');
    localStorage.setItem('mongol-ayan-sound', '0');
  });
  await page.goto('/?3d&debug&lang=mn&season=summer&hour=14&weather=clear');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 180_000 });
  expect(await page.evaluate(() => document.body.classList.contains('mode-2d')), '3D горимд нээгдэнэ').toBe(false);
  await page.click('#start');
  await expect(page.locator('#intro')).toBeHidden({ timeout: 60_000 }); // түүнээс өмнө товчлуур ажиллахгүй
  await expect(page.locator('#card')).toBeVisible({ timeout: 60_000 });

  const frames = (n) =>
    page.evaluate(async (count) => {
      const { renderer } = window.__ayan;
      const until = renderer.info.render.frame + count;
      while (renderer.info.render.frame < until) await new Promise((r) => setTimeout(r, 50));
    }, n);
  const lap = async () => {
    for (let i = 0; i < IDS.length; i++) {
      await expect(page.locator('#c-num')).toHaveText(String(i + 1).padStart(2, '0'));
      await frames(3);
      if (IDS[i] === 'home') {
        await page.click('.enter-ger');
        await expect(page.locator('#inside')).toBeVisible({ timeout: 60_000 });
        await frames(2);
        await page.click('#inside-exit');
        await expect(page.locator('#card')).toBeVisible({ timeout: 60_000 });
      }
      await page.keyboard.press('ArrowRight');
    }
    // Улирал, цаг агаар бүр (шилжилтгүй), дараа нь эхний төлөв
    for (const [season, weather] of [
      ['autumn', 'clear'],
      ['winter', 'snow'],
      ['spring', 'dust'],
      ['summer', 'clear'],
    ]) {
      await page.evaluate(
        ([s, w]) => {
          const { atmos } = window.__ayan;
          atmos.setEnv({ ...atmos.env, season: s, weather: w }, true);
        },
        [season, weather],
      );
      await frames(2);
    }
    return page.evaluate(() => ({ ...window.__ayan.renderer.info.memory }));
  };
  // Эхний тойрогт бүх зүйл GPU-д анх ачаалагдана: камерын хүрээнд хожуу орж ирсэн (сүрэг, морьтон) объект дараагийн
  // тойрогт нэмэгдэж болно. Алдагдал бол тойрог бүрд өснө — тиймээс 2 ба 3-р тойргийг харьцуулна.
  const laps = [await lap(), await lap(), await lap()];
  console.log('renderer.info.memory', JSON.stringify(laps));
  expect(laps[2].geometries, 'geometry').toBeLessThanOrEqual(laps[1].geometries);
  expect(laps[2].textures, 'texture').toBeLessThanOrEqual(laps[1].textures);
});

test('3D: чанарын гурван түвшин, тойм зураг, зургийн горим', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mongol-ayan-quality', 'low');
    localStorage.setItem('mongol-ayan-sound', '0');
  });
  await page.goto('/?3d&debug&lang=en&season=winter&hour=14&weather=snow');
  await expect(page.locator('#start')).toBeEnabled({ timeout: 180_000 });
  await page.click('#start');
  await expect(page.locator('#intro')).toBeHidden({ timeout: 60_000 }); // түүнээс өмнө товчлуур ажиллахгүй
  await expect(page.locator('#card')).toBeVisible({ timeout: 60_000 });
  await page.keyboard.press('m');
  await expect(page.locator('#map')).toBeVisible({ timeout: 60_000 });
  await expect(page.locator('#map')).not.toHaveClass(/flying/, { timeout: 60_000 });
  await page.locator('.pin').nth(4).click();
  await expect(page.locator('#c-num')).toHaveText('05');
  for (const tier of ['medium', 'high', 'low']) {
    await page.evaluate((t) => window.__ayan.setTier(t), tier);
    await expect.poll(() => page.evaluate(() => !!window.__ayan.compiling), { timeout: 120_000 }).toBe(false);
    const at = await page.evaluate(() => window.__ayan.renderer.info.render.frame);
    await expect.poll(() => page.evaluate(() => window.__ayan.renderer.info.render.frame), { timeout: 120_000 }).toBeGreaterThan(at + 1);
  }
  await page.keyboard.press('p');
  const dl = page.waitForEvent('download', { timeout: 60_000 });
  await page.click('#pb-save');
  expect((await dl).suggestedFilename()).toBe('mongol-ayan-postcard.png');
});

test('3D зогсоход: өртөө, явц хэвээр, нэг товшилтоор 2D', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('mongol-ayan-quality', 'low');
    localStorage.setItem('mongol-ayan-sound', '0');
  });
  await page.goto('/?3d&debug&station=animals&season=summer&hour=14&weather=clear');
  await expect(page.locator('#c-num')).toHaveText('05', { timeout: 180_000 });
  await expect(page.locator('#card')).toBeVisible({ timeout: 60_000 });
  const visited = await page.evaluate(() => localStorage.getItem('mongol-ayan-visited'));
  await page.evaluate(() => (window.lose = window.__ayan.renderer.getContext().getExtension('WEBGL_lose_context')).loseContext());
  await expect(page.locator('#lost')).toBeVisible();
  await page.evaluate(() => window.lose.restoreContext()); // өөрөө сэргэвэл хаагдана
  await expect(page.locator('#lost')).toBeHidden({ timeout: 60_000 });
  await page.evaluate(() => window.lose.loseContext());
  await page.click('#lost-2d');
  await expect(page.locator('body')).toHaveClass(/mode-2d/, { timeout: 60_000 });
  await expect(page.locator('#c-num')).toHaveText('05');
  expect(await page.evaluate(() => localStorage.getItem('mongol-ayan-visited'))).toBe(visited);
});
