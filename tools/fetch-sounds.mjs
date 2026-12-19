// Freesound-ийн CC0 дуунуудын HQ preview-г татна (нэвтрэлт шаардлагагүй) → assets-src/sfx/<id>.mp3
// Лицензийг хуудаснаас нь дахин шалгаж, CC0 биш бол зогсооно.
import { mkdirSync, writeFileSync, existsSync } from 'fs';
import { SOUNDS } from './sounds.mjs';

const UA = { 'User-Agent': 'Mozilla/5.0 (mongol-ayan asset fetch)' };
mkdirSync('assets-src/sfx', { recursive: true });
for (const [name, s] of Object.entries(SOUNDS)) {
  const out = `assets-src/sfx/${s.id}.mp3`;
  if (existsSync(out)) continue;
  const page = await (await fetch(`https://freesound.org/s/${s.id}/`, { headers: UA })).text();
  if (!/creativecommons\.org\/publicdomain\/zero\/1\.0/.test(page)) throw new Error(`${name} (#${s.id}) CC0 биш байна — зогслоо`);
  const m = page.match(new RegExp(`https://cdn\\.freesound\\.org/previews/\\d+/${s.id}_\\d+-(?:hq|lq)\\.mp3`));
  if (!m) throw new Error(`${name}: preview олдсонгүй`);
  const url = m[0].replace('-lq.mp3', '-hq.mp3');
  const r = await fetch(url, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  writeFileSync(out, Buffer.from(await r.arrayBuffer()));
  console.log('✓', name, s.id);
}
