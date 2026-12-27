// Нүдээр шалгах дэлгэцийн зураг (GitHub Actions → task = shots). Шалгалт биш: зөвхөн зураг авна.
import { test, chromium } from '@playwright/test';
import { IDS } from './fixtures.js';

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
      const home = lang === 'en' ? '/en/' : '/';
      await page.goto(`${home}?${SNOW}`);
      await page.waitForSelector('#start:not([disabled])');
      await shot('home');
      await page.click('#about-open');
      await shot('about');
      await page.goto(`${home}?2d&${NIGHT}`);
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
      if (lang === 'mn') {
        // 2D өртөө бүрийн зураг өдрөөр
        for (const [i, id] of IDS.entries()) {
          await page.goto(`/?2d&station=${id}&season=summer&hour=14&weather=clear`);
          await page.waitForSelector('#s2-scene svg');
          await page.waitForSelector('#intro', { state: 'hidden' });
          await shot(`2d-${String(i + 1).padStart(2, '0')}-${id}`);
        }
      }
      await ctx.close();
    });
  }
}

// 3D: төрийн сүлдийг ойроос (GPU-гүй сервер дээр программ хангамжаар зурна)
test('3D төрийн сүлд', async () => {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({
    viewport: { width: 1000, height: 640 },
    reducedMotion: 'reduce',
    baseURL: test.info().project.use.baseURL,
  });
  await page.goto('/?3d&debug&lang=mn&season=summer&hour=11&weather=clear');
  await page.waitForSelector('#start:not([disabled])', { timeout: 180_000 });
  await page.click('#start');
  await page.waitForSelector('#card:not(.hidden)', { timeout: 60_000 });
  await page.waitForTimeout(12_000);
  await page.screenshot({ path: 'shots/emblem3d.jpg', type: 'jpeg', quality: 85, timeout: 60_000 });
  await browser.close();
});

// Хуваалцах англи зураг: монгол зургийн зүүн талыг ижил хээгээр дарж, сайтын фонтоор англи текст бичнэ → public/brand/og-image-en.png
test('og-image-en', async ({ browser }) => {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, baseURL: test.info().project.use.baseURL });
  await page.goto('/en/?2d');
  await page.evaluate(async () => {
    const at = 'position:absolute;margin:0;';
    const img = new Image();
    img.src = '/brand/og-image.png';
    await img.decode();
    const c = document.createElement('canvas');
    c.width = 1200;
    c.height = 630;
    c.style.cssText = `${at}inset:0`;
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    // Хээ 150px тутам давтагдана: текстгүй (450, 30) хэсгээр монгол текстийг дарна
    for (const y of [180, 330, 480]) for (const x of [0, 150, 300, 450]) g.drawImage(img, 450, 30, 150, 150, x, y, 150, 150);
    document.body.innerHTML = `
      <h1 style="${at}left:72px;top:205px;font:400 96px/84px 'Yeseva One';color:#22365C">Mongol<br><span style="color:#B3252E">Ayan</span></h1>
      <i style="${at}left:72px;top:411px;width:64px;height:3px;background:#2A241D"></i>
      <p style="${at}left:72px;top:440px;font:400 24px/35px 'Onest Variable';color:#2A241D;width:570px">A 3D journey through 10 stations of Mongolian culture. Answer questions, collect 10 shagai.</p>
      <p style="${at}left:72px;top:537px;font:600 20px/24px 'Onest Variable';letter-spacing:.08em;color:#B3252E">mongolayan.xyz</p>`;
    document.body.className = '';
    document.body.prepend(c);
    await Promise.all(["96px 'Yeseva One'", "24px 'Onest Variable'", "600 20px 'Onest Variable'"].map((f) => document.fonts.load(f)));
  });
  await page.waitForTimeout(800);
  await page.screenshot({ path: 'shots/og-image-en.png' });
});
