// Өртөө 6. Идээ: бууз, айраг, цай, ааруул, боорцог, хорхог.
import * as THREE from 'three';
import { addSmoke } from '../effects.js';
import { M, aaruul, boortsog, bowl, box, buuz, cyl, info, mesh, sph } from '../models/index.js';

const TOP = 0.92; // ширээний гадаргуу
const wood = (c) => M(c, { roughness: 0.5 });
/** Тавганы амсрын тууз */
const ringOf = (r, color, y) => {
  const m = mesh(new THREE.TorusGeometry(r, 0.016, 6, 48), M(color, { roughness: 0.3 }), 0, y, 0);
  m.rotation.x = Math.PI / 2;
  return m;
};

export function build(g) {
  g.add(cyl(2.5, 2.45, 0.1, wood('#8a5628'), 0, TOP - 0.05, 0, 56), cyl(2.3, 2.3, 0.1, wood('#63401f'), 0, TOP - 0.15, 0, 40));
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    g.add(cyl(0.09, 0.12, 0.8, wood('#5a3322'), Math.cos(a) * 1.8, 0.45, Math.sin(a) * 1.8, 12));
  }
  const china = M('#ece8de', { roughness: 0.25 });

  // Таваг бууз (уур савсана)
  const bz = new THREE.Group();
  bz.add(cyl(0.88, 0.66, 0.07, china, 0, 0.035, 0, 40), ringOf(0.88, '#2f4f86', 0.07));
  for (let i = 0; i < 7; i++) {
    const b = buuz();
    const a = (i / 6) * Math.PI * 2;
    b.position.set(i ? Math.cos(a) * 0.54 : 0, 0.075, i ? Math.sin(a) * 0.54 : 0);
    b.rotation.y = i;
    bz.add(b);
  }
  bz.position.set(-1.1, TOP, 0.35);
  info(bz, 'world.buuz', 'world.buuzText');
  addSmoke(bz, new THREE.Vector3(0, 0.4, 0), 0.25);
  g.add(bz);

  // Айраг: том гүн аяга, цагаан, хажуудаа модон шанагатай
  const airag = new THREE.Group();
  airag.add(bowl({ r: 0.42, h: 0.3, fill: '#f6f4ec', level: 0.86 }));
  const ladle = cyl(0.018, 0.022, 0.75, wood('#8a5a34'), 0.3, 0.42, -0.1, 8);
  ladle.rotation.z = -0.9;
  airag.add(ladle);
  airag.position.set(0.25, TOP, -0.95);
  info(airag, 'world.airag', 'world.airagText');
  g.add(airag);

  // Сүүтэй цай: мөнгөн хээтэй модон аяга, бор шаргал цай
  const tea = bowl({ color: '#6b3a22', band: '#c9c7c0', r: 0.3, h: 0.2, fill: '#c79a68', level: 0.86, roughness: 0.4 });
  const foot = cyl(0.14, 0.16, 0.05, M('#c9c7c0', { metalness: 0.9, roughness: 0.3 }), 0, 0.01, 0, 20);
  tea.add(foot);
  tea.position.set(1.45, TOP + 0.02, 0.3);
  info(tea, 'world.milkTea', 'world.milkTeaText');
  addSmoke(tea, new THREE.Vector3(0, 0.25, 0), 0.18);
  g.add(tea);

  // Ааруул: тавган дээр овоолсон
  const aa = new THREE.Group();
  aa.add(cyl(0.56, 0.42, 0.05, wood('#5a3322'), 0, 0.025, 0, 36));
  [
    [0, 0, 0.05],
    [0.33, 0, 0.05],
    [-0.33, 0, 0.05],
    [0.16, 0.29, 0.05],
    [-0.16, 0.29, 0.05],
    [0.16, -0.29, 0.05],
    [-0.16, -0.29, 0.05],
    [0.15, 0.08, 0.125],
    [-0.15, 0.1, 0.125],
    [0.01, -0.17, 0.125],
    [0, 0.02, 0.2],
  ].forEach(([x, z, y], i) => {
    const a = aaruul();
    a.position.set(x, y, z);
    a.rotation.y = i;
    aa.add(a);
  });
  aa.position.set(0.3, TOP, 1.35);
  info(aa, 'world.aaruul', 'world.aaruulText');
  g.add(aa);

  // Боорцог: модон таваг дүүрэн
  const bo = new THREE.Group();
  bo.add(cyl(0.6, 0.46, 0.08, wood('#8a5a34'), 0, 0.04, 0, 32));
  for (let i = 0; i < 14; i++) {
    const layer = i < 8 ? 0 : i < 13 ? 1 : 2;
    const [n, k, r] = [
      [8, i, 0.36],
      [5, i - 8, 0.2],
      [1, 0, 0],
    ][layer];
    const a = (k / n) * Math.PI * 2 + layer * 0.5;
    const b = boortsog();
    b.position.set(Math.cos(a) * r, 0.17 + layer * 0.15, Math.sin(a) * r);
    b.rotation.set(0, -a + (i % 3) * 0.5, 0.1);
    bo.add(b);
  }
  bo.position.set(-1.0, TOP, -1.25);
  info(bo, 'world.boortsog', 'world.boortsogText');
  g.add(bo);

  // Хорхог: бидонтой мах, дэргэд нь халуун чулуу
  const pot = new THREE.Group();
  const steel = M('#9a9c9c', { metalness: 0.75, roughness: 0.42 });
  const handle = mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 20, Math.PI), steel, 0, 1.12, 0);
  pot.add(
    cyl(0.46, 0.5, 0.75, steel, 0, 0.45, 0, 32),
    cyl(0.27, 0.46, 0.2, steel, 0, 0.92, 0, 32),
    cyl(0.3, 0.27, 0.12, steel, 0, 1.07, 0, 28),
  );
  pot.add(handle);
  for (let i = 0; i < 7; i++) {
    const s = sph(
      0.12 + (i % 3) * 0.025,
      M('#3a3532', { roughness: 0.8 }),
      -0.75 - (i % 3) * 0.22,
      0.12,
      0.35 - Math.floor(i / 3) * 0.24,
      12,
    );
    s.scale.y = 0.7;
    pot.add(s);
  }
  pot.add(box(0.9, 0.04, 0.9, M('#4a3a2c', { roughness: 0.95 }), -0.95, 0.03, 0.1));
  pot.position.set(3.5, 0.2, -0.9);
  info(pot, 'world.khorkhog', 'world.khorkhogText');
  addSmoke(pot, new THREE.Vector3(0, 1.25, 0), 0.5);
  g.add(pot);
}
