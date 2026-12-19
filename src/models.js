import * as THREE from 'three';
import { tr } from './i18n.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { meanderTexture } from './sprites.js';
import { vnoise, rng } from './noise.js';
import { knotPath } from './ornaments.js';
import { setKit, withKit } from './matkit.js';
export { withKit };

// Масштаб: 1 нэгж ≈ 1 метр. Загварууд бүгд smooth shading, PBR (roughness/metalness).
// Ихэнх амьтан/хүн нэг vertex-color geometry болж нийлдэг (draw call цөөн).

// ---------- Нарийвчлал (LOD) ----------
// Geometry-ийн сегментийн тоог үржүүлнэ. Алсын чимэглэл (гэр, мал) ба «Бага» түвшинд бага утгатай
// бүтээнэ: гурвалжны тоо ~2 дахин цөөрч, хол зайнаас ялгаа харагдахгүй. withDetail(k, fn) — fn-ийн дотор л.
let DETAIL = 1;
export function withDetail(k, fn) { const keep = DETAIL; DETAIL = k; try { return fn(); } finally { DETAIL = keep; } }
const sd = (n, min) => Math.max(min, Math.round(n * DETAIL));
const G = {
  sphere: (r, w = 32, h = 16, ...a) => new THREE.SphereGeometry(r, sd(w, 6), sd(h, 4), ...a),
  cyl: (rt, rb, h, rs = 32, hs = 1, ...a) => new THREE.CylinderGeometry(rt, rb, h, sd(rs, 6), hs, ...a),
  cone: (r, h, rs = 32, hs = 1, ...a) => new THREE.ConeGeometry(r, h, sd(rs, 6), hs, ...a),
  torus: (r, t, rs = 12, ts = 48, ...a) => new THREE.TorusGeometry(r, t, sd(rs, 3), sd(ts, 8), ...a),
  lathe: (pts, s = 12, ...a) => new THREE.LatheGeometry(pts, sd(s, 8), ...a),
};

// ---------- Туслах функцууд ----------
const matCache = new Map();
export function M(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.82, ...opts }));
  }
  return matCache.get(key);
}
const vcCache = new Map();
/** Vertex өнгөтэй материал (нийлүүлсэн загварт) */
export function VC(roughness = 0.88, metalness = 0) {
  const k = roughness + '|' + metalness;
  if (!vcCache.has(k)) vcCache.set(k, new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness }));
  return vcCache.get(k);
}

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, typeof mat === 'string' || typeof mat === 'number' ? M(mat) : mat);
  if (m.material.color) setKit(geo, m.material.color); // бодит текстур (matkit.js)
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export const box = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z);
export const cyl = (rt, rb, h, c, x, y, z, seg = 16) => mesh(G.cyl(rt, rb, h, Math.max(seg, 12)), c, x, y, z);
export const sph = (r, c, x, y, z, seg = 14) => mesh(G.sphere(r, Math.max(seg, 12), Math.max(8, seg * 0.7 | 0)), c, x, y, z);
export const cone = (r, h, c, x, y, z, seg = 16) => mesh(G.cone(r, h, Math.max(seg, 10)), c, x, y, z);

// Объектод дарахад гарах мэдээлэл
export function info(obj, title, text, onClick) {
  // key: монгол гарчиг (дуу, оролцоо зэрэг код үүгээр хайдаг), title/text — одоогийн хэлээр
  obj.userData.info = { key: title, title: tr(title), text: tr(text), onClick };
  return obj;
}

const V3 = THREE.Vector3;
const WHITE = new THREE.Color(1, 1, 1);

/**
 * Loft: цэгүүдийн дагуу хувьсах (зууван) радиустай хоолой. Амьтны бие, хөл, хүзүү, дээлд ашиглана.
 * pts: [[x,y,z]…], rad: [r | [rN, rB]…] (rN — «hint» чиглэлийн дагуу), col: нэг өнгө эсвэл цэг бүрийн өнгө.
 */
export function loft(pts, rad, { seg = 12, col = null, hint = [0, 1, 0], caps = true } = {}) {
  seg = sd(seg, 4);
  const P = pts.map((p) => new V3(...p));
  const n = P.length;
  const R = (Array.isArray(rad) ? rad : P.map(() => rad)).map((r) => (Array.isArray(r) ? r : [r, r]));
  const C = Array.isArray(col) ? col.map((c) => new THREE.Color(c)) : null;
  const solid = col && !Array.isArray(col) ? new THREE.Color(col) : WHITE;
  const pos = [], cols = [], idx = [];
  const T = new V3(), N = new V3(), B = new V3(), Ts = [];
  for (let i = 0; i < n; i++) {
    T.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize();
    Ts.push(T.clone());
    if (i === 0) {
      N.set(...hint);
      if (Math.abs(N.dot(T)) > 0.95) N.set(1, 0, 0);
      if (Math.abs(N.dot(T)) > 0.95) N.set(0, 0, 1);
    }
    N.addScaledVector(T, -N.dot(T)).normalize();
    B.crossVectors(T, N).normalize();
    const [rn, rb] = R[i];
    const cc = C ? C[i] : solid;
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      pos.push(P[i].x + N.x * c * rn + B.x * s * rb, P[i].y + N.y * c * rn + B.y * s * rb, P[i].z + N.z * c * rn + B.z * s * rb);
      cols.push(cc.r, cc.g, cc.b);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + ((j + 1) % seg), c = a + seg, d = b + seg;
    idx.push(a, b, c, b, d, c);
  }
  if (caps) {
    for (const [ri, end] of [[0, false], [n - 1, true]]) {
      const center = pos.length / 3;
      const p = P[ri].clone().addScaledVector(Ts[ri], (end ? 1 : -1) * Math.min(R[ri][0], R[ri][1]) * 0.35);
      pos.push(p.x, p.y, p.z);
      const cc = C ? C[ri] : solid;
      cols.push(cc.r, cc.g, cc.b);
      for (let j = 0; j < seg; j++) {
        const a = ri * seg + j, b = ri * seg + ((j + 1) % seg);
        if (end) idx.push(center, a, b); else idx.push(center, b, a);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  setKit(g, C ? C[0] : solid);
  return g;
}

/** Энгийн geometry-г өнгө, байрлалтай болгож нийлүүлэхэд бэлдэнэ */
export function part(geo, color, { pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1] } = {}) {
  const g = geo.index ? geo : geo.setIndex([...Array(geo.attributes.position.count).keys()]);
  g.deleteAttribute('uv');
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  setKit(g, c);
  g.applyMatrix4(new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scale)));
  return g;
}
function merged(parts, mat = VC()) {
  const m = new THREE.Mesh(mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }), false), mat);
  parts.forEach((g) => g.dispose());
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
/** Хэлбэрийг noise-оор бага зэрэг сэгсийлгэнэ (ноос, үс) */
export function roughen(geo, amt, freq = 9, seed = 1) {
  const p = geo.attributes.position, nrm = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const k = (vnoise(p.getX(i) * freq + p.getZ(i) * 3.1, p.getY(i) * freq, seed) - 0.5) * 2 * amt;
    p.setXYZ(i, p.getX(i) + nrm.getX(i) * k, p.getY(i) + nrm.getY(i) * k, p.getZ(i) + nrm.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
}

// ---------- Дөрвөн хөлт амьтан ----------
// Урагшаа +x, дээшээ +y. Хэмжээ нь бодит (Монгол адуу ташаагаараа ~1.3 м).
const SPECIES = {
  horse: { coat: '#5e4130', leg2: '#2c221b', hoof: '#26211d', dark: '#1f1915', muzzle: '#4a3427',
    hy: 0.9, len: 1.48, ry: 0.3, rz: 0.27, t: 0.075, neck: [[0.6, 1.08], [0.76, 1.3], [0.88, 1.48], [0.93, 1.56]], neckR: [[0.27, 0.17], [0.21, 0.13], [0.16, 0.1], [0.14, 0.095]],
    head: [[0.92, 1.6], [1.03, 1.5], [1.17, 1.32], [1.27, 1.21], [1.3, 1.17]], headR: [[0.12, 0.1], [0.13, 0.1], [0.1, 0.08], [0.075, 0.07], [0.05, 0.05]],
    ears: [0.9, 1.7], mane: 'long', tail: 'long' },
  takhi: { coat: '#a98457', leg2: '#3a2c22', hoof: '#2a231d', dark: '#2a2019', muzzle: '#d9c7a4', belly: '#c8ad84',
    hy: 0.82, len: 1.38, ry: 0.3, rz: 0.28, t: 0.072, neck: [[0.56, 1.0], [0.72, 1.2], [0.83, 1.36], [0.88, 1.43]], neckR: [[0.27, 0.17], [0.22, 0.14], [0.17, 0.11], [0.15, 0.1]],
    head: [[0.87, 1.47], [0.98, 1.38], [1.12, 1.2], [1.21, 1.1], [1.24, 1.06]], headR: [[0.12, 0.1], [0.13, 0.1], [0.1, 0.085], [0.08, 0.075], [0.055, 0.055]],
    ears: [0.85, 1.57], mane: 'erect', tail: 'long' },
  cow: { coat: '#2a2421', leg2: '#221c19', hoof: '#1a1614', dark: '#1d1816', muzzle: '#4a403a', horn: '#cfc4b0',
    hy: 0.78, len: 1.5, ry: 0.42, rz: 0.36, t: 0.09, hump: 0.14, neck: [[0.6, 1.02], [0.78, 0.96], [0.9, 0.86]], neckR: [[0.36, 0.28], [0.3, 0.24], [0.23, 0.2]],
    head: [[0.88, 0.9], [1.02, 0.78], [1.12, 0.62], [1.15, 0.58]], headR: [[0.17, 0.16], [0.15, 0.14], [0.11, 0.11], [0.07, 0.07]],
    ears: [0.9, 0.96], horns: 'yak', skirt: true, tail: 'bushy' },
  camel: { coat: '#9a7a55', leg2: '#8a6b48', hoof: '#6b5a48', dark: '#6e5236', muzzle: '#8b7255',
    hy: 1.32, len: 1.55, ry: 0.36, rz: 0.3, t: 0.07, humps: true, neck: [[0.66, 1.42], [0.9, 1.24], [1.1, 1.3], [1.22, 1.58], [1.25, 1.8]], neckR: [[0.22, 0.16], [0.17, 0.12], [0.14, 0.1], [0.12, 0.09], [0.1, 0.085]],
    head: [[1.22, 1.84], [1.38, 1.83], [1.52, 1.76], [1.56, 1.72]], headR: [[0.11, 0.09], [0.1, 0.08], [0.075, 0.065], [0.05, 0.05]],
    ears: [1.2, 1.93], tail: 'thin', wool: true },
  sheep: { coat: '#d3cbba', leg2: '#2e2925', hoof: '#221e1b', dark: '#2b2622', muzzle: '#2b2622',
    hy: 0.58, len: 0.95, ry: 0.32, rz: 0.29, t: 0.032, woolBody: true, neck: [[0.36, 0.68], [0.46, 0.78], [0.5, 0.82]], neckR: [[0.15, 0.13], [0.12, 0.1], [0.1, 0.09]],
    head: [[0.5, 0.86], [0.6, 0.8], [0.68, 0.72], [0.7, 0.7]], headR: [[0.085, 0.075], [0.08, 0.07], [0.055, 0.05], [0.035, 0.035]], headCol: '#2b2622',
    ears: [0.52, 0.86], earsDroop: true, tail: 'fat' },
  goat: { coat: '#bcae98', leg2: '#8a7a64', hoof: '#2b2622', dark: '#6b5a48', muzzle: '#9a8a72', horn: '#7a6a58',
    hy: 0.58, len: 0.88, ry: 0.2, rz: 0.17, t: 0.035, neck: [[0.38, 0.68], [0.5, 0.86], [0.56, 0.95]], neckR: [[0.12, 0.09], [0.09, 0.07], [0.08, 0.065]],
    head: [[0.56, 0.98], [0.68, 0.92], [0.78, 0.84], [0.8, 0.82]], headR: [[0.07, 0.06], [0.06, 0.05], [0.04, 0.035], [0.025, 0.025]],
    ears: [0.55, 1.02], horns: 'goat', beard: true, tail: 'short' },
  deer: { coat: '#6d6256', leg2: '#4e463e', hoof: '#2b2622', dark: '#3e3730', muzzle: '#5a5047', neckCol: '#c4baa8', horn: '#8f7f6a',
    hy: 0.84, len: 1.3, ry: 0.29, rz: 0.25, t: 0.06, neck: [[0.52, 1.02], [0.7, 1.25], [0.79, 1.4]], neckR: [[0.2, 0.14], [0.15, 0.1], [0.11, 0.085]],
    head: [[0.79, 1.44], [0.92, 1.38], [1.04, 1.3], [1.08, 1.27]], headR: [[0.1, 0.08], [0.09, 0.07], [0.065, 0.055], [0.045, 0.045]],
    ears: [0.78, 1.5], horns: 'antler', tail: 'short' },
  dog: { coat: '#1c1a19', leg2: '#7f5532', hoof: '#1c1a19', dark: '#141212', muzzle: '#7f5532',
    hy: 0.4, len: 0.74, ry: 0.17, rz: 0.14, t: 0.035, neck: [[0.28, 0.48], [0.38, 0.6], [0.42, 0.65]], neckR: [[0.16, 0.13], [0.12, 0.1], [0.1, 0.085]],
    head: [[0.42, 0.68], [0.52, 0.66], [0.62, 0.61], [0.66, 0.59]], headR: [[0.1, 0.09], [0.085, 0.08], [0.05, 0.045], [0.035, 0.035]],
    ears: [0.42, 0.78], tail: 'curl' },
};

/** Амьтан: бүх хэсэг нь ноос/үсний текстуртай */
// Хонь, ямаа — ноос (буржгар), бусад нь богино үс (арьсны нарийн ширхэг)
export const animal = (type) => { const a = withKit(type === 'sheep' || type === 'goat' ? 'fur' : 'leather', () => animalImpl(type)); a.userData.animalType = type; return a; };
function animalImpl(type) {
  const S = SPECIES[type];
  const g = new THREE.Group();
  const body = [], head = [];
  const { hy, len, ry, rz, t } = S;
  // Их бие: урт дагуу дугуйрсан, мөрөн дээр (сарлаг) бөгтөр
  const tp = [], tr = [], tc = [];
  for (let k = 0; k <= 9; k++) {
    const u = k / 9, x = -len / 2 + u * len;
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
    const sk = loft(tp.slice(1, 9).map(([x, y]) => [x, y - 0.05, 0]), tr.slice(1, 9).map(([a, b]) => [a * 1.02, b * 1.08]), { seg: 18, col: S.dark });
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
      const h = loft([[hx, hy + 0.15, 0], [hx + 0.02, hy + 0.42, 0], [hx + 0.05, hy + 0.62, 0], [hx + 0.07, hy + 0.7, 0]],
        [[0.3, 0.24], [0.24, 0.18], [0.12, 0.1], [0.04, 0.04]], { seg: 14, col: [S.coat, S.coat, S.dark, S.dark], hint: [1, 0, 0] });
      body.push(roughen(h, 0.03, 13, 5));
    }
  }
  // Хөл: урд — тохой, өвдөг, шагай; хойд — гуя, тахим
  const L = hy;
  for (const sz of [1, -1]) {
    const fz = sz * rz * 0.5, fx = len * 0.34, bx = -len * 0.36;
    body.push(loft([[fx, hy, fz], [fx + 0.03, L * 0.55, fz], [fx + 0.01, L * 0.32, fz], [fx + 0.03, L * 0.09, fz], [fx + 0.06, 0.012, fz]],
      [[t * 1.6, t * 1.3], [t * 1.05, t * 0.9], [t * 0.68, t * 0.6], [t * 0.6, t * 0.55], [t * 0.68, t * 0.66]], { seg: 9, col: [S.coat, S.coat, S.leg2, S.leg2, S.hoof] }));
    body.push(loft([[bx, hy + 0.02, fz], [bx + 0.1, L * 0.62, fz], [bx - 0.08, L * 0.36, fz], [bx - 0.03, L * 0.09, fz], [bx + 0.01, 0.012, fz]],
      [[t * 2.1, t * 1.6], [t * 1.35, t * 1.1], [t * 0.65, t * 0.55], [t * 0.6, t * 0.55], [t * 0.68, t * 0.66]], { seg: 9, col: [S.coat, S.coat, S.leg2, S.leg2, S.hoof] }));
  }
  // Сүүл
  const rx = -len / 2;
  if (S.tail === 'long') body.push(loft([[rx + 0.04, hy + 0.2, 0], [rx - 0.08, hy + 0.06, 0], [rx - 0.14, hy * 0.6, 0], [rx - 0.13, hy * 0.22, 0], [rx - 0.1, hy * 0.12, 0]],
    [0.05, 0.08, 0.1, 0.09, 0.03], { seg: 9, col: S.dark, hint: [0, 0, 1] }));
  else if (S.tail === 'bushy') body.push(loft([[rx + 0.04, hy + 0.15, 0], [rx - 0.06, hy - 0.05, 0], [rx - 0.08, hy * 0.45, 0], [rx - 0.06, hy * 0.25, 0]], [0.04, 0.05, 0.11, 0.04], { seg: 9, col: S.dark, hint: [0, 0, 1] }));
  else if (S.tail === 'thin') body.push(loft([[rx + 0.04, hy + 0.15, 0], [rx - 0.05, hy - 0.05, 0], [rx - 0.06, hy - 0.4, 0]], [0.04, 0.03, 0.05], { seg: 7, col: S.dark, hint: [0, 0, 1] }));
  else if (S.tail === 'fat') body.push(roughen(part(G.sphere(0.14, 12, 9), S.coat, { pos: [rx - 0.02, hy - 0.04, 0], scale: [0.8, 1.1, 1.05] }), 0.02, 12, 6));
  else if (S.tail === 'short') body.push(loft([[rx + 0.03, hy + 0.15, 0], [rx - 0.04, hy + 0.12, 0], [rx - 0.06, hy + 0.04, 0]], [0.03, 0.035, 0.015], { seg: 7, col: S.coat, hint: [0, 0, 1] }));
  else if (S.tail === 'curl') body.push(loft([[rx + 0.03, hy + 0.1, 0], [rx - 0.06, hy + 0.2, 0], [rx - 0.05, hy + 0.33, 0], [rx + 0.06, hy + 0.36, 0], [rx + 0.12, hy + 0.3, 0]],
    [0.05, 0.065, 0.07, 0.06, 0.03], { seg: 9, col: S.coat, hint: [0, 0, 1] }));

  // Хүзүү + толгой (хөдөлдөг хэсэг)
  const base = S.neck[0];
  const nb = (p) => [p[0] - base[0], p[1] - base[1], p[2] || 0];
  const neckCol = S.neckCol || (S.woolBody ? S.coat : S.coat);
  let neckGeo = loft(S.neck.map(nb), S.neckR, { seg: 14, col: neckCol, hint: [-1, 1, 0] });
  if (S.woolBody || S.wool) neckGeo = roughen(neckGeo, S.wool ? 0.025 : 0.03, 12, 9);
  head.push(neckGeo);
  const headCol = S.headCol || S.coat;
  head.push(loft(S.head.map(nb), S.headR, { seg: 14, col: [headCol, headCol, headCol, S.muzzle, S.muzzle].slice(0, S.head.length), hint: [0, 1, 0] }));
  // Чих
  const [ex, ey] = S.ears;
  for (const sz of [1, -1]) {
    const ez = sz * S.headR[0][1] * 0.7;
    const tip = S.earsDroop ? [ex - 0.02, ey - 0.06, ez + sz * 0.12] : [ex - 0.03, ey + 0.11, ez + sz * 0.02];
    head.push(loft([nb([ex, ey - 0.02, ez]), nb(tip)], [[0.035, 0.022], [0.006, 0.006]], { seg: 6, col: headCol, hint: [1, 0, 0] }));
  }
  // Дэл
  if (S.mane) {
    const crest = S.neck.map(([x, y], i) => [x - 0.07 + i * 0.01, y + S.neckR[i][0] * 0.82, 0]);
    crest.push([S.head[0][0] + 0.02, S.head[0][1] + 0.1, 0]);
    const erect = S.mane === 'erect';
    head.push(roughen(loft(crest.map(nb), crest.map((_, i) => erect ? [0.09 - i * 0.005, 0.03] : [0.07, 0.05 + (i % 2) * 0.012]), { seg: 8, col: S.dark, hint: [-1, 1, 0] }), 0.012, 25, 2));
    if (!erect) head.push(loft([nb([S.head[0][0] + 0.06, S.head[0][1] + 0.08, 0]), nb([S.head[1][0] + 0.06, S.head[1][1] - 0.02, 0])], [0.035, 0.02], { seg: 6, col: S.dark }));
  }
  // Эвэр
  const hx0 = S.head[0][0], hy0 = S.head[0][1];
  if (S.horns === 'yak') for (const sz of [1, -1]) head.push(loft([nb([hx0 + 0.04, hy0 + 0.08, sz * 0.12]), nb([hx0 + 0.02, hy0 + 0.14, sz * 0.3]), nb([hx0 + 0.06, hy0 + 0.3, sz * 0.34]), nb([hx0 + 0.1, hy0 + 0.38, sz * 0.26])], [0.05, 0.04, 0.025, 0.008], { seg: 8, col: S.horn }));
  if (S.horns === 'goat') for (const sz of [1, -1]) head.push(loft([nb([hx0 + 0.02, hy0 + 0.05, sz * 0.03]), nb([hx0 - 0.04, hy0 + 0.17, sz * 0.05]), nb([hx0 - 0.14, hy0 + 0.2, sz * 0.08]), nb([hx0 - 0.2, hy0 + 0.13, sz * 0.09])], [0.025, 0.02, 0.012, 0.004], { seg: 7, col: S.horn }));
  if (S.horns === 'antler') for (const sz of [1, -1]) {
    const beam = [[hx0 + 0.01, hy0 + 0.06, sz * 0.05], [hx0 - 0.06, hy0 + 0.32, sz * 0.2], [hx0 - 0.04, hy0 + 0.6, sz * 0.27], [hx0 + 0.08, hy0 + 0.78, sz * 0.22]];
    head.push(loft(beam.map(nb), [0.03, 0.025, 0.018, 0.006], { seg: 7, col: S.horn }));
    head.push(loft([nb(beam[1]), nb([hx0 + 0.12, hy0 + 0.36, sz * 0.14])], [0.016, 0.005], { seg: 6, col: S.horn }));
    head.push(loft([nb(beam[2]), nb([hx0 + 0.08, hy0 + 0.62, sz * 0.32])], [0.014, 0.004], { seg: 6, col: S.horn }));
  }
  if (S.beard) head.push(loft([nb([S.head[2][0], S.head[2][1] - 0.04, 0]), nb([S.head[2][0] - 0.02, S.head[2][1] - 0.13, 0])], [0.025, 0.006], { seg: 6, col: S.dark }));

  g.add(merged(body));
  const neck = new THREE.Group();
  neck.position.set(base[0], base[1], 0);
  neck.userData.dynamic = true; // stAnimals хүзүүг хөдөлгөнө
  neck.add(merged(head));
  g.add(neck);
  g.userData.bodyY = 0;
  return g;
}

// ---------- Дээлтэй хүн (~1.7 м) ----------
// Урагшаа +x. Энгэр нь өмсөгчийн баруун тийш (+z) задгайрна.
// pose: null (гар доош) | 'reachHigh' (гараа урагш сунгасан, дээрээс) | 'reachLow' (урагш, доороос тосож) — золгох
const ARM_POSES = {
  reachHigh: { pts: [[0, 1.37, 0.17], [0.1, 1.2, 0.21], [0.27, 1.13, 0.2], [0.44, 1.13, 0.17]], hand: [0.49, 1.13, 0.16] },
  reachLow: { pts: [[0, 1.37, 0.17], [0.08, 1.15, 0.21], [0.24, 1.03, 0.2], [0.41, 1.05, 0.18]], hand: [0.46, 1.07, 0.17] },
};
export function person({ deel = '#3b4a63', belt = '#b8873a', hat = 'loovuuz', skin = '#b98a68', metal = null, pose = null } = {}) {
  const g = new THREE.Group();
  const trimC = new THREE.Color(deel).offsetHSL(0, -0.05, -0.12);
  // Дээл: хормой (өргөн) → бүсэлхий → цээж → мөр
  const robe = loft([[0, 0.16, 0], [0.01, 0.4, 0], [0.01, 0.72, 0], [0, 0.98, 0], [0, 1.18, 0], [0, 1.36, 0], [0, 1.43, 0], [0, 1.47, 0]],
    [[0.24, 0.3], [0.2, 0.25], [0.155, 0.2], [0.12, 0.16], [0.135, 0.19], [0.12, 0.2], [0.08, 0.13], [0.05, 0.05]], { seg: 18, hint: [1, 0, 0] });
  const sleeves = [];
  const arm = ARM_POSES[pose];
  for (const s of [1, -1]) {
    const pts = arm ? arm.pts.map(([x, y, z]) => [x, y, s * z]) : [[0, 1.37, s * 0.17], [0.03, 1.12, s * 0.24], [0.1, 0.9, s * 0.25], [0.15, 0.8, s * 0.24]];
    sleeves.push(loft(pts, [0.075, 0.07, 0.065, 0.075], { seg: 10, hint: arm ? [0, 1, 0] : [1, 0, 0] }));
  }
  const deelMesh = new THREE.Mesh(mergeGeometries([robe, ...sleeves].map((g2) => { g2.deleteAttribute('color'); return g2; })), metal || M(deel, { roughness: 0.78 }));
  deelMesh.name = 'deel';
  deelMesh.castShadow = deelMesh.receiveShadow = true;
  g.add(deelMesh);

  const P = [];
  // Энгэр ба зах (өнгө нь дээлээс бараан)
  P.push(loft([[0.07, 1.44, 0.0], [0.115, 1.34, 0.06], [0.11, 1.22, 0.15], [0.05, 1.18, 0.2]], 0.012, { seg: 6, col: trimC }));
  P.push(part(G.cyl(0.06, 0.065, 0.06, 14, 1, true), trimC, { pos: [0, 1.48, 0] }));
  // Бүс
  P.push(part(G.cyl(0.128, 0.13, 0.1, 18), belt, { pos: [0, 1.0, 0], scale: [1, 1, 1.32] }));
  // Гар, толгой, үс
  for (const s of [1, -1]) P.push(part(G.sphere(0.045, 10, 8), skin, { pos: arm ? [arm.hand[0], arm.hand[1], s * arm.hand[2]] : [0.17, 0.76, s * 0.24] }));
  P.push(part(G.cyl(0.045, 0.05, 0.08, 10), skin, { pos: [0, 1.52, 0] }));
  P.push(part(G.sphere(0.105, 16, 12), skin, { pos: [0.01, 1.63, 0], scale: [1, 1.12, 0.92] }));
  // Ээтэн хоншоортой гутал
  for (const s of [1, -1]) {
    P.push(loft([[-0.05, 0.03, s * 0.09], [0.06, 0.03, s * 0.09], [0.13, 0.04, s * 0.09], [0.17, 0.09, s * 0.09]], [[0.05, 0.05], [0.055, 0.05], [0.04, 0.035], [0.012, 0.012]], { seg: 9, col: '#2e231b' }));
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

// ---------- Гэр ----------
// Хана (тор), бөмбөгөр дээвэр (унины хээ эсгий дундуур товойно), тооно, эсгий бүрээс, гурван бүслүүр олс,
// өнгөт хаалга урагшаа (+z). rolled: зуны халуунд хаяа шуударсан (доор нь хана харагдана).
let bandMat, latticeMat, doorMat;
const gerBand = () => (bandMat ||= new THREE.MeshStandardMaterial({ map: meanderTexture('#3a4659', '#a88f62', 22), roughness: 0.9 }));
function lattice() {
  if (latticeMat) return latticeMat;
  const c = document.createElement('canvas');
  c.width = 128; c.height = 64;
  const x = c.getContext('2d');
  x.strokeStyle = '#8a4b2b'; x.lineWidth = 7;
  for (let i = -2; i < 6; i++) {
    x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 64, 64); x.stroke();
    x.beginPath(); x.moveTo(i * 32 + 64, 0); x.lineTo(i * 32, 64); x.stroke();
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
  c.width = 256; c.height = 384;
  const x = c.getContext('2d');
  x.fillStyle = '#a2552b'; x.fillRect(0, 0, 256, 384);
  // Хос хаалт, хүрээ; хаалт бүрт өлзий хээ (дээд, доод самбарт)
  x.strokeStyle = '#6e3418'; x.lineWidth = 8;
  x.strokeRect(10, 10, 112, 364); x.strokeRect(134, 10, 112, 364);
  const knot = new Path2D(knotPath);
  for (const ox of [66, 190]) {
    x.strokeStyle = '#c99a4a'; x.lineWidth = 4;
    x.strokeRect(ox - 44, 40, 88, 132); x.strokeRect(ox - 44, 212, 88, 132);
    for (const cy of [106, 278]) {
      x.save();
      x.translate(ox, cy); x.rotate(Math.PI / 4); x.scale(0.95, 0.95);
      x.lineCap = 'round';
      x.strokeStyle = '#6e3418'; x.lineWidth = 9; x.stroke(knot); // сүүдэр/хүрээ
      x.strokeStyle = '#d8ac58'; x.lineWidth = 5; x.stroke(knot);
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
  const R = 2.5, WALL = 1.6, TOP = 2.62, TR = 0.52;
  const felt = '#e2dbcb', rope = '#3a3029', wood = '#8a5530';
  const y0 = rolled ? 0.34 : 0.0;
  const P = [];
  // Ханын бүрээс: бага зэрэг товойсон
  const wallPts = [];
  for (let k = 0; k <= 6; k++) { const u = k / 6; wallPts.push(new THREE.Vector2(R * (1 + 0.012 * Math.sin(u * Math.PI)), y0 + (WALL - y0) * u)); }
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
  for (const f of [0.2, 0.52, 0.84]) P.push(withKit('rope', () => part(G.torus(R * 1.016 + (f - 0.5) * 0.01, 0.016, 5, 64), rope, { pos: [0, y0 + (WALL - y0) * f, 0], rot: [Math.PI / 2 + (f - 0.5) * 0.012, 0, 0] })));
  // Дээвэр: бөмбөгөр, унины 64 хавирга эсгий дундуур үл ялиг товойно
  {
    // Бага нарийвчлалд унины товгор алга (96 цэгээр 64 хавиргыг зурж чадахгүй)
    const SEG = DETAIL < 0.9 ? 96 : 192, RING = sd(10, 6), UNI = 64, RIB = DETAIL < 0.9 ? 0 : 0.018;
    const pos = [], idx = [];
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
    for (let j = 0; j < RING; j++) for (let i = 0; i < SEG; i++) {
      const a = j * SEG + i, b = j * SEG + ((i + 1) % SEG), c = a + SEG, d = b + SEG;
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
    for (let s = 0; s <= 8; s++) { const u = s / 8 * 2 - 1; arc.push([Math.cos(a) * u * TR, TOP + 0.16 * (1 - u * u), Math.sin(a) * u * TR]); }
    P.push(withKit('wood', () => loft(arc, 0.025, { seg: 6, col: wood, caps: false })));
  }
  // Өрх: тооны бүрээсийг хойд тал руу (−z) хуйлж тавьсан
  P.push(roughen(part(G.cyl(0.09, 0.09, 1.1, 12), '#d6cdb9', { pos: [0, TOP - 0.06, -TR - 0.22], rot: [0, 0, Math.PI / 2] }), 0.01, 8, 2));
  // Хаалга: хүрээ + будсан хос хаалт, дээр нь хуйлсан эсгий хөшиг
  P.push(withKit('paint', () => part(new THREE.BoxGeometry(1.02, 1.36, 0.14), '#6e3c22', { pos: [0, 0.68, R - 0.02] })));
  P.push(roughen(part(G.cyl(0.085, 0.085, 1.1, 12), '#cfc5b0', { pos: [0, 1.42, R + 0.06], rot: [0, 0, Math.PI / 2] }), 0.01, 8, 4));
  g.add(merged(P, VC(0.95)));
  // Будаг нь хуучирч хальцарсан (paint текстур)
  const leaf = new THREE.Mesh(withKit('paint', () => setKit(new THREE.PlaneGeometry(0.86, 1.2), null)), door());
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
  for (let k = 0; k <= 6; k++) { const u = k / 6; prof.push(new THREE.Vector2(1.6 * (1 - u) + 0.08 * u, 3.3 * u)); }
  P.push(roughen(part(G.lathe(prof, 14), '#6f5d4a'), 0.03, 4, 8));
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    P.push(loft([[Math.cos(a) * 1.62, 0, Math.sin(a) * 1.62], [Math.cos(a) * 0.03, 3.35, Math.sin(a) * 0.03], [-Math.cos(a) * 0.3, 4.3, -Math.sin(a) * 0.3]], 0.035, { seg: 5, col: '#4b3a2a' }));
  }
  P.push(part(new THREE.BoxGeometry(0.08, 1.15, 0.72), '#2a211a', { pos: [1.32, 0.58, 0] }));
  g.add(merged(P));
  return g;
}

// Үхэр тэрэг: модон хоёр дугуйтай
export function cart() {
  const g = new THREE.Group();
  const W = '#6b5038', Wd = '#4e3a29';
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

// ---------- Хөгжмийн зэмсэг ----------
export function morinKhuur() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.55, 0); shape.lineTo(0.55, 0); shape.lineTo(0.42, 1.1); shape.lineTo(-0.42, 1.1); shape.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 });
  bodyGeo.translate(0, 0, -0.175);
  g.add(mesh(bodyGeo, M('#6a3520', { roughness: 0.45 }), 0, 0.3, 0));
  g.add(box(0.6, 0.6, 0.02, M('#d8c49a', { roughness: 0.7 }), 0, 0.9, 0.23)); // арьсан нүүр
  g.add(box(0.14, 2.3, 0.14, M('#4a2212', { roughness: 0.45 }), 0, 2.5, 0));
  for (const s of [1, -1]) g.add(cyl(0.03, 0.03, 0.35, '#2e160a', s * 0.15, 3.2, 0, 8)).children.at(-1).rotation.z = Math.PI / 2;
  const head = new THREE.Group();
  head.position.set(0, 3.75, 0);
  head.add(box(0.22, 0.55, 0.22, M('#2e160a', { roughness: 0.5 }), 0, 0, 0));
  head.add(box(0.45, 0.22, 0.2, M('#2e160a', { roughness: 0.5 }), 0.18, 0.18, 0));
  head.add(cone(0.05, 0.15, '#2e160a', -0.05, 0.35, 0.06, 6), cone(0.05, 0.15, '#2e160a', -0.05, 0.35, -0.06, 6));
  g.add(head);
  for (const z of [-0.04, 0.04]) g.add(box(0.015, 3.0, 0.015, '#e8e2d2', z * 1.5, 2.0, 0.26));
  g.add(box(0.5, 0.08, 0.06, '#b89a5c', 0, 0.8, 0.3));
  return g;
}

export function drum() {
  const g = new THREE.Group();
  const d = cyl(0.9, 0.9, 0.3, M('#6f2f25', { roughness: 0.55 }), 0, 0, 0, 32);
  d.rotation.x = Math.PI / 2;
  g.add(d);
  const face = cyl(0.86, 0.86, 0.32, '#d6c6a0', 0, 0, 0, 32);
  face.rotation.x = Math.PI / 2;
  face.scale.set(1, 1.02, 1);
  g.add(face);
  g.add(box(0.1, 1.1, 0.1, '#4a3626', 0, -1.1, 0));
  return g;
}

export function yatga() {
  const g = new THREE.Group();
  g.add(box(3.0, 0.22, 0.5, M('#7a4a28', { roughness: 0.45 }), 0, 0.6, 0));
  for (let i = 0; i < 10; i++) {
    g.add(box(2.8, 0.01, 0.01, '#e7e0cc', 0, 0.73, -0.2 + i * 0.045));
    g.add(cone(0.03, 0.09, '#d9cfb3', -0.8 + i * 0.17, 0.75, -0.2 + i * 0.045, 6));
  }
  for (const x of [-1.2, 1.2]) g.add(box(0.12, 0.5, 0.4, '#4a3626', x, 0.25, 0));
  return g;
}

// ---------- Хоол ----------
export function bowl(color = '#e9e3d6', fill = null) {
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const a = (i / 8) * Math.PI / 2;
    pts.push(new THREE.Vector2(Math.sin(a) * 0.35 + 0.001, -Math.cos(a) * 0.25 + 0.25));
  }
  const g = new THREE.Group();
  g.add(mesh(G.lathe(pts, 24), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.25 })));
  const rim = mesh(G.torus(0.35, 0.018, 8, 40), M('#3e5578', { roughness: 0.3 }), 0, 0.245, 0);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  if (fill) g.add(cyl(0.32, 0.32, 0.02, M(fill, { roughness: 0.15 }), 0, 0.2, 0, 24));
  return g;
}

export function buuz() {
  const pts = [new THREE.Vector2(0.001, 0), new THREE.Vector2(0.22, 0.02), new THREE.Vector2(0.24, 0.1), new THREE.Vector2(0.16, 0.22), new THREE.Vector2(0.05, 0.3), new THREE.Vector2(0.001, 0.32)];
  return mesh(G.lathe(pts, 16), M('#e8dcc4', { roughness: 0.7 }));
}

// ---------- Шагай ----------
export function shagai() {
  const g = new THREE.Group();
  const bone = M('#e3d6b8', { roughness: 0.45 });
  const b = sph(0.3, bone, 0, 0, 0, 14);
  b.scale.set(1.3, 0.85, 0.95);
  g.add(b);
  g.add(sph(0.12, M('#d3c3a0', { roughness: 0.5 }), 0.2, 0.18, 0, 10), sph(0.12, M('#d3c3a0', { roughness: 0.5 }), -0.2, 0.18, 0, 10));
  return g;
}

// ---------- Монгол Улсын газрын зураг (ойролцоо хил) ----------
export { MONGOLIA, geoToLocal } from './geo.js';
import { MONGOLIA, geoToLocal } from './geo.js';

export function mongoliaMap() {
  const shape = new THREE.Shape();
  MONGOLIA.forEach(([lon, lat], i) => {
    const [x, z] = geoToLocal(lon, lat);
    if (i === 0) shape.moveTo(x, -z); else shape.lineTo(x, -z);
  });
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  return mesh(geo, M('#8a9064', { roughness: 0.9 }));
}

export { rng };
