# Монгол Аян — Монгол соёлын аялал

Монгол соёлын 10 өртөөгөөр (төрийн бэлгэ тэмдэг, хөгжим, гэр, хувцас, мал, идээ, наадам, ястан, тоглоом, бичиг ба түүх) хөтөчтэй аялж, гар оролцоо хийж, асуултад хариулан 10 шагай цуглуулдаг вэбсайт. Компьютер, таблет, утсан дээр; **3D** ба хөнгөн **2D** горимтой; монгол, англи хэлтэй.

**Сайт:** https://mongolayan.xyz

*In English: an interactive 3D/2D journey through ten stations of Mongolian culture, in Mongolian and English. Vite + three.js, no framework, no tracking.*

## Ажиллуулах

[Node.js](https://nodejs.org) 20.19 ба түүнээс шинэ хувилбар хэрэгтэй.

```bash
npm install
npm run dev
```

Хөтөч дээр `http://localhost:5173`-ыг нээнэ. Утсаараа үзэх бол утас, компьютер хоёр нэг Wi-Fi-д холбогдсон байх ба терминал дээрх `Network:` хаягийг нээнэ.

| Тушаал | Юу хийдэг |
|---|---|
| `npm run dev` | Хөгжүүлэлтийн сервер |
| `npm run build` | `dist/`-д бүтээнэ |
| `npm run preview` | `dist/`-ийг локалд үзүүлнэ |
| `npm run lint` | ESLint, Prettier, орчуулгын шалгалт |
| `npm run format` | Кодыг автоматаар засаж, жигдэлнэ |
| `npm test` | Бүтээгээд Playwright тестүүдийг ажиллуулна |
| `npm run icons` | `public/brand/*.svg`-ээс favicon, апп-ын дүрсүүдийг үүсгэнэ |
| `npm run deploy` | Бүтээгээд **production**-д байршуулна (Cloudflare) |

## Тест

Анх удаа хөтчүүдийг татна: `npx playwright install chromium webkit`.

```bash
npm test                                             # бүгд
npx playwright test --project='chromium-phone-*'     # нэг дэлгэц, нэг хөтөч
npx playwright test --project='3d-*'                 # зөвхөн 3D (GPU, Google Chrome хэрэгтэй)
BASE_URL=https://… npx playwright test               # байршуулсан хаягийг шалгах
```

- 7 дэлгэц (320×568-аас 1920×1080, хэвтээ утас 844×390 орно) × Chromium, WebKit × `full` (дуутай) / `calm` (дуугүй, багасгасан хөдөлгөөн).
- Тест бүр консолын алдаа/анхааруулга, бүтэлгүй хүсэлт гарвал унана (`tests/fixtures.js`). Дэлгэц бүрийг хальсалт, давхцал, 44 px-ээс жижиг товч, 14 px-ээс жижиг текст, axe хүртээмжээр шалгана (`tests/audit.js`).

### GitHub Actions (`.github/workflows/test.yml`)

Хүнд тестийг компьютер дээрээ биш, GitHub дээр ажиллуулна.

| Ажил | Хэзээ | Юу |
|---|---|---|
| `test` | `cleanup/**` руу push бүрт, эсвэл гараар | lint, build, Playwright (Chromium) |
| `devices` | Гараар: `gh workflow run test.yml --ref <салбар> -f task=devices` | WebKit (iPhone Safari), таблет — гаргахын өмнө |
| `lighthouse` | Гараар: `… -f task=lighthouse -f compare=<commit>` | Lighthouse (утас), 5 удаагийн медиан; `compare`-ийг ижил сервер дээр зэрэгцүүлнэ |

## Байршуулах

```bash
npx wrangler login      # анх удаа
npm run deploy
```

Production-д гаргахгүйгээр урьдчилж үзэх: `npm run build && npx wrangler versions upload` — preview хаяг өгнө.

**Буцаах:** `npx wrangler versions list`-ээс өмнөх хувилбарын ID-г олоод `npx wrangler rollback <ID>`.

## Бүтэц

| Хаана | Юу |
|---|---|
| `index.html` | Бүх дэлгэцийн бүтэц (монгол текст нь англи руу автоматаар орчуулагдана) |
| `src/main.js` | Эхлэл: 3D эсвэл 2D хувилбарыг сонгож ачаална |
| `src/app.js` | Аяллын удирдлага: өртөө солих, `ui/` хэсгүүдийг холбох |
| `src/i18n/` | **Бүх текст.** `content-mn.js`, `content-en.js` — баримт, сорил; `mn.js`, `en.js` — товч, мэдэгдэл, тайлбар |
| `src/ui/` | Карт, сорил, гар оролцоо, тойм зураг, цэс, тохиргоо, гэрчилгээ, зургийн горим |
| `src/three/` | 3D: тайз (`scene3d.js`), ертөнц (`world.js`), өртөөнүүд (`stations/`), загварууд (`models/`), тэнгэр, цаг агаар, газар |
| `src/view2d.js` | 2D хувилбар (3D-тэй ижил интерфейстэй) |
| `src/env.js` | Улаанбаатарын бодит цаг, улирал, нарны байрлал |
| `src/audio.js` | Дуу: орчны, эффект, миксер |
| `src/store.js` | Явцыг localStorage-д хадгалах |
| `src/journey.js` | Амжилтуудын дүрэм |
| `src/sw.js` | Service worker: офлайн ажиллагаа (`vite.config.js` бүтээнэ) |
| `worker/index.js` | Cloudflare Worker: www → `https://mongolayan.xyz` шилжүүлэг (`wrangler.jsonc`) |
| `404.html` | Байхгүй хаягийн хуудас |
| `public/brand/` | Лого «Гэр»: `mark.svg` (цайвар дэвсгэр), `mark-dark.svg` (бараан), `favicon.svg` |
| `src/brand.js` | Логог толгой, гэрчилгээнд оруулах |
| `src/styles/` | Загвар; `tokens.css` — өнгө, фонт, зайн утгууд |
| `public/` | Дуу, 3D загвар, текстур, фавикон |
| `tests/` | Playwright тест |
| `tools/` | Дуу, загвар, текстур бэлтгэх ба орчуулга шалгах скриптүүд |
| `design/DESIGN.md` | Дизайны шийдвэрүүд |
| `ROADMAP.md` | Хийсэн ажил, шалгуулах зүйлс |

**Толь засах:** `src/i18n/glossary.js` (үг, таних үндэс `re`, тайлбар — MN/EN).

**Текст засах:** `src/i18n/content-mn.js`-д баримт, асуултыг засна (сорилын **эхний хариулт нь зөв**, дэлгэцэд холилдоно), дараа нь `content-en.js`-ийн харгалзах хэсгийг засна. `npm run lint` хоёр хэлний түлхүүр таарч буйг шалгана.

## Хаягийн параметрүүд

| Параметр | Үйлдэл |
|---|---|
| `?2d` / `?3d` | Горимыг хүчээр сонгох |
| `?lang=en` / `?lang=mn` | Хэл |
| `?season=winter&hour=21&weather=snow` | Улирал (`spring summer autumn winter`), цаг (0–24), цаг агаар (`clear rain snow storm dust`) |
| `?fps` | Дэлгэцийн буланд FPS, хамгийн удаан кадр, чанарын түвшин |
| `?debug` | Консол дээр `window.__ayan` (scene, camera, renderer, чанар солих гэх мэт) |
| `?debug&slowms=20` | Удаан төхөөрөмж дуурайх: кадр бүрт ойролцоогоор N мс нэмнэ |

## Эх сурвалж, лиценз

Дуу, 3D загвар, текстур, фонтын зохиогч ба лицензийг [CREDITS.md](CREDITS.md)-ээс үзнэ үү.
