// Жижиг эд зүйлс: хөгжим, идээ, шагай, газрын зураг.
import * as THREE from 'three';
import { MONGOLIA, geoToLocal } from '../../geo.js';
import { setKit, withKit } from '../matkit.js';
import { G, M, VC, detail, mesh, box, cyl, cone } from './base.js';
import { nameTag } from '../sprites.js';
import { PROVINCE_LINES, LAKES } from '../map-data.js';
import { tr } from '../../i18n.js';

// ---------- Хөгжмийн зэмсэг ----------
export function morinKhuur() {
  const g = new THREE.Group();
  const shape = new THREE.Shape();
  shape.moveTo(-0.55, 0);
  shape.lineTo(0.55, 0);
  shape.lineTo(0.42, 1.1);
  shape.lineTo(-0.42, 1.1);
  shape.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.35,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    bevelSegments: 3,
  });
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
/** Аяга. r — амсрын радиус, h — өндөр; band — амсрын өнгөт тууз */
export function bowl({ color = '#efeae0', fill = null, r = 0.35, h = 0.25, band = '#2f4f86', level = 0.8, roughness = 0.25 } = {}) {
  const pts = [new THREE.Vector2(0.001, 0.015), new THREE.Vector2(r * 0.42, 0)];
  for (let i = 0; i <= 8; i++) {
    const a = ((i / 8) * Math.PI) / 2;
    pts.push(new THREE.Vector2(r * (0.42 + 0.58 * Math.sin(a)), h * (0.1 + 0.9 * (1 - Math.cos(a)))));
  }
  const g = new THREE.Group();
  g.add(mesh(G.lathe(pts, 28), M(color, { side: THREE.DoubleSide, roughness })));
  const rim = mesh(G.torus(r, 0.014, 8, 40), M(band, { roughness: 0.3 }), 0, h, 0);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  if (fill) g.add(cyl(r * 0.95, r * 0.9, 0.02, M(fill, { roughness: 0.18 }), 0, h * level, 0, 28));
  return g;
}

/** Бууз: дугуй ёроол, эргэсэн олон нугалаас, голдоо онгорхой ам */
export function buuz() {
  const PLEATS = 14;
  const pts = [
    [0.001, 0],
    [0.19, 0.005],
    [0.245, 0.055],
    [0.25, 0.11],
    [0.205, 0.17],
    [0.13, 0.215],
    [0.075, 0.245],
    [0.06, 0.262],
    [0.045, 0.245],
    [0.001, 0.2],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const geo = new THREE.LatheGeometry(pts, detail() < 0.6 ? 28 : detail() < 1 ? 42 : 56);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = p.getY(i),
      r = Math.hypot(x, z);
    if (r < 0.01) continue;
    // Нугалаас дээшлэх тусам гүн, ам руугаа мушгирна
    const k = THREE.MathUtils.smoothstep(y, 0.07, 0.2);
    const a = Math.atan2(z, x);
    const f = 1 + Math.sin(a * PLEATS + y * 22) * 0.11 * k;
    p.setXYZ(i, x * f, y, z * f);
  }
  geo.computeVertexNormals();
  // Нугалаасны хонхор бараан: ямар ч гэрэлд хэлбэр нь уншигдана
  const col = new Float32Array(p.count * 3);
  const dough = new THREE.Color('#dccba6'),
    fold = new THREE.Color('#8f7548'),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const wave = 0.5 - 0.5 * Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * PLEATS + y * 22);
    c.lerpColors(dough, fold, wave * 0.75 * THREE.MathUtils.smoothstep(y, 0.06, 0.18)).toArray(col, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return mesh(setKit(geo, dough, 'none'), VC(0.6));
}

/** Боорцог: зуйван, голдоо зүсэлттэй, шарсан зуурмаг */
export const boortsog = () => withKit('none', boortsogMesh); // модны ширхэггүй
function boortsogMesh() {
  const geo = G.sphere(0.2, 18, 12);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i);
    const slit = Math.exp(-((z / 0.035) ** 2)) * THREE.MathUtils.smoothstep(0.14 - Math.abs(x), 0, 0.06);
    p.setXYZ(i, x * 1.25, p.getY(i) * (0.62 - slit * 0.3), z * 0.72);
  }
  geo.computeVertexNormals();
  return mesh(geo, M('#b9722f', { roughness: 0.55 }));
}

/** Ааруул: хэвэнд дарсан дугуй, дээрээ цацраг хээтэй */
export const aaruul = () => withKit('none', aaruulMesh);
function aaruulMesh() {
  const g = new THREE.Group();
  const c = M('#d9c489', { roughness: 0.95 });
  g.add(cyl(0.15, 0.165, 0.06, c, 0, 0.03, 0, 24));
  for (let i = 0; i < 4; i++) {
    const b = box(0.25, 0.02, 0.018, c, 0, 0.065, 0);
    b.rotation.y = (i / 4) * Math.PI;
    g.add(b);
  }
  const rim = mesh(G.torus(0.14, 0.013, 6, 28), c, 0, 0.062, 0);
  rim.rotation.x = Math.PI / 2;
  g.add(rim);
  return g;
}

// ---------- Шагай ----------
// Уртааш x. Өргөн хоёр тал: +y хонь (товгор), −y ямаа (хонхор). Нарийн хоёр тал: +z морь (товгор), −z тэмээ (хонхор).
let shagaiGeo = null;
function buildShagai() {
  const geo = new THREE.SphereGeometry(1, 40, 28);
  const p = geo.attributes.position;
  const bump = (u, v, ru, rv) => Math.exp(-((u / ru) ** 2) - (v / rv) ** 2);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // Бөмбөрцгийг булан нь дугуй хайрцаг болгоно
    const e = 5;
    const k = (Math.abs(v.x) ** e + Math.abs(v.y) ** e + Math.abs(v.z) ** e) ** (-1 / e);
    let { x, y, z } = v.multiplyScalar(k);
    const top = Math.max(0, y),
      bot = Math.max(0, -y),
      front = Math.max(0, z),
      back = Math.max(0, -z);
    const [x0, z0, y0] = [x, z, y];
    // Хонь: дунд нь бөмбийсөн
    y += top * 0.3 * bump(x0 - 0.05, z0, 0.75, 0.8);
    // Ямаа: дунд нь гүн хонхор, хоёр үзүүртээ товгор
    y += bot * (0.55 * bump(x0, z0, 0.5, 0.55) - 0.1 * bump(Math.abs(x0) - 0.8, z0, 0.25, 0.8));
    // Морь: S хэлбэрийн товгор ирмэг
    z += front * 0.26 * bump(y0 - Math.sin(x0 * 2.6) * 0.4, 0, 0.42, 1);
    // Тэмээ: тал дундаа хонхор
    z += back * 0.4 * bump(x0 + 0.1, y0, 0.45, 0.6);
    // Хоёр үзүүр: дунд нь ховилтой хос булцуу
    x *= 1 - 0.2 * Math.exp(-((z0 / 0.3) ** 2)) * THREE.MathUtils.smoothstep(Math.abs(x0), 0.6, 1);
    // Голдоо нарийссан бэлхүүс
    const waist = 1 - 0.12 * Math.exp(-((x0 / 0.35) ** 2));
    p.setXYZ(i, x * 0.34, y * 0.17 * waist, z * 0.21 * waist);
  }
  geo.computeVertexNormals();
  // Хонхорт бараан, ирмэгт цайвар: хэлбэр нь ямар ч гэрэлд уншигдана
  const n = geo.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const lo = new THREE.Color('#6f5227'),
    hi = new THREE.Color('#d3bf92'),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i) / 0.34, p.getY(i) / 0.17, p.getZ(i) / 0.21];
    const deep = Math.max(
      n.getY(i) < -0.3 ? bump(x, z, 0.55, 0.6) : 0,
      n.getZ(i) < -0.3 ? 0.9 * bump(x + 0.1, y, 0.5, 0.65) : 0,
      n.getZ(i) > 0.3 ? 0.75 * (1 - bump(y - Math.sin(x * 2.6) * 0.4, 0, 0.4, 1)) : 0,
      0.8 * Math.exp(-((z / 0.25) ** 2)) * THREE.MathUtils.smoothstep(Math.abs(x), 0.7, 0.85),
    );
    c.lerpColors(hi, lo, Math.min(1, deep)).toArray(col, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return setKit(geo, hi, 'none');
}
export function shagai() {
  const g = new THREE.Group();
  const m = new THREE.Mesh((shagaiGeo ??= buildShagai()), VC(0.5));
  m.castShadow = m.receiveShadow = true;
  g.add(m);
  return g;
}

// ---------- Монгол Улсын газрын зураг (ойролцоо хил) ----------

/** Тавцангийн дээд гадаргуугийн өндөр */
export const MAP_TOP = 0.27;
const SPAN = [16.8, 8.4]; // зургийн хамрах хэмжээ (x, z)

/** Газрын зургийн гадаргуу: аймгийн хил, нуур, улсын хил (canvas — татах файлгүй) */
function mapTexture() {
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 768;
  const g = c.getContext('2d');
  const k = c.width / SPAN[0];
  const path = (pts, close) => {
    g.beginPath();
    pts.forEach(([lon, lat], i) => {
      const [x, z] = geoToLocal(lon, lat);
      g[i ? 'lineTo' : 'moveTo']((x + SPAN[0] / 2) * k, (z + SPAN[1] / 2) * k);
    });
    if (close) g.closePath();
  };
  // Хойд хэсэг ногоон (тайга, хээр), өмнөд хэсэг шаргал (говь)
  const land = g.createLinearGradient(0, 0, 0, c.height);
  land.addColorStop(0.1, '#5d7a3c');
  land.addColorStop(0.5, '#8c8a40');
  land.addColorStop(0.9, '#b58d48');
  g.fillStyle = land;
  g.fillRect(0, 0, c.width, c.height);
  g.lineJoin = g.lineCap = 'round';
  g.strokeStyle = 'rgba(58,40,24,.62)';
  g.lineWidth = 3;
  for (const line of PROVINCE_LINES) {
    path(line);
    g.stroke();
  }
  g.fillStyle = '#2f6ea3';
  g.strokeStyle = '#214f78';
  for (const lake of Object.values(LAKES)) {
    path(lake, true);
    g.fill();
    g.stroke();
  }
  g.strokeStyle = '#5a2f1c';
  g.lineWidth = 9;
  path(MONGOLIA, true);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function mongoliaMap() {
  const shape = new THREE.Shape(MONGOLIA.map(([lon, lat]) => geoToLocal(lon, lat)).map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.Group();
  const slab = new THREE.ExtrudeGeometry(shape, {
    depth: 0.2,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.05,
    bevelSegments: 2,
  });
  slab.rotateX(-Math.PI / 2);
  g.add(mesh(slab, M('#8a5f3a', { roughness: 0.7 })));
  const face = new THREE.ShapeGeometry(shape);
  const p = face.attributes.position,
    uv = face.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / SPAN[0] + 0.5, p.getY(i) / SPAN[1] + 0.5);
  face.rotateX(-Math.PI / 2);
  const top = new THREE.Mesh(face, new THREE.MeshStandardMaterial({ map: mapTexture(), roughness: 0.92 }));
  top.position.y = MAP_TOP;
  top.receiveShadow = true;
  g.add(top);
  for (const [key, lon, lat] of [
    ['world.lakeKhovsgol', 105.2, 51.9],
    ['world.lakeUvs', 91.6, 51.7],
  ]) {
    const [x, z] = geoToLocal(lon, lat);
    const t = nameTag(tr(key), 0.36, { bg: 'rgba(20,66,110,.92)' });
    t.position.set(x, MAP_TOP + 0.25, z);
    g.add(t);
  }
  return g;
}
