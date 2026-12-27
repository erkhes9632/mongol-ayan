// Хөдөлгөөнт жижиг эффект: кадр бүрийн шинэчлэгчид (updaters), утаа, бүргэд.
import * as THREE from 'three';
import { smokeSprite } from './sprites.js';
import { M, VC, loft } from './models/index.js';

export const updaters = [];

// Уур амьсгалаас хамаарах эффектийн хүч (atmos.js тохируулна): шөнө, өвөл утаа илүү тод
export const envFx = { smoke: 1 };

// Утаа: зөөлөн бөөмс дээшилж, тэлж, салхинд хазайж уусна
/** N — бөөмсийн тоо (бүр 1 draw call), size — хэмжээ (идээний уур жижиг) */
export function addSmoke(parent, at, strength = 1, { n: N = 9, size = 1 } = {}) {
  const puffs = [];
  for (let i = 0; i < N; i++) {
    const p = smokeSprite();
    p.material = p.material.clone();
    parent.add(p);
    puffs.push(p);
  }
  updaters.push((dt, t) =>
    puffs.forEach((p, i) => {
      const k = (t * 0.12 + i / N) % 1;
      p.position.set(
        at.x + (k * k * 2.2 + Math.sin(k * 5 + i) * 0.15) * size,
        at.y + k * 4.2 * size,
        at.z + Math.sin(k * 3 + i * 2) * 0.2 * size,
      );
      p.scale.setScalar((0.35 + k * 2.4) * size);
      p.material.opacity = Math.min(0.85, Math.sin(Math.PI * Math.min(1, k * 1.15)) * 0.42 * strength * envFx.smoke);
      p.material.rotation = i + k;
    }),
  );
}

// Бүргэд: далавчны өдний үзүүр салаалсан хэлбэртэй
export function bird() {
  const b = new THREE.Group();
  const body = loft(
    [
      [-0.55, 0, 0],
      [-0.2, 0.02, 0],
      [0.25, 0.03, 0],
      [0.5, 0.05, 0],
      [0.62, 0.04, 0],
    ],
    [
      [0.06, 0.1],
      [0.13, 0.13],
      [0.12, 0.11],
      [0.07, 0.07],
      [0.03, 0.03],
    ],
    { col: ['#3b2d22', '#3b2d22', '#3b2d22', '#8a6a3c', '#2a2420'], hint: [0, 1, 0] },
  );
  const bm = new THREE.Mesh(body, VC(0.9));
  b.add(bm);
  const wing = new THREE.Shape();
  wing.moveTo(0.18, 0);
  wing.lineTo(0.32, 0.6);
  wing.lineTo(0.3, 1.35);
  // Өдний салаа
  for (let k = 0; k < 5; k++) {
    const z = 1.35 + k * 0.08;
    wing.lineTo(0.2 - k * 0.09, z + 0.12);
    wing.lineTo(0.12 - k * 0.09, z - 0.02);
  }
  wing.lineTo(-0.3, 1.1);
  wing.lineTo(-0.26, 0.4);
  wing.lineTo(-0.2, 0);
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
