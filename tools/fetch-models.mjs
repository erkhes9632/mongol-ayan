// CC0 glTF загварууд (Poly Haven, 1k) → assets-src/models/<id>/  (git-д орохгүй)
import { mkdirSync, writeFileSync, existsSync } from 'fs';
import { dirname } from 'path';
export const MODELS = ['rock_07', 'rock_09', 'stone_fire_pit', 'wooden_bucket_01', 'shrub_03', 'weed_plant_02', 'dandelion_01'];
for (const id of MODELS) {
  const dir = `assets-src/models/${id}`;
  if (existsSync(`${dir}/${id}.gltf`)) continue;
  const f = await (await fetch(`https://api.polyhaven.com/files/${id}`)).json();
  const g = f.gltf['1k'].gltf;
  mkdirSync(dir, { recursive: true });
  const save = async (url, rel) => {
    mkdirSync(dirname(`${dir}/${rel}`), { recursive: true });
    writeFileSync(`${dir}/${rel}`, Buffer.from(await (await fetch(url)).arrayBuffer()));
  };
  await save(g.url, `${id}.gltf`);
  for (const [rel, v] of Object.entries(g.include || {})) await save(v.url, rel);
  writeFileSync(`${dir}/SOURCE.txt`, `Poly Haven — ${id} — CC0 — https://polyhaven.com/a/${id}\n`);
  console.log('ok', id);
}
