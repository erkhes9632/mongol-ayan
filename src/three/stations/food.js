// Өртөө 6. Идээ: бууз, айраг, цай, ааруул, боорцог, хорхог.
import * as THREE from 'three';
import { addSmoke } from '../effects.js';
import { M, bowl, box, buuz, cyl, info } from '../models/index.js';

export function build(g) {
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
  info(bz, 'world.buuz', 'world.buuzText');
  g.add(bz);
  // Айраг
  const airag = bowl('#e9e3d6', '#efeadf');
  airag.position.set(1.3, 1.32, -0.8);
  info(airag, 'world.airag', 'world.airagText');
  g.add(airag);
  // Сүүтэй цай
  const tea = bowl('#e9e3d6', '#c9ab80');
  tea.position.set(1.5, 1.32, 0.6);
  info(tea, 'world.milkTea', 'world.milkTeaText');
  g.add(tea);
  // Ааруул
  const aaruul = new THREE.Group();
  for (let i = 0; i < 9; i++)
    aaruul.add(
      box(
        0.22,
        0.16,
        0.22,
        M('#e4d9bb', { roughness: 0.95 }),
        0.1 + (i % 3) * 0.28,
        1.43 + Math.floor(i / 3) * 0.01,
        1.4 + Math.floor(i / 3) * 0.28,
      ),
    );
  info(aaruul, 'world.aaruul', 'world.aaruulText');
  g.add(aaruul);
  // Боорцог
  const bo = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const b = box(0.45, 0.12, 0.2, M('#b07a3e', { roughness: 0.7 }), -0.2 + Math.sin(i) * 0.35, 1.4 + i * 0.07, -1.5 + Math.cos(i) * 0.2);
    b.rotation.y = i * 0.7;
    bo.add(b);
  }
  info(bo, 'world.boortsog', 'world.boortsogText');
  g.add(bo);
  // Хорхог тогоо
  const pot = new THREE.Group();
  pot.add(cyl(0.9, 0.7, 1.2, M('#7d7f80', { metalness: 0.85, roughness: 0.45 }), 0, 0.8, 0, 28));
  pot.add(cyl(0.3, 0.3, 0.2, M('#3d3b39', { metalness: 0.7, roughness: 0.5 }), 0, 1.5, 0, 16));
  pot.position.set(5.2, 0, -2.5);
  info(pot, 'world.khorkhog', 'world.khorkhogText');
  addSmoke(pot, new THREE.Vector3(0, 1.6, 0), 0.7);
  g.add(pot);
}
