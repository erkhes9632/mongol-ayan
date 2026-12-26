// Өртөө 1. Төрийн бэлгэ тэмдэг: далбаа, Соёмбо, сүлд.
import * as THREE from 'three';
import { soyomboTexture, flagTexture, emblemTexture, EMBLEM_RATIO } from '../soyombo.js';
import { updaters } from '../effects.js';
import { M, cyl, info, sph } from '../models/index.js';

export function build(g) {
  // Далбаа
  g.add(cyl(0.09, 0.13, 9, M('#c9c9c6', { metalness: 0.85, roughness: 0.35 }), -4, 4.6, -2, 12));
  g.add(sph(0.22, M('#c9a24a', { metalness: 0.9, roughness: 0.3 }), -4, 9.15, -2, 12));
  g.add(cyl(0.7, 0.8, 0.35, M('#8c867b', { roughness: 0.92 }), -4, 0.35, -2, 16));
  const flagGeo = new THREE.PlaneGeometry(5, 2.5, 20, 8);
  flagGeo.translate(2.5, 0, 0);
  const flag = new THREE.Mesh(
    flagGeo,
    new THREE.MeshPhysicalMaterial({ map: flagTexture(), side: THREE.DoubleSide, roughness: 0.95, sheen: 1 }),
  );
  flag.position.set(-3.9, 7.6, -2);
  flag.castShadow = true;
  g.add(flag);
  info(flag, 'world.nationalFlag', 'world.nationalFlagText');
  const base = flagGeo.attributes.position.array.slice();
  let fr = 0;
  updaters.push((dt, t) => {
    if (g.userData.near === false) return;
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
  const soy = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 4.2),
    new THREE.MeshStandardMaterial({
      color: '#d9aa45',
      alphaMap: tex,
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      metalness: 1,
      roughness: 0.28,
    }),
  );
  soy.position.set(3, 5, -1);
  soy.castShadow = true;
  g.add(soy);
  g.add(cyl(1.2, 1.45, 2.5, M('#8c867b', { roughness: 0.92 }), 3, 1.4, -1, 24));
  info(soy, 'world.soyombo', 'world.soyomboText');
  updaters.push((dt) => {
    soy.rotation.y += dt * 0.8;
  });

  // Төрийн сүлд (Үндсэн хууль 12.3): албан ёсны зураг. Нүүр, ар талд тусдаа хавтгай — аль ч талаас толин тусгалгүй.
  // Зураг ачаалагдаагүй бол юу ч харагдахгүй: хялбарчилсан буюу буруу сүлд үзүүлэхгүй.
  const emblem = new THREE.Group();
  emblem.position.set(0, 0, 4);
  const emblemMat = new THREE.MeshStandardMaterial({ map: emblemTexture(), alphaTest: 0.5, roughness: 0.6 });
  const H = 3.2;
  const face = new THREE.PlaneGeometry(H * EMBLEM_RATIO, H);
  for (const back of [false, true]) {
    const m = new THREE.Mesh(face, emblemMat);
    m.position.set(0, 1.1 + H / 2, back ? -0.02 : 0.02);
    if (back) m.rotation.y = Math.PI;
    m.castShadow = !back;
    emblem.add(m);
  }
  emblem.add(cyl(0.9, 1.1, 1.0, M('#8c867b', { roughness: 0.92 }), 0, 0.6, 0, 20));
  info(emblem, 'world.stateEmblem', 'world.stateEmblemText');
  g.add(emblem);
}
