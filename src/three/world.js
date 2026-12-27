// 3D ертөнц: тал нутаг, алсын гэрүүд, 10 өртөөг байрлуулах (тайз бүр — stations/*.js).
import * as THREE from 'three';
import { stations as CONTENT } from '../content.js';
import { rng } from '../noise.js';
import { STATION_POS, SPREAD } from '../geo.js';
import { labelSprite, starSprite, STAR } from './sprites.js';
import { mergeRigid } from './merge.js';
import { createLand, createGrass } from './terrain.js';
import { updaters, addSmoke, bird } from './effects.js';
import { animal, ger, withDetail } from './models/index.js';
import { loadFonts } from './fonts.js';
import { build as symbols } from './stations/symbols.js';
import { build as music } from './stations/music.js';
import { build as home } from './stations/home.js';
import { build as clothes } from './stations/clothes.js';
import { build as animals } from './stations/animals.js';
import { build as food } from './stations/food.js';
import { build as naadam } from './stations/naadam.js';
import { build as ethnic } from './stations/ethnic.js';
import { build as games } from './stations/games.js';
import { build as history } from './stations/history.js';

// Камерын өнцөг (өртөөнөөс харьцангуй): off — байрлал, look — харах цэг.
// span, tall — картнаас чөлөөтэй хэсэгт багтах ёстой өргөн, өндөр (м); зайг scene3d.js (camFor) тооцно.
// Нүдний түвшинд (1.9–2.4 м), тэнгэрийн хаяа харагдана. top: газрын зургийг дээрээс, өнцгөө хадгалж холдоно.
export const CAMERA = {
  symbols: { off: [0, 2.0, 12], look: [0, 3.4, 0], span: 10, tall: 8.4 },
  music: { off: [0, 1.9, 7], look: [0, 1.15, 0], span: 9.4, tall: 3.2 },
  home: { off: [0, 2.2, 11], look: [0, 1.5, 0.6], span: 14.6, tall: 4.6 },
  clothes: { off: [0, 1.7, 5], look: [0, 1.2, 0.3], span: 7.2, tall: 2.9 },
  animals: { off: [0, 2.3, 11], look: [0, 1.0, 0.6], span: 12.6, tall: 4 },
  food: { off: [0, 2.7, 5.4], look: [0.4, 0.85, 0], span: 7, tall: 3 },
  naadam: { off: [0, 2.1, 9], look: [0, 1.7, 0], span: 10.5, tall: 5 },
  ethnic: { off: [0, 10.5, 9], look: [0, 0.8, 0.2], span: 18.4, tall: 9.5, top: true },
  games: { off: [0, 2.6, 5], look: [0, 0.95, 0], span: 7.6, tall: 2.6 },
  history: { off: [0, 2.2, 10], look: [0.1, 2.3, 0], span: 12.4, tall: 7 },
};

// Main thread-ийг удаан түгжихгүйн тулд хэсэг хэсгээр нь бүтээж, хооронд нь хөтөчид амсхийх боломж өгнө
const yieldTask = () => new Promise((r) => (globalThis.scheduler?.yield ? scheduler.yield().then(r) : setTimeout(r, 0)));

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
  updaters.push((dt, t) => {
    grass.uTime.value = t;
    land.uniforms.uTime.value = t;
  });
  await yieldTask();

  // Алсын гэрүүд: хаалга нь урагшаа (+z), хажууд нь бага зэрэг сүрэг.
  // Камераас 60 м-ээс хол байдаг тул хагас нарийвчлалтай (гурвалжин ~2 дахин цөөн).
  const R = rng(3);
  withDetail(0.5, () => {
    for (const [x, z] of [
      [-160, -64],
      [-34, -76],
      [82, -80],
      [206, 16],
      [-214, 34],
      [124, 34],
      [-120, 60],
      [40, 70],
    ].map(([x, z]) => [x * SPREAD[0], z * SPREAD[1]])) {
      const gg = ger(1, { rolled: R() < 0.5 });
      gg.position.set(x, land.heightAt(x, z) - 0.05, z);
      gg.rotation.y = (R() - 0.5) * 0.3;
      addSmoke(gg, gg.userData.chimney, 0.6);
      scene.add(mergeRigid(gg));
      // Гэрийн ойролцоо хэдэн мал
      for (let k = 0; k < 4; k++) {
        const type = ['sheep', 'sheep', 'goat', 'horse'][k];
        const a = animal(type);
        const ax = x + 8 + R() * 10,
          az = z + 4 + R() * 9;
        a.position.set(ax, land.heightAt(ax, az), az);
        a.rotation.y = R() * Math.PI * 2;
        scene.add(mergeRigid(a));
      }
    }
  });

  // Тэнгэрт эргэлдэх бүргэдүүд
  for (let i = 0; i < 5; i++) {
    const b = bird();
    const cx = -160 + i * 80,
      cz = -30 + Math.sin(i * 2) * 20,
      r = 18 + (i % 3) * 7,
      h = 30 + (i % 2) * 10,
      sp = 0.18 + (i % 3) * 0.04;
    scene.add(b);
    updaters.push((dt, t) => {
      const a = t * sp + i * 1.7;
      b.position.set(cx + Math.cos(a) * r, h + Math.sin(t * 0.7 + i) * 1.5, cz + Math.sin(a) * r);
      b.rotation.set(0, -a - Math.PI / 2, -0.25, 'YXZ');
      const flap = Math.sin(t * 0.9 + i) > 0.75 ? Math.sin(t * 9) * 0.35 : 0.04;
      b.userData.l.rotation.x = flap;
      b.userData.r.rotation.x = -flap;
    });
  }

  // ---------- 10 өртөө ----------
  const builders = [symbols, music, home, clothes, animals, food, naadam, ethnic, games, history];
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
      const top = new THREE.Vector3((bb.min.x + bb.max.x) / 2, bb.max.y + 0.28, (bb.min.z + bb.max.z) / 2);
      o.worldToLocal(top);
      const ws = o.getWorldScale(new THREE.Vector3()).x;
      const star = starSprite();
      star.position.copy(top);
      star.scale.setScalar(STAR / ws);
      star.userData.base = STAR / ws;
      star.userData.baseY = top.y;
      star.userData.amp = 0.03 / ws;
      o.add(star);
      o.userData.itemKey = `${i}:${k}`;
      o.userData.star = star;
    });
    g.userData.items = items;
    g.userData.tags = [];
    g.traverse((o) => o.userData.tag && g.userData.tags.push(o));
    if (i === 2) addSmoke(items[0], items[0].userData.chimney, 1);
    // Хөдөлгөөнгүй хэсгүүдийг нийлүүлнэ (дарж болох объект бүр тусдаа үлдэнэ)
    mergeRigid(g);
    scene.add(g);
    stations.push(g);
  }

  // Гялбааг зөөлөн анивчуулна
  updaters.push((dt, t) => {
    stations.forEach((g) =>
      g.userData.items.forEach((o, k) => {
        const s = o.userData.star;
        if (!s.visible) return;
        s.position.y = s.userData.baseY + Math.sin(t * 1.6 + k) * s.userData.amp;
        const p = 0.9 + 0.1 * Math.sin(t * 1.5 + k * 1.3);
        s.scale.setScalar(s.userData.base * p * (g.userData.starK ?? 1));
        s.material.opacity = 0.35 + 0.4 * p;
      }),
    );
  });

  return { stations, ground: land.ground, land, grass };
}
