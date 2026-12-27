// Нийтлэг fixture: тест бүр консолын алдаа/анхааруулга, бүтэлгүй хүсэлт гарвал унана.
// tour — аяллыг нээх, өртөө солих, сорил өгөх туслах үйлдлүүд.
import { test as base, expect } from '@playwright/test';

export const IDS = ['symbols', 'music', 'home', 'clothes', 'animals', 'food', 'naadam', 'ethnic', 'games', 'history'];
const ENV = 'season=summer&hour=14&weather=clear'; // тогтмол нөхцөл: тест өдрөөс хамаарахгүй

// Сайтын алдаа биш, зөвхөн тест орчны драйверын мэдээ
const NOISE = [
  // Зөвхөн локал: vite preview-ийн no-cache толгойноос WebKit андуурдаг (фонт нэг л удаа татагдана). Deploy дээр алдаа хэвээр.
  /localhost:\d+\/assets\/\S+\.woff2 was preloaded using link preload but not used/,
  /Service Worker registration blocked by Playwright/i,
  // Safari: Report-Only бодлогод тайлан авах хаяг байхгүй (зориуд). Жинхэнэ зөрчлийн мэдээ үүнд таарахгүй
  /was delivered in report-only mode, but does not specify a 'report-(to|uri)'/,
  /GPU stall due to ReadPixels/i,
  /GL Driver Message/i,
  /KHR_parallel_shader_compile extension not supported/, // GitHub-ийн GPU-гүй сервер (SwiftShader)
];

export const test = base.extend({
  problems: [
    async ({ page }, use) => {
      const list = [];
      page.on('console', (m) => {
        if (['error', 'warning'].includes(m.type()) && !NOISE.some((r) => r.test(m.text()))) list.push(`console.${m.type()}: ${m.text()}`);
      });
      page.on('pageerror', (e) => list.push(`pageerror: ${e.message}`));
      page.on('requestfailed', (r) => {
        if (!/ERR_ABORTED|cancelled/i.test(r.failure()?.errorText || '')) list.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`);
      });
      page.on('response', (r) => {
        if (r.status() >= 400) list.push(`HTTP ${r.status()}: ${r.url()}`);
      });
      await use(list);
      expect(list, 'консол ба сүлжээ цэвэр байх').toEqual([]);
    },
    { auto: true },
  ],

  tour: async ({ page }, use, info) => {
    const { sound, mode } = info.project.metadata;
    const wait = mode === '3d' ? 12_000 : 6_000;
    const tour = {
      mode,
      /** Нүүр хуудас. seed — localStorage-ийн утгууд (зөвхөн анхны ачаалалтад) */
      async land({ lang = 'mn', seed = {}, env = ENV } = {}) {
        await page.addInitScript(
          ([s, snd]) => {
            if (sessionStorage.getItem('t-seeded')) return;
            sessionStorage.setItem('t-seeded', '1');
            localStorage.setItem('mongol-ayan-sound', snd ? '1' : '0');
            for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
          },
          [seed, sound],
        );
        await page.goto(`${lang === 'en' ? '/en/' : '/'}?${mode}&${env}`);
        await expect(page.locator('#start')).toBeEnabled({ timeout: 30_000 });
      },
      async start(opts) {
        await tour.land(opts);
        await page.click('#start');
        await expect(page.locator('#intro')).toBeHidden();
        await tour.settled();
      },
      async settled() {
        await expect(page.locator('#card')).toBeVisible({ timeout: wait });
      },
      title: () => page.locator('#c-title'),
      /** Цэсээр дамжин i-р (0-ээс) өртөө рүү */
      async go(i) {
        await page.click('#btn-menu');
        await page.locator('#menu-list button').nth(i).click();
        await expect(page.locator('#menu')).toBeHidden();
        await expect(page.locator('#c-num')).toHaveText(String(i + 1).padStart(2, '0'));
      },
      /** Сорил өгнө. wrong — эхний хэдэн асуултад буруу хариулах */
      async quiz({ wrong = 0 } = {}) {
        await page.click('#quiz-btn');
        for (let q = 0; q < 3; q++) {
          await expect(page.locator('.quiz-n')).toContainText(String(q + 1));
          await page
            .locator(q < wrong ? '.answer[data-ok=""]' : '.answer[data-ok="1"]')
            .first()
            .click();
          await expect(page.locator('.answer.ok')).toHaveCount(1);
          await expect(page.locator('.quiz-explain')).toBeVisible();
          await page.locator('.next-q').click();
        }
        await expect(page.locator('.quiz-result')).toBeVisible();
      },
      store: (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) || 'null'), `mongol-ayan-${k}`),
    };
    await use(tour);
  },
});
export { expect };
