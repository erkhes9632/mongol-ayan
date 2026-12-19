import * as THREE from 'three';
import { M, VC, mesh, box, cyl, sph, cone, info, loft, animal, person, ger, urts, cart, morinKhuur, drum, yatga, bowl, buuz, shagai, mongoliaMap, geoToLocal, withDetail } from './models.js';
import { soyomboTexture, flagTexture } from './soyombo.js';
import * as sfx from './audio.js';
import { tr, fmt } from './i18n.js';
import { labelSprite, starSprite, textSprite, smokeSprite } from './sprites.js';
import { stations as CONTENT } from './content.js';
import { mergeRigid } from './merge.js';
import { createLand, createGrass } from './terrain.js';
import { rng } from './noise.js';

// Өртөөнүүдийн байрлал (x, z) — зам эдгээрийг дайрч өнгөрнө. Тэнхлэг: +x зүүн, −z хойд.
// A2: өртөө хоорондын зай ~100 м (өмнө нь 40) — тал нутаг уудам, хоосон мэдрэгдэнэ
const SPREAD = [2.4, 2];
export const STATION_POS = [
  [-180, 0], [-140, -20], [-100, -6], [-60, -28], [-20, -10],
  [20, -32], [60, -12], [100, -34], [140, -14], [180, -30],
].map(([x, z]) => [x * SPREAD[0], z * SPREAD[1]]);

// Камерын өнцөг (өртөөнөөс харьцангуй). Загварууд бодит хэмжээтэй тул ойрхон.
// Өртөөн дээрх камер: хүний нүдний түвшинд (1.9–2.4 м), тэнгэрийн хаяа харагдана.
// Зөвхөн угсаатны газрын зураг (газарт хэвтээ) дээрээс харна.
export const CAMERA = {
  default: { off: [0, 2.2, 11], look: [0, 1.4, 0] },
  music: { off: [0, 1.9, 8.2], look: [0, 1.25, 0] },
  symbols: { off: [0, 2.0, 15], look: [0, 3.0, 0] },
  ethnic: { off: [0, 7.5, 10.5], look: [0, 0.4, 0.5] },
  food: { off: [0, 2.3, 7], look: [0, 0.95, 0] },
  games: { off: [0, 2.3, 8.5], look: [0, 0.9, 0.5] },
};

export const updaters = [];

// ------------------------------------------------------------
// Main thread-ийг удаан түгжихгүйн тулд хэсэг хэсгээр нь бүтээж, хооронд нь хөтөчид амсхийх боломж өгнө
const yieldTask = () => new Promise((r) => (globalThis.scheduler?.yield ? scheduler.yield().then(r) : setTimeout(r, 0)));

const MONGOL_FONT = '"Noto Sans Mongolian"';
let mongolFontReady = false;
async function loadFonts() {
  const t = (ms) => new Promise((r) => setTimeout(() => r([]), ms));
  try {
    const [faces] = await Promise.all([
      Promise.race([document.fonts.load(`64px ${MONGOL_FONT}`, 'ᠮᠣᠩᠭᠣᠯ'), t(4000)]),
      Promise.race([document.fonts.load('50px "Yeseva One"', 'Монгол Аян'), t(3000)]),
    ]);
    mongolFontReady = faces.length > 0;
  } catch { mongolFontReady = false; }
}

/** tier: quality.js-ийн TIERS-ийн нэг. grassMax — өвсний дээд тоо (төхөөрөмжөөр). */
export async function buildWorld(scene, ui, { tier, grassMax }) {
  const fontP = loadFonts();
  // Манан: өнгийг нь sky.js тэнгэрийн хаяанаас авна
  scene.fog = new THREE.FogExp2('#a9b2b4', 0.00095);

  const land = createLand(STATION_POS, tier);
  scene.add(land.ground, land.mountains);
  await yieldTask();

  const grass = createGrass(land, STATION_POS, grassMax);
  grass.setDensity(Math.min(1, tier.grass / grassMax));
  scene.add(grass.group);
  updaters.push((dt, t) => { grass.uTime.value = t; land.uniforms.uTime.value = t; });
  await yieldTask();

  // Алсын гэрүүд: хаалга нь урагшаа (+z), хажууд нь бага зэрэг сүрэг.
  // Камераас 60 м-ээс хол байдаг тул хагас нарийвчлалтай (гурвалжин ~2 дахин цөөн).
  const R = rng(3);
  withDetail(0.5, () => {
  for (const [x, z] of [[-160, -64], [-34, -76], [82, -80], [206, 16], [-214, 34], [124, 34], [-120, 60], [40, 70]].map(([x, z]) => [x * SPREAD[0], z * SPREAD[1]])) {
    const gg = ger(1, { rolled: R() < 0.5 });
    gg.position.set(x, land.heightAt(x, z) - 0.05, z);
    gg.rotation.y = (R() - 0.5) * 0.3;
    addSmoke(gg, gg.userData.chimney, 0.6);
    scene.add(mergeRigid(gg));
    // Гэрийн ойролцоо хэдэн мал
    for (let k = 0; k < 4; k++) {
      const type = ['sheep', 'sheep', 'goat', 'horse'][k];
      const a = animal(type);
      const ax = x + 8 + R() * 10, az = z + 4 + R() * 9;
      a.position.set(ax, land.heightAt(ax, az), az);
      a.rotation.y = R() * Math.PI * 2;
      scene.add(mergeRigid(a));
    }
  }
  });

  // Тэнгэрт эргэлдэх бүргэдүүд
  for (let i = 0; i < 5; i++) {
    const b = bird();
    const cx = -160 + i * 80, cz = -30 + Math.sin(i * 2) * 20, r = 18 + (i % 3) * 7, h = 30 + (i % 2) * 10, sp = 0.18 + (i % 3) * 0.04;
    scene.add(b);
    updaters.push((dt, t) => {
      const a = t * sp + i * 1.7;
      b.position.set(cx + Math.cos(a) * r, h + Math.sin(t * 0.7 + i) * 1.5, cz + Math.sin(a) * r);
      b.rotation.set(0, -a - Math.PI / 2, -0.25, 'YXZ');
      const flap = Math.sin(t * 0.9 + i) > 0.75 ? Math.sin(t * 9) * 0.35 : 0.04;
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
    // Тавцангүй: объектууд газар дээр шууд зогсоно (газар нь энд гишгэгдсэн шороо)
    g.position.set(x, -0.2, z);
    withDetail(tier.detail, () => fn(g, ui));

    // Дээгүүр хөвөх нэрийн шошго (дарвал тэр өртөө рүү нисна)
    const label = labelSprite(i + 1, CONTENT[i].title);
    label.position.set(0, 12, 0);
    label.userData.goto = i;
    g.add(label);
    g.userData.label = label;

    // Дарж болох объект бүрийн дээр жижиг алтлаг гялбаа — нээлт
    g.updateMatrixWorld(true);
    const items = g.children.filter((o) => o.userData.info);
    items.forEach((o, k) => {
      const bb = new THREE.Box3().setFromObject(o);
      const top = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.max.y + 0.45, (bb.min.z + bb.max.z) / 2);
      o.worldToLocal(top);
      const ws = o.getWorldScale(new THREE.Vector3()).x;
      const star = starSprite();
      star.position.copy(top);
      star.scale.setScalar(0.8 / ws);
      star.userData.base = 0.8 / ws;
      star.userData.baseY = top.y;
      star.userData.amp = 0.08 / ws;
      o.add(star);
      o.userData.itemKey = `${i}:${k}`;
      o.userData.star = star;
    });
    g.userData.items = items;
    if (i === 2) addSmoke(items[0], items[0].userData.chimney, 1);
    // Хөдөлгөөнгүй хэсгүүдийг нийлүүлнэ (дарж болох объект бүр тусдаа үлдэнэ)
    mergeRigid(g);
    scene.add(g);
    stations.push(g);
  }

  // Гялбааг зөөлөн анивчуулна
  updaters.push((dt, t) => {
    stations.forEach((g) => g.userData.items.forEach((o, k) => {
      const s = o.userData.star;
      if (!s.visible) return;
      s.position.y = s.userData.baseY + Math.sin(t * 1.6 + k) * s.userData.amp;
      const p = 0.75 + 0.25 * Math.sin(t * 2.4 + k * 1.3);
      s.scale.setScalar(s.userData.base * p);
      s.material.opacity = 0.65 + 0.35 * p;
    }));
  });

  return { stations, ground: land.ground, land, grass };
}

// ------------------------------------------------------------
// Уур амьсгалаас хамаарах эффектийн хүч (atmos.js тохируулна): шөнө, өвөл утаа илүү тод
export const envFx = { smoke: 1 };

// Утаа: зөөлөн бөөмс дээшилж, тэлж, салхинд хазайж уусна
function addSmoke(parent, at, strength = 1) {
  const puffs = [];
  const N = 9;
  for (let i = 0; i < N; i++) {
    const p = smokeSprite();
    p.material = p.material.clone();
    parent.add(p);
    puffs.push(p);
  }
  updaters.push((dt, t) => puffs.forEach((p, i) => {
    const k = (t * 0.12 + i / N) % 1;
    p.position.set(at.x + k * k * 2.2 + Math.sin(k * 5 + i) * 0.15, at.y + k * 4.2, at.z + Math.sin(k * 3 + i * 2) * 0.2);
    p.scale.setScalar(0.35 + k * 2.4);
    p.material.opacity = Math.min(0.85, Math.sin(Math.PI * Math.min(1, k * 1.15)) * 0.42 * strength * envFx.smoke);
    p.material.rotation = i + k;
  }));
}

// Бүргэд: далавчны өдний үзүүр салаалсан хэлбэртэй
function bird() {
  const b = new THREE.Group();
  const body = loft([[-0.55, 0, 0], [-0.2, 0.02, 0], [0.25, 0.03, 0], [0.5, 0.05, 0], [0.62, 0.04, 0]], [[0.06, 0.1], [0.13, 0.13], [0.12, 0.11], [0.07, 0.07], [0.03, 0.03]], { col: ['#3b2d22', '#3b2d22', '#3b2d22', '#8a6a3c', '#2a2420'], hint: [0, 1, 0] });
  const bm = new THREE.Mesh(body, VC(0.9));
  b.add(bm);
  const wing = new THREE.Shape();
  wing.moveTo(0.18, 0); wing.lineTo(0.32, 0.6); wing.lineTo(0.3, 1.35);
  // Өдний салаа
  for (let k = 0; k < 5; k++) { const z = 1.35 + k * 0.08; wing.lineTo(0.2 - k * 0.09, z + 0.12); wing.lineTo(0.12 - k * 0.09, z - 0.02); }
  wing.lineTo(-0.3, 1.1); wing.lineTo(-0.26, 0.4); wing.lineTo(-0.2, 0);
  const wg = new THREE.ShapeGeometry(wing);
  wg.rotateX(Math.PI / 2);
  const wm = M('#3a2c21', { side: THREE.DoubleSide, roughness: 0.9 });
  const mk = (s) => {
    const piv = new THREE.Group();
    piv.userData.dynamic = true;
    const w = new THREE.Mesh(wg, wm);
    w.scale.z = s;
    piv.add(w);
    b.add(piv);
    return piv;
  };
  b.userData.l = mk(1);
  b.userData.r = mk(-1);
  b.scale.setScalar(1.3);
  return b;
}

// Эвэр угалз: голоосоо хоёр тийш салаалж, хуцны эвэр шиг гадагш мушгирсан хос угалз (нэг нэгж)
function hornScroll(x, s) {
  const spiral = (dir) => {
    // Иш дээш гарч, гадагшаа (dir) муруйгаад дотогшоо мушгирна
    x.moveTo(0, 0);
    x.bezierCurveTo(0, -0.35 * s, dir * 0.15 * s, -0.55 * s, dir * 0.38 * s, -0.55 * s);
    const cx = dir * 0.38 * s, cy = -0.32 * s;
    for (let k = 0; k <= 40; k++) {
      const t = k / 40, a = -Math.PI / 2 + dir * t * Math.PI * 2.1, r = 0.23 * s * (1 - t * 0.78);
      x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };
  x.beginPath(); spiral(1); spiral(-1); x.stroke();
}

// Ширдэг: эсгийн хивс, хүрээ нь эвэр угалз хээтэй шидмэс оёдол
function shirdeg(w, d) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = Math.round(1024 * d / w);
  const x = c.getContext('2d');
  const W = c.width, H = c.height;
  x.fillStyle = '#d9cfba'; x.fillRect(0, 0, W, H);
  // Хүрээний бараан тууз, дотор нь цайвар эвэр угалз
  const B = 74;
  x.fillStyle = '#5a3b2a';
  x.fillRect(16, 16, W - 32, B); x.fillRect(16, H - 16 - B, W - 32, B);
  x.fillRect(16, 16, B, H - 32); x.fillRect(W - 16 - B, 16, B, H - 32);
  x.strokeStyle = '#d9cfba'; x.lineWidth = 5; x.lineCap = 'round'; x.lineJoin = 'round';
  const S = 44, step = 70;
  const row = (len) => { for (let p = step / 2; p < len; p += step) { x.save(); x.translate(p, 0); hornScroll(x, S); x.restore(); } };
  // Дээд, доод (угалз дотогшоо харна), хажуу
  const o = 16 + B / 2 + 12; // угалзын суурь туузны голоос 12px дотогш
  x.save(); x.translate(16 + B, o); row(W - 32 - 2 * B); x.restore();
  x.save(); x.translate(16 + B, H - o); x.scale(1, -1); row(W - 32 - 2 * B); x.restore();
  x.save(); x.translate(o, H - 16 - B); x.rotate(-Math.PI / 2); row(H - 32 - 2 * B); x.restore();
  x.save(); x.translate(W - o, H - 16 - B); x.rotate(-Math.PI / 2); x.scale(1, -1); row(H - 32 - 2 * B); x.restore();
  // Булан бүрт дугуй оёдол
  for (const [px, py] of [[16 + B / 2, 16 + B / 2], [W - 16 - B / 2, 16 + B / 2], [16 + B / 2, H - 16 - B / 2], [W - 16 - B / 2, H - 16 - B / 2]]) {
    x.beginPath(); x.arc(px, py, 16, 0, Math.PI * 2); x.stroke();
  }
  // Шидмэс оёдол (тасархай шугам)
  x.strokeStyle = '#7a4a30'; x.lineWidth = 3; x.setLineDash([10, 7]);
  x.strokeRect(16 + B + 14, 16 + B + 14, W - 2 * (16 + B + 14), H - 2 * (16 + B + 14));
  x.setLineDash([]);
  // Голд нэг том эвэр угалз
  x.strokeStyle = '#7a4a30'; x.lineWidth = 7;
  x.save(); x.translate(W / 2, H / 2 + 50); hornScroll(x, 150); x.restore();
  x.save(); x.translate(W / 2, H / 2 - 50); x.scale(1, -1); hornScroll(x, 150); x.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.98 }));
  m.receiveShadow = true;
  return m;
}

// ============================================================
// 1. Төрийн бэлгэ тэмдэг
function stSymbols(g) {
  // Далбаа
  g.add(cyl(0.09, 0.13, 9, M('#c9c9c6', { metalness: 0.85, roughness: 0.35 }), -4, 4.6, -2, 12));
  g.add(sph(0.22, M('#c9a24a', { metalness: 0.9, roughness: 0.3 }), -4, 9.15, -2, 12));
  g.add(cyl(0.7, 0.8, 0.35, M('#8c867b', { roughness: 0.92 }), -4, 0.35, -2, 16));
  const flagGeo = new THREE.PlaneGeometry(5, 2.5, 20, 8);
  flagGeo.translate(2.5, 0, 0);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshPhysicalMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.95, sheen: 1 }));
  flag.position.set(-3.9, 7.6, -2);
  flag.castShadow = true;
  g.add(flag);
  info(flag, 'Төрийн далбаа', 'Улаан, хөх, улаан. Ишний талын улаан дээр алтан шар Соёмбо.');
  const base = flagGeo.attributes.position.array.slice();
  let fr = 0;
  updaters.push((dt, t) => {
    const p = flagGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3];
      p.setZ(i, Math.sin(x * 1.4 - t * 4) * 0.25 * (x / 5));
    }
    p.needsUpdate = true;
    if ((fr = (fr + 1) % 3) === 0) flagGeo.computeVertexNormals();
  });

  // Алтан Соёмбо (эргэдэг)
  const tex = soyomboTexture('#ffffff');
  const soy = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 4.2), new THREE.MeshStandardMaterial({
    color: '#d9aa45', alphaMap: tex, alphaTest: 0.5, side: THREE.DoubleSide, metalness: 1, roughness: 0.28,
  }));
  soy.position.set(3, 5, -1);
  soy.castShadow = true;
  g.add(soy);
  g.add(cyl(1.2, 1.45, 2.5, M('#8c867b', { roughness: 0.92 }), 3, 1.4, -1, 24));
  info(soy, 'Соёмбо', 'Өндөр гэгээн Занабазар 1686 онд зохиосон. Тусгаар тогтнол, эрх чөлөөний бэлгэдэл.');
  updaters.push((dt) => { soy.rotation.y += dt * 0.8; });

  // Төрийн сүлд: хөх дугуй + цагаан бадамлянхуа
  const emblem = new THREE.Group();
  emblem.position.set(0, 0, 4);
  const disc = cyl(1.3, 1.3, 0.2, M('#1d3f73', { roughness: 0.45 }), 0, 2.6, 0, 40);
  disc.rotation.x = Math.PI / 2;
  emblem.add(disc);
  const emb = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.1), new THREE.MeshStandardMaterial({ map: soyomboTexture(), transparent: true, alphaTest: 0.4 }));
  emb.position.set(0, 2.6, 0.12);
  emblem.add(emb);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI - Math.PI;
    const petal = sph(0.35, M('#e6e1d6', { roughness: 0.5 }), Math.cos(a) * 1.1, 1.25 + Math.sin(a) * 0.1, 0.1, 12);
    petal.scale.set(0.7, 1.3, 0.5);
    petal.rotation.z = a + Math.PI / 2;
    emblem.add(petal);
  }
  emblem.add(cyl(0.6, 0.8, 1.0, M('#8c867b', { roughness: 0.92 }), 0, 0.6, 0, 20));
  info(emblem, 'Төрийн сүлд', 'Ариун цагаан бадамлянхуа дээр залрах, мөнх хөх дэвсгэртэй Алтан соёмбо, хийморийн хүлэг.');
  g.add(emblem);
}

// 2. Хөгжим
function stMusic(g) {
  const rug = shirdeg(6.4, 4.2);
  rug.position.set(0, 0.22, -0.6);
  g.add(rug);
  const k = morinKhuur();
  k.position.set(0.2, 0.24, -1.6);
  k.scale.setScalar(0.42);
  info(k, 'Морин хуур', 'Хамгийн эрхэм уламжлалт хөгжим. Аялгуу эгшиглэж байна…', () => {
    sfx.playMorinKhuur();
    k.userData.playUntil = performance.now() + 6500;
  });
  updaters.push((dt, t) => {
    k.rotation.z = (k.userData.playUntil || 0) > performance.now() ? Math.sin(t * 6) * 0.04 : 0;
  });
  g.add(k);

  const d = drum();
  d.position.set(-3.4, 0.95, 0.6);
  d.scale.setScalar(0.55);
  d.rotation.y = 0.6;
  info(d, 'Хэнгэрэг', 'Арьсан нүүртэй цохиурт хөгжим. Бум! Бум!', () => {
    sfx.playDrum(d.getWorldPosition(new THREE.Vector3()));
    d.userData.hit = 0.4;
  });
  updaters.push((dt) => {
    if (d.userData.hit > 0) { d.userData.hit -= dt; d.scale.setScalar(1 + Math.sin(d.userData.hit * 40) * 0.04); }
  });
  g.add(d);

  const y = yatga();
  y.position.set(3.2, 0.24, 0.8);
  y.scale.setScalar(0.6);
  y.rotation.y = -0.5;
  info(y, 'Ятга', 'Олон утастай, хуруугаар чимхэж тоглодог чавхдаст хөгжим.', () => sfx.playYatga());
  g.add(y);

  // Хөөмийч, уртын дуучин
  const p = person({ deel: '#5a2a2c', hat: 'loovuuz' });
  p.position.set(1.4, 0.24, -1.1);
  p.rotation.y = -Math.PI / 2 + 0.35;
  info(p, 'Хөөмий ба уртын дуу', 'Хөөмий — нэг хүн зэрэг олон өнгөөр дуулах урлаг. Уртын дуу — уудам тал нутгийн аялгуу.', () => sfx.play('khoomii', { at: p.getWorldPosition(new THREE.Vector3()), ref: 6 }));
  g.add(p);
  const dancer = person({ deel: '#2f5a50', hat: 'yuuden' });
  dancer.position.set(-1.5, 0.24, -1.0);
  info(dancer, 'Бий биелгээ', 'Монгол ардын уламжлалт бүжиг.');
  updaters.push((dt, t) => { dancer.rotation.y = -Math.PI / 2 + Math.sin(t * 2) * 0.6; dancer.position.y = 0.24 + Math.abs(Math.sin(t * 4)) * 0.05; });
  g.add(dancer);
}

// 3. Гэр орон
function stHome(g) {
  const gg = ger(1, { rolled: true });
  gg.position.set(-2.4, 0.2, -2.2);
  gg.rotation.y = 0.15;
  info(gg, 'Монгол гэр', 'Нүүдлийн амьдралд зохицсон, дугуй хэлбэртэй, 1–2 цагт буулгаж, бариж болдог орон сууц.', () => sfx.playDoor(gg.getWorldPosition(new THREE.Vector3())));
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
  info(ox, 'Тэрэгний үхэр', 'Хүчтэй, тэсвэртэй — ачаа чирэхэд тохиромжтой.', () => sfx.playAnimal('cow', ox.getWorldPosition(new THREE.Vector3())));
  g.add(ox);
  const cam = animal('camel');
  cam.position.set(-5.5, 0.2, 4);
  cam.rotation.y = 0.8;
  cam.add(box(0.7, 0.12, 0.9, M('#6e3a2e', { roughness: 0.95 }), -0.05, 1.72, 0));
  info(cam, 'Тэмээн жин', 'Тэмээгээр ачаа тээвэрлэх уламжлалт аян жин.', () => sfx.playAnimal('camel', cam.getWorldPosition(new THREE.Vector3())));
  g.add(cam);
  const dog = animal('dog');
  dog.position.set(0.3, 0.2, 2.2);
  dog.rotation.y = 1.2;
  info(dog, 'Монгол банхар', 'Гэр, малаа манадаг үнэнч хоточ нохой.', () => sfx.playAnimal('dog', dog.getWorldPosition(new THREE.Vector3())));
  g.add(dog);
}

// 4. Хувцас
function stClothes(g) {
  const people = [
    { deel: '#2f4a6e', belt: '#b8873a', hat: 'loovuuz', name: 'Халх дээл' },
    { deel: '#7a2e2a', belt: '#5f7448', hat: 'janjin', name: 'Жанжин малгайтай' },
    { deel: '#4d3a5c', belt: '#b8873a', hat: 'yuuden', name: 'Юүдэн малгайтай' },
    { deel: '#2f5a50', belt: '#a86a3a', hat: 'loovuuz', name: 'Ойрад дээл' },
  ];
  // Бүдэг, торго/даавууны байгалийн өнгө
  const palette = ['#2f4a6e', '#7a2e2a', '#4d3a5c', '#2f5a50', '#a07a34', '#8a4a5a', '#2b2826', '#4f6f86'];
  people.forEach((cfg, i) => {
    const p = person(cfg);
    p.position.set(-3.6 + i * 2.4, 0.2, -1 + (i % 2) * 0.9);
    p.rotation.y = -Math.PI / 2 - (i - 1.5) * 0.16;
    p.scale.setScalar(1.15);
    let ci = palette.indexOf(cfg.deel);
    info(p, cfg.name, 'Дээлийн өнгө солигдлоо! Ястан бүр өвөрмөц хийц, хээтэй дээлтэй.', () => {
      ci = (ci + 1) % palette.length;
      const mat = M(palette[ci], { roughness: 0.78 });
      p.traverse((o) => { if (o.name === 'deel') o.material = mat; });
      sfx.playClick();
      p.userData.spin = 1;
    });
    updaters.push((dt) => { if (p.userData.spin > 0) { p.userData.spin -= dt; p.rotation.y += dt * 6; } });
    g.add(p);
  });
  // Хэрэглэлийн ширээ
  g.add(box(3, 0.9, 1.2, M('#5e4330', { roughness: 0.6 }), 0, 0.65, 4.2));
  const snuff = sph(0.16, M('#5f8a78', { roughness: 0.25 }), -0.8, 1.26, 4.2, 16);
  snuff.scale.y = 1.3;
  info(snuff, 'Хөөрөг', 'Ихэвчлэн чулуун; даалинд хийж авч явдаг. Мэндлэх ёсонд хэрэглэдэг.');
  const knife = box(0.6, 0.06, 0.1, M('#b8b8b4', { metalness: 1, roughness: 0.3 }), 0.5, 1.14, 4.2);
  info(knife, 'Хэт хутга', 'Бүсэнд зүүдэг хутга, хавчаар, хэт.');
  const belt = mesh(new THREE.TorusGeometry(0.3, 0.04, 10, 32), M('#a8956a', { metalness: 0.8, roughness: 0.4 }), -0.1, 1.13, 4.2);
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
    info(a, name, text, () => { a.userData.jump = 0.5; sfx.playAnimal(type, a.getWorldPosition(new THREE.Vector3())); });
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
  g.add(cyl(3.2, 3.2, 0.25, M('#5e3f2a', { roughness: 0.45 }), 0, 1.2, 0, 48));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    g.add(cyl(0.12, 0.15, 1.0, M('#4e3423', { roughness: 0.5 }), Math.cos(a) * 2.4, 0.6, Math.sin(a) * 2.4, 12));
  }
  // Таваг бууз
  const plate = cyl(1.0, 0.9, 0.08, M('#e8e4dc', { roughness: 0.2 }), -1.2, 1.37, 0.2, 40);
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
  const airag = bowl('#e9e3d6', '#efeadf');
  airag.position.set(1.3, 1.32, -0.8);
  info(airag, 'Айраг', 'Гүүний сүүгээр исгэдэг зуны ундаа.');
  g.add(airag);
  // Сүүтэй цай
  const tea = bowl('#e9e3d6', '#c9ab80');
  tea.position.set(1.5, 1.32, 0.6);
  info(tea, 'Сүүтэй цай', 'Монгол айл бүр зочноо сүүтэй цайгаар дайлдаг.');
  g.add(tea);
  // Ааруул
  const aaruul = new THREE.Group();
  for (let i = 0; i < 9; i++) aaruul.add(box(0.22, 0.16, 0.22, M('#e4d9bb', { roughness: 0.95 }), 0.1 + (i % 3) * 0.28, 1.43 + Math.floor(i / 3) * 0.01, 1.4 + Math.floor(i / 3) * 0.28));
  info(aaruul, 'Ааруул', 'Хатаасан аарц — цагаан идээний нэг. Өрөм, шар тос, ээзгий, бяслаг ч бий.');
  g.add(aaruul);
  // Боорцог
  const bo = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const b = box(0.45, 0.12, 0.2, M('#b07a3e', { roughness: 0.7 }), -0.2 + Math.sin(i) * 0.35, 1.4 + i * 0.07, -1.5 + Math.cos(i) * 0.2);
    b.rotation.y = i * 0.7;
    bo.add(b);
  }
  info(bo, 'Боорцог', 'Гурилаар хийж тосонд шарсан боов. Хэвийн боов, гамбир ч бий.');
  g.add(bo);
  // Хорхог тогоо
  const pot = new THREE.Group();
  pot.add(cyl(0.9, 0.7, 1.2, M('#7d7f80', { metalness: 0.85, roughness: 0.45 }), 0, 0.8, 0, 28));
  pot.add(cyl(0.3, 0.3, 0.2, M('#3d3b39', { metalness: 0.7, roughness: 0.5 }), 0, 1.5, 0, 16));
  pot.position.set(5.2, 0, -2.5);
  info(pot, 'Хорхог', 'Ган саванд халуун чулуугаар болгодог мах. Боодог — ямаа, тарвагыг арьсан дотор нь болгох.');
  addSmoke(pot, new THREE.Vector3(0, 1.6, 0), 0.7);
  g.add(pot);
}

// 7. Наадам
function stNaadam(g) {
  // Тойрог зам ба уралдаж буй морьд
  const riders = [];
  for (let i = 0; i < 3; i++) {
    const h = animal(i === 1 ? 'takhi' : 'horse');
    const kid = person({ deel: ['#7a2e2a', '#2f5a50', '#a07a34'][i], hat: 'yuuden' });
    kid.scale.setScalar(0.55);
    kid.position.set(0.05, 0.92, 0);
    h.add(kid);
    info(h, 'Хурдан морины уралдаан', 'Хүүхэд унаачид хэдэн арван км уралддаг. Түрүүлсэн морийг «айргийн тэргүүн» гэдэг.', () => sfx.play('hooves', { at: h.getWorldPosition(new THREE.Vector3()), ref: 6 }));
    riders.push(h);
    g.add(h);
  }
  updaters.push((dt, t) => riders.forEach((h, i) => {
    const a = t * (0.5 + i * 0.04) + i * 0.5;
    h.position.set(Math.cos(a) * 6.5, 0.2 + Math.abs(Math.sin(t * 9 + i)) * 0.08, Math.sin(a) * 6.5);
    h.rotation.y = -a - Math.PI / 2;
  }));
  // Сурын бай
  const targets = [];
  const wall = new THREE.Group();
  wall.position.set(0, 0.2, -2.5);
  for (let i = 0; i < 9; i++) {
    const c = cyl(0.16, 0.16, 0.35, M(i % 2 ? '#8e3b2f' : '#ddd6c6', { roughness: 0.85 }), -1.2 + i * 0.3, 0.2, 0, 14);
    c.rotation.z = Math.PI / 2;
    c.rotation.y = Math.PI / 2;
    c.userData.dynamic = true;
    wall.add(c);
    targets.push(c);
  }
  const arrow = box(1.0, 0.03, 0.03, '#4a3626', 0, -10, 0);
  arrow.userData.dynamic = true;
  g.add(arrow);
  let flying = null;
  info(wall, 'Сур харваа', 'Сурыг онолоо! Харваачид 75 метрийн цаанаас бай онодог.', () => {
    const alive = targets.filter((t) => t.visible);
    if (!alive.length) { targets.forEach((t) => (t.visible = true)); return; }
    const tg = alive[Math.floor(Math.random() * alive.length)];
    flying = { tg, t: 0 };
    sfx.play('bow', { vol: 0.9 });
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
    if (flying.t >= 1) { flying.tg.visible = false; arrow.position.y = -10; flying = null; sfx.play('arrow-hit', { at: wall.getWorldPosition(new THREE.Vector3()) }); }
  });
  wall.add(box(3.2, 0.05, 1.2, M('#9c8a6c', { roughness: 1 }), 0, 0, 0));
  g.add(wall);
  // Бөхчүүд
  for (const s of [1, -1]) {
    const w = person({ deel: s > 0 ? '#7a2e2a' : '#2f4a6e', hat: 'janjin' });
    w.position.set(s * 0.7, 0.2, 2);
    w.rotation.y = s > 0 ? Math.PI : 0;
    w.rotation.z = s * 0.25;
    info(w, 'Монгол бөх', 'Зодог шуудагтай бөхчүүд барилдана. Бөх барилдааны өмнө болон давсны дараа бүргэдийн дэвээ хийдэг.');
    updaters.push((dt, t) => { w.position.x = s * (0.7 + Math.sin(t * 2) * 0.1); });
    g.add(w);
  }
  // Есөн хөлт цагаан туг
  const tug = new THREE.Group();
  // Иш, сэрээ хэлбэрийн төмөр орой, доор нь цагаан хялгас унжина
  tug.add(cyl(0.06, 0.07, 6.6, M('#4a3626', { roughness: 0.6 }), 0, 3.3, 0, 10));
  const hair = [];
  for (let k = 0; k <= 8; k++) { const u = k / 8; hair.push(new THREE.Vector2(0.06 + Math.sin(u * Math.PI * 0.6) * 0.3, 6.05 - u * 1.7)); }
  const hg = new THREE.LatheGeometry(hair, 40);
  const hp = hg.attributes.position;
  for (let i = 0; i < hp.count; i++) { const a = Math.atan2(hp.getZ(i), hp.getX(i)); const k = 1 + Math.sin(a * 23) * 0.08 + Math.sin(a * 57) * 0.05; hp.setX(i, hp.getX(i) * k); hp.setZ(i, hp.getZ(i) * k); if (hp.getY(i) < 4.5) hp.setY(i, hp.getY(i) - Math.abs(Math.sin(a * 31)) * 0.25); }
  hg.computeVertexNormals();
  tug.add(mesh(hg, M('#e4e0d6', { roughness: 1, side: THREE.DoubleSide })));
  tug.add(cyl(0.11, 0.08, 0.16, M('#9a8a5a', { metalness: 0.9, roughness: 0.35 }), 0, 6.12, 0, 16));
  tug.add(cone(0.06, 0.55, M('#c9c5bc', { metalness: 1, roughness: 0.25 }), 0, 6.5, 0, 12));
  for (const s of [1, -1]) { const p = cone(0.035, 0.32, M('#c9c5bc', { metalness: 1, roughness: 0.25 }), s * 0.16, 6.38, 0, 8); p.rotation.z = -s * 0.25; tug.add(p); }
  tug.position.set(-6, 0.2, -5);
  info(tug, 'Есөн хөлт цагаан туг', 'Төрийн дээд бэлгэдэл. Наадмын нээлтэд залардаг.');
  g.add(tug);
}

// 8. Ястан — газрын зураг
function stEthnic(g) {
  g.add(box(18, 0.6, 9, M('#5a4330', { roughness: 0.55 }), 0, 0.5, 0));
  const map = mongoliaMap();
  map.position.y = 0.8;
  info(map, 'Монгол Улс', '20 гаруй ястан, үндэстэн амьдардаг.');
  g.add(map);
  const pins = [
    ['Халх', 'Хамгийн олонх ястан. Төв, говь, зүүн нутгаар амьдардаг.', 104, 47, '#9a3a30'],
    ['Баруун Монголын ястнууд', 'Дөрвөд, баяд, захчин, торгууд, өөлд, мянгад, урианхай, хотон.', 92, 48.6, '#b07a3e'],
    ['Казах', 'Түрэг гаралтай. Баян-Өлгий аймагт голлон амьдардаг.', 89.3, 48.4, '#3f6e66'],
    ['Цаатан, дархад', 'Хөвсгөлийн тайгад цаа буга маллан амьдардаг.', 99.5, 50.8, '#5e4a72'],
    ['Буриад', 'Хойд болон зүүн хойд (Сэлэнгэ, Дорнод, Хэнтий) нутгаар амьдардаг.', 108, 49.6, '#3e5a7e'],
    ['Барга, үзэмчин', 'Дорнод, Сүхбаатар аймгийн нутагт амьдардаг.', 115, 47.3, '#a8743a'],
    ['Дарьганга', 'Сүхбаатар аймгийн өмнөд нутагт амьдардаг.', 113.8, 45.3, '#7e3430'],
    ['Хотгойд', 'Хөвсгөл, Завхан аймгийн нутагт амьдардаг.', 97.5, 49.2, '#4f7c86'],
  ];
  pins.forEach(([name, text, lon, lat, c], i) => {
    const [x, z] = geoToLocal(lon, lat);
    const p = new THREE.Group();
    p.add(cyl(0.04, 0.04, 1.4, M('#2b2826', { metalness: 0.6, roughness: 0.4 }), 0, 0.7, 0, 8));
    p.add(sph(0.3, M(c, { roughness: 0.35 }), 0, 1.5, 0, 16));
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
  g.add(box(6, 0.2, 4, M('#5e4330', { roughness: 0.5 }), 0, 1.1, 0));
  for (const [x, z] of [[-2.7, -1.7], [2.7, -1.7], [-2.7, 1.7], [2.7, 1.7]]) g.add(box(0.2, 1.0, 0.2, M('#4a3423', { roughness: 0.55 }), x, 0.5, z));
  g.add(box(3.2, 0.02, 2.2, M('#3a4a5e', { roughness: 1 }), 0.9, 1.22, 0));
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
    const t = textSprite(tr(sd.n), { bg: 'rgba(14,24,36,.82)' });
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
    sfx.playShagaiRoll();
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
      const names = result.map((r) => tr(SIDES[r].n));
      const horses = result.filter((r) => r === 0).length;
      const allSame = result.every((r) => r === result[0]);
      let msg = names.join(' · ');
      if (horses === 4) { msg += tr(' — Дөрвөн морь! Та ялалаа!'); sfx.playReward(); }
      else if (allSame) { msg += tr(' — Бүгд ижил! Сайхан шидэлт!'); sfx.playReward(); }
      else msg += horses ? fmt(' — {n} морь буулаа', { n: horses }) : tr(' — Дахин шидээрэй!');
      ui.toast('Шагай', msg);
    }
  });
  // Монгол шатар
  const board = new THREE.Group();
  board.position.set(-4.8, 0, 3);
  board.add(box(2.4, 0.9, 2.4, M('#5a3e2a', { roughness: 0.5 }), 0, 0.45, 0));
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    board.add(box(0.28, 0.02, 0.28, M((i + j) % 2 ? '#d9c6a0' : '#6b4a30', { roughness: 0.4 }), -0.98 + i * 0.28, 0.91, -0.98 + j * 0.28));
  }
  const pieceTypes = [['camel', 0.2], ['horse', 0.24], ['dog', 0.4]];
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
    const b = box(i % 2 ? 0.3 : 1.4, 0.3, i % 2 ? 1.4 : 0.3, M('#a8794a', { roughness: 0.55 }), 0, 0.8 + (i % 3) * 0.3, 0);
    b.rotation.y = (Math.floor(i / 2) * Math.PI) / 3;
    puzzle.add(b);
  }
  puzzle.add(box(0.6, 0.6, 0.6, M('#5a3e2a', { roughness: 0.6 }), 0, 0.3, 0));
  info(puzzle, 'Оньсон тоглоом', 'Модоор урласан оюун ухааны тоглоом. Задлаад буцааж угсраарай!', () => { puzzle.userData.spin = 1; });
  updaters.push((dt) => { if (puzzle.userData.spin > 0) { puzzle.userData.spin -= dt; puzzle.rotation.y += dt * 5; } });
  g.add(puzzle);
}

// 10. Түүх
function stHistory(g) {
  const metal = new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 1, roughness: 0.28 });
  // Морьт хөшөө
  const statue = new THREE.Group();
  statue.add(box(3, 3, 3, M('#5c5d5f', { roughness: 0.75 }), 0, 1.6, 0));
  statue.add(box(3.4, 0.3, 3.4, M('#4a4b4d', { roughness: 0.7 }), 0, 3.2, 0));
  const h = animal('horse');
  h.traverse((o) => { if (o.isMesh) o.material = metal; });
  h.position.y = 3.35;
  h.scale.setScalar(1.45);
  const rider = person({ metal, hat: 'janjin' });
  rider.position.set(-0.05, 0.95, 0);
  rider.scale.setScalar(0.8);
  h.add(rider);
  statue.add(h);
  statue.position.set(0, 0.2, -3);
  statue.rotation.y = 0.5;
  info(statue, 'Эзэн Чингис хаан', 'Их Монгол Улсыг 1206 онд үндэслэгч, мянганы суут хүн.');
  g.add(statue);
  // Хархорумын яст мэлхий
  const turtle = new THREE.Group();
  const shell = sph(1.4, M('#8c867b', { roughness: 0.92 }), 0, 0.6, 0, 20);
  shell.scale.set(1.3, 0.6, 1);
  turtle.add(shell);
  turtle.add(sph(0.45, M('#8c867b', { roughness: 0.92 }), 1.8, 0.6, 0, 14));
  turtle.add(box(0.9, 1.8, 0.25, M('#9d968a', { roughness: 0.9 }), 0, 1.8, 0));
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
  stele.add(box(1.6, 3.2, 0.3, M('#6e5640', { roughness: 0.8 }), 0, 1.8, 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.8), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
  face.position.set(0, 1.8, 0.16);
  stele.add(face);
  stele.position.set(5, 0.2, 1.5);
  stele.rotation.y = -0.5;
  info(stele, 'Монгол бичиг', mongolFontReady ? '«Монгол» гэж бичжээ. Дээрээс доош, зүүнээс баруун тийш бичдэг уламжлалт босоо бичиг.' : 'Дээрээс доош, зүүнээс баруун тийш бичдэг уламжлалт босоо бичиг.');
  g.add(stele);
  // Нууц товчоо — ном
  const book = new THREE.Group();
  book.add(box(0.2, 1.0, 0.2, M('#4a3423', { roughness: 0.6 }), 0, 0.5, 0));
  const b = box(1.3, 0.15, 0.9, M('#6e2a24', { roughness: 0.8 }), 0, 1.1, 0);
  b.rotation.x = -0.4;
  book.add(b);
  book.add(box(1.2, 0.05, 0.8, M('#e2d6b8', { roughness: 0.95 }), 0, 1.2, 0.03)).children.at(-1).rotation.x = -0.4;
  book.position.set(1.5, 0.2, 4);
  info(book, 'Нууц товчоо', 'Монголын түүх, уран зохиолын хамгийн том дурсгал. 1240 онд бичигдсэн гэж үздэг.');
  g.add(book);
  // Хүннү
  const hunnu = new THREE.Group();
  hunnu.add(cone(1.4, 0.8, M('#7b6e58', { roughness: 1 }), 0, 0.4, 0, 20));
  hunnu.add(box(0.8, 1.1, 0.15, M('#a07c3e', { metalness: 0.9, roughness: 0.4 }), 0, 1.2, 0));
  hunnu.position.set(-2, 0.2, 5);
  info(hunnu, 'Хүннү гүрэн', 'Монголын нутагт байгуулагдсан анхны төрт улс (МЭӨ III зуун).');
  g.add(hunnu);
}
