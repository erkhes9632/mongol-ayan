// 3D өртөө бүрийн зураг (GitHub Actions → task = shots3d). Шалгалт биш: нүдээр үзэж үнэлэхэд (artifact «shots3d-*»).
// GPU-гүй сервер дээр программ хангамжаар зурна: өнгө, хэлбэр, байрлал үнэн, хурд нь утгагүй.
import { test } from '@playwright/test';

const IDS = ['symbols', 'music', 'home', 'clothes', 'animals', 'food', 'naadam', 'ethnic', 'games', 'history'];
const DAY = 'season=summer&hour=14&weather=clear';
const DESK = { width: 1280, height: 800 },
  PHONE = { width: 390, height: 844 };

/** Аяллыг 3D-ээр нээгээд өртөө солих, зураг авах туслахууд */
async function open(browser, { size = DESK, tier = 'medium', env = DAY, lang = 'mn' } = {}) {
  const touch = size.width < 760;
  const ctx = await browser.newContext({
    viewport: size,
    isMobile: touch,
    hasTouch: touch,
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
    baseURL: test.info().project.use.baseURL,
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  page.on('console', (m) => m.type() === 'error' && console.log('console', m.text()));
  await page.addInitScript((t) => {
    localStorage.setItem('mongol-ayan-quality', t);
    localStorage.setItem('mongol-ayan-sound', '0');
  }, tier);
  await page.goto(`${lang === 'en' ? '/en/' : '/'}?3d&debug&${env}`);
  await page.waitForSelector('#start:not([disabled])', { timeout: 300_000 });
  await page.click('#start', { timeout: 180_000 }); // «Өндөр» чанарт эхний кадр удаан
  await page.waitForSelector('#card:not(.hidden)', { timeout: 120_000 });
  const frames = (n) =>
    page.evaluate(async (count) => {
      const { renderer } = window.__ayan;
      const until = renderer.info.render.frame + count;
      while (renderer.info.render.frame < until) await new Promise((r) => setTimeout(r, 50));
    }, n);
  await page.waitForTimeout(1500); // самбар гарч дууссан байна
  await frames(4);
  return {
    page,
    frames,
    async go(i) {
      await page.evaluate((k) => window.__ayan.goTo(k), i);
      await page.waitForFunction((k) => document.getElementById('c-num').textContent === String(k + 1).padStart(2, '0'), i);
      await frames(4);
    },
    async shot(name) {
      await page.screenshot({ path: `shots3d/${name}.jpg`, type: 'jpeg', quality: 82, timeout: 120_000 });
    },
    /** Өртөөний төвөөс харьцангуй байрлалаас ойроос (UI-гүй) */
    async close(i, name, pos, look) {
      await page.evaluate(([k, p, l]) => window.__ayan.lookFrom(k, p, l), [i, pos, look]);
      await page.addStyleTag({ content: 'body > :not(canvas):not(script) { display: none !important }' });
      await frames(3);
      await this.shot(name);
    },
    done: () => ctx.close(),
  };
}

for (const [name, opts] of Object.entries({
  desk: {},
  phone: { size: PHONE },
  deskEn: { lang: 'en', env: 'season=autumn&hour=17&weather=clear' },
  high: { tier: 'high' },
})) {
  // Программ хангамжаар зурахад удаан тул хоёр хэсэгт хуваана (workflow дээр зэрэг явна)
  for (const [half, from] of [
    ['a', 0],
    ['b', 5],
  ])
    test(`${name}-${half}: 5 өртөө`, async ({ browser }) => {
      const v = await open(browser, opts);
      for (let i = from; i < from + 5; i++) {
        await v.go(i);
        await v.shot(`${name}-${String(i + 1).padStart(2, '0')}-${IDS[i]}`);
      }
      await v.done();
    });
}

// GPU-ийн зардал: өртөө бүрийн зурах дуудлага, гурвалжин — энэ хувилбар ба гарсан сайт (4.10). Зөвхөн хэмжээд хэвлэнэ
for (const tier of ['low', 'medium'])
  test(`budget-${tier}: GPU зардал`, async ({ browser }) => {
    const rows = {};
    for (const [name, base] of [
      ['old', 'https://mongolayan.xyz'],
      ['new', test.info().project.use.baseURL],
    ]) {
      const ctx = await browser.newContext({ viewport: PHONE, isMobile: true, reducedMotion: 'reduce', serviceWorkers: 'block' });
      const page = await ctx.newPage();
      await page.addInitScript((t) => localStorage.setItem('mongol-ayan-quality', t), tier);
      for (const id of IDS) {
        await page.goto(`${base}/?3d&debug&station=${id}&${DAY}`);
        await page.waitForSelector('#card:not(.hidden)', { timeout: 180_000 });
        await page.waitForTimeout(6000);
        const { calls, triangles } = await page.evaluate(() => ({ ...window.__ayan.renderer.info.render }));
        (rows[id] ??= {})[name] = `${calls} / ${Math.round(triangles / 1000)}k`;
      }
      await ctx.close();
    }
    console.log(tier, JSON.stringify(rows));
  });

const CLOSE = [
  [0, 'flag', [-1.5, 5, 6], [-1.5, 6, -1]],
  [3, 'people', [0, 1.7, 4.2], [0, 1.1, -1]],
  [3, 'faces', [-2.4, 1.75, 1.8], [-2.4, 1.45, -1]],
  [5, 'table', [0, 3.2, 4.2], [0, 1.1, 0]],
  [6, 'wrestlers', [-1.3, 1.6, 5.4], [-1.3, 1.2, 2]],
  [7, 'map', [0, 9, 8], [0, 1, 0]],
  [8, 'games', [0, 2.6, 3.6], [0, 1.0, 0]],
  [8, 'shagai', [0.25, 2.1, 1.9], [0.25, 1.1, 0]],
  [9, 'statue', [3, 3, 6], [0, 3, -2.6]],
];
// Далбаа, хүн, тал: өдрийн цаг бүрт
const HOURS = Object.entries({
  dawn: 'season=summer&hour=5&weather=clear',
  noon: 'season=summer&hour=12&weather=clear',
  dusk: 'season=summer&hour=20&weather=clear',
  night: 'season=summer&hour=1&weather=clear',
  winter: 'season=winter&hour=13&weather=clear',
  storm: 'season=winter&hour=13&weather=snow',
});
for (const [k, part] of ['a', 'b', 'c'].entries()) {
  test(`close-${part}: ойроос`, async ({ browser }) => {
    const v = await open(browser);
    for (const [i, name, pos, look] of CLOSE.slice(k * 3, k * 3 + 3)) await v.close(i, `close-${name}`, pos, look);
    await v.done();
  });
  test(`hours-${part}: өдрийн цагууд`, async ({ browser }) => {
    for (const [name, env] of HOURS.slice(k * 2, k * 2 + 2)) {
      const v = await open(browser, { env });
      await v.shot(`hour-${name}-01`);
      await v.go(3);
      await v.shot(`hour-${name}-04`);
      await v.done();
    }
  });
}
