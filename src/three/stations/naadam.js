// Өртөө 7. Наадам: морин уралдаан, сур, бөх, цагаан туг.
import * as THREE from 'three';
import * as sfx from '../../audio.js';
import { updaters } from '../effects.js';
import { M, animal, box, cone, cyl, info, mesh, person, wrestler } from '../models/index.js';

const FROM = new THREE.Vector3(0, 2, 7); // сум тавих цэг
const wp = new THREE.Vector3();

export function build(g) {
  // Тойрог зам ба уралдаж буй морьд
  const riders = [];
  for (let i = 0; i < 3; i++) {
    const h = animal(i === 1 ? 'takhi' : 'horse');
    const kid = person({ deel: ['#a5302a', '#2a6a9a', '#c08a2e'][i], hat: 'yuuden', pose: 'ride', height: 0.72 });
    kid.position.set(0.02, 1.17, 0);
    h.add(kid);
    info(h, 'world.horseRacing', 'world.horseRacingText', () =>
      sfx.play('hooves', { at: h.getWorldPosition(new THREE.Vector3()), ref: 6 }),
    );
    riders.push(h);
    g.add(h);
  }
  updaters.push((dt, t) =>
    riders.forEach((h, i) => {
      // Зууван зам: бөх, сурын ард, туг далбааны урдуур
      const a = t * (0.42 + i * 0.03) + i * 0.62 + 4.1;
      h.position.set(Math.cos(a) * 6.2, 0.2 + Math.abs(Math.sin(t * 9 + i)) * 0.08, -4.6 + Math.sin(a) * 2.1);
      h.rotation.y = Math.atan2(-Math.cos(a) * 2.1, -Math.sin(a) * 6.2);
    }),
  );
  // Сурын бай
  const targets = [];
  const wall = new THREE.Group();
  wall.position.set(2.5, 0.2, 0.6);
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
  info(wall, 'act.surArchery', 'world.surArcheryText', () => {
    const alive = targets.filter((t) => t.visible);
    if (!alive.length) {
      targets.forEach((t) => (t.visible = true));
      return;
    }
    const tg = alive[Math.floor(Math.random() * alive.length)];
    flying = { tg, t: 0 };
    sfx.play('bow', { vol: 0.9 });
  });
  updaters.push((dt) => {
    if (!flying) return;
    flying.t += dt * 1.6;
    flying.tg.getWorldPosition(wp);
    g.worldToLocal(wp);
    arrow.position.lerpVectors(FROM, wp, flying.t);
    arrow.position.y += Math.sin(flying.t * Math.PI) * 1.5;
    arrow.rotation.y = Math.PI / 2;
    if (flying.t >= 1) {
      flying.tg.visible = false;
      arrow.position.y = -10;
      flying = null;
      sfx.play('arrow-hit', { at: wall.getWorldPosition(new THREE.Vector3()) });
    }
  });
  wall.add(box(3.2, 0.05, 1.2, M('#9c8a6c', { roughness: 1 }), 0, 0, 0));
  g.add(wall);
  // Бөхчүүд: зодог, шуудагтай, малгайгүй, барьцалдаж байна
  const WX = -1.3;
  for (const s of [1, -1]) {
    const w = wrestler({ color: s > 0 ? '#b3252e' : '#24508f' });
    w.position.set(WX + s * 0.62, 0.2, 2);
    w.rotation.y = s > 0 ? Math.PI : 0;
    info(w, 'world.mongolianWrestling', 'world.mongolianWrestlingText');
    updaters.push((dt, t) => {
      w.position.x = WX + s * 0.62 + Math.sin(t * 1.4) * 0.12;
      w.rotation.z = Math.sin(t * 2 + s) * 0.03;
    });
    g.add(w);
  }
  // Засуул: бөхийнхөө малгайг барьж хажууд нь зогсоно. Дээл нь өнгө солихгүй тул нэрийг нь авч, нэг draw call болгоно
  const zasuul = person({ deel: '#2f6b57', hat: 'janjin', held: 'janjin', pose: 'hold' });
  zasuul.children.find((o) => o.name === 'deel').name = '';
  zasuul.position.set(WX - 1.75, 0.2, 1.3);
  zasuul.rotation.y = -0.75;
  g.add(zasuul);
  // Есөн хөлт цагаан туг
  const tug = new THREE.Group();
  // Иш, сэрээ хэлбэрийн төмөр орой, доор нь цагаан хялгас унжина
  tug.add(cyl(0.06, 0.07, 6.6, M('#4a3626', { roughness: 0.6 }), 0, 3.3, 0, 10));
  const hair = [];
  for (let k = 0; k <= 8; k++) {
    const u = k / 8;
    hair.push(new THREE.Vector2(0.06 + Math.sin(u * Math.PI * 0.6) * 0.3, 6.05 - u * 1.7));
  }
  const hg = new THREE.LatheGeometry(hair, 40);
  const hp = hg.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const a = Math.atan2(hp.getZ(i), hp.getX(i));
    const k = 1 + Math.sin(a * 23) * 0.08 + Math.sin(a * 57) * 0.05;
    hp.setX(i, hp.getX(i) * k);
    hp.setZ(i, hp.getZ(i) * k);
    if (hp.getY(i) < 4.5) hp.setY(i, hp.getY(i) - Math.abs(Math.sin(a * 31)) * 0.25);
  }
  hg.computeVertexNormals();
  tug.add(mesh(hg, M('#e4e0d6', { roughness: 1, side: THREE.DoubleSide })));
  tug.add(cyl(0.11, 0.08, 0.16, M('#9a8a5a', { metalness: 0.9, roughness: 0.35 }), 0, 6.12, 0, 16));
  tug.add(cone(0.06, 0.55, M('#c9c5bc', { metalness: 1, roughness: 0.25 }), 0, 6.5, 0, 12));
  for (const s of [1, -1]) {
    const p = cone(0.035, 0.32, M('#c9c5bc', { metalness: 1, roughness: 0.25 }), s * 0.16, 6.38, 0, 8);
    p.rotation.z = -s * 0.25;
    tug.add(p);
  }
  tug.position.set(-4.4, 0.2, -1.2);
  info(tug, 'world.nineWhiteBanners', 'world.nineWhiteBannersText');
  g.add(tug);
}
