// Монголын газрын зургийн өгөгдөл: аймгийн хил, нуур → src/three/map-data.js
// Эх: Natural Earth 1:10m (public domain). Нэг удаа ажиллуулна:
//   node tools/build-map.mjs <ne_10m_admin_1_states_provinces.geojson> <ne_10m_lakes.geojson>
// Файлууд: https://github.com/nvkelso/natural-earth-vector/tree/master/geojson
import fs from 'node:fs';
import prettier from 'prettier';

const [, , provincesFile, lakesFile] = process.argv;
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8')).features;
const TOL = 0.045; // градус (~4 км): зургийн хэмжээнд үл мэдэгдэнэ
const round = ([x, y]) => [+x.toFixed(2), +y.toFixed(2)];
const key = ([x, y]) => `${x.toFixed(4)},${y.toFixed(4)}`;

/** Ramer–Douglas–Peucker */
function simplify(pts, tol) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts.at(-1)];
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0,
    at = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const d = len ? Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / len : Math.hypot(x - a[0], y - a[1]);
    if (d > far) [far, at] = [d, i];
  }
  if (far <= tol) return [a, b];
  return [...simplify(pts.slice(0, at + 1), tol).slice(0, -1), ...simplify(pts.slice(at), tol)];
}

// Хоёр аймгийн дундах хэрчмүүдийг л авна (улсын хилийг geo.js зурдаг)
const edges = new Map();
for (const f of read(provincesFile).filter((p) => p.properties.adm0_a3 === 'MNG'))
  for (const ring of f.geometry.coordinates)
    for (let i = 1; i < ring.length; i++) {
      const id = [key(ring[i - 1]), key(ring[i])].sort().join('|');
      edges.set(id, { n: (edges.get(id)?.n ?? 0) + 1, a: ring[i - 1], b: ring[i] });
    }
const next = new Map();
for (const { n, a, b } of edges.values()) {
  if (n < 2) continue;
  for (const [p, q] of [
    [a, b],
    [b, a],
  ])
    next.set(key(p), [...(next.get(key(p)) ?? []), q]);
}
// Уулзвараас уулзвар хүртэл гинжлэнэ
const used = new Set();
const lines = [];
function chain(start, to) {
  const line = [start];
  let [prev, cur] = [start, to];
  for (;;) {
    used.add([key(prev), key(cur)].sort().join('|'));
    line.push(cur);
    const on = next.get(key(cur));
    if (on.length !== 2) break;
    const go = on.find((q) => !used.has([key(cur), key(q)].sort().join('|')));
    if (!go) break;
    [prev, cur] = [cur, go];
  }
  return line;
}
for (const pass of ['node', 'loop'])
  for (const [k, qs] of next) {
    if (pass === 'node' && qs.length === 2) continue;
    const p = k.split(',').map(Number);
    for (const q of qs) if (!used.has([k, key(q)].sort().join('|'))) lines.push(simplify(chain(p, q), TOL).map(round));
  }

const LAKES = { 'Khövsgöl Nuur': 'khovsgol', 'Uvs Nuur': 'uvs', 'Har Us Nuur': 'kharUs' };
const lakes = {};
for (const f of read(lakesFile)) {
  const id = LAKES[f.properties.name];
  if (!id) continue;
  const ring = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : f.geometry.coordinates[0][0];
  const half = Math.floor(ring.length / 2); // битүү цагирагийг хоёр хувааж хялбарчилна
  lakes[id] = [...simplify(ring.slice(0, half + 1), 0.02).slice(0, -1), ...simplify(ring.slice(half), 0.02).slice(0, -1)].map(round);
}

const src = `// tools/build-map.mjs үүсгэсэн — гараар бүү зас. Natural Earth 1:10m (public domain), хялбарчилсан.
/** Аймгуудын хоорондох хил: [урт, өргөрөг] шугамууд */
export const PROVINCE_LINES = ${JSON.stringify(lines)};
/** Нуурууд: битүү олон өнцөгт */
export const LAKES = ${JSON.stringify(lakes)};
`;
const out = new URL('../src/three/map-data.js', import.meta.url);
fs.writeFileSync(out, await prettier.format(src, { ...(await prettier.resolveConfig(out)), parser: 'babel' }));
console.log(
  'шугам',
  lines.length,
  'цэг',
  lines.flat().length,
  Object.entries(lakes)
    .map(([k, v]) => `${k}:${v.length}`)
    .join(' '),
);
