// Өртөө 4. Хувцас: дээлтэй хүмүүс, хэрэглэл.
import * as THREE from 'three';
import * as sfx from '../../audio.js';
import { updaters } from '../effects.js';
import { M, box, info, mesh, person, sph } from '../models/index.js';

export function build(g) {
  const people = [
    { deel: '#2f4a6e', belt: '#b8873a', hat: 'loovuuz', name: 'world.khalkhDeel' },
    { deel: '#7a2e2a', belt: '#5f7448', hat: 'janjin', name: 'world.withAJanjinHat' },
    { deel: '#4d3a5c', belt: '#b8873a', hat: 'yuuden', name: 'world.withAYuudenHat' },
    { deel: '#2f5a50', belt: '#a86a3a', hat: 'loovuuz', name: 'world.oiratDeel' },
  ];
  // Бүдэг, торго/даавууны байгалийн өнгө
  const palette = ['#2f4a6e', '#7a2e2a', '#4d3a5c', '#2f5a50', '#a07a34', '#8a4a5a', '#2b2826', '#4f6f86'];
  people.forEach((cfg, i) => {
    const p = person(cfg);
    p.position.set(-3.6 + i * 2.4, 0.2, -1 + (i % 2) * 0.9);
    p.rotation.y = -Math.PI / 2 - (i - 1.5) * 0.16;
    p.scale.setScalar(1.15);
    let ci = palette.indexOf(cfg.deel);
    info(p, cfg.name, 'world.theDeelChangedColourEach', () => {
      ci = (ci + 1) % palette.length;
      const mat = M(palette[ci], { roughness: 0.78 });
      p.traverse((o) => {
        if (o.name === 'deel') o.material = mat;
      });
      sfx.playClick();
      p.userData.spin = 1;
    });
    updaters.push((dt) => {
      if (p.userData.spin > 0) {
        p.userData.spin -= dt;
        p.rotation.y += dt * 6;
      }
    });
    g.add(p);
  });
  // Хэрэглэлийн ширээ
  g.add(box(3, 0.9, 1.2, M('#5e4330', { roughness: 0.6 }), 0, 0.65, 4.2));
  const snuff = sph(0.16, M('#5f8a78', { roughness: 0.25 }), -0.8, 1.26, 4.2, 16);
  snuff.scale.y = 1.3;
  info(snuff, 'world.snuffBottle', 'world.snuffBottleText');
  const knife = box(0.6, 0.06, 0.1, M('#b8b8b4', { metalness: 1, roughness: 0.3 }), 0.5, 1.14, 4.2);
  info(knife, 'world.khetKhutga', 'world.khetKhutgaText');
  const belt = mesh(new THREE.TorusGeometry(0.3, 0.04, 10, 32), M('#a8956a', { metalness: 0.8, roughness: 0.4 }), -0.1, 1.13, 4.2);
  belt.rotation.x = Math.PI / 2;
  info(belt, 'act.belt', 'world.beltText');
  g.add(snuff, knife, belt);
}
