// Гэр, урц, үхэр тэрэг.
import * as THREE from 'three';
import { knotPath } from '../../ornaments.js';
import { meanderTexture } from '../sprites.js';
import { setKit, withKit } from '../matkit.js';
import { detail, sd, G, M, VC, cyl, loft, part, merged, roughen } from './base.js';

// ---------- Гэр ----------
// Хана (тор), бөмбөгөр дээвэр (унины хээ эсгий дундуур товойно), тооно, эсгий бүрээс, гурван бүслүүр олс,
// өнгөт хаалга урагшаа (+z). rolled: зуны халуунд хаяа шуударсан (доор нь хана харагдана).
let bandMat, latticeMat, doorMat;
const gerBand = () => (bandMat ||= new THREE.MeshStandardMaterial({ map: meanderTexture('#3a4659', '#a88f62', 22), roughness: 0.9 }));
function lattice() {
  if (latticeMat) return latticeMat;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const x = c.getContext('2d');
  x.strokeStyle = '#8a4b2b';
  x.lineWidth = 7;
  for (let i = -2; i < 6; i++) {
    x.beginPath();
    x.moveTo(i * 32, 0);
    x.lineTo(i * 32 + 64, 64);
    x.stroke();
    x.beginPath();
    x.moveTo(i * 32 + 64, 0);
    x.lineTo(i * 32, 64);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(30, 1);
  t.anisotropy = 4;
  latticeMat = new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 });
  return latticeMat;
}
function door() {
  if (doorMat) return doorMat;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const x = c.getContext('2d');
  x.fillStyle = '#a2552b';
  x.fillRect(0, 0, 256, 384);
  // Хос хаалт, хүрээ; хаалт бүрт өлзий хээ (дээд, доод самбарт)
  x.strokeStyle = '#6e3418';
  x.lineWidth = 8;
  x.strokeRect(10, 10, 112, 364);
  x.strokeRect(134, 10, 112, 364);
  const knot = new Path2D(knotPath);
  for (const ox of [66, 190]) {
    x.strokeStyle = '#c99a4a';
    x.lineWidth = 4;
    x.strokeRect(ox - 44, 40, 88, 132);
    x.strokeRect(ox - 44, 212, 88, 132);
    for (const cy of [106, 278]) {
      x.save();
      x.translate(ox, cy);
      x.rotate(Math.PI / 4);
      x.scale(0.95, 0.95);
      x.lineCap = 'round';
      x.strokeStyle = '#6e3418';
      x.lineWidth = 9;
      x.stroke(knot); // сүүдэр/хүрээ
      x.strokeStyle = '#d8ac58';
      x.lineWidth = 5;
      x.stroke(knot);
      x.restore();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  doorMat = new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 });
  return doorMat;
}

export function ger(scale = 1, { rolled = false } = {}) {
  const g = new THREE.Group();
  const R = 2.5,
    WALL = 1.6,
    TOP = 2.62,
    TR = 0.52;
  const felt = '#e2dbcb',
    rope = '#3a3029',
    wood = '#8a5530';
  const y0 = rolled ? 0.34 : 0.0;
  const P = [];
  // Ханын бүрээс: бага зэрэг товойсон
  const wallPts = [];
  for (let k = 0; k <= 6; k++) {
    const u = k / 6;
    wallPts.push(new THREE.Vector2(R * (1 + 0.012 * Math.sin(u * Math.PI)), y0 + (WALL - y0) * u));
  }
  // Эсгий төгс дугуй биш: бага зэрэг долгион, унжилт (roughen — нам давтамжтай)
  P.push(roughen(part(G.lathe(wallPts, 56), felt), 0.018, 1.3, 7));
  // Хаяавч (доод бараан эсгий) эсвэл шуударсан хаяа
  if (rolled) {
    P.push(roughen(part(G.torus(R * 1.01, 0.07, 8, 56), '#d3cab6', { pos: [0, y0 + 0.02, 0], rot: [Math.PI / 2, 0, 0] }), 0.01, 6, 3));
    P.push(part(G.cyl(R * 0.93, R * 0.93, y0 + 0.02, 40, 1, true), '#211b16', { pos: [0, y0 / 2, 0] }));
  } else {
    P.push(part(G.cyl(R * 1.012, R * 1.02, 0.24, 56, 1, true), '#c6bba5', { pos: [0, 0.12, 0] }));
  }
  // Гурван бүслүүр олс
  for (const f of [0.2, 0.52, 0.84])
    P.push(
      withKit('rope', () =>
        part(G.torus(R * 1.016 + (f - 0.5) * 0.01, 0.016, 5, 64), rope, {
          pos: [0, y0 + (WALL - y0) * f, 0],
          rot: [Math.PI / 2 + (f - 0.5) * 0.012, 0, 0],
        }),
      ),
    );
  // Дээвэр: бөмбөгөр, унины 64 хавирга эсгий дундуур үл ялиг товойно
  {
    // Бага нарийвчлалд унины товгор алга (96 цэгээр 64 хавиргыг зурж чадахгүй)
    const SEG = detail() < 0.9 ? 96 : 192,
      RING = sd(10, 6),
      UNI = 64,
      RIB = detail() < 0.9 ? 0 : 0.018;
    const pos = [],
      idx = [];
    for (let j = 0; j <= RING; j++) {
      const t = j / RING;
      const r = THREE.MathUtils.lerp(R + 0.1, TR + 0.05, t);
      const y = WALL - 0.06 + (TOP - WALL + 0.06) * (0.62 * t + 0.38 * Math.sin((t * Math.PI) / 2));
      for (let i = 0; i < SEG; i++) {
        const a = (i / SEG) * Math.PI * 2;
        const rib = Math.pow(Math.max(0, Math.cos(a * UNI)), 10) * RIB * Math.sin(t * Math.PI);
        pos.push(Math.cos(a) * (r + rib), y + rib * 0.6, Math.sin(a) * (r + rib));
      }
    }
    for (let j = 0; j < RING; j++)
      for (let i = 0; i < SEG; i++) {
        const a = j * SEG + i,
          b = j * SEG + ((i + 1) % SEG),
          c = a + SEG,
          d = b + SEG;
        idx.push(a, c, b, b, c, d);
      }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    rg.setIndex(idx);
    rg.computeVertexNormals();
    P.push(roughen(part(rg, felt), 0.022, 1.1, 11)); // дээврийн эсгий униудын хооронд үл ялиг унжина
    // Дээврийн ирмэгийн доорх сүүдэр (хаяа)
    P.push(part(G.cyl(R + 0.1, R + 0.02, 0.06, 56, 1, true), '#bdb39f', { pos: [0, WALL - 0.09, 0] }));
  }
  // Тооно: модон цагираг + огтлолцсон нум (тооны хэл)
  P.push(withKit('wood', () => part(G.torus(TR, 0.055, 8, 36), wood, { pos: [0, TOP, 0], rot: [Math.PI / 2, 0, 0] })));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI;
    const arc = [];
    for (let s = 0; s <= 8; s++) {
      const u = (s / 8) * 2 - 1;
      arc.push([Math.cos(a) * u * TR, TOP + 0.16 * (1 - u * u), Math.sin(a) * u * TR]);
    }
    P.push(withKit('wood', () => loft(arc, 0.025, { seg: 6, col: wood, caps: false })));
  }
  // Өрх: тооны бүрээсийг хойд тал руу (−z) хуйлж тавьсан
  P.push(roughen(part(G.cyl(0.09, 0.09, 1.1, 12), '#d6cdb9', { pos: [0, TOP - 0.06, -TR - 0.22], rot: [0, 0, Math.PI / 2] }), 0.01, 8, 2));
  // Хаалга: хүрээ + будсан хос хаалт, дээр нь хуйлсан эсгий хөшиг
  P.push(withKit('paint', () => part(new THREE.BoxGeometry(1.02, 1.36, 0.14), '#6e3c22', { pos: [0, 0.68, R - 0.02] })));
  P.push(roughen(part(G.cyl(0.085, 0.085, 1.1, 12), '#cfc5b0', { pos: [0, 1.42, R + 0.06], rot: [0, 0, Math.PI / 2] }), 0.01, 8, 4));
  g.add(merged(P, VC(0.95)));
  // Будаг нь хуучирч хальцарсан (paint текстур)
  const leaf = new THREE.Mesh(
    withKit('paint', () => setKit(new THREE.PlaneGeometry(0.86, 1.2), null)),
    door(),
  );
  leaf.position.set(0, 0.66, R + 0.055);
  leaf.castShadow = leaf.receiveShadow = true;
  g.add(leaf);
  // Ханын дээд хээтэй тууз
  const band = new THREE.Mesh(G.cyl(R * 1.014, R * 1.014, 0.2, 56, 1, true), gerBand());
  band.position.y = WALL - 0.17;
  band.receiveShadow = true;
  g.add(band);
  if (rolled) {
    const lat = new THREE.Mesh(G.cyl(R * 0.985, R * 0.985, y0 + 0.02, 56, 1, true), lattice());
    lat.position.y = y0 / 2;
    lat.castShadow = true;
    g.add(lat);
  }
  // Яндан (зуухнаас тооногоор гарна)
  const pipe = cyl(0.065, 0.065, 1.1, M('#3b3835', { metalness: 0.6, roughness: 0.55 }), 0.12, TOP + 0.35, 0.1, 12);
  g.add(pipe);
  g.userData.chimney = new THREE.Vector3(0.12, TOP + 0.92, 0.1);
  g.userData.ger = { R, TOP, y0 }; // шөнийн гэрэл (seasonal.js) хаалга, тоонын байрлалыг үүнээс авна
  g.scale.setScalar(scale);
  return g;
}

// Урц: шовгор хүрээ, туйпуу/арьсан бүрээс
export function urts() {
  const g = new THREE.Group();
  const P = [];
  const prof = [];
  for (let k = 0; k <= 6; k++) {
    const u = k / 6;
    prof.push(new THREE.Vector2(1.6 * (1 - u) + 0.08 * u, 3.3 * u));
  }
  P.push(roughen(part(G.lathe(prof, 14), '#6f5d4a'), 0.03, 4, 8));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    P.push(
      loft(
        [
          [Math.cos(a) * 1.62, 0, Math.sin(a) * 1.62],
          [Math.cos(a) * 0.03, 3.35, Math.sin(a) * 0.03],
          [-Math.cos(a) * 0.3, 4.3, -Math.sin(a) * 0.3],
        ],
        0.035,
        { seg: 5, col: '#4b3a2a' },
      ),
    );
  }
  P.push(part(new THREE.BoxGeometry(0.08, 1.15, 0.72), '#2a211a', { pos: [1.32, 0.58, 0] }));
  g.add(merged(P));
  return g;
}

// Үхэр тэрэг: модон хоёр дугуйтай
export function cart() {
  const g = new THREE.Group();
  const W = '#6b5038',
    Wd = '#4e3a29';
  const P = [];
  P.push(part(new THREE.BoxGeometry(2.2, 0.12, 1.25), W, { pos: [0, 1.0, 0] }));
  for (const s of [1, -1]) P.push(part(new THREE.BoxGeometry(2.2, 0.35, 0.06), Wd, { pos: [0, 1.22, s * 0.6] }));
  for (const s of [1, -1]) {
    P.push(part(G.torus(0.72, 0.06, 8, 28), Wd, { pos: [0, 0.78, s * 0.8] }));
    P.push(part(G.cyl(0.12, 0.12, 0.2, 12), Wd, { pos: [0, 0.78, s * 0.8], rot: [Math.PI / 2, 0, 0] }));
    for (let k = 0; k < 6; k++) P.push(part(G.cyl(0.025, 0.03, 1.4, 6), Wd, { pos: [0, 0.78, s * 0.8], rot: [0, 0, (k / 6) * Math.PI] }));
  }
  P.push(part(G.cyl(0.04, 0.04, 1.8, 8), Wd, { pos: [0, 0.78, 0], rot: [Math.PI / 2, 0, 0] }));
  for (const s of [1, -1]) P.push(part(G.cyl(0.04, 0.05, 2.8, 8), W, { pos: [2.2, 0.95, s * 0.35], rot: [0, 0, Math.PI / 2 - 0.08] }));
  // Ачаа: эсгийд боосон
  P.push(roughen(part(new THREE.BoxGeometry(1.2, 0.55, 0.95, 4, 3, 3), '#b9ab8c', { pos: [-0.3, 1.34, 0] }), 0.03, 5, 2));
  g.add(merged(P));
  return g;
}
