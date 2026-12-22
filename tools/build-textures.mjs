// assets-src → public/tex/*.ktx2 (KTX2, Basis Universal). Утсанд зориулж:
//   • өнгө (albedo): ETC1S, sRGB, mipmap — жижиг файл
//   • normal + roughness нэг файлд: R,G = normal XY, B = roughness (Z-ийг shader-т сэргээнэ). ETC1S дээд чанар, linear
//     (UASTC нь 1k-д ~1.3 МБ байсан — утсанд хэт том; ETC1S ~5 дахин жижиг, хол зайнаас ялгаагүй)
// Газрын 5 багц 1024px тусдаа файл; загварын 8 материал 512px texture array (нэг sampler).
// Шаардлага: brew install basis_universal; npm i -D sharp
import sharp from 'sharp';
import { mkdirSync, rmSync, statSync, writeFileSync } from 'fs';
import { execFileSync } from 'child_process';

const SRC = 'assets-src',
  OUT = 'public/tex',
  TMP = 'assets-src/.tmp';
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });
export const GROUND = ['grass', 'dry', 'dirt', 'gravel', 'snow'];
export const KIT = ['felt', 'wood', 'paint', 'rope', 'leather', 'fur', 'cloth', 'stone'];

async function albedo(name, size) {
  const out = `${TMP}/${name}_a${size}.png`;
  await sharp(`${SRC}/${name}/albedo.jpg`).resize(size, size).png().toFile(out);
  return out;
}
async function nr(name, size) {
  const out = `${TMP}/${name}_nr${size}.png`;
  const [n, r] = await Promise.all([
    sharp(`${SRC}/${name}/normal.jpg`).resize(size, size).removeAlpha().raw().toBuffer(),
    sharp(`${SRC}/${name}/rough.jpg`).resize(size, size).greyscale().raw().toBuffer(),
  ]);
  const px = Buffer.alloc(size * size * 3);
  for (let i = 0; i < size * size; i++) {
    px[i * 3] = n[i * 3];
    px[i * 3 + 1] = n[i * 3 + 1];
    px[i * 3 + 2] = r[i];
  }
  await sharp(px, { raw: { width: size, height: size, channels: 3 } })
    .png()
    .toFile(out);
  return out;
}
const basis = (files, out, { linear = false, uastc = false, array = false } = {}) => {
  const args = ['-ktx2', '-mipmap', ...(array ? ['-tex_type', '2darray'] : []), ...(linear ? ['-linear'] : ['-srgb'])];
  if (uastc) args.push('-uastc', '-uastc_level', '2', '-uastc_rdo_l', '1.5', '-ktx2_zstandard_level', '18');
  else args.push('-q', linear ? '255' : '160', '-comp_level', '2');
  execFileSync('basisu', [...args, ...files.flatMap((f) => ['-file', f]), '-output_file', out], { stdio: 'pipe' });
  console.log(out, Math.round(statSync(out).size / 1024) + ' KB');
};

for (const g of GROUND) {
  basis([await albedo(g, 1024)], `${OUT}/${g}_a.ktx2`);
  basis([await nr(g, 1024)], `${OUT}/${g}_nr.ktx2`, { linear: true });
}
basis(await Promise.all(KIT.map((k) => albedo(k, 512))), `${OUT}/kit_a.ktx2`, { array: true });
basis(await Promise.all(KIT.map((k) => nr(k, 512))), `${OUT}/kit_nr.ktx2`, { linear: true, array: true });
// Давхарга бүрийн дундаж өнгө (linear) — shader albedo/дундаж ≈ 1 болгоно (өнгө биш, ширхэг нэмнэ)
const lin = (v) => {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
async function avg(name) {
  const px = await sharp(`${SRC}/${name}/albedo.jpg`).resize(64, 64).removeAlpha().raw().toBuffer();
  const m = [0, 0, 0];
  for (let i = 0; i < px.length; i += 3) for (let c = 0; c < 3; c++) m[c] += lin(px[i + c]);
  return m.map((v) => +(v / (px.length / 3)).toFixed(4));
}
const avgs = {};
for (const n of [...GROUND, ...KIT]) avgs[n] = await avg(n);
writeFileSync(`${OUT}/avg.json`, JSON.stringify({ ground: GROUND, kit: KIT, avg: avgs }));
rmSync(TMP, { recursive: true });
