import * as THREE from 'three';
import { meanderTexture } from './sprites.js';

// ---------- Туслах функцууд ----------
const matCache = new Map();
export function M(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, ...opts }));
  }
  return matCache.get(key);
}

export function mesh(geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, typeof mat === 'string' || typeof mat === 'number' ? M(mat) : mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
export const box = (w, h, d, c, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z);
export const cyl = (rt, rb, h, c, x, y, z, seg = 12) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z);
export const sph = (r, c, x, y, z, seg = 10) => mesh(new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0)), c, x, y, z);
export const cone = (r, h, c, x, y, z, seg = 12) => mesh(new THREE.ConeGeometry(r, h, seg), c, x, y, z);

// Объектод дарахад гарах мэдээлэл
export function info(obj, title, text, onClick) {
  obj.userData.info = { title, text, onClick };
  return obj;
}

// ---------- Дөрвөн хөлт амьтан ----------
export function animal(type) {
  const cfg = {
    horse:  { c: '#8b5a2b', L: 1.9, H: 0.8, W: 0.6, leg: 1.1, neck: 0.9, head: 0.75, mane: '#2b1a0e' },
    takhi:  { c: '#c9a26b', L: 1.6, H: 0.75, W: 0.55, leg: 0.9, neck: 0.75, head: 0.7, mane: '#3a2a18' },
    cow:    { c: '#3b2f2f', L: 2.0, H: 1.0, W: 0.85, leg: 0.8, neck: 0.4, head: 0.6, mane: '#1e1717' },
    camel:  { c: '#c8a06a', L: 2.0, H: 0.9, W: 0.7, leg: 1.6, neck: 1.2, head: 0.7 },
    sheep:  { c: '#f2efe6', L: 1.1, H: 0.75, W: 0.7, leg: 0.5, neck: 0.25, head: 0.4 },
    goat:   { c: '#e3dbcf', L: 1.0, H: 0.6, W: 0.5, leg: 0.6, neck: 0.3, head: 0.4 },
    deer:   { c: '#9b8b76', L: 1.5, H: 0.7, W: 0.55, leg: 1.0, neck: 0.6, head: 0.55 },
    dog:    { c: '#1d1b1a', L: 1.0, H: 0.5, W: 0.4, leg: 0.55, neck: 0.25, head: 0.45, mane: '#c27b2c' },
  }[type];
  const g = new THREE.Group();
  const y = cfg.leg + cfg.H / 2;
  // Бие
  if (type === 'sheep') {
    g.add(sph(0.62, cfg.c, 0, y, 0, 8)).children[0].scale.set(1.2, 0.9, 0.9);
  } else {
    g.add(box(cfg.L, cfg.H, cfg.W, cfg.c, 0, y, 0));
  }
  // Хөл
  const lx = cfg.L / 2 - 0.2, lz = cfg.W / 2 - 0.1;
  const legC = type === 'sheep' ? '#2a2a2a' : cfg.c;
  for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    g.add(cyl(0.08, 0.07, cfg.leg, legC, sx * lx, cfg.leg / 2, sz * lz, 6));
  }
  // Хүзүү ба толгой
  const neck = new THREE.Group();
  neck.position.set(cfg.L / 2 - 0.1, y + cfg.H * 0.2, 0);
  const angle = type === 'cow' || type === 'sheep' || type === 'dog' ? -0.3 : -0.6;
  neck.rotation.z = angle;
  neck.userData.dynamic = true; // stAnimals хүзүүг хөдөлгөнө
  neck.add(box(0.32, cfg.neck + 0.2, 0.3, cfg.c, 0, cfg.neck / 2, 0));
  const headC = type === 'sheep' ? '#2a2a2a' : cfg.c;
  const head = box(cfg.head, 0.32, 0.3, headC, cfg.head / 2 - 0.1, cfg.neck + 0.05, 0);
  head.rotation.z = -angle - 0.3;
  neck.add(head);
  if (cfg.mane) neck.add(box(0.1, cfg.neck + 0.1, 0.12, cfg.mane, -0.17, cfg.neck / 2 + 0.05, 0));
  g.add(neck);
  // Нэмэлт хэсгүүд
  if (type === 'camel') {
    g.add(sph(0.38, cfg.c, -0.45, y + 0.5, 0, 7));
    g.add(sph(0.38, cfg.c, 0.35, y + 0.5, 0, 7));
  }
  if (type === 'cow' || type === 'goat') {
    const hc = type === 'cow' ? '#e8e0cc' : '#8a7a60';
    const h1 = cone(0.05, 0.35, hc, 0, 0, 0, 5);
    const h2 = h1.clone();
    h1.position.set(cfg.head - 0.25, cfg.neck + 0.3, 0.1); h1.rotation.z = 0.6;
    h2.position.set(cfg.head - 0.25, cfg.neck + 0.3, -0.1); h2.rotation.z = 0.6;
    neck.add(h1, h2);
  }
  if (type === 'cow') {
    // сарлагийн урт үс
    g.add(box(cfg.L * 0.9, 0.35, cfg.W + 0.1, '#2a2020', 0, cfg.leg + 0.05, 0));
  }
  if (type === 'deer') {
    for (const s of [1, -1]) {
      const a = cyl(0.03, 0.04, 0.8, '#d9c7a6', cfg.head - 0.3, cfg.neck + 0.5, s * 0.15, 4);
      a.rotation.x = s * 0.4;
      const b = a.clone(); b.scale.y = 0.5; b.position.y += 0.1; b.rotation.z = 0.8;
      neck.add(a, b);
    }
  }
  // Сүүл
  if (type !== 'sheep') {
    const tail = box(0.1, type === 'horse' || type === 'takhi' ? 0.8 : 0.35, 0.1, cfg.mane || cfg.c, -cfg.L / 2 - 0.05, y - 0.2, 0);
    tail.rotation.z = -0.3;
    g.add(tail);
  }
  g.userData.bodyY = 0;
  return g;
}

// ---------- Дээлтэй хүн ----------
export function person({ deel = '#1f5fa8', belt = '#f2b632', hat = 'loovuuz', skin = '#e0b48a', metal = null } = {}) {
  const g = new THREE.Group();
  const mat = (c) => (metal ? metal : c);
  const body = cyl(0.32, 0.55, 1.5, mat(deel), 0, 1.05, 0, 10);
  body.name = 'deel';
  g.add(body);
  // Энгэрийн хээ
  const collar = box(0.05, 0.6, 0.25, mat('#f2b632'), 0.28, 1.5, 0.1);
  collar.rotation.z = 0.2;
  g.add(collar);
  const b = cyl(0.42, 0.44, 0.14, mat(belt), 0, 1.15, 0, 10);
  b.name = 'belt';
  g.add(b);
  // Гар
  for (const s of [1, -1]) {
    const arm = cyl(0.1, 0.13, 0.95, mat(deel), 0, 1.35, s * 0.42, 6);
    arm.rotation.x = s * 0.25;
    arm.name = 'deel';
    g.add(arm);
    g.add(sph(0.09, mat(skin), 0, 0.9, s * 0.53, 6));
  }
  g.add(sph(0.26, mat(skin), 0, 2.05, 0, 10));
  // Малгай
  if (hat === 'loovuuz') {
    g.add(cone(0.34, 0.5, mat('#6b3a1f'), 0, 2.35, 0, 10));
    g.add(cyl(0.36, 0.36, 0.12, mat('#d9c39a'), 0, 2.18, 0, 10));
  } else if (hat === 'janjin') {
    g.add(cyl(0.3, 0.33, 0.2, mat('#222'), 0, 2.28, 0, 10));
    g.add(cyl(0.42, 0.42, 0.05, mat('#222'), 0, 2.19, 0, 12));
  } else {
    g.add(cone(0.3, 0.45, mat('#1a3e7a'), 0, 2.38, 0, 10));
  }
  g.add(sph(0.07, mat('#d6262c'), 0, 2.62, 0, 6));
  // Ээтэн хоншоортой гутал
  for (const s of [1, -1]) {
    g.add(box(0.36, 0.3, 0.2, mat('#3a2414'), 0.05, 0.15, s * 0.18));
    const toe = box(0.15, 0.08, 0.14, mat('#3a2414'), 0.27, 0.27, s * 0.18);
    toe.rotation.z = 0.7;
    g.add(toe);
  }
  return g;
}

// ---------- Гэр ----------
let bandMat;
const gerBand = () => (bandMat ||= new THREE.MeshStandardMaterial({ map: meanderTexture('#1f4e8c', '#f2b632', 14), roughness: 0.9 }));
export function ger(scale = 1) {
  const g = new THREE.Group();
  g.add(cyl(2.5, 2.5, 1.6, '#f5f1e6', 0, 0.8, 0, 20));
  g.add(mesh(new THREE.CylinderGeometry(2.52, 2.52, 0.3, 20, 1, true), gerBand(), 0, 1.4, 0));
  g.add(cyl(2.52, 2.52, 0.12, '#2a5fa8', 0, 0.2, 0, 20));
  g.add(cone(2.8, 1.3, '#f5f1e6', 0, 2.25, 0, 20));
  g.add(cyl(0.45, 0.45, 0.15, '#c87533', 0, 2.88, 0, 12));
  // Хаалга
  g.add(box(0.2, 1.3, 0.95, '#d9772b', 2.47, 0.65, 0));
  g.add(box(0.22, 0.9, 0.55, '#b84a1d', 2.49, 0.6, 0));
  // Яндан
  g.add(cyl(0.07, 0.07, 0.9, '#555', 0.25, 3.2, 0, 6));
  g.scale.setScalar(scale);
  return g;
}

export function urts() {
  const g = new THREE.Group();
  g.add(cone(1.6, 3.6, '#7a5a3a', 0, 1.8, 0, 9));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const p = cyl(0.04, 0.04, 1.2, '#5a3d22', Math.cos(a) * 0.15, 3.9, Math.sin(a) * 0.15, 4);
    p.rotation.set(Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3);
    g.add(p);
  }
  g.add(box(0.12, 1.1, 0.7, '#3b2a1a', 1.18, 0.55, 0));
  return g;
}

export function cart() {
  const g = new THREE.Group();
  g.add(box(2.2, 0.25, 1.3, '#8b5a2b', 0, 1.1, 0));
  g.add(box(2.2, 0.5, 0.1, '#7a4c22', 0, 1.4, 0.6));
  g.add(box(2.2, 0.5, 0.1, '#7a4c22', 0, 1.4, -0.6));
  for (const s of [1, -1]) {
    const w = mesh(new THREE.TorusGeometry(0.75, 0.08, 6, 14), '#5a3a1a', 0, 0.85, s * 0.8);
    g.add(w);
    for (let k = 0; k < 4; k++) {
      const sp = box(0.06, 1.5, 0.06, '#5a3a1a', 0, 0.85, s * 0.8);
      sp.rotation.z = (k / 4) * Math.PI;
      g.add(sp);
    }
  }
  const shaft = box(2.6, 0.1, 0.1, '#7a4c22', 2.2, 1.0, 0.35);
  const shaft2 = shaft.clone(); shaft2.position.z = -0.35;
  g.add(shaft, shaft2);
  // Ачаа
  g.add(box(1.2, 0.6, 0.9, '#d8c8a0', -0.3, 1.55, 0));
  return g;
}

// ---------- Хөгжмийн зэмсэг ----------
export function morinKhuur() {
  const g = new THREE.Group();
  // Их бие (трапец)
  const shape = new THREE.Shape();
  shape.moveTo(-0.55, 0); shape.lineTo(0.55, 0); shape.lineTo(0.42, 1.1); shape.lineTo(-0.42, 1.1); shape.closePath();
  const bodyGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 1 });
  bodyGeo.translate(0, 0, -0.175);
  g.add(mesh(bodyGeo, '#8a3b1c', 0, 0.3, 0));
  g.add(box(0.6, 0.6, 0.02, '#e8d2a0', 0, 0.9, 0.23)); // арьсан нүүр
  // Иш
  g.add(box(0.14, 2.3, 0.14, '#5a2410', 0, 2.5, 0));
  // Чих
  for (const s of [1, -1]) g.add(cyl(0.03, 0.03, 0.35, '#3a1a0a', s * 0.15, 3.2, 0, 5)).children.at(-1).rotation.z = Math.PI / 2;
  // Морин толгой
  const head = new THREE.Group();
  head.position.set(0, 3.75, 0);
  head.add(box(0.22, 0.55, 0.22, '#3a1a0a', 0, 0, 0));
  const muzzle = box(0.45, 0.22, 0.2, '#3a1a0a', 0.18, 0.18, 0);
  head.add(muzzle);
  head.add(cone(0.05, 0.15, '#3a1a0a', -0.05, 0.35, 0.06, 4), cone(0.05, 0.15, '#3a1a0a', -0.05, 0.35, -0.06, 4));
  g.add(head);
  // Хоёр чавхдас
  for (const z of [-0.04, 0.04]) {
    g.add(box(0.015, 3.0, 0.015, '#f3efe4', z * 1.5, 2.0, 0.26));
  }
  // Ногоо
  g.add(box(0.5, 0.08, 0.06, '#d9b56b', 0, 0.8, 0.3));
  return g;
}

export function drum() {
  const g = new THREE.Group();
  const d = cyl(0.9, 0.9, 0.3, '#c43b2b', 0, 0, 0, 20);
  d.rotation.x = Math.PI / 2;
  g.add(d);
  const face = cyl(0.86, 0.86, 0.32, '#efe0b5', 0, 0, 0, 20);
  face.rotation.x = Math.PI / 2;
  face.scale.set(1, 1.02, 1);
  g.add(face);
  g.add(box(0.1, 1.1, 0.1, '#5a3a1a', 0, -1.1, 0));
  return g;
}

export function yatga() {
  const g = new THREE.Group();
  g.add(box(3.0, 0.22, 0.5, '#9b5a2a', 0, 0.6, 0));
  for (let i = 0; i < 10; i++) {
    g.add(box(2.8, 0.01, 0.01, '#f5eed8', 0, 0.73, -0.2 + i * 0.045));
    g.add(cone(0.03, 0.09, '#f2e6c0', -0.8 + i * 0.17, 0.75, -0.2 + i * 0.045, 4));
  }
  for (const x of [-1.2, 1.2]) g.add(box(0.12, 0.5, 0.4, '#5a3a1a', x, 0.25, 0));
  return g;
}

// ---------- Хоол ----------
export function bowl(color = '#f5f1e6', fill = null) {
  const pts = [];
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI / 2;
    pts.push(new THREE.Vector2(Math.sin(a) * 0.35 + 0.001, -Math.cos(a) * 0.25 + 0.25));
  }
  const g = new THREE.Group();
  g.add(mesh(new THREE.LatheGeometry(pts, 14), new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, flatShading: true })));
  g.add(cyl(0.36, 0.36, 0.04, '#1f5fa8', 0, 0.24, 0, 14));
  if (fill) g.add(cyl(0.32, 0.32, 0.02, fill, 0, 0.2, 0, 14));
  return g;
}

export function buuz() {
  const pts = [new THREE.Vector2(0.001, 0), new THREE.Vector2(0.22, 0.02), new THREE.Vector2(0.24, 0.1), new THREE.Vector2(0.16, 0.22), new THREE.Vector2(0.05, 0.3), new THREE.Vector2(0.001, 0.32)];
  return mesh(new THREE.LatheGeometry(pts, 8), '#f4ead6');
}

// ---------- Шагай ----------
export function shagai() {
  const g = new THREE.Group();
  const b = sph(0.3, '#efe3c8', 0, 0, 0, 7);
  b.scale.set(1.3, 0.85, 0.95);
  g.add(b);
  g.add(sph(0.12, '#e2d2ad', 0.2, 0.18, 0, 5), sph(0.12, '#e2d2ad', -0.2, 0.18, 0, 5));
  return g;
}

// ---------- Монгол Улсын газрын зураг (ойролцоо хил) ----------
export const MONGOLIA = [
  [87.8, 49.2], [90.0, 50.6], [92.0, 50.8], [94.5, 50.4], [97.5, 50.0], [98.5, 51.6], [101.5, 51.5],
  [103.0, 50.3], [106.5, 50.3], [108.0, 49.4], [110.5, 49.2], [113.0, 49.8], [116.0, 50.0], [117.4, 49.6],
  [116.0, 47.9], [118.0, 47.7], [119.9, 46.8], [119.0, 46.0], [116.0, 45.6], [113.5, 44.8], [111.5, 45.1],
  [110.0, 43.8], [107.0, 42.4], [105.0, 41.6], [100.0, 42.6], [96.4, 42.7], [95.3, 44.2], [92.5, 45.0],
  [90.9, 45.3], [90.6, 46.6], [89.5, 47.9], [88.0, 48.6],
];
export const geoToLocal = (lon, lat, s = 0.5) => [(lon - 103.8) * s, -(lat - 46.8) * s * 1.35];

export function mongoliaMap() {
  const shape = new THREE.Shape();
  MONGOLIA.forEach(([lon, lat], i) => {
    const [x, z] = geoToLocal(lon, lat);
    if (i === 0) shape.moveTo(x, -z); else shape.lineTo(x, -z);
  });
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.5, bevelEnabled: true, bevelSize: 0.15, bevelThickness: 0.15, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);
  const m = mesh(geo, '#7fb069');
  return m;
}
