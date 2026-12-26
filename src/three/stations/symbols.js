// Өртөө 1. Төрийн бэлгэ тэмдэг: далбаа, Соёмбо, сүлд.
import * as THREE from 'three';
import { soyomboTexture, flagTexture } from '../soyombo.js';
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

  // Төрийн сүлд: хөх дугуй + цагаан бадамлянхуа
  const emblem = new THREE.Group();
  emblem.position.set(0, 0, 4);
  const disc = cyl(1.3, 1.3, 0.2, M('#1d3f73', { roughness: 0.45 }), 0, 2.6, 0, 40);
  disc.rotation.x = Math.PI / 2;
  emblem.add(disc);
  const emb = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 2.1),
    new THREE.MeshStandardMaterial({ map: soyomboTexture(), transparent: true, alphaTest: 0.4 }),
  );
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
  info(emblem, 'world.stateEmblem', 'world.stateEmblemText');
  g.add(emblem);
}
