// Гар оролцоо бүрийг эхнээс нь дуустал хийх «тоглогч». Хугацаа тааруулах тоглоомуудыг хуудас доторх rAF-аар тоглоно.
export const PLAY = {
  async symbols(page) {
    const b = page.locator('.a-hold');
    await b.scrollIntoViewIfNeeded();
    const r = await b.boundingBox();
    await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
    await page.mouse.down();
    await page.locator('.a-done').waitFor();
    await page.mouse.up();
  },
  // Дуу сонсохгүйгээр, зөвхөн гэрэлтсэн утсыг хараад давтана
  async music(page) {
    const seq = await page.evaluate(
      () =>
        new Promise((res) => {
          const seen = [],
            pads = [...document.querySelectorAll('.kh-pad')];
          // Нэг товшилт хэд хэдэн өөрчлөлт бүртгэдэг тул багц бүрд нэг товчийг нэг л удаа тоолно
          const lit = (m) => m.target.classList.contains('on') && !m.oldValue.split(' ').includes('on');
          const mo = new MutationObserver((ms) =>
            new Set(ms.filter(lit).map((m) => m.target)).forEach((t) => {
              seen.push(pads.indexOf(t));
              if (seen.length === 4) {
                mo.disconnect();
                setTimeout(() => res(seen), 1000);
              }
            }),
          );
          pads.forEach((p) => mo.observe(p, { attributes: true, attributeFilter: ['class'], attributeOldValue: true }));
          document.querySelector('.kh-again').click();
        }),
    );
    for (const i of seq) await page.locator('.kh-pad').nth(i).click();
  },
  async home(page) {
    await page.evaluate(
      () =>
        new Promise((res) => {
          const t = document.querySelector('.a-toono'),
            go = document.querySelector('.a-go');
          const tick = () => {
            if (Math.abs(parseFloat(t.style.left) - 50) < 4) {
              go.click();
              if (document.querySelector('.a-done')) return res();
            }
            requestAnimationFrame(tick);
          };
          tick();
        }),
    );
  },
  async clothes(page) {
    for (const k of ['d', 'b', 'h']) await page.locator(`.a-sw[data-k="${k}"]`).nth(1).click();
  },
  async animals(page) {
    for (let k = 0; k < 5; k++) {
      const n = page.locator('.a-name:not(:disabled)').first();
      const id = await n.getAttribute('data-n');
      await n.click();
      await page.locator(`.a-ico[data-n="${id}"]`).click();
    }
  },
  async food(page) {
    await page.evaluate(
      () =>
        new Promise((res) => {
          let n = 0;
          const t = setInterval(() => {
            document.querySelector('.a-go').click();
            if (++n === 30) {
              clearInterval(t);
              res();
            }
          }, 25);
        }),
    );
  },
  async naadam(page) {
    await page.evaluate(
      () =>
        new Promise((res) => {
          const aim = document.querySelector('.a-aim'),
            go = document.querySelector('.a-go');
          let shots = 0,
            last = 0;
          const tick = (now) => {
            const x = parseFloat(aim.style.left),
              y = parseFloat(aim.style.top);
            if (now - last > 300 && (shots > 0 || (Math.abs(x - 50) < 17 && Math.abs(y - 62) < 10))) {
              go.click();
              last = now;
              if (++shots === 3) return res();
            }
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }),
    );
  },
  async ethnic(page) {
    for (let k = 0; k < 4; k++) await page.locator('.a-chip[data-w="1"]:not(:disabled)').first().click();
  },
  async games(page) {
    for (let k = 0; k < 3; k++) await page.locator('.a-go').click();
  },
  async history(page) {
    await page.locator('#act input').fill('Тэмүүлэн');
    await page.locator('.a-go').click();
  },
};
