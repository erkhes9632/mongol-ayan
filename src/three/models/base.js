// Загварын суурь хэрэгслүүд: нарийвчлал (LOD), материал, энгийн дүрс, loft, хэсэг нийлүүлэх, info.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { tr } from '../../i18n.js';
import { vnoise } from '../../noise.js';
import { setKit } from '../matkit.js';

// ---------- Нарийвчлал (LOD) ----------
// Geometry-ийн сегментийн тоог үржүүлнэ. Алсын чимэглэл (гэр, мал) ба «Бага» түвшинд бага утгатай
// бүтээнэ: гурвалжны тоо ~2 дахин цөөрч, хол зайнаас ялгаа харагдахгүй. withDetail(k, fn) — fn-ийн дотор л.
let DETAIL = 1;
export function withDetail(k, fn) {
  const keep = DETAIL;
  DETAIL = k;
  try {
    return fn();
  } finally {
    DETAIL = keep;
  }
}
/** Одоогийн нарийвчлалын үржүүлэгч (withDetail) */
export const detail = () => DETAIL;
export const sd = (n, min) => Math.max(min, Math.round(n * DETAIL));
export const G = {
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
  // Бодит текстур (matkit.js); гялгар металл дээр мод, чулууны ширхэг буухгүй
  if (m.material.color) setKit(geo, m.material.color, m.material.metalness > 0.5 ? 'none' : undefined);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export const box = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z);
export const cyl = (rt, rb, h, c, x, y, z, seg = 16) => mesh(G.cyl(rt, rb, h, Math.max(seg, 12)), c, x, y, z);
export const sph = (r, c, x, y, z, seg = 14) => mesh(G.sphere(r, Math.max(seg, 12), Math.max(8, (seg * 0.7) | 0)), c, x, y, z);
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
  const pos = [],
    cols = [],
    idx = [];
  const T = new V3(),
    N = new V3(),
    B = new V3(),
    Ts = [];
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
      const a = (j / seg) * Math.PI * 2,
        c = Math.cos(a),
        s = Math.sin(a);
      pos.push(P[i].x + N.x * c * rn + B.x * s * rb, P[i].y + N.y * c * rn + B.y * s * rb, P[i].z + N.z * c * rn + B.z * s * rb);
      cols.push(cc.r, cc.g, cc.b);
    }
  }
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * seg + j,
        b = i * seg + ((j + 1) % seg),
        c = a + seg,
        d = b + seg;
      idx.push(a, b, c, b, d, c);
    }
  if (caps) {
    for (const [ri, end] of [
      [0, false],
      [n - 1, true],
    ]) {
      const center = pos.length / 3;
      const p = P[ri].clone().addScaledVector(Ts[ri], (end ? 1 : -1) * Math.min(R[ri][0], R[ri][1]) * 0.35);
      pos.push(p.x, p.y, p.z);
      const cc = C ? C[ri] : solid;
      cols.push(cc.r, cc.g, cc.b);
      for (let j = 0; j < seg; j++) {
        const a = ri * seg + j,
          b = ri * seg + ((j + 1) % seg);
        if (end) idx.push(center, a, b);
        else idx.push(center, b, a);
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
  const c = new THREE.Color(color),
    n = g.attributes.position.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    a[i * 3] = c.r;
    a[i * 3 + 1] = c.g;
    a[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  setKit(g, c);
  g.applyMatrix4(
    new THREE.Matrix4().compose(new V3(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new V3(...scale)),
  );
  return g;
}
export function merged(parts, mat = VC()) {
  const m = new THREE.Mesh(
    mergeGeometries(
      parts.map((g) => {
        g.deleteAttribute('uv');
        return g;
      }),
      false,
    ),
    mat,
  );
  parts.forEach((g) => g.dispose());
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
/** Хэлбэрийг noise-оор бага зэрэг сэгсийлгэнэ (ноос, үс) */
export function roughen(geo, amt, freq = 9, seed = 1) {
  const p = geo.attributes.position,
    nrm = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const k = (vnoise(p.getX(i) * freq + p.getZ(i) * 3.1, p.getY(i) * freq, seed) - 0.5) * 2 * amt;
    p.setXYZ(i, p.getX(i) + nrm.getX(i) * k, p.getY(i) + nrm.getY(i) * k, p.getZ(i) + nrm.getZ(i) * k);
  }
  geo.computeVertexNormals();
  return geo;
}
