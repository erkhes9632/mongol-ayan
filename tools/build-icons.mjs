// npm run icons: public/brand/*.svg-ээс favicon ба апп-ын дүрсүүдийг үүсгэнэ.
import fs from 'node:fs';
import sharp from 'sharp';

const PAPER = '#EFE5CF';
const read = (name) => fs.readFileSync(`public/brand/${name}`, 'utf8');
const favicon = read('favicon.svg');
// Тэмдгийн агуулга y 28–144: дүрсэнд нүдэнд голлож харагдахаар viewBox-ийг 6 нэгж доошлуулна
const mark = read('mark.svg').replace('viewBox="0 0 160 160"', 'viewBox="0 6 160 160"');

const png = (svg, size) =>
  sharp(Buffer.from(svg), { density: (72 * size) / 160 })
    .resize(size, size)
    .png()
    .toBuffer();

/** Бүтэн тэмдэг цаасан дэвсгэр дээр; pad — тал бүрийн зай (0–1) */
async function onPaper(size, pad, file) {
  const inner = Math.round(size * (1 - pad * 2));
  await sharp({ create: { width: size, height: size, channels: 3, background: PAPER } })
    .composite([{ input: await png(mark, inner), gravity: 'centre' }])
    .png({ palette: true })
    .toFile(`public/icons/${file}`);
}

/** ICO: толгой (6 байт) + дүрс бүрийн бичлэг (16 байт) + PNG-үүд */
function ico(images) {
  const head = Buffer.alloc(6 + images.length * 16);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, data }, i) => {
    const at = 6 + i * 16;
    head.writeUInt8(size, at);
    head.writeUInt8(size, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(data.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += data.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.data)]);
}

fs.mkdirSync('public/icons', { recursive: true });
const small = [];
for (const size of [16, 32, 48]) small.push({ size, data: await png(favicon, size) });
fs.writeFileSync('public/favicon.ico', ico(small));
fs.writeFileSync('public/icons/favicon-32.png', small[1].data);
await onPaper(180, 0.12, 'apple-touch-icon.png');
await onPaper(192, 0.12, 'icon-192.png');
await onPaper(512, 0.12, 'icon-512.png');
await onPaper(512, 0.2, 'icon-maskable-512.png');
