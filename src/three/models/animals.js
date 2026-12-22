// Мал, амьтан: таван хошуу мал, сарлаг, тахь, цаа буга, нохой — loft-оор урласан.
import * as THREE from 'three';
import { vnoise } from '../../noise.js';
import { withKit } from '../matkit.js';
import { G, loft, part, merged, roughen } from './base.js';
import { SPECIES } from './species.js';

// ---------- Дөрвөн хөлт амьтан ----------
// Урагшаа +x, дээшээ +y. Хэмжээ нь бодит (Монгол адуу ташаагаараа ~1.3 м).

/** Амьтан: бүх хэсэг нь ноос/үсний текстуртай */
// Хонь, ямаа — ноос (буржгар), бусад нь богино үс (арьсны нарийн ширхэг)
export const animal = (type) => {
  const a = withKit(type === 'sheep' || type === 'goat' ? 'fur' : 'leather', () => animalImpl(type));
  a.userData.animalType = type;
  return a;
};
function animalImpl(type) {
  const S = SPECIES[type];
  const g = new THREE.Group();
  const body = [],
    head = [];
  const { hy, len, ry, rz, t } = S;
  // Их бие: урт дагуу дугуйрсан, мөрөн дээр (сарлаг) бөгтөр
  const tp = [],
    tr = [],
    tc = [];
  for (let k = 0; k <= 9; k++) {
    const u = k / 9,
      x = -len / 2 + u * len;
    const m = Math.pow(Math.sin(Math.PI * (0.05 + 0.9 * u)), 0.42);
    const hump = (S.hump || 0) * Math.exp(-((u - 0.78) ** 2) / 0.02);
    tp.push([x, hy + hump * 0.6 + 0.03 * Math.sin(u * Math.PI * 2), 0]);
    tr.push([ry * m + hump, rz * m]);
    tc.push(S.belly && (k === 0 || k === 9) ? S.coat : S.coat);
  }
  const torso = loft(tp, tr, { seg: 18, col: tc });
  if (S.woolBody) roughen(torso, 0.035, 11, 3);
  body.push(torso);
  if (S.skirt) {
    // Сарлагийн урт унжсан үс
    const sk = loft(
      tp.slice(1, 9).map(([x, y]) => [x, y - 0.05, 0]),
      tr.slice(1, 9).map(([a, b]) => [a * 1.02, b * 1.08]),
      { seg: 18, col: S.dark },
    );
    const p = sk.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y < hy - 0.05) p.setY(i, y - (hy - y) * 0.75 - vnoise(p.getX(i) * 14, p.getZ(i) * 14, 4) * 0.12);
    }
    sk.computeVertexNormals();
    body.push(sk);
  }
  if (S.humps) {
    for (const hx of [-0.38, 0.28]) {
      const h = loft(
        [
          [hx, hy + 0.15, 0],
          [hx + 0.02, hy + 0.42, 0],
          [hx + 0.05, hy + 0.62, 0],
          [hx + 0.07, hy + 0.7, 0],
        ],
        [
          [0.3, 0.24],
          [0.24, 0.18],
          [0.12, 0.1],
          [0.04, 0.04],
        ],
        { seg: 14, col: [S.coat, S.coat, S.dark, S.dark], hint: [1, 0, 0] },
      );
      body.push(roughen(h, 0.03, 13, 5));
    }
  }
  // Хөл: урд — тохой, өвдөг, шагай; хойд — гуя, тахим
  const L = hy;
  for (const sz of [1, -1]) {
    const fz = sz * rz * 0.5,
      fx = len * 0.34,
      bx = -len * 0.36;
    body.push(
      loft(
        [
          [fx, hy, fz],
          [fx + 0.03, L * 0.55, fz],
          [fx + 0.01, L * 0.32, fz],
          [fx + 0.03, L * 0.09, fz],
          [fx + 0.06, 0.012, fz],
        ],
        [
          [t * 1.6, t * 1.3],
          [t * 1.05, t * 0.9],
          [t * 0.68, t * 0.6],
          [t * 0.6, t * 0.55],
          [t * 0.68, t * 0.66],
        ],
        { seg: 9, col: [S.coat, S.coat, S.leg2, S.leg2, S.hoof] },
      ),
    );
    body.push(
      loft(
        [
          [bx, hy + 0.02, fz],
          [bx + 0.1, L * 0.62, fz],
          [bx - 0.08, L * 0.36, fz],
          [bx - 0.03, L * 0.09, fz],
          [bx + 0.01, 0.012, fz],
        ],
        [
          [t * 2.1, t * 1.6],
          [t * 1.35, t * 1.1],
          [t * 0.65, t * 0.55],
          [t * 0.6, t * 0.55],
          [t * 0.68, t * 0.66],
        ],
        { seg: 9, col: [S.coat, S.coat, S.leg2, S.leg2, S.hoof] },
      ),
    );
  }
  // Сүүл
  const rx = -len / 2;
  if (S.tail === 'long')
    body.push(
      loft(
        [
          [rx + 0.04, hy + 0.2, 0],
          [rx - 0.08, hy + 0.06, 0],
          [rx - 0.14, hy * 0.6, 0],
          [rx - 0.13, hy * 0.22, 0],
          [rx - 0.1, hy * 0.12, 0],
        ],
        [0.05, 0.08, 0.1, 0.09, 0.03],
        { seg: 9, col: S.dark, hint: [0, 0, 1] },
      ),
    );
  else if (S.tail === 'bushy')
    body.push(
      loft(
        [
          [rx + 0.04, hy + 0.15, 0],
          [rx - 0.06, hy - 0.05, 0],
          [rx - 0.08, hy * 0.45, 0],
          [rx - 0.06, hy * 0.25, 0],
        ],
        [0.04, 0.05, 0.11, 0.04],
        { seg: 9, col: S.dark, hint: [0, 0, 1] },
      ),
    );
  else if (S.tail === 'thin')
    body.push(
      loft(
        [
          [rx + 0.04, hy + 0.15, 0],
          [rx - 0.05, hy - 0.05, 0],
          [rx - 0.06, hy - 0.4, 0],
        ],
        [0.04, 0.03, 0.05],
        { seg: 7, col: S.dark, hint: [0, 0, 1] },
      ),
    );
  else if (S.tail === 'fat')
    body.push(roughen(part(G.sphere(0.14, 12, 9), S.coat, { pos: [rx - 0.02, hy - 0.04, 0], scale: [0.8, 1.1, 1.05] }), 0.02, 12, 6));
  else if (S.tail === 'short')
    body.push(
      loft(
        [
          [rx + 0.03, hy + 0.15, 0],
          [rx - 0.04, hy + 0.12, 0],
          [rx - 0.06, hy + 0.04, 0],
        ],
        [0.03, 0.035, 0.015],
        { seg: 7, col: S.coat, hint: [0, 0, 1] },
      ),
    );
  else if (S.tail === 'curl')
    body.push(
      loft(
        [
          [rx + 0.03, hy + 0.1, 0],
          [rx - 0.06, hy + 0.2, 0],
          [rx - 0.05, hy + 0.33, 0],
          [rx + 0.06, hy + 0.36, 0],
          [rx + 0.12, hy + 0.3, 0],
        ],
        [0.05, 0.065, 0.07, 0.06, 0.03],
        { seg: 9, col: S.coat, hint: [0, 0, 1] },
      ),
    );

  // Хүзүү + толгой (хөдөлдөг хэсэг)
  const base = S.neck[0];
  const nb = (p) => [p[0] - base[0], p[1] - base[1], p[2] || 0];
  const neckCol = S.neckCol || (S.woolBody ? S.coat : S.coat);
  let neckGeo = loft(S.neck.map(nb), S.neckR, { seg: 14, col: neckCol, hint: [-1, 1, 0] });
  if (S.woolBody || S.wool) neckGeo = roughen(neckGeo, S.wool ? 0.025 : 0.03, 12, 9);
  head.push(neckGeo);
  const headCol = S.headCol || S.coat;
  head.push(
    loft(S.head.map(nb), S.headR, {
      seg: 14,
      col: [headCol, headCol, headCol, S.muzzle, S.muzzle].slice(0, S.head.length),
      hint: [0, 1, 0],
    }),
  );
  // Чих
  const [ex, ey] = S.ears;
  for (const sz of [1, -1]) {
    const ez = sz * S.headR[0][1] * 0.7;
    const tip = S.earsDroop ? [ex - 0.02, ey - 0.06, ez + sz * 0.12] : [ex - 0.03, ey + 0.11, ez + sz * 0.02];
    head.push(
      loft(
        [nb([ex, ey - 0.02, ez]), nb(tip)],
        [
          [0.035, 0.022],
          [0.006, 0.006],
        ],
        { seg: 6, col: headCol, hint: [1, 0, 0] },
      ),
    );
  }
  // Дэл
  if (S.mane) {
    const crest = S.neck.map(([x, y], i) => [x - 0.07 + i * 0.01, y + S.neckR[i][0] * 0.82, 0]);
    crest.push([S.head[0][0] + 0.02, S.head[0][1] + 0.1, 0]);
    const erect = S.mane === 'erect';
    head.push(
      roughen(
        loft(
          crest.map(nb),
          crest.map((_, i) => (erect ? [0.09 - i * 0.005, 0.03] : [0.07, 0.05 + (i % 2) * 0.012])),
          { seg: 8, col: S.dark, hint: [-1, 1, 0] },
        ),
        0.012,
        25,
        2,
      ),
    );
    if (!erect)
      head.push(
        loft([nb([S.head[0][0] + 0.06, S.head[0][1] + 0.08, 0]), nb([S.head[1][0] + 0.06, S.head[1][1] - 0.02, 0])], [0.035, 0.02], {
          seg: 6,
          col: S.dark,
        }),
      );
  }
  // Эвэр
  const hx0 = S.head[0][0],
    hy0 = S.head[0][1];
  if (S.horns === 'yak')
    for (const sz of [1, -1])
      head.push(
        loft(
          [
            nb([hx0 + 0.04, hy0 + 0.08, sz * 0.12]),
            nb([hx0 + 0.02, hy0 + 0.14, sz * 0.3]),
            nb([hx0 + 0.06, hy0 + 0.3, sz * 0.34]),
            nb([hx0 + 0.1, hy0 + 0.38, sz * 0.26]),
          ],
          [0.05, 0.04, 0.025, 0.008],
          { seg: 8, col: S.horn },
        ),
      );
  if (S.horns === 'goat')
    for (const sz of [1, -1])
      head.push(
        loft(
          [
            nb([hx0 + 0.02, hy0 + 0.05, sz * 0.03]),
            nb([hx0 - 0.04, hy0 + 0.17, sz * 0.05]),
            nb([hx0 - 0.14, hy0 + 0.2, sz * 0.08]),
            nb([hx0 - 0.2, hy0 + 0.13, sz * 0.09]),
          ],
          [0.025, 0.02, 0.012, 0.004],
          { seg: 7, col: S.horn },
        ),
      );
  if (S.horns === 'antler')
    for (const sz of [1, -1]) {
      const beam = [
        [hx0 + 0.01, hy0 + 0.06, sz * 0.05],
        [hx0 - 0.06, hy0 + 0.32, sz * 0.2],
        [hx0 - 0.04, hy0 + 0.6, sz * 0.27],
        [hx0 + 0.08, hy0 + 0.78, sz * 0.22],
      ];
      head.push(loft(beam.map(nb), [0.03, 0.025, 0.018, 0.006], { seg: 7, col: S.horn }));
      head.push(loft([nb(beam[1]), nb([hx0 + 0.12, hy0 + 0.36, sz * 0.14])], [0.016, 0.005], { seg: 6, col: S.horn }));
      head.push(loft([nb(beam[2]), nb([hx0 + 0.08, hy0 + 0.62, sz * 0.32])], [0.014, 0.004], { seg: 6, col: S.horn }));
    }
  if (S.beard)
    head.push(
      loft([nb([S.head[2][0], S.head[2][1] - 0.04, 0]), nb([S.head[2][0] - 0.02, S.head[2][1] - 0.13, 0])], [0.025, 0.006], {
        seg: 6,
        col: S.dark,
      }),
    );

  g.add(merged(body));
  const neck = new THREE.Group();
  neck.position.set(base[0], base[1], 0);
  neck.userData.dynamic = true; // stAnimals хүзүүг хөдөлгөнө
  neck.add(merged(head));
  g.add(neck);
  g.userData.bodyY = 0;
  return g;
}
