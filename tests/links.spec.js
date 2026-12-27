// Өртөөний холбоос, хөтчийн Буцах, «Төслийн тухай», англи хуудас /en/.
import { test, expect } from './fixtures.js';
import { audit } from './audit.js';

const station = (page) => new URL(page.url()).searchParams.get('station');

test('өртөөний холбоос: шууд нээгдэнэ, буруу нэртэй бол нүүр хуудас', async ({ page, tour }) => {
  await page.goto('/?2d&station=music');
  await tour.settled();
  await expect(page.locator('#c-num')).toHaveText('02');
  await page.goBack(); // сайтаас гарахгүй: нүүр хуудас
  await expect(page.locator('#start')).toBeVisible();
  await expect(page.locator('#start')).toBeEnabled(); // дахин ачаалж дуустал: дундуур нь «Урагш» дарвал Safari алгасдаг
  expect(station(page)).toBeNull();
  await page.goForward();
  await expect(page.locator('#c-num')).toHaveText('02');
  await page.goto('/?2d&station=baihgui');
  await expect(page.locator('#start')).toBeEnabled();
  await expect(page.locator('#intro')).toBeVisible();
});

test('Буцах: эхлээд цонхыг, дараа нь өмнөх өртөө, төгсгөлд нүүр хуудас', async ({ page, tour }) => {
  await tour.start();
  expect(station(page)).toBe('symbols');
  expect(page.url()).toContain('?2d&');
  await tour.go(4);
  expect(station(page)).toBe('animals');
  for (const [open, id] of [
    ['#btn-menu', '#menu'],
    ['#btn-settings', '#prefs'],
    ['#act-btn', '#act'],
  ]) {
    await page.click(open);
    await expect(page.locator(id)).toBeVisible();
    await page.goBack();
    await expect(page.locator(id)).toBeHidden();
    expect(station(page)).toBe('animals');
  }
  await page.click('#quiz-btn');
  await page.goBack();
  await expect(page.locator('#card')).not.toHaveClass(/quiz-mode/);
  await expect(page.locator('#c-num')).toHaveText('05');
  await page.goBack();
  await expect(page.locator('#c-num')).toHaveText('01');
  await page.goBack();
  await expect(page.locator('#start')).toBeVisible();
});

for (const lang of ['mn', 'en']) {
  test(`төслийн тухай (${lang}): нүүр хуудас ба цэснээс`, async ({ page, tour }) => {
    await tour.land({ lang });
    await page.click('#about-open');
    await expect(page.locator('#about')).toBeVisible();
    await audit(page, `төслийн тухай ${lang}`);
    await page.goBack();
    await expect(page.locator('#about')).toBeHidden();
    await page.click('#about-open');
    await page.keyboard.press('Escape');
    await expect(page.locator('#about')).toBeHidden();
    await page.click('#start');
    await tour.settled();
    await page.click('#btn-menu');
    await page.click('#menu-about');
    await expect(page.locator('#about')).toBeVisible();
    await page.click('#about-close');
    await expect(page.locator('#about')).toBeHidden();
  });
}

test('/en/ хуудас: JavaScript-гүй ч англи гарчиг, OG, canonical, hreflang', async ({ request }) => {
  const [mn, en] = await Promise.all(['/', '/en/'].map(async (u) => (await request.get(u)).text()));
  expect(en).toContain('<html lang="en">');
  expect(en).toContain('<title>Mongol Ayan — A journey through Mongolian culture</title>');
  expect(en).toContain('rel="canonical" href="https://mongolayan.xyz/en/"');
  expect(en).toContain('property="og:title" content="Mongol Ayan');
  expect(en).toContain('property="og:locale" content="en_US"');
  expect(en).toContain('/brand/og-image-en.png');
  for (const html of [mn, en]) {
    for (const l of ['mn', 'en', 'x-default']) expect(html).toContain(`hreflang="${l}"`);
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    expect(ld['@graph'].map((x) => x['@type'])).toEqual(['WebSite', 'LearningResource']);
  }
  for (const f of ['/brand/og-image-en.png', '/manifest-en.webmanifest', '/sitemap.xml']) expect((await request.get(f)).ok(), f).toBe(true);
});

test('?lang= болон хадгалсан хэл зөв хуудас руу', async ({ page }) => {
  await page.goto('/?2d&lang=en');
  await expect(page).toHaveURL(/\/en\/\?2d/);
  await expect(page.locator('#start')).toHaveText('Begin the 2D journey');
  await page.click('#lang-toggle');
  await expect(page).toHaveURL(/:\d+\/\?2d/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'mn');
  await page.evaluate(() => localStorage.setItem('mongol-ayan-lang', 'en'));
  await page.goto('/?2d').catch(() => {}); // хуудас өөрөө шилжихэд goto тасарч болно
  await expect(page).toHaveURL(/\/en\//);
});
