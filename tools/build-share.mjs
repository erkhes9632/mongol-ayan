// Хуваалцах зураг (public/og.jpg) ба PWA дүрсүүдийг (public/icons) үүсгэнэ.
// Ажиллуулах: npm run build && npm run preview -- --port 4173, дараа нь node tools/build-share.mjs
import fs from 'node:fs';
import sharp from 'sharp';
import { chromium } from '@playwright/test';

const svg = fs.readFileSync('public/favicon.svg', 'utf8');
fs.mkdirSync('public/icons', { recursive: true });
const icon = (size, file, source = svg) =>
  sharp(Buffer.from(source), { density: 1200 }).resize(size, size).png({ palette: true }).toFile(`public/icons/${file}`);
await icon(192, 'icon-192.png');
await icon(512, 'icon-512.png');
// Булангүй дэвсгэр: систем өөрөө тайрна. maskable — тэмдэг төвийн 80%-д багтана.
const square = svg.replace('rx="7"', '');
await icon(180, 'apple-touch-icon.png', square);
await icon(
  512,
  'maskable-512.png',
  square.replace('<g fill="#f9cf02">', '<g fill="#f9cf02" transform="translate(16 16) scale(.8) translate(-16 -16)">'),
);

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce', serviceWorkers: 'block' });
await page.goto('http://localhost:4173/?2d&lang=mn&season=summer&hour=19.6&weather=clear');
await page.waitForSelector('#start:not([disabled])');
await page.addStyleTag({
  content: `.intro-actions, .hint, #start-2d, #webgl-msg, #lang-toggle, .intro-stats { display: none !important }
    .intro-title { font-size: 132px !important } .lead { font-size: 27px !important; max-width: 640px !important }`,
});
await page.waitForTimeout(800);
const png = await page.screenshot();
await sharp(png).jpeg({ quality: 86, mozjpeg: true }).toFile('public/og.jpg');
await browser.close();
