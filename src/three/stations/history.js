// Өртөө 10. Бичиг ба түүх: хөшөө, яст мэлхий, Нууц товчоо.
import * as THREE from 'three';
import { stations as CONTENT } from '../../content.js';
import { setKit } from '../matkit.js';
import { M, animal, box, info, mesh, person, sph } from '../models/index.js';
import { fontReady, MONGOL_FONT } from '../fonts.js';

/** Тэгш өнцөгт чулуун суурь: доороосоо дээшээ нарийссан, хүрээтэй */
function plinth(w, h, d) {
  const g = new THREE.Group();
  const stone = M('#8b8780', { roughness: 0.85 }),
    dark = M('#6d6a65', { roughness: 0.85 });
  g.add(box(w + 0.7, 0.3, d + 0.7, dark, 0, 0.15, 0), box(w + 0.35, 0.25, d + 0.35, stone, 0, 0.42, 0));
  const body = mesh(new THREE.CylinderGeometry(w * 0.66, w * 0.72, h - 0.85, 4, 1), stone, 0, 0.55 + (h - 0.85) / 2, 0);
  body.geometry.rotateY(Math.PI / 4);
  body.geometry = body.geometry.toNonIndexed(); // хурц ирмэг
  body.geometry.computeVertexNormals();
  body.scale.z = d / w;
  g.add(body, box(w + 0.25, 0.3, d + 0.25, dark, 0, h - 0.15, 0));
  return g;
}

export function build(g) {
  const metal = new THREE.MeshStandardMaterial({ color: '#8f979c', metalness: 0.85, roughness: 0.42 });
  // Морьт хөшөө
  const statue = new THREE.Group();
  const H = 3;
  statue.add(plinth(2.6, H, 1.7));
  const h = animal('horse');
  h.traverse((o) => {
    if (!o.isMesh) return;
    o.material = metal;
    o.geometry.deleteAttribute('aKit');
    setKit(o.geometry, metal.color, 'none'); // гөлгөр металл
  });
  h.position.y = H;
  h.scale.setScalar(1.6);
  const rider = person({ metal, hat: 'loovuuz', pose: 'ride' });
  rider.position.set(0.02, 1.17, 0);
  h.add(rider);
  statue.add(h);
  statue.position.set(0, 0.2, -2.6);
  statue.rotation.y = 0.45;
  info(statue, 'world.chinggisKhaan', 'world.chinggisKhaanText');
  g.add(statue);
  // Хархорумын яст мэлхий: чулуун мэлхий, нуруун дээр нь бичээсийн хөшөөний суурь
  const turtle = new THREE.Group();
  const granite = M('#9a948a', { roughness: 0.95 });
  const part = (r, x, y, z, sx, sy, sz) => {
    const m = sph(r, granite, x, y, z, 20);
    m.scale.set(sx, sy, sz);
    turtle.add(m);
  };
  part(1, 0, 0.55, 0, 1.25, 0.52, 0.95); // хуяг
  part(1, 0, 0.38, 0, 1.35, 0.2, 1.05); // хуягийн ирмэг
  part(0.36, 1.62, 0.72, 0, 1.25, 0.85, 0.9); // толгой
  part(0.3, 1.25, 0.52, 0, 1.3, 0.9, 0.95); // хүзүү
  for (const x of [0.85, -0.85]) for (const s of [1, -1]) part(0.32, x, 0.2, s * 0.85, 1.25, 0.7, 0.9);
  part(0.16, -1.4, 0.32, 0, 1.6, 0.6, 0.6); // сүүл
  turtle.add(box(1.0, 0.3, 0.5, granite, -0.05, 1.08, 0), box(0.72, 0.1, 0.26, M('#5f5a53', { roughness: 0.95 }), -0.05, 1.22, 0));
  turtle.position.set(-3.7, 0.2, 0.4);
  turtle.rotation.y = -0.55;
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
  stele.position.set(3.9, 0.2, 0.2);
  stele.rotation.y = -0.28;
  info(stele, 'world.mongolianScript', fontReady() ? 'world.mongolianScriptText' : 'world.mongolianScriptText2');
  g.add(stele);
  // Нууц товчоо — нээлттэй ном, модон тавиур
  const book = new THREE.Group();
  const stand = M('#5a3a26', { roughness: 0.55 });
  book.add(box(0.7, 0.08, 0.5, stand, 0, 0.04, 0), box(0.14, 0.85, 0.14, stand, 0, 0.45, 0));
  const open = new THREE.Group();
  open.add(box(1.3, 0.05, 0.84, M('#7a2a24', { roughness: 0.7 }), 0, 0, 0));
  for (const s of [1, -1]) {
    const page = box(0.6, 0.06, 0.76, M('#eadfc0', { roughness: 0.95 }), s * 0.305, 0.05, 0);
    page.rotation.z = s * 0.07;
    open.add(page);
    // Босоо мөрүүд
    for (let i = 0; i < 6; i++) {
      const line = box(0.022, 0.006, 0.52 - (i % 3) * 0.07, M('#4a382a', { roughness: 1 }), s * 0.305 + (i - 2.5) * 0.085, 0.085, 0);
      line.position.y += (i - 2.5) * s * 0.085 * 0.07;
      open.add(line);
    }
  }
  open.position.set(0, 0.95, 0);
  open.rotation.x = 0.5;
  book.add(open);
  book.position.set(1.35, 0.2, 2.3);
  info(book, 'world.theSecretHistory', 'world.theSecretHistoryText');
  g.add(book);
  // Хүннү: чулуун дараастай булш (намхан овгор, эргэн тойронд нь чулуу)
  const hunnu = new THREE.Group();
  const mound = sph(1.15, M('#8a7d62', { roughness: 1 }), 0, 0, 0, 24);
  mound.scale.y = 0.3;
  hunnu.add(mound);
  const rock = M('#8f8a80', { roughness: 0.95 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const s = sph(0.17 + ((i * 7) % 5) * 0.018, rock, Math.cos(a) * 1.2, 0.06, Math.sin(a) * 1.2, 8);
    s.scale.set(1.2, 0.75, 0.9);
    s.rotation.y = a * 3;
    hunnu.add(s);
  }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4,
      r = 0.18 + i * 0.075;
    const s = sph(0.12 + (i % 3) * 0.02, rock, Math.cos(a) * r, 0.33 - r * 0.16, Math.sin(a) * r, 8);
    s.scale.y = 0.6;
    hunnu.add(s);
  }
  hunnu.position.set(-1.5, 0.2, 2.6);
  info(hunnu, 'world.xiongnuEmpire', 'world.xiongnuEmpireText');
  g.add(hunnu);
}
