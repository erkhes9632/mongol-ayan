// Дээлтэй хүн: малгай, гарын байрлал, дээлийн өнгө.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { G, M, VC, loft, part, merged, roughen } from './base.js';

// ---------- Дээлтэй хүн (~1.7 м) ----------
// Урагшаа +x. Энгэр нь өмсөгчийн баруун тийш (+z) задгайрна.
// pose: null (гар доош) | 'reachHigh' (гараа урагш сунгасан, дээрээс) | 'reachLow' (урагш, доороос тосож) — золгох
const ARM_POSES = {
  reachHigh: {
    pts: [
      [0, 1.37, 0.17],
      [0.1, 1.2, 0.21],
      [0.27, 1.13, 0.2],
      [0.44, 1.13, 0.17],
    ],
    hand: [0.49, 1.13, 0.16],
  },
  reachLow: {
    pts: [
      [0, 1.37, 0.17],
      [0.08, 1.15, 0.21],
      [0.24, 1.03, 0.2],
      [0.41, 1.05, 0.18],
    ],
    hand: [0.46, 1.07, 0.17],
  },
};
export function person({ deel = '#3b4a63', belt = '#b8873a', hat = 'loovuuz', skin = '#b98a68', metal = null, pose = null } = {}) {
  const g = new THREE.Group();
  const trimC = new THREE.Color(deel).offsetHSL(0, -0.05, -0.12);
  // Дээл: хормой (өргөн) → бүсэлхий → цээж → мөр
  const robe = loft(
    [
      [0, 0.16, 0],
      [0.01, 0.4, 0],
      [0.01, 0.72, 0],
      [0, 0.98, 0],
      [0, 1.18, 0],
      [0, 1.36, 0],
      [0, 1.43, 0],
      [0, 1.47, 0],
    ],
    [
      [0.24, 0.3],
      [0.2, 0.25],
      [0.155, 0.2],
      [0.12, 0.16],
      [0.135, 0.19],
      [0.12, 0.2],
      [0.08, 0.13],
      [0.05, 0.05],
    ],
    { seg: 18, hint: [1, 0, 0] },
  );
  const sleeves = [];
  const arm = ARM_POSES[pose];
  for (const s of [1, -1]) {
    const pts = arm
      ? arm.pts.map(([x, y, z]) => [x, y, s * z])
      : [
          [0, 1.37, s * 0.17],
          [0.03, 1.12, s * 0.24],
          [0.1, 0.9, s * 0.25],
          [0.15, 0.8, s * 0.24],
        ];
    sleeves.push(loft(pts, [0.075, 0.07, 0.065, 0.075], { seg: 10, hint: arm ? [0, 1, 0] : [1, 0, 0] }));
  }
  const deelMesh = new THREE.Mesh(
    mergeGeometries(
      [robe, ...sleeves].map((g2) => {
        g2.deleteAttribute('color');
        return g2;
      }),
    ),
    metal || M(deel, { roughness: 0.78 }),
  );
  deelMesh.name = 'deel';
  deelMesh.castShadow = deelMesh.receiveShadow = true;
  g.add(deelMesh);

  const P = [];
  // Энгэр ба зах (өнгө нь дээлээс бараан)
  P.push(
    loft(
      [
        [0.07, 1.44, 0.0],
        [0.115, 1.34, 0.06],
        [0.11, 1.22, 0.15],
        [0.05, 1.18, 0.2],
      ],
      0.012,
      { seg: 6, col: trimC },
    ),
  );
  P.push(part(G.cyl(0.06, 0.065, 0.06, 14, 1, true), trimC, { pos: [0, 1.48, 0] }));
  // Бүс
  P.push(part(G.cyl(0.128, 0.13, 0.1, 18), belt, { pos: [0, 1.0, 0], scale: [1, 1, 1.32] }));
  // Гар, толгой, үс
  for (const s of [1, -1])
    P.push(part(G.sphere(0.045, 10, 8), skin, { pos: arm ? [arm.hand[0], arm.hand[1], s * arm.hand[2]] : [0.17, 0.76, s * 0.24] }));
  P.push(part(G.cyl(0.045, 0.05, 0.08, 10), skin, { pos: [0, 1.52, 0] }));
  P.push(part(G.sphere(0.105, 16, 12), skin, { pos: [0.01, 1.63, 0], scale: [1, 1.12, 0.92] }));
  // Ээтэн хоншоортой гутал
  for (const s of [1, -1]) {
    P.push(
      loft(
        [
          [-0.05, 0.03, s * 0.09],
          [0.06, 0.03, s * 0.09],
          [0.13, 0.04, s * 0.09],
          [0.17, 0.09, s * 0.09],
        ],
        [
          [0.05, 0.05],
          [0.055, 0.05],
          [0.04, 0.035],
          [0.012, 0.012],
        ],
        { seg: 9, col: '#2e231b' },
      ),
    );
    P.push(part(G.cyl(0.055, 0.05, 0.2, 10), '#2e231b', { pos: [0, 0.13, s * 0.09] }));
  }
  // Малгай
  if (hat === 'loovuuz') {
    P.push(roughen(part(G.torus(0.105, 0.045, 8, 18), '#5b4433', { pos: [0.01, 1.7, 0], rot: [Math.PI / 2, 0, 0] }), 0.008, 30, 2));
    P.push(part(G.cone(0.11, 0.2, 16), '#2f3a4f', { pos: [0.01, 1.82, 0] }));
  } else if (hat === 'janjin') {
    P.push(part(G.cyl(0.095, 0.11, 0.11, 16), '#24211f', { pos: [0.01, 1.76, 0] }));
    P.push(part(G.cyl(0.16, 0.15, 0.025, 20), '#24211f', { pos: [0.01, 1.71, 0], rot: [0, 0, -0.12] }));
  } else {
    P.push(part(G.cone(0.115, 0.26, 16), '#3c4a5e', { pos: [0.01, 1.83, 0] }));
    P.push(part(G.cyl(0.118, 0.118, 0.04, 16), '#6b5640', { pos: [0.01, 1.71, 0] }));
  }
  P.push(part(G.sphere(0.022, 8, 6), '#7a2e26', { pos: [0.01, hat === 'janjin' ? 1.83 : 1.96, 0] }));
  const rest = merged(P, metal || VC(0.75));
  g.add(rest);
  g.userData.person = true; // өвлийн амьсгалын уур (seasonal.js); нүүр нь +x тийш
  return g;
}
