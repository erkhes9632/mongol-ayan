// Улирал ба шөнийн нэмэлтүүд: гэрийн дулаан гэрэл, амьсгалын уур, улирлын тайз (хурга ишиг, цэцэг,
// Наадмын далбаа, өвсний овоо, нүүдлийн галуу), цаг/улирал бүрийн нууц ✦.
// Бүгд хөнгөн: цөөн mesh, нэг материал, хөдөлгөөн нь зөвхөн харагдаж байх үед.
import * as THREE from 'three';
import { M, VC, cyl, info, animal, part, roughen, withDetail, person, buuz } from './models/index.js';
import { smokeSprite, starSprite } from './sprites.js';
import { flagTexture } from './soyombo.js';
import { mergeRigid } from './merge.js';
import { rng } from '../noise.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Цагираг gradient-тай гэрлийн texture (нэмэлт холилтоор зурна)
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,.45)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}
const glowMaterial = (color) =>
  new THREE.SpriteMaterial({
    map: glowTexture(),
    color,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
    fog: false,
  });

/** Хаалганы гэрэл газарт тусах хавтгай (нэмэлт холилт) */
function spill(mat, w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.renderOrder = 2;
  return m;
}

/** Өвсний овоо: бөмбөгөр, ширхэгтэй хэлбэр */
function haystack(s = 1) {
  const pts = [];
  for (let k = 0; k <= 8; k++) {
    const u = k / 8;
    pts.push(new THREE.Vector2(Math.max(0.02, 1.05 * Math.sin((1 - u) * 1.45 + 0.12)) * (1 - u * 0.15), u * 1.7));
  }
  const g = part(new THREE.LatheGeometry(pts, 14), '#b59b5e');
  roughen(g, 0.07, 6, 3);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, VC(1));
  m.scale.setScalar(s);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/**
 * Цагаан сар (өвөл, 6-р өртөө). Хэрэглэгчийн өгсөн баримтаар:
 * ул боов сондгой давхар (5; ахмадынх 7/9), дээр нь цагаан идээ, ааруул; тавган дээр чанасан ууц; таваг бууз;
 * золгох — залуу нь ахмадынхаа гарыг доороос нь тосож барина, цэнхэр хадагтай.
 */
function tsagaanSar() {
  const g = new THREE.Group();
  const P = [];
  // Намхан ширээ (+x тал руу золгож буй хүмүүс)
  P.push(part(new THREE.BoxGeometry(1.5, 0.06, 0.9), '#7a3d2a', { pos: [0, 0.55, 0] }));
  P.push(part(new THREE.BoxGeometry(1.4, 0.1, 0.8), '#5a2c1f', { pos: [0, 0.48, 0] }));
  for (const [x, z] of [
    [-0.66, -0.36],
    [0.66, -0.36],
    [-0.66, 0.36],
    [0.66, 0.36],
  ])
    P.push(part(new THREE.BoxGeometry(0.08, 0.46, 0.08), '#4e2a1d', { pos: [x, 0.23, z] }));
  // Ул боов: 5 давхар, давхар бүр 3 урт боов, тавган дээр
  const ux = -0.3,
    uz = 0.02,
    top0 = 0.6;
  P.push(part(new THREE.CylinderGeometry(0.34, 0.3, 0.025, 28), '#e9e4da', { pos: [ux, top0, uz], scale: [1.25, 1, 1] }));
  const LAYERS = 5,
    H = 0.055;
  for (let l = 0; l < LAYERS; l++) {
    for (let k = -1; k <= 1; k++) {
      const geo = new THREE.CapsuleGeometry(0.045, 0.34, 3, 10);
      geo.rotateZ(Math.PI / 2);
      P.push(part(geo, l % 2 ? '#c89a5e' : '#d2a76a', { pos: [ux, top0 + 0.04 + l * H, uz + k * 0.095], scale: [1, 0.62, 1] }));
    }
  }
  const crown = top0 + 0.04 + LAYERS * H;
  // Дээр нь: ааруул (хатаасан аарц), цагаан идээ (өрөм)
  for (let k = 0; k < 7; k++)
    P.push(
      part(new THREE.BoxGeometry(0.05, 0.035, 0.05), '#efe7d2', {
        pos: [ux - 0.1 + (k % 4) * 0.065, crown + Math.floor(k / 4) * 0.035, uz - 0.05 + (k % 2) * 0.08],
        rot: [0, k * 0.7, 0],
      }),
    );
  P.push(part(new THREE.CylinderGeometry(0.07, 0.08, 0.03, 16), '#f6f1e4', { pos: [ux + 0.05, crown + 0.06, uz] }));
  // Ууц: зууван таваг дээр чанасан нуруу, сүүл (цайвар өөх)
  const ox = 0.38,
    oz = -0.12;
  P.push(part(new THREE.CylinderGeometry(0.3, 0.27, 0.025, 28), '#e9e4da', { pos: [ox, top0, oz], scale: [1.35, 1, 0.95] }));
  P.push(
    roughen(
      part(new THREE.SphereGeometry(0.2, 18, 12), '#b98f6c', { pos: [ox - 0.06, top0 + 0.08, oz], scale: [1.35, 0.55, 0.95] }),
      0.008,
      12,
      4,
    ),
  );
  P.push(
    roughen(
      part(new THREE.SphereGeometry(0.15, 16, 10), '#efe3cc', { pos: [ox + 0.18, top0 + 0.08, oz], scale: [1, 0.62, 1.1] }),
      0.006,
      10,
      6,
    ),
  );
  // Таваг бууз
  const bx = 0.4,
    bz = 0.25;
  P.push(part(new THREE.CylinderGeometry(0.2, 0.17, 0.035, 24), '#e9e4da', { pos: [bx, top0, bz] }));
  const tbl = new THREE.Mesh(mergeGeometries(P), VC(0.8));
  tbl.castShadow = tbl.receiveShadow = true;
  g.add(tbl);
  for (let k = 0; k < 5; k++) {
    const b = buuz();
    const a = (k / 4) * Math.PI * 2;
    b.scale.setScalar(0.32);
    b.position.set(bx + (k ? Math.cos(a) * 0.1 : 0), top0 + 0.02, bz + (k ? Math.sin(a) * 0.1 : 0));
    g.add(b);
  }
  // Золгох: ахмад (+x тийш харна) гараа дээрээс, залуу (−x тийш) доороос тосож барина
  const elder = person({ deel: '#5b3a52', belt: '#c49a3f', hat: 'loovuuz', pose: 'reachHigh' });
  elder.position.set(-0.45, 0, -0.95);
  const young = person({ deel: '#2f4f6e', belt: '#b8873a', hat: 'yuuden', pose: 'reachLow' });
  young.position.set(0.43, 0, -0.95);
  young.rotation.y = Math.PI;
  young.scale.setScalar(0.97);
  // Цэнхэр хадаг: залуугийн гар дээгүүр, хоёр үзүүр нь унжсан
  const khMat = new THREE.MeshStandardMaterial({ color: '#3d78c4', roughness: 0.55, side: THREE.DoubleSide });
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.4, 1, 1), khMat);
  strip.rotation.x = -Math.PI / 2;
  strip.position.set(0.43, 1.1, 0);
  young.add(strip);
  for (const sgn of [1, -1]) {
    const end = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.42), khMat);
    end.position.set(0.43, 0.89, sgn * 0.205);
    end.rotation.x = sgn * 0.12;
    young.add(end);
  }
  g.add(elder, young);
  return mergeRigid(g); // ~14 mesh → материал бүрт нэг draw call (утсанд хөнгөн)
}

/** Хөхүүр: айраг исгэдэг арьсан сав, бүлүүртэй */
function khokhuur(models) {
  const g = new THREE.Group();
  const bucket = models?.wooden_bucket_01?.parts;
  if (bucket) {
    // Сүүний модон хувин (Poly Haven, CC0)
    for (const p of bucket) {
      const m = new THREE.Mesh(p.geometry, p.material);
      m.position.set(0.75, 0, 0.25);
      m.rotation.y = 0.6;
      m.castShadow = true;
      g.add(m);
    }
  }
  const pts = [];
  for (let k = 0; k <= 10; k++) {
    const u = k / 10;
    pts.push(new THREE.Vector2(0.06 + 0.36 * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 0.8, u * 1.05));
  }
  const bag = new THREE.Mesh(roughen(part(new THREE.LatheGeometry(pts, 16), '#4a3122'), 0.02, 7, 5), VC(0.7));
  bag.geometry.computeVertexNormals();
  bag.castShadow = true;
  g.add(bag);
  g.add(cyl(0.02, 0.02, 1.1, M('#8a5a32'), 0.03, 1.25, 0, 8)); // бүлүүр
  g.add(cyl(0.09, 0.09, 0.02, M('#8a5a32'), 0.03, 0.75, 0, 12)); // бүлүүрийн тагш (доор нь)
  // Модон тавиур
  for (const [x, z] of [
    [-0.42, -0.3],
    [0.42, -0.3],
    [-0.42, 0.3],
    [0.42, 0.3],
  ])
    g.add(cyl(0.025, 0.025, 0.5, M('#6b4a30'), x, 0.25, z, 6));
  return g;
}

/** Хашаа: модон хүрээ (өвлийн хорио) */
function pen(r = 3.2) {
  const g = new THREE.Group();
  const wood = M('#6e5a44', { roughness: 0.95 });
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    if (i === 2) continue; // үүд
    g.add(cyl(0.05, 0.06, 1.2, wood, Math.cos(a) * r, 0.6, Math.sin(a) * r, 6));
    const a2 = ((i + 1) / N) * Math.PI * 2;
    for (const y of [0.45, 0.95]) {
      const x0 = Math.cos(a) * r,
        z0 = Math.sin(a) * r,
        x1 = Math.cos(a2) * r,
        z1 = Math.sin(a2) * r;
      const len = Math.hypot(x1 - x0, z1 - z0);
      const rail = cyl(0.035, 0.035, len, wood, (x0 + x1) / 2, y, (z0 + z1) / 2, 6);
      rail.rotation.set(0, -Math.atan2(z1 - z0, x1 - x0), Math.PI / 2);
      g.add(rail);
    }
  }
  return g;
}

/** Түүдэг гал: чулуун цагираг, түлээ, анивчих дөл */
function campfire(updaters, models) {
  const g = new THREE.Group();
  const pit = models?.stone_fire_pit?.parts;
  if (pit) {
    // Бодит фото-скан чулуун гал голомт (Poly Haven, CC0)
    for (const p of pit) {
      const m = new THREE.Mesh(p.geometry, p.material);
      m.scale.setScalar(0.95);
      m.castShadow = m.receiveShadow = true;
      g.add(m);
    }
  }
  const stone = M('#6a645c', { roughness: 0.95 });
  for (let i = 0; i < (pit ? 0 : 9); i++) {
    const a = (i / 9) * Math.PI * 2;
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 1), stone);
    s.position.set(Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62);
    s.scale.set(1.2, 0.7, 1);
    g.add(s);
  }
  const log = M('#3b2a1e', { roughness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const l = cyl(0.06, 0.07, 0.9, log, 0, 0.18, 0, 8);
    l.rotation.set(0.9, (i / 4) * Math.PI * 2, 0, 'YXZ');
    l.position.set(Math.cos((i / 4) * Math.PI * 2) * 0.18, 0.2, Math.sin((i / 4) * Math.PI * 2) * 0.18);
    g.add(l);
  }
  const flames = [];
  for (let i = 0; i < 4; i++) {
    const f = new THREE.Sprite(glowMaterial(i % 2 ? '#ffb35a' : '#ff7a2a'));
    f.material.opacity = 0.9;
    f.userData.dynamic = true;
    g.add(f);
    flames.push(f);
  }
  const light = spill(
    new THREE.MeshBasicMaterial({
      map: glowTexture(),
      color: '#ff9a4a',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.5,
      fog: false,
    }),
    5,
    5,
  );
  light.position.y = 0.04;
  light.userData.dynamic = true;
  g.add(light);
  updaters.push((dt, t) => {
    if (!g.parent?.visible) return;
    flames.forEach((f, i) => {
      const k = Math.sin(t * (9 + i * 2.3) + i) * 0.5 + Math.sin(t * 15.7 + i * 4) * 0.25;
      f.position.set(Math.sin(t * 3 + i) * 0.05, 0.42 + i * 0.12 + k * 0.05, Math.cos(t * 2.4 + i) * 0.05);
      f.scale.set(0.7 - i * 0.12 + k * 0.08, 1.0 - i * 0.12 + k * 0.15, 1);
    });
    light.material.opacity = 0.45 + Math.sin(t * 11) * 0.05 + Math.sin(t * 17.3) * 0.04;
  });
  return g;
}

/** Нүүдлийн галуу: V хэлбэрээр тэнгэрт нисэх 11 шувуу */
function geese(updaters) {
  const g = new THREE.Group();
  const shape = new THREE.BufferGeometry();
  // Бие + хоёр далавч (хавтгай), урд нь +x
  shape.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [0.45, 0, 0, -0.35, 0, 0.06, -0.35, 0, -0.06, 0.05, 0, 0, -0.15, 0, 0, -0.1, 0.05, 0.75, 0.05, 0, 0, -0.1, 0.05, -0.75, -0.15, 0, 0],
      3,
    ),
  );
  shape.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({ color: '#2a2a2e', side: THREE.DoubleSide });
  // Нэг InstancedMesh (1 draw call); далавч дэвэх нь instance бүрийн матриц
  const flock = new THREE.InstancedMesh(shape, mat, 11);
  flock.frustumCulled = false;
  g.add(flock);
  const birds = [];
  for (let i = 0; i < 11; i++) {
    const side = i === 0 ? 0 : i % 2 ? 1 : -1,
      rank = Math.ceil(i / 2);
    const b = new THREE.Object3D();
    b.position.set(-rank * 1.6, Math.sin(i) * 0.2, side * rank * 1.5);
    b.userData.phase = i * 0.7;
    birds.push(b);
  }
  g.scale.setScalar(1.6);
  updaters.push((dt, t) => {
    if (!g.parent?.visible) return;
    // Хойноос урагш (өмнө зүг рүү нүүнэ), удаан тойрог
    const a = (t * 0.006) % 1;
    g.position.set(-600 + a * 1200, 62 + Math.sin(t * 0.2) * 3, -60 + Math.sin(a * 6.28) * 50);
    g.rotation.y = -0.25;
    birds.forEach((b, i) => {
      b.rotation.x = Math.sin(t * 5 + b.userData.phase) * 0.35;
      b.updateMatrix();
      flock.setMatrixAt(i, b.matrix);
    });
    flock.instanceMatrix.needsUpdate = true;
  });
  return g;
}

/** Наадмын далбаа: shader-ээр намирна (CPU ачаалалгүй) */
function naadamFlags(updaters) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(1.8, 0.9, 12, 2);
  geo.translate(0.9, 0, 0);
  const uT = { value: 0 };
  const mat = new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.95 });
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uT = uT;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uT;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfloat ph = modelMatrix[3][0] * 0.7;\ntransformed.z += sin(position.x * 2.6 - uT * 4.5 + ph) * 0.13 * (position.x / 1.8);',
      );
  };
  mat.customProgramCacheKey = () => 'naadamFlag';
  const pole = M('#d9d4c8', { roughness: 0.6 });
  for (let i = 0; i < 7; i++) {
    const a = -0.9 + (i / 6) * 1.8;
    const x = Math.sin(a) * 9,
      z = -Math.cos(a) * 9 - 1;
    g.add(cyl(0.04, 0.05, 4.2, pole, x, 2.1, z, 8));
    const f = new THREE.Mesh(geo, mat);
    f.position.set(x + 0.04, 3.7, z);
    f.rotation.y = 0.3;
    f.castShadow = true;
    f.userData.dynamic = true;
    g.add(f);
  }
  updaters.push((dt, t) => {
    if (g.parent?.visible) uT.value = t;
  });
  return g;
}

/** Цэцэг: жижиг өнгөт бөөгнөрөл (InstancedMesh), өртөөнүүдийн эргэн тойронд */
function flowers(land, stationPos, count) {
  const petal = new THREE.CircleGeometry(0.055, 5);
  petal.rotateX(-Math.PI / 2);
  petal.translate(0, 0.22, 0);
  const stem = new THREE.PlaneGeometry(0.012, 0.22);
  stem.translate(0, 0.11, 0);
  const cols = (gg, c) => {
    const n = gg.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set(c, i * 3);
    gg.setAttribute('color', new THREE.BufferAttribute(a, 3));
    gg.deleteAttribute('uv');
    return gg;
  };
  const geo = new THREE.BufferGeometry();
  {
    const a = cols(petal, [1, 1, 1]),
      b = cols(stem, [0.25, 0.4, 0.18]);
    const pos = [...a.attributes.position.array, ...b.attributes.position.array];
    const nor = [...a.attributes.normal.array, ...b.attributes.normal.array.map((v, i) => (i % 3 === 1 ? 1 : 0))];
    const col = [...a.attributes.color.array, ...b.attributes.color.array];
    const off = a.attributes.position.count;
    const idx = [...a.index.array, ...[...b.index.array].map((v) => v + off)];
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
  }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  const m = new THREE.InstancedMesh(geo, mat, count);
  // Хөх ягаан (хонх цэцэг маягийн), шар, цагаан, улаан — бүдэг байгалийн өнгө
  const palette = ['#6d5fa8', '#7b6cb8', '#d8b84a', '#e9e4d6', '#b5523e', '#8f7fc4'].map((c) => new THREE.Color(c));
  const R = rng(91),
    d = new THREE.Object3D();
  let n = 0;
  for (let tries = 0; n < count && tries < count * 4; tries++) {
    const [sx, sz] = stationPos[Math.floor(R() * stationPos.length)];
    // Бөөгнөрөлөөр ургана
    const a = R() * Math.PI * 2,
      r = 7 + Math.sqrt(R()) * 30;
    const x = sx + Math.cos(a) * r,
      z = sz + Math.sin(a) * r + 6;
    if (land.splatAt(x, z)[3] > 0.35) continue;
    d.position.set(x, land.heightAt(x, z) - 0.02, z);
    d.rotation.set((R() - 0.5) * 0.3, R() * 6.28, (R() - 0.5) * 0.3);
    d.scale.setScalar(0.7 + R() * 0.6);
    d.updateMatrix();
    m.setMatrixAt(n, d.matrix);
    m.setColorAt(n, palette[Math.floor(R() * palette.length)]);
    n++;
  }
  m.count = n;
  m.computeBoundingSphere();
  m.receiveShadow = true;
  return m;
}

/**
 * Бүгдийг бүтээнэ. Буцаана: { groups: {spring, summer, autumn, winter, night}, secrets, setNight(k), smoke }
 * secrets — өртөөний групп дотор нэмэгдсэн нууц объектууд (userData.info, itemKey, star, when).
 */
export function buildSeasonal(scene, { land, stations, stationPos, tier, updaters, models }) {
  const groups = {};
  for (const k of ['spring', 'summer', 'autumn', 'winter', 'night']) {
    groups[k] = new THREE.Group();
    groups[k].name = 'env-' + k;
    groups[k].visible = false;
    scene.add(groups[k]);
  }
  const R = rng(55);

  // ---------- Шөнийн дулаан гэрэл: хаалга, тооно, газарт тусах гэрэл ----------
  const doorMat = glowMaterial('#ffb766');
  const toonoMat = glowMaterial('#ffcf8a');
  const spillMat = new THREE.MeshBasicMaterial({
    map: glowTexture(),
    color: '#ff9f55',
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
    fog: false,
  });
  const gers = [];
  scene.traverse((o) => {
    if (o.userData.ger) gers.push(o);
  });
  for (const gg of gers) {
    const { R: r, TOP } = gg.userData.ger;
    const door = new THREE.Sprite(doorMat);
    door.position.set(0, 0.75, r + 0.12);
    door.scale.set(1.5, 1.9, 1);
    const toono = new THREE.Sprite(toonoMat);
    toono.position.set(0, TOP + 0.25, 0);
    toono.scale.set(1.8, 1.2, 1);
    const sp = spill(spillMat, 2.6, 3.2);
    sp.position.set(0, 0.05, r + 1.5);
    for (const o of [door, toono, sp]) {
      o.userData.dynamic = true;
      o.userData.noPick = true;
      gg.add(o);
    }
  }

  // ---------- Өвлийн амьсгалын уур (хүмүүсийн дэргэд) ----------
  const people = [];
  scene.traverse((o) => {
    if (o.userData.person) people.push(o);
  });
  const breath = [];
  for (const p of people.slice(0, 24)) {
    const s = smokeSprite();
    s.material = s.material.clone();
    s.material.opacity = 0;
    s.userData.dynamic = true;
    s.userData.phase = R() * 6;
    p.add(s);
    breath.push(s);
  }
  let winterK = 0;
  updaters.push((dt, t) => {
    if (winterK < 0.01) {
      if (breath[0]?.material.opacity) breath.forEach((s) => (s.material.opacity = 0));
      return;
    }
    breath.forEach((s) => {
      const k = ((t + s.userData.phase) * 0.33) % 1; // ~3 секунд тутам нэг амьсгал
      s.position.set(0.22 + k * 0.35, 1.58 + k * 0.12, 0);
      s.scale.setScalar(0.08 + k * 0.32);
      s.material.opacity = Math.sin(Math.PI * Math.min(1, k * 1.6)) * 0.4 * winterK * (k < 0.6 ? 1 : 0);
    });
  });

  // ---------- Улирлын тайз ----------
  const gerSpots = gers.filter((g) => !g.parent?.userData?.items).map((g) => g.getWorldPosition(new THREE.Vector3()));
  const near = (p, dx, dz) => {
    const x = p.x + dx,
      z = p.z + dz;
    return new THREE.Vector3(x, land.heightAt(x, z), z);
  };
  withDetail(0.5, () => {
    // Хавар: хурга, ишиг (бага биетэй хонь, ямаа)
    for (const p of gerSpots) {
      for (let k = 0; k < 2; k++) {
        const a = animal(k ? 'goat' : 'sheep');
        a.scale.setScalar(0.5);
        a.position.copy(near(p, 6 + R() * 8, 3 + R() * 6));
        a.rotation.y = R() * 6.28;
        groups.spring.add(a);
      }
    }
    mergeRigid(groups.spring); // бүх хурга ишиг → цөөн draw call
    // Намар: өвсний овоо гэр бүрийн хажууд (бүгд нэг geometry)
    const stacks = [];
    for (const p of gerSpots) {
      for (let k = 0; k < 2; k++) {
        const h = haystack(0.8 + R() * 0.4);
        h.position.copy(near(p, -5 - k * 2.6, -3 + R() * 2));
        h.updateMatrix();
        stacks.push(h.geometry.clone().applyMatrix4(h.matrix));
      }
    }
    if (stacks.length) {
      const hm = new THREE.Mesh(mergeGeometries(stacks), VC(1));
      hm.castShadow = hm.receiveShadow = true;
      groups.autumn.add(hm);
    }
  });
  groups.autumn.add(geese(updaters));
  // Зун: цэцэг ба Наадмын далбаа (7-р өртөө)
  groups.summer.add(flowers(land, stationPos, Math.round(tier.grass / 6)));
  const nf = naadamFlags(updaters);
  nf.position.set(stationPos[6][0], -0.2, stationPos[6][1]);
  groups.summer.add(nf);

  // ---------- Нууц ✦: улирал, цаг бүрт нэг (дахин ирэх шалтгаан) ----------
  const secrets = [];
  const addSecret = (stationIdx, when, obj, pos, title, text, key = when) => {
    obj.position.set(...pos);
    info(obj, title, text);
    obj.userData.itemKey = 'env:' + key;
    obj.userData.when = when;
    const st = stations[stationIdx];
    st.add(obj);
    obj.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(obj);
    const star = starSprite();
    const top = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.max.y + 0.45, (bb.min.z + bb.max.z) / 2);
    obj.worldToLocal(top);
    star.position.copy(top);
    star.scale.setScalar(0.8);
    star.userData.base = 0.8;
    star.userData.baseY = top.y;
    star.userData.amp = 0.08;
    obj.add(star);
    obj.userData.star = star;
    obj.visible = false;
    secrets.push(obj);
  };
  {
    const lamb = new THREE.Group();
    const mother = animal('sheep');
    const baby = animal('sheep');
    baby.scale.setScalar(0.5);
    baby.position.set(0.9, 0, 0.5);
    lamb.add(mother, baby);
    addSecret(4, 'spring', mergeRigid(lamb), [3, 0.2, 3], 'season.springTheSeasonOfNewborn', 'season.inSpringHerdersWelcomeAnd');
  }
  addSecret(5, 'summer', khokhuur(models), [-3, 0.2, -4.5], 'season.summerTimeToFermentAirag', 'season.inSummerMaresAreMilked');
  {
    const hs = new THREE.Group();
    hs.add(haystack(0.9));
    const h2 = haystack(0.65);
    h2.position.set(1.3, 0, 0.5);
    hs.add(h2);
    addSecret(2, 'autumn', hs, [-3.2, 0.2, 4.5], 'season.autumnPreparingHay', 'season.inAutumnHerdersPrepareHay');
  }
  addSecret(4, 'winter', pen(1.4), [-3.6, 0.2, 0.5], 'season.winterTheNineNines', 'season.fromTheWinterSolstice22');
  addSecret(5, 'winter', tsagaanSar(), [-4.3, 0.2, -3.4], 'ui.tsagaanSar', 'season.atTsagaanSarInThe', 'tsagaansar');
  addSecret(1, 'night', campfire(updaters, models), [2, 0.2, 3.5], 'season.theNightSky', 'season.mongoliansCallTheMilkyWay');

  return {
    groups,
    secrets,
    /** Шөнийн хэмжээ 0–1: гэрийн гэрэл асна */
    setNight(k) {
      doorMat.opacity = k * 0.85;
      toonoMat.opacity = k * 0.35;
      spillMat.opacity = k * 0.42;
    },
    setWinter(k) {
      winterK = k;
    },
  };
}
