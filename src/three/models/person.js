// Хүн: дээл (халх, буриад, баяд, нэхий), малгай, царай, гарын байрлал; тусад нь бөх (зодог шуудагтай).
// Хувцасны онцлогийн эх сурвалж: SOURCES.md §4.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { setKit, withKit } from '../matkit.js';
import { G, M, VC, loft, part, merged, roughen } from './base.js';

// ---------- Дээлтэй хүн (~1.7 м) ----------
// Урагшаа +x. Өмсөгчийн баруун гар тал +z: дээл баруун тийш энгэрлэнэ.

// Арьсан дээр мод, даавууны ширхэг буухгүй
const skinLoft = (...a) => withKit('none', () => loft(...a));
const skinPart = (...a) => withKit('none', () => part(...a));
const SKIN = '#c08a62',
  HAIR = '#1d1714',
  BLACK = '#201d1c';

// Гарын байрлал: мөрнөөс бугуй хүртэлх цэгүүд ([x, y, |z|]); sides өгвөл хоёр гар өөр
const ARMS = {
  rest: [
    [0, 1.38, 0.165],
    [-0.01, 1.2, 0.245],
    [0.03, 1.0, 0.29],
    [0.1, 0.84, 0.285],
  ],
  // Гараа өвөр дээрээ
  fold: [
    [0, 1.38, 0.165],
    [0.0, 1.2, 0.255],
    [0.1, 1.07, 0.225],
    [0.2, 1.06, 0.09],
  ],
  // Бүсэндээ гараа тавих
  hip: [
    [0, 1.38, 0.165],
    [-0.04, 1.23, 0.3],
    [0.0, 1.08, 0.33],
    [0.1, 1.02, 0.2],
  ],
  // Гараа дэлгэж урих, бүжиглэх
  open: [
    [0, 1.38, 0.165],
    [0.06, 1.27, 0.32],
    [0.14, 1.24, 0.46],
    [0.24, 1.3, 0.56],
  ],
  // Жолоо барих
  rein: [
    [0, 1.38, 0.165],
    [0.05, 1.21, 0.25],
    [0.17, 1.11, 0.22],
    [0.3, 1.13, 0.1],
  ],
  // Золгох: ахмад гараа дээрээс, залуу доороос нь тосно
  reachHigh: [
    [0, 1.37, 0.17],
    [0.1, 1.2, 0.21],
    [0.27, 1.13, 0.2],
    [0.44, 1.13, 0.17],
  ],
  reachLow: [
    [0, 1.37, 0.17],
    [0.08, 1.15, 0.21],
    [0.24, 1.03, 0.2],
    [0.41, 1.05, 0.18],
  ],
};
/** pose → [баруун гар, зүүн гар] */
const POSES = {
  rest: ['rest', 'rest'],
  fold: ['fold', 'fold'],
  hip: ['hip', 'rest'],
  open: ['open', 'open'],
  dance: ['open', 'hip'],
  ride: ['rein', 'rein'],
  reachHigh: ['reachHigh', 'reachHigh'],
  reachLow: ['reachLow', 'reachLow'],
  hold: ['reachLow', 'hip'],
};

// Дээлийн их бие: [y, урд-арын радиус, хажуугийн радиус]
const HEM = [
  [0.15, 0.225, 0.29],
  [0.4, 0.195, 0.25],
  [0.72, 0.16, 0.205],
];
const TORSO = [
  [0.98, 0.125, 0.165],
  [1.08, 0.135, 0.18],
  [1.2, 0.14, 0.195],
  [1.32, 0.128, 0.2],
  [1.4, 0.1, 0.165],
  [1.455, 0.062, 0.075],
];
const BODY = [...HEM, ...TORSO];

/** Дээлийн гадаргуугийн урд тал: (y, z) цэг дэх x */
function front(y, z) {
  let i = 1;
  while (i < BODY.length - 1 && BODY[i][0] < y) i++;
  const [y0, a0, b0] = BODY[i - 1],
    [y1, a1, b1] = BODY[i];
  const k = THREE.MathUtils.clamp((y - y0) / (y1 - y0), 0, 1);
  const rx = a0 + (a1 - a0) * k,
    rz = b0 + (b1 - b0) * k;
  return rx * Math.sqrt(Math.max(0, 1 - (z / rz) ** 2));
}

/** Гадаргууг дагасан тууз (эмжээр, энгэр). pts: [[y, z]…] төв шугам, w — өргөн */
function ribbon(pts, w, color, lift = 0.006) {
  const line = [];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.03));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) line.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
  }
  const pos = [],
    idx = [];
  line.forEach(([y, z], i) => {
    const p = line[Math.max(0, i - 1)],
      q = line[Math.min(line.length - 1, i + 1)];
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const ny = (-(q[1] - p[1]) / len) * (w / 2),
      nz = ((q[0] - p[0]) / len) * (w / 2);
    for (const s of [1, 0, -1]) {
      const yy = y + ny * s,
        zz = z + nz * s;
      pos.push(front(yy, zz) + lift, yy, zz);
    }
    if (i) for (const c of [i * 3 - 3, i * 3 - 2]) idx.push(c, c + 3, c + 1, c + 1, c + 3, c + 4);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // Урагшаа (+x) харсан байх ёстой; эсрэг бол ороолгыг эргүүлнэ
  if (g.attributes.normal.getX(1) < 0) {
    for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
    g.setIndex(idx);
    g.computeVertexNormals();
  }
  setKit(g, color, 'cloth');
  return part(g, color);
}

// Дугуй энгэр: захын голоос баруун суга руу нумарна (халх, баяд)
const curved = (d = 0) => [
  [1.45 - d, 0.0],
  [1.4 - d, 0.004 - d * 0.4],
  [1.345 - d, 0.02 - d * 0.6],
  [1.3 - d, 0.055 - d * 0.4],
  [1.275 - d, 0.1],
  [1.262 - d, 0.17],
];
// Дөрвөлжин энгэр: цээжээр хөндлөн, доошоо, дахин баруун тийш (буриад)
const stepped = (d) => [
  [1.375 - d, -0.125],
  [1.375 - d, 0.045 - d],
  [1.265 - d, 0.045 - d],
  [1.265 - d, 0.17],
];

/** Тэгш өнцөгт эргэлттэй тууз: хэрчим бүрийг тусад нь, булангаа давхцуулж зурна */
const steps = (pts, w, color) =>
  pts.slice(1).map((b, i) => {
    const a = pts[i];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ext = (p, dir) => p.map((v, k) => v + (dir * (w / 2) * (b[k] - a[k])) / len);
    return ribbon([i ? ext(a, -1) : a, i < pts.length - 2 ? ext(b, 1) : b], w, color);
  });

const OUTFITS = {
  /** Халх: дугуй энгэр, нарийн хос эмжээр */
  khalkh: ({ trim, trim2 }) => [ribbon(curved(), 0.026, trim), ribbon(curved(0.026), 0.009, trim2)],
  /** Буриад: гурван өнгийн өргөн дөрвөлжин энгэр, бүсэлхийн оёдол */
  buryat: () => [
    ...steps(stepped(0), 0.03, '#2f8a4e'),
    ...steps(stepped(0.03), 0.03, BLACK),
    ...steps(stepped(0.06), 0.03, '#b3252e'),
    part(G.cyl(0.136, 0.14, 0.035, 18), '#b3252e', { pos: [0, 1.045, 0], scale: [1, 1, 1.32] }),
    part(G.cyl(0.136, 0.14, 0.02, 18), '#2f8a4e', { pos: [0, 0.955, 0], scale: [1, 1, 1.32] }),
  ],
  /** Баяд (Баруун Монгол): цагаан дээл, хар өргөн энгэр, эвхмэл хар зах, хар хормой */
  bayad: () => [
    ribbon(curved(0.02), 0.075, BLACK),
    ribbon(curved(0.064), 0.01, '#b3252e', 0.008),
    part(G.cyl(0.075, 0.125, 0.05, 18, 1, true), BLACK, { pos: [0.004, 1.445, 0], scale: [1, 1, 1.15] }),
    part(G.cyl(0.222, 0.229, 0.07, 22, 1, true), BLACK, { pos: [0, 0.19, 0], scale: [1, 1, 1.29] }),
    part(G.cyl(0.219, 0.222, 0.012, 22, 1, true), '#b3252e', { pos: [0, 0.232, 0], scale: [1, 1, 1.29] }),
  ],
  /** Өвлийн нэхий дээл: ноосон эмжээр */
  winter: ({ fur }) => [
    ribbon(curved(0.006), 0.055, fur, 0.014),
    roughen(part(G.torus(0.235, 0.035, 7, 24), fur, { pos: [0, 0.19, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 1.25, 1] }), 0.012, 24),
    roughen(part(G.torus(0.075, 0.032, 7, 16), fur, { pos: [0, 1.475, 0], rot: [Math.PI / 2, 0, 0] }), 0.01, 24),
  ],
};

// ---------- Малгай (толгойн төв y = 1.64) ----------
const knot = (y, color = '#b3252e') => part(G.sphere(0.02, 8, 6), color, { pos: [0, y, 0] });
/** Дээш эргэсэн хүрээтэй шовгор малгай */
function peaked(crown, brim, { h = 0.2, tilt = 0.06, wide = 0.165 } = {}) {
  return [
    part(G.cone(0.105, h, 18), crown, { pos: [0, 1.745 + h / 2, 0] }),
    part(G.cyl(wide, 0.112, 0.085, 20, 1, true), brim, { pos: [0, 1.755, 0], rot: [0, 0, tilt] }),
    part(G.cyl(0.108, wide - 0.004, 0.012, 20), brim, { pos: [0, 1.775, 0], rot: [0, 0, tilt] }),
    knot(1.755 + h),
  ];
}
const HATS = {
  janjin: () => peaked('#8f2a26', BLACK, { h: 0.19 }),
  // Буриад: хөх торгон шовгор орой, хар хилэн хүрээ, улаан залаа
  buryat: () => [
    ...peaked('#28508c', BLACK, { h: 0.22, tilt: 0, wide: 0.135 }),
    part(G.cone(0.03, 0.13, 8), '#b3252e', { pos: [0.02, 1.95, 0.02], rot: [0.35, 0, -0.35] }),
  ],
  bayad: () => peaked('#d9cfb8', BLACK, { h: 0.17, wide: 0.18 }),
  // Лоовууз: үслэг, чихийг дарсан хоёр дэлбээтэй
  loovuuz: () => [
    part(G.cone(0.1, 0.17, 16), '#3a4a63', { pos: [0, 1.84, 0] }),
    roughen(part(G.torus(0.108, 0.043, 8, 20), '#6b4c33', { pos: [0, 1.735, 0], rot: [Math.PI / 2, 0, 0] }), 0.016, 22),
    ...[1, -1].map((s) =>
      roughen(part(G.sphere(0.055, 10, 8), '#6b4c33', { pos: [-0.01, 1.63, s * 0.115], scale: [0.85, 1.75, 0.5] }), 0.012, 22),
    ),
    knot(1.93),
  ],
  // Юүдэн: хүзүү хүртэл бүрхсэн зөөлөн малгай
  yuuden: () => [
    part(G.cone(0.125, 0.27, 16), '#3c4a5e', { pos: [-0.012, 1.83, 0] }),
    part(G.cyl(0.128, 0.122, 0.035, 16), '#8a6a45', { pos: [-0.004, 1.71, 0] }),
    part(G.sphere(0.125, 14, 10, Math.PI * 1.28, Math.PI * 1.44), '#3c4a5e', { pos: [-0.018, 1.62, 0], scale: [1, 1.2, 0.98] }),
    knot(1.965),
  ],
};

/** Толгой: царай, чих, үс. face=false — металл хөшөө */
function head(P, { skin, hair, face }) {
  P.push(skinPart(G.cyl(0.045, 0.052, 0.1, 10), skin, { pos: [0, 1.5, 0] }));
  P.push(skinPart(G.sphere(0.112, 18, 14), skin, { pos: [0.006, 1.64, 0], scale: [0.98, 1.12, 0.96] }));
  P.push(skinPart(G.sphere(0.02, 8, 6), skin, { pos: [0.117, 1.625, 0], scale: [0.8, 1, 0.75] }));
  for (const s of [1, -1]) P.push(skinPart(G.sphere(0.022, 8, 6), skin, { pos: [-0.005, 1.635, s * 0.108], scale: [0.8, 1.3, 0.5] }));
  // Дагз, самалсан үс (духны ирмэг ил)
  P.push(part(G.sphere(0.119, 16, 12), hair, { pos: [-0.014, 1.655, 0], scale: [0.98, 1.1, 0.98] }));
  if (!face) return;
  for (const s of [1, -1]) {
    P.push(part(G.sphere(0.013, 8, 6), BLACK, { pos: [0.106, 1.648, s * 0.041], scale: [0.5, 0.72, 1.25] }));
    P.push(part(G.cyl(0.0045, 0.0045, 0.04, 5), hair, { pos: [0.108, 1.677, s * 0.043], rot: [Math.PI / 2 - s * 0.14, 0, 0] }));
    P.push(part(G.sphere(0.02, 8, 6), '#cf7f62', { pos: [0.092, 1.607, s * 0.056], scale: [0.4, 0.7, 1] }));
  }
  P.push(part(G.cyl(0.005, 0.005, 0.042, 5), '#8d463a', { pos: [0.11, 1.583, 0], rot: [Math.PI / 2, 0, 0] }));
}

const boot = (x, y, z) =>
  loft(
    [
      [x - 0.05, y, z],
      [x + 0.06, y, z],
      [x + 0.14, y + 0.01, z],
      [x + 0.185, y + 0.065, z],
    ],
    [
      [0.055, 0.052],
      [0.055, 0.052],
      [0.04, 0.036],
      [0.01, 0.01],
    ],
    { seg: 9, col: '#33261d' },
  );
const bare = (g) => {
  g.deleteAttribute('color');
  return g;
};
/** Баруун (+z) талын цэгүүдийг s талд нь тусгана */
const side = (pts, s) => pts.map(([x, y, z]) => [x, y, s * z]);

/**
 * outfit: khalkh | buryat | bayad | winter     pose: POSES
 * hat: janjin | buryat | bayad | loovuuz | yuuden | null
 * held: 'hold' байрлалд гартаа барьсан малгай (hat-тай ижил нэрс)
 * braids: 0–2 гэзэг    metal: бүхэлд нь нэг материал (хөшөө)
 * 'ride' байрлалд y = 0 нь эмээлийн дээд тал.
 */
export function person({
  deel = '#3b4a63',
  belt = '#c08a2e',
  hat = 'loovuuz',
  held = null,
  outfit = 'khalkh',
  trim = '#d9a23a',
  trim2 = BLACK,
  cuff = null,
  fur = '#e6dcc4',
  skin = SKIN,
  hair = HAIR,
  braids = 0,
  height = 1,
  metal = null,
  pose = 'rest',
} = {}) {
  const g = new THREE.Group();
  const riding = pose === 'ride';
  const dy = riding ? -0.95 : 0;
  const deelGeos = [];
  const rings = riding ? [[0.9, 0.17, 0.22], ...TORSO] : BODY;
  deelGeos.push(
    loft(
      rings.map(([y]) => [0, y, 0]),
      rings.map(([, a, b]) => [a, b]),
      { seg: 20, hint: [1, 0, 0] },
    ),
  );
  const P = [];
  // Ханцуй: мөрөндөө өргөн, бугуйндаа нарийсаад «туурай» нударгаар төгсөнө
  (POSES[pose] ?? POSES.rest).forEach((name, i) => {
    const s = i ? -1 : 1;
    const pts = side(ARMS[name], s);
    deelGeos.push(loft(pts, [0.078, 0.08, 0.066, 0.06], { seg: 10, hint: [1, 0, 0] }));
    const a = new THREE.Vector3(...pts[2]),
      b = new THREE.Vector3(...pts[3]);
    const dir = b.clone().sub(a).normalize();
    const at = (d) => b.clone().addScaledVector(dir, d).toArray();
    P.push(
      loft([at(-0.035), at(0.0), at(0.028)], [0.066, 0.068, 0.076], {
        seg: 10,
        col: outfit === 'winter' ? fur : (cuff ?? (outfit === 'khalkh' ? trim : BLACK)),
      }),
    );
    // Гар: алга, эрхий хуруу
    P.push(skinLoft([at(0.02), at(0.06), at(0.105), at(0.125)], [0.03, [0.036, 0.03], [0.03, 0.022], 0.012], { seg: 8, col: skin }));
    const thumb = b
      .clone()
      .addScaledVector(dir, 0.06)
      .add(new THREE.Vector3(0.022, 0.012, -s * 0.022));
    P.push(skinPart(G.sphere(0.014, 6, 5), skin, { pos: thumb.toArray(), scale: [1.3, 1, 1] }));
  });
  if (riding) {
    // Мориндоо мордсон хоёр хөл: гуя хажуу тийш, өвдөг нугарсан
    for (const s of [1, -1]) {
      deelGeos.push(
        loft(
          side(
            [
              [-0.02, 0.97, 0.09],
              [0.12, 0.93, 0.25],
              [0.2, 0.78, 0.34],
              [0.14, 0.55, 0.36],
            ],
            s,
          ),
          [0.12, 0.115, 0.095, 0.085],
          { seg: 10, hint: [1, 0, 0] },
        ),
      );
      P.push(
        loft(
          side(
            [
              [0.14, 0.56, 0.36],
              [0.1, 0.36, 0.36],
            ],
            s,
          ),
          [0.06, 0.052],
          { seg: 8, col: '#33261d' },
        ),
        boot(0.1, 0.33, s * 0.36),
      );
    }
  } else
    for (const s of [1, -1])
      P.push(boot(0, 0.045, s * 0.095), part(G.cyl(0.055, 0.052, 0.16, 9), '#33261d', { pos: [-0.01, 0.12, s * 0.095] }));

  const deelMesh = new THREE.Mesh(mergeGeometries(deelGeos.map(bare)), metal || M(deel, { roughness: 0.78 }));
  deelGeos.forEach((x) => x.dispose());
  deelMesh.name = 'deel';
  deelMesh.castShadow = deelMesh.receiveShadow = true;
  g.add(deelMesh);

  // Зах, бүс, энгэр
  P.push(part(G.cyl(0.058, 0.066, 0.06, 14, 1, true), outfit === 'bayad' ? BLACK : trim, { pos: [0, 1.475, 0] }));
  if (outfit !== 'buryat') P.push(part(G.cyl(0.134, 0.136, 0.095, 18), belt, { pos: [0, 0.995, 0], scale: [1, 1, 1.32] }));
  P.push(...OUTFITS[outfit]({ trim, trim2, fur }));
  head(P, { skin, hair, face: !metal });
  for (let i = 0; i < braids; i++) {
    const s = braids === 1 ? 0 : i ? -1 : 1;
    // Хос гэзэг урдуураа, ганц гэзэг нуруугаараа
    const pts = s
      ? [
          [0.0, 1.6, s * 0.115],
          [0.07, 1.46, s * 0.12],
          [0.15, 1.28, s * 0.115],
          [0.155, 1.1, s * 0.105],
        ]
      : [
          [-0.11, 1.62, 0],
          [-0.135, 1.42, 0],
          [-0.165, 1.2, 0],
          [-0.17, 0.92, 0],
        ];
    P.push(loft(pts, [0.03, 0.026, 0.022, 0.012], { seg: 7, col: hair }));
  }
  if (hat) P.push(...HATS[hat]());
  if (held) P.push(...HATS[held]().map((h) => h.translate(0.5, -0.63, 0.17)));
  g.add(merged(P, metal || VC(0.75)));
  for (const m of g.children) m.position.y = dy;
  g.scale.setScalar(height);
  g.userData.person = !riding; // өвлийн амьсгалын уур (seasonal.js); нүүр нь +x тийш
  return g;
}

// ---------- Бөх: зодог, шуудаг (барилдах үед малгайгүй, малгайг нь засуул барина) ----------
/** Урагшаа (+x) бөхийж, гараа сунгаж зогсоно */
export function wrestler({ color = '#b3252e', skin = SKIN } = {}) {
  const g = new THREE.Group();
  const P = [];
  for (const s of [1, -1]) {
    P.push(
      skinLoft(
        side(
          [
            [-0.05, 0.93, 0.09],
            [0.06, 0.55, 0.19],
            [-0.06, 0.2, 0.21],
          ],
          s,
        ),
        [0.115, 0.085, 0.065],
        { seg: 11, col: skin, hint: [1, 0, 0] },
      ),
      loft(
        side(
          [
            [-0.06, 0.24, 0.21],
            [-0.05, 0.08, 0.21],
          ],
          s,
        ),
        [0.075, 0.062],
        { seg: 9, col: '#33261d', hint: [1, 0, 0] },
      ),
      boot(-0.03, 0.045, s * 0.21),
    );
    const arm = side(
      [
        [0.1, 1.38, 0.17],
        [0.26, 1.29, 0.27],
        [0.44, 1.25, 0.24],
        [0.6, 1.27, 0.15],
      ],
      s,
    );
    P.push(skinLoft(arm, [0.072, 0.066, 0.052, 0.042], { seg: 10, col: skin }));
    P.push(skinPart(G.sphere(0.05, 9, 7), skin, { pos: arm[3], scale: [1.25, 0.8, 0.9] }));
    // Зодог: ханцуй нь тохой хүртэл
    const sleeve = [arm[0], arm[1], arm[1].map((v, k) => v + (arm[2][k] - v) * 0.45)];
    P.push(loft(sleeve, [0.088, 0.08, 0.07], { seg: 10, col: color }));
  }
  const spine = [
    [-0.05, 0.86, 0],
    [-0.04, 1.0, 0],
    [0.0, 1.16, 0],
    [0.07, 1.33, 0],
    [0.12, 1.43, 0],
  ];
  const girth = [
    [0.13, 0.17],
    [0.14, 0.175],
    [0.145, 0.19],
    [0.13, 0.21],
    [0.07, 0.1],
  ];
  P.push(skinLoft(spine, girth, { seg: 16, col: skin, hint: [1, 0, 0] }));
  // Зодогны ар: цээж ил, нуруу, мөр хучсан
  P.push(
    loft(
      spine.slice(2).map(([x, y]) => [x - 0.028, y + 0.012, 0]),
      girth.slice(2).map(([a, b]) => [a * 1.02, b * 1.04]),
      { seg: 16, col: color, hint: [1, 0, 0] },
    ),
  );
  // Шуудаг ба оосор
  P.push(
    loft(
      [
        [-0.05, 0.84, 0],
        [-0.05, 0.93, 0],
        [-0.042, 1.01, 0],
      ],
      [
        [0.135, 0.18],
        [0.15, 0.19],
        [0.148, 0.183],
      ],
      { seg: 16, col: color, hint: [1, 0, 0] },
    ),
  );
  const top = [];
  head(top, { skin, hair: HAIR, face: true });
  for (const p of top) P.push(p.translate(0.17, -0.04, 0));
  g.add(merged(P, VC(0.7)));
  g.userData.person = true;
  return g;
}
