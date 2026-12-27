// Өртөө 4. Хувцас: халх, буриад, баяд, өвлийн дээл; хэрэглэл.
// Онцлог бүрийн эх сурвалж: SOURCES.md §4.
import * as THREE from 'three';
import { tr } from '../../i18n.js';
import * as sfx from '../../audio.js';
import { updaters } from '../effects.js';
import { nameTag } from '../sprites.js';
import { M, box, cyl, info, mesh, person, sph } from '../models/index.js';

// colors: дарахад ээлжлэн солигдох өнгө. Баяд эрэгтэй дээл цагаан тул зөвхөн цайвар өнгөтэй.
const PEOPLE = [
  {
    name: 'world.khalkhDeel',
    text: 'world.khalkhDeelText',
    look: { outfit: 'khalkh', hat: 'janjin', pose: 'hip', height: 1.04 },
    colors: ['#2f6f86', '#7a2e2a', '#2f5a50', '#2f4a7a'],
    at: [-2.55, 0.25],
  },
  {
    name: 'world.buryatDeel',
    text: 'world.buryatDeelText',
    look: { outfit: 'buryat', hat: 'buryat', pose: 'fold', height: 0.95, braids: 2 },
    colors: ['#24478f', '#1f5e63', '#5a2f63', '#2b2f3a'],
    at: [-0.85, -0.25],
  },
  {
    name: 'world.bayadDeel',
    text: 'world.bayadDeelText',
    look: { outfit: 'bayad', hat: 'bayad', pose: 'rest', height: 1.03, belt: '#d9a23a' },
    colors: ['#ece6d8', '#ddd6c6', '#cfd4d6'],
    at: [0.85, -0.25],
  },
  {
    name: 'world.winterDeel',
    text: 'world.winterDeelText',
    look: { outfit: 'winter', hat: 'loovuuz', pose: 'open', height: 0.98, belt: '#3f7a4a' },
    colors: ['#8a5a34', '#6b2f2a', '#3b4a5e'],
    at: [2.55, 0.25],
  },
];

export function build(g) {
  for (const { name, text, look, colors, at } of PEOPLE) {
    const p = person({ ...look, deel: colors[0] });
    p.position.set(at[0], 0.2, at[1]);
    p.rotation.y = -Math.PI / 2 - at[0] * 0.1;
    const tag = nameTag(tr(name));
    tag.position.set(0, 2.32 / look.height, 0);
    p.add(tag);
    let ci = 0;
    const deel = p.children.find((o) => o.name === 'deel');
    info(p, name, text, () => {
      ci = (ci + 1) % colors.length;
      deel.material = M(colors[ci], { roughness: 0.78 });
      sfx.playClick();
      p.userData.spin = 1;
    });
    updaters.push((dt) => {
      if (p.userData.spin > 0) {
        p.userData.spin -= dt;
        p.rotation.y += dt * Math.PI * 2;
      } else p.rotation.y = -Math.PI / 2 - at[0] * 0.1;
    });
    g.add(p);
  }
  // Хэрэглэл: хүмүүсийг далдлахгүй намхан ширээн дээр
  const Y = 0.62,
    Z = 2.1;
  g.add(box(2.3, 0.08, 0.75, M('#6e3a2e', { roughness: 0.55 }), 0, Y, Z));
  for (const x of [-1, 1]) for (const z of [-0.28, 0.28]) g.add(box(0.09, 0.4, 0.09, M('#4a2a20', { roughness: 0.6 }), x, 0.4, Z + z));
  const top = Y + 0.04;
  // Хөөрөг: хавтгай дугуй лонх, шүрэн толгой
  const snuff = new THREE.Group();
  const bottle = sph(0.12, M('#5f8a78', { roughness: 0.22 }), 0, 0.14, 0, 18);
  bottle.scale.set(1, 1.12, 0.5);
  snuff.add(bottle, cyl(0.032, 0.04, 0.05, M('#5f8a78', { roughness: 0.22 }), 0, 0.285, 0));
  snuff.add(sph(0.045, M('#b8432f', { roughness: 0.3 }), 0, 0.33, 0));
  snuff.position.set(-0.75, top, Z);
  info(snuff, 'world.snuffBottle', 'world.snuffBottleText');
  // Хэт хутга: гэр, мөнгөн иш
  const knife = new THREE.Group();
  const silver = M('#c9c7c0', { metalness: 0.9, roughness: 0.3 });
  knife.add(box(0.44, 0.045, 0.075, M('#4a2f22', { roughness: 0.5 }), 0.05, 0.03, 0));
  for (const x of [-0.16, 0.05, 0.26]) knife.add(box(0.04, 0.052, 0.083, silver, x, 0.031, 0));
  knife.add(box(0.19, 0.036, 0.055, M('#7a4a2c', { roughness: 0.45 }), -0.3, 0.03, 0), sph(0.032, silver, -0.4, 0.03, 0));
  knife.position.set(0.78, top, Z);
  knife.rotation.y = 0.35;
  info(knife, 'world.khetKhutga', 'world.khetKhutgaText');
  // Мөнгөн тоногтой бүс
  const belt = new THREE.Group();
  const strap = mesh(new THREE.TorusGeometry(0.21, 0.028, 8, 36), M('#5a2f22', { roughness: 0.6 }), 0, 0.03, 0);
  strap.rotation.x = Math.PI / 2;
  belt.add(strap);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    belt.add(sph(0.038, silver, Math.cos(a) * 0.21, 0.045, Math.sin(a) * 0.21));
  }
  belt.position.set(0, top, Z);
  info(belt, 'act.belt', 'world.beltText');
  g.add(snuff, knife, belt);
}
