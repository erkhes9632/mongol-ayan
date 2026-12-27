// 4-р үеийн боломжууд: үргэлжлүүлэх, шинээр эхлэх, амжилт, толь, чангаар унших, хуваалцах, 404.
import { test, expect, IDS } from './fixtures.js';
import { audit } from './audit.js';

test('хадгалсан явцтай бол «Үргэлжлүүлэх», байсан өртөөнөөсөө', async ({ page, tour }) => {
  await tour.start({
    seed: { 'mongol-ayan-progress': ['symbols', 'music'], 'mongol-ayan-visited': IDS.slice(0, 5), 'mongol-ayan-station': 'animals' },
  });
  await expect(page.locator('#c-num')).toHaveText('05');
  await page.goto('/?2d&season=summer&hour=14&weather=clear');
  await expect(page.locator('#start')).toHaveText('Үргэлжлүүлэх');
  await expect(page.locator('#resume-note')).toHaveText('Өртөө 5/10 · 2 шагай');
  await audit(page, 'нүүр: үргэлжлүүлэх');
});

test('дахин орсон хүн: ачаалах үед «Өртөө 5/10…» ба ачаалалтын бичиг нэг ч кадрт давхцахгүй', async ({ page, tour }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' }); // бүдгэрэх шилжилттэй үед л давхцдаг байсан
  await page.addInitScript(() => {
    window.__seen = { note: 0, both: [] };
    const alpha = (e) => {
      const s = e && getComputedStyle(e);
      return s && s.visibility !== 'hidden' && s.display !== 'none' ? +s.opacity : 0;
    };
    const frame = () => {
      const note = document.getElementById('resume-note'),
        load = document.getElementById('load');
      if (note?.textContent && alpha(note) > 0) {
        window.__seen.note++;
        if (alpha(load) > 0) window.__seen.both.push(`${note.textContent} × ${load.textContent.trim()}`);
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  const seed = { 'mongol-ayan-progress': ['symbols', 'music'], 'mongol-ayan-visited': IDS.slice(0, 5), 'mongol-ayan-station': 'animals' };
  for (const [lang, text] of [
    ['mn', 'Өртөө 5/10 · 2 шагай'],
    ['en', 'Station 5/10 · 2 shagai'],
  ]) {
    await tour.land({ lang, seed });
    await expect(page.locator('#resume-note')).toHaveText(text);
    await expect.poll(() => page.evaluate(() => window.__seen.note)).toBeGreaterThan(20);
    expect(await page.evaluate(() => window.__seen.both), lang).toEqual([]);
  }
});

test('Тохиргоо → Шинээр эхлэх: баталгаажуулж байж устгана', async ({ page, tour }) => {
  await tour.start({ seed: { 'mongol-ayan-progress': IDS, 'mongol-ayan-actions': IDS, 'mongol-ayan-name': 'Туяа' } });
  await page.click('#btn-settings');
  const b = page.locator('#prefs-reset');
  await b.click();
  await expect(page.locator('#prefs')).toBeVisible();
  expect(await tour.store('progress')).toHaveLength(10);
  await audit(page, 'шинээр эхлэх баталгаа');
  await b.click();
  await expect(page.locator('#prefs')).toBeHidden();
  await expect(page.locator('#shagai-count b')).toHaveText('0');
  for (const k of ['progress', 'actions', 'awards']) expect(await tour.store(k)).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('mongol-ayan-name'))).toBe('Туяа');
});

for (const lang of ['mn', 'en']) {
  test(`миний аялал: явц, амжилт (${lang})`, async ({ page, tour }) => {
    await tour.start({ lang, seed: { 'mongol-ayan-progress': IDS.slice(0, 9), 'mongol-ayan-actions': IDS, 'mongol-ayan-visited': IDS } });
    await page.waitForTimeout(3500);
    await expect(page.locator('#toast'), 'юу ч хийгээгүй байхад мэдэгдэл гарахгүй').toBeHidden();
    await page.click('#next');
    await expect(page.locator('#toast')).toContainText(lang === 'mn' ? 'Шинэ амжилт' : 'New achievement');
    await page.click('#btn-menu');
    await page.click('#menu-journey');
    await expect(page.locator('#journey-list li')).toHaveCount(6);
    await expect(page.locator('#journey-list li.got')).toHaveCount(2); // өртөө, оролцоо
    await expect(page.locator('#journey-list li').nth(2)).toContainText('9/10');
    await expect(page.locator('#journey-cert')).toBeHidden();
    if (lang === 'en') expect(await page.locator('#journey').innerText()).not.toMatch(/[А-Яа-яӨөҮү]/);
    await audit(page, `миний аялал ${lang}`);
    await page.keyboard.press('Escape');
    await expect(page.locator('#journey')).toBeHidden();
    await expect(page.locator('#btn-menu')).toBeFocused();
  });
}

test('амжилтын мэдэгдэл сорилыг таслахгүй, дуусахыг хүлээнэ', async ({ page, tour }) => {
  await tour.start({ seed: { 'mongol-ayan-visited': IDS } });
  await page.click('#quiz-btn');
  await page.waitForTimeout(3500);
  await expect(page.locator('#toast')).toBeHidden();
  await page.keyboard.press('Escape');
  await page.click('#next');
  await expect(page.locator('#toast')).toContainText('Арван өртөө');
});

test('дөрвөн улирал ба шөнийн амжилт', async ({ page, tour }) => {
  await tour.start();
  await page.click('#btn-settings');
  for (const k of [1, 2, 3, 4]) await page.locator('#season-seg button').nth(k).click();
  await page.locator('#env-time').fill('1');
  await expect(page.locator('html')).toHaveAttribute('data-phase', 'night');
  expect((await tour.store('moments')).sort()).toEqual(['autumn', 'night', 'spring', 'summer', 'winter']);
  expect((await tour.store('awards')).sort()).toEqual(['night', 'seasons']);
});

for (const lang of ['mn', 'en']) {
  test(`толь: үг дээр дарж тайлбар үзэх, бүтэн жагсаалт (${lang})`, async ({ page, tour }) => {
    await tour.start({ lang });
    await tour.go(5);
    const term = page.locator('#c-body .term[data-term="airag"]').first();
    await term.click();
    await expect(page.locator('#gloss-t')).toHaveText(lang === 'mn' ? 'Айраг' : 'Airag');
    await audit(page, `нэр томьёо ${lang}`);
    // axe хуудсыг гүйлгэдэг, гүйлгэхэд тайлбар хаагддаг тул дахин нээнэ
    if (await page.locator('#gloss-pop').isHidden()) await term.click();
    await page.keyboard.press('Escape');
    await expect(page.locator('#gloss-pop')).toBeHidden();
    await expect(term).toBeFocused();
    await expect(page.locator('#card')).toBeVisible();
    await page.click('#btn-menu');
    await page.click('#menu-glossary');
    expect(await page.locator('#glossary-list dt').count()).toBeGreaterThan(30);
    if (lang === 'en') expect(await page.locator('#glossary').innerText()).not.toMatch(/[А-Яа-яӨөҮү]/);
    await audit(page, `толь ${lang}`);
    await page.click('#glossary-close');
    await expect(page.locator('#glossary')).toBeHidden();
  });
}

/** Төхөөрөмжөөс хамаарахгүйн тулд яриа үүсгэгчийг орлуулна */
const fakeSpeech = (page, langs) =>
  page.addInitScript((list) => {
    window.__said = [];
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => list.map((lang) => ({ lang, name: lang })),
      speak: (u) => window.__said.push({ text: u.text, lang: u.lang }),
      cancel: () => window.__said.push({ cancel: true }),
    });
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
    window.SpeechSynthesisUtterance = function (text) {
      this.text = text;
    };
  }, langs);

test('сонсох: монгол хоолойтой бол монголоор, өртөө солиход зогсоно', async ({ page, tour }) => {
  await fakeSpeech(page, ['en-US', 'mn-MN']);
  await tour.start();
  await page.click('.listen');
  await expect(page.locator('.listen')).toHaveText('Зогсоох');
  await expect.poll(() => page.evaluate(() => window.__said.length)).toBe(5);
  expect(await page.evaluate(() => window.__said[0])).toEqual({ text: 'Төрийн бэлгэ тэмдэг', lang: 'mn-MN' });
  await page.click('#next');
  await expect(page.locator('#c-num')).toHaveText('02');
  expect(await page.evaluate(() => window.__said.at(-1))).toEqual({ cancel: true });
  await expect(page.locator('.listen')).toHaveText('Сонсох');
});

test('сонсох: монгол хоолойгүй бол англиар, огт байхгүй бол тайлбар', async ({ page, tour }) => {
  await fakeSpeech(page, ['en-GB']);
  await tour.start();
  await page.click('.listen');
  await expect(page.locator('.listen-note')).toContainText('англиар уншиж байна');
  expect(await page.evaluate(() => window.__said[0])).toEqual({ text: 'State symbols', lang: 'en-GB' });
  await audit(page, 'сонсох');
  await page.evaluate(() => (window.speechSynthesis.getVoices = () => []));
  await page.click('.listen');
  await page.click('.listen');
  await expect(page.locator('.listen-note')).toContainText('хоолой алга');
  await expect(page.locator('.listen')).toHaveText('Сонсох');
});

test('гэрчилгээ, ил захидлыг Web Share-ээр хуваалцах', async ({ page, tour }) => {
  await page.addInitScript(() => {
    window.__shared = [];
    navigator.canShare = () => true;
    navigator.share = async (d) => window.__shared.push(d.files[0].name);
  });
  await tour.start({ seed: { 'mongol-ayan-progress': IDS } });
  await page.click('#btn-menu');
  await page.locator('#menu-list button').nth(10).click();
  await page.click('#cert-share');
  await expect.poll(() => page.evaluate(() => window.__shared)).toEqual(['mongol-ayan-gerchilgee.png']);
  await page.keyboard.press('Escape');
  if (page.viewportSize().width > 760) return; // ил захидлыг утсанд л шууд хуваалцана
  await page.keyboard.press('p');
  await page.click('#pb-save');
  await expect.poll(() => page.evaluate(() => window.__shared.length)).toBe(2);
});

test('хуваалцах мета мэдээлэл, manifest, дүрс', async ({ page, tour, request }) => {
  await tour.land();
  const og = (p) => page.locator(`meta[property="og:${p}"]`).getAttribute('content');
  expect(await og('title')).toContain('Монгол Аян');
  expect((await request.get(new URL(await og('image')).pathname)).headers()['content-type']).toContain('image/png');
  const m = await (await request.get('/manifest.webmanifest')).json();
  expect(m.display).toBe('standalone');
  for (const i of m.icons) expect((await request.get(i.src)).headers()['content-type']).toContain('image/png');
});
