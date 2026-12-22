// Өртөө 10. Бичиг ба түүх: хөшөө, яст мэлхий, Нууц товчоо.
import * as THREE from 'three';
import { stations as CONTENT } from '../../content.js';
import { M, animal, box, cone, info, person, sph } from '../models/index.js';
import { fontReady, MONGOL_FONT } from '../fonts.js';

export function build(g) {
  const metal = new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 1, roughness: 0.28 });
  // Морьт хөшөө
  const statue = new THREE.Group();
  statue.add(box(3, 3, 3, M('#5c5d5f', { roughness: 0.75 }), 0, 1.6, 0));
  statue.add(box(3.4, 0.3, 3.4, M('#4a4b4d', { roughness: 0.7 }), 0, 3.2, 0));
  const h = animal('horse');
  h.traverse((o) => {
    if (o.isMesh) o.material = metal;
  });
  h.position.y = 3.35;
  h.scale.setScalar(1.45);
  const rider = person({ metal, hat: 'janjin' });
  rider.position.set(-0.05, 0.95, 0);
  rider.scale.setScalar(0.8);
  h.add(rider);
  statue.add(h);
  statue.position.set(0, 0.2, -3);
  statue.rotation.y = 0.5;
  info(statue, 'world.chinggisKhaan', 'world.chinggisKhaanText');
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
  info(turtle, 'world.kharkhorum', 'world.kharkhorumText');
  g.add(turtle);
  // Босоо бичигтэй хөшөө
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = '#efe4c8';
  x.fillRect(0, 0, 128, 256);
  x.strokeStyle = '#3a2a1a';
  x.lineWidth = 4;
  x.lineCap = 'round';
  const script = CONTENT[9].script?.text;
  if (fontReady() && script) {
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
  } else
    for (let col = 0; col < 4; col++) {
      const cx = 100 - col * 26;
      x.beginPath();
      x.moveTo(cx, 16);
      x.lineTo(cx, 240);
      x.stroke();
      for (let k = 0; k < 9; k++) {
        const y = 26 + k * 24;
        x.beginPath();
        x.moveTo(cx, y);
        x.quadraticCurveTo(cx - 12, y + 6, cx - 8 + (k % 3) * 3, y + 14);
        x.stroke();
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
  info(stele, 'world.mongolianScript', fontReady() ? 'world.mongolianScriptText' : 'world.mongolianScriptText2');
  g.add(stele);
  // Нууц товчоо — ном
  const book = new THREE.Group();
  book.add(box(0.2, 1.0, 0.2, M('#4a3423', { roughness: 0.6 }), 0, 0.5, 0));
  const b = box(1.3, 0.15, 0.9, M('#6e2a24', { roughness: 0.8 }), 0, 1.1, 0);
  b.rotation.x = -0.4;
  book.add(b);
  book.add(box(1.2, 0.05, 0.8, M('#e2d6b8', { roughness: 0.95 }), 0, 1.2, 0.03)).children.at(-1).rotation.x = -0.4;
  book.position.set(1.5, 0.2, 4);
  info(book, 'world.theSecretHistory', 'world.theSecretHistoryText');
  g.add(book);
  // Хүннү
  const hunnu = new THREE.Group();
  hunnu.add(cone(1.4, 0.8, M('#7b6e58', { roughness: 1 }), 0, 0.4, 0, 20));
  hunnu.add(box(0.8, 1.1, 0.15, M('#a07c3e', { metalness: 0.9, roughness: 0.4 }), 0, 1.2, 0));
  hunnu.position.set(-2, 0.2, 5);
  info(hunnu, 'world.xiongnuEmpire', 'world.xiongnuEmpireText');
  g.add(hunnu);
}
