// CC0 PBR текстурүүдийг татна (Poly Haven, ambientCG) → assets-src/<нэр>/{albedo,normal,rough}.jpg
// Ажиллуулах: node tools/fetch-textures.mjs   (assets-src/ нь git-д орохгүй; гаралт нь tools/build-textures.mjs)
import { mkdirSync, writeFileSync, existsSync } from 'fs';
import { execSync } from 'child_process';

export const SETS = {
  // Газар (1k)
  grass: { ph: 'sparse_grass' },
  dry: { ph: 'withered_grass' },
  dirt: { ph: 'dry_ground_01' },
  gravel: { ph: 'gravelly_sand' },
  snow: { ph: 'snow_01' },
  // Загварын материал (512, texture array)
  felt: { acg: 'Fabric034' },
  wood: { ph: 'weathered_planks' },
  paint: { ph: 'wood_peeling_paint_weathered' },
  rope: { acg: 'Rope001' },
  leather: { ph: 'brown_leather' },
  fur: { ph: 'wool_boucle' },
  cloth: { ph: 'rough_linen' },
  stone: { ph: 'rock_boulder_dry' },
};

const get = async (url, out) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  writeFileSync(out, Buffer.from(await r.arrayBuffer()));
};

for (const [name, s] of Object.entries(SETS)) {
  const dir = `assets-src/${name}`;
  if (existsSync(`${dir}/albedo.jpg`)) continue;
  mkdirSync(dir, { recursive: true });
  if (s.ph) {
    const f = await (await fetch(`https://api.polyhaven.com/files/${s.ph}`)).json();
    const pick = (k) => f[k]?.['1k']?.jpg?.url || f[k]?.['1k']?.png?.url;
    await get(pick('Diffuse'), `${dir}/albedo.jpg`);
    await get(pick('nor_gl'), `${dir}/normal.${pick('nor_gl').split('.').pop()}`);
    await get(pick('Rough'), `${dir}/rough.${pick('Rough').split('.').pop()}`);
    writeFileSync(`${dir}/SOURCE.txt`, `Poly Haven — ${s.ph} — CC0 — https://polyhaven.com/a/${s.ph}\n`);
  } else {
    await get(`https://ambientcg.com/get?file=${s.acg}_1K-JPG.zip`, `${dir}/src.zip`);
    execSync(`cd ${dir} && unzip -o -q src.zip && rm src.zip`);
    execSync(`cd ${dir} && mv *_Color.jpg albedo.jpg && mv *_NormalGL.jpg normal.jpg && mv *_Roughness.jpg rough.jpg`);
    writeFileSync(`${dir}/SOURCE.txt`, `ambientCG — ${s.acg} — CC0 — https://ambientcg.com/view?id=${s.acg}\n`);
  }
  console.log('ok', name);
}
