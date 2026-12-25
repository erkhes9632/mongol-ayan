// Хэрэгслүүд: тойм зураг, өртөөний жагсаалт, зургийн горим, тохиргоо, товчлуур, гэрийн дотор.
import { test, expect } from './fixtures.js';
import { audit } from './audit.js';

test('тойм зураг: тэмдэг бүр, одоогийн/очсон/дууссан төлөв, нисэх', async ({ page, tour }) => {
  await tour.start({
    seed: { 'mongol-ayan-progress': ['home'], 'mongol-ayan-actions': ['food'], 'mongol-ayan-visited': ['home', 'food'] },
  });
  await page.click('#btn-map');
  await expect(page.locator('.pin')).toHaveCount(10);
  await expect(page.locator('.pin.cur')).toHaveAttribute('aria-current', 'step');
  await expect(page.locator('.pin').nth(2)).toHaveClass(/got/);
  await expect(page.locator('.pin').nth(5).locator('.pin-act')).toBeVisible();
  await audit(page, 'тойм зураг');
  for (const i of [9, 0, 6]) {
    await page.locator('.pin').nth(i).click();
    await expect(page.locator('#map')).toBeHidden();
    await expect(page.locator('#c-num')).toHaveText(String(i + 1).padStart(2, '0'));
    await page.click('#btn-map');
    await expect(page.locator('.pin').nth(i)).toHaveClass(/cur/);
  }
  await page.click('#map-close');
  await expect(page.locator('#c-num')).toHaveText('07');
});

test('өртөөний жагсаалт: одоогийн өртөө, тэмдгүүд', async ({ page, tour }) => {
  await tour.start({ seed: { 'mongol-ayan-progress': ['symbols'], 'mongol-ayan-actions': ['music'] } });
  await tour.go(4);
  await page.click('#btn-menu');
  const rows = page.locator('#menu-list button');
  await expect(rows.nth(4)).toHaveAttribute('aria-current', 'step');
  await expect(rows.nth(4)).toBeFocused();
  await expect(page.locator('#menu-list [aria-current]')).toHaveCount(1);
  await expect(rows.nth(0).locator('.m-ok')).toHaveCount(1);
  await expect(rows.nth(1).locator('.m-act')).toHaveCount(1);
  await audit(page, 'цэс');
  await page.keyboard.press('Escape');
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.locator('#btn-menu')).toBeFocused();
});

test('зургийн горим: заавар 4 секунд, улирал, цаг, ил захидал татах', async ({ page, tour }) => {
  await tour.start();
  if (await page.locator('#btn-photo').isVisible()) await page.click('#btn-photo');
  else {
    await page.click('#btn-menu');
    await page.click('#menu-photo');
  }
  const toast = page.locator('#toast');
  await expect(toast).toBeVisible();
  await expect(toast).not.toContainText('Чирж');
  await audit(page, 'зургийн горим');
  const c = await toast.evaluate((t) => {
    const r = t.getBoundingClientRect();
    return Math.abs((r.left + r.right) / 2 - innerWidth / 2);
  });
  expect(c).toBeLessThan(2);
  await expect(toast).toBeHidden({ timeout: 5000 });
  const seg = page.locator('#pb-season button');
  await expect(seg).toHaveCount(5);
  for (const k of [1, 2, 3, 4, 0]) {
    await seg.nth(k).click();
    await expect(seg.nth(k)).toHaveAttribute('aria-checked', 'true');
  }
  await page.locator('#pb-time').fill('6.5');
  await expect(page.locator('#pb-time-out')).toHaveText('06:30');
  await page.evaluate(() => {
    navigator.canShare = () => false;
  });
  const dl = page.waitForEvent('download');
  await page.click('#pb-save');
  expect((await dl).suggestedFilename()).toBe('mongol-ayan-postcard.png');
  await expect(toast).toContainText('Ил захидал');
  await page.click('#pb-exit');
  await expect(page.locator('#card')).toBeVisible();
});

test('тохиргоо: удирдлага бүр', async ({ page, tour }) => {
  await tour.start();
  await page.click('#btn-settings');
  await audit(page, 'тохиргоо');
  const html = page.locator('html');
  const seasons = ['spring', 'summer', 'autumn', 'winter'];
  for (let k = 0; k < 4; k++) {
    await page
      .locator('#season-seg button')
      .nth(k + 1)
      .click();
    await expect(html).toHaveAttribute('data-season', seasons[k]);
    const w = page.locator('#weather-seg button');
    for (let j = 0; j < (await w.count()); j++) {
      await w.nth(j).click();
      await expect(w.nth(j)).toHaveAttribute('aria-checked', 'true');
    }
  }
  await page.locator('#env-time').fill('1');
  await expect(html).toHaveAttribute('data-phase', 'night');
  await page.click('#env-real');
  await expect(page.locator('#env-real')).toHaveAttribute('aria-pressed', 'true');
  for (const [v, k] of [
    ['off', 1],
    ['on', 0],
  ]) {
    await page.locator('#sound-seg button').nth(k).click();
    await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', String(v === 'on'));
  }
  for (const id of ['master', 'amb', 'sfx', 'ui']) {
    await page.locator(`#mix-${id}`).fill('0.4');
    await expect(page.locator(`#mix-${id} + output`)).toHaveText('40');
  }
  expect((await tour.store('mix')).sfx).toBe(0.4);
  await page.locator('#motion-seg button').nth(1).click();
  await expect(html).toHaveClass(/reduce-motion/);
  await page.locator('#motion-seg button').nth(2).click();
  await expect(html).toHaveClass(/motion-full/);
  await page.locator('#motion-seg button').nth(0).click();
  await page.click('#prefs-close');
  await expect(page.locator('#prefs')).toBeHidden();
});

test('товчлуур: ← → Q M S P Esc', async ({ page, tour }) => {
  await tour.start();
  const k = (key) => page.keyboard.press(key);
  const num = page.locator('#c-num');
  await k('ArrowRight');
  await expect(num).toHaveText('02');
  await k('ArrowLeft');
  await expect(num).toHaveText('01');
  for (let n = 0; n < 5; n++) await k('ArrowRight'); // хурдан дарахад даралт алдагдахгүй
  await expect(num).toHaveText('06');
  await k('ArrowRight');
  await k('m'); // шилжилтийн дундуур
  await expect(page.locator('.pin').nth(6)).toHaveClass(/cur/);
  await expect(page.locator('#map')).toBeVisible();
  await k('m');
  await expect(page.locator('#map')).toBeHidden();
  await k('m');
  await k('Escape');
  await expect(page.locator('#map')).toBeHidden();
  await expect(page.locator('#card')).toBeVisible();
  await k('s');
  await expect(page.locator('#prefs')).toBeVisible();
  await k('Escape');
  await expect(page.locator('#prefs')).toBeHidden();
  await k('p');
  await expect(page.locator('#photo-bar')).toBeVisible();
  await k('Escape');
  await expect(page.locator('#photo-bar')).toBeHidden();
  await k('q');
  await expect(page.locator('.quiz-q')).toBeVisible();
  await k('Enter');
  await expect(page.locator('.quiz-explain')).toBeVisible(); // фокус эхний хариулт дээр
});

test('цонх бүр гадна дарахад хаагдана, фокус дотроо үлдэнэ', async ({ page, tour }) => {
  await tour.start();
  for (const [open, id] of [
    ['#btn-menu', 'menu'],
    ['#btn-settings', 'prefs'],
    ['#act-btn', 'act'],
  ]) {
    await page.click(open);
    await expect(page.locator(`#${id}`)).toBeVisible();
    for (let n = 0; n < 40; n++) await page.keyboard.press('Tab');
    expect(await page.evaluate((d) => document.getElementById(d).contains(document.activeElement), id), `${id}: фокус цонхонд`).toBe(true);
    await page.mouse.click(3, 3);
    await expect(page.locator(`#${id}`)).toBeHidden();
  }
});

test('гэрт орох (2D план) ба гарах', async ({ page, tour }) => {
  await tour.start();
  await tour.go(2);
  await page.click('.enter-ger');
  await expect(page.locator('#inside-plan svg')).toBeVisible();
  await audit(page, 'гэрийн дотор');
  await page.keyboard.press('Escape');
  await expect(page.locator('#card')).toBeVisible();
});

test('дуу: дээд мөр, цэс, тохиргоо нэг төлөвтэй, санана', async ({ page, tour }, info) => {
  await tour.start();
  const on = info.project.metadata.sound;
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', String(on));
  await page.click('#btn-sound');
  await expect(page.locator('#btn-sound')).toHaveAttribute('aria-pressed', String(!on));
  expect(await page.evaluate(() => localStorage.getItem('mongol-ayan-sound'))).toBe(on ? '0' : '1');
});

test('дэлгэцийн хэмжээ солигдоход байрлал эвдрэхгүй', async ({ page, tour }) => {
  await tour.start();
  const { width, height } = page.viewportSize();
  await page.setViewportSize({ width: height, height: width });
  await audit(page, 'эргүүлсэн', { axe: false });
  await page.setViewportSize({ width: 360, height: 640 });
  await audit(page, '360×640', { axe: false });
});

for (const lang of ['mn', 'en']) {
  test(`тойм зураг: бүх нэр хилийн дотор, дээд мөр нэг эгнээнд, өргөн бүрд (${lang})`, async ({ page, tour }) => {
    await tour.start({ lang, seed: { 'mongol-ayan-station': lang === 'en' ? 'games' : 'symbols' } });
    await page.click('#btn-map');
    for (const [width, height] of [
      [360, 640],
      [360, 740],
      [375, 667],
      [375, 812],
      [812, 375],
      [430, 932],
      [600, 900],
      [768, 1024],
      [820, 1180],
      [900, 800],
      [1000, 800],
      [1100, 800],
      [1280, 800],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      const problems = () =>
        page.evaluate(() => {
          const land = document.getElementById('map-land'); // SVG нь дэлгэцийн px-ээр зурагддаг
          const out = [];
          const boxes = [...document.querySelectorAll('.pin-l')].map((e) => ({
            name: e.textContent.trim(),
            r: e.getBoundingClientRect(),
            on: e.checkVisibility({ visibilityProperty: true }),
          }));
          boxes.forEach(({ name, r, on }, i) => {
            if (!on) return out.push(`${name}: харагдахгүй`);
            for (const [x, y] of [
              [r.left, r.top],
              [r.right, r.top],
              [r.left, r.bottom],
              [r.right, r.bottom],
            ])
              if (!land.isPointInFill(new DOMPoint(x, y))) return out.push(`${name}: хилээс гарсан`);
            for (const b of boxes.slice(i + 1))
              if (r.left < b.r.right && b.r.left < r.right && r.top < b.r.bottom && b.r.top < r.bottom) out.push(`${name} × ${b.name}`);
          });
          const parts = ['.brand', '#progress .track', '.hud-right']
            .map((s) => document.querySelector(`#hud ${s}`))
            .filter((e) => e?.checkVisibility())
            .map((e) => e.getBoundingClientRect());
          parts.forEach((r, i) => {
            if (r.top > 24 || r.right > innerWidth || (i && r.left < parts[i - 1].right))
              out.push(`дээд мөр: ${Math.round(r.left)}–${Math.round(r.right)}, y ${Math.round(r.top)}`);
          });
          return out;
        });
      await page.waitForTimeout(150);
      // Удаан серверт байрлуулалт хоцорч болно: тогтохыг хүлээнэ, тогтсон төлөв нь зөв байх ёстой
      await expect.soft.poll(problems, { message: `${width}×${height}`, timeout: 4000 }).toEqual([]);
    }
  });
}
