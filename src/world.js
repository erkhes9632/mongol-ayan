import * as THREE from 'three';
import { M, mesh, box, cyl, sph, cone, info, animal, person, ger, urts, cart, morinKhuur, drum, yatga, bowl, buuz, shagai, mongoliaMap, geoToLocal } from './models.js';
import { soyomboTexture, flagTexture } from './soyombo.js';
import * as sfx from './audio.js';
import { labelSprite, starSprite, textSprite, sunSprite, cloudSprite } from './sprites.js';
import { stations as CONTENT } from './content.js';
import { mergeRigid } from './merge.js';

// Өртөөнүүдийн байрлал (x, z) — зам эдгээрийг дайрч өнгөрнө
export const STATION_POS = [
  [-180, 0], [-140, -20], [-100, -6], [-60, -28], [-20, -10],
  [20, -32], [60, -12], [100, -34], [140, -14], [180, -30],
];

// Камерын өнцөг (өртөөнөөс харьцангуй)
export const CAMERA = {
  default: { off: [0, 8, 17], look: [0, 2, 0] },
  ethnic: { off: [0, 15, 13], look: [0, 0.5, 0.5] },
  food: { off: [0, 7, 11], look: [0, 1.2, 0] },
};

export const updaters = [];

// ------------------------------------------------------------
// Main thread-ийг удаан түгжихгүйн тулд хэсэг хэсгээр нь бүтээж, хооронд нь хөтөчид амсхийх боломж өгнө
const yieldTask = () => new Promise((r) => (globalThis.scheduler?.yield ? scheduler.yield().then(r) : setTimeout(r, 0)));

const MONGOL_FONT = '"Noto Sans Mongolian"';
let mongolFontReady = false;
async function loadMongolFont() {
  try {
    const t = new Promise((r) => setTimeout(() => r([]), 4000));
    const faces = await Promise.race([document.fonts.load(`64px ${MONGOL_FONT}`, 'ᠮᠣᠩᠭᠣᠯ'), t]);
    mongolFontReady = faces.length > 0;
  } catch { mongolFontReady = false; }
}

export async function buildWorld(scene, ui) {
  const fontP = loadMongolFont();
  // Тэнгэр, манан
  scene.background = new THREE.Color('#cfe8f3');
  scene.fog = new THREE.Fog('#cfe8f3', 150, 560);
  // Тэнгэрийн бөмбөрцөг (доороосоо цайвар, дээрээ хөх)
  const skyGeo = new THREE.SphereGeometry(700, 24, 12);
  const sc = [];
  const top = new THREE.Color('#5aa8e0'), hor = new THREE.Color('#d6ecf5');
  for (let i = 0; i < skyGeo.attributes.position.count; i++) {
    const y = skyGeo.attributes.position.getY(i) / 700;
    const c = hor.clone().lerp(top, Math.max(0, Math.min(1, y * 2.2)));
    sc.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(sc, 3));
  scene.add(new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })));
  const sunDisc = sunSprite();
  sunDisc.position.set(40, 60, 30).normalize().multiplyScalar(600);
  sunDisc.scale.setScalar(140);
  scene.add(sunDisc);

  const hemi = new THREE.HemisphereLight('#dff3ff', '#8a7a4a', 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff3d6', 2.2);
  sun.position.set(40, 60, 30);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 150 });
  scene.add(sun, sun.target);

  // Зам
  const pathCurve = new THREE.CatmullRomCurve3(STATION_POS.map(([x, z]) => new THREE.Vector3(x, 0, z + 9)));
  // Зам болон өртөөний цэгүүдийг x-ээр эрэмбэлж, зөвхөн x±CAP доторхыг шалгана.
  // (Өмнө нь газрын оройн цэг бүрт бүх 300 цэгийг давтдаг байсан.)
  // CAP-аас хол цэгийн бодит зай хэрэггүй: heightAt 45-аас цааш ханадаг.
  const CAP = 46;
  const pts = [...pathCurve.getPoints(300), ...STATION_POS.map(([x, z]) => ({ x, z }))].sort((a, b) => a.x - b.x);
  const px = Float32Array.from(pts, (p) => p.x), pz = Float32Array.from(pts, (p) => p.z);
  const lowerBound = (v) => { let lo = 0, hi = px.length; while (lo < hi) { const m = (lo + hi) >> 1; if (px[m] < v) lo = m + 1; else hi = m; } return lo; };
  const distToPath = (x, z) => {
    let d = CAP * CAP;
    for (let i = lowerBound(x - CAP); i < px.length && px[i] <= x + CAP; i++) {
      const dx = px[i] - x, dz = pz[i] - z, q = dx * dx + dz * dz;
      if (q < d) d = q;
    }
    return Math.sqrt(d);
  };

  const heightAt = (x, z) => {
    const f = THREE.MathUtils.smoothstep(distToPath(x, z), 14, 45);
    let h = (Math.sin(x * 0.045) * Math.cos(z * 0.06) * 4 + Math.sin(x * 0.12 + z * 0.09) * 1.2) * f;
    h += Math.max(0, -z - 70) * 0.18 * f; // хойд талдаа уулархаг
    return h;
  };

  // Газрын гадаргуу
  const W = 640, D = 420;
  const geo = new THREE.PlaneGeometry(W, D, 160, 105);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = [];
  const cA = new THREE.Color('#8fbf5a'), cB = new THREE.Color('#b8c46a'), cC = new THREE.Color('#c9b27a');
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i) - 15;
    const h = heightAt(x, z);
    pos.setY(i, h);
    pos.setZ(i, z);
    const n = (Math.sin(x * 0.3) * Math.cos(z * 0.27) + 1) / 2;
    tmp.copy(cA).lerp(cB, n * 0.7);
    if (h > 8) tmp.lerp(cC, Math.min(1, (h - 8) / 10));
    colors.push(tmp.r, tmp.g, tmp.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }));
  ground.receiveShadow = true;
  scene.add(ground);

  await yieldTask();
  // Шороон зам
  const tube = new THREE.Mesh(new THREE.TubeGeometry(pathCurve, 300, 1.4, 6, false), M('#cdb486'));
  tube.scale.y = 0.04;
  tube.receiveShadow = true;
  scene.add(tube);

  // Алсын уулс: олон давхар зөөлөн нуруу. Холын давхар цайвар, хөхөвтөр (агаарын гүн)
  scene.add(ridges());
  // Газрын захаас уулс хүртэлх зай — манантай алсын тал
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1300, 1, 1), new THREE.MeshStandardMaterial({ color: '#a7bd6c', roughness: 1 }));
  outer.rotation.x = -Math.PI / 2;
  outer.position.set(0, -0.6, -20);
  outer.receiveShadow = true;
  scene.add(outer);

  // Үүл: зөөлөн ирмэгтэй billboard
  const clouds = new THREE.Group();
  for (let i = 0; i < 18; i++) {
    const c = cloudSprite(i % 3);
    const w = 38 + Math.random() * 34;
    c.scale.set(w, w * 0.42, 1);
    c.position.set(-260 + Math.random() * 520, 48 + Math.random() * 22, -170 + Math.random() * 200);
    clouds.add(c);
  }
  scene.add(clouds);
  updaters.push((dt) => clouds.children.forEach((c) => { c.position.x += dt * 2; if (c.position.x > 280) c.position.x = -280; }));

  // Өвс, чулуу, овоо (чимэглэл)
  const tuftGeo = new THREE.ConeGeometry(0.25, 0.8, 4);
  const tufts = new THREE.InstancedMesh(tuftGeo, M('#6f9f3c'), 900);
  const dummy = new THREE.Object3D();
  let n = 0;
  while (n < 900) {
    const x = -300 + Math.random() * 600, z = -170 + Math.random() * 320;
    if (distToPath(x, z) < 12) continue;
    dummy.position.set(x, heightAt(x, z) + 0.2, z);
    dummy.rotation.y = Math.random() * 3;
    dummy.scale.setScalar(0.6 + Math.random());
    dummy.updateMatrix();
    tufts.setMatrixAt(n++, dummy.matrix);
  }
  scene.add(tufts);

  await yieldTask();
  // Алсын гэрүүд
  for (const [x, z] of [[-160, -60], [-30, -70], [80, -75], [200, 10], [-210, 30], [120, 30]]) {
    const gg = ger(0.9);
    gg.position.set(x, 0, z);
    gg.rotation.y = Math.random() * 6;
    addSmoke(gg, 0.25, 3.7, 0);
    scene.add(mergeRigid(gg));
  }

  // Тэнгэрт эргэлдэх бүргэдүүд
  for (let i = 0; i < 6; i++) {
    const b = bird();
    const cx = -160 + i * 65, cz = -20 + Math.sin(i * 2) * 20, r = 14 + (i % 3) * 6, h = 24 + (i % 2) * 8, sp = 0.25 + (i % 3) * 0.05;
    scene.add(b);
    updaters.push((dt, t) => {
      const a = t * sp + i * 1.7;
      b.position.set(cx + Math.cos(a) * r, h + Math.sin(t * 0.7 + i) * 1.5, cz + Math.sin(a) * r);
      b.rotation.set(-0.3, -a - Math.PI / 2, 0, 'YXZ');
      const flap = Math.sin(t * 2 + i) > 0.6 ? Math.sin(t * 14) * 0.5 : 0.08;
      b.userData.l.rotation.x = flap; b.userData.r.rotation.x = -flap;
    });
  }

  // ---------- 10 өртөө ----------
  const builders = [stSymbols, stMusic, stHome, stClothes, stAnimals, stFood, stNaadam, stEthnic, stGames, stHistory];
  await fontP;
  const stations = [];
  for (let i = 0; i < builders.length; i++) {
    await yieldTask();
    const fn = builders[i];
    const g = new THREE.Group();
    const [x, z] = STATION_POS[i];
    g.position.set(x, 0, z);
    // Өртөөний дугуй тавцан
    const base = cyl(9, 9.3, 0.3, '#d8c79f', 0, 0.16, 0, 28);
    g.add(base);
    g.add(cyl(9.5, 9.6, 0.24, '#2a5fa8', 0, 0.1, 0, 28));
    fn(g, ui);

    // Дээгүүр хөвөх нэрийн шошго (дарвал тэр өртөө рүү нисна)
    const label = labelSprite(i + 1, CONTENT[i].title);
    label.position.set(0, 12, 0);
    label.userData.goto = i;
    g.add(label);
    g.userData.label = label;

    // Дарж болох объект бүрийн дээр алтан од — нээлт
    g.updateMatrixWorld(true);
    const items = g.children.filter((o) => o.userData.info);
    items.forEach((o, k) => {
      const box = new THREE.Box3().setFromObject(o);
      const top = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y + 0.8, (box.min.z + box.max.z) / 2);
      o.worldToLocal(top);
      const ws = o.getWorldScale(new THREE.Vector3()).x;
      const star = starSprite();
      star.position.copy(top);
      star.scale.setScalar(1.1 / ws);
      star.userData.baseY = top.y;
      star.userData.amp = 0.18 / ws;
      o.add(star);
      o.userData.itemKey = `${i}:${k}`;
      o.userData.star = star;
    });
    g.userData.items = items;
    if (i === 2) addSmoke(items[0], 0.25, 3.7, 0);
    // Хөдөлгөөнгүй хэсгүүдийг нийлүүлнэ (дарж болох объект бүр тусдаа үлдэнэ)
    mergeRigid(g);
    scene.add(g);
    stations.push(g);
  }

  // Одыг бүжиглүүлэх
  updaters.push((dt, t) => {
    stations.forEach((g) => g.userData.items.forEach((o, k) => {
      const s = o.userData.star;
      if (!s.visible) return;
      s.position.y = s.userData.baseY + Math.sin(t * 3 + k) * s.userData.amp;
      s.material.rotation = Math.sin(t * 2 + k) * 0.3;
    }));
  });

  return { stations, sun, ground, clouds };
}

// ------------------------------------------------------------
function addSmoke(parent, x, y, z) {
  const mat = new THREE.MeshStandardMaterial({ color: '#e8e8e8', transparent: true, opacity: 0.55, flatShading: true });
  const puffs = [];
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), mat);
    parent.add(p);
    puffs.push(p);
  }
  updaters.push((dt, t) => puffs.forEach((p, i) => {
    const k = (t * 0.35 + i / 5) % 1;
    p.position.set(x + Math.sin(k * 4 + i) * 0.3 + k * 0.8, y + k * 3.2, z);
    p.scale.setScalar(0.5 + k * 1.6);
  }));
}

// Олон давхар уулын нуруу — нэг mesh, vertex өнгөтэй, гэрэлгүй (зөөлөн харагдана)
function ridges() {
  const haze = new THREE.Color('#cfe8f3');
  const snow = new THREE.Color('#f4f7fb');
  const layers = [
    { R: 300, h: 10, amp: 16, col: '#7d9468', haze: 0.18, seed: 1.3 },
    { R: 370, h: 26, amp: 26, col: '#6f84a2', haze: 0.32, seed: 2.7 },
    { R: 450, h: 44, amp: 40, col: '#8396b3', haze: 0.5, seed: 4.1, snow: 70 },
    { R: 560, h: 70, amp: 58, col: '#a2b2c9', haze: 0.66, seed: 5.9, snow: 104 },
  ];
  const N = 320;
  const pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (const L of layers) {
    const start = pos.length / 3;
    const base = new THREE.Color(L.col);
    for (let j = 0; j <= N; j++) {
      const a = (j / N) * Math.PI * 2;
      const n = 0.5 + 0.26 * Math.sin(3 * a + L.seed) + 0.13 * Math.sin(7 * a + L.seed * 2.1)
        + 0.07 * Math.sin(13 * a + L.seed * 3.3) + 0.035 * Math.sin(29 * a + L.seed);
      const north = 1 + 0.55 * Math.max(0, -Math.sin(a)); // хойд зүгт өндөр
      const ht = (L.h + L.amp * n) * north;
      const x = Math.cos(a) * L.R * 1.35, z = Math.sin(a) * L.R - 20;
      // 3 мөр: суурь (манантай), дунд, орой
      pos.push(x, -3, z, x, ht * 0.55, z, x, ht, z);
      c.copy(base).lerp(haze, Math.min(1, L.haze + 0.45)); col.push(c.r, c.g, c.b);
      c.copy(base).lerp(haze, L.haze + 0.12); col.push(c.r, c.g, c.b);
      c.copy(base).lerp(haze, L.haze);
      if (L.snow && ht > L.snow) c.lerp(snow, Math.min(0.85, (ht - L.snow) / 30)).lerp(haze, L.haze * 0.4);
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < N; j++) {
      const k = start + j * 3, k2 = k + 3;
      idx.push(k, k2, k + 1, k2, k2 + 1, k + 1, k + 1, k2 + 1, k + 2, k2 + 1, k2 + 2, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, fog: false }));
}

function bird() {
  const b = new THREE.Group();
  const body = cone(0.25, 1.4, '#3a2a1e', 0, 0, 0, 5);
  body.rotation.z = -Math.PI / 2;
  b.add(body);
  b.add(sph(0.2, '#e8dcc0', 0.75, 0.05, 0, 5));
  const mk = (s) => {
    const piv = new THREE.Group();
    piv.userData.dynamic = true;
    const w = box(0.7, 0.06, 1.8, '#4a3626', 0, 0, s * 0.9);
    piv.add(w);
    b.add(piv);
    return piv;
  };
  b.userData.l = mk(1);
  b.userData.r = mk(-1);
  return mergeRigid(b);
}


// ============================================================
// 1. Төрийн бэлгэ тэмдэг
function stSymbols(g) {
  // Далбаа
  g.add(cyl(0.12, 0.15, 9, '#ddd', -4, 4.6, -2, 8));
  g.add(sph(0.3, '#f2c12e', -4, 9.2, -2, 8));
  const flagGeo = new THREE.PlaneGeometry(5, 2.5, 20, 8);
  flagGeo.translate(2.5, 0, 0);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.9 }));
  flag.position.set(-3.9, 7.6, -2);
  flag.castShadow = true;
  g.add(flag);
  info(flag, 'Төрийн далбаа', 'Улаан, хөх, улаан. Ишний талын улаан дээр алтан шар Соёмбо.');
  const base = flagGeo.attributes.position.array.slice();
  updaters.push((dt, t) => {
    const p = flagGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3];
      p.setZ(i, Math.sin(x * 1.4 - t * 4) * 0.25 * (x / 5));
    }
    p.needsUpdate = true;
    flagGeo.computeVertexNormals();
  });

  // Алтан Соёмбо (эргэдэг)
  const tex = soyomboTexture('#ffffff');
  const soy = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 4.2), new THREE.MeshStandardMaterial({
    color: '#f5c518', alphaMap: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 0.7, roughness: 0.3, emissive: '#6b4c00',
  }));
  soy.position.set(3, 5, -1);
  soy.castShadow = true;
  g.add(soy);
  g.add(cyl(1.2, 1.5, 2.5, '#e9e4d8', 3, 1.4, -1, 8));
  info(soy, 'Соёмбо', 'Өндөр гэгээн Занабазар 1686 онд зохиосон. Тусгаар тогтнол, эрх чөлөөний бэлгэдэл.');
  updaters.push((dt) => { soy.rotation.y += dt * 0.8; });

  // Төрийн сүлд: хөх дугуй + цагаан бадамлянхуа
  const emblem = new THREE.Group();
  emblem.position.set(0, 0, 4);
  const disc = cyl(1.3, 1.3, 0.2, '#1c4f9c', 0, 2.6, 0, 24);
  disc.rotation.x = Math.PI / 2;
  emblem.add(disc);
  const emb = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.1), new THREE.MeshStandardMaterial({ map: soyomboTexture(), transparent: true, alphaTest: 0.4 }));
  emb.position.set(0, 2.6, 0.12);
  emblem.add(emb);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI - Math.PI;
    const petal = sph(0.35, '#ffffff', Math.cos(a) * 1.1, 1.25 + Math.sin(a) * 0.1, 0.1, 6);
    petal.scale.set(0.7, 1.3, 0.5);
    petal.rotation.z = a + Math.PI / 2;
    emblem.add(petal);
  }
  emblem.add(cyl(0.6, 0.8, 1.0, '#e9e4d8', 0, 0.6, 0, 8));
  info(emblem, 'Төрийн сүлд', 'Ариун цагаан бадамлянхуа дээр залрах, мөнх хөх дэвсгэртэй Алтан соёмбо, хийморийн хүлэг.');
  g.add(emblem);
}

// 2. Хөгжим
function stMusic(g) {
  g.add(cyl(4.5, 4.8, 0.6, '#9b3b26', 0, 0.5, -1.5, 24));
  const k = morinKhuur();
  k.position.set(0, 0.8, -1.5);
  k.scale.setScalar(1.8);
  info(k, 'Морин хуур', 'Хамгийн эрхэм уламжлалт хөгжим. Аялгуу эгшиглэж байна…', () => {
    sfx.playMorinKhuur();
    k.userData.playUntil = performance.now() + 6500;
  });
  updaters.push((dt, t) => {
    k.rotation.z = (k.userData.playUntil || 0) > performance.now() ? Math.sin(t * 6) * 0.04 : 0;
  });
  g.add(k);

  const d = drum();
  d.position.set(-4.5, 2.2, 1);
  d.rotation.y = 0.6;
  info(d, 'Хэнгэрэг', 'Арьсан нүүртэй цохиурт хөгжим. Бум! Бум!', () => {
    sfx.playDrum();
    d.userData.hit = 0.4;
  });
  updaters.push((dt) => {
    if (d.userData.hit > 0) { d.userData.hit -= dt; d.scale.setScalar(1 + Math.sin(d.userData.hit * 40) * 0.04); }
  });
  g.add(d);

  const y = yatga();
  y.position.set(4.5, 0.2, 1.5);
  y.rotation.y = -0.5;
  info(y, 'Ятга', 'Олон утастай, хуруугаар чимхэж тоглодог чавхдаст хөгжим.', () => sfx.playYatga());
  g.add(y);

  // Хөөмийч, уртын дуучин
  const p = person({ deel: '#7a1f2b', hat: 'loovuuz' });
  p.position.set(2.2, 0.8, -1);
  p.rotation.y = -0.4;
  info(p, 'Хөөмий ба уртын дуу', 'Хөөмий — нэг хүн зэрэг олон өнгөөр дуулах урлаг. Уртын дуу — уудам тал нутгийн аялгуу.');
  g.add(p);
  const dancer = person({ deel: '#1f7a5a', hat: 'yuuden' });
  dancer.position.set(-2.3, 0.8, -1.2);
  info(dancer, 'Бий биелгээ', 'Монгол ардын уламжлалт бүжиг.');
  updaters.push((dt, t) => { dancer.rotation.y = Math.sin(t * 2) * 0.6; dancer.position.y = 0.8 + Math.abs(Math.sin(t * 4)) * 0.12; });
  g.add(dancer);
}

// 3. Гэр орон
function stHome(g) {
  const gg = ger(1.1);
  gg.position.set(-2.5, 0.2, -1.5);
  gg.rotation.y = 0.4;
  info(gg, 'Монгол гэр', 'Нүүдлийн амьдралд зохицсон, дугуй хэлбэртэй, 1–2 цагт буулгаж, бариж болдог орон сууц.');
  g.add(gg);
  const u = urts();
  u.position.set(4.5, 0.2, -3);
  info(u, 'Урц', 'Цаатан ард түмний мод, арьс, брезентээр барьдаг шовгор орон сууц.');
  g.add(u);
  const c = cart();
  c.position.set(2.0, 0.2, 4);
  c.rotation.y = -0.2;
  info(c, 'Үхэр тэрэг', 'Нүүдэл суудалд ачаа тээдэг уламжлалт тээвэр.');
  g.add(c);
  const ox = animal('cow');
  ox.position.set(5.6, 0.2, 3.3);
  ox.rotation.y = -0.2;
  info(ox, 'Тэрэгний үхэр', 'Хүчтэй, тэсвэртэй — ачаа чирэхэд тохиромжтой.');
  g.add(ox);
  const cam = animal('camel');
  cam.position.set(-5.5, 0.2, 4);
  cam.rotation.y = 0.8;
  cam.add(box(0.9, 0.4, 1.0, '#b23a2a', 0, 2.55, 0));
  info(cam, 'Тэмээн жин', 'Тэмээгээр ачаа тээвэрлэх уламжлалт аян жин.');
  g.add(cam);
  const dog = animal('dog');
  dog.position.set(0.5, 0.2, 1.8);
  dog.rotation.y = 1.2;
  info(dog, 'Монгол банхар', 'Гэр, малаа манадаг үнэнч хоточ нохой.');
  g.add(dog);
}

// 4. Хувцас
function stClothes(g) {
  const people = [
    { deel: '#1f5fa8', belt: '#f2b632', hat: 'loovuuz', name: 'Халх дээл' },
    { deel: '#c0392b', belt: '#2e8b57', hat: 'janjin', name: 'Жанжин малгайтай' },
    { deel: '#6a3d9a', belt: '#f2b632', hat: 'yuuden', name: 'Юүдэн малгайтай' },
    { deel: '#1e8a6a', belt: '#e86a33', hat: 'loovuuz', name: 'Ойрад дээл' },
  ];
  const palette = ['#1f5fa8', '#c0392b', '#6a3d9a', '#1e8a6a', '#e0a526', '#d35d8c', '#2b2b2b', '#4ab3d6'];
  people.forEach((cfg, i) => {
    const p = person(cfg);
    p.position.set(-4.5 + i * 3, 0.2, -1 + (i % 2) * 1.2);
    p.rotation.y = 0.3 - i * 0.15;
    p.scale.setScalar(1.4);
    let ci = palette.indexOf(cfg.deel);
    info(p, cfg.name, 'Дээлийн өнгө солигдлоо! Ястан бүр өвөрмөц хийц, хээтэй дээлтэй.', () => {
      ci = (ci + 1) % palette.length;
      const mat = M(palette[ci]);
      p.traverse((o) => { if (o.name === 'deel') o.material = mat; });
      sfx.playClick();
      p.userData.spin = 1;
    });
    updaters.push((dt) => { if (p.userData.spin > 0) { p.userData.spin -= dt; p.rotation.y += dt * 6; } });
    g.add(p);
  });
  // Хэрэглэлийн ширээ
  g.add(box(3, 0.9, 1.2, '#8b5a2b', 0, 0.65, 5));
  const snuff = sph(0.22, '#3aa17a', -0.8, 1.3, 5, 8);
  snuff.scale.y = 1.3;
  info(snuff, 'Хөөрөг', 'Ихэвчлэн чулуун; даалинд хийж авч явдаг. Мэндлэх ёсонд хэрэглэдэг.');
  const knife = box(0.9, 0.1, 0.15, '#c0c0c0', 0.5, 1.15, 5);
  info(knife, 'Хэт хутга', 'Бүсэнд зүүдэг хутга, хавчаар, хэт.');
  const belt = mesh(new THREE.TorusGeometry(0.35, 0.06, 6, 16), '#f2b632', -0.1, 1.14, 5);
  belt.rotation.x = Math.PI / 2;
  info(belt, 'Бүс', 'Хээтэй, мөнгөн тоногтой дээлний бүс.');
  g.add(snuff, knife, belt);
}

// 5. Мал амьтан
function stAnimals(g) {
  const list = [
    ['horse', 'Адуу (морь)', 'Монголчуудын хамгийн ойрын нөхөр. Таван хошуу малын нэг.', -5, -2, 0.3],
    ['cow', 'Үхэр (сарлаг)', 'Сарлаг, хайнаг үхэрт багтана.', -1.5, -4, 0.8],
    ['camel', 'Тэмээ', 'Хоёр бөхт тэмээ — говийн хөлөг онгоц.', 3.5, -3.5, -0.4],
    ['sheep', 'Хонь', 'Ноос, мах, сүү өгдөг.', -3, 2.5, 1.4],
    ['sheep', 'Хонь', 'Ноос, мах, сүү өгдөг.', -1.8, 3.6, 2.0],
    ['goat', 'Ямаа', 'Ноолуураараа дэлхийд алдартай.', 0.5, 2, 2.6],
    ['deer', 'Цаа буга', 'Цаатан ардын амьжиргааны гол эх үүсвэр.', 5.5, 2, -2.4],
    ['takhi', 'Тахь', 'Дэлхийд ховордсон зэрлэг адуу. Хустайн нуруу, Тахийн тал, Хомын талд амьдардаг.', 2.5, 5, 3.3],
  ];
  list.forEach(([type, name, text, x, z, ry], i) => {
    const a = animal(type);
    a.position.set(x, 0.2, z);
    a.rotation.y = ry;
    info(a, name, text, () => { a.userData.jump = 0.5; sfx.playClick(); });
    updaters.push((dt, t) => {
      if (a.userData.jump > 0) { a.userData.jump -= dt; a.position.y = 0.2 + Math.sin((0.5 - a.userData.jump) * Math.PI * 2) * 0.8; }
      else a.position.y = 0.2;
      const neck = a.children.find((c) => c.isGroup);
      if (neck) neck.rotation.x = Math.sin(t * 1.5 + i) * 0.08;
    });
    g.add(a);
  });
}

// 6. Хоол
function stFood(g) {
  g.add(cyl(3.2, 3.2, 0.25, '#b8642c', 0, 1.2, 0, 24));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    g.add(cyl(0.12, 0.15, 1.0, '#8b4a1c', Math.cos(a) * 2.4, 0.6, Math.sin(a) * 2.4, 6));
  }
  // Таваг бууз
  const plate = cyl(1.0, 0.9, 0.08, '#ffffff', -1.2, 1.37, 0.2, 18);
  g.add(plate);
  const bz = new THREE.Group();
  for (let i = 0; i < 7; i++) {
    const b = buuz();
    const a = (i / 6) * Math.PI * 2;
    b.position.set(-1.2 + (i ? Math.cos(a) * 0.55 : 0), 1.42, 0.2 + (i ? Math.sin(a) * 0.55 : 0));
    bz.add(b);
  }
  info(bz, 'Бууз', 'Цагаан сараар хамгийн их хийдэг махан хоол. Хуушуур, банш, цуйван ч бас бий.');
  g.add(bz);
  // Айраг
  const airag = bowl('#f5f1e6', '#fbf8ee');
  airag.position.set(1.3, 1.32, -0.8);
  info(airag, 'Айраг', 'Гүүний сүүгээр исгэдэг зуны ундаа.');
  g.add(airag);
  // Сүүтэй цай
  const tea = bowl('#f5f1e6', '#d9b98a');
  tea.position.set(1.5, 1.32, 0.6);
  info(tea, 'Сүүтэй цай', 'Монгол айл бүр зочноо сүүтэй цайгаар дайлдаг.');
  g.add(tea);
  // Ааруул
  const aaruul = new THREE.Group();
  for (let i = 0; i < 9; i++) aaruul.add(box(0.22, 0.16, 0.22, '#f0e6c4', 0.1 + (i % 3) * 0.28, 1.43 + Math.floor(i / 3) * 0.01, 1.4 + Math.floor(i / 3) * 0.28));
  info(aaruul, 'Ааруул', 'Хатаасан аарц — цагаан идээний нэг. Өрөм, шар тос, ээзгий, бяслаг ч бий.');
  g.add(aaruul);
  // Боорцог
  const bo = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const b = box(0.45, 0.12, 0.2, '#d49a4a', -0.2 + Math.sin(i) * 0.35, 1.4 + i * 0.07, -1.5 + Math.cos(i) * 0.2);
    b.rotation.y = i * 0.7;
    bo.add(b);
  }
  info(bo, 'Боорцог', 'Гурилаар хийж тосонд шарсан боов. Хэвийн боов, гамбир ч бий.');
  g.add(bo);
  // Хорхог тогоо
  const pot = new THREE.Group();
  pot.add(cyl(0.9, 0.7, 1.2, '#9aa0a6', 0, 0.8, 0, 14));
  pot.add(cyl(0.3, 0.3, 0.2, '#555', 0, 1.5, 0, 8));
  pot.position.set(5.2, 0, -2.5);
  info(pot, 'Хорхог', 'Ган саванд халуун чулуугаар болгодог мах. Боодог — ямаа, тарвагыг арьсан дотор нь болгох.');
  const steam = new THREE.Group();
  for (let i = 0; i < 3; i++) steam.add(sph(0.25, M('#ffffff', { transparent: true, opacity: 0.6 }), 0, 1.8 + i * 0.5, 0, 6));
  pot.add(steam);
  updaters.push((dt, t) => steam.children.forEach((s, i) => { s.position.y = 1.8 + ((t * 0.6 + i * 0.5) % 1.5); s.scale.setScalar(0.6 + ((t * 0.6 + i * 0.5) % 1.5) * 0.5); }));
  g.add(pot);
}

// 7. Наадам
function stNaadam(g) {
  // Тойрог зам ба уралдаж буй морьд
  const track = mesh(new THREE.TorusGeometry(6.5, 0.35, 4, 40), '#c7a878', 0, 0.2, 0);
  track.rotation.x = Math.PI / 2;
  track.scale.z = 0.2;
  g.add(track);
  const riders = [];
  for (let i = 0; i < 3; i++) {
    const h = animal('horse');
    h.scale.setScalar(0.7);
    const kid = person({ deel: ['#e63946', '#2a9d8f', '#f4a261'][i], hat: 'yuuden' });
    kid.scale.setScalar(0.5);
    kid.position.set(0, 1.3, 0);
    h.add(kid);
    info(h, 'Хурдан морины уралдаан', 'Хүүхэд унаачид хэдэн арван км уралддаг. Түрүүлсэн морийг «айргийн тэргүүн» гэдэг.');
    riders.push(h);
    g.add(h);
  }
  updaters.push((dt, t) => riders.forEach((h, i) => {
    const a = t * (0.5 + i * 0.04) + i * 0.5;
    h.position.set(Math.cos(a) * 6.5, 0.25 + Math.abs(Math.sin(t * 9 + i)) * 0.2, Math.sin(a) * 6.5);
    h.rotation.y = -a - Math.PI / 2;
  }));
  // Сурын бай
  const targets = [];
  const wall = new THREE.Group();
  wall.position.set(0, 0.2, -2.5);
  for (let i = 0; i < 9; i++) {
    const c = cyl(0.16, 0.16, 0.35, i % 2 ? '#d6262c' : '#f2efe6', -1.2 + i * 0.3, 0.2, 0, 8);
    c.rotation.z = Math.PI / 2;
    c.rotation.y = Math.PI / 2;
    c.userData.dynamic = true;
    wall.add(c);
    targets.push(c);
  }
  const arrow = box(1.2, 0.05, 0.05, '#5a3a1a', 0, -10, 0);
  arrow.userData.dynamic = true;
  g.add(arrow);
  let flying = null;
  info(wall, 'Сур харваа', 'Сурыг онолоо! Харваачид 75 метрийн цаанаас бай онодог.', () => {
    const alive = targets.filter((t) => t.visible);
    if (!alive.length) { targets.forEach((t) => (t.visible = true)); return; }
    const tg = alive[Math.floor(Math.random() * alive.length)];
    flying = { tg, t: 0 };
    sfx.playWhoosh();
  });
  updaters.push((dt) => {
    if (!flying) return;
    flying.t += dt * 1.6;
    const wp = new THREE.Vector3();
    flying.tg.getWorldPosition(wp);
    g.worldToLocal(wp);
    const s = new THREE.Vector3(0, 2, 7);
    arrow.position.lerpVectors(s, wp, flying.t);
    arrow.position.y += Math.sin(flying.t * Math.PI) * 1.5;
    arrow.rotation.y = Math.PI / 2;
    if (flying.t >= 1) { flying.tg.visible = false; arrow.position.y = -10; flying = null; sfx.playDrum(); }
  });
  wall.add(box(3.2, 0.05, 1.2, '#cdb486', 0, 0, 0));
  g.add(wall);
  // Бөхчүүд
  for (const s of [1, -1]) {
    const w = person({ deel: s > 0 ? '#c0392b' : '#1f5fa8', hat: 'janjin' });
    w.position.set(s * 0.7, 0.2, 2);
    w.rotation.y = s > 0 ? Math.PI : 0;
    w.rotation.z = s * 0.25;
    info(w, 'Монгол бөх', 'Зодог шуудагтай бөхчүүд барилдана. Бөх барилдааны өмнө болон давсны дараа бүргэдийн дэвээ хийдэг.');
    updaters.push((dt, t) => { w.position.x = s * (0.7 + Math.sin(t * 2) * 0.1); });
    g.add(w);
  }
  // Есөн хөлт цагаан туг
  const tug = new THREE.Group();
  tug.add(cyl(0.08, 0.08, 6, '#5a3a1a', 0, 3, 0, 6));
  tug.add(cone(0.6, 1.3, '#f7f7f2', 0, 6.2, 0, 10));
  tug.add(cone(0.15, 0.6, '#f2c12e', 0, 7.1, 0, 6));
  tug.position.set(-6, 0.2, -5);
  info(tug, 'Есөн хөлт цагаан туг', 'Төрийн дээд бэлгэдэл. Наадмын нээлтэд залардаг.');
  g.add(tug);
}

// 8. Ястан — газрын зураг
function stEthnic(g) {
  g.add(box(18, 0.6, 9, '#a88b5b', 0, 0.5, 0));
  const map = mongoliaMap();
  map.position.y = 0.8;
  info(map, 'Монгол Улс', '20 гаруй ястан, үндэстэн амьдардаг.');
  g.add(map);
  const pins = [
    ['Халх', 'Хамгийн олонх ястан. Төв, говь, зүүн нутгаар амьдардаг.', 104, 47, '#e63946'],
    ['Баруун Монголын ястнууд', 'Дөрвөд, баяд, захчин, торгууд, өөлд, мянгад, урианхай, хотон.', 92, 48.6, '#f4a261'],
    ['Казах', 'Түрэг гаралтай. Баян-Өлгий аймагт голлон амьдардаг.', 89.3, 48.4, '#2a9d8f'],
    ['Цаатан, дархад', 'Хөвсгөлийн тайгад цаа буга маллан амьдардаг.', 99.5, 50.8, '#8d5fd3'],
    ['Буриад', 'Хойд болон зүүн хойд (Сэлэнгэ, Дорнод, Хэнтий) нутгаар амьдардаг.', 108, 49.6, '#1f77b4'],
    ['Барга, үзэмчин', 'Дорнод, Сүхбаатар аймгийн нутагт амьдардаг.', 115, 47.3, '#ff7f0e'],
    ['Дарьганга', 'Сүхбаатар аймгийн өмнөд нутагт амьдардаг.', 113.8, 45.3, '#d62728'],
    ['Хотгойд', 'Хөвсгөл, Завхан аймгийн нутагт амьдардаг.', 97.5, 49.2, '#17becf'],
  ];
  pins.forEach(([name, text, lon, lat, c], i) => {
    const [x, z] = geoToLocal(lon, lat);
    const p = new THREE.Group();
    p.add(cyl(0.05, 0.05, 1.4, '#333', 0, 0.7, 0, 5));
    p.add(sph(0.35, c, 0, 1.5, 0, 10));
    p.position.set(x, 1.45, z);
    info(p, name, text, () => { p.userData.b = 0.6; sfx.playClick(); });
    updaters.push((dt, t) => {
      p.position.y = 1.45 + Math.sin(t * 2 + i) * 0.12;
      if (p.userData.b > 0) { p.userData.b -= dt; p.scale.setScalar(1 + Math.sin(p.userData.b * 15) * 0.2); }
    });
    g.add(p);
  });
}

// 9. Тоглоом наадгай — шагай шидэх
function stGames(g, ui) {
  g.add(box(6, 0.2, 4, '#8b4a1c', 0, 1.1, 0));
  for (const [x, z] of [[-2.7, -1.7], [2.7, -1.7], [-2.7, 1.7], [2.7, 1.7]]) g.add(box(0.2, 1.0, 0.2, '#6b3a1a', x, 0.5, z));
  g.add(box(3.2, 0.02, 2.2, '#1f5fa8', 0.9, 1.22, 0));
  const SIDES = [
    { n: 'Морь', rot: [0, 0, 0] },
    { n: 'Тэмээ', rot: [Math.PI, 0, 0] },
    { n: 'Хонь', rot: [Math.PI / 2, 0, 0] },
    { n: 'Ямаа', rot: [-Math.PI / 2, 0, 0] },
  ];
  const pieces = [];
  const grp = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const s = shagai();
    s.userData.dynamic = true;
    s.position.set(-0.2 + i * 0.75, 1.45, 0);
    grp.add(s);
    pieces.push(s);
  }
  g.add(grp);
  const sideLabels = pieces.map(() => SIDES.map((sd) => {
    const t = textSprite(sd.n, { bg: 'rgba(196,39,47,.92)' });
    t.visible = false;
    grp.add(t);
    return t;
  }));
  let rolling = 0, result = [];
  info(grp, 'Шагай шидэх', '...', () => {
    if (rolling > 0) return;
    rolling = 1.0;
    result = pieces.map(() => {
      const r = Math.random();
      return r < 0.12 ? 0 : r < 0.25 ? 1 : r < 0.62 ? 2 : 3; // морь ховор!
    });
    sfx.playClick();
  });
  grp.userData.info.dynamic = true;
  updaters.push((dt) => {
    if (rolling <= 0) return;
    rolling -= dt;
    pieces.forEach((p, i) => {
      if (rolling > 0) {
        p.position.y = 1.45 + Math.sin((1 - rolling) * Math.PI) * 1.4;
        p.rotation.x += dt * (12 + i * 3);
        p.rotation.z += dt * (8 + i * 2);
      } else {
        p.position.y = 1.45;
        p.rotation.set(...SIDES[result[i]].rot);
        p.rotation.y = (i - 1.5) * 0.4;
      }
    });
    sideLabels.forEach((arr, i) => arr.forEach((t, k) => {
      t.visible = rolling <= 0 && result[i] === k;
      t.position.set(pieces[i].position.x, 2.2 + (i % 2) * 0.35, 0);
    }));
    if (rolling <= 0) {
      const names = result.map((r) => SIDES[r].n);
      const horses = result.filter((r) => r === 0).length;
      const allSame = result.every((r) => r === result[0]);
      let msg = names.join(' · ');
      if (horses === 4) { msg += ' — Дөрвөн морь! Та ялалаа!'; sfx.playReward(); }
      else if (allSame) { msg += ' — Бүгд ижил! Сайхан шидэлт!'; sfx.playReward(); }
      else msg += horses ? ` — ${horses} морь буулаа` : ' — Дахин шидээрэй!';
      ui.toast('Шагай', msg);
    }
  });
  // Монгол шатар
  const board = new THREE.Group();
  board.position.set(-4.8, 0, 3);
  board.add(box(2.4, 0.9, 2.4, '#7a4c22', 0, 0.45, 0));
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    board.add(box(0.28, 0.02, 0.28, (i + j) % 2 ? '#f0d9b5' : '#8b5a2b', -0.98 + i * 0.28, 0.91, -0.98 + j * 0.28));
  }
  const pieceTypes = [['camel', 0.25], ['horse', 0.25], ['dog', 0.3]];
  pieceTypes.forEach(([t, s], i) => {
    const a = animal(t);
    a.scale.setScalar(s);
    a.position.set(-0.7 + i * 0.6, 0.92, 0.7);
    board.add(a);
  });
  info(board, 'Монгол шатар', 'Ноён, бэрс, тэмээ, морь, тэрэг, хүү — уламжлалт шатрын дүрсүүд.');
  g.add(board);
  // Оньсон тоглоом
  const puzzle = new THREE.Group();
  puzzle.position.set(4.8, 0.2, 3);
  for (let i = 0; i < 6; i++) {
    const b = box(i % 2 ? 0.3 : 1.4, 0.3, i % 2 ? 1.4 : 0.3, '#c98a4b', 0, 0.8 + (i % 3) * 0.3, 0);
    b.rotation.y = (Math.floor(i / 2) * Math.PI) / 3;
    puzzle.add(b);
  }
  puzzle.add(box(0.6, 0.6, 0.6, '#8b5a2b', 0, 0.3, 0));
  info(puzzle, 'Оньсон тоглоом', 'Модоор урласан оюун ухааны тоглоом. Задлаад буцааж угсраарай!', () => { puzzle.userData.spin = 1; });
  updaters.push((dt) => { if (puzzle.userData.spin > 0) { puzzle.userData.spin -= dt; puzzle.rotation.y += dt * 5; } });
  g.add(puzzle);
}

// 10. Түүх
function stHistory(g) {
  const metal = new THREE.MeshStandardMaterial({ color: '#c3c8d0', metalness: 0.35, roughness: 0.35, flatShading: true });
  // Морьт хөшөө
  const statue = new THREE.Group();
  statue.add(box(3, 3, 3, '#6d6f73', 0, 1.6, 0));
  statue.add(box(3.4, 0.3, 3.4, '#58595c', 0, 3.2, 0));
  const h = animal('horse');
  h.traverse((o) => { if (o.isMesh) o.material = metal; });
  h.position.y = 3.35;
  h.scale.setScalar(1.3);
  const rider = person({ metal, hat: 'janjin' });
  rider.position.set(-0.1, 1.1, 0);
  rider.scale.setScalar(0.75);
  h.add(rider);
  statue.add(h);
  statue.position.set(0, 0.2, -3);
  statue.rotation.y = 0.5;
  info(statue, 'Эзэн Чингис хаан', 'Их Монгол Улсыг 1206 онд үндэслэгч, мянганы суут хүн.');
  g.add(statue);
  // Хархорумын яст мэлхий
  const turtle = new THREE.Group();
  const shell = sph(1.4, '#8d8a82', 0, 0.6, 0, 9);
  shell.scale.set(1.3, 0.6, 1);
  turtle.add(shell);
  turtle.add(sph(0.45, '#8d8a82', 1.8, 0.6, 0, 7));
  turtle.add(box(0.9, 1.8, 0.25, '#7b786f', 0, 1.8, 0));
  turtle.position.set(-5, 0.2, 2);
  turtle.rotation.y = 0.6;
  info(turtle, 'Хархорум', 'Их Монгол Улсын эртний нийслэл. Чулуун яст мэлхий нь өнөөг хүртэл хадгалагдаж байна.');
  g.add(turtle);
  // Босоо бичигтэй хөшөө
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#efe4c8'; x.fillRect(0, 0, 128, 256);
  x.strokeStyle = '#3a2a1a'; x.lineWidth = 4; x.lineCap = 'round';
  const script = CONTENT[9].script?.text;
  if (mongolFontReady && script) {
    // Жинхэнэ монгол бичиг: хэвтээ бичвэрийг 90° эргүүлэхэд зөв босоо болно
    x.fillStyle = '#3a2a1a';
    x.font = `64px ${MONGOL_FONT}`;
    const w = x.measureText(script).width;
    const k = Math.min(1, 216 / w);
    x.save();
    x.translate(64, (256 - w * k) / 2);
    x.rotate(Math.PI / 2);
    x.scale(k, k);
    x.textBaseline = 'middle';
    x.fillText(script, 0, 0);
    x.restore();
  } else for (let col = 0; col < 4; col++) {
    const cx = 100 - col * 26;
    x.beginPath(); x.moveTo(cx, 16); x.lineTo(cx, 240); x.stroke();
    for (let k = 0; k < 9; k++) {
      const y = 26 + k * 24;
      x.beginPath(); x.moveTo(cx, y); x.quadraticCurveTo(cx - 12, y + 6, cx - 8 + (k % 3) * 3, y + 14); x.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const stele = new THREE.Group();
  stele.add(box(1.6, 3.2, 0.3, '#8a6a42', 0, 1.8, 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.8), new THREE.MeshStandardMaterial({ map: tex }));
  face.position.set(0, 1.8, 0.16);
  stele.add(face);
  stele.position.set(5, 0.2, 1.5);
  stele.rotation.y = -0.5;
  info(stele, 'Монгол бичиг', mongolFontReady ? '«Монгол» гэж бичжээ. Дээрээс доош, зүүнээс баруун тийш бичдэг уламжлалт босоо бичиг.' : 'Дээрээс доош, зүүнээс баруун тийш бичдэг уламжлалт босоо бичиг.');
  g.add(stele);
  // Нууц товчоо — ном
  const book = new THREE.Group();
  book.add(box(0.2, 1.0, 0.2, '#5a3a1a', 0, 0.5, 0));
  const b = box(1.3, 0.15, 0.9, '#a3271f', 0, 1.1, 0);
  b.rotation.x = -0.4;
  book.add(b);
  book.add(box(1.2, 0.05, 0.8, '#f2e6c4', 0, 1.2, 0.03)).children.at(-1).rotation.x = -0.4;
  book.position.set(1.5, 0.2, 4);
  info(book, 'Нууц товчоо', 'Монголын түүх, уран зохиолын хамгийн том дурсгал. 1240 онд бичигдсэн гэж үздэг.');
  g.add(book);
  // Хүннү
  const hunnu = new THREE.Group();
  hunnu.add(cone(1.4, 0.8, '#8a7a5a', 0, 0.4, 0, 10));
  hunnu.add(box(0.8, 1.1, 0.15, '#b38b3e', 0, 1.2, 0));
  hunnu.position.set(-2, 0.2, 5);
  info(hunnu, 'Хүннү гүрэн', 'Монголын нутагт байгуулагдсан анхны төрт улс (МЭӨ III зуун).');
  g.add(hunnu);
}
